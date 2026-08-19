import { Schema, model } from 'mongoose';

export interface SiteSettingsData {
  general: { siteName: string; tagline: string; contactEmail: string; timezone: string };
  downloader: { enabled: boolean; maxFileSizeMb: number };
  seo: { titleTemplate: string; defaultDescription: string; canonicalBaseUrl: string; robotsIndex: boolean; sitemapEnabled: boolean };
  monetization: { adsenseEnabled: boolean; publisherId: string; interstitialEnabled: boolean; consentEnabled: boolean };
  externalApp: { enabled: boolean; name: string; playStoreUrl: string; description: string; ctaText: string; qrCodeEnabled: boolean };
  navigation: { faqUrl: string; blogUrl: string; contactUrl: string; privacyUrl: string; termsUrl: string; copyrightUrl: string };
  analytics: { enabled: boolean; measurementId: string; propertyId: string; consentRequired: boolean };
  contact: { emailNotificationsEnabled: boolean; recipientEmails: string[] };
  pwa: { enabled: boolean; installPromptEnabled: boolean; appName: string; shortName: string; themeColor: string; backgroundColor: string };
  maintenance: { website: boolean; downloader: boolean; message: string };
  appearance: { defaultTheme: 'dark' | 'light' | 'system'; accentColor: string };
}

export interface SiteSettingDocument extends SiteSettingsData {
  key: 'global';
  updatedAt: Date;
}

const siteSettingSchema = new Schema<SiteSettingDocument>({
  key: { type: String, required: true, unique: true, enum: ['global'], default: 'global' },
  general: {
    siteName: { type: String, default: '4K Visual Video Downloader' },
    tagline: { type: String, default: 'Simple. Fast. Responsible.' },
    contactEmail: { type: String, default: '' },
    timezone: { type: String, default: 'UTC' },
  },
  downloader: {
    enabled: { type: Boolean, default: true },
    maxFileSizeMb: { type: Number, default: 500, min: 1, max: 4096 },
  },
  seo: {
    titleTemplate: { type: String, default: '%s | 4K Visual' },
    defaultDescription: { type: String, default: 'Download permitted public videos from supported platforms.' },
    canonicalBaseUrl: { type: String, default: 'http://localhost:5173' },
    robotsIndex: { type: Boolean, default: true },
    sitemapEnabled: { type: Boolean, default: true },
  },
  monetization: {
    adsenseEnabled: { type: Boolean, default: false },
    publisherId: { type: String, default: '' },
    interstitialEnabled: { type: Boolean, default: false },
    consentEnabled: { type: Boolean, default: true },
  },
  externalApp: {
    enabled: { type: Boolean, default: false },
    name: { type: String, default: '4K Visual Video Downloader' },
    playStoreUrl: { type: String, default: '' },
    description: { type: String, default: '' },
    ctaText: { type: String, default: 'Get it on Google Play' },
    qrCodeEnabled: { type: Boolean, default: true },
  },
  navigation: {
    faqUrl: { type: String, default: '/faq', maxlength: 2048 },
    blogUrl: { type: String, default: '/blog', maxlength: 2048 },
    contactUrl: { type: String, default: '/contact', maxlength: 2048 },
    privacyUrl: { type: String, default: '/privacy-policy', maxlength: 2048 },
    termsUrl: { type: String, default: '/terms-of-service', maxlength: 2048 },
    copyrightUrl: { type: String, default: '/copyright-policy', maxlength: 2048 },
  },
  analytics: {
    enabled: { type: Boolean, default: false },
    measurementId: { type: String, default: '', maxlength: 30 },
    propertyId: { type: String, default: '', maxlength: 30 },
    consentRequired: { type: Boolean, default: true },
  },
  contact: {
    emailNotificationsEnabled: { type: Boolean, default: true },
    recipientEmails: {
      type: [String],
      default: ['info@medirisonutian.com', 'atulkazi.medirisonutian@gmail.com'],
      validate: { validator: (value: string[]) => value.length <= 5, message: 'A maximum of five contact recipients is allowed.' },
    },
  },
  pwa: {
    enabled: { type: Boolean, default: true },
    installPromptEnabled: { type: Boolean, default: true },
    appName: { type: String, default: '4K Visual Video Downloader' },
    shortName: { type: String, default: '4K Visual' },
    themeColor: { type: String, default: '#0b1020' },
    backgroundColor: { type: String, default: '#0b1020' },
  },
  maintenance: {
    website: { type: Boolean, default: false },
    downloader: { type: Boolean, default: false },
    message: { type: String, default: 'We are improving the service. Please check back shortly.' },
  },
  appearance: {
    defaultTheme: { type: String, enum: ['dark', 'light', 'system'], default: 'system' },
    accentColor: { type: String, default: '#6846f5' },
  },
}, { timestamps: true, versionKey: false });

