/**
 * Shared input validation helpers used across API and edge.
 */

/** Slug pattern: lowercase letters, digits, hyphens; 1-63 chars. */
const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

/** Email pattern: pragmatic, not RFC-complete; sufficient for uniqueness. */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const isValidSlug = (value: unknown): value is string =>
  typeof value === 'string' && SLUG_RE.test(value);

export const isValidEmail = (value: unknown): value is string =>
  typeof value === 'string' && value.length <= 254 && EMAIL_RE.test(value);

/**
 * Slugify a website/domain name into a URL-safe label.
 * Keeps ASCII alphanumerics, maps other runs to single hyphens.
 */
export const slugify = (input: string): string => {
  const slug = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug.length > 0 ? slug.slice(0, 63) : '';
};

/** Normalize a relative file path from an archive: strips leading/trailing slashes. */
export const normalizeArchivePath = (path: string): string =>
  path.replace(/^\/+/, '').replace(/\/+$/, '');
