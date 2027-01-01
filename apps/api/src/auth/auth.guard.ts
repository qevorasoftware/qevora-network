import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import type { RoleValue, User } from '@qevora/shared-types';
import { AuthService } from './auth.service';

export interface AuthenticatedRequest extends Request {
  user?: User;
  sessionId?: string;
}

/**
 * Session guard: validates the session cookie and attaches the user.
 * Also enforces the double-submit CSRF token for unsafe methods (spec §9).
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(@Inject(AuthService) private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    if (request.method === 'OPTIONS') return true;

    const token = request.cookies?.['qevora_session'];
    if (!token) {
      throw new UnauthorizedException({ error: { code: 'UNAUTHENTICATED', message: 'Sign in required.' } });
    }

    let payload: { userId: string; sessionId: string };
    try {
      payload = this.auth.verifyToken(token);
    } catch {
      throw new UnauthorizedException({ error: { code: 'UNAUTHENTICATED', message: 'Invalid or expired session.' } });
    }

    const user = await this.auth.getUserById(payload.userId);
    if (!user) {
      throw new UnauthorizedException({ error: { code: 'UNAUTHENTICATED', message: 'User not found.' } });
    }

    const session = await this.auth['db'].get<{ id: string; expires_at: number }>(
      'SELECT id, expires_at FROM sessions WHERE id = ?',
      [payload.sessionId],
    );
    if (!session || session.expires_at < Date.now()) {
      throw new UnauthorizedException({ error: { code: 'UNAUTHENTICATED', message: 'Session expired.' } });
    }

    // CSRF: double-submit cookie must match the X-CSRF-Token header.
    if (!['GET', 'HEAD'].includes(request.method)) {
      const cookieToken = request.cookies?.['qevora_csrf'];
      const headerToken = request.headers['x-csrf-token'];
      if (!cookieToken || cookieToken !== headerToken) {
        throw new UnauthorizedException({
          error: { code: 'CSRF_FAILED', message: 'CSRF token missing or invalid.' },
        });
      }
    }

    request.user = user;
    request.sessionId = payload.sessionId;
    return true;
  }
}

/** Admin-only guard for privileged endpoints (spec §8.2 RBAC). */
@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = request.user;
    if (!user || (user.role as RoleValue) !== 'admin') {
      throw new UnauthorizedException({ error: { code: 'FORBIDDEN', message: 'Admin role required.' } });
    }
    return true;
  }
}
