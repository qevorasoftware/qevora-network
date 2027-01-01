import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { IsIn, IsString, MaxLength, MinLength } from 'class-validator';
import type { DomainResponse, ListResponse } from '@qevora/shared-types';
import type { Domain } from '@qevora/shared-types';
import { AuthGuard, type AuthenticatedRequest } from '../auth/auth.guard';
import { DomainsService } from './domains.service';
import { AuditService } from '../audit/audit.service';

class CreateDomainDto {
  @IsString()
  @MinLength(3)
  @MaxLength(63)
  subdomain!: string;

  @IsIn(['www', 'non-www', 'both'])
  canonical!: Domain['canonical'];
}

@Controller('api/v1')
@UseGuards(AuthGuard)
export class DomainsController {
  constructor(
    @Inject(DomainsService) private readonly domains: DomainsService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  @Get('websites/:id/domains')
  async list(@Req() req: AuthenticatedRequest, @Param('id') websiteId: string): Promise<ListResponse<DomainResponse>> {
    const items = await this.domains.listForWebsite(req.user!.id, websiteId);
    return { items: items.map((domain) => this.domains.localRoutingHint(domain)) };
  }

  @Post('websites/:id/domains')
  async create(
    @Req() req: AuthenticatedRequest,
    @Param('id') websiteId: string,
    @Body() dto: CreateDomainDto,
  ): Promise<DomainResponse> {
    const domain = await this.domains.create(req.user!.id, websiteId, dto.subdomain, dto.canonical);
    await this.audit.record(req.user!.email, 'domain.create', domain.id, {
      hostname: domain.hostname,
      canonical: domain.canonical,
    });
    return this.domains.localRoutingHint(domain);
  }

  @Post('domains/:id/verify')
  async verify(@Req() req: AuthenticatedRequest, @Param('id') domainId: string): Promise<DomainResponse> {
    const domain = await this.domains.verify(req.user!.id, domainId);
    await this.audit.record(req.user!.email, 'domain.verify', domain.id, { hostname: domain.hostname });
    return this.domains.localRoutingHint(domain);
  }
}
