/**
 * Browser-side API client.
 *
 * Only relative URLs are used (spec: browser-facing code never calls
 * localhost directly). Session + CSRF cookies are sent with every request,
 * and the double-submit CSRF token is echoed in the X-CSRF-Token header for
 * unsafe methods.
 */

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const readCookie = (name: string): string => {
  const match = document.cookie.match(new RegExp(`(^|;\\s*)${name}=([^;]*)`));
  return match ? decodeURIComponent(match[2]) : '';
};

const request = async <T>(method: string, path: string, body?: unknown): Promise<T> => {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (!['GET', 'HEAD'].includes(method)) {
    const csrf = readCookie('qevora_csrf');
    if (csrf) headers['X-CSRF-Token'] = csrf;
  }

  const response = await fetch(path, {
    method,
    headers,
    credentials: 'same-origin',
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await response.text();
  const data = text ? JSON.parse(text) : null;

  if (!response.ok) {
    const error = (data as { error?: { code?: string; message?: string } })?.error;
    throw new ApiError(response.status, error?.code ?? 'UNKNOWN', error?.message ?? 'Request failed');
  }
  return data as T;
};

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  del: <T>(path: string) => request<T>('DELETE', path),
  upload: async <T>(path: string, file: File): Promise<T> => {
    const form = new FormData();
    form.append('archive', file);
    const csrf = readCookie('qevora_csrf');
    const headers: Record<string, string> = {};
    if (csrf) headers['X-CSRF-Token'] = csrf;
    const response = await fetch(path, {
      method: 'POST',
      headers,
      credentials: 'same-origin',
      body: form,
    });
    const text = await response.text();
    const data = text ? JSON.parse(text) : null;
    if (!response.ok) {
      const error = (data as { error?: { code?: string; message?: string } })?.error;
      throw new ApiError(response.status, error?.code ?? 'UNKNOWN', error?.message ?? 'Upload failed');
    }
    return data as T;
  },
};
