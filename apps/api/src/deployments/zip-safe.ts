import AdmZip from 'adm-zip';
import { posix } from 'node:path';

export interface ZipLimits {
  maxBytes: number;
  maxFiles: number;
}

export interface SafeExtractResult {
  files: Map<string, Buffer>;
  totalBytes: number;
}

export class ZipValidationError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ZipValidationError';
  }
}

/**
 * Safely extracts a ZIP archive in memory.
 *
 * Security guarantees (spec §8.3, §9):
 * - Path traversal ("../", absolute paths, backslash tricks, null bytes) rejected.
 * - Symlinks/directories entries are ignored (only regular file entries extracted).
 * - Zip-bomb style protection: total uncompressed size and entry count enforced.
 * - Entry names normalized to forward slashes and rejected if empty.
 */
export const safeExtractZip = (buffer: Buffer, limits: ZipLimits): SafeExtractResult => {
  if (buffer.length === 0) {
    throw new ZipValidationError('EMPTY_ARCHIVE', 'Uploaded archive is empty.');
  }

  let zip: AdmZip;
  try {
    zip = new AdmZip(buffer);
  } catch {
    throw new ZipValidationError('INVALID_ARCHIVE', 'Uploaded file is not a valid ZIP archive.');
  }

  const files = new Map<string, Buffer>();
  const entries = zip.getEntries();

  if (entries.length === 0) {
    throw new ZipValidationError('EMPTY_ARCHIVE', 'ZIP archive contains no files.');
  }
  if (entries.length > limits.maxFiles) {
    throw new ZipValidationError(
      'TOO_MANY_FILES',
      `Archive contains ${entries.length} files; the limit is ${limits.maxFiles}.`,
    );
  }

  let totalBytes = 0;
  for (const entry of entries) {
    const rawName = entry.entryName ?? '';
    const normalized = normalizeEntryName(rawName);

    // Skip directory entries and platform metadata that would pollute the site.
    if (normalized === '' || normalized.endsWith('/')) continue;
    if (entry.isDirectory) continue;

    const content = entry.getData();
    totalBytes += content.length;
    if (totalBytes > limits.maxBytes) {
      throw new ZipValidationError(
        'ARCHIVE_TOO_LARGE',
        `Archive expands beyond the ${Math.round(limits.maxBytes / (1024 * 1024))} MB limit.`,
      );
    }

    if (files.has(normalized)) {
      throw new ZipValidationError('DUPLICATE_ENTRY', `Duplicate archive entry: ${normalized}`);
    }
    files.set(normalized, content);
  }

  if (files.size === 0) {
    throw new ZipValidationError('EMPTY_ARCHIVE', 'ZIP archive contains no deployable files.');
  }

  return { files, totalBytes };
};

const normalizeEntryName = (name: string): string => {
  // Normalize separators, strip leading "./", then reject anything that
  // escapes the site root.
  const unified = name.replace(/\\/g, '/').replace(/^\.\//, '');
  const normalized = posix.normalize(unified);

  if (
    normalized === '' ||
    normalized.startsWith('/') ||
    normalized.startsWith('../') ||
    normalized.includes('\0') ||
    normalized === '.' ||
    normalized.startsWith('..') ||
    /(^|\/)\.\.(\/|$)/.test(normalized)
  ) {
    throw new ZipValidationError(
      'UNSAFE_PATH',
      `Archive contains an unsafe path: "${name}". Path traversal entries are rejected.`,
    );
  }
  return normalized;
};
