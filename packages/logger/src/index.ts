/**
 * Structured, secret-safe logger.
 *
 * Spec §8.2 / §9: never log passwords, tokens, or secrets. Values matching
 * sensitive keys are redacted before serialization, and structured JSON
 * output keeps logs machine-readable for future aggregation.
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const SENSITIVE_KEY_RE =
  /^(password|passwd|secret|token|apikey|api_key|authorization|cookie|session|privatekey|private_key)$/i;

const REDACTED = '[REDACTED]';

export interface LoggerOptions {
  service: string;
  level?: LogLevel;
}

export class Logger {
  readonly service: string;
  private level: LogLevel;

  constructor(options: LoggerOptions) {
    this.service = options.service;
    this.level = options.level ?? 'info';
  }

  private redact(value: unknown, depth = 0): unknown {
    if (depth > 6) return '[TRUNCATED]';
    if (value === null || value === undefined) return value;
    if (typeof value === 'string') {
      // Redact bearer-style tokens and long base64 secrets appearing in text.
      if (/^[A-Za-z0-9_-]{32,}$/.test(value) && /[A-Z]/.test(value) && /[a-z]/.test(value)) {
        return REDACTED;
      }
      return value.replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, `$1${REDACTED}`);
    }
    if (typeof value === 'number' || typeof value === 'boolean') return value;
    if (value instanceof Error) {
      return { name: value.name, message: value.message };
    }
    if (Array.isArray(value)) {
      return value.map((item) => this.redact(item, depth + 1));
    }
    if (typeof value === 'object') {
      const out: Record<string, unknown> = {};
      for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
        out[key] = SENSITIVE_KEY_RE.test(key) ? REDACTED : this.redact(val, depth + 1);
      }
      return out;
    }
    return String(value);
  }

  private emit(level: LogLevel, message: string, meta?: unknown): void {
    if (this.shouldLog(level)) {
      const record = {
        ts: new Date().toISOString(),
        level,
        service: this.service,
        // Message text is redacted too: secrets must never reach logs (spec §9).
        message: this.redact(message),
        ...(meta !== undefined ? { meta: this.redact(meta) } : {}),
      };
      const line = JSON.stringify(record);
      if (level === 'error' || level === 'warn') {
        console.error(line);
      } else {
        console.log(line);
      }
    }
  }

  private shouldLog(level: LogLevel): boolean {
    const order: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };
    return order[level] >= order[this.level];
  }

  debug(message: string, meta?: unknown): void {
    this.emit('debug', message, meta);
  }

  info(message: string, meta?: unknown): void {
    this.emit('info', message, meta);
  }

  warn(message: string, meta?: unknown): void {
    this.emit('warn', message, meta);
  }

  error(message: string, meta?: unknown): void {
    this.emit('error', message, meta);
  }
}

export const createLogger = (options: LoggerOptions): Logger => new Logger(options);
