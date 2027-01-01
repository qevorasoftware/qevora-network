import { Module } from '@nestjs/common';
import { DomainsController } from './domains.controller';
import { DomainsService } from './domains.service';
import { WebsitesModule } from '../websites/websites.module';
import { StorageModule } from '../storage/storage.module';

@Module({
  imports: [WebsitesModule, StorageModule],
  controllers: [DomainsController],
  providers: [DomainsService],
  exports: [DomainsService],
})
export class DomainsModule {}
