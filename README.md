# Bajrang Jewellers

Full-stack web application for Bajrang Jewellers featuring a bilingual (English / Hindi) storefront, live bullion rates (`24K`, `22K`, `20K`, `18K`, and `Silver`), a server-side gold & silver value calculator, WhatsApp enquiry flow, and a headless **Sanity CMS** integration solely for managing the jewellery collection.

## Stack

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, React Router v7, Motion
- **Backend:** Express on Node.js 22/24 (serves `/api/*` and the built `dist/` SPA)
- **Database:** MySQL (`mysql2`) for bullion rate history, fetch logs, optional read-only `rate_settings`, and contact enquiries (with in-memory fallback for local preview)
- **Collection CMS:** Sanity CMS (read-only GROQ HTTP API in `server/services/sanity.ts`; standalone Studio in separate repo `kaushik-shivam17/studio-collection`)

## Pages

- `/` — Scrollable storefront: Hero, Collection strip, Categories, Our Showroom (`/#our-showroom`), Gold Calculator (`/#calculator`), Contact (`/#contact`), store promises, and map
- `/collection` — Category filters (`All`, `Rings`, `Necklaces`, `Earrings`, `Bangles`), quick view, and WhatsApp enquiry links (loaded from Sanity CMS with static catalog fallback)
- `/about`, `/calculator`, `/contact` — Redirect smoothly to `/#our-showroom`, `/#calculator`, and `/#contact` so visitors can scroll across all sections
- `/privacy` — Privacy policy covering enquiry data, local storage, and external services

## Live Bullion Rates

- **IBJA API (when `IBJA_API_KEY` is configured):** fetched via scheduled cron (`npm run cron:rates` or `POST /api/cron/refresh-rates`).
- **Live Spot Fallback (when `IBJA_API_KEY` is unset):** fetches real-time INR quotes every minute (`SPOT_CACHE_MINUTES=1`) from documented public JSON endpoints (`api.gold-api.com/price/XAU/INR` & `/XAG/INR`, falling back to `api.gold-api.com` USD + `api.frankfurter.dev` USD/INR) adjusted by `SPOT_IMPORT_DUTY_FACTOR` (default `1.15` for India's 15% customs duty).
- **No fake rates:** if no live or saved rate is reachable, `/api/rates` returns `source: "UNAVAILABLE"` with `null` prices instead of hardcoded sample numbers.

## Local Development

```bash
cp .env.example .env
npm install
npm run dev
```

Run checks and production build:

```bash
npm run typecheck
npm test
npm run build
npm start
```

## Project Structure

```text
database/schema.sql   MySQL schema (rates, read-only rate_settings, logs, enquiries)
public/brand/         Logo, favicon, and touch icon assets
public/images/        Product and showroom photography
sanity/               Connection notes pointing to standalone studio-collection repo
scripts/              Logo background-removal utility (Python + Pillow)
server/               Express API, MySQL layer, Sanity client, IBJA & spot rate services
src/                  React app, pages, components, and EN/HI translations
tests/                Unit tests for calculator, Sanity validation, shop status, and rate helpers
```

## Deployment

See [DEPLOYMENT.md](./DEPLOYMENT.md) for Hostinger Node.js Web App, MySQL, Sanity CMS, SSL, environment variables, and cron setup.
