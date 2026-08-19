import { describe, expect, it } from 'vitest';
import { loadEnvironment } from '../config/env.js';
import { getAnalyticsSummary } from './google-analytics.js';

describe('Google Analytics reporting configuration', () => {
  it('fails closed without making a network request when credentials are absent', async () => {
    const result = await getAnalyticsSummary(loadEnvironment({ NODE_ENV: 'test', LOG_LEVEL: 'silent' }), '123456789');
    expect(result.configured).toBe(false);
    expect(result.connected).toBe(false);
    expect(result.reason).toContain('service-account');
  });
});
