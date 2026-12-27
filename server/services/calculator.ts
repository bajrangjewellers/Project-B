export type CaratKey = '24K' | '22K' | '20K' | '18K';

export const ALLOWED_CARATS: CaratKey[] = ['24K', '22K', '20K', '18K'];

/**
 * Pure calculation formula specified for Bajrang Jewellers:
 *   Estimate = grams × ratePerGram × 1.10 × 1.03, rounded to the nearest rupee.
 *
 * NOTE: Never expose the multiplier breakup in public API responses or UI.
 */
export function computeGoldEstimate(grams: number, ratePerGram: number): number {
  return Math.round(grams * ratePerGram * 1.10 * 1.03);
}

export interface ValidationSuccess {
  ok: true;
  carat: CaratKey;
  grams: number;
}

export interface ValidationError {
  ok: false;
  code: 'invalid_carat' | 'invalid_weight_empty' | 'invalid_weight_number' | 'invalid_weight_range';
  message: { en: string; hi: string };
}

export function validateCalculatorInput(
  rawCarat: unknown,
  rawGrams: unknown,
): ValidationSuccess | ValidationError {
  const carat = String(rawCarat ?? '').trim().toUpperCase();
  if (!ALLOWED_CARATS.includes(carat as CaratKey)) {
    return {
      ok: false,
      code: 'invalid_carat',
      message: {
        en: 'Please choose a purity of 24K, 22K, 20K, or 18K.',
        hi: 'कृपया 24K, 22K, 20K या 18K शुद्धता चुनें।',
      },
    };
  }

  const gramsStr = String(rawGrams ?? '').trim();
  if (gramsStr === '') {
    return {
      ok: false,
      code: 'invalid_weight_empty',
      message: {
        en: 'Please enter the weight in grams.',
        hi: 'कृपया ग्राम में वज़न दर्ज करें।',
      },
    };
  }

  // Strictly match positive decimals (rejects strings like "10abc", "-5", "Infinity")
  if (!/^-?\d+(\.\d+)?$/.test(gramsStr)) {
    return {
      ok: false,
      code: 'invalid_weight_number',
      message: {
        en: 'Please enter a valid number for weight in grams.',
        hi: 'कृपया ग्राम में एक मान्य संख्या दर्ज करें।',
      },
    };
  }

  const grams = Number(gramsStr);
  if (!Number.isFinite(grams) || grams <= 0) {
    return {
      ok: false,
      code: 'invalid_weight_range',
      message: {
        en: 'Weight must be greater than zero.',
        hi: 'वज़न शून्य से अधिक होना चाहिए।',
      },
    };
  }

  if (grams > 10000) {
    return {
      ok: false,
      code: 'invalid_weight_range',
      message: {
        en: 'For weights above 10,000 g, please ask us directly on WhatsApp.',
        hi: '10,000 ग्राम से अधिक वज़न के लिए कृपया व्हाट्सऐप पर संपर्क करें।',
      },
    };
  }

  return { ok: true, carat: carat as CaratKey, grams };
}
