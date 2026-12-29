import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeGoldEstimate,
  computeSilverEstimate,
  validateCalculatorInput,
} from '../server/services/calculator.js';
import { ibjaDateToIso } from '../server/services/ibja.js';
import { countTradingDaysSince, evaluateStaleness, isSpotFetchDue } from '../server/services/rates.js';
import {
  buildGoldApiUrl,
  buildSpotQuoteFromPerGram24k,
  deriveInrPerGramFromOz,
  validateMarketUpdatedAt,
} from '../server/services/spot.js';

test('Calculator exact gold formula: 10 g of 22K at ₹11,600/g = ₹1,31,428', () => {
  const result = computeGoldEstimate(10, 11600);
  assert.equal(result, 131428);
});

test('Calculator gold supports decimal weights and rounds to nearest rupee', () => {
  const result = computeGoldEstimate(2.5, 11600);
  assert.equal(result, Math.round(2.5 * 11600 * 1.10 * 1.03));
  assert.equal(Number.isInteger(result), true);
});

test('Calculator silver formula computes pure metal value without making charge or GST', () => {
  assert.equal(computeSilverEstimate(100, 146.07), 14607);
  assert.equal(computeSilverEstimate(12.5, 146.07), Math.round(12.5 * 146.07));
});

test('Calculator validates metal, carat, weight edges, scientific notation, and max bounds', () => {
  // Invalid gold weights
  assert.equal(validateCalculatorInput('22K', 0).ok, false);
  assert.equal(validateCalculatorInput('22K', -5).ok, false);
  assert.equal(validateCalculatorInput('22K', '').ok, false);
  assert.equal(validateCalculatorInput('22K', '   ').ok, false);
  assert.equal(validateCalculatorInput('22K', 'abc').ok, false);
  assert.equal(validateCalculatorInput('22K', '10abc').ok, false);
  assert.equal(validateCalculatorInput('22K', '1e5').ok, false);
  assert.equal(validateCalculatorInput('22K', 'NaN').ok, false);
  assert.equal(validateCalculatorInput('22K', 'Infinity').ok, false);
  assert.equal(validateCalculatorInput('22K', 10001).ok, false);
  assert.equal(validateCalculatorInput('22K', null).ok, false);
  assert.equal(validateCalculatorInput('14K', 10).ok, false);
  assert.equal(validateCalculatorInput('22K', 10, 'platinum').ok, false);

  // Valid gold inputs
  const okGold = validateCalculatorInput('22K', '10.25', 'gold');
  assert.equal(okGold.ok, true);
  if (okGold.ok) {
    assert.equal(okGold.metal, 'gold');
    assert.equal(okGold.grams, 10.25);
    assert.equal(okGold.carat, '22K');
  }
  const ok20 = validateCalculatorInput('20K', '5.5');
  assert.equal(ok20.ok, true);
  if (ok20.ok) {
    assert.equal(ok20.metal, 'gold');
    assert.equal(ok20.grams, 5.5);
    assert.equal(ok20.carat, '20K');
  }

  // Silver validation and max bounds (50,000 g)
  const okSilver = validateCalculatorInput('999', '250.5', 'silver');
  assert.equal(okSilver.ok, true);
  if (okSilver.ok) {
    assert.equal(okSilver.metal, 'silver');
    assert.equal(okSilver.carat, '999');
    assert.equal(okSilver.grams, 250.5);
  }
  const okSilverDefaultCarat = validateCalculatorInput(undefined, 50000, 'silver');
  assert.equal(okSilverDefaultCarat.ok, true);
  assert.equal(validateCalculatorInput('999', 50001, 'silver').ok, false);
  assert.equal(validateCalculatorInput('22K', 100, 'silver').ok, false);
  assert.equal(validateCalculatorInput('999', '1e4', 'silver').ok, false);

  const overGold = validateCalculatorInput('22K', 10001, 'gold');
  assert.equal(overGold.ok, false);
  if (!overGold.ok) {
    assert.ok(overGold.message.hi.includes('व्हाट्सऐप'));
    assert.equal(overGold.message.hi.includes('WhatsApp'), false);
  }
});

test('IBJA dd/MM/yyyy date conversion to ISO YYYY-MM-DD', () => {
  assert.equal(ibjaDateToIso('12/10/2023'), '2023-10-12');
  assert.equal(ibjaDateToIso('25/12/2026'), '2026-12-25');
  assert.equal(ibjaDateToIso('2026-12-25'), null);
});

