# Deployment Guide

Deploy **Bajrang Jewellers** as a single **Hostinger Node.js Web App** with **Hostinger MySQL**, **Sanity CMS** (Collection only), **GitHub**, **SSL**, and scheduled **IBJA** rate refreshes.

---

## Step 1: Brand Logo Assets

Transparent logo and icon assets are stored in `public/brand/` (`logo.png`, `favicon.png`, and `apple-touch-icon.png`). If you replace the source logo later, regenerate them with Python Pillow:

```bash
pip install pillow
python3 scripts/remove-logo-bg.py path/to/logo.jpg public/brand/logo.png
```

This outputs:
- `public/brand/logo.png` (Navbar and Footer)
- `public/brand/favicon.png` (64x64 browser tab icon)
- `public/brand/apple-touch-icon.png` (180x180 touch icon)

---

## Step 2: Push Your Project to GitHub

1. Create a free account at [github.com](https://github.com) if you don’t already have one.
2. Click **New repository**, name it `bajrang-jewellers` (**Private** recommended), and click **Create repository**. (Do **not** initialize with a README.)
3. Open a terminal inside the `bajrang-jewellers` folder and run:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: Bajrang Jewellers website"
   git branch -M main
   git remote add origin https://github.com/<YOUR-USERNAME>/bajrang-jewellers.git
   git push -u origin main
   ```
   > **Security check:** `.gitignore` already excludes `.env` and `node_modules/`. Always keep your repository free of `.env` files, API keys, and real tokens (especially if public).

---

## Step 3: Create Hostinger MySQL Database

1. Log in to **Hostinger hPanel** → open your hosting plan → **Databases** → **Management**.
2. Create a new MySQL database:
   - **Database name:** e.g. `u123456789_bajrang`
   - **Username:** e.g. `u123456789_admin`
   - **Password:** generate a strong password and save it safely.
3. Click **Enter phpMyAdmin** next to your new database.
4. Open the **Import** tab → choose `database/schema.sql` from this project → click **Import**.
   *(This creates `bullion_rates`, read-only `rate_settings`, `rate_fetch_logs`, and `enquiries`. Collection items live in Sanity CMS instead of MySQL. The Node.js server also runs `CREATE TABLE IF NOT EXISTS` on startup as a safety net.)*

---

## Step 4: Set Up Sanity CMS (Collection Only)

The jewellery catalog on `/collection`, featured strip on `/`, and **About / Our Showroom** (`#our-showroom`, reached via `/about`) are powered by **Sanity CMS**. Follow [sanity/README.md](./sanity/README.md) and the standalone Studio repo `https://github.com/kaushik-shivam17/studio-collection`:

1. Clone and run `studio-collection` on your computer (`npx sanity login`, `npm run schemas:deploy`, optional `npx sanity documents create seed.json` and `npx sanity documents create seed-about.json --missing`, `npm run deploy`).
2. Publish your **About / Our Showroom** document and real counter inventory (`Jewellery Piece` documents with photos) in Studio.
3. Only **after** publishing items in Studio, add `SANITY_PROJECT_ID=t9i5t02s`, `SANITY_DATASET=production`, and `SANITY_API_VERSION=2025-01-01` in Hostinger hPanel → Environment Variables.

*(Leave `SANITY_PROJECT_ID` blank until your Sanity dataset has published content — while blank or unreachable, `/api/products` serves the built-in static catalog in `server/data/catalog.ts` and `/api/about` falls back cleanly to the built-in English/Hindi showroom section.)*

---

## Step 5: Deploy as One Hostinger Node.js Web App

1. In **Hostinger hPanel**, go to **Websites** → **Add Website** (or open your Node.js app section) and select **Node.js Web App**.
2. Choose **Import from GitHub**, connect your GitHub account, and select `kaushik-shivam17/Project-B` (`main` branch).
3. Configure the build & runtime settings:
   - **Node.js version:** `22` (or `24`)
   - **Framework preset:** Other / Express
   - **Install command:** `npm install --include=dev` *(important so Vite & TypeScript build tools install even if `NODE_ENV=production` is already set)*
   - **Build command:** `npm run build`
   - **Start command:** `npm start`
   *(Alternative without GitHub: upload the project folder as a `.zip` in Hostinger File Manager, excluding `node_modules/`, then run `npm install --include=dev && npm run build`.)*
4. Open **Environment Variables** in hPanel and add these values (copied from `.env.example`):

   | Variable | Value |
   | --- | --- |
   | `NODE_ENV` | `production` |
   | `PORT` | *(leave Hostinger default if provided, or `3000`)* |
   | `TRUST_PROXY` | `1` *(numeric hop count of reverse proxies in front of Node.js)* |
   | `SITE_URL` | Leave blank until your domain is live, then set `https://YOUR-DOMAIN.com` |
   | `SHOP_NAME` | `Bajrang Jewellers` |
   | `SHOP_WHATSAPP_NUMBER` | `919720620111` |
   | `SHOP_PHONE` | `+91 97206 20111` |
   | `SHOP_ADDRESS` | `Main Road, near State Bank, Tentigaon, Mant, Mathura, Uttar Pradesh 281202, India` |
   | `SHOP_HOURS` | `Daily: 10:00 AM – 8:00 PM` |
   | `SHOP_MAP_URL` | `https://maps.app.goo.gl/b97t55QPfgMKsGjt5` |
   | `SHOP_LAT` | `27.727904` |
   | `SHOP_LNG` | `77.7369161` |
   | `SHOP_MAP_EMBED_URL` | Optional override `<iframe src="...">` URL (keyless coordinate embed is enabled by default) |
   | `SHOP_OPEN_TIME` | `10:00` (24-hour IST format) |
   | `SHOP_CLOSE_TIME` | `20:00` (24-hour IST format) |
   | `SHOP_CLOSED_DAYS` | Leave blank for open daily (or `0` for Sunday, `2` for Tuesday) |
   | `DB_HOST` | `localhost` (or the host shown in hPanel Databases) |
   | `DB_PORT` | `3306` |
   | `DB_NAME` | Your Hostinger DB name from Step 3 |
   | `DB_USER` | Your Hostinger DB username from Step 3 |
   | `DB_PASSWORD` | Your Hostinger DB password from Step 3 |
   | `DB_SSL` | `false` (set `true` if remote MySQL requires TLS) |
   | `SANITY_PROJECT_ID` | Your Sanity Project ID from Step 4 (leave blank to use static fallback catalog) |
   | `SANITY_DATASET` | `production` |
   | `SANITY_API_VERSION` | `2025-01-01` |
   | `SANITY_READ_TOKEN` | Optional server-side viewer token (only needed if Sanity dataset is private) |
   | `SANITY_USE_CDN` | Optional override (`true` by default when no token is set) |
   | `IBJA_API_KEY` | Official IBJA API token (if blank, server auto-fetches live internet spot gold/silver rates; if unreachable, returns `UNAVAILABLE` with no fake sample rates) |
   | `IBJA_ENV` | `production` (or `uat` for testing — UAT returns rates from 4 days prior) |
   | `ENABLE_LIVE_SPOT_FALLBACK` | `true` (set `false` to disable automatic public internet spot fallback) |
   | `SPOT_IMPORT_DUTY_FACTOR` | `1.15` (adjusts global spot for India's 15% customs duty; set `1.0` for global spot) |
   | `SPOT_CACHE_MINUTES` | `1` (spot refresh interval in minutes; raise e.g. to `5` or `10` if an upstream API hits rate limits) |
   | `CRON_SECRET` | Random 24+ char string (run `openssl rand -hex 24` once) |

5. Click **Deploy**. Hostinger installs packages, builds both React (`dist/`) and Express (`dist-server/`), and launches the single Node.js server.
6. Test refreshing `/collection`, `/calculator`, `/contact`, and `/privacy` — Express serves `index.html` cleanly so none of them return a 404 (`/about`, `/calculator`, and `/contact` redirect smoothly to `/#our-showroom`, `/#calculator`, and `/#contact`).

---

## Live Rate Sources & Calculator Behavior

- **Real-time spot fallback** uses documented public JSON APIs (`api.gold-api.com/price/XAU/INR` & `/XAG/INR`, falling back to `api.gold-api.com` USD spot + `api.frankfurter.dev` USD/INR FX) multiplied by `SPOT_IMPORT_DUTY_FACTOR` (default `1.15` for India's 15% statutory customs duty).
- **No fake sample rates:** when upstream feeds cannot be reached and no saved MySQL rate exists, `/api/rates` returns `source: "UNAVAILABLE"` and the UI directs visitors to WhatsApp.
- **Gold calculator UI (`24K`, `22K`, `20K`, `18K`):** computes `Math.round(grams × ratePerGram × 1.10 × 1.03)` server-side on Node.js (includes making charges & GST; no breakup exposed). The backend API also retains pure `silver` support for compatibility.

---

## Step 6: Connect Your Domain & Enable Free SSL (HTTPS)

1. In **hPanel** → **Domains**, attach your domain (e.g. `bajrangjewellers.in`).
2. If you bought the domain at Hostinger, DNS connects automatically. If bought elsewhere (GoDaddy, Namecheap, etc.), point your domain’s **A record** (or nameservers) to the values shown in Hostinger’s DNS panel.
3. Wait 15–60 minutes for DNS propagation.
4. Go to **hPanel** → **Security** → **SSL** → install the free **Let’s Encrypt SSL certificate** and turn on **Force HTTPS**.

---

## Step 7: Set Up the Hostinger Cron Job (IBJA AM & PM Rates)

Official IBJA rates are published **twice daily** on trading days (Mon–Fri, excluding public/bank holidays) around **12:30 hrs IST** (opening / AM) and **18:30 hrs IST** (closing / PM). Production hit limit is **40 requests/day**.

Hostinger cron runs in **UTC** (check your hPanel timezone). Convert IST → UTC by subtracting 5 hours 30 minutes:
- **12:40 IST** = `07:10 UTC` → `10 7 * * 1-5`
- **18:40 IST** = `13:10 UTC` → `10 13 * * 1-5`

In **hPanel** → **Advanced** → **Cron Jobs**, create **two** cron jobs (choose **Custom**):

1. **AM Refresh (Mon–Fri at 12:40 IST / 07:10 UTC):**
   ```bash
   curl -fsS -X POST "https://YOUR-DOMAIN.com/api/cron/refresh-rates" -H "Authorization: Bearer YOUR_CRON_SECRET" > /dev/null
   ```
   Schedule: Minute `10`, Hour `7`, Day `*`, Month `*`, Weekday `1-5`

2. **PM Refresh (Mon–Fri at 18:40 IST / 13:10 UTC):**
   ```bash
   curl -fsS -X POST "https://YOUR-DOMAIN.com/api/cron/refresh-rates" -H "Authorization: Bearer YOUR_CRON_SECRET" > /dev/null
   ```
   Schedule: Minute `10`, Hour `13`, Day `*`, Month `*`, Weekday `1-5`

*(Alternative CLI option if running in the app directory on Hostinger SSH: `cd /home/u123456789/domains/YOUR-DOMAIN.com/public_html && npm run cron:rates`.)*

> **Important IBJA API notice:** Per IBJA’s official FAQs (`indiagoldratesapi.com/Faqs.aspx`), subscribers may store daily rates in their database for internal use, and should confirm written permission from IBJA before publicly displaying benchmark rates on a website.

---

## Step 8: Final Verification Checklist

- [ ] Open `https://YOUR-DOMAIN.com/api/health` → confirm `ok: true`
- [ ] Open `https://YOUR-DOMAIN.com/api/products` → confirm `source: "sanity"` once `SANITY_PROJECT_ID` is configured (or `"static"` prior)
- [ ] Verify live rate strip shows `24K`, `22K`, `20K` (`833`), `18K`, and `Silver`
- [ ] Test Gold Calculator (`10` g `22K` at ₹11,600/g = **₹1,31,428**) and Silver Calculator (pure metal value)
- [ ] Test Contact form submission → confirms enquiry saved in MySQL and opens WhatsApp pre-filled
- [ ] Test refreshing `/collection`, `/calculator`, `/contact`, and `/privacy` directly (no 404)
- [ ] Test English (`EN`) and Hindi (`हिं`) switching and WhatsApp pre-filled messages
- [ ] Open `https://YOUR-DOMAIN.com/robots.txt` and `/sitemap.xml` → verify live domain URLs and `/api/` disallowed
- [ ] Verify `/privacy`, Call (`tel:+919720620111`), Directions, and floating WhatsApp button on every page
- [ ] Confirm `SITE_URL` is set in Hostinger env vars once your domain is connected, and replace sample catalog photos/weights with real counter inventory in Sanity Studio
