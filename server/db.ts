import crypto from 'node:crypto';
import mysql, { type Pool, type RowDataPacket } from 'mysql2/promise';
import { config } from './config.js';
import { CATALOG, type ProductCategory, type ProductItem } from './data/catalog.js';

export interface StoredRateRow {
  rate_date: string;
  session_label: string;
  purity: string;
  gold_per_10g: number;
  gold_per_gram: number;
  silver_per_kg: number | null;
  silver_per_gram: number | null;
  source: string;
  fetched_at: string;
  raw_payload?: Record<string, unknown> | null;
}

export interface RateSettings {
  premium_24k_per_gram: number;
  premium_22k_per_gram: number;
  premium_18k_per_gram: number;
  premium_silver_per_gram: number;
  manual_override_enabled: boolean;
  manual_24k_per_gram: number | null;
  manual_22k_per_gram: number | null;
  manual_18k_per_gram: number | null;
  manual_silver_per_gram: number | null;
  manual_note: string | null;
  updated_at: string;
}

export interface FetchLogEntry {
  id: number;
  trigger_source: string;
  status: string;
  http_status: number | null;
  message: string | null;
  records_saved: number;
  created_at: string;
}

export interface EnquiryEntry {
  id: number;
  name: string;
  contact: string;
  topic: string | null;
  message: string;
  lang: string;
  created_at: string;
}

let pool: Pool | null = null;
let dbAvailable = false;

// In-memory fallback used ONLY when MySQL env vars are not configured (e.g. local preview).
const memoryRates: StoredRateRow[] = [];
const memoryLogs: FetchLogEntry[] = [];
const memoryEnquiries: EnquiryEntry[] = [];
const memoryProducts: Array<ProductItem & { sortOrder: number; updatedAt: string }> = CATALOG.map(
  (p, idx) => ({ ...p, sortOrder: idx, updatedAt: new Date().toISOString() }),
);
const memoryImages = new Map<string, ParsedImageUpload>();
let memoryLogId = 1;
let memoryEnquiryId = 1;
let memorySettings: RateSettings = {
  premium_24k_per_gram: 0,
  premium_22k_per_gram: 0,
  premium_18k_per_gram: 0,
  premium_silver_per_gram: 0,
  manual_override_enabled: false,
  manual_24k_per_gram: null,
  manual_22k_per_gram: null,
  manual_18k_per_gram: null,
  manual_silver_per_gram: null,
  manual_note: null,
  updated_at: new Date().toISOString(),
};

export function isDbConnected(): boolean {
  return dbAvailable && pool !== null;
}

