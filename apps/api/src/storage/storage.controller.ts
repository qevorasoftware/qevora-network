import { Controller, Get, Inject, Param, Req, UseGuards } from '@nestjs/common';
import type { StorageUsageResponse } from '@qevora/shared-types';
import { AuthGuard, type AuthenticatedRequest } from '../auth/auth.guard';
import { StorageService } from './storage.service';
import { WebsitesService } from '../websites/websites.service';

@Controller('api/v1/storage')
@UseGuards(AuthGuard)
export class StorageController {
  constructor(
    @Inject(StorageService) private readonly storage: StorageService,
    @Inject(WebsitesService) private readonly websites: WebsitesService,
  ) {}

  @Get('usage')
  async usage(@Req() req: AuthenticatedRequest): Promise<StorageUsageResponse> {
    const websites = await this.websites.listForUser(req.user!.id);
    let totalBytes = 0;
    let totalObjects = 0;
    let totalDeployments = 0;
    for (const website of websites) {
      const usage = await this.storage.usageForWebsite(website.id);
      totalBytes += usage.bytes;
      totalObjects += usage.objects;
      totalDeployments += usage.deployments;
    }
    return {
      usage: {
        websiteId: 'all',
        bytes: totalBytes,
        objects: totalObjects,
        deployments: totalDeployments,
      },
      capacity: {
        physicalBytes: totalBytes,
        usableBytes: totalBytes,
        replicationFactor: 1,
        note:
          'Local demo backend: replication factor 1, physical capacity equals usable capacity. ' +
          'Distributed replication with verified replicas is implemented in Milestone 6.',
      },
    };
  }

  @Get('websites/:id')
  async websiteUsage(@Req() req: AuthenticatedRequest, @Param('id') id: string): Promise<StorageUsageResponse> {
    const website = await this.websites.getForUser(req.user!.id, id);
    const usage = await this.storage.usageForWebsite(website.id);
    return {
      usage,
      capacity: {
        physicalBytes: usage.bytes,
        usableBytes: usage.bytes,
        replicationFactor: 1,
        note: 'Local demo backend: physical capacity equals usable capacity.',
      },
    };
  }
}
