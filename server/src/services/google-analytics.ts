import crypto from 'node:crypto';
import type { Environment } from '../config/env.js';

interface GoogleTokenResponse { access_token?: string; expires_in?: number; error_description?: string }
interface MetricValue { value?: string }
interface DimensionValue { value?: string }
interface AnalyticsRow { dimensionValues?: DimensionValue[]; metricValues?: MetricValue[] }
interface AnalyticsReport { totals?: Array<{ metricValues?: MetricValue[] }>; rows?: AnalyticsRow[] }

export interface AnalyticsSummary {
  configured: boolean;
  connected: boolean;
  reason?: string;
  activeUsers: number;
  sessions: number;
  pageViews: number;
  events: number;
  channels: Array<{ name: string; sessions: number }>;
  pages: Array<{ path: string; views: number }>;
  fetchedAt?: string;
}

let tokenCache: { token: string; expiresAt: number } | undefined;
const reportCache = new Map<string, { value: AnalyticsSummary; expiresAt: number }>();

function base64Url(value: string | Buffer) {
  return Buffer.from(value).toString('base64url');
}

async function accessToken(env: Environment) {
  if (tokenCache && tokenCache.expiresAt > Date.now() + 60_000) return tokenCache.token;
  const privateKey = Buffer.from(env.GA_SERVICE_ACCOUNT_PRIVATE_KEY_BASE64, 'base64').toString('utf8');
  if (!privateKey.includes('BEGIN PRIVATE KEY')) throw new Error('The GA service-account private key is invalid.');
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = base64Url(JSON.stringify({
    iss: env.GA_SERVICE_ACCOUNT_EMAIL,
    scope: 'https://www.googleapis.com/auth/analytics.readonly',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  }));
  const unsigned = `${header}.${payload}`;
  const signature = crypto.sign('RSA-SHA256', Buffer.from(unsigned), privateKey);
  const assertion = `${unsigned}.${base64Url(signature)}`;
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
    signal: AbortSignal.timeout(10_000),
  });
  const body = await response.json() as GoogleTokenResponse;
  if (!response.ok || !body.access_token) throw new Error(body.error_description || 'Google Analytics authentication failed.');
  tokenCache = { token: body.access_token, expiresAt: Date.now() + (body.expires_in ?? 3600) * 1000 };
  return body.access_token;
}

async function runReport(env: Environment, propertyId: string, body: Record<string, unknown>) {
  const token = await accessToken(env);
  const response = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(propertyId)}:runReport`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  const result = await response.json() as AnalyticsReport & { error?: { message?: string } };
  if (!response.ok) throw new Error(result.error?.message || 'Google Analytics report request failed.');
  return result;
}

const numberValue = (value?: string) => Number.parseInt(value || '0', 10) || 0;

export async function getAnalyticsSummary(env: Environment, propertyId: string): Promise<AnalyticsSummary> {
  const missing = [
    !propertyId && 'GA4 Property ID',
    !env.GA_SERVICE_ACCOUNT_EMAIL && 'service-account email',
    !env.GA_SERVICE_ACCOUNT_PRIVATE_KEY_BASE64 && 'service-account private key',
  ].filter(Boolean) as string[];
  if (missing.length) return { configured: false, connected: false, reason: `Missing ${missing.join(', ')}.`, activeUsers: 0, sessions: 0, pageViews: 0, events: 0, channels: [], pages: [] };
  const cached = reportCache.get(propertyId);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  try {
    const dateRanges = [{ startDate: '7daysAgo', endDate: 'today' }];
    const [totalsReport, channelsReport, pagesReport] = await Promise.all([
      runReport(env, propertyId, { dateRanges, metrics: [{ name: 'activeUsers' }, { name: 'sessions' }, { name: 'screenPageViews' }, { name: 'eventCount' }], metricAggregations: ['TOTAL'] }),
      runReport(env, propertyId, { dateRanges, dimensions: [{ name: 'sessionDefaultChannelGroup' }], metrics: [{ name: 'sessions' }], orderBys: [{ metric: { metricName: 'sessions' }, desc: true }], limit: 6 }),
      runReport(env, propertyId, { dateRanges, dimensions: [{ name: 'pagePath' }], metrics: [{ name: 'screenPageViews' }], orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }], limit: 6 }),
    ]);
    const totals = totalsReport.totals?.[0]?.metricValues ?? [];
    const value: AnalyticsSummary = {
      configured: true,
      connected: true,
      activeUsers: numberValue(totals[0]?.value),
      sessions: numberValue(totals[1]?.value),
      pageViews: numberValue(totals[2]?.value),
      events: numberValue(totals[3]?.value),
      channels: (channelsReport.rows ?? []).map((row) => ({ name: row.dimensionValues?.[0]?.value || 'Unknown', sessions: numberValue(row.metricValues?.[0]?.value) })),
      pages: (pagesReport.rows ?? []).map((row) => ({ path: row.dimensionValues?.[0]?.value || '/', views: numberValue(row.metricValues?.[0]?.value) })),
      fetchedAt: new Date().toISOString(),
    };
    reportCache.set(propertyId, { value, expiresAt: Date.now() + 5 * 60_000 });
    return value;
  } catch (error) {
    return {
      configured: true,
      connected: false,
      reason: error instanceof Error ? error.message.slice(0, 300) : 'Google Analytics connection failed.',
      activeUsers: 0,
      sessions: 0,
      pageViews: 0,
      events: 0,
      channels: [],
      pages: [],
    };
  }
}
