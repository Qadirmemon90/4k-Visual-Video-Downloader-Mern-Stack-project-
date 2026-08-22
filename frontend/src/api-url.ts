const configuredApiOrigin = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/$/, '');

export function apiUrl(path: string) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${configuredApiOrigin}${normalizedPath}`;
}

export function apiFetch(input: RequestInfo | URL, init: RequestInit = {}) {
  if (typeof input !== 'string' || !input.startsWith('/api')) return window.fetch(input, init);
  return window.fetch(apiUrl(input), {
    ...init,
    credentials: init.credentials === 'omit' ? 'omit' : 'include',
  });
}
