# FabricFlow

FabricFlow is a typed MERN marketplace for professional textile buyers and suppliers. This branch establishes the production-ready foundation only: a React frontend and an Express API with a stable health endpoint. Authentication, persistence models, commerce, uploads, and AI behavior are intentionally deferred.

## Applications

| Folder     | Stack                                               | Deployment target |
| ---------- | --------------------------------------------------- | ----------------- |
| `frontend` | React, Vite, TypeScript, React Router, Tailwind CSS | Vercel            |
| `backend`  | Node.js, Express, TypeScript, MongoDB/Mongoose      | Render            |

Node.js 22 is required (see `.nvmrc`). The reference-only `stitch_fabricflow_marketplace` and `Images` folders are not application workspaces and are not imported into either build.

## Local setup

Install each application independently:

```bash
cd frontend
npm ci
cp .env.example .env
```

```bash
cd backend
npm ci
cp .env.example .env
```

Keep secrets only in untracked `.env` files. The blank integration values in `backend/.env.example` reserve the future environment contract; they are not required by this foundation.

Run the applications in separate terminals from the repository root:

```bash
npm run dev:frontend
```

```bash
npm run dev:backend
```

The frontend is served at `http://localhost:5173` and the API at `http://localhost:4000`. `GET http://localhost:4000/api/health` returns:

```json
{ "status": "ok", "service": "fabricflow-api", "database": "connected" }
```

## Authentication

Set `MONGODB_URI`, `JWT_ACCESS_SECRET`, and `JWT_REFRESH_SECRET` in `backend/.env` before starting the API. Both JWT secrets must be at least 32 characters. Access tokens are short-lived and held only in frontend memory. Refresh credentials are random opaque values stored as SHA-256 hashes and rotated through an HTTP-only cookie. Local development uses `SameSite=Lax` without the `Secure` flag; production uses `SameSite=None; Secure` for separate Vercel and Render origins.

Buyer and Supplier registration is available at `/create-account`. In development only, registration returns a one-time verification token displayed as a “Verify development account” action. Recovery always returns the same response whether or not the email exists; in development only, an existing account’s reset token is exposed through the `X-Development-Reset-Token` response header for local testing. Neither development token is emitted in test or production environments.

Auth APIs live under `/api/auth`: `register`, `verify-email`, `login`, `refresh`, `logout`, `me`, `recovery`, and `reset-password`. The example role-check endpoints demonstrate consistent authorization contracts without introducing future marketplace models.

## Onboarding and profiles

Verified users who have not completed onboarding are routed to `/onboarding`. Progress is saved to the role-specific BuyerProfile or SupplierProfile collection through `/api/profiles/onboarding`; completion validates the full role schema and transactionally marks the User onboarding flag. Completed users can view and edit only their own role profile at `/profile` through `/api/profiles/me`. Profile APIs never accept a user identifier from the client, preventing cross-account reads or writes.

## Supplier catalog and media

Completed Suppliers manage owned products under `/supplier/products`, inventory at `/supplier/inventory`, and product-only metrics on the Supplier dashboard. Product APIs are under `/api/products`; ownership is always derived from the authenticated identity. Image uploads accept up to five JPEG, PNG, or WebP files of 5 MB each, verify MIME signatures, and keep only Cloudinary secure URLs, public IDs, dimensions, alt text, order, and primary state in MongoDB. Cloudinary credentials remain backend-only.

To inventory the supplied source images without mutation, run `npm run seed:fabrics -- --dry-run` from `backend`. For a real import, configure Cloudinary, MongoDB, and `SEED_SUPPLIER_EMAIL` for an onboarded Supplier, then run `npm run seed:fabrics`. Imports recursively handle spaces and unusual filenames, use deterministic public IDs, and upsert Cotton and Silk groups without duplicates.

For a live media smoke test, configure the three `CLOUDINARY_*` values in the backend environment, start MongoDB plus both applications, and sign in as an onboarded Supplier. Create a product with two images, edit its fields and image order, remove one image, then delete the product. Confirm the product changes in MongoDB and confirm both removed image public IDs no longer exist in Cloudinary. This live check is intentionally separate from automated tests, which use the mockable storage adapter and never require credentials.

## Public marketplace

Public discovery is available at `/marketplace`, with collision-safe product URLs under `/fabrics/:slug-productId`. The REST surface under `/api/marketplace` provides featured products, facets, paginated product search, slug details, and related products. Filters are stored in the browser URL and include escaped text search, category, fabric type, color, Supplier ID, price range, deterministic sorting, and a maximum page size of 48.

Only products marked available with positive stock are public. Their Supplier must also be onboarded, active, and assigned the Supplier role. Disabled, incomplete, unavailable, and out-of-stock records are intentionally hidden from listings, details, facets, and related results. Product indexes lead with `available` and `stock`, followed by the commonly combined category, fabric, price, or update-sort fields; a single aggregation joins the owning User status and avoids per-product lookups.

## Buyer cart and checkout prototype

Authenticated Buyers have a persistent server cart at `/api/cart`, checkout preview and placement under `/api/checkout`, and owned confirmation reads under `/api/orders`. Each Product document is currently the purchasable variant, so a cart contains at most one line per Product ID. Suppliers cannot access these APIs.

