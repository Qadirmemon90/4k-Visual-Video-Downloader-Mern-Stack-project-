# Production checklist

## Required before launch

- [ ] Production domain uses HTTPS and AutoSSL renews successfully
- [ ] Node.js 20.19+ or 22 is selected
- [ ] `APP_URL` and every `CORS_ORIGIN` use the exact HTTPS origin
- [ ] Session and encryption secrets are independent random values
- [ ] MongoDB application user has only the required database permissions
- [ ] Atlas access list contains the cPanel server IP, not an unrestricted wildcard
- [ ] Admin was seeded once and `ADMIN_INITIAL_PASSWORD` was removed afterward
- [ ] `/api/health/live` returns HTTP 200
- [ ] `/api/health/ready` reports MongoDB `up`
- [ ] Admin login, logout, logout-all, CSRF, and rate limits were tested
- [ ] Each provider remains disabled until its Admin → Providers gateway URL/encrypted write-only token and metadata/streaming contract pass security tests
- [ ] Privacy, terms, copyright, takedown, cookie, acceptable-use, and disclaimer pages are published
- [ ] Canonical base URL, title template, robots, and sitemap are configured in Admin → SEO
- [ ] Google Play URL is configured only if the separate Android app listing is live
- [ ] Dynamic Navbar/footer destinations are reviewed in Admin → Navigation links
- [ ] Contact recipients are verified and an SMTP test reaches both inboxes, or email notifications are deliberately disabled
- [ ] GA4 consent, Measurement ID, Property ID, service-account access, and Admin Analytics cards are verified
- [ ] A safe test browser error appears in Admin → Website errors and can be resolved
- [ ] AdSense remains disabled until domain approval and consent behavior are verified
- [ ] Advertisement areas are clearly labelled and separated from download controls
- [ ] MongoDB backup and restore procedure has been tested
- [ ] cPanel resource, bandwidth, maximum request duration, and Passenger limits are known
- [ ] Logs are monitored without storing passwords, tokens, cookies, or full source URLs

## After every update

- [ ] Upload and extract the new release without overwriting secrets
- [ ] Run `npm install --omit=dev`
- [ ] Restart Passenger using cPanel or `touch tmp/restart.txt`
- [ ] Check homepage, admin login, liveness, readiness, robots, and sitemap
- [ ] Confirm old service worker caches update safely
