import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRateLimiter, safeCompareSecrets } from '../server/auth.js';
import { ibjaDateToIso } from '../server/services/ibja.js';
import { evaluateStaleness } from '../server/services/rates.js';
import {
  buildSanityQueryUrl,
  normalizeAboutPage,
  normalizeSanityResponse,
  sanitizeSanityImageUrl,
} from '../server/services/sanity.js';
import { getShopStatus } from '../server/services/shopStatus.js';
import { computeShopStatus } from '../src/lib/format.js';

test('ibjaDateToIso rejects impossible calendar dates and accepts valid leap years', () => {
  assert.equal(ibjaDateToIso('32/13/2026'), null);
  assert.equal(ibjaDateToIso('31/02/2026'), null);
  assert.equal(ibjaDateToIso('29/02/2026'), null);
  assert.equal(ibjaDateToIso('00/01/2026'), null);
  assert.equal(ibjaDateToIso('15/00/2026'), null);
  assert.equal(ibjaDateToIso('29/02/2024'), '2024-02-29');
  assert.equal(ibjaDateToIso('27/12/2026'), '2026-12-27');
});

test('evaluateStaleness treats invalid fetchedAt timestamps (NaN age) as stale', () => {
  const wednesday = new Date('2026-12-23T10:00:00Z');
  const invalidSameDay = evaluateStaleness('2026-12-23', 'not-a-timestamp', wednesday);
  assert.equal(invalidSameDay.isOld, true);

  const invalidPrevDay = evaluateStaleness('2026-12-22', 'not-a-timestamp', wednesday);
  assert.equal(invalidPrevDay.isOverDayOldOnTradingDay, true);
});

test('safeCompareSecrets compares matching and non-matching secrets cleanly', () => {
  assert.equal(safeCompareSecrets('super-secret-value-123456', 'super-secret-value-123456'), true);
  assert.equal(safeCompareSecrets('super-secret-value-123456', 'short'), false);
  assert.equal(safeCompareSecrets('', 'super-secret-value-123456'), false);
  assert.equal(safeCompareSecrets(undefined, 'super-secret-value-123456'), false);
});

test('createRateLimiter preserves active lockouts under saturation and supports reset', async () => {
  const limiter = createRateLimiter({ windowMs: 60_000, max: 2, maxKeys: 2 });

  assert.equal(limiter('ip-a'), true);
  assert.equal(limiter('ip-a'), true);
  assert.equal(limiter('ip-a'), false);
  assert.equal(limiter('ip-b'), true);

  // Saturation: new IP C receives fail-safe backoff without evicting blocked IP A
  assert.equal(limiter('ip-c'), false);
  assert.equal(limiter('ip-a'), false);

  limiter.reset('ip-a');
  assert.equal(limiter('ip-a'), true);

  const shortLimiter = createRateLimiter({ windowMs: 20, max: 1, maxKeys: 1 });
  assert.equal(shortLimiter('old'), true);
  assert.equal(shortLimiter('blocked'), false);
  await new Promise((resolve) => setTimeout(resolve, 35));
  assert.equal(shortLimiter('fresh'), true);
});

test('getShopStatus handles IST midnight cleanly without emitting hour 24', () => {
  // 2026-12-27T18:30:00Z == 2026-12-28 00:00 IST (midnight)
  const midnightIst = new Date('2026-12-27T18:30:00Z');
  const midnightStatus = getShopStatus(midnightIst);
  assert.equal(midnightStatus.isOpen, false);
  assert.ok(Array.isArray(midnightStatus.closedDays));

  // 2026-12-28T06:30:00Z == 2026-12-28 12:00 IST (open)
  const noonIst = new Date('2026-12-28T06:30:00Z');
  assert.equal(getShopStatus(noonIst).isOpen, true);
});

test('computeShopStatus matches IST open/close boundaries and closedDays', () => {
  assert.equal(computeShopStatus('10:00', '20:00', [], new Date('2026-12-30T04:29:00Z')).isOpen, false); // 09:59 IST
  assert.equal(computeShopStatus('10:00', '20:00', [], new Date('2026-12-30T04:30:00Z')).isOpen, true); // 10:00 IST
  assert.equal(computeShopStatus('10:00', '20:00', [], new Date('2026-12-30T05:46:00Z')).isOpen, true); // 11:16 IST
  assert.equal(computeShopStatus('10:00', '20:00', [], new Date('2026-12-30T14:29:00Z')).isOpen, true); // 19:59 IST
  assert.equal(computeShopStatus('10:00', '20:00', [], new Date('2026-12-30T14:30:00Z')).isOpen, false); // 20:00 IST
  assert.equal(computeShopStatus('10:00', '20:00', [], new Date('2026-12-29T18:30:00Z')).isOpen, false); // 00:00 IST

  // 2026-12-27T06:30:00Z == Sunday 12:00 IST
  assert.equal(computeShopStatus('10:00', '20:00', [0], new Date('2026-12-27T06:30:00Z')).isOpen, false);
  assert.equal(computeShopStatus('10:00', '20:00', [], new Date('2026-12-27T06:30:00Z')).isOpen, true);

  // Verify formatted clock string is non-empty and matches 11:16
  const ist1116 = computeShopStatus('10:00', '20:00', [], new Date('2026-12-30T05:46:00Z'));
  assert.match(ist1116.istTime, /11:16/i);
});