test('Staleness flags rates over 1 trading day old on a trading day', () => {
  // Wednesday 2026-12-23 10:00 UTC (3:30 PM IST)
  const wednesday = new Date('2026-12-23T10:00:00Z');
  // Monday rate on Wednesday -> 2 trading days elapsed -> stale!
  assert.equal(countTradingDaysSince('2026-12-21', wednesday), 2);
  const stale = evaluateStaleness('2026-12-21', '2026-12-21T13:10:00Z', wednesday);
  assert.equal(stale.isOverDayOldOnTradingDay, true);

  // Same-day rate -> fresh
  const fresh = evaluateStaleness('2026-12-23', '2026-12-23T07:10:00Z', wednesday);
  assert.equal(fresh.isOverDayOldOnTradingDay, false);
  assert.equal(fresh.isOld, false);
});

test('Live spot USD/oz conversion, purity derivation, and marketUpdatedAt validation', () => {
  const perGram24 = deriveInrPerGramFromOz(3635, 92.87, 1.15);
  assert.ok(perGram24 > 12000 && perGram24 < 13000, `Unexpected 24K/g: ${perGram24}`);

  const sampleNow = new Date('2026-12-26T05:37:00Z');
  const sampleMarketTs = '2026-12-26T05:36:13Z';
  assert.equal(validateMarketUpdatedAt(sampleMarketTs, sampleNow), '2026-12-26T05:36:13.000Z');
  assert.equal(validateMarketUpdatedAt('not-a-date', sampleNow), null);
  assert.equal(validateMarketUpdatedAt('2026-12-01T00:00:00Z', sampleNow), null); // > 7 days old
  assert.equal(validateMarketUpdatedAt('2026-12-26T09:00:00Z', sampleNow), null); // > 1 hour in future

  const quote = buildSpotQuoteFromPerGram24k(
    12600,
    152.4,
    92.874,
    'gold-api.com/INR (duty ×1.15)',
    sampleNow,
    sampleMarketTs,
  );
  assert.ok(quote !== null);
  assert.equal(quote.gold24kPerGram, 12600);
  assert.equal(quote.gold22kPerGram, Math.round(12600 * (916 / 999) * 100) / 100);
  assert.equal(quote.gold20kPerGram, Math.round(12600 * (833 / 999) * 100) / 100);
  assert.equal(quote.gold18kPerGram, Math.round(12600 * (750 / 999) * 100) / 100);
  assert.equal(quote.silverPerGram, 152.4);
  assert.equal(quote.usdToInr, 92.87);
  assert.equal(quote.marketUpdatedAt, sampleMarketTs);

  // Reject absurd/corrupted values
  assert.equal(buildSpotQuoteFromPerGram24k(0, 152.4, 92.87, 'bad'), null);
  assert.equal(buildSpotQuoteFromPerGram24k(12600, -5, 92.87, 'bad'), null);
});

test('buildGoldApiUrl matches GET /price/{symbol}/{?currency} and rejects bad currency', () => {
  assert.equal(buildGoldApiUrl('XAU', 'INR'), 'https://api.gold-api.com/price/XAU/INR');
  assert.equal(buildGoldApiUrl('XAG', 'inr'), 'https://api.gold-api.com/price/XAG/INR');
  assert.equal(buildGoldApiUrl('XAU'), 'https://api.gold-api.com/price/XAU');
  assert.equal(buildGoldApiUrl('XAG', '   '), 'https://api.gold-api.com/price/XAG');
  assert.throws(() => buildGoldApiUrl('XAU', 'IN'));
  assert.throws(() => buildGoldApiUrl('XAU', 'INR/evil'));
});

test('isSpotFetchDue enforces once-per-hour throttle across memory and persisted DB timestamps', () => {
  const ONE_HOUR = 60 * 60 * 1000;
  const t0 = Date.parse('2026-12-29T12:00:00Z');

  // Never fetched -> due
  assert.equal(isSpotFetchDue(t0, 0, null, ONE_HOUR), true);

  // Fresh in-memory attempt (59 min ago) -> not due
  assert.equal(isSpotFetchDue(t0 + 59 * 60 * 1000, t0, null, ONE_HOUR), false);

  // Server restarted (memory = 0), DB row fetched 30 min ago -> not due
  assert.equal(isSpotFetchDue(t0 + 30 * 60 * 1000, 0, t0, ONE_HOUR), false);

  // Exactly 1 hour elapsed -> due
  assert.equal(isSpotFetchDue(t0 + ONE_HOUR, 0, t0, ONE_HOUR), true);
  assert.equal(isSpotFetchDue(t0 + ONE_HOUR, t0, null, ONE_HOUR), true);
});

