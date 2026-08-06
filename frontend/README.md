# FabricFlow frontend

React 19 + Vite + TypeScript single-page application. The project builds to `dist/` and uses `vercel.json` for history-API rewrites.

## Environment

| Variable | Required | Default example | Description |
| --- | --- | --- | --- |
| `VITE_API_URL` | Yes | `http://localhost:4000/api` | Absolute API base including `/api`; use the Render HTTPS URL in Vercel |
| `VITE_MAINTENANCE_MODE` | No | `false` | Build-time maintenance screen switch |

Vite embeds `VITE_*` values in browser assets. Never put secrets in frontend environment variables. Configure the variables for Production and Preview in Vercel, then redeploy when they change.

## Vercel contract

Create a Vercel project with **Root Directory** `frontend`. The checked-in configuration uses `npm run build`, framework `vite`, output `dist`, and rewrites every application route to `index.html`. After adding a custom domain, add its exact HTTPS origin to the backend CORS allowlist before directing traffic.