export async function initDatabase(): Promise<void> {
  if (!config.db.configured) {
    console.log('[DB] MySQL env vars not set — running with in-memory store (configure DB_* for Hostinger MySQL).');
    dbAvailable = false;
    return;
  }

  try {
    pool = mysql.createPool({
      host: config.db.host,
      port: config.db.port,
      database: config.db.database,
      user: config.db.user,
      password: config.db.password,
      ssl: config.db.ssl ? { rejectUnauthorized: true } : undefined,
      waitForConnections: true,
      connectionLimit: 6,
      connectTimeout: 8000,
      queueLimit: 50,
      timezone: '+00:00',
      charset: 'utf8mb4',
    });

    await pool.query(`
      CREATE TABLE IF NOT EXISTS bullion_rates (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        rate_date DATE NOT NULL,
        session_label VARCHAR(16) NOT NULL,
        purity VARCHAR(8) NOT NULL,
        gold_per_10g DECIMAL(12,2) NOT NULL,
        gold_per_gram DECIMAL(12,2) NOT NULL,
        silver_per_kg DECIMAL(12,2) NULL,
        silver_per_gram DECIMAL(12,2) NULL,
        source VARCHAR(64) NOT NULL DEFAULT 'IBJA',
        raw_payload JSON NULL,
        fetched_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_rate_entry (rate_date, session_label, purity),
        KEY idx_rate_lookup (purity, rate_date, fetched_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS rate_settings (
        id TINYINT UNSIGNED NOT NULL,
        premium_24k_per_gram DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        premium_22k_per_gram DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        premium_18k_per_gram DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        premium_silver_per_gram DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        manual_override_enabled TINYINT(1) NOT NULL DEFAULT 0,
        manual_24k_per_gram DECIMAL(12,2) NULL,
        manual_22k_per_gram DECIMAL(12,2) NULL,
        manual_18k_per_gram DECIMAL(12,2) NULL,
        manual_silver_per_gram DECIMAL(12,2) NULL,
        manual_note VARCHAR(255) NULL,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await pool.query(`INSERT INTO rate_settings (id) VALUES (1) ON DUPLICATE KEY UPDATE id = VALUES(id);`);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS rate_fetch_logs (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        trigger_source VARCHAR(32) NOT NULL,
        status VARCHAR(16) NOT NULL,
        http_status INT NULL,
        message VARCHAR(512) NULL,
        records_saved INT NOT NULL DEFAULT 0,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_logs_created (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS enquiries (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        name VARCHAR(120) NOT NULL,
        contact VARCHAR(120) NOT NULL,
        topic VARCHAR(120) NULL,
        message VARCHAR(1000) NOT NULL,
        lang VARCHAR(8) NOT NULL DEFAULT 'en',
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_enquiries_created (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS products (
        id VARCHAR(64) NOT NULL,
        code VARCHAR(32) NOT NULL,
        category VARCHAR(24) NOT NULL,
        name_en VARCHAR(120) NOT NULL,
        name_hi VARCHAR(160) NOT NULL,
        purity VARCHAR(8) NOT NULL DEFAULT '22K',
        approx_weight_grams DECIMAL(8,2) NOT NULL,
        image_url VARCHAR(512) NOT NULL,
        image_data MEDIUMBLOB NULL,
        image_mime VARCHAR(32) NULL,
        featured TINYINT(1) NOT NULL DEFAULT 0,
        description_en VARCHAR(600) NOT NULL DEFAULT '',
        description_hi VARCHAR(800) NOT NULL DEFAULT '',
        finish_en VARCHAR(120) NOT NULL DEFAULT '',
        finish_hi VARCHAR(160) NOT NULL DEFAULT '',
        sort_order INT NOT NULL DEFAULT 0,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_products_category_order (category, sort_order)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    const [countRows] = await pool.query<RowDataPacket[]>(`SELECT COUNT(*) AS cnt FROM products`);
    const existingCount = Number(countRows[0]?.cnt ?? 0);
    if (existingCount === 0) {
      for (let i = 0; i < CATALOG.length; i += 1) {
        const p = CATALOG[i];
        await pool.query(
          `INSERT IGNORE INTO products
            (id, code, category, name_en, name_hi, purity, approx_weight_grams, image_url, featured, description_en, description_hi, finish_en, finish_hi, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            p.id,
            p.code,
            p.category,
            p.name.en,
            p.name.hi,
            p.purity,
            p.approxWeightGrams,
            p.image,
            p.featured ? 1 : 0,
            p.description.en,
            p.description.hi,
            p.finish.en,
            p.finish.hi,
            i,
          ],
        );
      }
      console.log(`[DB] Seeded ${CATALOG.length} default products into MySQL.`);
    } else {
      const defaultIds = CATALOG.map((p) => p.id);
      const placeholders = defaultIds.map(() => '?').join(', ');
      await pool.query(
        `UPDATE products
         SET image_url = REPLACE(image_url, '.jpg', '.webp')
         WHERE image_data IS NULL
           AND image_url LIKE '/images/%.jpg'
           AND id IN (${placeholders})`,
        defaultIds,
      );
    }

    dbAvailable = true;
    console.log('[DB] Connected to MySQL and verified schema.');
  } catch (err) {
    if (pool) {
      await pool.end().catch(() => {});
    }
    dbAvailable = false;
    pool = null;
    if (config.isProduction && config.db.configured) {
      console.error('[DB] MySQL connection failed in production:', (err as Error).message);
      throw err;
    }
    console.error('[DB] MySQL connection failed — falling back to in-memory store:', (err as Error).message);
  }
}

