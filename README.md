# FabricFlow v1.0.0

FabricFlow is a role-based B2B fabric marketplace. Buyers discover products, manage a cart, check out, track orders, and use a grounded assistant. Suppliers onboard a business, publish Cloudinary-backed products, manage inventory, and fulfill their portion of orders.

## Scope

Version 1.0.0 includes marketplace discovery, Buyer and Supplier onboarding, catalog and inventory management, cart/checkout, order tracking, role dashboards, and optional Hugging Face assistance. Payment processing, escrow, logistics/delivery integration, and administrative dashboards are explicitly out of scope.

## Architecture

```text
Browser / Vercel (React + Vite + TypeScript)
                  |
                  | HTTPS REST /api + secure refresh cookie
                  v
Render (Express + TypeScript) ---- MongoDB Atlas
          |                 \
          |                  +---- Cloudinary product images
          +----------------------- Hugging Face inference (optional)
```

The frontend keeps its access token in memory and uses a scoped HTTP-only refresh cookie. The backend validates request contracts with Zod, authorizes every owned resource, stores refresh-token hashes, and returns public projections rather than database documents.

## Repository map

```text
backend/                 Express application, models, REST routes, scripts, tests
frontend/                React application, feature modules, UI tests, Vercel config
e2e/                     Playwright Buyer/Supplier and quality workflows
docs/                    deployment, validation, and release documentation
stitch_fabricflow_marketplace/  approved visual references and design tokens
playwright.config.ts      disposable full-stack E2E environment
render.yaml               Render Blueprint for the backend service
```

## Data model

| Model | Purpose | Important relationships |
| --- | --- | --- |
| User | Identity, role, verification and hashed refresh sessions | One Buyer or Supplier profile |
| BuyerProfile | Buyer contact and sourcing preferences | `userId` → User |
| SupplierProfile | Business, address, schedule, categories and MOQ | `userId` → User |
| Product | Supplier-owned fabric, images, price, MOQ and stock | `supplierId` → User |
| Cart | One active Buyer cart with product snapshots | `buyerId` and product lines |
| Order | Buyer order with supplier-specific fulfillment records | Buyer, products and Suppliers |

## Prerequisites

- Node.js **22.14.0** (`nvm use` reads `.nvmrc`)
- npm from the Node.js distribution
- MongoDB 7+ locally, or a MongoDB Atlas connection string
- Chromium for Playwright (`npx playwright install chromium`)
- Optional Cloudinary credentials for real uploads
- Optional Hugging Face token; the app provides a deterministic fallback without one

## Local setup

```powershell
nvm use
npm ci
npm.cmd --prefix backend ci
npm.cmd --prefix frontend ci
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

Set `MONGODB_URI`, and generate two different secrets of at least 32 characters for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`. Do not reuse examples in production.

Run the applications in separate terminals:

```powershell
npm.cmd run dev:backend
npm.cmd run dev:frontend
```

- Frontend: `http://localhost:5173`
- API health: `http://localhost:4000/api/health`

## Environment summary

The authoritative tables and production guidance are in [backend/README.md](backend/README.md), [frontend/README.md](frontend/README.md), and [docs/deployment.md](docs/deployment.md). Every required value has a placeholder in the corresponding `.env.example`.

## Seed workflow

Seeding is intentionally separate from application startup. It uses private local environment values and never publishes passwords in documentation.

```powershell
npm.cmd --prefix backend run seed:demo
npm.cmd --prefix backend run seed:buyers
npm.cmd --prefix backend run seed:cleanup-catalog
```

`seed:demo` creates deterministic Supplier/product data and reports locally generated test identities at execution time. `seed:buyers` creates Buyer/order fixtures. Treat its terminal output as sensitive and never paste it into public issues, screenshots, or committed files. `seed:fabrics` uploads from the configured local image directory for an already-onboarded `SEED_SUPPLIER_EMAIL`.

## API summary

| Prefix | Purpose |
| --- | --- |
| `GET /api/health` | service and database readiness |
| `/api/auth` | registration, verification, login, refresh, logout and recovery |
| `/api/profiles` | role onboarding, profiles and India location data |
| `/api/marketplace` | public paginated product discovery |
| `/api/products` | Supplier-owned product/image/inventory operations |
| `/api/cart`, `/api/checkout` | Buyer cart and idempotent checkout |
| `/api/orders`, `/api/supplier/orders` | role-scoped order lifecycle |
| `/api/ai` | authenticated grounded assistant with fallback |

## Validation

```powershell
npm.cmd run validate
```

This runs frontend/backend lint, strict TypeScript checks, unit/integration tests, Playwright against a disposable MongoDB replica set, and production builds. Individual commands and measured bundle information are in [docs/ui-quality-validation.md](docs/ui-quality-validation.md).

## Security posture

- Helmet security headers and disabled framework signature
- explicit credentialed CORS allowlist and trusted-proxy setting
- global and authentication-specific rate limits
- 100 kB JSON limit and bounded image upload count/size/type
- strict Zod validation plus operator/prototype-key rejection
- Mongoose filter sanitization, trusted server-generated operators and ownership checks
- short-lived signed access JWTs and rotated hashed refresh tokens in secure cookies
- non-enumerating recovery and generic production error responses
- no credentials required by CI/E2E

## Deployment and release

Follow [docs/deployment.md](docs/deployment.md) for MongoDB Atlas, Render, Vercel, domain/CORS changes, smoke checks, and rollback. See [docs/RELEASE_NOTES_v1.0.0.md](docs/RELEASE_NOTES_v1.0.0.md) for release scope, known limitations, and the tag plan. Configuration files prepare deployment but do not claim that a service has been deployed.

## Troubleshooting

- **Environment validation fails:** compare the local file with `.env.example`; secrets must be at least 32 characters.
- **CORS or refresh fails:** ensure the exact frontend origin (scheme and hostname, no path) appears in `CLIENT_URL` or comma-separated `CLIENT_URLS`, and production runs behind HTTPS.
- **Health is degraded:** verify Atlas network access, database credentials, and `MONGODB_URI` encoding.
- **Uploads are unavailable:** configure all three Cloudinary values; automated tests use a stub.
- **Assistant reports fallback:** confirm `HF_TOKEN`, model access and outbound connectivity; marketplace workflows remain usable.
- **PowerShell blocks `npm.ps1`:** invoke `npm.cmd` as shown above.
