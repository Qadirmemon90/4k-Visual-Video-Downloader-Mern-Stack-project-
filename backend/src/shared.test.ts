import { describe, expect, it } from 'vitest';
import { detectPlatform, downloaderRequestSchema } from './shared.js';

describe('supported URL validation', () => {
  it.each([
    ['https://www.instagram.com/reel/example/', 'instagram'],
    ['https://fb.watch/example/', 'facebook'],
    ['https://vm.tiktok.com/example/', 'tiktok'],
    ['https://youtu.be/example', 'youtube'],
  ])('detects %s', (url, platform) => expect(detectPlatform(url)).toBe(platform));

  it.each([
    'http://localhost/video',
    'http://127.0.0.1/video',
    'http://169.254.169.254/latest/meta-data',
    'file:///etc/passwd',
    'javascript:alert(1)',
    'data:text/plain,hello',
    'https://user:pass@youtube.com/watch?v=x',
    'https://youtube.com.evil.example/watch?v=x',
  ])('rejects unsafe URL %s', (url) => expect(downloaderRequestSchema.safeParse({ url }).success).toBe(false));
});
