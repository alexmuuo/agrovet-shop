# Headmaster Liquors (agrovet-shop)

Online shop, cashier POS and admin back office for a Kenyan shop.

- **Frontend:** React 19 + Vite, in `src/`.
- **Backend:** Flask + SQLAlchemy, in `backend/`.
- **Database:** Postgres on Supabase.
- **Hosting:** everything is deployed from this repository to one Vercel project.
  The website is served as static files and the API runs as a Vercel function
  (`api/index.py`, which loads `backend/app.py`) on the **same domain** under `/api`.

## How deployment works

Every push to `main` deploys to production. Every other branch gets a preview
deployment with its own URL, which also serves the API.

| Piece | File |
| --- | --- |
| Routes `/api/*` to the function, bundles `backend/`, sets the region (Dublin, next to the database) and a 60 second limit | `vercel.json` |
| Function entrypoint | `api/index.py` |
| Python packages for the function | `pyproject.toml` (**not** `requirements.txt`) |
| Frontend API address (`/api`, override with `VITE_API_URL`) | `src/api/config.js` |

Keep `pyproject.toml` and `requirements.txt` in sync. CI fails if they differ.
Forgetting to list a package in `pyproject.toml` makes the API crash on its
first request.

### Environment variables (Vercel project settings)

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Supabase Postgres. Use the **pooler** connection string, not the direct one |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`, `ADMIN_TOKEN_SECRET` | Single admin account |
| `CASHIER_TOKEN_SECRET`, `CUSTOMER_TOKEN_SECRET` | Signing keys for cashier and customer sessions |
| `MAIL_SERVER`, `MAIL_PORT`, `MAIL_USE_TLS`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_DEFAULT_SENDER` | Outgoing email (password reset) |
| `MPESA_CONSUMER_KEY`, `MPESA_CONSUMER_SECRET`, `MPESA_SHORTCODE`, `MPESA_PASSKEY`, `MPESA_CALLBACK_URL` | M-Pesa. The callback URL must be `https://<your domain>/api/payments/callback` |
| `FRONTEND_URL` | Base address used in password reset links |
| `ONLINE_ORDER_BRANCH_ID` | Optional. Branch whose stock online orders use. Defaults to `2` |

## Seasonal theme

The storefront wears a Christmas theme (garland, snow, red and green accents)
from 1 December to 6 January and returns to normal by itself afterwards. The
code is in `src/theme/`. To force it on or off, set `VITE_SEASON_THEME` to `on`
or `off` in the Vercel project's environment variables and redeploy. Staff
screens only get a thin candy-cane stripe under the navbar, and there is no
snow on the admin, cashier or checkout pages.

## Known limits on Vercel

- **Product photo uploads:** the function's disk is read-only, so uploading a
  photo returns a clear "not available" message. Paste an image link instead, or
  add object storage (for example Supabase Storage) later.
- **Function time limit:** 60 seconds per request.
- **Runtime logs:** the Hobby plan keeps one hour.

## Database changes

Schema changes are plain SQL files in `backend/migrations/manual/`. Run each one
on the Supabase project before deploying code that needs it.

## Local development

```bash
npm install
npm run dev          # site on http://localhost:5173
```

`/api` requests are proxied to the live site. To use a local Flask server
instead, create `.env.local` with `VITE_DEV_API_PROXY=http://127.0.0.1:5000`,
put the backend variables in `backend/.env` and run `python backend/app.py`.

## Checks

```bash
npm run build
python -m compileall -q backend api
```
