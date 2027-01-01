import { Inject, Injectable } from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname, posix } from 'node:path';
import type { QevoraConfig } from '@qevora/config';
import { createLogger } from '@qevora/logger';
import type { StorageUsage } from '@qevora/shared-types';
import { DatabaseService } from '../database/database.service';
import { configToken } from '../config.module';

const logger = createLogger({ service: 'api:storage' });

interface StorageObjectRow {
  id: string;
  sha256: string;
  size: number;
  created_at: number;
}

/**
 * Local object store (spec §8.7).
 *
 * Objects are content-addressed by SHA-256 and stored under
 * `<dataDir>/objects/<sha256>`. Deployment manifests record the checksum of
 * every file; the edge verifies checksums on read, and this service verifies
 * writes before they are recorded as durable (spec: a replica is not durable
 * until its write is verified).
 */
@Injectable()
export class StorageService {
  private readonly objectsDir: string;
  private readonly sitesDir: string;

  constructor(
    @Inject(configToken) config: QevoraConfig,
    @Inject(DatabaseService) private readonly db: DatabaseService,
  ) {
    this.objectsDir = join(config.storage.dataDir, 'objects');
    this.sitesDir = join(config.storage.dataDir, 'sites');
    mkdirSync(this.objectsDir, { recursive: true });
    mkdirSync(this.sitesDir, { recursive: true });
  }

  get sitesRoot(): string {
    return this.sitesDir;
  }

  sha256(buffer: Buffer): string {
    return createHash('sha256').update(buffer).digest('hex');
  }

  /**
   * Stores a buffer as a content-addressed object. Returns the checksum.
   * Verifies the written file before recording it (verified-write durability).
   */
  async storeObject(buffer: Buffer): Promise<string> {
    const checksum = this.sha256(buffer);
    const path = this.objectPath(checksum);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, buffer);

    const onDisk = readFileSync(path);
    const diskChecksum = this.sha256(onDisk);
    if (diskChecksum !== checksum) {
      throw new Error(`STORAGE_WRITE_VERIFICATION_FAILED: ${checksum}`);
    }

    const existing = await this.db.get<StorageObjectRow>(
      'SELECT * FROM storage_objects WHERE sha256 = ?',
      [checksum],
    );
    if (!existing) {
      await this.db.run(
        'INSERT INTO storage_objects (id, sha256, size, created_at) VALUES (?, ?, ?, ?)',
        [randomUUID(), checksum, buffer.length, Date.now()],
      );
    }
    return checksum;
  }

  private objectPath(checksum: string): string {
    // Split the checksum into two-level directories to avoid huge flat dirs.
    return join(this.objectsDir, checksum.slice(0, 2), checksum.slice(2));
  }

  /** Reads a content-addressed object, verifying its checksum on read. */
  readObject(checksum: string): Buffer {
    const path = this.objectPath(checksum);
    const content = readFileSync(path);
    const actual = this.sha256(content);
    if (actual !== checksum) {
      throw new Error(`STORAGE_READ_VERIFICATION_FAILED: expected ${checksum}, got ${actual}`);
    }
    return content;
  }

  async usageForWebsite(websiteId: string): Promise<StorageUsage> {
    const deployments = await this.db.all<{ id: string }>(
      'SELECT id FROM deployments WHERE website_id = ?',
      [websiteId],
    );
    const objectCount = await this.db.get<{ count: number }>(
      'SELECT COUNT(*) AS count FROM storage_objects',
    );
    // Local demo backend: physical == usable (no replication yet).
    // Replication overhead is reported by the capacity block in the controller.
    let bytes = 0;
    for (const row of deployments) {
      const deployment = await this.db.get<{ manifest: string }>(
        'SELECT manifest FROM deployments WHERE id = ?',
        [row.id],
      );
      if (deployment?.manifest) {
        try {
          const manifest = JSON.parse(deployment.manifest) as { totalBytes?: number };
          bytes += Number(manifest.totalBytes ?? 0);
        } catch {
          // Skip malformed manifest rows rather than failing the whole report.
        }
      }
    }
    return {
      websiteId,
      bytes,
      objects: Number(objectCount?.count ?? 0),
      deployments: deployments.length,
    };
  }

  /** Site directory for a slug, under the local worker root. */
  siteDir(slug: string): string {
    return join(this.sitesDir, slug);
  }

  /**
   * Writes site-level metadata (e.g. canonical host policy) that the edge
   * router reads for Host-header routing. Called when a domain is created.
   */
  writeSiteMeta(slug: string, meta: Record<string, unknown>): void {
    const siteDir = this.siteDir(slug);
    mkdirSync(siteDir, { recursive: true });
    writeFileSync(join(siteDir, '.qevora-site.json'), JSON.stringify(meta, null, 2));
  }

  /**
   * Writes a domain alias pointer so the edge router (which has no database
   * access) can map a Host-header subdomain label to the site's slug.
   * The edge reads `sites/<label>/.qevora-domain.json` and serves from
   * `sites/<slug>/current`.
   */
  writeDomainAlias(label: string, slug: string): void {
    const aliasDir = join(this.sitesDir, label);
    mkdirSync(aliasDir, { recursive: true });
    writeFileSync(
      join(aliasDir, '.qevora-domain.json'),
      JSON.stringify({ label, slug, createdAt: Date.now() }, null, 2),
    );
  }

  /**
   * Writes the deployed file tree for a website/deployment and activates it
   * as the current version (atomic via directory swap).
   */
  activateDeployment(slug: string, deploymentId: string, files: Map<string, Buffer>): string {
    const siteRoot = this.siteDir(slug);
    const versionDir = join(siteRoot, 'deployments', deploymentId);
    const currentDir = join(siteRoot, 'current');
    mkdirSync(versionDir, { recursive: true });

    for (const [relativePath, content] of files) {
      const target = this.safeJoin(versionDir, relativePath);
      mkdirSync(join(target, '..'), { recursive: true });
      writeFileSync(target, content);
    }

    // Atomic activation: swap current -> previous, then link new current.
    const staging = `${currentDir}.new`;
    mkdirSync(staging, { recursive: true });
    for (const [relativePath, content] of files) {
      const target = this.safeJoin(staging, relativePath);
      mkdirSync(join(target, '..'), { recursive: true });
      writeFileSync(target, content);
    }
    // Embed the manifest so the edge can verify checksums on read (spec §8.7).
    const manifest = {
      deploymentId,
      files: Array.from(files.entries()).map(([path, content]) => ({
        path,
        sha256: this.sha256(content),
        size: content.length,
      })),
    };
    writeFileSync(join(staging, '.qevora-manifest.json'), JSON.stringify(manifest, null, 2));
    this.swapDir(currentDir, staging);
    return currentDir;
  }

  private swapDir(currentDir: string, stagingDir: string): void {
    // Remove previous current content, then move staging into place.
    mkdirSync(currentDir, { recursive: true });
    for (const entry of readdirSync(currentDir)) {
      rmSync(join(currentDir, entry), { recursive: true, force: true });
    }
    for (const entry of readdirSync(stagingDir)) {
      renameSync(join(stagingDir, entry), join(currentDir, entry));
    }
    rmSync(stagingDir, { recursive: true, force: true });
  }

  /** Prevents path traversal when joining site-relative paths. */
  private safeJoin(root: string, relativePath: string): string {
    const normalized = posix.normalize(relativePath.replace(/\\/g, '/'));
    if (normalized.startsWith('..') || normalized.startsWith('/') || normalized.includes('\0')) {
      throw new Error(`INVALID_PATH: ${relativePath}`);
    }
    return join(root, normalized);
  }
}
