import crypto from 'node:crypto';
import type { Environment } from '../config/env.js';

export interface EncryptedSecret {
  encryptedValue: string;
  iv: string;
  authTag: string;
}

function secretKey(env: Environment, purpose: string) {
  return crypto
    .createHash('sha256')
    .update(env.DATA_ENCRYPTION_KEY)
    .update('\0')
    .update(purpose)
    .digest();
}

export function encryptSecret(env: Environment, value: string, purpose: string): EncryptedSecret {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', secretKey(env, purpose), iv);
  cipher.setAAD(Buffer.from(purpose));
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return {
    encryptedValue: encrypted.toString('base64url'),
    iv: iv.toString('base64url'),
    authTag: cipher.getAuthTag().toString('base64url'),
  };
}

export function decryptSecret(env: Environment, payload: EncryptedSecret, purpose: string) {
  const decipher = crypto.createDecipheriv('aes-256-gcm', secretKey(env, purpose), Buffer.from(payload.iv, 'base64url'));
  decipher.setAAD(Buffer.from(purpose));
  decipher.setAuthTag(Buffer.from(payload.authTag, 'base64url'));
  return Buffer.concat([
    decipher.update(Buffer.from(payload.encryptedValue, 'base64url')),
    decipher.final(),
  ]).toString('utf8');
}
