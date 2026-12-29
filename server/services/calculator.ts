export type MetalKey = 'gold' | 'silver';
export type CaratKey = '24K' | '22K' | '20K' | '18K';
export type PurityKey = CaratKey | '999';

export const ALLOWED_METALS: MetalKey[] = ['gold', 'silver'];
export const ALLOWED_CARATS: CaratKey[] = ['24K', '22K', '20K', '18K'];
export const MAX_GOLD_GRAMS = 10000;
export const MAX_SILVER_GRAMS = 50000;

/**
 * Pure gold calculation formula specified for Bajrang Jewellers:
 *   Estimate = grams × ratePerGram × 1.10 × 1.03, rounded to the nearest rupee.
 *
 * NOTE: Never expose the multiplier breakup in public API responses or UI.
 */
export function computeGoldEstimate(grams: number, ratePerGram: number): number {
  return Math.round(grams * ratePerGram * 1.10 * 1.03);
}

/**
 * Silver metal value formula (pure 999 metal value only — no making charge or GST added):
 *   Estimate = grams × ratePerGram, rounded to the nearest rupee.
 */
export function computeSilverEstimate(grams: number, ratePerGram: number): number {
  return Math.round(grams * ratePerGram);
}

export interface ValidationSuccess {
  ok: true;
  metal: MetalKey;
  carat: PurityKey;
  grams: number;
}

export interface ValidationError {
  ok: false;
  code:
    | 'invalid_metal'
    | 'invalid_carat'
    | 'invalid_weight_empty'
    | 'invalid_weight_number'
    | 'invalid_weight_range';
  message: { en: string; hi: string };
}

export function validateCalculatorInput(
  rawCarat: unknown,
  rawGrams: unknown,
  rawMetal: unknown = 'gold',
): ValidationSuccess | ValidationError {
  let metal: MetalKey = 'gold';
  if (rawMetal !== undefined && rawMetal !== null && rawMetal !== '') {
    if (typeof rawMetal !== 'string') {
      return {
        ok: false,
        code: 'invalid_metal',
        message: {
          en: 'Please choose gold or silver.',
          hi: 'कृपया सोना या चाँदी चुनें।',
        },
      };
    }
    const normalizedMetal = rawMetal.trim().toLowerCase();
    if (!ALLOWED_METALS.includes(normalizedMetal as MetalKey)) {
      return {
        ok: false,
        code: 'invalid_metal',
        message: {
          en: 'Please choose gold or silver.',
          hi: 'कृपया सोना या चाँदी चुनें।',
        },
      };
    }
    metal = normalizedMetal as MetalKey;
  }

  let carat: PurityKey;
  if (metal === 'silver') {
    if (rawCarat !== undefined && rawCarat !== null && rawCarat !== '') {
      if (typeof rawCarat !== 'string' || rawCarat.trim().toUpperCase() !== '999') {
        return {
          ok: false,
          code: 'invalid_carat',
          message: {
            en: 'Silver estimate supports 999 fine silver.',
            hi: 'चाँदी अनुमान केवल 999 शुद्ध चाँदी के लिए उपलब्ध है।',
          },
        };
      }
    }
    carat = '999';
  } else {
    if (typeof rawCarat !== 'string') {
      return {
        ok: false,
        code: 'invalid_carat',
        message: {
          en: 'Please choose a purity of 24K, 22K, 20K, or 18K.',
          hi: 'कृपया 24K, 22K, 20K या 18K शुद्धता चुनें।',
        },
      };
    }
    const normalizedCarat = rawCarat.trim().toUpperCase();
    if (!ALLOWED_CARATS.includes(normalizedCarat as CaratKey)) {
      return {
        ok: false,
        code: 'invalid_carat',
        message: {
          en: 'Please choose a purity of 24K, 22K, 20K, or 18K.',
          hi: 'कृपया 24K, 22K, 20K या 18K शुद्धता चुनें।',
        },
      };
    }
    carat = normalizedCarat as CaratKey;
  }

  if (rawGrams === undefined || rawGrams === null) {
    return {
      ok: false,
      code: 'invalid_weight_empty',
      message: {
        en: 'Please enter the weight in grams.',
        hi: 'कृपया ग्राम में वज़न दर्ज करें।',
      },
    };
  }

  if (typeof rawGrams !== 'string' && typeof rawGrams !== 'number') {
    return {
      ok: false,
      code: 'invalid_weight_number',
      message: {
        en: 'Please enter a valid number for weight in grams.',
        hi: 'कृपया ग्राम में एक मान्य संख्या दर्ज करें।',
      },
    };
  }

  if (typeof rawGrams === 'number' && !Number.isFinite(rawGrams)) {
    return {
      ok: false,
      code: 'invalid_weight_number',
      message: {
        en: 'Please enter a valid number for weight in grams.',
        hi: 'कृपया ग्राम में एक मान्य संख्या दर्ज करें।',
      },
    };
  }

  const gramsStr = String(rawGrams).trim();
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

  // Strictly match plain decimals (rejects "10abc", "1e5", "NaN", "Infinity", etc.)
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

  const maxGrams = metal === 'silver' ? MAX_SILVER_GRAMS : MAX_GOLD_GRAMS;
  if (grams > maxGrams) {
    return {
      ok: false,
      code: 'invalid_weight_range',
      message:
        metal === 'silver'
          ? {
              en: 'For silver weights above 50,000 g, please ask us directly on WhatsApp.',
              hi: '50,000 ग्राम से अधिक चाँदी के वज़न के लिए कृपया व्हाट्सऐप पर संपर्क करें।',
            }
          : {
              en: 'For weights above 10,000 g, please ask us directly on WhatsApp.',
              hi: '10,000 ग्राम से अधिक वज़न के लिए कृपया व्हाट्सऐप पर संपर्क करें।',
            },
    };
  }

  return { ok: true, metal, carat, grams };
}
