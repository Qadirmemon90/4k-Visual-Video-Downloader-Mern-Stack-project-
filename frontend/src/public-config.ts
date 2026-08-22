import { useQuery } from '@tanstack/react-query';
import type { Platform } from './shared';
import { apiUrl } from './api-url';

export interface PublicProviderConfig {
  platform: Platform;
  displayName: string;
  description: string;
  pageVisible: boolean;
  available: boolean;
}

export interface PublicConfig {
  general: { siteName: string; tagline: string; contactEmail: string; timezone: string };
  downloader: { enabled: boolean; maxFileSizeMb: number };
  seo: { titleTemplate: string; defaultDescription: string; canonicalBaseUrl: string; robotsIndex: boolean; sitemapEnabled: boolean };
  monetization: { adsenseEnabled: boolean; publisherId: string; interstitialEnabled: boolean; consentEnabled: boolean };
  externalApp: { enabled: boolean; name: string; playStoreUrl: string; description: string; ctaText: string; qrCodeEnabled: boolean };
  navigation: { faqUrl: string; blogUrl: string; contactUrl: string; privacyUrl: string; termsUrl: string; copyrightUrl: string };
  analytics: { enabled: boolean; measurementId: string; consentRequired: boolean };
  pwa: { enabled: boolean; installPromptEnabled: boolean; appName: string; shortName: string; themeColor: string; backgroundColor: string };
  maintenance: { website: boolean; downloader: boolean; message: string };
  appearance: { defaultTheme: 'dark' | 'light' | 'system'; accentColor: string };
  providers: PublicProviderConfig[];
}

interface ConfigResponse { data?: PublicConfig; error?: { message: string } }

async function fetchPublicConfig() {
  const response = await fetch(apiUrl('/api/public/config'));
  const body = await response.json() as ConfigResponse;
  if (!response.ok || !body.data) throw new Error(body.error?.message || 'Website configuration is unavailable.');
  return body.data;
}

export function usePublicConfig() {
  return useQuery({ queryKey: ['public-config'], queryFn: fetchPublicConfig, staleTime: 60_000, retry: 1 });
}