All commerce amounts use INR major units and are rounded to two decimals with `Math.round((value + Number.EPSILON) * 100) / 100`. Product prices, line subtotals, and totals are recalculated on the server. Checkout requires an `Idempotency-Key`, creates one immutable `placed` order, conditionally decrements stock, and clears purchased cart lines in one MongoDB transaction. The prototype does not collect payment details, claim payment success, calculate taxes or freight, or perform logistics and Supplier status updates.

Root convenience commands run the corresponding script in both applications: `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`.

## Structure

```text
frontend/src/
  app/          application shell and routing
  styles/       global Tailwind entry point
  test/         shared test setup
backend/src/
  config/       validated environment configuration
  features/     feature-owned routes and tests
  lib/          infrastructure utilities
  middleware/   cross-cutting HTTP middleware
```

Imports remain relative until a path alias provides clear value and can be resolved consistently by TypeScript, Vite/Node, ESLint, and Vitest.

## Design reference inventory

The two Woven Standard specifications are retained unchanged. `woven_standard_1` defines the initial shell tokens (warm ivory, deep forest green, muted terracotta, Inter/Playfair typography, and rounded surfaces). `woven_standard_2` is a sharper Modern Heritage alternative for later fallback and system-state work. Screen references are mapped below to proposed sequential delivery areas; exact later branch names may be adjusted by their own branch prompts.

| Later delivery area                                    | Supplied screens                                                                                                                                                                                                                        |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public marketplace                                     | `fabricflow_source_better_fabrics`, `marketplace_fabricflow`, `marketplace_loading_fabricflow`, `no_search_results_fabricflow`, `product_details_fabricflow`                                                                            |
| Identity and access                                    | `sign_in_fabricflow`, `create_account_fabricflow`, `account_recovery_fabricflow`, `onboarding_fabricflow`, `verification_pending_fabricflow`, `account_status_fabricflow`, `access_restricted_fabricflow`, `session_expired_fabricflow` |
| Buyer checkout and orders                              | `shopping_cart_fabricflow`, `checkout_fabricflow`, `order_confirmed_fabricflow`, `transaction_history_fabricflow`, `no_orders_found_fabricflow`                                                                                         |
| Supplier catalog                                       | `product_management_fabricflow`, `add_new_product_fabricflow`, `product_form_errors_fabricflow`, `product_saved_success_fabricflow`, `empty_catalog_fabricflow`, `inventory_management_fabricflow`                                      |
| Supplier operations                                    | `supplier_dashboard_fabricflow`, `dashboard_loading_fabricflow`, `supplier_orders_fabricflow`, `no_incoming_orders_fabricflow`, `order_fulfillment_fabricflow`, `order_updated_success_fabricflow`                                      |
| Resilience and fallback states                         | `404_page_not_found`, `500_system_error`, `offline_fabricflow`, `maintenance_fabricflow`                                                                                                                                                |
| AI assistant (future, explicitly out of current scope) | `ai_assistant_fabricflow`                                                                                                                                                                                                               |
| Non-screen reference utility                           | `shader`                                                                                                                                                                                                                                |

The source fabric imagery under `Images` remains inventory material only and must not be copied into an application bundle until a later product/catalog branch defines its asset strategy.

## Order management

Checkout creates one Buyer-owned order with a separate embedded fulfillment record for each Supplier represented in its immutable line snapshots. Suppliers receive only their own lines plus the minimum shipping information needed to simulate fulfillment; they cannot inspect another Supplier's products or totals.

The enforced lifecycle is `pending` → `accepted` → `preparing` → `ready_for_dispatch` → `completed`. The Buyer creates the initial `pending` event and only the owning Supplier may perform each subsequent transition. Updates require the current fulfillment version, record the Supplier actor and timestamp, reject skipped, reversed, stale, or post-completion changes, and treat `completed` as terminal. These states are marketplace workflow records only: they do not represent payment, courier booking, live delivery tracking, refunds, or escrow.

Buyer order history is available under `/api/orders`; Supplier-scoped queues, details, status changes, and combined product/order dashboard metrics are under `/api/supplier/orders`.

## Grounded marketplace assistant

Authenticated Buyers can open the optional assistant from any page. The backend retrieves a small set of current, in-stock products from MongoDB before calling the configured Hugging Face model. The provider can return only ranked IDs from that set; FabricFlow validates those IDs and constructs every factual answer, price, MOQ, stock value, specification, and link from stored catalog records. The provider cannot mutate application state and `HF_TOKEN`, prompts, and unrestricted database records never reach the browser.

Assistant history and comparison selections are retained only in browser `sessionStorage` and can be cleared from the panel. This avoids introducing server-side conversation retention and cross-user isolation risk. Text chat and normal marketplace filters remain available when voice or AI is unavailable. Voice recognition and playback are capability-detected and begin only after the Buyer clicks the corresponding control.

Configure `HF_TOKEN`, `HF_MODEL`, `HF_TIMEOUT_MS`, and `HF_MAX_RETRIES` in `backend/.env`. Tests always mock the provider. An optional local smoke test may be run with a real token by starting both applications, signing in as a Buyer, and submitting a catalog question; never print the token or add `.env` to Git.

## Quality gates

Run in each application:

```bash
npm run lint
npm run typecheck
npm test -- --run
npm run build
```

Build output, coverage, dependencies, local environment files, logs, and editor metadata are ignored by Git.
