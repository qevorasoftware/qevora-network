import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '../src/auth/password.util';

describe('password hashing (scrypt)', () => {
  it('hashes and verifies a correct password', () => {
    const stored = hashPassword('correct horse battery staple');
    expect(stored.startsWith('scrypt$')).toBe(true);
    expect(verifyPassword('correct horse battery staple', stored)).toBe(true);
  });

  it('rejects an incorrect password', () => {
    const stored = hashPassword('correct horse battery staple');
    expect(verifyPassword('wrong password', stored)).toBe(false);
  });

  it('produces different hashes for the same password (salt)', () => {
    expect(hashPassword('same')).not.toBe(hashPassword('same'));
  });

  it('rejects malformed hash strings', () => {
    expect(verifyPassword('anything', 'not-a-hash')).toBe(false);
    expect(verifyPassword('anything', 'md5$aa$bb')).toBe(false);
  });
});
