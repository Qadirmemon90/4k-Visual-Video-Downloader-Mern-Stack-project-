import argon2 from 'argon2';
import { Router, type RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { platforms } from '../shared.js';
import type { Environment } from '../config/env.js';
import { Admin } from '../models/admin.js';
import { AdminSession } from '../models/admin-session.js';
import { AuditLog } from '../models/audit-log.js';
import { DownloadMetric } from '../models/download-metric.js';
import { ContactMessage } from '../models/contact-message.js';
import { WebsiteError } from '../models/website-error.js';
import { Page } from '../models/page.js';
import { ensureProviderSettings, getProviderSettings, invalidateProviderSettingCache, ProviderSetting, type ProviderSettingDocument } from '../models/provider-setting.js';
import { getSiteSettings, invalidateSiteSettingsCache, serializeSiteSettings, SiteSetting } from '../models/site-setting.js';
import { getProviderConfiguration } from '../providers/provider.factory.js';
import { clearAdminCookie, clientIpHash, createAdminSession, requireAdmin, requireCsrf, rotateCsrfToken } from '../security/admin-auth.js';
import { encryptSecret } from '../security/secret-crypto.js';
import { getAnalyticsSummary } from '../services/google-analytics.js';
import { isSmtpConfigured } from '../services/contact-email-worker.js';
import { getVisitorCounts } from '../models/visitor.js';

const asyncRoute = (handler: RequestHandler): RequestHandler => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
const loginSchema = z.object({ email: z.email().max(320), password: z.string().min(1).max(256) }).strict();
const destinationUrlSchema = z.string().trim().min(1).max(2048).refine((value) => {
  if (/^\/(?!\/)/.test(value)) return true;
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password; } catch { return false; }
}, 'Use a root-relative path such as /contact or a secure HTTPS URL.');
const secureExternalUrlSchema = z.string().trim().max(2048).refine((value) => {
  if (!value) return true;
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password; } catch { return false; }
}, 'Use a secure HTTPS URL.');

const settingsSchema = z.object({
  general: z.object({ siteName: z.string().min(2).max(100), tagline: z.string().max(180), contactEmail: z.union([z.literal(''), z.email()]), timezone: z.string().min(1).max(80) }).strict(),
  downloader: z.object({ enabled: z.boolean(), maxFileSizeMb: z.number().int().min(1).max(4096) }).strict(),
  seo: z.object({ titleTemplate: z.string().min(2).max(180), defaultDescription: z.string().min(20).max(500), canonicalBaseUrl: z.url(), robotsIndex: z.boolean(), sitemapEnabled: z.boolean() }).strict(),
  monetization: z.object({ adsenseEnabled: z.boolean(), publisherId: z.string().max(40).regex(/^(|ca-pub-\d{16})$/, 'Use a valid ca-pub ID.'), interstitialEnabled: z.boolean(), consentEnabled: z.boolean() }).strict(),
  externalApp: z.object({ enabled: z.boolean(), name: z.string().min(2).max(100), playStoreUrl: secureExternalUrlSchema, description: z.string().max(500), ctaText: z.string().min(2).max(80), qrCodeEnabled: z.boolean() }).strict(),
  navigation: z.object({ faqUrl: destinationUrlSchema, blogUrl: destinationUrlSchema, contactUrl: destinationUrlSchema, privacyUrl: destinationUrlSchema, termsUrl: destinationUrlSchema, copyrightUrl: destinationUrlSchema }).strict(),
  analytics: z.object({ enabled: z.boolean(), measurementId: z.string().max(30).regex(/^(|G-[A-Z0-9]+)$/i, 'Use a valid GA4 Measurement ID such as G-ABC123.'), propertyId: z.string().max(30).regex(/^(|\d+)$/, 'GA4 Property ID must contain digits only.'), consentRequired: z.boolean() }).strict(),
  contact: z.object({ emailNotificationsEnabled: z.boolean(), recipientEmails: z.array(z.email().max(320)).min(1).max(5) }).strict(),
  pwa: z.object({ enabled: z.boolean(), installPromptEnabled: z.boolean(), appName: z.string().min(2).max(100), shortName: z.string().min(1).max(30), themeColor: z.string().regex(/^#[0-9a-fA-F]{6}$/), backgroundColor: z.string().regex(/^#[0-9a-fA-F]{6}$/) }).strict(),
  maintenance: z.object({ website: z.boolean(), downloader: z.boolean(), message: z.string().min(10).max(500) }).strict(),
  appearance: z.object({ defaultTheme: z.enum(['dark', 'light', 'system']), accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/) }).strict(),
}).strict();

const providerSchema = z.object({
  enabled: z.boolean(), maintenance: z.boolean(), displayName: z.string().min(2).max(80), description: z.string().max(500),
  apiUrl: z.union([z.literal(''), z.string().max(2048).url()]), apiToken: z.string().max(8192).optional(), clearApiToken: z.boolean().optional(),
  maxFileSizeMb: z.number().int().min(1).max(4096), timeoutSeconds: z.number().int().min(3).max(120), concurrency: z.number().int().min(1).max(50), pageVisible: z.boolean(), order: z.number().int().min(0).max(100),
}).strict().refine((value) => !(value.clearApiToken && value.apiToken?.trim()), { message: 'Choose either a replacement token or remove the saved token.' });

const pageSchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(120), title: z.string().min(2).max(180), excerpt: z.string().max(500), content: z.string().max(250_000),
  status: z.enum(['draft', 'published', 'scheduled']), visible: z.boolean(), publishAt: z.union([z.iso.datetime(), z.literal('')]).optional(),
  seo: z.object({ title: z.string().max(180), description: z.string().max(500), canonical: z.union([z.literal(''), z.url()]), robots: z.enum(['index,follow', 'noindex,follow', 'noindex,nofollow']), includeInSitemap: z.boolean() }).strict(),
}).strict();

