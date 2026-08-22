import type { Platform } from '../shared.js';
import type { Readable } from 'node:stream';

export interface MediaFormat {
  id: string;
  label: string;
  container: string;
  quality?: string;
  estimatedBytes?: number;
}

export interface MediaMetadata {
  title: string;
  platform: Platform;
  thumbnailUrl?: string;
  creator?: string;
  durationSeconds?: number;
  mediaType: 'video' | 'image' | 'audio';
  formats: MediaFormat[];
}

export interface ProviderContext {
  signal: AbortSignal;
  requestId: string;
}

export interface DownloadProvider {
  readonly platform: Platform;
  canHandle(url: URL): boolean;
  getMetadata(url: URL, context: ProviderContext): Promise<MediaMetadata>;
  openStream(url: URL, formatId: string, context: ProviderContext): Promise<{ stream: Readable; contentType: string; filename: string; contentLength?: number }>;
}

export class ProviderUnavailableError extends Error {
  constructor(message = 'This provider is not configured for permitted downloads yet.') {
    super(message);
    this.name = 'ProviderUnavailableError';
  }
}

export class ProviderGatewayError extends Error {
  constructor(message = 'The authorized provider returned an invalid response.') {
    super(message);
    this.name = 'ProviderGatewayError';
  }
}
