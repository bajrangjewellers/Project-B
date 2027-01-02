# Sanity CMS — Collection & About (`collection` / `t9i5t02s`)

The standalone Sanity Studio lives in the **sibling folder** `../studio-collection/` (not embedded inside this app's `package.json`).

Sanity manages only two sections:
1. **Collection** (`/collection` and the featured strip on `/`) — `product` ("Jewellery Piece") documents
2. **About / Our Showroom** (`#our-showroom` on `/`, also reached via `/about`) — `aboutPage` singleton document

Home hero, live bullion rates, the calculator, shop hours, contact details, and privacy policy remain managed directly inside this application.

## Quick Connection

1. Open `../studio-collection/` on your machine and follow its `README.md` (`npx sanity login`, `npm run schemas:deploy`, `npx sanity documents create seed.json`, `npx sanity documents create seed-about.json --missing`, `npm run dev`, `npm run deploy`).
2. Publish your **About / Our Showroom** document and your **Jewellery Piece** documents in Studio.
3. On Hostinger Node.js Web App (**hPanel → Environment Variables**):
   ```env
   SANITY_PROJECT_ID=t9i5t02s
   SANITY_DATASET=production
   SANITY_API_VERSION=2025-01-01
   ```
   Leave `SANITY_READ_TOKEN` empty while the `production` dataset is public (never put any Sanity token in browser code or `VITE_*` / `SANITY_STUDIO_*` variables). Because Hostinger runs Express server-side (`/api/products` and `/api/about`), no CORS rule is needed for normal requests.

If `SANITY_PROJECT_ID` is unset or Sanity is temporarily unreachable, `/api/products` falls back cleanly to `server/data/catalog.ts`, and `/api/about` returns `null` so the built-in English/Hindi showroom content renders seamlessly.
