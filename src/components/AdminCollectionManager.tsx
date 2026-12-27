import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { ImagePlus, Pencil, Plus, Star, Trash2, X } from 'lucide-react';
import { GlassCard } from './GlassCard';
import { api } from '../lib/api';
import { useLanguage } from '../lib/i18n';
import type { ProductCategory, ProductItem } from '../types';

interface AdminCollectionManagerProps {
  products: ProductItem[];
  onProductsChanged: (next: ProductItem[]) => void;
}

interface FormState {
  id: string | null;
  code: string;
  category: ProductCategory;
  nameEn: string;
  nameHi: string;
  purity: '24K' | '22K' | '20K' | '18K';
  approxWeightGrams: string;
  finishEn: string;
  finishHi: string;
  descriptionEn: string;
  descriptionHi: string;
  featured: boolean;
  existingImage: string;
  imageDataUrl: string | null;
}

const EMPTY_FORM: FormState = {
  id: null,
  code: '',
  category: 'necklaces',
  nameEn: '',
  nameHi: '',
  purity: '22K',
  approxWeightGrams: '',
  finishEn: '',
  finishHi: '',
  descriptionEn: '',
  descriptionHi: '',
  featured: true,
  existingImage: '',
  imageDataUrl: null,
};

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

export function AdminCollectionManager({
  products,
  onProductsChanged,
}: AdminCollectionManagerProps) {
  const { lang, t } = useLanguage();
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const openAdd = () => {
    setForm(EMPTY_FORM);
    setNotice(null);
    setFormOpen(true);
  };

  const openEdit = (p: ProductItem) => {
    setForm({
      id: p.id,
      code: p.code,
      category: p.category,
      nameEn: p.name.en,
      nameHi: p.name.hi,
      purity: p.purity,
      approxWeightGrams: String(p.approxWeightGrams),
      finishEn: p.finish.en,
      finishHi: p.finish.hi,
      descriptionEn: p.description.en,
      descriptionHi: p.description.hi,
      featured: p.featured,
      existingImage: p.image,
      imageDataUrl: null,
    });
    setNotice(null);
    setFormOpen(true);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      if (fileInputRef.current) fileInputRef.current.value = '';
      setNotice({ type: 'err', text: t.admin.invalidImage });
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      if (fileInputRef.current) fileInputRef.current.value = '';
      setNotice({ type: 'err', text: t.admin.imageTooLarge });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, imageDataUrl: reader.result as string }));
        setNotice(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setNotice(null);

    const weight = Number(form.approxWeightGrams);
    if (!form.code.trim() || !form.nameEn.trim() || !Number.isFinite(weight) || weight <= 0) {
      setNotice({ type: 'err', text: t.admin.productInvalid });
      return;
    }
    if (!form.id && !form.imageDataUrl && !form.existingImage.trim()) {
      setNotice({ type: 'err', text: t.admin.photoRequired });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        code: form.code.trim().toUpperCase(),
        category: form.category,
        name: { en: form.nameEn.trim(), hi: form.nameHi.trim() || form.nameEn.trim() },
        purity: form.purity,
        approxWeightGrams: weight,
        image: form.existingImage.trim() || undefined,
        imageDataUrl: form.imageDataUrl ?? undefined,
        featured: form.featured,
        finish: { en: form.finishEn.trim(), hi: form.finishHi.trim() || form.finishEn.trim() },
        description: {
          en: form.descriptionEn.trim(),
          hi: form.descriptionHi.trim() || form.descriptionEn.trim(),
        },
      };

      const res = form.id
        ? await api.adminUpdateProduct(form.id, payload)
        : await api.adminCreateProduct(payload);

      onProductsChanged(res.products);
      setFormOpen(false);
      setForm(EMPTY_FORM);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setNotice({
        type: 'ok',
        text: form.id ? t.admin.productUpdated : t.admin.productAdded,
      });
    } catch (err) {
      setNotice({ type: 'err', text: (err as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (product: ProductItem) => {
    if (!window.confirm(t.admin.confirmDelete(product.name[lang], product.code))) return;
    setDeletingId(product.id);
    setNotice(null);
    try {
      const res = await api.adminDeleteProduct(product.id);
      onProductsChanged(res.products);
      setNotice({ type: 'ok', text: t.admin.productDeleted });
    } catch (err) {
      setNotice({ type: 'err', text: (err as Error).message });
    } finally {
      setDeletingId(null);
    }
  };

  const previewSrc = form.imageDataUrl || form.existingImage;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-normal text-[#F4E9E3] sm:text-3xl">
            {t.admin.collectionTitle}
          </h2>
          <p className="mt-1 text-xs text-[#CBB6AB]">{t.admin.collectionSub}</p>
        </div>
        <button
          id="admin-add-piece-btn"
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 rounded-full bg-[#DFC17F] px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#1C0808] transition hover:bg-[#EAD19A] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>{t.admin.addPieceBtn}</span>
        </button>
      </div>

      {notice && (
        <div
          role={notice.type === 'err' ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            notice.type === 'ok'
              ? 'border-emerald-400/40 bg-emerald-500/12 text-emerald-200'
              : 'border-rose-400/40 bg-rose-500/12 text-rose-200'
          }`}
        >
          {notice.text}
        </div>
      )}

      {formOpen && (
        <GlassCard glow className="rounded-2xl p-6">
          <div className="flex items-center justify-between gap-3 border-b border-[#D6B876]/16 pb-4">
            <h3 className="font-display text-2xl font-normal text-[#F4E9E3]">
              {form.id ? t.admin.editPieceTitle : t.admin.newPieceTitle}
            </h3>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              aria-label={t.collection.close}
              className="glass-pill inline-flex h-8 w-8 items-center justify-center rounded-full text-[#CBB6AB] hover:text-[#DFC17F] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-5">
            {/* Photo Upload Row */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <div className="h-36 w-28 shrink-0 overflow-hidden border border-[#D6B876]/28 bg-[#0E0404] flex items-center justify-center">
                {previewSrc ? (
                  <img
                    src={previewSrc}
                    alt={form.nameEn || 'Preview'}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <ImagePlus className="h-7 w-7 text-[#D6B876]/50" />
                )}
              </div>

              <div className="flex-1 space-y-2.5">
                <label
                  htmlFor="product-photo-input"
                  className="block text-[11px] font-semibold uppercase tracking-[0.18em] text-[#DFC17F]"
                >
                  {t.admin.photoLabel}
                </label>
                <input
                  ref={fileInputRef}
                  id="product-photo-input"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="block w-full text-xs text-[#CBB6AB] file:mr-3 file:rounded-full file:border file:border-[#DFC17F]/45 file:bg-[#DFC17F]/12 file:px-4 file:py-1.5 file:text-xs file:font-medium file:text-[#DFC17F] hover:file:bg-[#DFC17F]/22 file:cursor-pointer"
                />
                <p className="text-[11px] text-[#CBB6AB]/70">{t.admin.photoHint}</p>
                <input
                  id="product-image-url-input"
                  type="text"
                  aria-label={t.admin.imageUrlLabel}
                  value={form.existingImage}
                  onChange={(e) => {
                    if (fileInputRef.current) fileInputRef.current.value = '';
                    setForm((f) => ({ ...f, existingImage: e.target.value, imageDataUrl: null }));
                  }}
                  placeholder={t.admin.imageUrlPlaceholder}
                  className="w-full rounded-xl border border-[#D6B876]/24 bg-[#140505]/75 px-3 py-2 text-xs text-[#EAD9D0] placeholder:text-[#CBB6AB]/40 focus:border-[#DFC17F] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <label className="block">
                <span className="text-[11px] font-medium text-[#CBB6AB]">{t.admin.codeField} *</span>
                <input
                  id="product-code-input"
                  type="text"
                  value={form.code}
                  onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
                  placeholder="BJ-NK-205"
                  required
                  className="mt-1.5 w-full rounded-xl border border-[#D6B876]/28 bg-[#140505]/80 px-3 py-2 text-sm text-[#EAD9D0] focus:border-[#DFC17F] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-[11px] font-medium text-[#CBB6AB]">{t.admin.categoryField} *</span>
                <select
                  id="product-category-input"
                  value={form.category}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, category: e.target.value as ProductCategory }))
                  }
                  className="mt-1.5 w-full rounded-xl border border-[#D6B876]/28 bg-[#140505]/95 px-3 py-2 text-sm text-[#EAD9D0] focus:border-[#DFC17F] focus:outline-none"
                >
                  <option value="rings">{t.categories.rings}</option>
                  <option value="necklaces">{t.categories.necklaces}</option>
                  <option value="earrings">{t.categories.earrings}</option>
                  <option value="bangles">{t.categories.bangles}</option>
                </select>
              </label>

              <label className="block">
                <span className="text-[11px] font-medium text-[#CBB6AB]">{t.admin.purityField} *</span>
                <select
                  id="product-purity-input"
                  value={form.purity}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      purity: e.target.value as '24K' | '22K' | '20K' | '18K',
                    }))
                  }
                  className="mt-1.5 w-full rounded-xl border border-[#D6B876]/28 bg-[#140505]/95 px-3 py-2 text-sm text-[#EAD9D0] focus:border-[#DFC17F] focus:outline-none"
                >
                  <option value="24K">24K (999)</option>
                  <option value="22K">22K (916)</option>
                  <option value="20K">20K (833)</option>
                  <option value="18K">18K (750)</option>
                </select>
              </label>

              <label className="block">
                <span className="text-[11px] font-medium text-[#CBB6AB]">{t.admin.weightField} *</span>
                <input
                  id="product-weight-input"
                  type="number"
                  step="0.01"
                  min="0.1"
                  value={form.approxWeightGrams}
                  onChange={(e) => setForm((f) => ({ ...f, approxWeightGrams: e.target.value }))}
                  placeholder="18.5"
                  required
                  className="mt-1.5 w-full rounded-xl border border-[#D6B876]/28 bg-[#140505]/80 px-3 py-2 text-sm text-[#EAD9D0] font-numeric focus:border-[#DFC17F] focus:outline-none"
                />
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-[11px] font-medium text-[#CBB6AB]">{t.admin.nameEnField} *</span>
                <input
                  id="product-name-en-input"
                  type="text"
                  value={form.nameEn}
                  onChange={(e) => setForm((f) => ({ ...f, nameEn: e.target.value }))}
                  required
                  className="mt-1.5 w-full rounded-xl border border-[#D6B876]/28 bg-[#140505]/80 px-3 py-2 text-sm text-[#EAD9D0] focus:border-[#DFC17F] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-medium text-[#CBB6AB]">{t.admin.nameHiField}</span>
                <input
                  id="product-name-hi-input"
                  type="text"
                  value={form.nameHi}
                  onChange={(e) => setForm((f) => ({ ...f, nameHi: e.target.value }))}
                  className="mt-1.5 w-full rounded-xl border border-[#D6B876]/28 bg-[#140505]/80 px-3 py-2 text-sm text-[#EAD9D0] focus:border-[#DFC17F] focus:outline-none"
                />
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-[11px] font-medium text-[#CBB6AB]">{t.admin.finishEnField}</span>
                <input
                  type="text"
                  value={form.finishEn}
                  onChange={(e) => setForm((f) => ({ ...f, finishEn: e.target.value }))}
                  placeholder="Antique Temple Matte"
                  className="mt-1.5 w-full rounded-xl border border-[#D6B876]/28 bg-[#140505]/80 px-3 py-2 text-sm text-[#EAD9D0] focus:border-[#DFC17F] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-medium text-[#CBB6AB]">{t.admin.finishHiField}</span>
                <input
                  type="text"
                  value={form.finishHi}
                  onChange={(e) => setForm((f) => ({ ...f, finishHi: e.target.value }))}
                  className="mt-1.5 w-full rounded-xl border border-[#D6B876]/28 bg-[#140505]/80 px-3 py-2 text-sm text-[#EAD9D0] focus:border-[#DFC17F] focus:outline-none"
                />
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-[11px] font-medium text-[#CBB6AB]">{t.admin.descEnField}</span>
                <textarea
                  rows={2}
                  value={form.descriptionEn}
                  onChange={(e) => setForm((f) => ({ ...f, descriptionEn: e.target.value }))}
                  className="mt-1.5 w-full resize-y rounded-xl border border-[#D6B876]/28 bg-[#140505]/80 px-3 py-2 text-sm text-[#EAD9D0] focus:border-[#DFC17F] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-medium text-[#CBB6AB]">{t.admin.descHiField}</span>
                <textarea
                  rows={2}
                  value={form.descriptionHi}
                  onChange={(e) => setForm((f) => ({ ...f, descriptionHi: e.target.value }))}
                  className="mt-1.5 w-full resize-y rounded-xl border border-[#D6B876]/28 bg-[#140505]/80 px-3 py-2 text-sm text-[#EAD9D0] focus:border-[#DFC17F] focus:outline-none"
                />
              </label>
            </div>

            <label className="inline-flex items-center gap-2.5 text-sm text-[#EAD9D0] cursor-pointer">
              <input
                type="checkbox"
                checked={form.featured}
                onChange={(e) => setForm((f) => ({ ...f, featured: e.target.checked }))}
                className="h-4 w-4 accent-[#DFC17F]"
              />
              <span>{t.admin.featuredToggle}</span>
            </label>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                id="product-save-btn"
                type="submit"
                disabled={saving}
                className="rounded-full bg-[#DFC17F] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#1C0808] transition hover:bg-[#EAD19A] disabled:opacity-60 cursor-pointer"
              >
                {saving ? t.admin.saving : t.admin.savePieceBtn}
              </button>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-full border border-[#EAD9D0]/24 px-5 py-2.5 text-xs text-[#EAD9D0] hover:border-[#DFC17F] cursor-pointer"
              >
                {t.admin.cancelBtn}
              </button>
            </div>
          </form>
        </GlassCard>
      )}

      {/* Existing Products Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((p) => (
          <GlassCard key={p.id} className="overflow-hidden rounded-2xl flex flex-col">
            <div className="relative aspect-[4/3] w-full bg-[#0E0404] overflow-hidden">
              <img
                src={p.image}
                alt={p.name[lang]}
                loading="lazy"
                className="h-full w-full object-cover"
              />
              {p.featured && (
                <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full border border-[#DFC17F]/50 bg-[#1C0808]/85 px-2.5 py-0.5 text-[10px] font-semibold text-[#DFC17F]">
                  <Star className="h-2.5 w-2.5 fill-[#DFC17F]" />
                  {t.admin.featuredBadge}
                </span>
              )}
            </div>

            <div className="p-4 flex flex-col flex-1 justify-between gap-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#DFC17F]">
                  {t.categories[p.category]} · {p.code}
                </p>
                <h3 className="font-display mt-1 text-lg font-normal text-[#F4E9E3]">
                  {p.name[lang]}
                </h3>
                <p className="mt-0.5 text-xs text-[#CBB6AB] font-numeric">
                  {p.purity} · {p.approxWeightGrams.toFixed(1)} {t.rates.gramUnit}
                </p>
              </div>

              <div className="flex items-center gap-2 border-t border-[#D6B876]/14 pt-3">
                <button
                  type="button"
                  onClick={() => openEdit(p)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[#DFC17F]/35 px-3 py-1.5 text-xs font-medium text-[#EAD9D0] hover:border-[#DFC17F] hover:text-[#DFC17F] cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>{t.admin.editBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(p)}
                  disabled={deletingId === p.id}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full border border-rose-400/35 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/15 disabled:opacity-50 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t.admin.deleteBtn}</span>
                </button>
              </div>
            </div>
          </GlassCard>
        ))}
      </div>
    </div>
  );
}
