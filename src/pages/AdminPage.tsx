import { useEffect, useState, type FormEvent } from 'react';
import { Lock, LogOut, RefreshCw, Save, ShieldCheck } from 'lucide-react';
import { AdminCollectionManager } from '../components/AdminCollectionManager';
import { GlassCard } from '../components/GlassCard';
import { PageMeta } from '../components/PageMeta';
import { api } from '../lib/api';
import { formatINR, formatUpdatedTime } from '../lib/format';
import { useLanguage } from '../lib/i18n';
import type { EnquiryEntry, FetchLogEntry, ProductItem, RateSettings, RatesSnapshot } from '../types';

interface AdminPageProps {
  onRatesChanged: (rates: RatesSnapshot) => void;
  onProductsChanged: (products: ProductItem[]) => void;
}

export function AdminPage({ onRatesChanged, onProductsChanged }: AdminPageProps) {
  const { lang, t } = useLanguage();
  const [activeTab, setActiveTab] = useState<'rates' | 'collection'>('rates');
  const [checking, setChecking] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [passwordConfigured, setPasswordConfigured] = useState(true);
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  const [dbConnected, setDbConnected] = useState(false);
  const [ibjaConfigured, setIbjaConfigured] = useState(false);
  const [ibjaEnv, setIbjaEnv] = useState('production');
  const [rates, setRates] = useState<RatesSnapshot | null>(null);
  const [logs, setLogs] = useState<FetchLogEntry[]>([]);
  const [enquiries, setEnquiries] = useState<EnquiryEntry[]>([]);
  const [adminProducts, setAdminProducts] = useState<ProductItem[]>([]);
  const [settings, setSettings] = useState<Omit<RateSettings, 'updated_at'>>({
    premium_24k_per_gram: 0,
    premium_22k_per_gram: 0,
    premium_18k_per_gram: 0,
    premium_silver_per_gram: 0,
    manual_override_enabled: false,
    manual_24k_per_gram: null,
    manual_22k_per_gram: null,
    manual_18k_per_gram: null,
    manual_silver_per_gram: null,
    manual_note: '',
  });

  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadSettings = async () => {
    const [data, prodData] = await Promise.all([
      api.adminGetSettings(),
      api.adminGetProducts().catch(() => ({ products: [] as ProductItem[] })),
    ]);
    setDbConnected(data.dbConnected);
    setIbjaConfigured(data.ibjaConfigured);
    setIbjaEnv(data.ibjaEnv);
    setRates(data.rates);
    setLogs(data.logs);
    setEnquiries(data.enquiries ?? []);
    setAdminProducts(prodData.products);
    onProductsChanged(prodData.products);
    setSettings({
      premium_24k_per_gram: data.settings.premium_24k_per_gram,
      premium_22k_per_gram: data.settings.premium_22k_per_gram,
      premium_18k_per_gram: data.settings.premium_18k_per_gram,
      premium_silver_per_gram: data.settings.premium_silver_per_gram,
      manual_override_enabled: data.settings.manual_override_enabled,
      manual_24k_per_gram: data.settings.manual_24k_per_gram,
      manual_22k_per_gram: data.settings.manual_22k_per_gram,
      manual_18k_per_gram: data.settings.manual_18k_per_gram,
      manual_silver_per_gram: data.settings.manual_silver_per_gram,
      manual_note: data.settings.manual_note ?? '',
    });
    onRatesChanged(data.rates);
  };

  useEffect(() => {
    api
      .adminStatus()
      .then(async (status) => {
        setPasswordConfigured(status.passwordConfigured);
        setAuthenticated(status.authenticated);
        if (status.authenticated) {
          await loadSettings();
        }
      })
      .catch(() => {
        setAuthenticated(false);
      })
      .finally(() => setChecking(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      await api.adminLogin(password);
      setAuthenticated(true);
      setPassword('');
      await loadSettings();
    } catch (err) {
      setAuthError((err as Error).message || t.admin.wrongPassword);
    }
  };

  const handleLogout = async () => {
    await api.adminLogout();
    setAuthenticated(false);
    setNotice(null);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const res = await api.adminUpdateSettings(settings);
      setRates(res.rates);
      onRatesChanged(res.rates);
      setNotice({ type: 'ok', text: t.admin.savedOk });
    } catch (err) {
      setNotice({ type: 'err', text: (err as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    setNotice(null);
    try {
      const res = await api.adminRefreshRates();
      setRates(res.rates);
      setLogs(res.logs);
      onRatesChanged(res.rates);
      setNotice({ type: res.ok ? 'ok' : 'err', text: res.message });
    } catch (err) {
      setNotice({ type: 'err', text: (err as Error).message });
    } finally {
      setRefreshing(false);
    }
  };

  if (checking) {
    return (
      <>
        <PageMeta title={t.admin.pageTitle} description={t.admin.subtitle} noIndex />
        <section className="mx-auto max-w-md px-4 py-20 text-center text-sm text-[#CBB6AB]">
          {t.admin.loading}
        </section>
      </>
    );
  }

  if (!authenticated) {
    return (
      <>
        <PageMeta title={t.admin.pageTitle} description={t.admin.subtitle} noIndex />
        <section className="mx-auto max-w-md px-4 py-16">
          <GlassCard glow className="p-7">
            <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-[#D6B876]/35 bg-[#D6B876]/12 text-[#D6B876]">
              <Lock className="h-5 w-5" />
            </div>
            <h1 className="font-display mt-4 text-3xl font-semibold text-[#EAD9D0]">
              {t.admin.heading}
            </h1>
            <p className="mt-2 text-sm text-[#CBB6AB]">{t.admin.subtitle}</p>

            {!passwordConfigured && (
              <p className="mt-4 rounded-xl border border-amber-400/35 bg-amber-500/12 p-3 text-xs text-amber-200">
                {t.admin.unconfigured}
              </p>
            )}

            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-xs font-semibold uppercase tracking-[0.18em] text-[#D6B876]"
                >
                  {t.admin.passwordLabel}
                </label>
                <input
                  id="admin-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  className="mt-2 w-full rounded-xl border border-[#D6B876]/30 bg-[#1C0808]/80 px-4 py-3 text-sm text-[#EAD9D0] focus:border-[#D6B876] focus:outline-none"
                />
              </div>
              {authError && (
                <p role="alert" className="text-xs text-rose-300">
                  {authError}
                </p>
              )}
              <button type="submit" className="btn-gold w-full px-5 py-3 text-sm cursor-pointer">
                <ShieldCheck className="h-4 w-4" />
                <span>{t.admin.loginBtn}</span>
              </button>
            </form>
          </GlassCard>
        </section>
      </>
    );
  }

  return (
    <>
      <PageMeta title={t.admin.pageTitle} description={t.admin.subtitle} noIndex />
      <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14 space-y-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-semibold text-[#EAD9D0] sm:text-4xl">
              {t.admin.heading}
            </h1>
            <p className="mt-1.5 text-sm text-[#CBB6AB]">{t.admin.subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="btn-outline-gold px-4 py-2 text-xs cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-[#D6B876] ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? t.admin.refreshing : t.admin.refreshBtn}</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="btn-outline-gold px-4 py-2 text-xs cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{t.admin.logoutBtn}</span>
            </button>
          </div>
        </div>

        {/* Status overview */}
        <div className="grid gap-4 sm:grid-cols-3">
          <GlassCard className="p-4">
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#D6B876]">{t.admin.dbStatus}</p>
            <p className="mt-1 text-sm font-semibold text-[#EAD9D0]">
              {dbConnected ? t.admin.dbConnected : t.admin.dbMemory}
            </p>
          </GlassCard>
          <GlassCard className="p-4">
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#D6B876]">{t.admin.ibjaStatus}</p>
            <p className="mt-1 text-sm font-semibold text-[#EAD9D0]">
              {ibjaConfigured ? `${t.admin.ibjaSet} (${ibjaEnv})` : t.admin.ibjaUnset}
            </p>
          </GlassCard>
          <GlassCard className="p-4">
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#D6B876]">{t.admin.activeRateLabel}</p>
            <p className="mt-1 text-sm font-semibold text-[#EAD9D0] font-numeric">
              {formatINR(rates?.gold22kPerGram)} ·{' '}
              {rates?.source === 'LIVE_SPOT' ? t.rates.sourceLive : rates?.source === 'SAMPLE' ? t.rates.sourceSample : rates?.source === 'MANUAL' ? t.rates.sourceManual : rates?.source ?? '—'}
            </p>
            {rates && (
              <p className="mt-1 text-[11px] text-[#CBB6AB]/88 font-numeric">
                24K {formatINR(rates.gold24kPerGram)} · 20K {formatINR(rates.gold20kPerGram)} · 18K{' '}
                {formatINR(rates.gold18kPerGram)} · {t.rates.labelSilver}{' '}
                {formatINR(rates.silverPerGram, 2)}
              </p>
            )}
            {(rates?.usdToInr || rates?.providerDetail || rates?.marketUpdatedAt || rates?.lastUpdated) && (
              <p className="mt-1 text-[11px] text-[#CBB6AB]/80 font-numeric leading-snug">
                {[
                  rates?.usdToInr ? `USD/INR ${rates.usdToInr}` : '',
                  rates?.providerDetail ?? '',
                  rates?.marketUpdatedAt || rates?.lastUpdated
                    ? formatUpdatedTime(rates.marketUpdatedAt ?? rates.lastUpdated ?? null, lang)
                    : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            )}
          </GlassCard>
        </div>

        {/* Section Tabs */}
        <div className="flex flex-wrap items-center gap-2.5" role="tablist" aria-label={t.admin.tabsAria}>
          <button
            id="admin-tab-rates"
            type="button"
            role="tab"
            aria-selected={activeTab === 'rates'}
            onClick={() => setActiveTab('rates')}
            className={`rounded-full px-5 py-2 text-xs font-semibold uppercase tracking-[0.16em] transition cursor-pointer ${
              activeTab === 'rates'
                ? 'bg-[#DFC17F] text-[#1C0808]'
                : 'border border-[#EAD9D0]/22 text-[#EAD9D0]/85 hover:border-[#DFC17F]'
            }`}
          >
            {t.admin.tabRates}
          </button>
          <button
            id="admin-tab-collection"
            type="button"
            role="tab"
            aria-selected={activeTab === 'collection'}
            onClick={() => setActiveTab('collection')}
            className={`rounded-full px-5 py-2 text-xs font-semibold uppercase tracking-[0.16em] transition cursor-pointer ${
              activeTab === 'collection'
                ? 'bg-[#DFC17F] text-[#1C0808]'
                : 'border border-[#EAD9D0]/22 text-[#EAD9D0]/85 hover:border-[#DFC17F]'
            }`}
          >
            {t.admin.tabCollection} ({adminProducts.length})
          </button>
        </div>

        {activeTab === 'collection' ? (
          <AdminCollectionManager
            products={adminProducts}
            onProductsChanged={(next) => {
              setAdminProducts(next);
              onProductsChanged(next);
            }}
          />
        ) : (
          <>
        {notice && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-3 text-xs font-medium ${
              notice.type === 'ok'
                ? 'border-emerald-400/40 bg-emerald-500/12 text-emerald-200'
                : 'border-rose-400/40 bg-rose-500/12 text-rose-200'
            }`}
          >
            {notice.text}
          </div>
        )}

        {/* Settings Form */}
        <form onSubmit={handleSave}>
          <GlassCard className="p-6 space-y-6">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#EAD9D0]">
                {t.admin.premiumsTitle}
              </h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {(
                  [
                    ['premium_24k_per_gram', '24K (999)'],
                    ['premium_22k_per_gram', '22K (916)'],
                    ['premium_18k_per_gram', '18K (750)'],
                    ['premium_silver_per_gram', t.admin.silverLabel],
                  ] as const
                ).map(([field, label]) => (
                  <label key={field} className="block">
                    <span className="text-xs font-medium text-[#CBB6AB]">{label}</span>
                    <input
                      type="number"
                      step="1"
                      value={settings[field]}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, [field]: Number(e.target.value) || 0 }))
                      }
                      className="mt-1.5 w-full rounded-xl border border-[#D6B876]/28 bg-[#1C0808]/80 px-3 py-2.5 text-sm text-[#EAD9D0] focus:border-[#D6B876] focus:outline-none"
                    />
                  </label>
                ))}
              </div>
            </div>

            <div className="gold-divider" />

            <div>
              <h2 className="font-display text-2xl font-semibold text-[#EAD9D0]">
                {t.admin.overrideTitle}
              </h2>
              <label className="mt-3 flex items-center gap-3 text-sm text-[#EAD9D0] cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.manual_override_enabled}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, manual_override_enabled: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[#D6B876]"
                />
                <span>{t.admin.overrideToggle}</span>
              </label>

              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {(
                  [
                    ['manual_24k_per_gram', `24K ${t.rates.perGram} (₹)`],
                    ['manual_22k_per_gram', `22K ${t.rates.perGram} (₹)`],
                    ['manual_18k_per_gram', `18K ${t.rates.perGram} (₹)`],
                    ['manual_silver_per_gram', t.admin.silverManualLabel],
                  ] as const
                ).map(([field, label]) => (
                  <label key={field} className="block">
                    <span className="text-xs font-medium text-[#CBB6AB]">{label}</span>
                    <input
                      type="number"
                      step="0.01"
                      value={settings[field] ?? ''}
                      onChange={(e) =>
                        setSettings((s) => ({
                          ...s,
                          [field]: e.target.value === '' ? null : Number(e.target.value),
                        }))
                      }
                      disabled={!settings.manual_override_enabled}
                      className="mt-1.5 w-full rounded-xl border border-[#D6B876]/28 bg-[#1C0808]/80 px-3 py-2.5 text-sm text-[#EAD9D0] disabled:opacity-45 focus:border-[#D6B876] focus:outline-none"
                    />
                  </label>
                ))}
              </div>

              <label htmlFor="manual-note-input" className="sr-only">
                {t.admin.noteLabel}
              </label>
              <input
                id="manual-note-input"
                type="text"
                value={settings.manual_note ?? ''}
                onChange={(e) => setSettings((s) => ({ ...s, manual_note: e.target.value }))}
                placeholder={t.admin.notePlaceholder}
                className="mt-4 w-full rounded-xl border border-[#D6B876]/28 bg-[#1C0808]/80 px-3.5 py-2.5 text-sm text-[#EAD9D0] placeholder:text-[#CBB6AB]/45 focus:border-[#D6B876] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="btn-gold px-6 py-3 text-sm cursor-pointer disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              <span>{saving ? t.admin.saving : t.admin.saveBtn}</span>
            </button>
          </GlassCard>
        </form>

        {/* Fetch Logs */}
        <GlassCard className="p-6">
          <h2 className="font-display text-2xl font-semibold text-[#EAD9D0]">
            {t.admin.logsTitle}
          </h2>
          {logs.length === 0 ? (
            <p className="mt-3 text-sm text-[#CBB6AB]">{t.admin.noLogs}</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-xs">
                <thead className="border-b border-[#D6B876]/20 text-[#D6B876]">
                  <tr>
                    <th className="py-2 pr-4 font-semibold">{t.admin.colTime}</th>
                    <th className="py-2 pr-4 font-semibold">{t.admin.colTrigger}</th>
                    <th className="py-2 pr-4 font-semibold">{t.admin.colStatus}</th>
                    <th className="py-2 pr-4 font-semibold">{t.admin.colSaved}</th>
                    <th className="py-2 font-semibold">{t.admin.colMessage}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D6B876]/10 text-[#EAD9D0]/85">
                  {logs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2.5 pr-4 whitespace-nowrap">
                        {formatUpdatedTime(log.created_at, lang)}
                      </td>
                      <td className="py-2.5 pr-4 whitespace-nowrap">{log.trigger_source}</td>
                      <td className="py-2.5 pr-4 whitespace-nowrap uppercase font-semibold">
                        {log.status}
                      </td>
                      <td className="py-2.5 pr-4 tabular-nums">{log.records_saved}</td>
                      <td className="py-2.5 text-[#CBB6AB]">{log.message ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </GlassCard>

        {/* Customer Enquiries */}
        <GlassCard className="p-6">
          <h2 className="font-display text-2xl font-semibold text-[#EAD9D0]">
            {t.admin.enquiriesTitle}
          </h2>
          {enquiries.length === 0 ? (
            <p className="mt-3 text-sm text-[#CBB6AB]">{t.admin.noEnquiries}</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[620px] text-left text-xs">
                <thead className="border-b border-[#D6B876]/20 text-[#D6B876]">
                  <tr>
                    <th className="py-2 pr-4 font-semibold">{t.admin.colTime}</th>
                    <th className="py-2 pr-4 font-semibold">{t.admin.colName}</th>
                    <th className="py-2 pr-4 font-semibold">{t.admin.colContact}</th>
                    <th className="py-2 pr-4 font-semibold">{t.admin.colTopic}</th>
                    <th className="py-2 font-semibold">{t.admin.colMessage}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D6B876]/10 text-[#EAD9D0]/85">
                  {enquiries.map((item) => (
                    <tr key={item.id}>
                      <td className="py-2.5 pr-4 whitespace-nowrap">
                        {formatUpdatedTime(item.created_at, lang)}
                      </td>
                      <td className="py-2.5 pr-4 whitespace-nowrap font-medium">{item.name}</td>
                      <td className="py-2.5 pr-4 whitespace-nowrap font-numeric">{item.contact}</td>
                      <td className="py-2.5 pr-4 whitespace-nowrap text-[#CBB6AB]">
                        {item.topic ?? '—'}
                      </td>
                      <td className="py-2.5 text-[#CBB6AB]">{item.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </GlassCard>
          </>
        )}
      </section>
    </>
  );
}
