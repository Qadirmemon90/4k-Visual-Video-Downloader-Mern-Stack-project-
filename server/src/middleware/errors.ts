import type { ErrorRequestHandler, RequestHandler } from 'express';
import mongoose from 'mongoose';
import type { Environment } from '../config/env.js';
import { recordWebsiteError } from '../models/website-error.js';
import { ProviderGatewayError, ProviderUnavailableError } from '../providers/provider.interface.js';
import { UnsafeUrlError } from '../security/url-policy.js';

export const notFound: RequestHandler = (req, res) => {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found.', requestId: req.id } });
};

export const createErrorHandler = (env: Environment): ErrorRequestHandler => (error: unknown, req, res, next) => {
  void next;
  const userAgent = req.get('user-agent');
  if (error instanceof UnsafeUrlError) {
    res.status(400).json({ error: { code: 'UNSUPPORTED_URL', message: error.message, requestId: req.id } });
    return;
  }
  if (error instanceof ProviderUnavailableError) {
    if (mongoose.connection.readyState === 1) void recordWebsiteError({ source: 'provider', name: error.name, message: error.message, ...(error.stack ? { stack: error.stack } : {}), route: req.path, release: env.APP_RELEASE, ...(userAgent ? { userAgent } : {}), requestId: req.id }).catch(() => undefined);
    res.status(503).json({ error: { code: 'PROVIDER_UNAVAILABLE', message: error.message, requestId: req.id } });
    return;
  }
  if (error instanceof ProviderGatewayError) {
    if (mongoose.connection.readyState === 1) void recordWebsiteError({ source: 'provider', name: error.name, message: error.message, ...(error.stack ? { stack: error.stack } : {}), route: req.path, release: env.APP_RELEASE, ...(userAgent ? { userAgent } : {}), requestId: req.id }).catch(() => undefined);
    res.status(502).json({ error: { code: 'PROVIDER_GATEWAY_ERROR', message: error.message, requestId: req.id } });
    return;
  }
  req.log.error({ err: error }, 'Unhandled request error');
  if (mongoose.connection.readyState === 1) {
    const normalized = error instanceof Error ? error : new Error('Non-error value thrown by server');
    void recordWebsiteError({ source: 'server', name: normalized.name, message: normalized.message, ...(normalized.stack ? { stack: normalized.stack } : {}), route: req.path, release: env.APP_RELEASE, ...(userAgent ? { userAgent } : {}), requestId: req.id }).catch(() => undefined);
  }
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.', requestId: req.id } });
};
