import { describe, expect, it } from 'vitest';
import AdmZip from 'adm-zip';
import { ZipValidationError, safeExtractZip } from '../src/deployments/zip-safe';

const makeZip = (entries: Record<string, string | Buffer>): Buffer => {
  const zip = new AdmZip();
  for (const [name, content] of Object.entries(entries)) {
    zip.addFile(name, Buffer.from(content));
  }
  return zip.toBuffer();
};

/**
 * Crafts an archive with an unsanitized entry name. adm-zip sanitizes
 * traversal names on addFile, so the name is patched on the entry before
 * the buffer is written — producing a real malicious archive.
 */
const makeZipWithRawEntry = (rawName: string, content = 'x'): Buffer => {
  const zip = new AdmZip();
  zip.addFile('placeholder.txt', Buffer.from(content));
  zip.getEntries()[0].entryName = rawName;
  return zip.toBuffer();
};

/** Crafts an archive with two entries sharing the same name. */
const makeZipWithDuplicate = (): Buffer => {
  const zip = new AdmZip();
  zip.addFile('a.txt', Buffer.from('first'));
  zip.addFile('b.txt', Buffer.from('second'));
  zip.getEntries()[1].entryName = 'a.txt';
  return zip.toBuffer();
};

const limits = { maxBytes: 10 * 1024 * 1024, maxFiles: 100 };

describe('safeExtractZip', () => {
  it('extracts a normal archive', () => {
    const buffer = makeZip({
      'index.html': '<h1>Hello</h1>',
      'assets/style.css': 'body {}',
    });
    const result = safeExtractZip(buffer, limits);
    expect(result.files.size).toBe(2);
    expect(result.files.get('index.html')?.toString()).toContain('Hello');
    expect(result.files.get('assets/style.css')?.toString()).toBe('body {}');
  });

  it('rejects empty archives', () => {
    expect(() => safeExtractZip(makeZip({}), limits)).toThrow(ZipValidationError);
    expect(() => safeExtractZip(Buffer.alloc(0), limits)).toThrow(ZipValidationError);
  });

  it('rejects path traversal entries (spec §8.3)', () => {
    for (const unsafe of [
      '../evil.html',
      '..%2fevil.html',
      '/absolute.html',
      'a/../../b.html',
      '..\\evil.html',
    ]) {
      const buffer = makeZipWithRawEntry(unsafe);
      expect(() => safeExtractZip(buffer, limits), unsafe).toThrow(ZipValidationError);
    }
  });

  it('rejects archives that exceed the file-count limit', () => {
    const entries: Record<string, string> = {};
    for (let i = 0; i < 5; i++) entries[`f${i}.txt`] = 'x';
    const buffer = makeZip(entries);
    expect(() => safeExtractZip(buffer, { maxBytes: 1024 * 1024, maxFiles: 3 })).toThrow(
      ZipValidationError,
    );
  });

  it('rejects archives that expand beyond the byte limit (zip-bomb guard)', () => {
    const big = Buffer.alloc(2 * 1024 * 1024, 'a');
    const buffer = makeZip({ 'big.bin': big });
    expect(() => safeExtractZip(buffer, { maxBytes: 1024 * 1024, maxFiles: 100 })).toThrow(
      ZipValidationError,
    );
  });

  it('ignores directory entries', () => {
    const zip = new AdmZip();
    zip.addFile('folder/', Buffer.alloc(0));
    zip.addFile('folder/index.html', Buffer.from('ok'));
    const result = safeExtractZip(zip.toBuffer(), limits);
    expect(result.files.size).toBe(1);
    expect(result.files.has('folder/')).toBe(false);
  });

  it('rejects duplicate entries', () => {
    expect(() => safeExtractZip(makeZipWithDuplicate(), limits)).toThrow(ZipValidationError);
  });

  it('rejects invalid (non-zip) data', () => {
    expect(() => safeExtractZip(Buffer.from('not a zip at all'), limits)).toThrow(
      ZipValidationError,
    );
  });
});