export async function closeDatabase(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
    dbAvailable = false;
  }
}

export async function upsertRateRow(
  row: Omit<StoredRateRow, 'fetched_at'> & { raw_payload?: unknown },
): Promise<void> {
  const fetchedAt = new Date().toISOString();
  if (isDbConnected() && pool) {
    await pool.query(
      `INSERT INTO bullion_rates
        (rate_date, session_label, purity, gold_per_10g, gold_per_gram, silver_per_kg, silver_per_gram, source, raw_payload, fetched_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())
       ON DUPLICATE KEY UPDATE
        gold_per_10g = VALUES(gold_per_10g),
        gold_per_gram = VALUES(gold_per_gram),
        silver_per_kg = VALUES(silver_per_kg),
        silver_per_gram = VALUES(silver_per_gram),
        source = VALUES(source),
        raw_payload = VALUES(raw_payload),
        fetched_at = UTC_TIMESTAMP()`,
      [
        row.rate_date,
        row.session_label,
        row.purity,
        row.gold_per_10g,
        row.gold_per_gram,
        row.silver_per_kg,
        row.silver_per_gram,
        row.source,
        row.raw_payload ? JSON.stringify(row.raw_payload) : null,
      ],
    );
    return;
  }

  const idx = memoryRates.findIndex(
    (r) =>
      r.rate_date === row.rate_date &&
      r.session_label === row.session_label &&
      r.purity === row.purity,
  );
  const stored: StoredRateRow = {
    rate_date: row.rate_date,
    session_label: row.session_label,
    purity: row.purity,
    gold_per_10g: row.gold_per_10g,
    gold_per_gram: row.gold_per_gram,
    silver_per_kg: row.silver_per_kg,
    silver_per_gram: row.silver_per_gram,
    source: row.source,
    fetched_at: fetchedAt,
    raw_payload:
      row.raw_payload && typeof row.raw_payload === 'object'
        ? (row.raw_payload as Record<string, unknown>)
        : null,
  };
  if (idx >= 0) memoryRates[idx] = stored;
  else memoryRates.push(stored);
}

function parseRawPayload(val: unknown): Record<string, unknown> | null {
  if (!val) return null;
  if (typeof val === 'object') return val as Record<string, unknown>;
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val) as unknown;
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  }
  return null;
}

