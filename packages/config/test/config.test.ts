import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/index';

const BASE_ENV = {
  SESSION_SECRET: 'a-secret-that-is-long-enough-for-tests-1234567890',
  QEVORA_LOCAL_BASE_DOMAIN: 'qevora.local',
};

const withEnv = (env: Record<string, string | undefined>) => {
  const saved: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries({ ...BASE_ENV, ...env })) {
    saved[key] = process.env[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  return () => {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  };
};

describe('loadConfig', () => {
  it('loads defaults with sqlite', () => {
    const restore = withEnv({});
    try {
      const config = loadConfig();
      expect(config.database.type).toBe('sqlite');
      expect(config.api.port).toBe(4000);
      expect(config.dashboard.port).toBe(3000);
      expect(config.edge.port).toBe(8080);
      expect(config.localMode).toBe(true);
      expect(config.limits.maxUploadBytes).toBe(50 * 1024 * 1024);
    } finally {
      restore();
    }
  });

  it('respects overrides', () => {
    const restore = withEnv({ API_PORT: '5000', MAX_UPLOAD_MB: '10', QEVORA_LOCAL_MODE: 'false' });
    try {
      const config = loadConfig();
      expect(config.api.port).toBe(5000);
      expect(config.limits.maxUploadBytes).toBe(10 * 1024 * 1024);
      expect(config.localMode).toBe(false);
    } finally {
      restore();
    }
  });

  it('fails when SESSION_SECRET is missing', () => {
    const restore = withEnv({ SESSION_SECRET: undefined });
    try {
      expect(() => loadConfig()).toThrow(/SESSION_SECRET/);
    } finally {
      restore();
    }
  });

  it('fails when SESSION_SECRET is the placeholder', () => {
    const restore = withEnv({ SESSION_SECRET: 'replace-with-a-long-random-local-secret' });
    try {
      expect(() => loadConfig()).toThrow(/SESSION_SECRET/);
    } finally {
      restore();
    }
  });

  it('fails on invalid DB_TYPE', () => {
    const restore = withEnv({ DB_TYPE: 'mysql' });
    try {
      expect(() => loadConfig()).toThrow(/DB_TYPE/);
    } finally {
      restore();
    }
  });

  it('fails on invalid base domain', () => {
    const restore = withEnv({ QEVORA_LOCAL_BASE_DOMAIN: 'not a domain' });
    try {
      expect(() => loadConfig()).toThrow(/QEVORA_LOCAL_BASE_DOMAIN/);
    } finally {
      restore();
    }
  });
});
