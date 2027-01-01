import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { AuditEvent } from '@qevora/shared-types';
import { DatabaseService } from '../database/database.service';

interface AuditRow {
  id: string;
  actor: string;
  action: string;
  target: string;
  detail: string;
  created_at: number;
}

/** Audit trail for privileged actions (spec §8.12, §9). */
@Injectable()
export class AuditService {
  constructor(@Inject(DatabaseService) private readonly db: DatabaseService) {}

  async record(
    actor: string,
    action: string,
    target: string,
    detail: Record<string, unknown> = {},
  ): Promise<void> {
    const event: AuditEvent = {
      id: randomUUID(),
      actor,
      action,
      target,
      detail,
      createdAt: Date.now(),
    };
    await this.db.run(
      'INSERT INTO audit_events (id, actor, action, target, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [event.id, event.actor, event.action, event.target, JSON.stringify(event.detail), event.createdAt],
    );
  }

  async list(actor: string, limit = 50): Promise<AuditEvent[]> {
    const rows = await this.db.all<AuditRow>(
      'SELECT * FROM audit_events WHERE actor = ? ORDER BY created_at DESC LIMIT ?',
      [actor, limit],
    );
    return rows.map((row) => ({
      id: row.id,
      actor: row.actor,
      action: row.action,
      target: row.target,
      detail: JSON.parse(row.detail) as Record<string, unknown>,
      createdAt: row.created_at,
    }));
  }
}
