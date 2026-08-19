import argon2 from 'argon2';
import mongoose from 'mongoose';
import { z } from 'zod';
import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import dotenv from 'dotenv';
import { loadEnvironment } from '../config/env.js';
import { Admin } from '../models/admin.js';

dotenv.config({ path: path.resolve(import.meta.dirname, '../../../.env'), quiet: true });
const env = loadEnvironment();
if (env.MONGODB_DNS_SERVERS) {
  const dnsServers = env.MONGODB_DNS_SERVERS.split(',').map((value) => value.trim()).filter(Boolean);
  if (dnsServers.some((value) => net.isIP(value) === 0)) throw new Error('MONGODB_DNS_SERVERS must contain only comma-separated IP addresses.');
  dns.setServers(dnsServers);
}
const credentials = z.object({ email: z.email().max(320), password: z.string().min(11).max(256) }).safeParse({ email: env.ADMIN_INITIAL_EMAIL, password: env.ADMIN_INITIAL_PASSWORD });
if (!credentials.success) throw new Error(`Invalid initial admin credentials: ${z.prettifyError(credentials.error)}`);

await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 5_000 });
try {
  const existing = await Admin.findOne().lean();
  if (existing) throw new Error('A Super Admin already exists; this project permits exactly one.');
  const passwordHash = await argon2.hash(credentials.data.password, { type: argon2.argon2id, memoryCost: 65_536, timeCost: 3, parallelism: 1 });
  await Admin.create({ email: credentials.data.email, passwordHash });
  console.info(`Super Admin created for ${credentials.data.email}.`);
} finally {
  await mongoose.disconnect();
}
