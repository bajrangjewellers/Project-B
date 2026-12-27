import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { isLoopbackHostname, parseValidatedHost, verifySameOrigin } from './auth.js';
import { config } from './config.js';
import { closeDatabase, initDatabase } from './db.js';
import { publicRouter } from './routes/public.js';
import { adminRouter } from './routes/admin.js';
import { cronRouter } from './routes/cron.js';
import { refreshLiveSpotRates } from './services/rates.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, '../dist');

const CSP_HEADER = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https:",
  "connect-src 'self'",
  'frame-src https://maps.google.com https://www.google.com',
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "form-action 'self' https://wa.me",
  "object-src 'none'",
].join('; ');

function resolvePublicOrigin(req: express.Request): string {
  if (config.siteUrl) return config.siteUrl;
  const proto = req.protocol === 'http' ? 'http' : 'https';
  const hostInfo = parseValidatedHost(req.get('host'));
  const safeHost = hostInfo ? hostInfo.host : `localhost:${config.port}`;
  return `${proto}://${safeHost}`;
}

function escapeXml(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', config.trustProxy);

// Enforce HTTPS behind proxy in production (skip local loopback and health checks)
app.use((req, res, next) => {
  if (config.isProduction && req.path !== '/api/health' && req.protocol === 'http') {
    const hostInfo = parseValidatedHost(req.get('host'));
    const isLocal = hostInfo ? isLoopbackHostname(hostInfo.hostname) : false;
    if (!isLocal) {
      const safePath = req.originalUrl.startsWith('/') ? req.originalUrl : `/${req.originalUrl}`;
      if (config.siteUrl) {
        res.redirect(301, `${config.siteUrl}${safePath}`);
        return;
      }
      if (hostInfo) {
        res.redirect(301, `https://${hostInfo.host}${safePath}`);
        return;
      }
    }
  }
  next();
});

// Security headers
app.use((req, res, next) => {
  res.setHeader('Content-Security-Policy', CSP_HEADER);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  const isHttps = req.secure || req.protocol === 'https';
  if (config.isProduction && isHttps) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

// Dynamic robots.txt and sitemap.xml (uses SITE_URL when configured, otherwise request origin)
app.get('/robots.txt', (req, res) => {
  const origin = resolvePublicOrigin(req);
  const lines = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /api/',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ];
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader(
    'Cache-Control',
    config.isProduction && !config.siteUrl ? 'private, no-cache' : 'public, max-age=3600',
  );
  res.send(lines.join('\n'));
});

app.get('/sitemap.xml', (req, res) => {
  const origin = resolvePublicOrigin(req);
  const today = new Date().toISOString().slice(0, 10);
  const routes = [
    { path: '/', priority: '1.0', changefreq: 'daily' },
    { path: '/collection', priority: '0.9', changefreq: 'weekly' },
    { path: '/calculator', priority: '0.8', changefreq: 'daily' },
    { path: '/contact', priority: '0.8', changefreq: 'monthly' },
    { path: '/privacy', priority: '0.3', changefreq: 'yearly' },
  ];
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...routes.map(
      (r) =>
        `  <url>\n    <loc>${escapeXml(`${origin}${r.path}`)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${r.changefreq}</changefreq>\n    <priority>${r.priority}</priority>\n  </url>`,
    ),
    '</urlset>',
    '',
  ].join('\n');
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader(
    'Cache-Control',
    config.isProduction && !config.siteUrl ? 'private, no-cache' : 'public, max-age=3600',
  );
  res.send(xml);
});

// CSRF same-origin guard for state-changing API routes
app.use('/api/admin', verifySameOrigin);
app.use('/api/enquiries', verifySameOrigin);
app.use('/api/calculate', verifySameOrigin);

// Skip global 64kb JSON parser on /api/admin/products so adminRouter enforces requireAdmin before 4mb parsing
const smallJsonParser = express.json({ limit: '64kb' });
app.use((req, res, next) => {
  if (req.path === '/api/admin/products' || req.path.startsWith('/api/admin/products/')) {
    next();
    return;
  }
  smallJsonParser(req, res, next);
});

// API routes
app.use('/api', publicRouter);
app.use('/api/admin', adminRouter);
app.use('/api/cron', cronRouter);

// Serve built React static files when dist/ exists
if (fs.existsSync(distDir)) {
  app.get('/index.html', (_req, res) => {
    res.redirect(302, '/');
  });

  app.use(
    express.static(distDir, {
      maxAge: '30d',
      index: false,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-store, must-revalidate');
        } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    }),
  );

  // SPA fallback: ensures opening, refreshing, or HEAD-checking routes never 404s
  app.use((req, res, next) => {
    if (
      (req.method !== 'GET' && req.method !== 'HEAD') ||
      req.path === '/api' ||
      req.path.startsWith('/api/')
    ) {
      next();
      return;
    }
    res.setHeader('Cache-Control', 'no-store, must-revalidate');
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

// Final 404 handler for unknown /api routes
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'not_found' });
});

// Final error middleware (JSON body errors + generic 500 fallback without stack traces)
app.use(
  (
    err: { type?: string; status?: number },
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    if (err?.type === 'entity.too.large') {
      res.status(413).json({ error: 'payload_too_large', message: 'Request payload is too large.' });
      return;
    }
    if (err instanceof SyntaxError && err.status === 400) {
      res.status(400).json({ error: 'invalid_json', message: 'Malformed JSON body.' });
      return;
    }
    console.error('[SERVER] Unhandled route error:', err instanceof Error ? err.message : err);
    if (res.headersSent) return;
    res.status(500).json({ error: 'internal_error' });
  },
);

async function start(): Promise<void> {
  await initDatabase();

  // When official IBJA_API_KEY is unset, keep live gold/silver spot rates warm in background
  if (!config.ibja.configured && config.spot.enabled) {
    void refreshLiveSpotRates('startup')
      .then((res) => {
        console.log(`[SPOT] startup status=${res.status} — ${res.message}`);
      })
      .catch((err) => {
        console.error('[SPOT] startup refresh failed:', err instanceof Error ? err.message : err);
      });
    const timer = setInterval(() => {
      void refreshLiveSpotRates('auto-refresh').catch((err) => {
        console.error('[SPOT] auto-refresh failed:', err instanceof Error ? err.message : err);
      });
    }, config.spot.cacheTtlMs);
    timer.unref();
  }

  const server = app.listen(config.port, () => {
    console.log(`[SERVER] Bajrang Jewellers running on http://localhost:${config.port} (${config.nodeEnv})`);
  });

  const shutdown = (signal: string) => {
    console.log(`[SERVER] Received ${signal}, shutting down cleanly...`);
    server.close(() => {
      void closeDatabase().finally(() => process.exit(0));
    });
    setTimeout(() => process.exit(0), 5000).unref();
  };

  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));
}

start().catch((err) => {
  console.error('[SERVER] Failed to start:', err);
  process.exit(1);
});
