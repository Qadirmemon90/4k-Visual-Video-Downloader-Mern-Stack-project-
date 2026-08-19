import http from 'node:http';
import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { loadEnvironment } from './config/env.js';
import { ensureProviderSettings, getProviderSettings } from './models/provider-setting.js';
import { getSiteSettings } from './models/site-setting.js';
import { startContactEmailWorker } from './services/contact-email-worker.js';

dotenv.config({ path: path.resolve(import.meta.dirname, '../../.env'), quiet: true });
const env = loadEnvironment();
if (env.MONGODB_DNS_SERVERS) {
  const dnsServers = env.MONGODB_DNS_SERVERS.split(',').map((value) => value.trim()).filter(Boolean);
  if (dnsServers.some((value) => net.isIP(value) === 0)) throw new Error('MONGODB_DNS_SERVERS must contain only comma-separated IP addresses.');
  dns.setServers(dnsServers);
}
const app = createApp(env);
const server = http.createServer(app);
let reconnectTimer: NodeJS.Timeout | undefined;
let shuttingDown = false;
let retryDelayMs = 5_000;
let stopContactEmailWorker: (() => void) | undefined;

async function connectDatabase() {
  if (shuttingDown || mongoose.connection.readyState === 1 || mongoose.connection.readyState === 2) return;
  try {
    await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 5_000, maxPoolSize: 10, minPoolSize: 1, maxIdleTimeMS: 60_000, bufferCommands: false });
    await ensureProviderSettings();
    await Promise.all([getSiteSettings(), getProviderSettings()]);
    stopContactEmailWorker ??= startContactEmailWorker(env);
    retryDelayMs = 5_000;
    console.info('MongoDB connected.');
  } catch (error) {
    if (shuttingDown) return;
    const message = error instanceof Error ? error.message : 'Unknown connection error';
    console.warn(`MongoDB unavailable; API will retry in ${Math.round(retryDelayMs / 1000)}s. ${message}`);
    reconnectTimer = setTimeout(() => void connectDatabase(), retryDelayMs);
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
  void mongoose.disconnect();
  process.exitCode = 1;
});
server.listen(env.PORT, () => console.info(`API listening on http://localhost:${env.PORT}`));
void connectDatabase();

async function shutdown(signal: string) {
  shuttingDown = true;
  if (reconnectTimer) clearTimeout(reconnectTimer);
  stopContactEmailWorker?.();
  console.info(`${signal} received; shutting down.`);
  server.close(async () => {
    await mongoose.disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
