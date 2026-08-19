import { describe, expect, it } from 'vitest';
import { serializeSiteSettings, type SiteSettingDocument } from './site-setting.js';

describe('site settings API shape', () => {
  it('does not expose Mongo metadata or removed email-flow fields', () => {
    const raw = {
      _id: 'database-id', key: 'global', createdAt: new Date(), updatedAt: new Date(),
      general: { siteName: '4K Visual', tagline: 'Fast', contactEmail: '', timezone: 'UTC' },
      downloader: { enabled: true, maxFileSizeMb: 500, requireEmail: true, consentText: 'legacy' },
      seo: { titleTemplate: '%s', defaultDescription: 'A sufficiently descriptive default description.', canonicalBaseUrl: 'https://example.com', robotsIndex: true, sitemapEnabled: true },
      monetization: { adsenseEnabled: false, publisherId: '', interstitialEnabled: false, consentEnabled: true },
      externalApp: { enabled: false, name: 'App', playStoreUrl: '', description: '', ctaText: 'Install', qrCodeEnabled: true },
      pwa: { enabled: true, installPromptEnabled: true, appName: 'App', shortName: 'App', themeColor: '#000000', backgroundColor: '#000000' },
      maintenance: { website: false, downloader: false, message: 'Maintenance message' },
      appearance: { defaultTheme: 'system', accentColor: '#6846f5' },
    } as unknown as SiteSettingDocument;

    const serialized = serializeSiteSettings(raw);

    expect(serialized).not.toHaveProperty('_id');
    expect(serialized).not.toHaveProperty('key');
    expect(serialized).not.toHaveProperty('createdAt');
    expect(serialized).not.toHaveProperty('updatedAt');
    expect(serialized.downloader).toEqual({ enabled: true, maxFileSizeMb: 500 });
  });
});