test('buildSanityQueryUrl enforces strict SSRF-safe project/dataset/version validation', () => {
  const valid = buildSanityQueryUrl(
    {
      configured: true,
      projectId: 'abc123-xy',
      dataset: 'production',
      apiVersion: '2025-01-01',
      readToken: '',
      useCdn: true,
      cacheTtlMs: 60_000,
    },
    '*[_type == "product"]',
  );
  assert.ok(valid !== null);
  assert.equal(valid.hostname, 'abc123-xy.apicdn.sanity.io');
  assert.equal(valid.pathname, '/v2025-01-01/data/query/production');

  const apiHost = buildSanityQueryUrl(
    {
      configured: true,
      projectId: 'abc123',
      dataset: 'prod_1',
      apiVersion: '2025-01-01',
      readToken: 'tok',
      useCdn: false,
      cacheTtlMs: 60_000,
    },
    '*[_type == "product"]',
  );
  assert.ok(apiHost !== null);
  assert.equal(apiHost.hostname, 'abc123.api.sanity.io');

  assert.equal(
    buildSanityQueryUrl(
      {
        configured: true,
        projectId: 'evil.com/path#',
        dataset: 'production',
        apiVersion: '2025-01-01',
        readToken: '',
        useCdn: true,
        cacheTtlMs: 60_000,
      },
      '*',
    ),
    null,
  );
  assert.equal(
    buildSanityQueryUrl(
      {
        configured: true,
        projectId: 'abc123',
        dataset: '../secret',
        apiVersion: '2025-01-01',
        readToken: '',
        useCdn: true,
        cacheTtlMs: 60_000,
      },
      '*',
    ),
    null,
  );
  assert.equal(
    buildSanityQueryUrl(
      {
        configured: true,
        projectId: 'abc123',
        dataset: 'production',
        apiVersion: 'latest',
        readToken: '',
        useCdn: true,
        cacheTtlMs: 60_000,
      },
      '*',
    ),
    null,
  );
});

test('sanitizeSanityImageUrl allows only cdn.sanity.io/images or safe /images paths', () => {
  assert.equal(
    sanitizeSanityImageUrl('https://cdn.sanity.io/images/abc123/production/img-1200x900.webp'),
    'https://cdn.sanity.io/images/abc123/production/img-1200x900.webp?auto=format&w=900&q=82',
  );
  assert.equal(
    sanitizeSanityImageUrl('https://cdn.sanity.io/images/abc123/production/img.jpg?w=600'),
    'https://cdn.sanity.io/images/abc123/production/img.jpg?w=600',
  );
  assert.equal(sanitizeSanityImageUrl('/images/hero-necklace.webp'), '/images/hero-necklace.webp');

  assert.equal(sanitizeSanityImageUrl('https://evil.example/images/x.png'), null);
  assert.equal(sanitizeSanityImageUrl('http://cdn.sanity.io/images/abc/prod/a.jpg'), null);
  assert.equal(sanitizeSanityImageUrl('https://cdn.sanity.io:8443/images/abc/prod/a.jpg'), null);
  assert.equal(sanitizeSanityImageUrl('https://user:pass@cdn.sanity.io/images/abc/prod/a.jpg'), null);
  assert.equal(sanitizeSanityImageUrl('https://cdn.sanity.io/files/abc/prod/doc.pdf'), null);
  assert.equal(sanitizeSanityImageUrl('/images/../etc/passwd'), null);
  assert.equal(sanitizeSanityImageUrl('/images/%2e%2e/secret.png'), null);
  assert.equal(sanitizeSanityImageUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeSanityImageUrl(`/images/${'a'.repeat(500)}.webp`), null);
});

