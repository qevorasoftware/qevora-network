import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { QevoraConfig } from '@qevora/config';
import type { Website } from '@qevora/shared-types';
import { slugify } from '@qevora/shared-types';
import { DatabaseService } from '../database/database.service';
import { configToken } from '../config.module';

interface WebsiteRow {
  id: string;
  user_id: string;
  name: string;
  slug: string;
  status: string;
  created_at: number;
  updated_at: number;
}

@Injectable()
export class WebsitesService {
  constructor(
    @Inject(configToken) private readonly config: QevoraConfig,
    @Inject(DatabaseService) private readonly db: DatabaseService,
  ) {}

  async listForUser(userId: string): Promise<Website[]> {
    const rows = await this.db.all<WebsiteRow>(
      'SELECT * FROM websites WHERE user_id = ? ORDER BY created_at DESC',
      [userId],
    );
    return rows.map((row) => this.toEntity(row));
  }

  async getForUser(userId: string, websiteId: string): Promise<Website> {
    const row = await this.db.get<WebsiteRow>(
      'SELECT * FROM websites WHERE id = ? AND user_id = ?',
      [websiteId, userId],
    );
    if (!row) throw new NotFoundException({ error: { code: 'WEBSITE_NOT_FOUND', message: 'Website not found.' } });
    return this.toEntity(row);
  }

  async create(userId: string, name: string): Promise<Website> {
    const trimmed = name.trim();
    if (trimmed.length === 0 || trimmed.length > 80) {
      throw new BadRequestException({ error: { code: 'INVALID_WEBSITE_NAME', message: 'Name must be 1-80 characters.' } });
    }
    const slug = slugify(trimmed);
    if (!slug) {
      throw new BadRequestException({
        error: { code: 'INVALID_WEBSITE_NAME', message: 'Name must contain letters or digits.' },
      });
    }
    const existing = await this.db.get<{ id: string }>('SELECT id FROM websites WHERE slug = ?', [slug]);
    if (existing) {
      throw new BadRequestException({
        error: { code: 'SLUG_TAKEN', message: `The slug "${slug}" is already taken. Choose another name.` },
      });
    }

    const website: Website = {
      id: randomUUID(),
      userId,
      name: trimmed,
      slug,
      status: 'local',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    await this.db.run(
      'INSERT INTO websites (id, user_id, name, slug, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [website.id, website.userId, website.name, website.slug, website.status, website.createdAt, website.updatedAt],
    );
    return website;
  }

  async update(userId: string, websiteId: string, name?: string): Promise<Website> {
    const current = await this.getForUser(userId, websiteId);
    if (!name) return current;
    const website = await this.getForUser(userId, websiteId);
    await this.db.run('UPDATE websites SET name = ?, updated_at = ? WHERE id = ? AND user_id = ?', [
      name.trim(),
      Date.now(),
      website.id,
      userId,
    ]);
    return { ...website, name: name.trim(), updatedAt: Date.now() };
  }

  async remove(userId: string, websiteId: string): Promise<void> {
    const website = await this.getForUser(userId, websiteId);
    await this.db.run('DELETE FROM websites WHERE id = ? AND user_id = ?', [website.id, userId]);
  }

  /** Local preview path served by the edge router (spec §8.1, §13). */
  previewPath(website: Website): string {
    return `/preview/${website.slug}`;
  }

  get localBaseDomain(): string {
    return this.config.localBaseDomain;
  }

  private toEntity(row: WebsiteRow): Website {
    return {
      id: row.id,
      userId: row.user_id,
      name: row.name,
      slug: row.slug,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}
