import { Inject, Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { createLogger } from '@qevora/logger';
import type { QevoraConfig } from '@qevora/config';
import { configToken } from '../config.module';

const logger = createLogger({ service: 'api:database' });

export interface QueryParams extends Array<unknown> {}

/**
 * Minimal portable database layer.
 *
 * Supports two drivers behind one interface:
 * - sqlite (better-sqlite3): local demo/dev/test — no external services needed.
 * - postgres (pg): the metadata database for real deployments (spec §6),
 *   provided by the docker compose stack on Windows (spec §10).
 *
 * Migrations are versioned SQL files in this directory, applied in order and
 * recorded in schema_migrations (spec §6: migrations managed and versioned in
 * source control).
 */
export interface DatabaseDriver {
  all<T = Record<string, unknown>>(sql: string, params?: QueryParams): Promise<T[]>;
  get<T = Record<string, unknown>>(sql: string, params?: QueryParams): Promise<T | undefined>;
  run(sql: string, params?: QueryParams): Promise<{ rowsAffected: number }>;
  /** Executes multi-statement SQL (used for migration files). */
  exec(sql: string): Promise<void>;
  transaction<T>(fn: () => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

class SqliteDriver implements DatabaseDriver {
  private db: import('node:sqlite').DatabaseSync;

  constructor(private readonly filePath: string) {
    // Node's built-in SQLite (node:sqlite). Zero native dependencies: the
    // local demo/dev/test backend needs no external service (spec §1).
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { DatabaseSync } = require('node:sqlite');
    if (filePath !== ':memory:') {
      mkdirSync(dirname(filePath), { recursive: true });
    }
    this.db = new DatabaseSync(filePath === ':memory:' ? ':memory:' : filePath);
    this.db.exec('PRAGMA journal_mode = WAL');
    this.db.exec('PRAGMA foreign_keys = ON');
  }

  async all<T>(sql: string, params: QueryParams = []): Promise<T[]> {
    return this.db.prepare(sql).all(...(params as Array<import('node:sqlite').SQLInputValue>)) as T[];
  }

  async get<T>(sql: string, params: QueryParams = []): Promise<T | undefined> {
    return this.db.prepare(sql).get(...(params as Array<import('node:sqlite').SQLInputValue>)) as T | undefined;
  }

  async run(sql: string, params: QueryParams = []): Promise<{ rowsAffected: number }> {
    const result = this.db.prepare(sql).run(...(params as Array<import('node:sqlite').SQLInputValue>));
    return { rowsAffected: Number(result.changes) };
  }

  async exec(sql: string): Promise<void> {
    this.db.exec(sql);
  }

  async transaction<T>(fn: () => Promise<T>): Promise<T> {
    this.db.exec('BEGIN');
    try {
      const result = await fn();
      this.db.exec('COMMIT');
      return result;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  async close(): Promise<void> {
    this.db.close();
  }
}

class PostgresDriver implements DatabaseDriver {
  private pool: import('pg').Pool;

  constructor(config: QevoraConfig['database']['postgres']) {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { Pool } = require('pg');
    this.pool = config.url
      ? new Pool({
          connectionString: config.url,
          ssl: { rejectUnauthorized: false },
        })
      : new Pool({
      host: config.host,
      port: config.port,
      database: config.db,
      user: config.user,
      password: config.password,
    });
  }
  private translateParams(sql: string): string {
    let index = 0;
    return sql.replace(/\?/g, () => `$${++index}`);
  }
  
  async all<T>(sql: string, params: QueryParams = []): Promise<T[]> {
    const result = await this.pool.query(this.translateParams(sql), params);
    return result.rows as T[];
  }

  async get<T>(sql: string, params: QueryParams = []): Promise<T | undefined> {
    const rows = await this.all<T>(sql, params);
    return rows[0];
  }

  async run(sql: string, params: QueryParams = []): Promise<{ rowsAffected: number }> {
    const result = await this.pool.query(this.translateParams(sql), params);
    return { rowsAffected: result.rowCount ?? 0 };
  }

  async exec(sql: string): Promise<void> {
    await this.pool.query(sql);
  }

  async transaction<T>(fn: () => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await fn();
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private driver: DatabaseDriver | null = null;

  constructor(@Inject(configToken) private readonly config: QevoraConfig) {}

  async onModuleInit(): Promise<void> {
    this.driver = this.createDriver();
    await this.runMigrations();
  }

  async onModuleDestroy(): Promise<void> {
    if (this.driver) await this.driver.close();
  }

  private createDriver(): DatabaseDriver {
    if (this.config.database.type === 'postgres') {
      logger.info('database: using postgres driver', {
        host: this.config.database.postgres.host,
        port: this.config.database.postgres.port,
        db: this.config.database.postgres.db,
      });
      return new PostgresDriver(this.config.database.postgres);
    }
    const filePath = join(this.config.database.dataDir, 'qevora.db');
    logger.info('database: using sqlite driver (local demo mode)', { filePath });
    return new SqliteDriver(filePath);
  }

  private async runMigrations(): Promise<void> {
    const driver = this.driver!;
    if (this.config.database.type === 'postgres') {
      await driver.exec(`
        DO $$
        BEGIN
          IF EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_name = 'schema_migrations' AND column_name = 'applied_at' AND data_type = 'integer'
          ) THEN
            ALTER TABLE schema_migrations ALTER COLUMN applied_at TYPE BIGINT;
          END IF;
          IF EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_name = 'users' AND column_name = 'created_at' AND data_type = 'integer'
          ) THEN
            ALTER TABLE users ALTER COLUMN created_at TYPE BIGINT;
            ALTER TABLE sessions ALTER COLUMN created_at TYPE BIGINT, ALTER COLUMN expires_at TYPE BIGINT;
            ALTER TABLE websites ALTER COLUMN created_at TYPE BIGINT, ALTER COLUMN updated_at TYPE BIGINT;
            ALTER TABLE domains ALTER COLUMN created_at TYPE BIGINT;
            ALTER TABLE deployments ALTER COLUMN created_at TYPE BIGINT, ALTER COLUMN activated_at TYPE BIGINT;
            ALTER TABLE storage_objects ALTER COLUMN size TYPE BIGINT, ALTER COLUMN created_at TYPE BIGINT;
            ALTER TABLE audit_events ALTER COLUMN created_at TYPE BIGINT;
          END IF;
        END $$;
      `);
    }
    await driver.run(
      'CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY, applied_at BIGINT NOT NULL)',
    );
    const applied = new Set(
      (await driver.all<{ version: string }>('SELECT version FROM schema_migrations')).map(
        (row) => row.version,
      ),
    );
    const migrationsDir = join(__dirname, 'migrations');
    const files = readdirSync(migrationsDir) 
      .filter((file) => file.endsWith('.sql'))
      .sort();
    for (const file of files) {
      const version = file.replace(/\.sql$/, '');
      if (applied.has(version)) continue;
      const sql = readFileSync(join(migrationsDir, file), 'utf8');
      await driver.transaction(async () => {
        await driver.exec(sql);
        await driver.run(
          'INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)',
          [version, Date.now()],
        );
      });
      logger.info('database: applied migration', { version });
    }
  }

  all<T = Record<string, unknown>>(sql: string, params?: QueryParams): Promise<T[]> {
    return this.driver!.all<T>(sql, params);
  }

  get<T = Record<string, unknown>>(sql: string, params?: QueryParams): Promise<T | undefined> {
    return this.driver!.get<T>(sql, params);
  }

  run(sql: string, params?: QueryParams): Promise<{ rowsAffected: number }> {
    return this.driver!.run(sql, params);
  }

  transaction<T>(fn: () => Promise<T>): Promise<T> {
    return this.driver!.transaction(fn);
  }
}
