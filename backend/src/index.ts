import http from 'node:http';
import path from 'node:path';
import dotenv from 'dotenv';
import type { Express } from 'express';
import express from 'express';
import { injectSpeedInsights } from '@vercel/speed-insights';
import { createApp } from './application.js';
import { loadEnvironment } from './config/env.js';
import { configureMongoDns, disconnectDatabase, ensureDatabaseConnection } from './database.js';
import { startContactEmailWorker } from './services/contact-email-worker.js';

dotenv.config({ path: path.resolve(import.meta.dirname, '../.env'), quiet: true });

const env = loadEnvironment();
configureMongoDns(env);

const connectDatabase = () => ensureDatabaseConnection(env);
const app: Express = createApp(env, connectDatabase);

// Initialize Vercel Speed Insights when deployed on Vercel
if (process.env.VERCEL === '1') {
  injectSpeedInsights();
}

// Keep a direct framework reference in the canonical entrypoint for Vercel's
// zero-configuration Express detector. The application factory owns setup.
void express;

export default app;

if (process.env.VERCEL !== '1') {
  const server = http.createServer(app);
  let reconnectTimer: NodeJS.Timeout | undefined;
  let shuttingDown = false;
  let retryDelayMs = 5_000;
  let stopContactEmailWorker: (() => void) | undefined;

  async function connectWithRetry() {
    if (shuttingDown) return;
    try {
      await connectDatabase();
      stopContactEmailWorker ??= startContactEmailWorker(env);
      retryDelayMs = 5_000;
      console.info('MongoDB connected.');
    } catch (error) {
      if (shuttingDown) return;
      const message = error instanceof Error ? error.message : 'Unknown connection error';
      console.warn(`MongoDB unavailable; API will retry in ${Math.round(retryDelayMs / 1000)}s. ${message}`);
      reconnectTimer = setTimeout(() => void connectWithRetry(), retryDelayMs);
      reconnectTimer.unref();
      retryDelayMs = Math.min(retryDelayMs * 2, 60_000);
    }
  }

  server.on('error', (error: NodeJS.ErrnoException) => {
    if (error.code === 'EADDRINUSE') console.error(`Port ${env.PORT} is already in use. Stop the other API process or set a different PORT.`);
    else console.error('HTTP server failed.', error);
    shuttingDown = true;
    if (reconnectTimer) clearTimeout(reconnectTimer);
    stopContactEmailWorker?.();
    void disconnectDatabase();
    process.exitCode = 1;
  });

  server.listen(env.PORT, () => console.info(`API listening on http://localhost:${env.PORT}`));
  void connectWithRetry();

  async function shutdown(signal: string) {
    shuttingDown = true;
    if (reconnectTimer) clearTimeout(reconnectTimer);
    stopContactEmailWorker?.();
    console.info(`${signal} received; shutting down.`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  }

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}
