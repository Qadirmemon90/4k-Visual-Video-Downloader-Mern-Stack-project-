import crypto from 'node:crypto';
import { Router, type RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import type { Environment } from '../config/env.js';
import { Page } from '../models/page.js';
import { getProviderSettings } from '../models/provider-setting.js';
import { getSiteSettings } from '../models/site-setting.js';
import { getProviderConfiguration } from '../providers/provider.factory.js';
import { clientIpHash, hashPrivateValue } from '../security/admin-auth.js';
import { ContactMessage } from '../models/contact-message.js';
import { recordWebsiteError } from '../models/website-error.js';
import { Visitor } from '../models/visitor.js';

const asyncRoute = (handler: RequestHandler): RequestHandler => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
const contactSchema = z.object({ name: z.string().trim().min(2).max(100), email: z.email().max(320), subject: z.string().trim().min(3).max(180), message: z.string().trim().min(10).max(5000), website: z.string().max(200).optional() }).strict();
const clientErrorSchema = z.object({
  name: z.string().trim().min(1).max(120),
  message: z.string().trim().min(1).max(1000),
  stack: z.string().max(8000).optional(),
  route: z.string().trim().min(1).max(500),
}).strict();

function visitorCookieName(env: Environment) { return env.NODE_ENV === 'production' ? '__Host-visitor_id' : 'visitor_id'; }
function visitorSameSite(env: Environment) { return env.NODE_ENV === 'production' ? 'none' as const : 'lax' as const; }
function cookieValue(header: string | undefined, name: string) {
  for (const item of header?.split(';') ?? []) {
    const position = item.indexOf('=');
    if (position < 1 || item.slice(0, position).trim() !== name) continue;
    try { return decodeURIComponent(item.slice(position + 1).trim()); } catch { return undefined; }
  }
  return undefined;
}
function validVisitorToken(env: Environment, value: string | undefined) {
  if (!value) return undefined;
  const [token, signature] = value.split('.');
  if (!token || !signature || !/^[A-Za-z0-9_-]{43}$/.test(token) || !/^[a-f\d]{64}$/.test(signature)) return undefined;
  const expected = Buffer.from(hashPrivateValue(env, token));
  const supplied = Buffer.from(signature);
  return expected.length === supplied.length && crypto.timingSafeEqual(expected, supplied) ? token : undefined;
}

export function createPublicRouter(env: Environment) {
  const router = Router();
  router.get('/config', asyncRoute(async (_req, res) => {
    const [settings, providerSettings] = await Promise.all([getSiteSettings(), getProviderSettings()]);
    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300').json({ data: {
      general: settings.general, downloader: settings.downloader, seo: settings.seo, monetization: { adsenseEnabled: settings.monetization.adsenseEnabled, publisherId: settings.monetization.publisherId, interstitialEnabled: settings.monetization.interstitialEnabled, consentEnabled: settings.monetization.consentEnabled },
      externalApp: settings.externalApp, navigation: settings.navigation, analytics: { enabled: settings.analytics.enabled, measurementId: settings.analytics.measurementId, consentRequired: settings.analytics.consentRequired }, pwa: settings.pwa, maintenance: settings.maintenance, appearance: settings.appearance,
      providers: providerSettings.map((provider) => {
        const adapter = getProviderConfiguration(env, provider);
        return { platform: provider.platform, displayName: provider.displayName, description: provider.description, pageVisible: provider.pageVisible, available: provider.enabled && !provider.maintenance && adapter.configured };
      }),
    } });
  }));
  router.post('/contact', rateLimit({ windowMs: 60 * 60_000, limit: 5, standardHeaders: 'draft-8', legacyHeaders: false }), asyncRoute(async (req, res) => {
    const parsed = contactSchema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message ?? 'Invalid message.' } }); return; }
    if (parsed.data.website) { res.status(201).json({ data: { accepted: true } }); return; }
    const settings = await getSiteSettings();
    const recipients = settings.contact.emailNotificationsEnabled ? settings.contact.recipientEmails : [];
    await ContactMessage.create({
      name: parsed.data.name,
      email: parsed.data.email,
      subject: parsed.data.subject,
      message: parsed.data.message,
      ipHash: clientIpHash(env, req),
      notificationStatus: recipients.length ? 'pending' : 'disabled',
      notificationRecipients: recipients,
      ...(recipients.length ? { notificationNextAttemptAt: new Date() } : {}),
    });
    res.status(201).json({ data: { accepted: true } });
  }));
  router.post('/errors', rateLimit({ windowMs: 60_000, limit: 30, standardHeaders: 'draft-8', legacyHeaders: false }), asyncRoute(async (req, res) => {
    const parsed = clientErrorSchema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid browser error report.' } }); return; }
    const userAgent = req.get('user-agent');
    await recordWebsiteError({
      source: 'client',
      name: parsed.data.name,
      message: parsed.data.message,
      ...(parsed.data.stack ? { stack: parsed.data.stack } : {}),
      route: parsed.data.route,
      release: env.APP_RELEASE,
      ...(userAgent ? { userAgent } : {}),
      requestId: req.id,
    });
    res.status(202).json({ data: { accepted: true } });
  }));
  router.post('/visitors/heartbeat', rateLimit({ windowMs: 60 * 60_000, limit: 120, standardHeaders: 'draft-8', legacyHeaders: false }), asyncRoute(async (req, res) => {
    const name = visitorCookieName(env);
    let token = validVisitorToken(env, cookieValue(req.get('cookie'), name));
    if (!token) {
      token = crypto.randomBytes(32).toString('base64url');
      const signature = hashPrivateValue(env, token);
      res.cookie(name, `${token}.${signature}`, { httpOnly: true, secure: env.NODE_ENV === 'production', sameSite: visitorSameSite(env), path: '/', maxAge: 365 * 24 * 60 * 60_000 });
    }
    const now = new Date();
    await Visitor.findOneAndUpdate(
      { visitorHash: hashPrivateValue(env, token) },
      { $set: { lastSeenAt: now }, $setOnInsert: { firstSeenAt: now }, $inc: { heartbeatCount: 1 } },
      { upsert: true, setDefaultsOnInsert: true },
    );
    res.status(202).json({ data: { accepted: true } });
  }));
  router.get('/pages/:slug', asyncRoute(async (req, res) => {
    const now = new Date();
    const page = await Page.findOne({ slug: req.params.slug, visible: true, $or: [{ status: 'published' }, { status: 'scheduled', publishAt: { $lte: now } }] }).lean();
    if (!page) { res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Page not found.' } }); return; }
    res.json({ data: page });
  }));
  return router;
}
