import dns from 'node:dns/promises';
import net from 'node:net';
import mongoose from 'mongoose';
import type { Environment } from './config/env.js';
import { ensureProviderSettings, getProviderSettings } from './models/provider-setting.js';
import { getSiteSettings } from './models/site-setting.js';

let connectionPromise: Promise<void> | undefined;
let databaseReady = false;
let configuredDnsServers: string | undefined;

export function configureMongoDns(env: Environment) {
  if (!env.MONGODB_DNS_SERVERS || configuredDnsServers === env.MONGODB_DNS_SERVERS) return;
  const servers = env.MONGODB_DNS_SERVERS.split(',').map((value) => value.trim()).filter(Boolean);
  if (servers.some((value) => net.isIP(value) === 0)) {
    throw new Error('MONGODB_DNS_SERVERS must contain only comma-separated IP addresses.');
  }
  dns.setServers(servers);
  configuredDnsServers = env.MONGODB_DNS_SERVERS;
}

export async function ensureDatabaseConnection(env: Environment) {
  if (databaseReady && mongoose.connection.readyState === 1) return;

  connectionPromise ??= (async () => {
    if (mongoose.connection.readyState !== 1) {
      await mongoose.connect(env.MONGODB_URI, {
        serverSelectionTimeoutMS: 5_000,
        connectTimeoutMS: 10_000,
        socketTimeoutMS: 45_000,
        maxPoolSize: 10,
        minPoolSize: 0,
        maxIdleTimeMS: 60_000,
        bufferCommands: false,
      });
    }
    await ensureProviderSettings();
    await Promise.all([getSiteSettings(), getProviderSettings()]);
    databaseReady = true;
  })().catch((error: unknown) => {
    databaseReady = false;
    connectionPromise = undefined;
    throw error;
  });

  await connectionPromise;
}

export async function disconnectDatabase() {
  databaseReady = false;
  connectionPromise = undefined;
  await mongoose.disconnect();
}
