import crypto from 'node:crypto';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import compression from 'compression';
import cors from 'cors';
import express, { type RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import pino from 'pino';
import { pinoHttp } from 'pino-http';
import mongoose from 'mongoose';
import { downloaderRequestSchema, type Platform } from '@4k/shared';
import type { Environment } from './config/env.js';
import { createErrorHandler, notFound } from './middleware/errors.js';
import { createProvider } from './providers/provider.factory.js';
import { validateRemoteUrl } from './security/url-policy.js';
import { createAdminRouter } from './routes/admin.js';
import { createPublicRouter } from './routes/public.js';
import { DownloadMetric } from './models/download-metric.js';
import { getProviderSetting } from './models/provider-setting.js';
import { getSiteSettings } from './models/site-setting.js';
import { Page } from './models/page.js';
import { DownloadJob } from './models/download-job.js';
import { decryptJobUrl, encryptJobUrl } from './security/job-crypto.js';
import { hashPrivateValue } from './security/admin-auth.js';
import { renderWebsiteHtml } from './seo/render-html.js';

export function createApp(env: Environment) {
  const app = express();
  const activeProviderRequests = new Map<Platform, number>();
  const acquireProviderSlot = (platform: Platform, limit: number) => {
    const active = activeProviderRequests.get(platform) ?? 0;
    if (active >= limit) return undefined;
    activeProviderRequests.set(platform, active + 1);
    return () => {
      const remaining = (activeProviderRequests.get(platform) ?? 1) - 1;
      if (remaining > 0) activeProviderRequests.set(platform, remaining);
      else activeProviderRequests.delete(platform);
    };
  };
  const logger = pino({ level: env.LOG_LEVEL, redact: ['req.headers.cookie', 'req.headers.authorization', 'password', 'token'] });

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(pinoHttp({ logger, genReqId: (req) => req.headers['x-request-id']?.toString().slice(0, 128) || crypto.randomUUID() }));
  app.use(helmet({
    crossOriginResourcePolicy: { policy: 'same-site' },
    strictTransportSecurity: env.NODE_ENV === 'production' ? { maxAge: 31_536_000, includeSubDomains: true, preload: true } : false,
    contentSecurityPolicy: { directives: {
      scriptSrc: ["'self'", 'https://www.googletagmanager.com'],
      connectSrc: ["'self'", 'https://www.google-analytics.com', 'https://region1.google-analytics.com', 'https://*.google-analytics.com'],
      imgSrc: ["'self'", 'data:', 'https://*.google-analytics.com'],
    } },
  }));
  app.use(cors({ origin: env.CORS_ORIGIN.split(',').map((value) => value.trim()), credentials: true, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] }));
  app.use(compression());
  app.use(express.json({ limit: '16kb', strict: true }));

  app.get('/api/health/live', (_req, res) => res.json({ status: 'ok', uptimeSeconds: Math.floor(process.uptime()) }));
  app.get('/api/health/ready', (_req, res) => {
    const mongoReady = mongoose.connection.readyState === 1;
    res.status(mongoReady ? 200 : 503).json({ status: mongoReady ? 'ok' : 'unavailable', checks: { api: 'up', mongodb: mongoReady ? 'up' : 'down' } });
  });

  const requireDatabase: RequestHandler = (req, res, next) => {
    if (mongoose.connection.readyState === 1) { next(); return; }
    res.set('Retry-After', '10').status(503).json({ error: { code: 'DATABASE_UNAVAILABLE', message: 'The database is starting or unavailable. Please try again shortly.', requestId: req.id } });
  };
  app.use('/api/public', requireDatabase, createPublicRouter(env));
  app.use('/api/admin', (_req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); }, requireDatabase, createAdminRouter(env));

  app.get('/robots.txt', async (_req, res, next) => {
    try {
      const settings = await getSiteSettings();
      const base = settings.seo.canonicalBaseUrl.replace(/\/$/, '');
      res.type('text/plain').send(`${settings.seo.robotsIndex ? 'User-agent: *\nAllow: /' : 'User-agent: *\nDisallow: /'}\nDisallow: /admin\nDisallow: /api\nSitemap: ${base}/sitemap.xml\n`);
    } catch (error) { next(error); }
  });

  app.get('/sitemap.xml', async (_req, res, next) => {
    try {
      const settings = await getSiteSettings();
      if (!settings.seo.sitemapEnabled) { res.status(404).end(); return; }
      const base = settings.seo.canonicalBaseUrl.replace(/\/$/, '');
      const core = ['', '/instagram-video-downloader', '/facebook-video-downloader', '/tiktok-video-downloader', '/youtube-video-downloader', '/about', '/contact', '/faq', '/app', '/blog'];
      const pages = await Page.find({ visible: true, status: 'published', 'seo.includeInSitemap': true }).select('slug updatedAt').lean();
      const urls = [...core.map((path) => ({ loc: `${base}${path}`, lastmod: undefined as Date | undefined })), ...pages.map((page) => ({ loc: `${base}/${page.slug}`, lastmod: page.updatedAt }))];
      const xml = urls.map(({ loc, lastmod }) => `<url><loc>${loc.replace(/&/g, '&amp;')}</loc>${lastmod ? `<lastmod>${lastmod.toISOString()}</lastmod>` : ''}</url>`).join('');
      res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${xml}</urlset>`);
    } catch (error) { next(error); }
  });

  const downloaderLimit = rateLimit({ windowMs: 60_000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false });
  app.post('/api/downloader/metadata', downloaderLimit, requireDatabase, async (req, res, next) => {
    const startedAt = performance.now();
    let metricPlatform: 'instagram' | 'facebook' | 'tiktok' | 'youtube' | undefined;
    try {
      const parsed = downloaderRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message ?? 'Invalid request.', requestId: req.id } });
        return;
      }
      const { url, platform } = await validateRemoteUrl(parsed.data.url);
      metricPlatform = platform;
      const [site, providerSetting] = await Promise.all([getSiteSettings(), getProviderSetting(platform)]);
      if (!site.downloader.enabled || site.maintenance.downloader || site.maintenance.website) {
        res.status(503).json({ error: { code: 'MAINTENANCE', message: site.maintenance.message, requestId: req.id } });
        return;
      }
      if (!providerSetting?.enabled || providerSetting.maintenance) {
        res.status(503).json({ error: { code: 'PROVIDER_UNAVAILABLE', message: `${platform} downloads are currently disabled by the administrator.`, requestId: req.id } });
        return;
      }
      const releaseProvider = acquireProviderSlot(platform, providerSetting.concurrency);
      if (!releaseProvider) {
        res.set('Retry-After', '2').status(429).json({ error: { code: 'PROVIDER_BUSY', message: `${platform} is at its configured concurrency limit. Please retry shortly.`, requestId: req.id } });
        return;
      }
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), providerSetting.timeoutSeconds * 1_000);
      try {
        const metadata = await createProvider(env, providerSetting).getMetadata(url, { signal: controller.signal, requestId: req.id });
        const downloadToken = crypto.randomBytes(32).toString('base64url');
        const encrypted = encryptJobUrl(env, url.toString());
        const job = await DownloadJob.create({ platform, tokenHash: hashPrivateValue(env, downloadToken), ...encrypted, formats: metadata.formats, expiresAt: new Date(Date.now() + 10 * 60_000) });
        void DownloadMetric.create({ platform, success: true, processingMs: Math.round(performance.now() - startedAt), bytes: 0 });
        res.set('Cache-Control', 'no-store').json({ data: { ...metadata, jobId: job._id, downloadToken, expiresAt: job.expiresAt } });
      } finally {
        clearTimeout(timeout);
        releaseProvider();
      }
    } catch (error) {
      if (metricPlatform) void DownloadMetric.create({ platform: metricPlatform, success: false, processingMs: Math.round(performance.now() - startedAt), bytes: 0, errorCategory: error instanceof Error ? error.name : 'UnknownError' });
      next(error);
    }
  });

  const streamLimit = rateLimit({ windowMs: 60_000, limit: 5, standardHeaders: 'draft-8', legacyHeaders: false });
  app.get('/api/downloader/download/:jobId', streamLimit, requireDatabase, async (req, res, next) => {
    const controller = new AbortController();
    let releaseProvider: (() => void) | undefined;
    const abort = () => controller.abort();
    res.on('close', abort);
    try {
      const jobId = typeof req.params.jobId === 'string' ? req.params.jobId : ''; const token = typeof req.query.token === 'string' ? req.query.token : ''; const formatId = typeof req.query.format === 'string' ? req.query.format : '';
      if (!/^[a-f\d]{24}$/i.test(jobId) || !token || !formatId) { res.status(400).json({ error: { code: 'INVALID_JOB', message: 'Download link is invalid.', requestId: req.id } }); return; }
      const job = await DownloadJob.findOne({ _id: jobId, tokenHash: hashPrivateValue(env, token), expiresAt: { $gt: new Date() }, usedAt: { $exists: false } });
      if (!job) { res.status(410).json({ error: { code: 'JOB_EXPIRED', message: 'This download link has expired or was already used.', requestId: req.id } }); return; }
      const format = job.formats.find((item) => item.id === formatId);
      if (!format) { res.status(400).json({ error: { code: 'FORMAT_INVALID', message: 'The selected format is not available for this job.', requestId: req.id } }); return; }
      const { url, platform } = await validateRemoteUrl(decryptJobUrl(env, job));
      if (platform !== job.platform) { res.status(400).json({ error: { code: 'PROVIDER_MISMATCH', message: 'Provider validation failed.', requestId: req.id } }); return; }
      const [settings, providerSetting] = await Promise.all([getSiteSettings(), getProviderSetting(platform)]);
      if (!settings.downloader.enabled || settings.maintenance.downloader || !providerSetting?.enabled || providerSetting.maintenance) { res.status(503).json({ error: { code: 'DOWNLOAD_DISABLED', message: 'Downloads are temporarily unavailable.', requestId: req.id } }); return; }
      releaseProvider = acquireProviderSlot(platform, providerSetting.concurrency);
      if (!releaseProvider) { res.set('Retry-After', '2').status(429).json({ error: { code: 'PROVIDER_BUSY', message: 'This provider is at its configured concurrency limit. Please retry shortly.', requestId: req.id } }); return; }
      const openTimeout = setTimeout(() => controller.abort(), providerSetting.timeoutSeconds * 1_000);
      const opened = await createProvider(env, providerSetting).openStream(url, formatId, { signal: controller.signal, requestId: req.id }).finally(() => clearTimeout(openTimeout));
      const maxBytes = Math.min(settings.downloader.maxFileSizeMb, providerSetting.maxFileSizeMb) * 1024 * 1024;
      if (opened.contentLength && opened.contentLength > maxBytes) { opened.stream.destroy(); res.status(413).json({ error: { code: 'FILE_TOO_LARGE', message: 'This file exceeds the configured size limit.', requestId: req.id } }); return; }
      await DownloadJob.updateOne({ _id: job._id, usedAt: { $exists: false } }, { $set: { usedAt: new Date() } });
      const filename = opened.filename.replace(/[\r\n"\\/]/g, '_').slice(0, 180) || `download.${format.container}`;
      res.set({ 'content-type': opened.contentType, 'content-disposition': `attachment; filename="${filename}"`, 'cache-control': 'private, no-store', ...(opened.contentLength ? { 'content-length': String(opened.contentLength) } : {}) });
      await pipeline(opened.stream, res, { signal: controller.signal });
    } catch (error) { if (!controller.signal.aborted) next(error); }
    finally { releaseProvider?.(); res.off('close', abort); }
  });

  if (env.NODE_ENV === 'production') {
    const clientDist = path.resolve(import.meta.dirname, '../../client/dist');
    app.use(express.static(clientDist, { index: false, maxAge: '1h', setHeaders: (res, filePath) => {
      if (/[/\\]assets[/\\].+-[A-Za-z0-9_-]{8,}\.(?:js|css|woff2?|png|webp|avif)$/.test(filePath)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      else if (filePath.endsWith('sw.js') || filePath.endsWith('manifest.webmanifest')) res.setHeader('Cache-Control', 'no-cache');
    } }));
    const websiteRoute = /^\/(?:$|admin(?:\/.*)?|blog(?:\/.*)?|(?:instagram|facebook|tiktok|youtube)-video-downloader\/?$|about\/?$|contact\/?$|faq\/?$|app\/?$|privacy-policy\/?$|terms-of-service\/?$|copyright-policy\/?$|takedown-policy\/?$|cookie-policy\/?$|acceptable-use-policy\/?$|disclaimer\/?$)/;
    app.get(websiteRoute, async (req, res, next) => {
      try {
        const html = await renderWebsiteHtml(clientDist, req.path);
        res.set('Cache-Control', req.path.startsWith('/admin') ? 'private, no-store' : 'public, max-age=300, stale-while-revalidate=600').type('html').send(html);
      } catch (error) { next(error); }
    });
  }

  app.use(notFound);
  app.use(createErrorHandler(env));
  return app;
}