export async function getLatestRatesByPurity(sourceFilter?: 'IBJA' | 'LIVE_SPOT'): Promise<StoredRateRow[]> {
  if (isDbConnected() && pool) {
    const whereClause = sourceFilter ? 'WHERE source = ?' : '';
    const params = sourceFilter ? [sourceFilter, sourceFilter] : [];
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT r.rate_date, r.session_label, r.purity, r.gold_per_10g, r.gold_per_gram,
              r.silver_per_kg, r.silver_per_gram, r.source, r.raw_payload, r.fetched_at
       FROM bullion_rates r
       INNER JOIN (
         SELECT purity, MAX(CONCAT(rate_date, ' ', IF(session_label = 'PM', '2', IF(session_label = 'AM', '1', '3')), ' ', fetched_at)) AS max_key
         FROM bullion_rates
         ${whereClause}
         GROUP BY purity
       ) latest
         ON r.purity = latest.purity
        AND CONCAT(r.rate_date, ' ', IF(r.session_label = 'PM', '2', IF(r.session_label = 'AM', '1', '3')), ' ', r.fetched_at) = latest.max_key
       ${sourceFilter ? 'WHERE r.source = ?' : ''}`,
      params,
    );
    return rows.map((r) => ({
      rate_date: r.rate_date instanceof Date ? r.rate_date.toISOString().slice(0, 10) : String(r.rate_date).slice(0, 10),
      session_label: String(r.session_label),
      purity: String(r.purity),
      gold_per_10g: Number(r.gold_per_10g),
      gold_per_gram: Number(r.gold_per_gram),
      silver_per_kg: r.silver_per_kg !== null ? Number(r.silver_per_kg) : null,
      silver_per_gram: r.silver_per_gram !== null ? Number(r.silver_per_gram) : null,
      source: String(r.source),
      fetched_at: r.fetched_at instanceof Date ? r.fetched_at.toISOString() : String(r.fetched_at),
      raw_payload: parseRawPayload(r.raw_payload),
    }));
  }

  const map = new Map<string, StoredRateRow>();
  const rank = (s: string) => (s === 'PM' ? 2 : s === 'AM' ? 1 : 3);
  const candidates = sourceFilter ? memoryRates.filter((r) => r.source === sourceFilter) : memoryRates;
  for (const r of candidates) {
    const existing = map.get(r.purity);
    if (!existing) {
      map.set(r.purity, r);
      continue;
    }
    const keyNew = `${r.rate_date} ${rank(r.session_label)} ${r.fetched_at}`;
    const keyOld = `${existing.rate_date} ${rank(existing.session_label)} ${existing.fetched_at}`;
    if (keyNew > keyOld) map.set(r.purity, r);
  }
  return Array.from(map.values());
}

export async function getRateSettings(): Promise<RateSettings> {
  if (isDbConnected() && pool) {
    const [rows] = await pool.query<RowDataPacket[]>(`SELECT * FROM rate_settings WHERE id = 1 LIMIT 1`);
    const row = rows[0];
    if (row) {
      return {
        premium_24k_per_gram: Number(row.premium_24k_per_gram ?? 0),
        premium_22k_per_gram: Number(row.premium_22k_per_gram ?? 0),
        premium_18k_per_gram: Number(row.premium_18k_per_gram ?? 0),
        premium_silver_per_gram: Number(row.premium_silver_per_gram ?? 0),
        manual_override_enabled: Boolean(row.manual_override_enabled),
        manual_24k_per_gram: row.manual_24k_per_gram !== null ? Number(row.manual_24k_per_gram) : null,
        manual_22k_per_gram: row.manual_22k_per_gram !== null ? Number(row.manual_22k_per_gram) : null,
        manual_18k_per_gram: row.manual_18k_per_gram !== null ? Number(row.manual_18k_per_gram) : null,
        manual_silver_per_gram: row.manual_silver_per_gram !== null ? Number(row.manual_silver_per_gram) : null,
        manual_note: row.manual_note ? String(row.manual_note) : null,
        updated_at: row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at),
      };
    }
  }
  return { ...memorySettings };
}

export async function updateRateSettings(patch: Omit<RateSettings, 'updated_at'>): Promise<RateSettings> {
  if (isDbConnected() && pool) {
    await pool.query(
      `UPDATE rate_settings
       SET premium_24k_per_gram = ?,
           premium_22k_per_gram = ?,
           premium_18k_per_gram = ?,
           premium_silver_per_gram = ?,
           manual_override_enabled = ?,
           manual_24k_per_gram = ?,
           manual_22k_per_gram = ?,
           manual_18k_per_gram = ?,
           manual_silver_per_gram = ?,
           manual_note = ?
       WHERE id = 1`,
      [
        patch.premium_24k_per_gram,
        patch.premium_22k_per_gram,
        patch.premium_18k_per_gram,
        patch.premium_silver_per_gram,
        patch.manual_override_enabled ? 1 : 0,
        patch.manual_24k_per_gram,
        patch.manual_22k_per_gram,
        patch.manual_18k_per_gram,
        patch.manual_silver_per_gram,
        patch.manual_note,
      ],
    );
    return getRateSettings();
  }

  memorySettings = {
    ...patch,
    updated_at: new Date().toISOString(),
  };
  return { ...memorySettings };
}

export async function insertFetchLog(entry: Omit<FetchLogEntry, 'id' | 'created_at'>): Promise<void> {
  if (isDbConnected() && pool) {
    await pool.query(
      `INSERT INTO rate_fetch_logs (trigger_source, status, http_status, message, records_saved)
       VALUES (?, ?, ?, ?, ?)`,
      [
        entry.trigger_source,
        entry.status,
        entry.http_status,
        entry.message ? entry.message.slice(0, 500) : null,
        entry.records_saved,
      ],
    );
    return;
  }

  memoryLogs.unshift({
    id: memoryLogId++,
    ...entry,
    created_at: new Date().toISOString(),
  });
  if (memoryLogs.length > 50) memoryLogs.length = 50;
}

export async function getRecentFetchLogs(limit = 15): Promise<FetchLogEntry[]> {
  if (isDbConnected() && pool) {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT id, trigger_source, status, http_status, message, records_saved, created_at
       FROM rate_fetch_logs
       ORDER BY created_at DESC
       LIMIT ?`,
      [limit],
    );
    return rows.map((r) => ({
      id: Number(r.id),
      trigger_source: String(r.trigger_source),
      status: String(r.status),
      http_status: r.http_status !== null ? Number(r.http_status) : null,
      message: r.message ? String(r.message) : null,
      records_saved: Number(r.records_saved),
      created_at: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
    }));
  }
  return memoryLogs.slice(0, limit);
}

