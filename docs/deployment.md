# Render and Vercel deployment runbook

This is a preparation runbook. No deployment is implied by the checked-in configuration.

## 1. Provision dependencies

1. Create a MongoDB Atlas database user with read/write access only to the FabricFlow database.
2. Add Render’s outbound access according to the team network policy; avoid permanent broad access where fixed egress is available.
3. Copy the Atlas driver URI, percent-encode credentials, and keep it only in Render’s secret store.
4. Create a restricted Cloudinary key for the application environment if real uploads are required.
5. Create a least-privilege Hugging Face token only if live AI inference is desired; fallback mode works without it.

## 2. Render backend

Use the repository Blueprint (`render.yaml`) or configure equivalent values:

- Root directory: `backend`
- Runtime/Node: `22.14.0`
- Build: `npm ci && npm run build`
- Start: `npm start`
- Health: `/api/health`

Set `MONGODB_URI`, the two distinct JWT secrets, primary Vercel origin in `CLIENT_URL`, optional custom/preview origins in `CLIENT_URLS`, and service credentials from `backend/.env.example`. Keep `TRUST_PROXY=1` and `NODE_ENV=production`. Do not run demo seed scripts against production.

## 3. Vercel frontend

Import the same repository with Root Directory `frontend`. The committed `vercel.json` supplies the Vite build/output and SPA rewrite. Set `VITE_API_URL=https://<render-service>/api` and `VITE_MAINTENANCE_MODE=false`. Deploy only after Render health returns 200.

For a custom domain, add the domain in Vercel, add its exact HTTPS origin to `CLIENT_URLS` in Render, redeploy/restart the backend configuration, verify CORS, and then switch DNS. Remove obsolete preview origins after promotion.

## 4. Post-deploy smoke checklist

- [ ] `/api/health` is 200 and reports database `connected`
- [ ] frontend deep links and refreshes resolve through the SPA rewrite
- [ ] Buyer registration, verification, login and logout work with secure cookies
- [ ] Buyer onboarding, marketplace browse, cart, checkout and order detail work
- [ ] Supplier onboarding, image upload, product/inventory and fulfillment work
- [ ] role access is denied across Buyer/Supplier boundaries
- [ ] AI returns grounded results or the intentional fallback
- [ ] 404, maintenance, offline and unexpected-error recovery routes render
- [ ] logs contain no credentials, tokens or full sensitive request bodies

## Rollback

1. Enable frontend maintenance mode if active traffic must be paused.
2. Roll Vercel back to the previous successful deployment.
3. Roll Render back to the previous successful deploy or commit.
4. Revert database changes only through an explicitly reviewed migration/backup restore; v1.0.0 has no automatic destructive migration.
5. Restore the previous CORS origins/environment values if a domain change caused the incident.
6. Re-run health/auth/order smoke checks before disabling maintenance mode.

## Tag plan

After the release PR is approved and merged into `main`, validate the exact merge commit, then create an annotated tag with `git tag -a v1.0.0 -m "FabricFlow v1.0.0" <release-commit>` and push that tag. Do not tag this preparation branch.