function validationError(res: Parameters<RequestHandler>[1], error: z.ZodError) {
  res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: error.issues[0]?.message ?? 'Invalid input.' } });
}

async function audit(env: Environment, req: Parameters<RequestHandler>[0], action: string, summary: string, target?: string) {
  await AuditLog.create({ adminId: req.adminAuth?.adminId, action, summary, ...(target ? { target } : {}), ipHash: clientIpHash(env, req), requestId: req.id });
}

function serializeProvider(env: Environment, provider: ProviderSettingDocument) {
  return {
    platform: provider.platform,
    enabled: provider.enabled,
    maintenance: provider.maintenance,
    displayName: provider.displayName,
    description: provider.description,
    apiUrl: provider.apiUrl ?? '',
    apiTokenHint: provider.apiTokenHint ?? '',
    maxFileSizeMb: provider.maxFileSizeMb,
    timeoutSeconds: provider.timeoutSeconds,
    concurrency: provider.concurrency,
    pageVisible: provider.pageVisible,
    order: provider.order,
    adapter: getProviderConfiguration(env, provider),
  };
}

export function createAdminRouter(env: Environment) {
  const router = Router();
  const loginLimit = rateLimit({ windowMs: 15 * 60_000, limit: 5, standardHeaders: 'draft-8', legacyHeaders: false, skipSuccessfulRequests: true });
  const auth = requireAdmin(env);
  const csrf = requireCsrf(env);

  router.post('/login', loginLimit, asyncRoute(async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) { validationError(res, parsed.error); return; }
    const admin = await Admin.findOne({ email: parsed.data.email.toLowerCase(), enabled: true }).select('+passwordHash').exec();
    const valid = admin ? await argon2.verify(admin.passwordHash, parsed.data.password) : false;
    if (!admin || !valid) {
      await audit(env, req, 'LOGIN_FAILED', 'Rejected admin login attempt.');
      res.status(401).json({ error: { code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect.', requestId: req.id } });
      return;
    }
    await AdminSession.deleteMany({ adminId: admin._id, expiresAt: { $lte: new Date() } });
    const session = await createAdminSession(env, req, res, admin._id);
    await audit(env, req, 'LOGIN', 'Admin signed in.');
    res.json({ data: { admin: { email: admin.email }, csrfToken: session.csrfToken, expiresAt: session.expiresAt } });
  }));

  router.get('/me', auth, asyncRoute(async (req, res) => {
    const admin = await Admin.findById(req.adminAuth!.adminId).select('email').lean();
    const csrfToken = await rotateCsrfToken(env, req.adminAuth!.sessionId);
    res.json({ data: { admin, csrfToken, expiresAt: req.adminAuth!.expiresAt } });
  }));

  router.post('/logout', auth, csrf, asyncRoute(async (req, res) => {
    await AdminSession.deleteOne({ _id: req.adminAuth!.sessionId });
    clearAdminCookie(env, res);
    await audit(env, req, 'LOGOUT', 'Admin signed out.');
    res.status(204).end();
  }));

  router.post('/logout-all', auth, csrf, asyncRoute(async (req, res) => {
    await AdminSession.deleteMany({ adminId: req.adminAuth!.adminId });
    clearAdminCookie(env, res);
    await audit(env, req, 'LOGOUT_ALL', 'All admin sessions were revoked.');
    res.status(204).end();
  }));

  router.get('/dashboard', auth, asyncRoute(async (_req, res) => {
    const now = new Date();
    const startToday = new Date(now); startToday.setHours(0, 0, 0, 0);
    const startWeek = new Date(startToday); startWeek.setDate(startToday.getDate() - 6);
    const startMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const [today, week, month, aggregate, pages, sessions, recentErrors, openWebsiteErrors, unreadMessages, visitors] = await Promise.all([
      DownloadMetric.countDocuments({ createdAt: { $gte: startToday } }), DownloadMetric.countDocuments({ createdAt: { $gte: startWeek } }), DownloadMetric.countDocuments({ createdAt: { $gte: startMonth } }),
      DownloadMetric.aggregate([{ $group: { _id: null, total: { $sum: 1 }, successful: { $sum: { $cond: ['$success', 1, 0] } }, averageMs: { $avg: '$processingMs' }, bytes: { $sum: '$bytes' } } }]),
      Page.countDocuments(), AdminSession.countDocuments({ expiresAt: { $gt: now } }),
      DownloadMetric.find({ success: false }).sort({ createdAt: -1 }).limit(8).select('platform errorCategory createdAt').lean(),
      WebsiteError.countDocuments({ status: 'open' }), ContactMessage.countDocuments({ status: 'unread' }),
      getVisitorCounts(now),
    ]);
    const totals = aggregate[0] as { total?: number; successful?: number; averageMs?: number; bytes?: number } | undefined;
    res.json({ data: { today, week, month, total: totals?.total ?? 0, successful: totals?.successful ?? 0, failed: (totals?.total ?? 0) - (totals?.successful ?? 0), averageMs: Math.round(totals?.averageMs ?? 0), bytes: totals?.bytes ?? 0, pages, activeSessions: sessions, liveUsers: visitors.liveUsers, lifetimeVisitors: visitors.lifetimeVisitors, visitorActiveWindowMinutes: visitors.activeWindowMinutes, openWebsiteErrors, unreadMessages, smtpConfigured: isSmtpConfigured(env), recentErrors } });
  }));

  router.get('/analytics', auth, asyncRoute(async (_req, res) => {
    const settings = await getSiteSettings();
    res.json({ data: await getAnalyticsSummary(env, settings.analytics.propertyId) });
  }));

  router.get('/errors', auth, asyncRoute(async (req, res) => {
    const status = z.enum(['open', 'resolved', 'ignored']).optional().safeParse(typeof req.query.status === 'string' ? req.query.status : undefined);
    const source = z.enum(['client', 'server', 'provider']).optional().safeParse(typeof req.query.source === 'string' ? req.query.source : undefined);
    if (!status.success || !source.success) { res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid error filter.' } }); return; }
    const filter = { ...(status.data ? { status: status.data } : {}), ...(source.data ? { source: source.data } : {}) };
    const [items, open, resolved, ignored, client, server, provider] = await Promise.all([
      WebsiteError.find(filter).sort({ lastSeenAt: -1 }).limit(100).lean(),
      WebsiteError.countDocuments({ status: 'open' }), WebsiteError.countDocuments({ status: 'resolved' }), WebsiteError.countDocuments({ status: 'ignored' }),
      WebsiteError.countDocuments({ source: 'client' }), WebsiteError.countDocuments({ source: 'server' }), WebsiteError.countDocuments({ source: 'provider' }),
    ]);
    res.json({ data: { summary: { open, resolved, ignored, client, server, provider }, items } });
  }));

  router.patch('/errors/:id', auth, csrf, asyncRoute(async (req, res) => {
    const id = z.string().regex(/^[a-f\d]{24}$/i).safeParse(req.params.id);
    const status = z.enum(['open', 'resolved', 'ignored']).safeParse(req.body.status);
    if (!id.success || !status.success) { res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid error update.' } }); return; }
    const item = await WebsiteError.findByIdAndUpdate(id.data, { $set: { status: status.data, ...(status.data === 'resolved' ? { resolvedAt: new Date() } : {}) }, ...(status.data !== 'resolved' ? { $unset: { resolvedAt: 1 } } : {}) }, { new: true }).lean();
    if (!item) { res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Error report not found.' } }); return; }
    await audit(env, req, 'ERROR_STATUS_UPDATE', `Website error marked ${status.data}.`, id.data);
    res.json({ data: item });
  }));

  router.get('/settings', auth, asyncRoute(async (_req, res) => res.json({ data: await getSiteSettings() })));
  router.put('/settings', auth, csrf, asyncRoute(async (req, res) => {
    const parsed = settingsSchema.safeParse(req.body);
    if (!parsed.success) { validationError(res, parsed.error); return; }
    const settings = await SiteSetting.findOneAndUpdate({ key: 'global' }, { $set: parsed.data }, { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }).lean();
    if (!settings) throw new Error('Unable to update website settings.');
    invalidateSiteSettingsCache();
    await audit(env, req, 'SETTINGS_UPDATE', 'Global website settings updated.', 'settings');
    res.json({ data: serializeSiteSettings(settings) });
  }));

  router.get('/providers', auth, asyncRoute(async (_req, res) => {
    await ensureProviderSettings();
    const providers = await getProviderSettings();
    res.json({ data: providers.map((provider) => serializeProvider(env, provider)) });
  }));
  router.put('/providers/:platform', auth, csrf, asyncRoute(async (req, res) => {
    const platform = z.enum(platforms).safeParse(req.params.platform); const body = providerSchema.safeParse(req.body);
    if (!platform.success) { validationError(res, platform.error); return; }
    if (!body.success) { validationError(res, body.error); return; }
    if (body.data.apiUrl && env.NODE_ENV === 'production' && new URL(body.data.apiUrl).protocol !== 'https:') {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Provider gateway URLs must use HTTPS in production.' } });
      return;
    }
    const { apiToken, clearApiToken, ...providerFields } = body.data;
    const setFields: Record<string, unknown> = providerFields;
    const unsetFields: Record<string, 1> = {};
    if (apiToken?.trim()) {
      const encrypted = encryptSecret(env, apiToken.trim(), `provider-token:${platform.data}`);
      Object.assign(setFields, {
        apiTokenEncrypted: encrypted.encryptedValue,
        apiTokenIv: encrypted.iv,
        apiTokenAuthTag: encrypted.authTag,
        apiTokenHint: apiToken.trim().slice(-4),
      });
    } else if (clearApiToken) {
      setFields.apiTokenHint = '';
      Object.assign(unsetFields, { apiTokenEncrypted: 1, apiTokenIv: 1, apiTokenAuthTag: 1 });
    }
    const update = { $set: setFields, ...(Object.keys(unsetFields).length ? { $unset: unsetFields } : {}) };
    const provider = await ProviderSetting.findOneAndUpdate({ platform: platform.data }, update, { upsert: true, new: true, runValidators: true })
      .select('+apiTokenEncrypted +apiTokenIv +apiTokenAuthTag')
      .lean();
    invalidateProviderSettingCache(platform.data);
    await audit(env, req, 'PROVIDER_UPDATE', `${platform.data} provider settings updated.`, platform.data);
    res.json({ data: provider ? serializeProvider(env, provider as ProviderSettingDocument) : provider });
  }));

  router.get('/pages', auth, asyncRoute(async (_req, res) => res.json({ data: await Page.find().sort({ updatedAt: -1 }).select('-content').lean() })));
  router.put('/pages/:slug', auth, csrf, asyncRoute(async (req, res) => {
    const parsed = pageSchema.safeParse({ ...req.body, slug: req.params.slug });
    if (!parsed.success) { validationError(res, parsed.error); return; }
    const { publishAt, ...pageData } = parsed.data;
    const page = await Page.findOneAndUpdate(
      { slug: parsed.data.slug },
      { $set: { ...pageData, ...(publishAt ? { publishAt: new Date(publishAt) } : {}) }, ...(publishAt ? {} : { $unset: { publishAt: 1 } }) },
      { upsert: true, new: true, runValidators: true },
    ).lean();
    await audit(env, req, 'PAGE_UPDATE', `Page ${parsed.data.slug} updated.`, parsed.data.slug);
    res.json({ data: page });
  }));
  router.get('/pages/:slug', auth, asyncRoute(async (req, res) => { const page = await Page.findOne({ slug: req.params.slug }).lean(); if (!page) { res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Page not found.' } }); return; } res.json({ data: page }); }));

  router.get('/messages', auth, asyncRoute(async (_req, res) => res.json({ data: await ContactMessage.find().sort({ createdAt: -1 }).limit(100).select('-ipHash').lean() })));
  router.patch('/messages/:id', auth, csrf, asyncRoute(async (req, res) => {
    const status = z.enum(['unread', 'read', 'archived']).safeParse(req.body.status);
    const id = z.string().regex(/^[a-f\d]{24}$/i).safeParse(req.params.id);
    if (!status.success || !id.success) { res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid message update.' } }); return; }
    const message = await ContactMessage.findByIdAndUpdate(id.data, { $set: { status: status.data } }, { new: true }).select('-ipHash').lean();
    if (!message) { res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Message not found.' } }); return; }
    await audit(env, req, 'MESSAGE_UPDATE', `Contact message marked ${status.data}.`, id.data);
    res.json({ data: message });
  }));
  router.post('/messages/:id/retry-email', auth, csrf, asyncRoute(async (req, res) => {
    const id = z.string().regex(/^[a-f\d]{24}$/i).safeParse(req.params.id);
    if (!id.success) { res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid message ID.' } }); return; }
    const settings = await getSiteSettings();
    if (!settings.contact.emailNotificationsEnabled || !settings.contact.recipientEmails.length) {
      res.status(400).json({ error: { code: 'EMAIL_DISABLED', message: 'Contact email notifications are disabled or have no recipients.' } }); return;
    }
    const message = await ContactMessage.findByIdAndUpdate(id.data, {
      $set: { notificationStatus: 'pending', notificationRecipients: settings.contact.recipientEmails, notificationNextAttemptAt: new Date(), notificationAttempts: 0 },
      $unset: { notificationError: 1, notificationLockedUntil: 1, notificationSentAt: 1 },
    }, { new: true }).select('-ipHash').lean();
    if (!message) { res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Message not found.' } }); return; }
    await audit(env, req, 'CONTACT_EMAIL_RETRY', 'Contact notification email queued for retry.', id.data);
    res.json({ data: message });
  }));
  router.get('/audit', auth, asyncRoute(async (_req, res) => res.json({ data: await AuditLog.find().sort({ createdAt: -1 }).limit(100).select('-ipHash').lean() })));
  router.get('/sessions', auth, asyncRoute(async (req, res) => res.json({ data: await AdminSession.find({ adminId: req.adminAuth!.adminId, expiresAt: { $gt: new Date() } }).sort({ createdAt: -1 }).select('createdAt lastSeenAt expiresAt userAgent').lean() })));
  return router;
}