export const SiteSetting = model<SiteSettingDocument>('SiteSetting', siteSettingSchema);

let settingsCache: { value: SiteSettingsData; expiresAt: number } | undefined;

function safeHttpsUrl(value: string) {
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password ? url.toString() : ''; } catch { return ''; }
}
function safeDestination(value: string | undefined, fallback: string) {
  if (value && /^\/(?!\/)/.test(value)) return value;
  return value && safeHttpsUrl(value) ? safeHttpsUrl(value) : fallback;
}

export function serializeSiteSettings(settings: SiteSettingDocument): SiteSettingsData {
  return {
    general: {
      siteName: settings.general.siteName,
      tagline: settings.general.tagline,
      contactEmail: settings.general.contactEmail,
      timezone: settings.general.timezone,
    },
    downloader: {
      enabled: settings.downloader.enabled,
      maxFileSizeMb: settings.downloader.maxFileSizeMb,
    },
    seo: {
      titleTemplate: settings.seo.titleTemplate,
      defaultDescription: settings.seo.defaultDescription,
      canonicalBaseUrl: settings.seo.canonicalBaseUrl,
      robotsIndex: settings.seo.robotsIndex,
      sitemapEnabled: settings.seo.sitemapEnabled,
    },
    monetization: {
      adsenseEnabled: settings.monetization.adsenseEnabled,
      publisherId: settings.monetization.publisherId,
      interstitialEnabled: settings.monetization.interstitialEnabled,
      consentEnabled: settings.monetization.consentEnabled,
    },
    externalApp: {
      enabled: settings.externalApp.enabled,
      name: settings.externalApp.name,
      playStoreUrl: safeHttpsUrl(settings.externalApp.playStoreUrl),
      description: settings.externalApp.description,
      ctaText: settings.externalApp.ctaText,
      qrCodeEnabled: settings.externalApp.qrCodeEnabled,
    },
    navigation: {
      faqUrl: safeDestination(settings.navigation?.faqUrl, '/faq'),
      blogUrl: safeDestination(settings.navigation?.blogUrl, '/blog'),
      contactUrl: safeDestination(settings.navigation?.contactUrl, '/contact'),
      privacyUrl: safeDestination(settings.navigation?.privacyUrl, '/privacy-policy'),
      termsUrl: safeDestination(settings.navigation?.termsUrl, '/terms-of-service'),
      copyrightUrl: safeDestination(settings.navigation?.copyrightUrl, '/copyright-policy'),
    },
    analytics: {
      enabled: settings.analytics?.enabled ?? false,
      measurementId: settings.analytics?.measurementId ?? '',
      propertyId: settings.analytics?.propertyId ?? '',
      consentRequired: settings.analytics?.consentRequired ?? true,
    },
    contact: {
      emailNotificationsEnabled: settings.contact?.emailNotificationsEnabled ?? true,
      recipientEmails: [...(settings.contact?.recipientEmails ?? ['info@medirisonutian.com', 'atulkazi.medirisonutian@gmail.com'])],
    },
    pwa: {
      enabled: settings.pwa.enabled,
      installPromptEnabled: settings.pwa.installPromptEnabled,
      appName: settings.pwa.appName,
      shortName: settings.pwa.shortName,
      themeColor: settings.pwa.themeColor,
      backgroundColor: settings.pwa.backgroundColor,
    },
    maintenance: {
      website: settings.maintenance.website,
      downloader: settings.maintenance.downloader,
      message: settings.maintenance.message,
    },
    appearance: {
      defaultTheme: settings.appearance.defaultTheme,
      accentColor: settings.appearance.accentColor,
    },
  };
}

export function invalidateSiteSettingsCache() {
  settingsCache = undefined;
}

export async function getSiteSettings() {
  if (settingsCache && settingsCache.expiresAt > Date.now()) return settingsCache.value;
  let settings = await SiteSetting.findOne({ key: 'global' }).lean();
  settings ??= await SiteSetting.findOneAndUpdate(
    { key: 'global' },
    { $setOnInsert: { key: 'global' } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  ).lean();
  if (!settings) throw new Error('Unable to initialize website settings.');
  const value = serializeSiteSettings(settings);
  settingsCache = { value, expiresAt: Date.now() + 5 * 60_000 };
  return value;
}
