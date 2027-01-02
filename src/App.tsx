import {
  Activity,
  Bell,
  CloudSun,
  Info,
  Loader2,
  MapPin,
  Plus,
  Search,
  ShieldAlert,
  WifiOff,
} from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { ItalyAlertMap } from './components/ItalyAlertMap';
import { OverviewView } from './components/OverviewView';
import { PWAInstallButton } from './components/PWAInstallButton';

const MunicipalitySearchModal = lazy(() =>
  import('./components/MunicipalitySearchModal').then((m) => ({
    default: m.MunicipalitySearchModal,
  }))
);

const EarthquakesView = lazy(() =>
  import('./components/EarthquakesView').then((m) => ({ default: m.EarthquakesView }))
);
const InfoView = lazy(() =>
  import('./components/InfoView').then((m) => ({ default: m.InfoView }))
);
const MunicipalitiesView = lazy(() =>
  import('./components/MunicipalitiesView').then((m) => ({ default: m.MunicipalitiesView }))
);
const NationalAlertsView = lazy(() =>
  import('./components/NationalAlertsView').then((m) => ({ default: m.NationalAlertsView }))
);
const NotificationsView = lazy(() =>
  import('./components/NotificationsView').then((m) => ({ default: m.NotificationsView }))
);
import { QUICK_CITIES } from './data/regions';
import { useNotifications } from './hooks/useNotifications';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import type {
  MunicipalityStatusResponse,
  NationalAlertsResponse,
  SavedMunicipality,
  SearchMunicipalityResult,
} from './types';

type ActiveTab = 'panoramica' | 'allerte' | 'terremoti' | 'comuni' | 'notifiche' | 'info';
type ThemeMode = 'system' | 'light' | 'dark';

const MUNICIPALITIES_KEY = 'allerta_comune_saved_v1';
const ACTIVE_ID_KEY = 'allerta_comune_active_id_v1';
const THEME_KEY = 'allerta_comune_theme_v1';
const STATUS_CACHE_KEY = 'allerta_comune_status_cache_v1';
const NATIONAL_CACHE_KEY = 'allerta_comune_national_cache_v1';

