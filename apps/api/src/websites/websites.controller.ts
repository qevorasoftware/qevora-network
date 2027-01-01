import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import type {
  ListResponse,
  UpdateWebsiteRequest,
  WebsiteResponse,
} from '@qevora/shared-types';
import type { Website } from '@qevora/shared-types';
import { AuthGuard, type AuthenticatedRequest } from '../auth/auth.guard';
import { WebsitesService } from './websites.service';
import { AuditService } from '../audit/audit.service';

class CreateWebsiteDto {
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name!: string;
}

class UpdateWebsiteDto implements UpdateWebsiteRequest {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name?: string;
}

@Controller('api/v1/websites')
@UseGuards(AuthGuard)
export class WebsitesController {
  constructor(
    @Inject(WebsitesService) private readonly websites: WebsitesService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  @Get()
  async list(@Req() req: AuthenticatedRequest): Promise<ListResponse<WebsiteResponse>> {
    const items = await this.websites.listForUser(req.user!.id);
    return {
      items: items.map((website) => ({
        website,
        previewPath: this.websites.previewPath(website),
      })),
    };
  }

  @Post()
  async create(@Req() req: AuthenticatedRequest, @Body() dto: CreateWebsiteDto): Promise<WebsiteResponse> {
    const website = await this.websites.create(req.user!.id, dto.name);
    await this.audit.record(req.user!.email, 'website.create', website.id, { slug: website.slug });
    return { website, previewPath: this.websites.previewPath(website) };
  }

  @Get(':id')
  async get(@Req() req: AuthenticatedRequest, @Param('id') id: string): Promise<WebsiteResponse> {
    const website = await this.websites.getForUser(req.user!.id, id);
    return { website, previewPath: this.websites.previewPath(website) };
  }

  @Patch(':id')
  async update(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateWebsiteDto,
  ): Promise<WebsiteResponse> {
    const website = await this.websites.update(req.user!.id, id, dto.name);
    await this.audit.record(req.user!.email, 'website.update', website.id, { name: website.name });
    return { website, previewPath: this.websites.previewPath(website) };
  }

  @Delete(':id')
  async remove(@Req() req: AuthenticatedRequest, @Param('id') id: string): Promise<{ ok: true }> {
    const website = await this.websites.getForUser(req.user!.id, id);
    await this.websites.remove(req.user!.id, id);
    await this.audit.record(req.user!.email, 'website.delete', website.id, { slug: website.slug });
    return { ok: true };
  }
}
