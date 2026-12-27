import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  bumpSessionEpoch,
  createRateLimiter,
  createSessionToken,
  verifySessionToken,
} from '../server/auth.js';
import { parseUploadedImageDataUrl } from '../server/db.js';
import { ibjaDateToIso } from '../server/services/ibja.js';
import { evaluateStaleness } from '../server/services/rates.js';
import { getShopStatus } from '../server/services/shopStatus.js';

function runVerifyPasswordSubprocess(
  envPassword: string,
  candidates: unknown[],
): boolean[] {
  const script = `
    import { verifyAdminPassword } from './server/auth.ts';
    const inputs = JSON.parse(process.argv[1]);
    const results = [];
    for (const c of inputs) {
      const p = verifyAdminPassword(c);
      if (!(p instanceof Promise)) throw new Error('verifyAdminPassword must return a Promise');
      results.push(await p);
    }
    console.log(JSON.stringify(results));
  `;
  const stdout = execFileSync(
    process.execPath,
    ['--import', 'tsx', '--input-type=module', '-e', script, JSON.stringify(candidates)],
    {
      cwd: process.cwd(),
      env: { ...process.env, ADMIN_PASSWORD: envPassword },
      encoding: 'utf8',
    },
  );
  return JSON.parse(stdout.trim()) as boolean[];
}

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
  // Wednesday 2026-12-23 10:00 UTC (3:30 PM IST)
  const wednesday = new Date('2026-12-23T10:00:00Z');
  const invalidSameDay = evaluateStaleness('2026-12-23', 'not-a-timestamp', wednesday);
  assert.equal(invalidSameDay.isOld, true);

  const invalidPrevDay = evaluateStaleness('2026-12-22', 'not-a-timestamp', wednesday);
  assert.equal(invalidPrevDay.isOverDayOldOnTradingDay, true);
});

test('verifyAdminPassword rejects .env.example placeholder and verifies asynchronously', () => {
  const placeholderResults = runVerifyPasswordSubprocess('change_me_to_a_strong_password', [
    'change_me_to_a_strong_password',
    'anything',
  ]);
  assert.deepEqual(placeholderResults, [false, false]);

  const strongPassword = 'RealStrongTestPassword!99';
  const results = runVerifyPasswordSubprocess(strongPassword, [
    strongPassword,
    'wrong-password',
    '',
    12345,
    'x'.repeat(257),
  ]);
  assert.deepEqual(results, [true, false, false, false, false]);
});

test('createRateLimiter preserves active lockouts under saturation and supports reset', async () => {
  const limiter = createRateLimiter({ windowMs: 60_000, max: 2, maxKeys: 2 });

  // Fill and block IP A
  assert.equal(limiter('ip-a'), true);
  assert.equal(limiter('ip-a'), true);
  assert.equal(limiter('ip-a'), false);

  // Fill slot 2 with active IP B
  assert.equal(limiter('ip-b'), true);

  // Saturation: new IP C receives fail-safe backoff without evicting blocked IP A
  assert.equal(limiter('ip-c'), false);
  assert.equal(limiter('ip-a'), false);

  // Resetting IP A clears its lockout cleanly
  limiter.reset('ip-a');
  assert.equal(limiter('ip-a'), true);

  // Expired entries are pruned cleanly so fresh keys succeed
  const shortLimiter = createRateLimiter({ windowMs: 20, max: 1, maxKeys: 1 });
  assert.equal(shortLimiter('old'), true);
  assert.equal(shortLimiter('blocked'), false);
  await new Promise((resolve) => setTimeout(resolve, 35));
  assert.equal(shortLimiter('fresh'), true);
});

test('session revocation epoch invalidates previously issued tokens', () => {
  const token1 = createSessionToken();
  assert.equal(verifySessionToken(token1), true);

  bumpSessionEpoch();
  assert.equal(verifySessionToken(token1), false);

  const token2 = createSessionToken();
  assert.equal(verifySessionToken(token2), true);
  assert.equal(verifySessionToken('invalid.token'), false);
});

test('getShopStatus handles IST midnight cleanly without emitting hour 24', () => {
  // 2026-12-27T18:30:00Z == 2026-12-28 00:00 IST (midnight)
  const midnightIst = new Date('2026-12-27T18:30:00Z');
  const status = getShopStatus(midnightIst);
  assert.equal(status.isOpen, false);

  // 2026-12-28T06:30:00Z == 2026-12-28 12:00 IST (open)
  const noonIst = new Date('2026-12-28T06:30:00Z');
  assert.equal(getShopStatus(noonIst).isOpen, true);
});

test('parseUploadedImageDataUrl enforces full 8-byte PNG magic header', () => {
  const spoofedPng = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
  ]);
  assert.equal(
    parseUploadedImageDataUrl(`data:image/png;base64,${spoofedPng.toString('base64')}`),
    null,
  );

  const validHeaderPng = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  ]);
  const parsed = parseUploadedImageDataUrl(
    `data:image/png;base64,${validHeaderPng.toString('base64')}`,
  );
  assert.ok(parsed !== null);
  assert.equal(parsed.mime, 'image/png');
});