function loadSavedMunicipalities(): SavedMunicipality[] {
  try {
    const raw = localStorage.getItem(MUNICIPALITIES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadCachedStatusMap(): Record<string, MunicipalityStatusResponse> {
  try {
    const raw = localStorage.getItem(STATUS_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, MunicipalityStatusResponse>) : {};
  } catch {
    return {};
  }
}

function loadCachedNationalData(): NationalAlertsResponse | null {
  try {
    const raw = localStorage.getItem(NATIONAL_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as NationalAlertsResponse;
    return parsed && parsed.bulletin ? parsed : null;
  } catch {
    return null;
  }
}

const VALID_TABS: ReadonlySet<ActiveTab> = new Set([
  'panoramica',
  'allerte',
  'terremoti',
  'comuni',
  'notifiche',
  'info',
]);

function getInitialTab(): ActiveTab {
  try {
    const t = new URLSearchParams(window.location.search).get('tab') as ActiveTab | null;
    return t && VALID_TABS.has(t) ? t : 'panoramica';
  } catch {
    return 'panoramica';
  }
}

export default function App() {
  const isOnline = useOnlineStatus();
  const [tab, setTab] = useState<ActiveTab>(getInitialTab);
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY) as ThemeMode | null;
      return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'system';
    } catch {
      return 'system';
    }
  });

  const [municipalities, setMunicipalities] = useState<SavedMunicipality[]>(loadSavedMunicipalities);
  const [activeId, setActiveId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(ACTIVE_ID_KEY);
    } catch {
      return null;
    }
  });

  const [statusMap, setStatusMap] = useState<Record<string, MunicipalityStatusResponse>>(
    loadCachedStatusMap
  );
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const [nationalData, setNationalData] = useState<NationalAlertsResponse | null>(
    loadCachedNationalData
  );
  const [loadingNational, setLoadingNational] = useState(false);
  const [nationalError, setNationalError] = useState<string | null>(null);

  const [searchOpen, setSearchOpen] = useState(false);

  // Inline hero search (first run)
  const [heroQuery, setHeroQuery] = useState('');
  const [heroResults, setHeroResults] = useState<SearchMunicipalityResult[]>([]);
  const [heroLoading, setHeroLoading] = useState(false);

  const {
    isSupported: notifSupported,
    permission: notifPermission,
    pushActive,
    settings: notifSettings,
    log: notifLog,
    requestPermissionAndEnable,
    disableNotifications,
    syncPushSubscription,
    updateSettings,
    clearLog,
    sendTestNotification,
    evaluateStatusForNotifications,
  } = useNotifications();

  // Theme application synced with Tailwind v4 @custom-variant dark
  useEffect(() => {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore
    }
    const root = document.documentElement;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');

    const apply = () => {
      const shouldBeDark = theme === 'dark' || (theme === 'system' && mq.matches);
      root.classList.toggle('dark', shouldBeDark);
    };
    apply();
    if (theme === 'system') {
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [theme]);

  // Persist saved municipalities
  useEffect(() => {
    try {
      localStorage.setItem(MUNICIPALITIES_KEY, JSON.stringify(municipalities));
    } catch {
      // Ignore
    }
  }, [municipalities]);

  useEffect(() => {
    try {
      if (activeId) localStorage.setItem(ACTIVE_ID_KEY, activeId);
      else localStorage.removeItem(ACTIVE_ID_KEY);
    } catch {
      // Ignore
    }
  }, [activeId]);

  // Persist last fetched screen data so cold opens render immediately (SWR)
  useEffect(() => {
    try {
      if (Object.keys(statusMap).length > 0) {
        localStorage.setItem(STATUS_CACHE_KEY, JSON.stringify(statusMap));
      } else {
        localStorage.removeItem(STATUS_CACHE_KEY);
      }
    } catch {
      // Ignore quota errors
    }
  }, [statusMap]);

  useEffect(() => {
    try {
      if (nationalData) {
        localStorage.setItem(NATIONAL_CACHE_KEY, JSON.stringify(nationalData));
      }
    } catch {
      // Ignore quota errors
    }
  }, [nationalData]);

  // Keep server-side Web Push subscription synced whenever cities or notification prefs change
  useEffect(() => {
    if (!pushActive || !notifSettings.enabled || notifPermission !== 'granted') return;
    const timer = setTimeout(() => {
      syncPushSubscription(municipalities).catch(() => {});
    }, 600);
    return () => clearTimeout(timer);
  }, [
    pushActive,
    notifSettings.enabled,
    notifSettings.minLevel,
    notifSettings.notifyMeteoAlarm,
    notifSettings.soundEnabled,
    notifPermission,
    municipalities,
    syncPushSubscription,
  ]);

  const activeMunicipality =
    municipalities.find((m) => m.id === activeId) ?? municipalities[0] ?? null;

  const fetchMunicipalityStatus = useCallback(
    async (m: SavedMunicipality, forceRefresh = false) => {
      const params = new URLSearchParams({
        name: m.name,
        region: m.region,
        lat: String(m.lat),
        lon: String(m.lon),
      });
      if (forceRefresh) params.set('refresh', '1');

      const res = await fetch(`/api/alerts/comune?${params.toString()}`);
      const data = (await res.json()) as MunicipalityStatusResponse & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Impossibile recuperare meteo e allerte.');
      }
      setStatusMap((prev) => ({ ...prev, [m.id]: data }));
      await evaluateStatusForNotifications(data);
      return data;
    },
    [evaluateStatusForNotifications]
  );

  const loadActiveStatus = useCallback(
    async (forceRefresh = false) => {
      if (!activeMunicipality) return;
      setLoadingStatus(true);
      setStatusError(null);
      try {
        await fetchMunicipalityStatus(activeMunicipality, forceRefresh);
      } catch (e) {
        setStatusError((e as Error).message);
      } finally {
        setLoadingStatus(false);
      }
    },
    [activeMunicipality, fetchMunicipalityStatus]
  );

  const loadNationalAlerts = useCallback(async (forceRefresh = false) => {
    setLoadingNational(true);
    setNationalError(null);
    try {
      const res = await fetch(`/api/alerts/national${forceRefresh ? '?refresh=1' : ''}`);
      const data = (await res.json()) as NationalAlertsResponse & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Impossibile recuperare le allerte nazionali.');
      }
      setNationalData(data);
    } catch (e) {
      setNationalError((e as Error).message);
    } finally {
      setLoadingNational(false);
    }
  }, []);

  // Load status whenever active municipality changes
  useEffect(() => {
    if (activeMunicipality) {
      loadActiveStatus(false);
    }
  }, [activeMunicipality?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Prefetch secondary municipalities when opening "Comuni" tab
  useEffect(() => {
    if (tab === 'comuni' && municipalities.length > 0) {
      municipalities.forEach((m) => {
        if (!statusMap[m.id]) {
          fetchMunicipalityStatus(m, false).catch(() => {});
        }
      });
    }
  }, [tab, municipalities]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load national alerts when switching to "Allerte" tab
  useEffect(() => {
    if (tab === 'allerte' && !nationalData && !loadingNational) {
      loadNationalAlerts(false);
    }
  }, [tab, nationalData, loadingNational, loadNationalAlerts]);

  // Refresh when returning from background if cached data is older than 2 minutes
  useEffect(() => {
    if (!activeMunicipality) return;
    const onVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      const cur = statusMap[activeMunicipality.id];
      const ageMs = cur?.fetchedAt ? Date.now() - new Date(cur.fetchedAt).getTime() : Infinity;
      if (ageMs > 2 * 60 * 1000) {
        loadActiveStatus(false);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [activeMunicipality, statusMap, loadActiveStatus]);

  // Periodic background alert check while app is open
  useEffect(() => {
    if (!municipalities.length) return;
    const ms = Math.max(5, notifSettings.checkIntervalMinutes) * 60 * 1000;
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      municipalities.forEach((m) => {
        fetchMunicipalityStatus(m, true).catch(() => {});
      });
    }, ms);
    return () => clearInterval(timer);
  }, [municipalities, notifSettings.checkIntervalMinutes, fetchMunicipalityStatus]);

  // Inline hero search debounce
  useEffect(() => {
    if (municipalities.length > 0) return;
    const trimmed = heroQuery.trim();
    if (trimmed.length < 2) {
      setHeroResults([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setHeroLoading(true);
      try {
        const res = await fetch(`/api/comuni/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        const data = (await res.json()) as { results?: SearchMunicipalityResult[] };
        setHeroResults(data.results || []);
      } catch {
        // Ignore aborts
      } finally {
        setHeroLoading(false);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [heroQuery, municipalities.length]);

  const handleAddMunicipality = (saved: SavedMunicipality) => {
    setMunicipalities((prev) => {
      if (prev.some((item) => item.id === saved.id)) return prev;
      return [...prev, saved];
    });
    setActiveId(saved.id);
    setTab('panoramica');
  };

  const handleDeleteMunicipality = (id: string) => {
    setMunicipalities((prev) => {
      const next = prev.filter((m) => m.id !== id);
      if (activeId === id) {
        setActiveId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const openSearch = () => {
    setSearchOpen(true);
  };

  const navItems: Array<{ id: ActiveTab; label: string; mobileLabel: string; icon: typeof CloudSun }> = [
    { id: 'panoramica', label: 'Panoramica', mobileLabel: 'Home', icon: CloudSun },
    { id: 'allerte', label: 'Allerte', mobileLabel: 'Allerte', icon: ShieldAlert },
    { id: 'terremoti', label: 'Terremoti', mobileLabel: 'Sismi', icon: Activity },
    { id: 'comuni', label: 'Comuni', mobileLabel: 'Comuni', icon: MapPin },
    { id: 'notifiche', label: 'Avvisi', mobileLabel: 'Avvisi', icon: Bell },
    { id: 'info', label: 'Info', mobileLabel: 'Info', icon: Info },
  ];

  const activeStatus = activeMunicipality ? statusMap[activeMunicipality.id] ?? null : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FA] dark:bg-[#0B111A] text-slate-900 dark:text-slate-100">
      {/* Top Bar Contract: 3 zones on desktop, compact 1-row on mobile */}
      <header className="sticky top-0 z-30 h-14 md:h-16 bg-white/92 dark:bg-[#131B26]/92 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 pt-safe">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setTab('panoramica')}
            className="inline-flex items-center gap-2 font-display text-[15px] sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <img
              src="/pwa-192x192.png"
              alt=""
              className="w-8 h-8 rounded-[9px] shrink-0 shadow-sm object-cover"
            />
            <span className="truncate max-w-[180px] sm:max-w-none">Italia Meteo Allerta Live</span>
          </button>

          <nav
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300"
            aria-label="Navigazione principale"
          >
            {navItems.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                    active
                      ? 'text-[#0B4F8C] dark:text-sky-400 border-[#0B4F8C] dark:border-sky-400'
                      : 'border-transparent hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <div className="md:hidden">
              <PWAInstallButton compact />
            </div>
            <button
              type="button"
              onClick={openSearch}
              className="hidden md:inline-flex min-h-[40px] px-4 items-center gap-2 rounded-lg bg-[#0B4F8C] text-white text-sm font-medium hover:bg-[#083D6D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Aggiungi comune</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-8 md:pb-10">
        {municipalities.length === 0 && tab === 'panoramica' ? (
          /* First-time onboarding screen */
          <div className="space-y-8">
            <section className="relative rounded-3xl border border-sky-900/30 dark:border-sky-500/25 bg-gradient-to-br from-[#07264A] via-[#0B4F8C] to-[#0E7490] shadow-[0_22px_50px_-24px_rgba(7,38,74,0.65)]">
              <div className="absolute inset-0 overflow-hidden rounded-3xl pointer-events-none" aria-hidden="true">
                <div
                  className="absolute inset-0"
                  style={{
                    backgroundImage:
                      'radial-gradient(640px 360px at 85% 22%, rgba(56, 189, 248, 0.28), transparent 70%), radial-gradient(500px 300px at 10% 90%, rgba(74, 222, 128, 0.14), transparent 70%)',
                  }}
                />
              </div>

              <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center p-6 sm:p-10">
                <div className="lg:col-span-7 min-w-0">
                  <p className="text-xs sm:text-sm font-semibold text-amber-200 tracking-wide">
                    App indipendente e NON UFFICIALE. Non sostituisce gli enti preposti.
                  </p>
                  <h1 className="mt-2.5 text-3xl sm:text-4xl lg:text-[2.6rem] font-bold tracking-tight text-white leading-[1.12] text-balance">
                    Previsioni meteo e allerte per il tuo Comune.
                  </h1>
                  <p className="mt-3.5 text-sm sm:text-base text-sky-100/90 leading-relaxed max-w-xl">
                    Inserisci un comune italiano per visualizzare la mappa della tua regione colorata in base all’allerta attiva, consultare i bollettini e ricevere notifiche push.
                  </p>

                  <div className="mt-6 flex flex-col sm:flex-row sm:items-center gap-3 max-w-xl">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="search"
                        value={heroQuery}
                        onChange={(e) => setHeroQuery(e.target.value)}
                        placeholder="Cerca il tuo comune (es. Bologna, Roma, Napoli...)"
                        className="w-full min-h-[48px] pl-10 pr-4 rounded-xl bg-white text-slate-900 placeholder:text-slate-500 text-sm shadow-lg focus:outline-none focus:ring-2 focus:ring-sky-300"
                      />

                      {(heroLoading || heroResults.length > 0) && heroQuery.trim().length >= 2 && (
                        <div className="absolute left-0 right-0 mt-2 rounded-xl bg-white dark:bg-[#131B26] border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden z-30 max-h-64 overflow-y-auto">
                          {heroLoading ? (
                            <div className="p-4 flex items-center gap-2 text-sm text-slate-500">
                              <Loader2 className="w-4 h-4 animate-spin" />
                              <span>Ricerca in corso...</span>
                            </div>
                          ) : (
                            heroResults.map((item, idx) => (
                              <button
                                key={`${item.name}-${idx}`}
                                type="button"
                                onClick={() =>
                                  handleAddMunicipality({
                                    id: `${item.name.toLowerCase().replace(/\s+/g, '-')}-${item.lat.toFixed(2)}-${item.lon.toFixed(2)}`,
                                    name: item.name,
                                    province: item.province,
                                    region: item.region,
                                    lat: item.lat,
                                    lon: item.lon,
                                    elevation: item.elevation,
                                    dpcZone: item.dpcZone,
                                    addedAt: new Date().toISOString(),
                                  })
                                }
                                className="w-full min-h-[52px] px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800 border-b border-slate-100 dark:border-slate-800 last:border-b-0 cursor-pointer"
                              >
                                <div>
                                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                    {item.name}
                                  </p>
                                  <p className="text-xs text-slate-500 dark:text-slate-400">
                                    {[item.province, item.region].filter(Boolean).join(' · ')}
                                    {item.dpcZone ? ` · ${item.dpcZone}` : ''}
                                  </p>
                                </div>
                                <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                              </button>
                            ))
                          )}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={openSearch}
                      className="min-h-[48px] px-5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/30 backdrop-blur-sm text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    >
                      Elenco comuni
                    </button>
                  </div>
                </div>

                {/* Live Italy alert map preview */}
                <div className="lg:col-span-5 flex flex-col items-center">
                  <div className="w-full max-w-[340px] rounded-2xl bg-slate-950/24 border border-white/15 backdrop-blur-sm p-4">
                    <p className="text-xs font-medium text-sky-100/90 mb-2 text-center">
                      Criticità in tempo reale in Italia (oggi)
                    </p>
                    <ItalyAlertMap day="today" onDarkSurface />
                  </div>
                </div>
              </div>
            </section>

            {/* Quick pick cities */}
            <section>
              <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3">
                Oppure seleziona rapidamente una città
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {QUICK_CITIES.map((city) => (
                  <button
                    key={city.name}
                    type="button"
                    onClick={() =>
                      handleAddMunicipality({
                        id: `${city.name.toLowerCase()}-${city.lat.toFixed(2)}-${city.lon.toFixed(2)}`,
                        name: city.name,
                        province: city.province,
                        region: city.region,
                        lat: city.lat,
                        lon: city.lon,
                        addedAt: new Date().toISOString(),
                      })
                    }
                    className="min-h-[64px] px-4 py-3 text-left rounded-2xl bg-white dark:bg-[#131B26] border border-slate-200/90 dark:border-slate-800 hover:border-[#0B4F8C] dark:hover:border-sky-400 hover:-translate-y-0.5 transition-all cursor-pointer civic-card"
                  >
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {city.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{city.region}</p>
                  </button>
                ))}
              </div>
            </section>
          </div>
        ) : tab === 'panoramica' && activeMunicipality ? (
          <OverviewView
            municipalities={municipalities}
            activeMunicipality={activeMunicipality}
            status={activeStatus}
            loading={loadingStatus}
            error={statusError}
            onSelectMunicipality={(id) => setActiveId(id)}
            onRefresh={() => loadActiveStatus(true)}
            onOpenSearch={openSearch}
          />
        ) : (
          <Suspense
            fallback={
              <div className="py-16 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Loader2 className="w-4 h-4 animate-spin text-[#0B4F8C] dark:text-sky-400" />
                <span>Caricamento sezione...</span>
              </div>
            }
          >
            {tab === 'allerte' ? (
              <NationalAlertsView
                data={nationalData}
                loading={loadingNational}
                error={nationalError}
                onRefresh={() => loadNationalAlerts(true)}
              />
            ) : tab === 'terremoti' ? (
              <EarthquakesView activeMunicipality={activeMunicipality} />
            ) : tab === 'comuni' ? (
              <MunicipalitiesView
                municipalities={municipalities}
                activeId={activeMunicipality?.id ?? null}
                statusMap={statusMap}
                onSelect={(id) => {
                  setActiveId(id);
                  setTab('panoramica');
                }}
                onDelete={handleDeleteMunicipality}
                onOpenSearch={openSearch}
              />
            ) : tab === 'info' ? (
              <InfoView activeMunicipality={activeMunicipality} activeStatus={activeStatus} />
            ) : (
              <NotificationsView
                isSupported={notifSupported}
                permission={notifPermission}
                pushActive={pushActive}
                settings={notifSettings}
                log={notifLog}
                activeMunicipalityName={activeMunicipality?.name}
                theme={theme}
                onThemeChange={setTheme}
                onRequestPermission={() => requestPermissionAndEnable(municipalities)}
                onDisable={disableNotifications}
                onUpdateSettings={updateSettings}
                onSendTest={() => sendTestNotification(activeMunicipality?.name)}
                onClearLog={clearLog}
              />
            )}
          </Suspense>
        )}
      </main>

      {/* Responsive disclaimer and credit footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-[#131B26]/50 pt-6 pb-24 md:pb-7 mt-4">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
            <div className="max-w-3xl space-y-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              <p className="font-semibold text-slate-800 dark:text-slate-200">
                Limitazione di responsabilità
              </p>
              <p>
                Questa applicazione non è uno strumento istituzionale e non sostituisce in alcun modo i canali ufficiali del Sistema Nazionale di Protezione Civile. Le informazioni e le notifiche hanno esclusivamente scopo di ausilio informativo e possono subire ritardi, interruzioni o inesattezze dovute a fonti esterne o alla connessione di rete: per decisioni, avvisi vincolanti e norme di comportamento fai sempre riferimento ai{' '}
                <a
                  href="https://mappe.protezionecivile.gov.it/it/mappe-rischi/bollettino-di-criticita/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-2 text-[#0B4F8C] dark:text-sky-400 hover:opacity-80"
                >
                  portali ufficiali del Dipartimento della Protezione Civile
                </a>
                , ai Centri Funzionali Regionali e alle comunicazioni delle autorità locali.
              </p>
            </div>
            <div className="hidden md:block shrink-0">
              <PWAInstallButton compact />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <p className="font-medium text-slate-700 dark:text-slate-300">
              Sviluppata da Strutturalmente Ingegneria · Ing. Davide Bellegoni
            </p>
            <p className="shrink-0">
              Fonti: DPC · MeteoAlarm · INGV · Portali Regionali · Open-Meteo
            </p>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar (Thumb Zone) */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#131B26]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
        aria-label="Navigazione inferiore"
      >
        <div className="grid grid-cols-6 h-14 items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                  active
                    ? 'text-[#0B4F8C] dark:text-sky-400 font-semibold'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" />
                <span className="text-[10px] leading-none">{item.mobileLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Offline banner */}
      {!isOnline && (
        <div className="fixed bottom-20 md:bottom-5 left-4 z-50 inline-flex items-center gap-2 rounded-lg bg-amber-600 text-white px-3.5 py-2 text-xs font-medium shadow-lg">
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>Connessione assente · Visualizzi gli ultimi dati salvati</span>
        </div>
      )}

      {/* Search modal / bottom sheet (loaded on demand) */}
      {searchOpen && (
        <Suspense fallback={null}>
          <MunicipalitySearchModal
            open={searchOpen}
            onClose={() => setSearchOpen(false)}
            onSelect={handleAddMunicipality}
          />
        </Suspense>
      )}
    </div>
  );
}
