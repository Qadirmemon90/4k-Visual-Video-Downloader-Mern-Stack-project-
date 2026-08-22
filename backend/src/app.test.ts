import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from './application.js';
import { loadEnvironment } from './config/env.js';

const app = createApp(loadEnvironment({ NODE_ENV: 'test', LOG_LEVEL: 'silent' }));

describe('API behavior while MongoDB is unavailable', () => {
  it('exports a public API root endpoint', async () => {
    const response = await request(app).get('/');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ success: true, message: '4K Visual Backend API is running' });
  });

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

  it('allows credentialed preflight only for the configured frontend origin', async () => {
    const corsApp = createApp(loadEnvironment({ NODE_ENV: 'test', LOG_LEVEL: 'silent', CORS_ORIGIN: 'https://visual.metrisolution.com' }));
    const allowed = await request(corsApp).options('/api/admin/me').set('Origin', 'https://visual.metrisolution.com').set('Access-Control-Request-Method', 'GET');
    expect(allowed.status).toBe(204);
    expect(allowed.headers['access-control-allow-origin']).toBe('https://visual.metrisolution.com');
    expect(allowed.headers['access-control-allow-credentials']).toBe('true');

    const denied = await request(corsApp).options('/api/admin/me').set('Origin', 'https://evil.example').set('Access-Control-Request-Method', 'GET');
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });
});
