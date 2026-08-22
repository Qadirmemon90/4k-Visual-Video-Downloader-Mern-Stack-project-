import dns from 'node:dns/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import net from 'node:net';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { loadEnvironment } from '../src/config/env.js';
import { ensureProviderSettings, getProviderSettings } from '../src/models/provider-setting.js';
import { getSiteSettings } from '../src/models/site-setting.js';

const env = loadEnvironment();
const app = createApp(env);
let databasePromise: Promise<typeof mongoose> | undefined;

if (env.MONGODB_DNS_SERVERS) {
  const dnsServers = env.MONGODB_DNS_SERVERS.split(',').map((value) => value.trim()).filter(Boolean);
  if (dnsServers.some((value) => net.isIP(value) === 0)) throw new Error('MONGODB_DNS_SERVERS must contain only comma-separated IP addresses.');
  dns.setServers(dnsServers);
}

async function connectDatabase() {
  if (mongoose.connection.readyState === 1) return;
  databasePromise ??= mongoose.connect(env.MONGODB_URI, {
    serverSelectionTimeoutMS: 5_000,
    maxPoolSize: 10,
    minPoolSize: 0,
    maxIdleTimeMS: 60_000,
    bufferCommands: false,
  }).then(async (connection) => {
    await ensureProviderSettings();
    await Promise.all([getSiteSettings(), getProviderSettings()]);
    return connection;
  }).catch((error: unknown) => {
    databasePromise = undefined;
    throw error;
  });
  await databasePromise;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  await connectDatabase();
  return app(req, res);
}
