# AutoSelect Pro backend (Neon + Polar + Brevo)

## 1) Install

```bash
cd scripts/backend
npm install
```

## 2) Environment

Copy `.env.example` to `.env` in `scripts/backend` and fill the values:

```bash
PORT=8787
DATABASE_URL=postgres://...
POLAR_ACCESS_TOKEN=polar_oat_...
# Runtime scopes: products:read, checkouts:write, license_keys:read, license_keys:write
POLAR_SERVER=production
POLAR_ORGANIZATION_ID=53ce1e6a-b45b-4353-bae0-12a06500b087
POLAR_WEBHOOK_SECRET=
POLAR_EARLY_BIRD_BENEFIT_ID=
POLAR_LIFETIME_BENEFIT_ID=
POLAR_ANNUAL_BENEFIT_ID=
ALLOWED_EXTENSION_ORIGINS=
PUBLIC_BASE_URL=https://autoselect-pro.vercel.app
PRIVACY_URL=
TERMS_URL=
CHECKOUT_EARLY_BIRD_URL=
CHECKOUT_LIFETIME_URL=
CHECKOUT_ANNUAL_URL=
EARLY_BIRD_ENDS_AT=2026-06-15T03:00:00.000Z
GA4_MEASUREMENT_ID=G-Z6Q3WCZNKZ
GA4_API_SECRET=
GA4_DEBUG=false
BREVO_API_KEY=
BREVO_LIST_ID=0
PROMO_COUPON_ENABLED=false
PROMO_COUPON_CODE=
PROMO_COUPON_PLAN=lifetime
```

`PROMO_COUPON_ENABLED` should stay `false` in production unless you are running a short, controlled test. For the lifetime promo code `Think2026`, set `PROMO_COUPON_ENABLED=true`, `PROMO_COUPON_CODE=Think2026`, and `PROMO_COUPON_PLAN=lifetime`. `EARLY_BIRD_ENDS_AT` is a global UTC deadline for the launch offer. `PUBLIC_BASE_URL` controls the public legal URLs served at `/privacy`, `/terms` and the Polar success/return URLs; override `PRIVACY_URL` or `TERMS_URL` only if those pages move elsewhere. `GA4_API_SECRET` must exist only on the backend; never paste it into the extension. `GA4_DEBUG=true` is for a short validation window and should be disabled for production. `ALLOWED_EXTENSION_ORIGINS` should contain the published Chrome extension origin and, only during QA, the local unpacked extension origin. The backend normalizes Postgres URLs to `sslmode=verify-full` at runtime for stricter TLS behavior. Polar license validation requires a License Keys benefit on each paid product and the matching benefit IDs above.

## 3) Database schema

Run [schema.sql](/Users/bypupila/.gemini/antigravity/scratch/autoselect-pro/scripts/backend/schema.sql) on Neon.
The current schema adds an idempotent `event_id` and indexes for time-series analytics. Existing databases can apply the same statements safely with `alter table ... add column if not exists` and `create index if not exists`.

Use [analytics-queries.sql](/Users/bypupila/.gemini/antigravity/scratch/autoselect-pro/scripts/backend/analytics-queries.sql) for the canonical product, funnel, error and retention reports. The queries exclude QA install IDs with the `codex_qa` prefix; segment by `extension_version` before comparing releases.

## 4) Run

```bash
npm start
```

Healthcheck:

```bash
curl http://localhost:8787/health
```

## Endpoints

- `POST /api/license/validate`
- `POST /api/checkout-session`
- `GET /api/checkout-links`
- `POST /api/lead-upsert`
- `POST /api/event` (accepts an idempotent `event_id`; retryable failures are queued in the extension)
- `POST /api/polar/webhook` (requires `POLAR_WEBHOOK_SECRET`)
- `GET /privacy`
- `GET /terms`

`POST /api/checkout-session` creates one Polar session on demand and attaches the anonymous install ID, plan, source and extension version as metadata. `GET /api/checkout-links` is retained only for static-link fallback and no longer creates sessions as a side effect.

Configure a Polar webhook endpoint at `/api/polar/webhook` with the `order.paid`, `order.refunded`, `checkout.expired`, `subscription.active`, `subscription.revoked` and `benefit_grant.revoked` events. The handler verifies Polar's signed payloads, records deduplicated purchase/lifecycle events and ignores products outside the canonical AutoSelect catalog. Keep the webhook secret only in the backend environment.

The extension ships with `https://autoselect-pro.vercel.app` as the production backend URL while `autoselect.bypupila.com` remains pending DNS correction. Before packaging, open Options > Licencia > Configuración avanzada and confirm the API URL, privacy URL, terms URL and checkout URLs. GA4 is configured only through `GA4_MEASUREMENT_ID`, `GA4_API_SECRET` and `GA4_DEBUG` in the backend environment; the extension does not expose an editable Measurement ID.
