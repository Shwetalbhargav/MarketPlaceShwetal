# v1.0.0 release validation record

Validated on 2026-08-06 in a fresh local clone of `release/v1.0.0` using the official Windows Node.js 22.14.0 portable distribution and npm 10.9.2.

## Clean-clone rehearsal

- Root, backend and frontend `npm ci`: passed from committed lockfiles.
- `npm run validate`: passed in 111 seconds.
- Frontend: lint/typecheck/build passed; 10 files and 26 tests passed.
- Backend: lint/typecheck/build passed; 8 files and 31 tests passed.
- Playwright: 17 tests passed against a disposable MongoDB replica set and stubbed image/AI services.
- Vite production preview: `/orders` deep link returned 200 and served the SPA root.

Playwright creates all required Supplier, product, Buyer, cart and order records in its fresh disposable database, exercises the lifecycle, and removes that database at teardown. This is the release rehearsal's deterministic seed/cleanup path; live demo seed scripts were not pointed at Atlas or Cloudinary.

## Production-mode API smoke

With `NODE_ENV=production`, 28 integration tests across auth, onboarding, products/images, marketplace, cart/checkout, order lifecycle and AI fallback passed. The three health/security tests passed separately using the configured production origin, verifying Helmet headers, allowlisted CORS, hostile-origin denial, readiness behavior and unsafe-input rejection.

An initial all-tests production invocation intentionally used a non-local production origin and failed the test that expects the normal localhost origin. That fixture mismatch was isolated; the production allowlist was behaving correctly. The workflow and correctly configured health runs passed afterward.

## Configuration and security checks

- `render.yaml` parsed successfully and resolves to root `backend`, build `npm ci && npm run build`, start `npm start`, health `/api/health`.
- `frontend/vercel.json` parsed successfully with Vite, `dist`, and SPA rewrite settings.
- Root and backend dependency audits: zero known vulnerabilities.
- Frontend audit exception: React Router RSC-only advisory; applicability and rejected unsafe downgrade are documented in `security-review.md`.
- Tracked secret-pattern and `.env` filename scans: no findings. Dedicated gitleaks/trufflehog executables were unavailable.

No Render/Vercel deployment, production database seed, merge into `main`, or `v1.0.0` tag was performed.
