import { Global, Module } from '@nestjs/common';
import { loadConfig, type QevoraConfig } from '@qevora/config';

/**
 * Loads and provides the validated Qevora config to every module.
 * Fails fast if required settings (e.g. SESSION_SECRET) are missing.
 */
@Global()
@Module({
  providers: [
    {
      provide: 'QEVORA_CONFIG',
      useFactory: (): QevoraConfig => loadConfig(),
    },
  ],
  exports: ['QEVORA_CONFIG'],
})
export class AppConfigModule {}

export const configToken = 'QEVORA_CONFIG';

/** Typed injection helper for the config token. */
export const useQevoraConfig = (): QevoraConfig => {
  throw new Error('useQevoraConfig must be used inside an injectable constructor');
};
