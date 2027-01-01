import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { QevoraConfig } from '@qevora/config';
import { createLogger } from '@qevora/logger';
import type { Deployment, DeploymentManifest, DeploymentManifestFile } from '@qevora/shared-types';
import { DeploymentStatus } from '@qevora/shared-types';
import { DatabaseService } from '../database/database.service';
import { configToken } from '../config.module';
import { StorageService } from '../storage/storage.service';
import { WebsitesService } from '../websites/websites.service';
import { ZipValidationError, safeExtractZip } from './zip-safe';

const logger = createLogger({ service: 'api:deployments' });

interface DeploymentRow {
  id: string;
  website_id: string;
  version: number;
  status: string;
  archive_sha256: string;
  manifest: string;
  created_at: number;
  activated_at: number | null;
}

@Injectable()
export class DeploymentsService {
  constructor(
    @Inject(configToken) private readonly config: QevoraConfig,
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(StorageService) private readonly storage: StorageService,
    @Inject(WebsitesService) private readonly websites: WebsitesService,
  ) {}

  async deploy(
    userId: string,
    websiteId: string,
    buffer: Buffer,
  ): Promise<Deployment> {
    const website = await this.websites.getForUser(userId, websiteId);

    let extracted;
    try {
      extracted = safeExtractZip(buffer, {
        maxBytes: this.config.limits.maxUploadBytes,
        maxFiles: this.config.limits.maxUploadFiles,
      });
    } catch (error) {
      if (error instanceof ZipValidationError) {
        throw new BadRequestException({
          error: { code: error.code, message: error.message },
        });
      }
      throw error;
    }

    const archiveSha256 = this.storage.sha256(buffer);
    const nextVersion = await this.nextVersion(website.id);
    const deploymentId = randomUUID();

    // Store each file as a verified content-addressed object (spec §8.7).
    const manifestFiles: DeploymentManifestFile[] = [];
    for (const [path, content] of extracted.files) {
      const checksum = await this.storage.storeObject(content);
      manifestFiles.push({ path, sha256: checksum, size: content.length });
    }
    const manifest: DeploymentManifest = {
      deploymentId,
      websiteId: website.id,
      version: nextVersion,
      files: manifestFiles,
      totalBytes: extracted.totalBytes,
    };

    const deployment: Deployment = {
      id: deploymentId,
      websiteId: website.id,
      version: nextVersion,
      status: DeploymentStatus.DEPLOYING,
      archiveSha256,
      manifest,
      createdAt: Date.now(),
      activatedAt: null,
    };

    await this.db.transaction(async () => {
      await this.db.run(
        'INSERT INTO deployments (id, website_id, version, status, archive_sha256, manifest, created_at, activated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [deployment.id, deployment.websiteId, deployment.version, deployment.status,
          deployment.archiveSha256, JSON.stringify(deployment.manifest), deployment.createdAt, null],
      );
      await this.db.run('UPDATE websites SET status = ?, updated_at = ? WHERE id = ?', [
        DeploymentStatus.DEPLOYING,
        Date.now(),
        website.id,
      ]);
    });

    // Activate the deployment in the local worker (spec §8.3 readiness).
    try {
      this.storage.activateDeployment(website.slug, deployment.id, extracted.files);
      deployment.status = DeploymentStatus.LIVE;
      deployment.activatedAt = Date.now();
      await this.db.run(
        'UPDATE deployments SET status = ?, activated_at = ? WHERE id = ?',
        [deployment.status, deployment.activatedAt, deployment.id],
      );
      await this.db.run('UPDATE websites SET status = ?, updated_at = ? WHERE id = ?', [
        DeploymentStatus.LIVE,
        Date.now(),
        website.id,
      ]);
    } catch (error) {
      deployment.status = DeploymentStatus.FAILED;
      await this.db.run('UPDATE deployments SET status = ? WHERE id = ?', [deployment.status, deployment.id]);
      await this.db.run('UPDATE websites SET status = ?, updated_at = ? WHERE id = ?', [
        DeploymentStatus.FAILED,
        Date.now(),
        website.id,
      ]);
      logger.error('deployment activation failed', { websiteId: website.id, error: String(error) });
      throw new BadRequestException({
        error: { code: 'DEPLOY_FAILED', message: 'Deployment failed during activation. See logs.' },
      });
    }

    logger.info('deployment activated', {
      websiteId: website.id,
      slug: website.slug,
      version: deployment.version,
      files: manifestFiles.length,
      bytes: extracted.totalBytes,
    });
    return deployment;
  }

  async listForWebsite(userId: string, websiteId: string): Promise<Deployment[]> {
    await this.websites.getForUser(userId, websiteId);
    const rows = await this.db.all<DeploymentRow>(
      'SELECT * FROM deployments WHERE website_id = ? ORDER BY version DESC',
      [websiteId],
    );
    return rows.map((row) => this.toEntity(row));
  }

  async getForUser(userId: string, deploymentId: string): Promise<Deployment> {
    const row = await this.db.get<DeploymentRow>(
      'SELECT * FROM deployments WHERE id = ?',
      [deploymentId],
    );
    if (!row) throw new NotFoundException({ error: { code: 'DEPLOYMENT_NOT_FOUND', message: 'Deployment not found.' } });
    const website = await this.websites.getForUser(userId, row.website_id);
    void website;
    return this.toEntity(row);
  }

  /** Rolls back to a previous deployment version (spec §8.3). */
  async rollback(
    userId: string,
    websiteId: string,
    deploymentId: string,
  ): Promise<Deployment> {
    const target = await this.getForUser(userId, deploymentId);
    if (target.websiteId !== websiteId) {
      throw new BadRequestException({ error: { code: 'MISMATCHED_DEPLOYMENT', message: 'Deployment belongs to a different website.' } });
    }
    const website = await this.websites.getForUser(userId, websiteId);

    // Rebuild the file tree from the stored manifest (objects are content-addressed).
    const files = new Map<string, Buffer>();
    for (const file of target.manifest.files) {
      files.set(file.path, this.readObject(file.sha256));
    }
    this.storage.activateDeployment(website.slug, target.id, files);

    const rolled = await this.db.get<DeploymentRow>('SELECT * FROM deployments WHERE id = ?', [deploymentId]);
    if (!rolled) throw new NotFoundException({ error: { code: 'DEPLOYMENT_NOT_FOUND', message: 'Deployment not found.' } });
    const deployment = this.toEntity(rolled);
    await this.db.run('UPDATE websites SET status = ?, updated_at = ? WHERE id = ?', [
      DeploymentStatus.LIVE,
      Date.now(),
      website.id,
    ]);
    logger.info('deployment rolled back', { websiteId: website.id, version: deployment.version });
    return deployment;
  }

  private readObject(checksum: string): Buffer {
    return this.storage.readObject(checksum);
  }

  private async nextVersion(websiteId: string): Promise<number> {
    const row = await this.db.get<{ max_version: number | null }>(
      'SELECT MAX(version) AS max_version FROM deployments WHERE website_id = ?',
      [websiteId],
    );
    return (row?.max_version ?? 0) + 1;
  }

  private toEntity(row: DeploymentRow): Deployment {
    return {
      id: row.id,
      websiteId: row.website_id,
      version: row.version,
      status: row.status as Deployment['status'],
      archiveSha256: row.archive_sha256,
      manifest: JSON.parse(row.manifest) as DeploymentManifest,
      createdAt: row.created_at,
      activatedAt: row.activated_at,
    };
  }
}
