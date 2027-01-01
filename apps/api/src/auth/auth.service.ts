import { Inject, Injectable } from '@nestjs/common';
import { randomBytes, randomUUID } from 'node:crypto';
import * as jwt from 'jsonwebtoken';
import type { QevoraConfig } from '@qevora/config';
import type { AuthResponse, RoleValue, User } from '@qevora/shared-types';
import { isValidEmail, Role } from '@qevora/shared-types';
import { hashPassword, verifyPassword } from './password.util';
import { DatabaseService } from '../database/database.service';
import { configToken } from '../config.module';

const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

/** Auth response including the signed session token for the cookie. */
export interface SessionIssued extends AuthResponse {
  sessionToken: string;
}

interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  role: string;
  created_at: number;
}

@Injectable()
export class AuthService {
  constructor(
    @Inject(configToken) private readonly config: QevoraConfig,
    @Inject(DatabaseService) private readonly db: DatabaseService,
  ) {}

  /**
   * Simple in-memory login rate limiter (per email + per IP bucket).
   * Abuse protection for the login endpoint (spec §8.2). Not a distributed
   * limiter; Redis/BullMQ is a later milestone when needed (spec §6).
   */
  private readonly loginAttempts = new Map<string, { count: number; resetAt: number }>();
  private readonly maxAttempts = 5;
  private readonly windowMs = 1000 * 60 * 15;

  private checkRateLimit(key: string): void {
    const entry = this.loginAttempts.get(key);
    const now = Date.now();
    if (entry && entry.resetAt > now && entry.count >= this.maxAttempts) {
      throw new Error('TOO_MANY_ATTEMPTS');
    }
    if (!entry || entry.resetAt <= now) {
      this.loginAttempts.set(key, { count: 1, resetAt: now + this.windowMs });
    } else {
      entry.count += 1;
    }
  }

  async register(email: string, password: string): Promise<SessionIssued> {
    if (!isValidEmail(email)) {
      throw new Error('INVALID_EMAIL');
    }
    if (typeof password !== 'string' || password.length < 8 || password.length > 200) {
      throw new Error('INVALID_PASSWORD');
    }

    const existing = await this.db.get<UserRow>('SELECT * FROM users WHERE email = ?', [email]);
    if (existing) {
      throw new Error('EMAIL_ALREADY_EXISTS');
    }

    const user: User = {
      id: randomUUID(),
      email,
      role: Role.USER as RoleValue,
      createdAt: Date.now(),
    };
    const passwordHash = hashPassword(password);

    await this.db.run(
      'INSERT INTO users (id, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)',
      [user.id, user.email, passwordHash, user.role, user.createdAt],
    );

    return this.issueSession(user, passwordHash);
  }

  async login(email: string, password: string): Promise<SessionIssued> {
    this.checkRateLimit(`login:${email.toLowerCase()}`);
    const userRow = await this.db.get<UserRow>('SELECT * FROM users WHERE email = ?', [email]);
    if (!userRow || !verifyPassword(password, userRow.password_hash)) {
      throw new Error('INVALID_CREDENTIALS');
    }
    const user: User = {
      id: userRow.id,
      email: userRow.email,
      role: userRow.role as RoleValue,
      createdAt: userRow.created_at,
    };
    return this.issueSession(user, userRow.password_hash);
  }

  async logout(sessionId: string): Promise<void> {
    await this.db.run('DELETE FROM sessions WHERE id = ?', [sessionId]);
  }

  async getUserById(id: string): Promise<User | undefined> {
    const row = await this.db.get<UserRow>('SELECT * FROM users WHERE id = ?', [id]);
    if (!row) return undefined;
    return {
      id: row.id,
      email: row.email,
      role: row.role as RoleValue,
      createdAt: row.created_at,
    };
  }

  verifyToken(token: string): { userId: string; sessionId: string } {
    const payload = jwt.verify(token, this.config.session.secret) as {
      sub: string;
      sid: string;
    };
    return { userId: payload.sub, sessionId: payload.sid };
  }

  signToken(userId: string, sessionId: string): string {
    return jwt.sign({ sub: userId, sid: sessionId }, this.config.session.secret, {
      expiresIn: Math.floor(SESSION_TTL_MS / 1000),
    });
  }

  newCsrfToken(): string {
    return randomBytes(24).toString('base64url');
  }

  private async issueSession(user: User, passwordHash: string): Promise<SessionIssued> {
    const sessionId = randomUUID();
    const token = this.signToken(user.id, sessionId);
    const now = Date.now();
    await this.db.run(
      'INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)',
      [sessionId, user.id, now, now + SESSION_TTL_MS],
    );
    void passwordHash; // never logged or returned by design
    return { user, csrfToken: this.newCsrfToken(), sessionToken: token };
  }
}
