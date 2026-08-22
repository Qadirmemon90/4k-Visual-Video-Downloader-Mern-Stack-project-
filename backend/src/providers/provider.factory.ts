import type { Platform } from '../shared.js';
import type { DownloadProvider } from './provider.interface.js';
import type { Environment } from '../config/env.js';
import type { ProviderSettingDocument } from '../models/provider-setting.js';
import { decryptSecret } from '../security/secret-crypto.js';
import { ProviderUnavailableError } from './provider.interface.js';
import { InstagramProvider } from './instagram.provider.js';
import { FacebookProvider } from './facebook.provider.js';
import { TikTokProvider } from './tiktok.provider.js';
import { YouTubeProvider } from './youtube.provider.js';

export interface ProviderConfigurationStatus {
  configured: boolean;
  mode: 'authorized-api';
  source: 'admin' | 'environment' | 'mixed' | 'missing';
  apiHost: string;
  tokenConfigured: boolean;
  message: string;
}

function environmentCredentials(env: Environment, platform: Platform) {
  switch (platform) {
    case 'instagram': return { apiUrl: env.INSTAGRAM_PROVIDER_API_URL, apiToken: env.INSTAGRAM_PROVIDER_API_TOKEN };
    case 'facebook': return { apiUrl: env.FACEBOOK_PROVIDER_API_URL, apiToken: env.FACEBOOK_PROVIDER_API_TOKEN };
    case 'tiktok': return { apiUrl: env.TIKTOK_PROVIDER_API_URL, apiToken: env.TIKTOK_PROVIDER_API_TOKEN };
    case 'youtube': return { apiUrl: env.YOUTUBE_PROVIDER_API_URL, apiToken: env.YOUTUBE_PROVIDER_API_TOKEN };
  }
}

function hasSavedToken(provider: Pick<ProviderSettingDocument, 'apiTokenHint'>) {
  return Boolean(provider.apiTokenHint);
}

export function getProviderConfiguration(env: Environment, provider: ProviderSettingDocument): ProviderConfigurationStatus {
  const fallback = environmentCredentials(env, provider.platform);
  const adminUrl = provider.apiUrl?.trim() ?? '';
  const adminToken = hasSavedToken(provider);
  const apiUrl = adminUrl || fallback.apiUrl;
  const tokenConfigured = adminToken || Boolean(fallback.apiToken);
  const configured = Boolean(apiUrl && tokenConfigured);
  const urlSource = adminUrl ? 'admin' : fallback.apiUrl ? 'environment' : 'missing';
  const tokenSource = adminToken ? 'admin' : fallback.apiToken ? 'environment' : 'missing';
  const source = !configured ? 'missing' : urlSource === tokenSource ? urlSource : 'mixed';
  return {
    configured,
    mode: 'authorized-api',
    source,
    apiHost: apiUrl ? new URL(apiUrl).host : '',
    tokenConfigured,
    message: configured
      ? `Authorized gateway credentials are configured from ${source === 'mixed' ? 'the admin panel and environment fallback' : source}.`
      : 'Add an approved provider gateway URL and token in Admin → Providers.',
  };
}

function savedToken(env: Environment, provider: ProviderSettingDocument) {
  if (!provider.apiTokenEncrypted || !provider.apiTokenIv || !provider.apiTokenAuthTag) return '';
  try {
    return decryptSecret(env, {
      encryptedValue: provider.apiTokenEncrypted,
      iv: provider.apiTokenIv,
      authTag: provider.apiTokenAuthTag,
    }, `provider-token:${provider.platform}`);
  } catch {
    throw new ProviderUnavailableError(`${provider.displayName} provider token could not be decrypted. Replace it in Admin → Providers.`);
  }
}

export function createProvider(env: Environment, provider: ProviderSettingDocument): DownloadProvider {
  const fallback = environmentCredentials(env, provider.platform);
  const apiUrl = provider.apiUrl?.trim() || fallback.apiUrl;
  const apiToken = savedToken(env, provider) || fallback.apiToken;
  switch (provider.platform) {
    case 'instagram': return new InstagramProvider(apiUrl, apiToken);
    case 'facebook': return new FacebookProvider(apiUrl, apiToken);
    case 'tiktok': return new TikTokProvider(apiUrl, apiToken);
    case 'youtube': return new YouTubeProvider(apiUrl, apiToken);
  }
}
