import { useLocation } from 'react-router-dom';
import { Globe } from 'lucide-react';
import { useLanguage } from '../lib/i18n';

/**
 * Compact top-right EN | हिं switch placed cleanly inside the header row.
 * On first visit (before a language choice is saved), a small non-blocking
 * fixed glass card floats below the top-right corner — completely outside the
 * navbar flex flow so it NEVER pushes, stretches, or covers navigation links.
 */
export function LanguageWidget() {
  const { lang, hasChosen, setLanguage, t } = useLanguage();
  const { pathname } = useLocation();
  const showFirstVisitCard = !hasChosen && !pathname.startsWith('/admin');

  return (
    <div className="flex items-center">
      {/* Compact persistent EN | हिं switch */}
      <div
        className="glass-pill inline-flex items-center gap-0.5 rounded-full p-1 text-[11px] sm:text-xs font-semibold"
        role="group"
        aria-label={t.langCard.switchLabel}
      >
        <button
          id="lang-switch-en"
          type="button"
          onClick={() => setLanguage('en')}
          aria-pressed={lang === 'en'}
          className={`rounded-full px-2.5 py-0.5 transition-colors cursor-pointer whitespace-nowrap leading-snug ${
            lang === 'en'
              ? 'bg-[#D6B876] text-[#1C0808]'
              : 'text-[#EAD9D0]/85 hover:text-[#D6B876]'
          }`}
        >
          {t.langCard.shortEn}
        </button>
        <span className="h-3 w-px bg-[#D6B876]/30" aria-hidden="true" />
        <button
          id="lang-switch-hi"
          type="button"
          onClick={() => setLanguage('hi')}
          aria-pressed={lang === 'hi'}
          className={`rounded-full px-2.5 py-0.5 transition-colors cursor-pointer whitespace-nowrap leading-snug ${
            lang === 'hi'
              ? 'bg-[#D6B876] text-[#1C0808]'
              : 'text-[#EAD9D0]/85 hover:text-[#D6B876]'
          }`}
        >
          {t.langCard.shortHi}
        </button>
      </div>

      {/* First-visit non-blocking floating card — fixed outside flex flow */}
      {showFirstVisitCard && (
        <aside
          id="lang-first-visit-card"
          aria-label={t.langCard.prompt}
          className="glass-panel drawer-enter fixed top-[7.25rem] right-3 sm:top-[7.25rem] sm:right-5 lg:top-[7.5rem] lg:right-8 z-50 w-52 rounded-2xl p-3.5"
        >
          <div className="mb-2.5 flex items-center gap-2 text-xs font-medium text-[#D6B876]">
            <Globe className="h-3.5 w-3.5 shrink-0" />
            <span>{t.langCard.prompt}</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              id="lang-card-en"
              type="button"
              onClick={() => setLanguage('en')}
              className="rounded-xl border border-[#D6B876]/45 bg-[#D6B876]/15 px-3 py-2 text-xs font-semibold text-[#EAD9D0] transition hover:bg-[#D6B876] hover:text-[#1C0808] cursor-pointer"
            >
              {t.langCard.english}
            </button>
            <button
              id="lang-card-hi"
              type="button"
              onClick={() => setLanguage('hi')}
              className="rounded-xl border border-[#D6B876]/45 bg-[#D6B876]/15 px-3 py-2 text-xs font-semibold text-[#EAD9D0] transition hover:bg-[#D6B876] hover:text-[#1C0808] cursor-pointer"
            >
              {t.langCard.hindi}
            </button>
          </div>
        </aside>
      )}
    </div>
  );
}
