import crypto from 'node:crypto';
import type { Environment } from '../config/env.js';

function key(env: Environment) { return crypto.createHash('sha256').update(env.DATA_ENCRYPTION_KEY).digest(); }
export function encryptJobUrl(env: Environment, value: string) {
  const iv = crypto.randomBytes(12); const cipher = crypto.createCipheriv('aes-256-gcm', key(env), iv);
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return { encryptedUrl: encrypted.toString('base64url'), iv: iv.toString('base64url'), authTag: cipher.getAuthTag().toString('base64url') };
}
export function decryptJobUrl(env: Environment, payload: {encryptedUrl:string;iv:string;authTag:string}) {
  const decipher = crypto.createDecipheriv('aes-256-gcm', key(env), Buffer.from(payload.iv, 'base64url'));
  decipher.setAuthTag(Buffer.from(payload.authTag, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(payload.encryptedUrl, 'base64url')), decipher.final()]).toString('utf8');
}
