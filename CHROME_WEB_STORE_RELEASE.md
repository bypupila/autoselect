# Chrome Web Store release checklist

## Release status — 11-09-2026

- Backend production: deployed to `https://autoselect-pro.vercel.app` and smoke-tested.
- Extension package: `dist/autoselect-pro-1.1.3.zip` (19 allow-listed entries, manifest `1.1.3`).
- Chrome Web Store: package uploaded and submitted for review with automatic publication enabled after approval.
- Current public version remains 1.1.2 until Google completes the review; no further upload is required unless the review returns actionable feedback.

## Must be configured before packaging

- `scripts/backend/.env` must never be included in the extension ZIP.
- Deploy `scripts/backend` behind an HTTPS URL.
- Confirm these public pages load:
  - `https://autoselect-pro.vercel.app/privacy`
  - `https://autoselect-pro.vercel.app/terms`
- In Options > Licencia > Configuración avanzada, set:
  - API Base URL
  - Checkout URLs (optional static fallback)
  - Privacy Policy URL
  - Terms URL
- Configure `GA4_MEASUREMENT_ID`, `GA4_API_SECRET` and `GA4_DEBUG` in the backend environment. The extension only sends sanitized event metadata to the backend; it no longer exposes an editable GA4 ID.
- Create a Polar License Keys benefit for each paid product and set the matching backend env vars:
  - `POLAR_ORGANIZATION_ID`
  - `POLAR_EARLY_BIRD_BENEFIT_ID`
  - `POLAR_LIFETIME_BENEFIT_ID`
  - `POLAR_ANNUAL_BENEFIT_ID`
- After Chrome Web Store creates the extension ID, set the backend `ALLOWED_EXTENSION_ORIGINS` to `chrome-extension://<extension-id>`.
- `POST /api/checkout-session` must be reachable over HTTPS. It creates a Polar session only after a user clicks a purchase button and attaches install/plan attribution.
- Configure Polar's signed webhook at `/api/polar/webhook` with `POLAR_WEBHOOK_SECRET` before treating `purchase` analytics as revenue.

The extension prefers the server-created checkout session. Static checkout URLs are optional fallbacks and may remain empty when the backend has valid Polar checkout credentials.

## Package only these extension files

- `manifest.json`
- `background.js`
- `content.js`
- `popup.html`
- `popup.css`
- `popup.js`
- `options.html`
- `options.css`
- `options.js`
- `pdf-viewer.html`
- `pdf-viewer.css`
- `pdf-viewer.js`
- `pdf.min.js`
- `pdf.worker.min.js`
- `icons/`

The reproducible command is `node scripts/package-extension.mjs`. It writes `dist/autoselect-pro-<manifest-version>.zip` and verifies the allow-listed contents.

Do not package `scripts/`, `.env`, `node_modules/`, internal READMEs, or build artifacts.

## Chrome policy notes

- The extension does not load Google Fonts or other remote code/resources in extension pages.
- Purchase buttons open Polar checkout only after a user click.
- Email marketing collection is opt-in through the checkbox in the license screen.
- The privacy policy must disclose email, license validation, install ID, local PDF recents, clipboard behavior, and optional marketing sync.
- Data collection in the Chrome Web Store listing should match the backend: email, install/license identifiers, license events, marketing consent when accepted, and local-only clipboard/PDF processing.
