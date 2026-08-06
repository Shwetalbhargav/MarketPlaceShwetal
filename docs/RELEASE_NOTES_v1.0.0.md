# FabricFlow v1.0.0 release notes

## Highlights

- Buyer and Supplier registration, verification, role onboarding and dashboards
- searchable, paginated fabric marketplace with Cloudinary-ready imagery
- Supplier catalog, image, inventory and fulfillment management
- Buyer cart, idempotent checkout, order history and status tracking
- optional grounded Hugging Face assistant with resilient fallback
- responsive, accessible system/loading/empty/offline/error states
- deterministic full-stack Playwright coverage and production security controls

## Deployment readiness

Render and Vercel configuration, environment contracts, Atlas/service setup, validation, smoke checks, and rollback instructions are documented. This release preparation does not deploy either service.

## Known limitations and out of scope

- Checkout records marketplace orders but does not process payments or escrow.
- Shipping addresses and status are recorded; no logistics or delivery provider is integrated.
- No administrative dashboard or moderation console is included.
- Offline handling detects and recovers from connectivity loss but does not cache the catalog through a service worker.
- Email verification/recovery delivery requires a future mail provider; development/test flows expose local-only tokens.
- Hugging Face availability and model quality are external dependencies; deterministic fallback remains available.

## Upgrade and rollback

This is the first stable release and has no destructive schema migration. Preserve an Atlas backup before promotion. Use the deployment rollback procedure to restore the prior Vercel/Render revisions; never delete or recreate the database as a rollback shortcut.

## Release/tag procedure

Merge the approved release PR into `main` only after all clean-clone gates and production-mode smoke checks pass. Tag that final mainline release commit as annotated `v1.0.0`; keep `develop` available for subsequent work.
