import {
  BadRequestException,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import type {
  DeploymentListResponse,
  DeploymentResponse,
} from '@qevora/shared-types';
import { AuthGuard, type AuthenticatedRequest } from '../auth/auth.guard';
import { DeploymentsService } from './deployments.service';
import { WebsitesService } from '../websites/websites.service';
import { AuditService } from '../audit/audit.service';
import type { QevoraConfig } from '@qevora/config';
import { Inject } from '@nestjs/common';
import { configToken } from '../config.module';

// Module-level upload limit for the multer interceptor. Decorator arguments
// are evaluated at class-definition time, so this must not reference `this`.
const UPLOAD_LIMIT_BYTES = (() => {
  const mb = Number.parseInt(process.env.MAX_UPLOAD_MB ?? '50', 10);
  const valid = Number.isFinite(mb) && mb > 0 ? mb : 50;
  return valid * 1024 * 1024;
})();

@Controller('api/v1')
@UseGuards(AuthGuard)
export class DeploymentsController {
  constructor(
    @Inject(configToken) private readonly config: QevoraConfig,
    @Inject(DeploymentsService) private readonly deployments: DeploymentsService,
    @Inject(WebsitesService) private readonly websites: WebsitesService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  @Post('websites/:id/deployments')
  @UseInterceptors(
    FileInterceptor('archive', {
      storage: memoryStorage(),
      limits: { fileSize: UPLOAD_LIMIT_BYTES },
    }),
  )
  async create(
    @Req() req: AuthenticatedRequest,
    @Param('id') websiteId: string,
    @UploadedFile() file?: { buffer: Buffer; originalname: string; size: number },
  ): Promise<DeploymentResponse> {
    if (!file || !file.buffer) {
      throw new BadRequestException({
        error: { code: 'MISSING_ARCHIVE', message: 'Provide a ZIP archive in the "archive" field.' },
      });
    }
    const deployment = await this.deployments.deploy(req.user!.id, websiteId, file.buffer);
    const website = await this.websites.getForUser(req.user!.id, websiteId);
    await this.audit.record(req.user!.email, 'deployment.create', deployment.id, {
      websiteId,
      version: deployment.version,
      bytes: deployment.manifest.totalBytes,
    });
    return { deployment, previewPath: this.websites.previewPath(website) };
  }

  @Get('websites/:id/deployments')
  async list(@Req() req: AuthenticatedRequest, @Param('id') websiteId: string): Promise<DeploymentListResponse> {
    const items = await this.deployments.listForWebsite(req.user!.id, websiteId);
    return { deployments: items };
  }

  @Get('deployments/:id')
  async get(@Req() req: AuthenticatedRequest, @Param('id') id: string): Promise<DeploymentResponse> {
    const deployment = await this.deployments.getForUser(req.user!.id, id);
    const website = await this.websites.getForUser(req.user!.id, deployment.websiteId);
    return { deployment, previewPath: this.websites.previewPath(website) };
  }

  @Post('deployments/:id/rollback')
  async rollback(
    @Req() req: AuthenticatedRequest,
    @Param('id') deploymentId: string,
  ): Promise<DeploymentResponse> {
    const deployment = await this.deployments.getForUser(req.user!.id, deploymentId);
    const rolled = await this.deployments.rollback(req.user!.id, deployment.websiteId, deploymentId);
    const website = await this.websites.getForUser(req.user!.id, deployment.websiteId);
    await this.audit.record(req.user!.email, 'deployment.rollback', rolled.id, {
      websiteId: deployment.websiteId,
      version: rolled.version,
    });
    return { deployment: rolled, previewPath: this.websites.previewPath(website) };
  }
}
