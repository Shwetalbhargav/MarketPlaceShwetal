# FabricFlow

FabricFlow is a responsive B2B fabric marketplace built with React, Express, MongoDB, and Node.js. It demonstrates the complete prototype workflow between textile Buyers and Suppliers: discovery, grounded AI assistance, cart and checkout, order tracking, catalog management, inventory, and simulated fulfillment.

## Product overview

### Buyer experience

- Public landing page and searchable marketplace
- Category, fabric, color, Supplier, and price filters with shareable URLs
- Product galleries, specifications, colors, price, MOQ, and stock
- Buyer registration, email verification, login, logout, recovery, and onboarding
- Persistent server-side cart with quantity, MOQ, and stock validation
- No-payment checkout with shipping details, review, and confirmation
- Buyer dashboard with profile, current orders, previous orders, and status tracking
- Optional Hugging Face assistant for grounded recommendations, comparison, similar products, product questions, and voice interaction when supported

### Supplier experience

- Supplier registration and guided business onboarding
- Editable business, contact, Indian address, hours, working days, categories, fabrics, and MOQ profile
- Dashboard metrics for products, stock, inventory alerts, and orders
- Product creation, editing, deletion, availability, inventory, and Cloudinary image management
- Incoming order queue and Supplier-scoped order details
- Enforced fulfillment flow: `pending` → `accepted` → `preparing` → `ready_for_dispatch` → `completed`

## Architecture

| Area | Technology |
| --- | --- |
| Frontend | React, Vite, TypeScript, React Router, Tailwind CSS |
| Backend | Node.js, Express, TypeScript, Zod |
| Database | MongoDB with Mongoose |
| Media | Cloudinary |
| AI | Hugging Face inference with database-grounded output |
| Testing | Vitest, Supertest, Playwright, axe-core |

The frontend and backend share typed feature boundaries while keeping authorization and ownership decisions on the server. Buyer and Supplier profiles use separate collections, and one Order contains immutable line snapshots plus Supplier-specific fulfillment records.

## Security and data integrity

- Short-lived JWT access tokens remain in frontend memory.
- Rotating opaque refresh tokens are stored as SHA-256 hashes and delivered through HTTP-only cookies.
- Buyer and Supplier routes enforce role-based access control.
- Product, profile, cart, order, and fulfillment ownership is derived from the authenticated identity.
- Checkout recalculates prices on the server, requires an idempotency key, decrements stock, creates the order, and clears the cart in a MongoDB transaction.
- Supplier fulfillment updates enforce forward-only transitions and optimistic versions.
- Uploaded images are MIME-signature checked; Cloudinary credentials and public IDs remain backend concerns.
- The AI provider receives only bounded candidate data and may return ranked IDs. Product facts and links are reconstructed from MongoDB.

## Local setup

Node.js 22 is required.

```powershell
cd E:\MarketPlace\frontend
npm.cmd install
Copy-Item .env.example .env
```

```powershell
cd E:\MarketPlace\backend
npm.cmd install
Copy-Item .env.example .env
```

Configure `backend/.env`:

```env
PORT=4000
NODE_ENV=development
CLIENT_URL=http://localhost:5173
MONGODB_URI=
JWT_ACCESS_SECRET=
JWT_REFRESH_SECRET=
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
HF_TOKEN=
HF_MODEL=HuggingFaceH4/zephyr-7b-beta
HF_TIMEOUT_MS=8000
HF_MAX_RETRIES=1
SEED_SUPPLIER_EMAIL=
```

Both JWT secrets must contain at least 32 characters. Never commit `.env` files.

Run the applications in separate terminals:

```powershell
cd E:\MarketPlace
npm.cmd run dev:backend
```

```powershell
cd E:\MarketPlace
npm.cmd run dev:frontend
```

- Frontend: `http://localhost:5173`
- API: `http://localhost:4000`
- Health: `http://localhost:4000/api/health`

## Demo data

The source images under `Images/` are uploaded to Cloudinary and referenced from MongoDB; they are not copied into the frontend bundle.

```powershell
cd E:\MarketPlace\backend
npm.cmd run seed:demo
npm.cmd run seed:buyers
```

`seed:demo` creates five verified Suppliers, profiles, 24 product groups, realistic price/MOQ/stock values, and 96 Cloudinary-backed images. `seed:buyers` creates five verified Buyers with profiles and current/completed mock orders. Both commands print newly generated local demo credentials; rerunning a command rotates the corresponding demo passwords.

## Quality gates

```powershell
cd E:\MarketPlace
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run test
npm.cmd run test:e2e
npm.cmd run build
```

Run everything with:

```powershell
npm.cmd run validate
```

Playwright starts isolated frontend and backend processes with an in-memory replica set. Stop other local FabricFlow servers before running E2E tests because the test configuration owns ports 4000 and 5173.

## Important routes

| Route | Purpose |
| --- | --- |
| `/marketplace` | Public catalog and filters |
| `/fabrics/:slug` | Product details |
| `/buyer` | Buyer dashboard |
| `/cart` and `/checkout` | Buyer purchase prototype |
| `/orders` | Buyer current and previous orders |
| `/supplier` | Supplier dashboard |
| `/supplier/products` | Supplier catalog management |
| `/supplier/inventory` | Inventory management |
| `/supplier/orders` | Supplier fulfillment queue |
| `/profile` | Role-specific profile settings |

## Prototype boundaries

FabricFlow does not process payments, calculate tax or freight, provide escrow, book couriers, or claim live delivery tracking. Order statuses simulate marketplace fulfillment only. Voice controls depend on browser support, and normal search/filtering remains available when Hugging Face or voice capabilities are unavailable.
