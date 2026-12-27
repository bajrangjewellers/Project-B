import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { WhatsAppIcon } from './WhatsAppIcon';
import { buildWhatsAppUrl } from '../lib/format';
import { useLanguage } from '../lib/i18n';
import type { ProductItem } from '../types';

interface QuickViewModalProps {
  product: ProductItem | null;
  whatsappNumber: string;
  onClose: () => void;
}

export function QuickViewModal({ product, whatsappNumber, onClose }: QuickViewModalProps) {
  const { lang, t } = useLanguage();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  const prevFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!product) return;
    prevFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeBtnRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab' || !dialogRef.current) return;
      const focusables = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (e.shiftKey) {
        if (!active || active === first || !dialogRef.current.contains(active)) {
          e.preventDefault();
          last.focus();
        }
      } else if (!active || active === last || !dialogRef.current.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
      const prev = prevFocusRef.current;
      prevFocusRef.current = null;
      if (prev && prev.isConnected) {
        prev.focus();
      }
    };
  }, [product]);

  return (
    <AnimatePresence>
      {product && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-view-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D0303]/80 p-4 backdrop-blur-sm"
        >
          <motion.div
            ref={dialogRef}
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="glass-panel gold-halo relative grid w-full max-w-2xl overflow-hidden rounded-3xl md:grid-cols-2"
          >
            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label={t.collection.close}
              className="glass-pill absolute top-3.5 right-3.5 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full text-[#EAD9D0] hover:text-[#D6B876] cursor-pointer"
            >
              <X className="h-4.5 w-4.5" />
            </button>

            <div className="aspect-[4/5] w-full overflow-hidden bg-[#1A0707] md:aspect-auto">
              <img
                src={product.image}
                alt={product.name[lang]}
                width={750}
                height={1000}
                decoding="async"
                className="h-full w-full object-cover"
              />
            </div>

            <div className="flex flex-col justify-between p-6 sm:p-7">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D6B876]">
                  {t.categories[product.category]} · {product.code}
                </p>
                <h2
                  id="quick-view-title"
                  className="font-display mt-2 text-2xl font-semibold text-[#EAD9D0] sm:text-3xl leading-snug"
                >
                  {product.name[lang]}
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#CBB6AB]">
                  {product.description[lang]}
                </p>

                <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-[#D6B876]/18 pt-4 text-xs">
                  <div>
                    <dt className="text-[#CBB6AB]/75">{t.collection.codeLabel}</dt>
                    <dd className="mt-0.5 font-semibold text-[#EAD9D0]">{product.code}</dd>
                  </div>
                  <div>
                    <dt className="text-[#CBB6AB]/75">{t.collection.purityLabel}</dt>
                    <dd className="mt-0.5 font-semibold text-[#D6B876]">{product.purity}</dd>
                  </div>
                  <div>
                    <dt className="text-[#CBB6AB]/75">{t.collection.weightLabel}</dt>
                    <dd className="mt-0.5 font-semibold text-[#EAD9D0] font-numeric">
                      {product.approxWeightGrams.toFixed(1)} {t.rates.gramUnit}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#CBB6AB]/75">{t.collection.finishLabel}</dt>
                    <dd className="mt-0.5 font-semibold text-[#EAD9D0]">{product.finish[lang]}</dd>
                  </div>
                </dl>
              </div>

              <div className="mt-6 flex flex-col gap-2.5">
                <a
                  href={buildWhatsAppUrl(
                    whatsappNumber,
                    t.collection.productWaMsg(product.name[lang], product.code),
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-whatsapp w-full px-5 py-3 text-sm"
                >
                  <WhatsAppIcon className="h-4.5 w-4.5" />
                  <span>{t.collection.enquireWa}</span>
                </a>
                <button
                  type="button"
                  onClick={onClose}
                  className="btn-outline-gold w-full px-5 py-2.5 text-xs cursor-pointer"
                >
                  {t.collection.close}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
