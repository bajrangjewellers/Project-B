import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { closeDatabase, initDatabase } from './db.js';
import { publicRouter } from './routes/public.js';
import { adminRouter } from './routes/admin.js';
import { cronRouter } from './routes/cron.js';
import { refreshLiveSpotRates } from './services/rates.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, '../dist');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

// Basic security headers without external dependencies
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Allow larger JSON solely for admin product photo uploads (validated to <= 2MB decoded)
app.use('/api/admin/products', express.json({ limit: '4mb' }));
app.use(express.json({ limit: '64kb' }));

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
      maxAge: '7d',
      index: false,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-store, must-revalidate');
        }
      },
    }),
  );

  // SPA fallback: ensures opening, refreshing, or HEAD-checking routes never 404s
  app.use((req, res, next) => {
    if ((req.method !== 'GET' && req.method !== 'HEAD') || req.path.startsWith('/api/')) {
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

async function start(): Promise<void> {
  await initDatabase();

  // When official IBJA_API_KEY is unset, keep live gold/silver spot rates warm in background
  if (!config.ibja.configured && config.spot.enabled) {
    void refreshLiveSpotRates('startup').then((res) => {
      console.log(`[SPOT] startup status=${res.status} — ${res.message}`);
    });
    const timer = setInterval(() => {
      void refreshLiveSpotRates('auto-refresh');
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
