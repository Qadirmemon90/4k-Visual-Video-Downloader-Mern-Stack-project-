import { describe, expect, it } from 'vitest';
import type { Environment } from '../config/env.js';
import { decryptSecret, encryptSecret } from './secret-crypto.js';

const env = {
  NODE_ENV: 'test', PORT: 4000, APP_URL: 'http://localhost:5173', CORS_ORIGIN: 'http://localhost:5173',
  MONGODB_URI: 'mongodb://localhost/test', LOG_LEVEL: 'silent', SESSION_SECRET: 'test-session-secret-that-is-long-enough',
  DATA_ENCRYPTION_KEY: 'test-encryption-key-that-is-long-enough',
} satisfies Environment;

describe('database secret encryption', () => {
  it('round-trips a provider token without storing plaintext', () => {
    const token = 'licensed-gateway-secret-token';
    const encrypted = encryptSecret(env, token, 'provider-token:instagram');
    expect(encrypted.encryptedValue).not.toContain(token);
    expect(decryptSecret(env, encrypted, 'provider-token:instagram')).toBe(token);
  });

  it('binds encrypted values to the intended provider', () => {
    const encrypted = encryptSecret(env, 'token', 'provider-token:instagram');
    expect(() => decryptSecret(env, encrypted, 'provider-token:facebook')).toThrow();
  });

  it('rejects a modified authentication tag', () => {
    const encrypted = encryptSecret(env, 'token', 'provider-token:tiktok');
    expect(() => decryptSecret(env, { ...encrypted, authTag: Buffer.alloc(16).toString('base64url') }, 'provider-token:tiktok')).toThrow();
  });
});
