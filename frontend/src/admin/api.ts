import { apiUrl } from '../api-url';

export interface ApiEnvelope<T> { data: T; pagination?: { page: number; limit: number; total: number } }

export async function adminRequest<T>(path: string, options: RequestInit = {}, csrfToken?: string): Promise<T> {
  const response = await fetch(apiUrl(`/api/admin${path}`), {
    ...options,
    credentials: 'include',
    headers: { 'content-type': 'application/json', ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}), ...options.headers },
  });
  if (response.status === 204) return undefined as T;
  const body = await response.json() as ApiEnvelope<T> & { error?: { message: string } };
  if (!response.ok) throw new Error(body.error?.message ?? 'Request failed.');
  return body.data;
}
