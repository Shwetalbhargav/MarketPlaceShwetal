# UI quality validation

## Automated coverage

Run `npm run validate` from the repository root. It runs frontend and backend lint, strict TypeScript checks, unit/integration suites, Playwright, and both production builds. Playwright starts Vite and Express against a disposable `MongoMemoryReplSet`; the database is removed at teardown. Product image storage is replaced with a deterministic in-process stub, and the assistant runs without a Hugging Face token, so CI never needs Cloudinary or Hugging Face credentials.

The browser suite covers the complete Supplier and Buyer lifecycle, serious/critical axe checks on public and system routes, offline recovery, skip-link focus, and overflow at 360, 390, 768, 1366, and 1440 pixels.

## Performance baseline

Reproduce the production asset measurement with `npm --prefix frontend run build`. On 2026-08-06, the local Vite build produced an 83.52 kB gzip application shell; the largest lazy route chunk was 4.08 kB gzip. CSS was 4.28 kB gzip. These are build measurements, not Lighthouse scores.

Implemented improvements:

- route-level lazy imports keep marketplace, profile, product, commerce, and order-management code out of the initial shell;
- Indian state and city data is served as small authenticated API responses instead of shipping an 8.63 MB location dataset in the profile route;
- catalog images retain native lazy loading and Cloudinary width/quality transforms;
- public catalog responses use a short 30-second browser/shared cache with 120-second stale revalidation;
- server-side bounded pagination and existing compound catalog indexes avoid loading full collections;
- loading skeleton dimensions reserve route content space and reduced-motion preferences disable nonessential animation.

Run Lighthouse separately against a production preview (`npm --prefix frontend run build` followed by `npm --prefix frontend run preview`) when a browser-specific score is required. Scores vary by machine and throttling, so none are claimed here.

## Optional live-service smoke test

Live Cloudinary and Hugging Face checks are deliberately outside automated suites. In a private local environment, copy the placeholder environment files, provide development-only service credentials, start both apps, upload one disposable product image, and submit one assistant query. Delete the test asset afterward and never commit the populated files.

## Remaining non-blocking constraints

- Offline support detects loss and offers recovery; it does not provide a service-worker-backed offline catalog.
- Catalog cache headers favor navigation performance and may display public inventory for up to 30 seconds before revalidation.
- The primary workspace used the available Node.js 24 runtime. The v1.0.0 clean-clone rehearsal additionally used the exact pinned Node.js 22.14.0 portable runtime and passed the full validation command.
