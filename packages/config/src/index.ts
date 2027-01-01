/**
 * Centralized, validated environment configuration for all Qevora apps.
 *
 * Loads from process.env (dotenv is loaded by the app bootstrap), validates
 * required values, and fails fast with actionable messages. No secrets are
 * ever logged — this module only exposes config to in-process code.
 */

import { existsSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';

/**
 * Resolves a (possibly relative) path against the repository root, so data
 * dirs land in the same place regardless of which package directory the
 * process was launched from.
 */
const repoRoot = (): string => {
  let dir = __dirname;
  for (let i = 0; i < 8; i++) {
    if (existsSync(join(dir, 'pnpm-workspace.yaml'))) return dir;
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return process.cwd();
};

const resolveDataDir = (value: string): string => {
  return isAbsolute(value) ? value : resolve(repoRoot(), value);
};

export interface QevoraConfig {
  nodeEnv: 'development' | 'test' | 'production';
  /** Platform-owned base domain for local mock subdomains (NOT public). */
  localBaseDomain: string;
  /** Local mode: no public DNS/SSL/hosting claims. */
  localMode: boolean;

  api: { port: number; baseUrl: string };
  dashboard: { port: number };
  edge: { port: number; apiUpstream: string; dashboardUpstream: string };

  database: {
    type: 'sqlite' | 'postgres';
    dataDir: string;
    postgres: {
      host: string;
      port: number;
      db: string;
      user: string;
      password: string;
      url?: string;
    };
  };

  storage: { dataDir: string };

  limits: { maxUploadBytes: number; maxUploadFiles: number };

  session: { secret: string };
}

const toInt = (value: string | undefined, fallback: number): number => {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const toBool = (value: string | undefined, fallback: boolean): boolean => {
  if (value === undefined || value === '') return fallback;
  return value === 'true' || value === '1' || value === 'yes';
};

const env = (key: string, fallback = ''): string => {
  const value = process.env[key];
  return value !== undefined && value !== '' ? value : fallback;
};

export const loadConfig = (): QevoraConfig => {
  const sessionSecret = env('SESSION_SECRET');
  if (!sessionSecret || sessionSecret === 'replace-with-a-long-random-local-secret') {
    throw new Error(
      'SESSION_SECRET is not configured. Copy .env.example to .env and set a long random secret:\n' +
        "  node -e \"console.log(require('crypto').randomBytes(48).toString('base64url'))\"",
    );
  }
  if (sessionSecret.length < 32) {
    throw new Error('SESSION_SECRET must be at least 32 characters long.');
  }

  const dbType = env('DB_TYPE', 'sqlite');
  if (dbType !== 'sqlite' && dbType !== 'postgres') {
    throw new Error(`DB_TYPE must be 'sqlite' or 'postgres' (got '${dbType}').`);
  }

  const localBaseDomain = env('QEVORA_LOCAL_BASE_DOMAIN', 'qevora.local');
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(localBaseDomain)) {
    throw new Error('QEVORA_LOCAL_BASE_DOMAIN must be a valid domain name.');
  }

  const maxUploadMb = toInt(env('MAX_UPLOAD_MB'), 50);

  return {
    nodeEnv: (env('NODE_ENV', 'development') as QevoraConfig['nodeEnv']),
    localBaseDomain,
    localMode: toBool(env('QEVORA_LOCAL_MODE'), true),

    api: {
      port: toInt(env('PORT') || env('API_PORT'), 4000),
      baseUrl: env('API_BASE_URL', 'http://localhost:4000'),
    },
    dashboard: { port: toInt(env('DASHBOARD_PORT'), 3000) },
    edge: {
      port: toInt(env('EDGE_PORT'), 8080),
      apiUpstream: env('EDGE_API_UPSTREAM', 'http://localhost:4000'),
      dashboardUpstream: env('EDGE_DASHBOARD_UPSTREAM', 'http://localhost:3000'),
    },

    database: {
      type: dbType as QevoraConfig['database']['type'],
      dataDir: resolveDataDir(env('DB_DATA_DIR', '.data/db')),
      postgres: {
        host: env('POSTGRES_HOST', 'localhost'),
        port: toInt(env('POSTGRES_PORT'), 5432),
        db: env('POSTGRES_DB', 'qevora'),
        user: env('POSTGRES_USER', 'qevora'),
        password: env('POSTGRES_PASSWORD'),
        url: env('DATABASE_URL') || undefined,
      },
    },

    storage: { dataDir: resolveDataDir(env('STORAGE_DATA_DIR', '.data/storage')) },

    limits: {
      maxUploadBytes: maxUploadMb * 1024 * 1024,
      maxUploadFiles: toInt(env('MAX_UPLOAD_FILES'), 500),
    },

    session: { secret: sessionSecret },
  };
};
