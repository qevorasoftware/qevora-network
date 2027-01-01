import { Module } from '@nestjs/common';
import { DeploymentsController } from './deployments.controller';
import { DeploymentsService } from './deployments.service';
import { StorageModule } from '../storage/storage.module';
import { WebsitesModule } from '../websites/websites.module';

@Module({
  imports: [StorageModule, WebsitesModule],
  controllers: [DeploymentsController],
  providers: [DeploymentsService],
  exports: [DeploymentsService],
})
export class DeploymentsModule {}
