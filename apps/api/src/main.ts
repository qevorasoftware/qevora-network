import 'reflect-metadata';
import { config as loadDotenv } from 'dotenv';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { loadConfig } from '@qevora/config';
import { createLogger } from '@qevora/logger';
import { AppModule } from './app.module';

const logger = createLogger({ service: 'api' });

/** Loads the repo-root .env (searches upward from the current module). */
function loadEnvFromRepoRoot(): void {
  let dir = dirname(__filename);
  for (let i = 0; i < 6; i++) {
    const candidate = join(dir, '.env');
    if (existsSync(candidate)) {
      loadDotenv({ path: candidate });
      return;
    }
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
}

async function bootstrap(): Promise<void> {
  loadEnvFromRepoRoot();
  const config = loadConfig();
  const app = await NestFactory.create(AppModule, { logger: false });

  app.use(cookieParser());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
      exceptionFactory: (errors) => {
        const details: Record<string, string> = {};
        for (const error of errors) {
          details[error.property] = Object.values(error.constraints ?? {}).join('; ');
        }
        return new Error(`VALIDATION_FAILED: ${JSON.stringify(details)}`);
      },
    }),
  );

  // Local dev: allow the dashboard origin to call the API directly.
  app.enableCors({ origin: true, credentials: true });

  const document = SwaggerModule.createDocument(app, {
    openapi: '3.0.3',
    info: {
      title: 'Qevora Network API',
      version: '0.1.0',
      description:
        'Control plane API for local hosting. Local mode only: no public DNS/SSL/hosting is configured.',
    },
  });
  SwaggerModule.setup('api/docs', app, document);

  await app.listen(config.api.port, '0.0.0.0');
  logger.info('api listening', { port: config.api.port, url: config.api.baseUrl, localMode: config.localMode });
}

void bootstrap();
