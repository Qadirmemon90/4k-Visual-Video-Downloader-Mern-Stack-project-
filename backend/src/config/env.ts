import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  APP_URL: z.url().default('http://localhost:5173'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  MONGODB_URI: z.string().min(1).default('mongodb://localhost:27017/4k_visual_downloader'),
  MONGODB_DNS_SERVERS: z.string().default(''),
  SESSION_SECRET: z.string().min(32).default('development-only-session-secret-change-me'),
  DATA_ENCRYPTION_KEY: z.string().min(32).default('development-only-encryption-key-change-me'),
  ADMIN_INITIAL_EMAIL: z.string().max(320).optional(),
  ADMIN_INITIAL_PASSWORD: z.string().max(256).optional(),
  INSTAGRAM_PROVIDER_API_URL: z.union([z.literal(''), z.url()]).default(''),
  INSTAGRAM_PROVIDER_API_TOKEN: z.string().default(''),
  FACEBOOK_PROVIDER_API_URL: z.union([z.literal(''), z.url()]).default(''),
  FACEBOOK_PROVIDER_API_TOKEN: z.string().default(''),
  TIKTOK_PROVIDER_API_URL: z.union([z.literal(''), z.url()]).default(''),
  TIKTOK_PROVIDER_API_TOKEN: z.string().default(''),
  YOUTUBE_PROVIDER_API_URL: z.union([z.literal(''), z.url()]).default(''),
  YOUTUBE_PROVIDER_API_TOKEN: z.string().default(''),
  SMTP_HOST: z.string().default(''),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_SECURE: z.stringbool().default(false),
  SMTP_USER: z.string().default(''),
  SMTP_PASSWORD: z.string().default(''),
  SMTP_FROM_EMAIL: z.union([z.literal(''), z.email()]).default(''),
  GA_SERVICE_ACCOUNT_EMAIL: z.union([z.literal(''), z.email()]).default(''),
  GA_SERVICE_ACCOUNT_PRIVATE_KEY_BASE64: z.string().default(''),
  APP_RELEASE: z.string().max(100).default('development'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
});

export type Environment = z.infer<typeof envSchema>;

export function loadEnvironment(source: NodeJS.ProcessEnv = process.env): Environment {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid environment configuration: ${z.prettifyError(result.error)}`);
  }
  if (result.data.NODE_ENV === 'production' && result.data.SESSION_SECRET.startsWith('development-only')) {
    throw new Error('SESSION_SECRET must be replaced in production.');
  }
  if (result.data.NODE_ENV === 'production' && result.data.DATA_ENCRYPTION_KEY.startsWith('development-only')) {
    throw new Error('DATA_ENCRYPTION_KEY must be replaced in production.');
  }
  if (result.data.NODE_ENV === 'production') {
    const appUrl = new URL(result.data.APP_URL);
    const corsOrigins = result.data.CORS_ORIGIN.split(',').map((value) => value.trim());
    const providerUrls = [result.data.INSTAGRAM_PROVIDER_API_URL, result.data.FACEBOOK_PROVIDER_API_URL, result.data.TIKTOK_PROVIDER_API_URL, result.data.YOUTUBE_PROVIDER_API_URL].filter(Boolean);
    if (appUrl.protocol !== 'https:') throw new Error('APP_URL must use HTTPS in production.');
    if (corsOrigins.some((value) => new URL(value).protocol !== 'https:')) throw new Error('Every CORS_ORIGIN must use HTTPS in production.');
    if (providerUrls.some((value) => new URL(value).protocol !== 'https:')) throw new Error('Every configured provider API URL must use HTTPS in production.');
    if (!/^mongodb(?:\+srv)?:\/\//.test(result.data.MONGODB_URI)) throw new Error('MONGODB_URI must be a MongoDB connection string.');
  }
  return result.data;
}
