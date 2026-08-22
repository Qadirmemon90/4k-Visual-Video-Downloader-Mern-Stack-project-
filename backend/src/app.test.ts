import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { loadEnvironment } from './config/env.js';

const app = createApp(loadEnvironment({ NODE_ENV: 'test', LOG_LEVEL: 'silent' }));

describe('API behavior while MongoDB is unavailable', () => {
  it('keeps liveness available', async () => {
    const response = await request(app).get('/api/health/live');
    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
  });

  it('returns a fast structured 503 instead of refusing the proxy connection', async () => {
    const response = await request(app).get('/api/admin/me');
    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe('DATABASE_UNAVAILABLE');
    expect(response.headers['retry-after']).toBe('10');
  });
});
