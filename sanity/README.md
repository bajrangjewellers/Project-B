# Sanity CMS — Collection Only (`collection` / `t9i5t02s`)

The standalone Sanity Studio lives in the **sibling folder** `../studio-collection/` (not embedded inside this app's `package.json`).

This folder (`sanity/`) holds a lightweight reference copy of the minimal `product` ("Jewellery Piece") schema used exclusively for the **Bajrang Jewellers Collection** (`/collection` and the featured strip on `/`).

Home page copy, live bullion rates, the calculator, shop hours, contact details, and privacy policy remain managed directly inside this application.

## Quick Connection

1. Open `../studio-collection/` on your machine and follow its `README.md` (`npx sanity login`, `npm run schemas:deploy`, optional `npx sanity documents create seed.json`, `npm run dev`, `npm run deploy`).
2. Add your website origin to **Sanity Manage → API → CORS origins** (without credentials) if deploying statically, or use Hostinger Node.js where `/api/products` queries Sanity server-side.
3. On Hostinger Node.js Web App (**hPanel → Environment Variables** or `.env`):
   ```env
   SANITY_PROJECT_ID=t9i5t02s
   SANITY_DATASET=production
   SANITY_API_VERSION=2025-01-01
   ```
   Leave `SANITY_READ_TOKEN` empty while the `production` dataset is public (never put any Sanity token in browser code or `VITE_*` / `SANITY_STUDIO_*` variables).

If `SANITY_PROJECT_ID` is unset or Sanity is temporarily unreachable, `/api/products` falls back cleanly to the static catalog in `server/data/catalog.ts`.
