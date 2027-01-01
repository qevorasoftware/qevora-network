import { Module } from '@nestjs/common';
import { AppConfigModule } from './config.module';
import { DatabaseModule } from './database/database.module';
import { AuthModule } from './auth/auth.module';
import { WebsitesModule } from './websites/websites.module';
import { DeploymentsModule } from './deployments/deployments.module';
import { DomainsModule } from './domains/domains.module';
import { StorageModule } from './storage/storage.module';
import { AuditModule } from './audit/audit.module';
import { HealthController } from './health/health.controller';
import { AuditController } from './audit/audit.controller';

@Module({
  imports: [
    AppConfigModule,
    DatabaseModule,
    AuditModule,
    AuthModule,
    WebsitesModule,
    DeploymentsModule,
    DomainsModule,
    StorageModule,
  ],
  controllers: [HealthController, AuditController],
})
export class AppModule {}
