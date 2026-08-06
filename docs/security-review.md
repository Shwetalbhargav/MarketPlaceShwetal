# v1.0.0 security review

## Controls verified

- Helmet supplies API security headers and Express signature disclosure is disabled.
- Credentialed CORS reflects only exact origins from `CLIENT_URL`/`CLIENT_URLS`; requests without a browser Origin remain available to health checks and server clients.
- Render uses one trusted proxy hop. Global and authentication-specific IP limits use standard rate-limit headers.
- JSON input is limited to 100 kB. Image count, size and detected type are bounded separately.
- Zod schemas reject unknown fields; middleware rejects MongoDB operator and prototype-pollution keys recursively; Mongoose filter sanitization remains enabled.
- Authorization scopes profiles, products, carts and orders to the authenticated identity and role.
- Access JWTs are short-lived and issuer/audience constrained. Refresh tokens are random, stored hashed, rotated, scoped to `/api/auth`, HTTP-only, `Secure` and `SameSite=None` in production.
- Recovery is non-enumerating, stored tokens are hashed, production errors do not expose stacks, and API user responses use explicit public projections.

## Dependency audit (2026-08-06)

`npm audit --prefix backend` reports zero vulnerabilities after upgrading `express-rate-limit` to 8.6.2 and its fixed `ip-address` dependency. Root tooling reports zero vulnerabilities.

`npm audit --prefix frontend` reports one high advisory affecting `react-router`/`react-router-dom` 7.18.2: an RSC-mode action CSRF bypass. FabricFlow is a client-only Vite SPA using `BrowserRouter`; it does not enable React Server Components, framework actions, or React Router server handlers, so the vulnerable execution path is absent. npm's proposed force fix is a downgrade to 7.11.0, which reintroduces multiple applicable router advisories and was rejected. Track the advisory and upgrade when React Router publishes a non-vulnerable supported release.

## Secret scan

Tracked filenames were checked for committed `.env` files and tracked content was searched for MongoDB credential URIs, common Hugging Face/OpenAI token forms, Cloudinary credential URLs and private-key headers. No matches were found. Only placeholder `.env.example` files are tracked. Dedicated `gitleaks` and `trufflehog` binaries were unavailable locally; the documented regex scan is therefore the reproducible release check rather than a claim of a third-party scanner run.

## Residual considerations

- Rate limits use process memory and reset on a Render restart. A shared store is recommended only if the service scales beyond one instance.
- Cross-site refresh cookies require HTTPS. CORS origins must stay narrow and must not use wildcards.
- Email delivery, payment/escrow, logistics and administration are outside v1.0.0 scope.
