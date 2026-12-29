# Sanity Studio Starter — Collection Only

This folder defines the minimal **Sanity CMS** schema used exclusively for the **Bajrang Jewellers Collection** (`/collection` and the featured strip on `/`).

Home page copy, live bullion rates, the calculator, contact details, and privacy policy remain managed directly inside the main application.

## Quick Setup

1. Create a free Sanity project at [sanity.io](https://www.sanity.io/) (choose dataset `production`).
2. Note your **Project ID** (letters, digits, hyphens) and **Dataset** (`production`).
3. To run Sanity Studio separately (without adding Studio packages to the main website's `package.json`):
   ```bash
   npx sanity@latest init --env
   ```
   Or copy `sanity.config.ts` and `schemaTypes/` into a dedicated Sanity Studio project created with `npm create sanity@latest`.
4. Add environment variables for Sanity Studio:
   - `SANITY_STUDIO_PROJECT_ID=<your-project-id>`
   - `SANITY_STUDIO_DATASET=production`
5. Configure the main website (`.env` locally or **Hostinger hPanel → Environment Variables**):
   ```env
   SANITY_PROJECT_ID=<your-project-id>
   SANITY_DATASET=production
   SANITY_API_VERSION=2025-01-01
   # Optional: only required if your dataset is private (server-side only, never exposed to browser)
   SANITY_READ_TOKEN=
   ```
6. Publish `Jewellery Piece` documents in Sanity Studio. The Express API fetches published items from Sanity's GROQ HTTP Query API (`https://<projectId>.apicdn.sanity.io/...`), caches them for 60 seconds, and serves only `https://cdn.sanity.io/images/...` or safe local `/images/...` paths.

If `SANITY_PROJECT_ID` is unset or Sanity is temporarily unreachable, `/api/products` falls back cleanly to the static catalog in `server/data/catalog.ts`.
