# FabricFlow backend

Express 5 + TypeScript REST API persisted with MongoDB/Mongoose. Production output is `dist/`; `npm run build` compiles it and `npm start` runs `node dist/server.js`.

## Environment

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `PORT` | Render supplies it | `4000` | HTTP port |
| `NODE_ENV` | Yes in production | `development` | `development`, `test`, or `production` |
| `CLIENT_URL` | Yes | localhost frontend | Primary exact CORS origin |
| `CLIENT_URLS` | No | empty | Comma-separated additional exact origins, such as custom domains |
| `TRUST_PROXY` | Yes on Render | `0` | Use `1` behind Render so secure cookies/rate limiting see the client correctly |
| `API_RATE_LIMIT` | No | `300` | Requests per IP per 15 minutes |
| `AUTH_RATE_LIMIT` | No | `20` | Authentication requests per IP per 15 minutes |
| `MONGODB_URI` | Yes outside tests | none | MongoDB/Atlas URI; percent-encode special password characters |
| `JWT_ACCESS_SECRET` | Yes | none | Unique random secret, minimum 32 characters |
| `JWT_REFRESH_SECRET` | Yes | none | Different unique random secret, minimum 32 characters |
| `JWT_ACCESS_TTL` | No | `15m` | Access-token lifetime |
| `JWT_REFRESH_TTL_DAYS` | No | `7` | Refresh-session lifetime, maximum 30 |
| `COOKIE_NAME` | No | `fabricflow_refresh` | Refresh-cookie name |
| `CLOUDINARY_CLOUD_NAME` | For live uploads | none | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | For live uploads | none | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | For live uploads | none | Cloudinary secret |
| `HF_TOKEN` | No | none | Hugging Face token; omission enables fallback behavior |
| `HF_MODEL` | No | Zephyr model | Inference model identifier |
| `HF_TIMEOUT_MS` | No | `8000` | Provider timeout |
| `HF_MAX_RETRIES` | No | `1` | Provider retries, maximum 2 |
| `SEED_SUPPLIER_EMAIL` | Seed only | none | Existing onboarded Supplier used by `seed:fabrics` |

Copy `.env.example` to `.env`, populate private values, then run `npm ci`, `npm run dev`, or the validation commands from the root README. Never use seed credentials as production users.

## Render contract

The root `render.yaml` sets `rootDir: backend`, `npm ci && npm run build`, `npm start`, `/api/health`, Node 22.14.0, production mode, and one trusted proxy hop. Add remaining secrets in Render’s encrypted environment UI. The health endpoint returns 503 until MongoDB is connected, preventing premature healthy status.
