import { useLanguage } from '../lib/i18n';

/**
 * Refined segmented EN | हिं capsule with a smooth sliding gold indicator.
 * Single unified control in the navbar — no duplicate floating prompt card.
 */
export function LanguageWidget() {
  const { lang, setLanguage, t } = useLanguage();

  return (
    <div className="flex items-center">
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
    </div>
  );
}
