import crypto from 'node:crypto';
import { Schema, model } from 'mongoose';

export type WebsiteErrorSource = 'client' | 'server' | 'provider';
export type WebsiteErrorStatus = 'open' | 'resolved' | 'ignored';

export interface WebsiteErrorInput {
  source: WebsiteErrorSource;
  name: string;
  message: string;
  stack?: string;
  route: string;
  release: string;
  userAgent?: string;
  requestId?: string;
}

export interface WebsiteErrorDocument extends WebsiteErrorInput {
  fingerprint: string;
  status: WebsiteErrorStatus;
  occurrences: number;
  firstSeenAt: Date;
  lastSeenAt: Date;
  resolvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const websiteErrorSchema = new Schema<WebsiteErrorDocument>({
  fingerprint: { type: String, required: true, unique: true, index: true, maxlength: 64 },
  source: { type: String, enum: ['client', 'server', 'provider'], required: true, index: true },
  name: { type: String, required: true, maxlength: 120 },
  message: { type: String, required: true, maxlength: 1000 },
  stack: { type: String, maxlength: 8000 },
  route: { type: String, required: true, maxlength: 500 },
  release: { type: String, required: true, maxlength: 100 },
  userAgent: { type: String, maxlength: 500 },
  requestId: { type: String, maxlength: 128 },
  status: { type: String, enum: ['open', 'resolved', 'ignored'], default: 'open', index: true },
  occurrences: { type: Number, default: 0, min: 0 },
  firstSeenAt: { type: Date, required: true },
  lastSeenAt: { type: Date, required: true, index: true },
  resolvedAt: { type: Date },
}, { timestamps: true, versionKey: false });

websiteErrorSchema.index({ status: 1, lastSeenAt: -1 });

export const WebsiteError = model<WebsiteErrorDocument>('WebsiteError', websiteErrorSchema);

function clean(value: string, max: number) {
  const withoutControls = [...value].filter((character) => {
    const code = character.charCodeAt(0);
    return code === 9 || code === 10 || code === 13 || code >= 32;
  }).join('');
  return withoutControls
    .replace(/https?:\/\/[^\s)]+/gi, '[url]')
    .replace(/(?:token|password|authorization|cookie|api[-_]?key)\s*[:=]\s*[^\s,;]+/gi, '$1=[redacted]')
    .slice(0, max);
}

export function sanitizeWebsiteError(input: WebsiteErrorInput): WebsiteErrorInput {
  return {
    source: input.source,
    name: clean(input.name || 'Error', 120),
    message: clean(input.message || 'Unknown error', 1000),
    ...(input.stack ? { stack: clean(input.stack, 8000) } : {}),
    route: clean(input.route || '/', 500),
    release: clean(input.release || 'unknown', 100),
    ...(input.userAgent ? { userAgent: clean(input.userAgent, 500) } : {}),
    ...(input.requestId ? { requestId: clean(input.requestId, 128) } : {}),
  };
}

export async function recordWebsiteError(input: WebsiteErrorInput) {
  const sanitized = sanitizeWebsiteError(input);
  const fingerprint = crypto.createHash('sha256')
    .update(`${sanitized.source}\n${sanitized.name}\n${sanitized.message}\n${sanitized.route}\n${sanitized.release}`)
    .digest('hex');
  const now = new Date();
  await WebsiteError.findOneAndUpdate(
    { fingerprint },
    {
      $set: { ...sanitized, lastSeenAt: now },
      $setOnInsert: { fingerprint, firstSeenAt: now, status: 'open' },
      $inc: { occurrences: 1 },
    },
    { upsert: true, setDefaultsOnInsert: true },
  );
}