test('normalizeSanityResponse keeps valid docs and drops malformed/unsafe entries', () => {
  const valid = {
    _id: 'prod-1',
    code: 'bj-nk-901',
    category: 'necklaces',
    nameEn: 'Lakshmi Haar',
    nameHi: 'लक्ष्मी हार',
    purity: '22K',
    approxWeightGrams: 42.5,
    featured: true,
    finishEn: 'Antique',
    finishHi: 'एंटीक',
    descriptionEn: 'Temple haar',
    descriptionHi: 'टेम्पल हार',
    imageUrl: 'https://cdn.sanity.io/images/abc123/production/haar.webp',
  };
  const badCategory = { ...valid, _id: 'prod-2', category: 'watches' };
  const badPurity = { ...valid, _id: 'prod-3', purity: '14K' };
  const badWeight = { ...valid, _id: 'prod-4', approxWeightGrams: -1 };
  const badImage = { ...valid, _id: 'prod-5', imageUrl: 'https://evil.example/x.jpg', imagePath: '/images/../x.jpg' };
  const badId = { ...valid, _id: 'bad/id' };

  const normalized = normalizeSanityResponse([
    valid,
    badCategory,
    badPurity,
    badWeight,
    badImage,
    badId,
    null,
  ]);
  assert.equal(normalized.length, 1);
  assert.equal(normalized[0].id, 'prod-1');
  assert.equal(normalized[0].code, 'BJ-NK-901');
  assert.equal(normalized[0].featured, true);
  assert.equal(
    normalized[0].image,
    'https://cdn.sanity.io/images/abc123/production/haar.webp?auto=format&w=900&q=82',
  );
});

test('getPublicRatesSnapshot returns UNAVAILABLE (never fake SAMPLE rates) when live spot is disabled', () => {
  const script = `
    import { getPublicRatesSnapshot } from './server/services/rates.ts';
    const snap = await getPublicRatesSnapshot();
    console.log(JSON.stringify(snap));
  `;
  const stdout = execFileSync(
    process.execPath,
    ['--import', 'tsx', '--input-type=module', '-e', script],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        IBJA_API_KEY: '',
        ENABLE_LIVE_SPOT_FALLBACK: 'false',
        DB_HOST: '',
      },
      encoding: 'utf8',
    },
  );
  const snap = JSON.parse(stdout.trim()) as Record<string, unknown>;
  assert.equal(snap.source, 'UNAVAILABLE');
  assert.equal(snap.gold24kPerGram, null);
  assert.equal(snap.gold22kPerGram, null);
  assert.equal(snap.gold20kPerGram, null);
  assert.equal(snap.gold18kPerGram, null);
  assert.equal(snap.silverPerGram, null);
  assert.equal(snap.isOld, true);
  assert.equal(snap.isOverDayOldOnTradingDay, true);
  assert.equal('isSample' in snap, false);
});

test('normalizeAboutPage validates fields, drops unsafe images/highlights, and preserves _key', () => {
  assert.equal(normalizeAboutPage(null), null);
  assert.equal(normalizeAboutPage({ eyebrowEn: 'OUR SHOWROOM' }), null);

  const normalized = normalizeAboutPage({
    eyebrowEn: 'OUR SHOWROOM',
    eyebrowHi: 'हमारा शोरूम',
    headingEn: 'Honest purity, local trust.',
    headingHi: 'ईमानदार शुद्धता, स्थानीय विश्वास।',
    subtitleEn: 'BIS hallmarked gold jewellery.',
    showroomImageUrl: 'https://evil.example/showroom.webp',
    showroomImagePath: '/images/showroom.webp',
    imageAltEn: 'Showroom interior',
    highlights: [
      { _key: 'purity', labelEn: 'PURITY', labelHi: 'शुद्धता', valueEn: '24K · 22K' },
      { _key: 'bad key!', labelEn: 'HOURS', valueEn: '10 AM – 8 PM' },
      { _key: 'empty', labelEn: '', valueEn: '' },
      { _key: 'h3', labelEn: 'HALLMARK', valueEn: 'BIS / HUID' },
      { _key: 'h4', labelEn: 'EXCHANGE', valueEn: 'Old gold' },
      { _key: 'h5-extra', labelEn: 'EXTRA', valueEn: 'Should drop' },
    ],
  });

  assert.ok(normalized !== null);
  assert.equal(normalized.heading.en, 'Honest purity, local trust.');
  assert.equal(normalized.subtitle.hi, 'BIS hallmarked gold jewellery.');
  assert.equal(normalized.image, '/images/showroom.webp');
  assert.equal(normalized.highlights.length, 4);
  assert.equal(normalized.highlights[0]._key, 'purity');
  assert.equal(normalized.highlights[1]._key, 'highlight-1');
  assert.equal(normalized.highlights[3]._key, 'h4');

  const unsafeOnly = normalizeAboutPage({
    headingEn: 'Test Heading',
    showroomImageUrl: 'javascript:alert(1)',
    showroomImagePath: '/images/../secret.png',
  });
  assert.ok(unsafeOnly !== null);
  assert.equal(unsafeOnly.image, null);
});
