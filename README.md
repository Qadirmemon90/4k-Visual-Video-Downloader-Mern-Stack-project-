# 4K Visual Video Downloader

A MERN + TypeScript web PWA for responsibly checking supported public media links. The website and the separately promoted Android app are distinct products.

## Current milestone

The repository contains a working architectural foundation:

- React 19, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, and Zod
- Express 5 TypeScript API with Helmet, CORS, compression, structured logging, body limits, and endpoint rate limiting
- MongoDB/Mongoose startup and a single-Super-Admin Argon2id bootstrap command
- Strict platform hostname detection plus DNS/IP SSRF checks
- Modular provider contract and four fail-closed authorized API gateway adapters
- PWA manifest, installable app shell, service worker, offline page, and API/admin cache exclusions
- Responsive public homepage, platform pages, policy route shapes, app promotion page, and real error states
- Docker multi-stage build, MongoDB, health checks, unit tests, linting, and strict type checking
- Secure Super Admin login, MongoDB-backed sessions, CSRF protection, logout-all, and audit logging
- Admin management for real metrics, GA4 reporting, grouped website errors, providers, pages, SEO, dynamic navigation, app promotion, contact delivery, PWA, appearance, maintenance, sessions, and health
- Direct three-step public flow: URL, source-reported formats, and an encrypted short-lived download job; no visitor email is collected

Provider adapters do not scrape or invent downloadable formats. A production adapter must be explicitly configured against a lawful, authorized source and must revalidate every redirect before streaming.

## Development

Requirements: Node.js 22+, npm 10+, and MongoDB 8+.

```bash
copy .env.example .env
npm install
npm run dev
```

The website runs at `http://localhost:5173`; Vite proxies `/api` to the API at `http://localhost:4000`.

## Commands

```bash
npm run dev
npm run build
npm run start
npm run lint
npm run typecheck
npm run test
npm run seed:admin
npm run validate:json
npm run verify
```

## Environment and admin setup

Copy `.env.example` to `.env`. Never commit the resulting file. Production must use long, independently generated session and encryption secrets, a restricted MongoDB user, explicit CORS origins, HTTPS, and `NODE_ENV=production`.

Provider gateway URLs and write-only tokens are managed in **Admin → Providers** and take effect without a server restart. Tokens are encrypted at rest with `DATA_ENCRYPTION_KEY`, returned only as a last-four-character hint, and never exposed by public APIs. The `INSTAGRAM_PROVIDER_API_URL`/`_TOKEN`, `FACEBOOK_PROVIDER_API_URL`/`_TOKEN`, `TIKTOK_PROVIDER_API_URL`/`_TOKEN`, and `YOUTUBE_PROVIDER_API_URL`/`_TOKEN` environment pairs are optional fallback values for disaster recovery or first deployment. AdSense publisher ID remains dynamic in **Admin → Settings → Monetization**.

To create the only Super Admin, set a unique `ADMIN_INITIAL_EMAIL` and a password of at least 12 characters, then run `npm run seed:admin`. The command refuses to create a second administrator and stores only an Argon2id password hash.

The API explicitly loads the repository-root `.env` in source development, compiled production, and the admin seed command. If Node reports `querySrv ECONNREFUSED` for an otherwise valid `mongodb+srv` Atlas address, set `MONGODB_DNS_SERVERS=1.1.1.1,8.8.8.8`. Leave it empty when the host resolver already supports SRV records.

Contact submissions are always stored in MongoDB and displayed in **Admin → Messages**. To additionally notify the Admin-configured recipients, set `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM_EMAIL`. A MongoDB-backed worker atomically claims messages and retries failed delivery up to five times; SMTP credentials are never stored in public settings.

GA4 collection is configured in **Admin → Analytics setup** with the Measurement ID and Property ID. Protected reporting also requires `GA_SERVICE_ACCOUNT_EMAIL` and `GA_SERVICE_ACCOUNT_PRIVATE_KEY_BASE64`; grant that service account Viewer access to the GA4 property. The browser loader observes the Admin consent setting, while **Admin → Analytics** caches Data API reports in memory for five minutes. **Admin → Website errors** is the first-party web crash center for grouped browser, server, and provider errors; it deliberately sanitizes URLs and common secret labels before storage.

`npm run dev` checks ports 4000 and 5173 before starting. If it reports that they are occupied, use the already-running website or stop the previous development process instead of starting a duplicate Vite/API pair.

`npm run validate:json` uses the JavaScript JSON parser, including for npm lockfiles. `npm run verify` performs JSON validation, type checking, linting, tests, production build, and production artifact checks.

## Provider architecture

`server/src/providers/provider.interface.ts` defines the adapter boundary. Each platform is selected only after frontend validation, backend Zod validation, exact hostname allowlisting, DNS resolution, and blocked-address checks. Missing credentials return `503 PROVIDER_UNAVAILABLE`; no platform is falsely advertised as operational.

Each authorized gateway base URL implements two endpoints:

- `POST metadata` with bearer authorization and `{ "url": "https://..." }`; it returns `{ "data": { "title", "mediaType", "formats": [{ "id", "label", "container", "quality?", "estimatedBytes?" }] } }`.
- `GET download?url=...&formatId=...` with bearer authorization; it streams the permitted media with `Content-Type`, optional `Content-Length`, and `Content-Disposition`.

Admin provider gateway URL, encrypted write-only token, timeout, concurrency, maximum size, maintenance, enabled state, and public visibility are enforced by the server. Saving a new token replaces the encrypted value; leaving the token field blank preserves it; removing it restores the optional environment fallback. Only connect a gateway whose platform permissions and content licenses cover the intended downloads.

A real adapter must accept only exact supported hosts, revalidate every redirect and DNS result, return only formats reported by the source, and stream with backpressure, abort propagation, timeout, maximum size, and bounded concurrency. It must never bypass authentication, DRM, CAPTCHAs, paywalls, private accounts, or other access controls.

## PWA, caching, and queues

The service worker caches the app shell and same-origin static assets. It does not intercept `/api` or `/admin`, and it never caches download streams or provider responses. The API uses a five-minute in-process settings/provider cache. Contact-email retries use atomically claimed MongoDB records, so no paid Redis service is required for a single cPanel process. Increment the cache version in `client/public/sw.js` for controlled shell invalidation.

## Docker

```bash
copy .env.example .env
docker compose up --build
```

The runtime image uses a non-root user. MongoDB uses a named volume and health check. Put a TLS reverse proxy or CDN/WAF in front of the application in production.

## Security status

Implemented now: exact supported-host validation, HTTPS-only URLs, embedded-credential rejection, DNS/IP SSRF checks, security headers, limited JSON bodies, CORS allowlist, endpoint throttling, redacted structured logs, non-root container, and fail-closed providers.

TOTP, recovery codes, safe media uploads, a fully consent-gated AdSense loader, multi-instance distributed limits, and real approved provider credentials remain future hardening items.

## Testing and deployment

`npm test` covers supported URL detection and blocked private/link-local IP ranges. Add integration tests alongside each endpoint and Playwright flows with the admin and dynamic provider milestones.

Serve `client/dist` using a CDN or reverse proxy and send API traffic to `server/dist/index.js`. Never cache admin or download responses at the CDN. Configure MongoDB backups, keep a single API process while using the built-in memory limits, store secrets in a secret manager, and monitor `/api/health/ready` plus `/api/health/live`. A shared cache becomes necessary only when the API is intentionally scaled to multiple processes.