export async function getLatestFetchLog(): Promise<FetchLogEntry | null> {
  const logs = await getRecentFetchLogs(1);
  return logs[0] ?? null;
}

export async function insertEnquiry(entry: Omit<EnquiryEntry, 'id' | 'created_at'>): Promise<EnquiryEntry> {
  if (isDbConnected() && pool) {
    const [result] = await pool.query(
      `INSERT INTO enquiries (name, contact, topic, message, lang)
       VALUES (?, ?, ?, ?, ?)`,
      [
        entry.name.slice(0, 120),
        entry.contact.slice(0, 120),
        entry.topic ? entry.topic.slice(0, 120) : null,
        entry.message.slice(0, 1000),
        entry.lang === 'hi' ? 'hi' : 'en',
      ],
    );
    const id = Number((result as { insertId?: number }).insertId ?? 0);
    return {
      id,
      ...entry,
      created_at: new Date().toISOString(),
    };
  }

  const saved: EnquiryEntry = {
    id: memoryEnquiryId++,
    ...entry,
    created_at: new Date().toISOString(),
  };
  memoryEnquiries.unshift(saved);
  if (memoryEnquiries.length > 100) memoryEnquiries.length = 100;
  return saved;
}

export async function getRecentEnquiries(limit = 25): Promise<EnquiryEntry[]> {
  if (isDbConnected() && pool) {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT id, name, contact, topic, message, lang, created_at
       FROM enquiries
       ORDER BY created_at DESC
       LIMIT ?`,
      [limit],
    );
    return rows.map((r) => ({
      id: Number(r.id),
      name: String(r.name),
      contact: String(r.contact),
      topic: r.topic ? String(r.topic) : null,
      message: String(r.message),
      lang: String(r.lang),
      created_at: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
    }));
  }
  return memoryEnquiries.slice(0, limit);
}

// =============================================================================
// Products CRUD + Redeploy-Proof Uploaded Media (MySQL MEDIUMBLOB / memory)
// =============================================================================

export interface ParsedImageUpload {
  buffer: Buffer;
  mime: 'image/jpeg' | 'image/png' | 'image/webp';
}

export interface ProductWriteInput {
  code: string;
  category: ProductCategory;
  name: { en: string; hi: string };
  purity: '24K' | '22K' | '20K' | '18K';
  approxWeightGrams: number;
  image?: string;
  featured: boolean;
  description: { en: string; hi: string };
  finish: { en: string; hi: string };
  sortOrder?: number;
}

const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB

/**
 * Strictly validates base64 image data URLs using real magic bytes.
 * Only JPEG, PNG, and WebP are accepted (SVG/HTML/executables rejected).
 */
export function parseUploadedImageDataUrl(dataUrl: string): ParsedImageUpload | null {
  const match = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match) return null;
  const b64 = match[2].replace(/\s+/g, '');
  const buffer = Buffer.from(b64, 'base64');
  if (buffer.length < 12 || buffer.length > MAX_IMAGE_BYTES) return null;

  // Magic-byte sniffing prevents spoofed MIME types
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a;
  const isWebp =
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';

  if (isJpeg) return { buffer, mime: 'image/jpeg' };
  if (isPng) return { buffer, mime: 'image/png' };
  if (isWebp) return { buffer, mime: 'image/webp' };
  return null;
}

function rowToProductItem(r: RowDataPacket): ProductItem {
  const rawPurity = String(r.purity ?? '22K');
  const purity: ProductItem['purity'] =
    rawPurity === '24K' || rawPurity === '20K' || rawPurity === '18K' ? rawPurity : '22K';
  const rawCat = String(r.category ?? 'necklaces');
  const category: ProductCategory =
    rawCat === 'rings' || rawCat === 'necklaces' || rawCat === 'earrings' || rawCat === 'bangles'
      ? rawCat
      : 'necklaces';
  return {
    id: String(r.id),
    code: String(r.code),
    category,
    name: {
      en: String(r.name_en),
      hi: String(r.name_hi || r.name_en),
    },
    purity,
    approxWeightGrams: Number(r.approx_weight_grams),
    image: String(r.image_url),
    featured: Boolean(r.featured),
    description: {
      en: String(r.description_en ?? ''),
      hi: String(r.description_hi ?? ''),
    },
    finish: {
      en: String(r.finish_en ?? ''),
      hi: String(r.finish_hi ?? ''),
    },
  };
}

export function slugifyProductId(code: string): string {
  const clean = code
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${clean || 'bj-item'}-${suffix}`;
}

export async function getAllProducts(
  category?: ProductCategory | 'all',
  featuredOnly = false,
): Promise<ProductItem[]> {
  if (isDbConnected() && pool) {
    const clauses: string[] = [];
    const params: unknown[] = [];
    if (category && category !== 'all') {
      clauses.push('category = ?');
      params.push(category);
    }
    if (featuredOnly) {
      clauses.push('featured = 1');
    }
    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT id, code, category, name_en, name_hi, purity, approx_weight_grams,
              image_url, featured, description_en, description_hi, finish_en, finish_hi, sort_order
       FROM products
       ${where}
       ORDER BY sort_order ASC, updated_at DESC`,
      params,
    );
    return rows.map(rowToProductItem);
  }

  let items = [...memoryProducts].sort((a, b) => a.sortOrder - b.sortOrder);
  if (category && category !== 'all') {
    items = items.filter((p) => p.category === category);
  }
  if (featuredOnly) {
    items = items.filter((p) => p.featured);
  }
  return items.map(({ sortOrder: _s, updatedAt: _u, ...rest }) => rest);
}

export async function getProductImage(id: string): Promise<ParsedImageUpload | null> {
  if (isDbConnected() && pool) {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT image_data, image_mime FROM products WHERE id = ? LIMIT 1`,
      [id],
    );
    const row = rows[0];
    if (!row || !row.image_data || !row.image_mime) return null;
    const buffer = Buffer.isBuffer(row.image_data)
      ? row.image_data
      : Buffer.from(row.image_data as Uint8Array);
    const mime = String(row.image_mime);
    if (mime !== 'image/jpeg' && mime !== 'image/png' && mime !== 'image/webp') return null;
    return { buffer, mime };
  }
  return memoryImages.get(id) ?? null;
}

