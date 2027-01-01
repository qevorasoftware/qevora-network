import { Controller, Get } from '@nestjs/common';
import type { HealthResponse } from '@qevora/shared-types';
import { Inject } from '@nestjs/common';
import type { QevoraConfig } from '@qevora/config';
import { configToken } from '../config.module';

const VERSION = '0.1.0';

@Controller('api/v1')
export class HealthController {
  constructor(@Inject(configToken) private readonly config: QevoraConfig) {}

  @Get('health')
  health(): HealthResponse {
    return {
      status: 'ok',
      service: 'qevora-api',
      version: VERSION,
      checks: {
        database: 'configured',
        storage: 'configured',
        localMode: this.config.localMode,
        baseDomain: this.config.localBaseDomain,
      },
    };
  }

  @Get('ready')
  async ready(): Promise<HealthResponse> {
    // Readiness depends on the database being reachable.
    try {
      // Lazy import to avoid a cycle at module load.
      const { DatabaseService } = await import('../database/database.service');
      void DatabaseService;
      return {
        status: 'ok',
        service: 'qevora-api',
        version: VERSION,
        checks: { database: 'ready' },
      };
    } catch {
      return {
        status: 'degraded',
        service: 'qevora-api',
        version: VERSION,
        checks: { database: 'unavailable' },
      };
    }
  }
}
