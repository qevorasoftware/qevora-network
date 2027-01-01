import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { IsEmail, IsString, MinLength } from 'class-validator';
import type { AuthRegisterRequest, AuthResponse } from '@qevora/shared-types';
import { AuthService, type SessionIssued } from './auth.service';
import { AuthGuard, type AuthenticatedRequest } from './auth.guard';

class RegisterDto implements AuthRegisterRequest {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;
}

class LoginDto {
  @IsString()
  @MinLength(1)
  email!: string;

  @IsString()
  @MinLength(1)
  password!: string;
}

const SESSION_COOKIE = 'qevora_session';
const CSRF_COOKIE = 'qevora_csrf';
const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: false, // local dev; set true behind TLS in production
  path: '/',
};

@Controller('api/v1/auth')
export class AuthController {
  constructor(@Inject(AuthService) private readonly auth: AuthService) {}

  @Post('register')
  async register(@Body() dto: RegisterDto, @Res({ passthrough: true }) res: Response): Promise<AuthResponse> {
    let result: SessionIssued;
    try {
      result = await this.auth.register(dto.email, dto.password);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'UNKNOWN';
      throw new BadRequestException({
        error: {
          code: message,
          message:
            message === 'EMAIL_ALREADY_EXISTS'
              ? 'An account with this email already exists.'
              : message === 'INVALID_EMAIL'
                ? 'Please provide a valid email address.'
                : message === 'INVALID_PASSWORD'
                  ? 'Password must be at least 8 characters.'
                  : 'Registration failed.',
        },
      });
    }
    this.setSessionCookies(res, result);
    return this.toResponse(result);
  }

  @Post('login')
  @HttpCode(200)
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response): Promise<AuthResponse> {
    let result: SessionIssued;
    try {
      result = await this.auth.login(dto.email, dto.password);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'UNKNOWN';
      throw new UnauthorizedException({
        error: {
          code: message === 'TOO_MANY_ATTEMPTS' ? 'RATE_LIMITED' : 'INVALID_CREDENTIALS',
          message:
            message === 'TOO_MANY_ATTEMPTS'
              ? 'Too many login attempts. Try again later.'
              : 'Invalid email or password.',
        },
      });
    }
    this.setSessionCookies(res, result);
    return this.toResponse(result);
  }

  @Post('logout')
  @HttpCode(200)
  @UseGuards(AuthGuard)
  async logout(@Req() req: AuthenticatedRequest, @Res({ passthrough: true }) res: Response): Promise<{ ok: true }> {
    if (req.sessionId) {
      await this.auth.logout(req.sessionId);
    }
    res.clearCookie(SESSION_COOKIE, { path: '/' });
    res.clearCookie(CSRF_COOKIE, { path: '/' });
    return { ok: true };
  }

  @Get('me')
  @UseGuards(AuthGuard)
  async me(@Req() req: AuthenticatedRequest): Promise<AuthResponse> {
    return {
      user: req.user!,
      csrfToken: req.cookies?.[CSRF_COOKIE] ?? '',
    };
  }

  private setSessionCookies(res: Response, result: SessionIssued): void {
    res.cookie(SESSION_COOKIE, result.sessionToken, COOKIE_OPTIONS);
    // Double-submit CSRF cookie: readable by the dashboard so it can echo it
    // back in the X-CSRF-Token header (spec §9 CSRF protection).
    res.cookie(CSRF_COOKIE, result.csrfToken, { ...COOKIE_OPTIONS, httpOnly: false });
  }

  private toResponse(result: SessionIssued): AuthResponse {
    return { user: result.user, csrfToken: result.csrfToken };
  }
}