export async function createProduct(
  input: ProductWriteInput,
  imageUpload?: ParsedImageUpload | null,
): Promise<ProductItem> {
  const id = slugifyProductId(input.code);
  const nowIso = new Date().toISOString();
  const imageUrl = imageUpload
    ? `/api/products/${encodeURIComponent(id)}/image?v=${Date.now()}`
    : input.image || '/images/hero-necklace.webp';

  if (isDbConnected() && pool) {
    const [maxRows] = await pool.query<RowDataPacket[]>(`SELECT COALESCE(MAX(sort_order), -1) AS m FROM products`);
    const nextOrder = input.sortOrder ?? Number(maxRows[0]?.m ?? -1) + 1;
    await pool.query(
      `INSERT INTO products
        (id, code, category, name_en, name_hi, purity, approx_weight_grams, image_url, image_data, image_mime, featured, description_en, description_hi, finish_en, finish_hi, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.code,
        input.category,
        input.name.en,
        input.name.hi || input.name.en,
        input.purity,
        input.approxWeightGrams,
        imageUrl,
        imageUpload ? imageUpload.buffer : null,
        imageUpload ? imageUpload.mime : null,
        input.featured ? 1 : 0,
        input.description.en,
        input.description.hi,
        input.finish.en,
        input.finish.hi,
        nextOrder,
      ],
    );
    return {
      id,
      code: input.code,
      category: input.category,
      name: { en: input.name.en, hi: input.name.hi || input.name.en },
      purity: input.purity,
      approxWeightGrams: input.approxWeightGrams,
      image: imageUrl,
      featured: input.featured,
      description: input.description,
      finish: input.finish,
    };
  }

  const maxSort = memoryProducts.reduce((m, p) => Math.max(m, p.sortOrder), -1);
  const item: ProductItem = {
    id,
    code: input.code,
    category: input.category,
    name: { en: input.name.en, hi: input.name.hi || input.name.en },
    purity: input.purity,
    approxWeightGrams: input.approxWeightGrams,
    image: imageUrl,
    featured: input.featured,
    description: input.description,
    finish: input.finish,
  };
  if (imageUpload) memoryImages.set(id, imageUpload);
  memoryProducts.unshift({ ...item, sortOrder: input.sortOrder ?? maxSort + 1, updatedAt: nowIso });
  return item;
}

export async function updateProduct(
  id: string,
  input: ProductWriteInput,
  imageUpload?: ParsedImageUpload | null,
): Promise<ProductItem | null> {
  if (isDbConnected() && pool) {
    const [existingRows] = await pool.query<RowDataPacket[]>(
      `SELECT id, image_url FROM products WHERE id = ? LIMIT 1`,
      [id],
    );
    const existing = existingRows[0];
    if (!existing) return null;

    const existingImageUrl = String(existing.image_url);
    const ownImagePrefix = `/api/products/${encodeURIComponent(id)}/image`;
    const replacingWithDifferentUrl =
      !imageUpload &&
      Boolean(input.image) &&
      input.image !== existingImageUrl &&
      input.image !== ownImagePrefix &&
      !input.image!.startsWith(`${ownImagePrefix}?`);

    const imageUrl = imageUpload
      ? `/api/products/${encodeURIComponent(id)}/image?v=${Date.now()}`
      : input.image || existingImageUrl;

    if (imageUpload) {
      await pool.query(
        `UPDATE products
         SET code = ?, category = ?, name_en = ?, name_hi = ?, purity = ?, approx_weight_grams = ?,
             image_url = ?, image_data = ?, image_mime = ?, featured = ?,
             description_en = ?, description_hi = ?, finish_en = ?, finish_hi = ?
         WHERE id = ?`,
        [
          input.code,
          input.category,
          input.name.en,
          input.name.hi || input.name.en,
          input.purity,
          input.approxWeightGrams,
          imageUrl,
          imageUpload.buffer,
          imageUpload.mime,
          input.featured ? 1 : 0,
          input.description.en,
          input.description.hi,
          input.finish.en,
          input.finish.hi,
          id,
        ],
      );
    } else if (replacingWithDifferentUrl) {
      await pool.query(
        `UPDATE products
         SET code = ?, category = ?, name_en = ?, name_hi = ?, purity = ?, approx_weight_grams = ?,
             image_url = ?, image_data = NULL, image_mime = NULL, featured = ?,
             description_en = ?, description_hi = ?, finish_en = ?, finish_hi = ?
         WHERE id = ?`,
        [
          input.code,
          input.category,
          input.name.en,
          input.name.hi || input.name.en,
          input.purity,
          input.approxWeightGrams,
          imageUrl,
          input.featured ? 1 : 0,
          input.description.en,
          input.description.hi,
          input.finish.en,
          input.finish.hi,
          id,
        ],
      );
    } else {
      await pool.query(
        `UPDATE products
         SET code = ?, category = ?, name_en = ?, name_hi = ?, purity = ?, approx_weight_grams = ?,
             image_url = ?, featured = ?,
             description_en = ?, description_hi = ?, finish_en = ?, finish_hi = ?
         WHERE id = ?`,
        [
          input.code,
          input.category,
          input.name.en,
          input.name.hi || input.name.en,
          input.purity,
          input.approxWeightGrams,
          imageUrl,
          input.featured ? 1 : 0,
          input.description.en,
          input.description.hi,
          input.finish.en,
          input.finish.hi,
          id,
        ],
      );
    }

    return {
      id,
      code: input.code,
      category: input.category,
      name: { en: input.name.en, hi: input.name.hi || input.name.en },
      purity: input.purity,
      approxWeightGrams: input.approxWeightGrams,
      image: imageUrl,
      featured: input.featured,
      description: input.description,
      finish: input.finish,
    };
  }

  const idx = memoryProducts.findIndex((p) => p.id === id);
  if (idx === -1) return null;
  const existing = memoryProducts[idx];
  const ownImagePrefix = `/api/products/${encodeURIComponent(id)}/image`;
  const replacingWithDifferentUrl =
    !imageUpload &&
    Boolean(input.image) &&
    input.image !== existing.image &&
    input.image !== ownImagePrefix &&
    !input.image!.startsWith(`${ownImagePrefix}?`);
  const imageUrl = imageUpload
    ? `/api/products/${encodeURIComponent(id)}/image?v=${Date.now()}`
    : input.image || existing.image;
  if (imageUpload) {
    memoryImages.set(id, imageUpload);
  } else if (replacingWithDifferentUrl) {
    memoryImages.delete(id);
  }
  const updated: ProductItem = {
    id,
    code: input.code,
    category: input.category,
    name: { en: input.name.en, hi: input.name.hi || input.name.en },
    purity: input.purity,
    approxWeightGrams: input.approxWeightGrams,
    image: imageUrl,
    featured: input.featured,
    description: input.description,
    finish: input.finish,
  };
  memoryProducts[idx] = { ...updated, sortOrder: existing.sortOrder, updatedAt: new Date().toISOString() };
  return updated;
}

export async function deleteProduct(id: string): Promise<boolean> {
  if (isDbConnected() && pool) {
    const [result] = await pool.query(`DELETE FROM products WHERE id = ?`, [id]);
    return Number((result as { affectedRows?: number }).affectedRows ?? 0) > 0;
  }
  const idx = memoryProducts.findIndex((p) => p.id === id);
  if (idx === -1) return false;
  memoryProducts.splice(idx, 1);
  memoryImages.delete(id);
  return true;
}
