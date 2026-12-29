import { useLanguage } from '../lib/i18n';

/**
 * Refined segmented EN | हिं capsule with a smooth sliding gold indicator.
 * On first visit (before a language choice is saved), a minimal hairline pill
 * floats below the navbar and live rate strip — never overlapping links or rates.
 */
export function LanguageWidget() {
  const { lang, hasChosen, setLanguage, t } = useLanguage();
  const showFirstVisitCard = !hasChosen;

  return (
    <div className="flex items-center">
      {/* Compact persistent segmented capsule */}
      <div
        className="lang-switch"
        role="group"
        aria-label={t.langCard.switchLabel}
      >
        <span
          aria-hidden="true"
          className={`lang-switch-thumb ${lang === 'hi' ? 'translate-x-full' : 'translate-x-0'}`}
        />
        <button
          id="lang-switch-en"
          type="button"
          onClick={() => setLanguage('en')}
          aria-pressed={lang === 'en'}
          className={`lang-switch-btn lang-switch-en ${
            lang === 'en' ? 'text-[#1C0808]' : 'text-[#EAD9D0]/82 hover:text-[#DFC17F]'
          }`}
        >
          {t.langCard.shortEn}
        </button>
        <button
          id="lang-switch-hi"
          type="button"
          onClick={() => setLanguage('hi')}
          aria-pressed={lang === 'hi'}
          className={`lang-switch-btn lang-switch-hi ${
            lang === 'hi' ? 'text-[#1C0808]' : 'text-[#EAD9D0]/82 hover:text-[#DFC17F]'
          }`}
        >
          {t.langCard.shortHi}
        </button>
      </div>

      {/* Minimal hairline floating first-visit pill — clears navbar + rate strip across all viewports */}
      {showFirstVisitCard && (
        <aside
          id="lang-first-visit-card"
          aria-label={t.langCard.prompt}
          className="lang-first-card drawer-enter fixed top-[7.25rem] right-3 sm:top-[7.25rem] sm:right-5 lg:top-[7.5rem] lg:right-8 z-50"
        >
          <button
            id="lang-card-en"
            type="button"
            onClick={() => setLanguage('en')}
            className="lang-first-btn lang-switch-en"
          >
            {t.langCard.english}
          </button>
          <span className="h-3 w-px bg-[#D6B876]/30" aria-hidden="true" />
          <button
            id="lang-card-hi"
            type="button"
            onClick={() => setLanguage('hi')}
            className="lang-first-btn lang-switch-hi"
          >
            {t.langCard.hindi}
          </button>
        </aside>
      )}
    </div>
  );
}
