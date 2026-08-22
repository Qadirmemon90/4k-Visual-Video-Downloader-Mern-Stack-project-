import { z } from 'zod';

export const platforms = ['instagram', 'facebook', 'tiktok', 'youtube'] as const;
export type Platform = (typeof platforms)[number];

export const supportedHosts: Readonly<Record<Platform, readonly string[]>> = {
  instagram: ['instagram.com', 'www.instagram.com'],
  facebook: ['facebook.com', 'www.facebook.com', 'm.facebook.com', 'fb.watch'],
  tiktok: ['tiktok.com', 'www.tiktok.com', 'vm.tiktok.com', 'vt.tiktok.com'],
  youtube: ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'],
};

const unsafeProtocols = ['file:', 'ftp:', 'data:', 'javascript:'];

export function detectPlatform(input: string): Platform | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.username || url.password || unsafeProtocols.includes(url.protocol)) return null;
  const hostname = url.hostname.toLowerCase().replace(/\.$/, '');
  for (const platform of platforms) {
    if (supportedHosts[platform].includes(hostname)) return platform;
  }
  return null;
}

export const downloaderRequestSchema = z.object({
  url: z.string().trim().min(1, 'Paste a video URL.').max(2048, 'The URL is too long.').refine(
    (value) => detectPlatform(value) !== null,
    'Use a public HTTPS URL from Instagram, Facebook, TikTok, or YouTube.',
  ),
}).strict();

export type DownloaderRequest = z.infer<typeof downloaderRequestSchema>;

export interface ApiErrorBody {
  error: { code: string; message: string; requestId?: string };
}
