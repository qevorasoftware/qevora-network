import { describe, expect, it } from 'vitest';
import { Logger } from '../src/index';

const capture = () => {
  const lines: string[] = [];
  const original = { log: console.log, error: console.error };
  console.log = (...args: unknown[]) => lines.push(args.join(' '));
  console.error = (...args: unknown[]) => lines.push(args.join(' '));
  return { lines, restore: () => Object.assign(console, original) };
};

describe('Logger redaction (secrets never logged)', () => {
  it('redacts sensitive keys', () => {
    const logger = new Logger({ service: 'test' });
    const { lines, restore } = capture();
    try {
      logger.info('event', { username: 'alice', password: 'hunter2', token: 'abc123' });
      const line = lines[0];
      expect(line).toContain('"password":"[REDACTED]"');
      expect(line).toContain('"token":"[REDACTED]"');
      expect(line).toContain('"username":"alice"');
    } finally {
      restore();
    }
  });

  it('redacts bearer tokens in text', () => {
    const logger = new Logger({ service: 'test' });
    const { lines, restore } = capture();
    try {
      logger.info('auth header Bearer super-secret-token-value');
      expect(lines[0]).not.toContain('super-secret-token-value');
      expect(lines[0]).toContain('[REDACTED]');
    } finally {
      restore();
    }
  });

  it('redacts nested objects and arrays', () => {
    const logger = new Logger({ service: 'test' });
    const { lines, restore } = capture();
    try {
      logger.info('event', { user: { email: 'a@b.com', session: 'xyz' }, items: [{ apiKey: 'k' }] });
      const line = lines[0];
      expect(line).toContain('"session":"[REDACTED]"');
      expect(line).toContain('"apiKey":"[REDACTED]"');
      expect(line).toContain('"email":"a@b.com"');
    } finally {
      restore();
    }
  });

  it('respects log levels', () => {
    const logger = new Logger({ service: 'test', level: 'warn' });
    const { lines, restore } = capture();
    try {
      logger.debug('debug message');
      logger.info('info message');
      logger.warn('warn message');
      expect(lines).toHaveLength(1);
      expect(lines[0]).toContain('warn message');
    } finally {
      restore();
    }
  });
});
