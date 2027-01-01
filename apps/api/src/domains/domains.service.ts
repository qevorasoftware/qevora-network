import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { QevoraConfig } from '@qevora/config';
import type { Domain, DomainResponse } from '@qevora/shared-types';
import { DomainStatus, isValidSlug } from '@qevora/shared-types';
import { DatabaseService } from '../database/database.service';
import { configToken } from '../config.module';
import { WebsitesService } from '../websites/websites.service';
import { StorageService } from '../storage/storage.service';

interface DomainRow {
  id: string;
  website_id: string;
  hostname: string;
  kind: string;
  canonical: string;
  status: string;
  created_at: number;
}

@Injectable()
export class DomainsService {
  constructor(
    @Inject(configToken) private readonly config: QevoraConfig,
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(WebsitesService) private readonly websites: WebsitesService,
    @Inject(StorageService) private readonly storage: StorageService,
  ) {}

  async listForWebsite(userId: string, websiteId: string): Promise<Domain[]> {
    await this.websites.getForUser(userId, websiteId);
    const rows = await this.db.all<DomainRow>(
      'SELECT * FROM domains WHERE website_id = ? ORDER BY created_at DESC',
      [websiteId],
    );
    return rows.map((row) => this.toEntity(row));
  }

  async create(
    userId: string,
    websiteId: string,
    subdomain: string,
    canonical: Domain['canonical'],
  ): Promise<Domain> {
    const website = await this.websites.getForUser(userId, websiteId);

    if (!isValidSlug(subdomain)) {
      throw new BadRequestException({
        error: {
          code: 'INVALID_SUBDOMAIN',
          message: 'Subdomain must be 3-63 chars, lowercase letters/digits/hyphens.',
        },
      });
    }

    const hostname = `${subdomain}.${this.config.localBaseDomain}`;
    const existing = await this.db.get<{ id: string }>('SELECT id FROM domains WHERE hostname = ?', [hostname]);
    if (existing) {
      throw new BadRequestException({
        error: { code: 'DOMAIN_TAKEN', message: `The hostname ${hostname} is already registered.` },
      });
    }

    const domain: Domain = {
      id: randomUUID(),
      websiteId: website.id,
      hostname,
      kind: 'subdomain',
      canonical,
      status: DomainStatus.VERIFIED,
      createdAt: Date.now(),
    };
    await this.db.run(
      'INSERT INTO domains (id, website_id, hostname, kind, canonical, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [domain.id, domain.websiteId, domain.hostname, domain.kind, domain.canonical, domain.status, domain.createdAt],
    );

    // Publish canonical policy to the local edge router (Host-header routing).
    this.storage.writeSiteMeta(website.slug, {
      slug: website.slug,
      canonical: domain.canonical,
      hostname: domain.hostname,
    });

    // Publish a filesystem-only alias so the edge (no DB access) can map the
    // Host-header subdomain label to this site's slug for domain routing.
    this.storage.writeDomainAlias(subdomain, website.slug);

    return domain;
  }

  /**
   * Local mock verification: the hostname is "verified" when the platform
   * recognizes it for local Host-header routing. Real DNS propagation checks
   * require a public DNS provider (Milestone 7, spec §8.9).
   */
  async verify(userId: string, domainId: string): Promise<Domain> {
    const row = await this.db.get<DomainRow>(
      'SELECT * FROM domains WHERE id = ? AND website_id IN (SELECT id FROM websites WHERE user_id = ?)',
      [domainId, userId],
    );
    if (!row) throw new NotFoundException({ error: { code: 'DOMAIN_NOT_FOUND', message: 'Domain not found.' } });
    if (row.status === DomainStatus.VERIFIED) return this.toEntity(row);
    await this.db.run('UPDATE domains SET status = ? WHERE id = ?', [DomainStatus.VERIFIED, domainId]);
    return this.toEntity({ ...row, status: DomainStatus.VERIFIED });
  }

  localRoutingHint(domain: Domain): DomainResponse {
    return {
      domain,
      localRoutingHint: this.localRoutingHintText(domain),
    };
  }

  private localRoutingHintText(domain: Domain): string {
    return this.config.localMode
      ? `Local mode: route ${domain.hostname} to the local edge router via Host header ` +
        `(e.g. add "127.0.0.1 ${domain.hostname}" to hosts, or use the preview path). ` +
        `Public DNS is NOT configured.`
      : `Public DNS record must be provisioned through the DNS provider adapter.`;
  }

  private toEntity(row: DomainRow): Domain {
    return {
      id: row.id,
      websiteId: row.website_id,
      hostname: row.hostname,
      kind: row.kind as Domain['kind'],
      canonical: row.canonical as Domain['canonical'],
      status: row.status as Domain['status'],
      createdAt: row.created_at,
    };
  }
}
