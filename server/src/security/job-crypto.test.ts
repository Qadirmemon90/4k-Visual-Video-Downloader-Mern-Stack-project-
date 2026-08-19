import { describe, expect, it } from 'vitest';
import type { Environment } from '../config/env.js';
import { decryptJobUrl, encryptJobUrl } from './job-crypto.js';

const env = {
  NODE_ENV: 'test', PORT: 4000, APP_URL: 'http://localhost:5173', CORS_ORIGIN: 'http://localhost:5173',
  MONGODB_URI: 'mongodb://localhost/test', LOG_LEVEL: 'silent', SESSION_SECRET: 'test-session-secret-that-is-long-enough',
  DATA_ENCRYPTION_KEY: 'test-encryption-key-that-is-long-enough',
} satisfies Environment;

describe('temporary download job encryption', () => {
  it('round-trips a source URL without storing plaintext', () => {
    const url = 'https://www.youtube.com/watch?v=authorized';
    const payload = encryptJobUrl(env, url);
    expect(payload.encryptedUrl).not.toContain('youtube');
    expect(decryptJobUrl(env, payload)).toBe(url);
  });

  it('rejects a modified authentication tag', () => {
    const payload = encryptJobUrl(env, 'https://youtu.be/authorized');
    expect(() => decryptJobUrl(env, { ...payload, authTag: Buffer.alloc(16).toString('base64url') })).toThrow();
  });
});
