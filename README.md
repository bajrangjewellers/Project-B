# Bajrang Jewellers

Full-stack web application for Bajrang Jewellers featuring a bilingual (English / Hindi) storefront, live bullion rates (`24K`, `22K`, `20K`, `18K`, and `Silver`), a server-side gold value calculator, WhatsApp enquiry flow, and a password-protected admin panel for rate settings and collection management.

## Stack

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, React Router v7, Motion
- **Backend:** Express on Node.js 22/24 (serves `/api/*` and the built `dist/` SPA)
- **Database:** MySQL (`mysql2`) with automatic table setup and in-memory fallback for local preview

## Pages

- `/` — Editorial hero, featured collection strip, categories, atelier details, and showroom map link
- `/collection` — Category filters (`All`, `Rings`, `Necklaces`, `Earrings`, `Bangles`), quick view, and WhatsApp enquiry links
- `/calculator` — Server-side gold estimator (`24K`, `22K`, `20K`, `18K`) with decimal gram validation
- `/contact` — Live open/closed shop status, quick replies, WhatsApp message preview, and enquiry form
- `/privacy` — Privacy policy covering enquiry data, local storage, and external services
- `/admin` — Session-authenticated panel for premiums, manual overrides, rate refreshes, enquiries, and product CRUD with image uploads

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
database/schema.sql   MySQL schema (rates, settings, logs, enquiries, products)
public/brand/         Logo, favicon, and touch icon assets
public/images/        Product and showroom photography
scripts/              Logo background-removal utility (Python + Pillow)
server/               Express API, auth, MySQL layer, IBJA & spot rate services
src/                  React app, pages, components, and EN/HI translations
tests/                Unit tests for calculator math, validation, and rate helpers
```

## Deployment

See [DEPLOYMENT.md](./DEPLOYMENT.md) for Hostinger Node.js Web App, MySQL, SSL, environment variables, and cron setup.
