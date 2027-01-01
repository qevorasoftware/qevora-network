import { describe, expect, it } from 'vitest';
import {
  isValidEmail,
  isValidSlug,
  normalizeArchivePath,
  slugify,
} from '../src/validation';

describe('validation helpers', () => {
  it('slugify produces URL-safe slugs', () => {
    expect(slugify('My Test Site!')).toBe('my-test-site');
    expect(slugify('  Spaced  Name ')).toBe('spaced-name');
    expect(slugify('UPPER Case')).toBe('upper-case');
    expect(slugify('---')).toBe('');
  });

  it('isValidSlug accepts valid slugs and rejects bad ones', () => {
    expect(isValidSlug('my-site')).toBe(true);
    expect(isValidSlug('a1')).toBe(true);
    expect(isValidSlug('')).toBe(false);
    expect(isValidSlug('-bad')).toBe(false);
    expect(isValidSlug('bad-')).toBe(false);
    expect(isValidSlug('UPPER')).toBe(false);
    expect(isValidSlug('has space')).toBe(false);
    expect(isValidSlug('a'.repeat(64))).toBe(false);
  });

  it('isValidEmail validates emails', () => {
    expect(isValidEmail('user@example.com')).toBe(true);
    expect(isValidEmail('no-at-sign')).toBe(false);
    expect(isValidEmail('a@b')).toBe(false);
    expect(isValidEmail('')).toBe(false);
  });

  it('normalizeArchivePath strips leading slashes', () => {
    expect(normalizeArchivePath('/index.html')).toBe('index.html');
    expect(normalizeArchivePath('assets/app.js')).toBe('assets/app.js');
    expect(normalizeArchivePath('/a//b/')).toBe('a//b');
  });
});
