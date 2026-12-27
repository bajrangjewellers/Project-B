import test from 'node:test';
import assert from 'node:assert/strict';
import { computeGoldEstimate, validateCalculatorInput } from '../server/services/calculator.js';
import { ibjaDateToIso } from '../server/services/ibja.js';
import { countTradingDaysSince, evaluateStaleness } from '../server/services/rates.js';
import { buildSpotQuoteFromPerGram24k, deriveInrPerGramFromOz } from '../server/services/spot.js';

test('Calculator exact formula: 10 g of 22K at ₹11,600/g = ₹1,31,428', () => {
  const result = computeGoldEstimate(10, 11600);
  assert.equal(result, 131428);
});

test('Calculator supports decimal weights and rounds to nearest rupee', () => {
  const result = computeGoldEstimate(2.5, 11600);
  assert.equal(result, Math.round(2.5 * 11600 * 1.10 * 1.03));
  assert.equal(Number.isInteger(result), true);
});

test('Calculator rejects zero, negative, empty, and non-numeric weights', () => {
  assert.equal(validateCalculatorInput('22K', 0).ok, false);
  assert.equal(validateCalculatorInput('22K', -5).ok, false);
  assert.equal(validateCalculatorInput('22K', '').ok, false);
  assert.equal(validateCalculatorInput('22K', 'abc').ok, false);
  assert.equal(validateCalculatorInput('22K', '10abc').ok, false);
  assert.equal(validateCalculatorInput('22K', 'NaN').ok, false);
  assert.equal(validateCalculatorInput('14K', 10).ok, false);

  const ok = validateCalculatorInput('22K', '10.25');
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.grams, 10.25);
    assert.equal(ok.carat, '22K');
  }
  const ok20 = validateCalculatorInput('20K', '5.5');
  assert.equal(ok20.ok, true);
  if (ok20.ok) {
    assert.equal(ok20.grams, 5.5);
    assert.equal(ok20.carat, '20K');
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

test('Live spot USD/oz conversion and 22K/20K/18K purity derivation', () => {
  // Example: $3,635/oz at ₹92.87/USD with 1.15 India customs duty
  const perGram24 = deriveInrPerGramFromOz(3635, 92.87, 1.15);
  assert.ok(perGram24 > 12000 && perGram24 < 13000, `Unexpected 24K/g: ${perGram24}`);

  const sampleMarketTs = '2026-12-26T05:36:13Z';
  const quote = buildSpotQuoteFromPerGram24k(
    12600,
    152.4,
    92.874,
    'gold-api.com/INR (duty ×1.15)',
    new Date('2026-12-26T05:37:00Z'),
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
