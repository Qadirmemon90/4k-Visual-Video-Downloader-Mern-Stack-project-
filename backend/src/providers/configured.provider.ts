import { supportedHosts, type Platform } from '../shared.js';
import { Readable } from 'node:stream';
import type { ReadableStream as NodeWebReadableStream } from 'node:stream/web';
import { z } from 'zod';
import type { DownloadProvider, MediaMetadata } from './provider.interface.js';
import { ProviderGatewayError, ProviderUnavailableError } from './provider.interface.js';

const formatSchema = z.object({
  id: z.string().min(1).max(200),
  label: z.string().min(1).max(200),
  container: z.string().regex(/^[a-z0-9]{2,12}$/i),
  quality: z.string().max(80).optional(),
  estimatedBytes: z.number().int().positive().optional(),
}).strict();

const metadataSchema = z.object({
  title: z.string().min(1).max(500),
  thumbnailUrl: z.url().optional(),
  creator: z.string().max(300).optional(),
  durationSeconds: z.number().int().nonnegative().optional(),
  mediaType: z.enum(['video', 'image', 'audio']).default('video'),
  formats: z.array(formatSchema).min(1).max(100),
}).strict();

const metadataEnvelopeSchema = z.union([metadataSchema, z.object({ data: metadataSchema }).strict()]);

function gatewayUrl(baseUrl: string, path: 'metadata' | 'download') {
  const normalized = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  return new URL(path, normalized);
}

function responseError(platform: Platform, status: number) {
  const display = `${platform[0]!.toUpperCase()}${platform.slice(1)}`;
  if (status === 401 || status === 403) return new ProviderUnavailableError(`${display} provider credentials were rejected. Replace the token in Admin → Providers.`);
  return new ProviderGatewayError(`${display} provider gateway returned HTTP ${status}.`);
}

export class ConfiguredProvider implements DownloadProvider {
  constructor(public readonly platform: Platform, private readonly apiUrl: string, private readonly apiToken: string) {}

  canHandle(url: URL): boolean {
    return supportedHosts[this.platform].includes(url.hostname.toLowerCase().replace(/\.$/, ''));
  }

  private assertConfigured() {
    if (!this.apiUrl || !this.apiToken) {
      const display = `${this.platform[0]!.toUpperCase()}${this.platform.slice(1)}`;
      throw new ProviderUnavailableError(`${display} needs an approved provider gateway URL and token in Admin → Providers.`);
    }
  }

  private headers(requestId: string): HeadersInit {
    return { authorization: `Bearer ${this.apiToken}`, 'content-type': 'application/json', 'x-request-id': requestId };
  }

  async getMetadata(url: URL, context: Parameters<DownloadProvider['getMetadata']>[1]): Promise<MediaMetadata> {
    this.assertConfigured();
    const response = await fetch(gatewayUrl(this.apiUrl, 'metadata'), {
      method: 'POST',
      headers: this.headers(context.requestId),
      body: JSON.stringify({ url: url.toString() }),
      redirect: 'error',
      signal: context.signal,
    });
    if (!response.ok) throw responseError(this.platform, response.status);
    const contentLength = Number(response.headers.get('content-length') || 0);
    if (contentLength > 1_000_000) throw new ProviderGatewayError('Provider metadata response exceeded 1 MB.');
    const parsed = metadataEnvelopeSchema.safeParse(await response.json());
    if (!parsed.success) throw new ProviderGatewayError('Provider metadata did not match the authorized gateway contract.');
    const metadata = 'data' in parsed.data ? parsed.data.data : parsed.data;
    return {
      title: metadata.title,
      platform: this.platform,
      mediaType: metadata.mediaType,
      formats: metadata.formats.map((format) => ({
        id: format.id,
        label: format.label,
        container: format.container,
        ...(format.quality ? { quality: format.quality } : {}),
        ...(format.estimatedBytes !== undefined ? { estimatedBytes: format.estimatedBytes } : {}),
      })),
      ...(metadata.thumbnailUrl ? { thumbnailUrl: metadata.thumbnailUrl } : {}),
      ...(metadata.creator ? { creator: metadata.creator } : {}),
      ...(metadata.durationSeconds !== undefined ? { durationSeconds: metadata.durationSeconds } : {}),
    };
  }

  async openStream(url: URL, formatId: string, context: Parameters<DownloadProvider['openStream']>[2]) {
    this.assertConfigured();
    const endpoint = gatewayUrl(this.apiUrl, 'download');
    endpoint.searchParams.set('url', url.toString());
    endpoint.searchParams.set('formatId', formatId);
    const response = await fetch(endpoint, { headers: this.headers(context.requestId), redirect: 'error', signal: context.signal });
    if (!response.ok) throw responseError(this.platform, response.status);
    if (!response.body) throw new ProviderGatewayError('Provider returned an empty download stream.');
    const contentType = response.headers.get('content-type')?.split(';')[0]?.trim() || 'application/octet-stream';
    const contentLengthValue = Number(response.headers.get('content-length') || 0);
    const contentDisposition = response.headers.get('content-disposition') || '';
    const filenameMatch = /filename="?([^";]+)"?/i.exec(contentDisposition);
    return {
      stream: Readable.fromWeb(response.body as unknown as NodeWebReadableStream),
      contentType,
      filename: filenameMatch?.[1]?.trim() || `${this.platform}-${formatId}.bin`,
      ...(Number.isSafeInteger(contentLengthValue) && contentLengthValue > 0 ? { contentLength: contentLengthValue } : {}),
    };
  }
}
