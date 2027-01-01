import { Controller, Get, Inject, Query, Req, UseGuards } from '@nestjs/common';
import type { AuditListResponse } from '@qevora/shared-types';
import { AuthGuard, type AuthenticatedRequest } from '../auth/auth.guard';
import { AuditService } from './audit.service';

@Controller('api/v1/audit')
@UseGuards(AuthGuard)
export class AuditController {
  constructor(@Inject(AuditService) private readonly audit: AuditService) {}

  @Get()
  async list(@Req() req: AuthenticatedRequest, @Query('limit') limit?: string): Promise<AuditListResponse> {
    const parsed = Number.parseInt(limit ?? '50', 10);
    const max = Number.isFinite(parsed) && parsed > 0 && parsed <= 200 ? parsed : 50;
    const events = await this.audit.list(req.user!.email, max);
    return { events };
  }
}
