import { describe, expect, it } from 'vitest';
import { loadEnvironment } from './env.js';

describe('environment validation', () => {
  it('does not stop API startup for a seed-only password', () => {
    const env = loadEnvironment({ NODE_ENV: 'development', ADMIN_INITIAL_PASSWORD: 'short' });
    expect(env.ADMIN_INITIAL_PASSWORD).toBe('short');
  });

  it('rejects development secrets in production', () => {
    expect(() => loadEnvironment({ NODE_ENV: 'production', APP_URL: 'https://example.com', CORS_ORIGIN: 'https://example.com' })).toThrow(/SESSION_SECRET/);
  });
});
