import { Schema, model } from 'mongoose';
import { platforms, type Platform } from '../shared.js';

export interface ProviderSettingDocument {
  platform: Platform;
  enabled: boolean;
  maintenance: boolean;
  displayName: string;
  description: string;
  apiUrl: string;
  apiTokenEncrypted: string;
  apiTokenIv: string;
  apiTokenAuthTag: string;
  apiTokenHint: string;
  maxFileSizeMb: number;
  timeoutSeconds: number;
  concurrency: number;
  pageVisible: boolean;
  order: number;
  updatedAt: Date;
}

const providerSettingSchema = new Schema<ProviderSettingDocument>({
  platform: { type: String, enum: platforms, unique: true, required: true, index: true },
  enabled: { type: Boolean, default: false },
  maintenance: { type: Boolean, default: false },
  displayName: { type: String, required: true },
  description: { type: String, default: '' },
  apiUrl: { type: String, default: '', maxlength: 2048 },
  apiTokenEncrypted: { type: String, default: '', select: false },
  apiTokenIv: { type: String, default: '', select: false },
  apiTokenAuthTag: { type: String, default: '', select: false },
  apiTokenHint: { type: String, default: '', maxlength: 8 },
  maxFileSizeMb: { type: Number, default: 500, min: 1, max: 4096 },
  timeoutSeconds: { type: Number, default: 15, min: 3, max: 120 },
  concurrency: { type: Number, default: 2, min: 1, max: 50 },
  pageVisible: { type: Boolean, default: true },
  order: { type: Number, default: 0 },
}, { timestamps: true, versionKey: false });

export const ProviderSetting = model<ProviderSettingDocument>('ProviderSetting', providerSettingSchema);

let providerListCache: { value: ProviderSettingDocument[]; expiresAt: number } | undefined;

export function invalidateProviderSettingCache(platform?: Platform) {
  void platform;
  providerListCache = undefined;
}

export async function getProviderSettings() {
  if (providerListCache && providerListCache.expiresAt > Date.now()) return providerListCache.value;
  const providers = await ProviderSetting.find()
    .select('+apiTokenEncrypted +apiTokenIv +apiTokenAuthTag')
    .sort({ order: 1 })
    .lean();
  const value = providers as ProviderSettingDocument[];
  providerListCache = { value, expiresAt: Date.now() + 5 * 60_000 };
  return value;
}

export async function getProviderSetting(platform: Platform) {
  return (await getProviderSettings()).find((provider) => provider.platform === platform) ?? null;
}

export async function ensureProviderSettings() {
  await Promise.all(platforms.map((platform, order) => ProviderSetting.updateOne(
    { platform },
    { $setOnInsert: { platform, displayName: platform[0]!.toUpperCase() + platform.slice(1), order } },
    { upsert: true },
  )));
  invalidateProviderSettingCache();
}
