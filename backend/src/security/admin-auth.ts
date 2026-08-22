import crypto from 'node:crypto';
import type { Request, RequestHandler, Response } from 'express';
import type { Types } from 'mongoose';
import { Admin } from '../models/admin.js';
import { AdminSession } from '../models/admin-session.js';
import type { Environment } from '../config/env.js';

const SESSION_MS = 12 * 60 * 60 * 1000;

function hmac(secret: string, value: string) {
  return crypto.createHmac('sha256', secret).update(value).digest('hex');
}

function safeEqual(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function parseCookies(header: string | undefined) {
  const result = new Map<string, string>();
  for (const item of header?.split(';') ?? []) {
    const position = item.indexOf('=');
    if (position < 1) continue;
    result.set(item.slice(0, position).trim(), decodeURIComponent(item.slice(position + 1).trim()));
  }
  return result;
}

export function sessionCookieName(env: Environment) {
  return env.NODE_ENV === 'production' ? '__Host-admin_session' : 'admin_session';
}

function sessionSameSite(env: Environment) {
  return env.NODE_ENV === 'production' ? 'none' as const : 'strict' as const;
}

export function hashPrivateValue(env: Environment, value: string) {
  return hmac(env.SESSION_SECRET, value);
}

export function clientIpHash(env: Environment, req: Request) {
  return hashPrivateValue(env, req.ip || req.socket.remoteAddress || 'unknown');
}

export async function createAdminSession(env: Environment, req: Request, res: Response, adminId: Types.ObjectId) {
  const token = crypto.randomBytes(32).toString('base64url');
  const csrfToken = crypto.randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_MS);
  const session = await AdminSession.create({
    adminId,
    tokenHash: hmac(env.SESSION_SECRET, token),
    csrfHash: hmac(env.SESSION_SECRET, csrfToken),
    expiresAt,
    lastSeenAt: new Date(),
    ipHash: clientIpHash(env, req),
    userAgent: req.get('user-agent')?.slice(0, 512) || 'unknown',
  });
  res.cookie(sessionCookieName(env), token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: sessionSameSite(env),
    path: '/',
    maxAge: SESSION_MS,
  });
  return { csrfToken, expiresAt, sessionId: session._id };
}

export function clearAdminCookie(env: Environment, res: Response) {
  res.clearCookie(sessionCookieName(env), { httpOnly: true, secure: env.NODE_ENV === 'production', sameSite: sessionSameSite(env), path: '/' });
}

export function requireAdmin(env: Environment): RequestHandler {
  return async (req, res, next) => {
    try {
      const token = parseCookies(req.get('cookie')).get(sessionCookieName(env));
      if (!token) { res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Admin login required.', requestId: req.id } }); return; }
      const tokenHash = hmac(env.SESSION_SECRET, token);
      const session = await AdminSession.findOne({ tokenHash, expiresAt: { $gt: new Date() } }).lean();
      if (!session) { clearAdminCookie(env, res); res.status(401).json({ error: { code: 'SESSION_EXPIRED', message: 'Your session has expired.', requestId: req.id } }); return; }
      const admin = await Admin.findOne({ _id: session.adminId, enabled: true }).select('_id').lean();
      if (!admin) { clearAdminCookie(env, res); res.status(403).json({ error: { code: 'ADMIN_DISABLED', message: 'Admin access is disabled.', requestId: req.id } }); return; }
      req.adminAuth = { adminId: session.adminId, sessionId: session._id, csrfHash: session.csrfHash, expiresAt: session.expiresAt };
      if (Date.now() - session.lastSeenAt.getTime() > 5 * 60_000) {
        void AdminSession.updateOne({ _id: session._id }, { $set: { lastSeenAt: new Date() } });
      }
      next();
    } catch (error) { next(error); }
  };
}

export function requireCsrf(env: Environment): RequestHandler {
  return (req, res, next) => {
    const token = req.get('x-csrf-token');
    const auth = req.adminAuth;
    if (!token || !auth || !safeEqual(hmac(env.SESSION_SECRET, token), auth.csrfHash)) {
      res.status(403).json({ error: { code: 'CSRF_INVALID', message: 'Security token is missing or invalid.', requestId: req.id } });
      return;
    }
    next();
  };
}

export function rotateCsrfToken(env: Environment, sessionId: Types.ObjectId) {
  const token = crypto.randomBytes(32).toString('base64url');
  return AdminSession.updateOne({ _id: sessionId }, { $set: { csrfHash: hmac(env.SESSION_SECRET, token) } }).then(() => token);
}
