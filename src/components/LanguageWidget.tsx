import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../lib/i18n';

/**
 * Segmented EN | हिं toggle with a fixed footprint (zero navbar shift)
 * and a liquid molten-gold/obsidian symbiote ("Venom") morph strictly inside the switch.
 */
export function LanguageWidget() {
  const { lang, setLanguage, t } = useLanguage();
  const [morphDir, setMorphDir] = useState<'to-hi' | 'to-en' | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleSelect = (next: 'en' | 'hi') => {
    if (next === lang) return;
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    setMorphDir(next === 'hi' ? 'to-hi' : 'to-en');
    setLanguage(next);
    timerRef.current = window.setTimeout(() => {
      setMorphDir(null);
      timerRef.current = null;
    }, 640);
  };

  const isHi = lang === 'hi';

  return (
    <div className="flex items-center shrink-0">
      {/* Zero-footprint SVG goo filter strictly scoped to the liquid switch thumb */}
      <svg className="pointer-events-none absolute h-0 w-0 overflow-hidden" aria-hidden="true">
        <defs>
          <filter id="bj-venom-goo" x="-30%" y="-60%" width="160%" height="220%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="3.8" result="blur" />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9"
            />
          </filter>
        </defs>
      </svg>

      <div
        className={`lang-switch${morphDir ? ` venom-morphing venom-${morphDir}` : ''}`}
        role="group"
        aria-label={t.langCard.switchLabel}
      >
        {/* Symbiote goo layer (unblurred text sits cleanly above it) */}
        <span aria-hidden="true" className="lang-switch-goo">
          <span className={`venom-blob venom-blob-main${isHi ? ' is-hi' : ''}`} />
          <span className={`venom-blob venom-blob-lead${isHi ? ' is-hi' : ''}`} />
          <span className={`venom-blob venom-blob-trail${isHi ? ' is-hi' : ''}`} />
        </span>

        {/* Specular symbiote tendril flash ring during morph */}
        <span aria-hidden="true" className="venom-edge-pulse" />

        <button
          id="lang-switch-en"
          type="button"
          onClick={() => handleSelect('en')}
          aria-pressed={!isHi}
          className={`lang-switch-btn lang-switch-en ${
            !isHi ? 'text-[#1C0808]' : 'text-[#EAD9D0]/84 hover:text-[#DFC17F]'
          }`}
        >
          {t.langCard.shortEn}
        </button>
        <button
          id="lang-switch-hi"
          type="button"
          onClick={() => handleSelect('hi')}
          aria-pressed={isHi}
          className={`lang-switch-btn lang-switch-hi ${
            isHi ? 'text-[#1C0808]' : 'text-[#EAD9D0]/84 hover:text-[#DFC17F]'
          }`}
        >
          {t.langCard.shortHi}
        </button>
      </div>
    </div>
  );
}
