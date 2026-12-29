import { Loader2, MapPin, Navigation, Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { ItalyComuneItem, SavedMunicipality } from '../types';

interface MunicipalitySearchModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (municipality: SavedMunicipality) => void;
}

const PAGE_SIZE = 80;

function normalize(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function MunicipalitySearchModal({
  open,
  onClose,
  onSelect,
}: MunicipalitySearchModalProps) {
  const [query, setQuery] = useState('');
  const [regionFilter, setRegionFilter] = useState('all');
  const [allComuni, setAllComuni] = useState<ItalyComuneItem[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [resolvingKey, setResolvingKey] = useState<string | null>(null);
  const [geoLoading, setGeoLoading] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setQuery('');
    setRegionFilter('all');
    setVisibleCount(PAGE_SIZE);

    if (allComuni.length > 0) return;

    const controller = new AbortController();
    setLoadingList(true);
    fetch('/api/comuni/all', { signal: controller.signal })
      .then(async (res) => {
        const data = (await res.json()) as { comuni?: ItalyComuneItem[]; error?: string };
        if (!res.ok) throw new Error(data.error || 'Impossibile caricare i comuni italiani.');
        setAllComuni(data.comuni || []);
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError((err as Error).message);
        }
      })
      .finally(() => {
        setLoadingList(false);
      });

    return () => controller.abort();
  }, [open, allComuni.length]);

  const availableRegions = useMemo(() => {
    const set = new Set<string>();
    for (const c of allComuni) {
      if (c.region && c.region !== 'Italia') set.add(c.region);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'it'));
  }, [allComuni]);

  const filtered = useMemo(() => {
    const nq = normalize(query);
    return allComuni.filter((c) => {
      if (regionFilter !== 'all' && c.region !== regionFilter) return false;
      if (!nq) return true;
      return (
        normalize(c.name).includes(nq) ||
        normalize(c.dpcZone).includes(nq) ||
        normalize(c.region).includes(nq)
      );
    });
  }, [allComuni, query, regionFilter]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [query, regionFilter]);

  if (!open) return null;

  const commitSelection = (item: {
    name: string;
    province?: string;
    region: string;
    lat: number;
    lon: number;
    elevation?: number;
    dpcZone?: string;
  }) => {
    const saved: SavedMunicipality = {
      id: `${item.name.toLowerCase().replace(/\s+/g, '-')}-${item.lat.toFixed(2)}-${item.lon.toFixed(2)}`,
      name: item.name,
      province: item.province,
      region: item.region,
      lat: item.lat,
      lon: item.lon,
      elevation: item.elevation,
      dpcZone: item.dpcZone,
      addedAt: new Date().toISOString(),
    };
    onSelect(saved);
    onClose();
  };

  const handleSelectComune = async (c: ItalyComuneItem) => {
    const key = `${c.name}|${c.region}|${c.dpcZone}`;
    setResolvingKey(key);
    setError(null);
    try {
      const params = new URLSearchParams({
        name: c.name,
        region: c.region,
        dpcZone: c.dpcZone,
      });
      const res = await fetch(`/api/comuni/resolve?${params.toString()}`);
      const data = (await res.json()) as {
        municipality?: {
          name: string;
          province?: string;
          region: string;
          lat: number;
          lon: number;
          elevation?: number;
          dpcZone?: string;
        };
        error?: string;
      };
      if (!res.ok || !data.municipality) {
        setError(data.error || 'Impossibile trovare le coordinate di questo comune.');
      } else {
        commitSelection(data.municipality);
      }
    } catch {
      setError('Errore di rete durante la selezione del comune.');
    } finally {
      setResolvingKey(null);
    }
  };

  const handleUseGeolocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocalizzazione non supportata da questo dispositivo.');
      return;
    }
    setGeoLoading(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const res = await fetch(
            `/api/comuni/reverse?lat=${encodeURIComponent(String(latitude))}&lon=${encodeURIComponent(String(longitude))}`
          );
          const data = (await res.json()) as {
            municipality?: { name: string; province: string; region: string; lat: number; lon: number };
            error?: string;
          };
          if (!res.ok || !data.municipality) {
            setError(data.error || 'Impossibile identificare il comune attuale.');
          } else {
            commitSelection(data.municipality);
          }
        } catch {
          setError('Errore durante l’identificazione del comune dalla posizione GPS.');
        } finally {
          setGeoLoading(false);
        }
      },
      () => {
        setGeoLoading(false);
        setError('Permesso posizione negato. Scegli il comune dalla lista qui sotto.');
      },
      { timeout: 10000, maximumAge: 60000 }
    );
  };

  const shown = filtered.slice(0, visibleCount);
  const remaining = filtered.length - shown.length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Seleziona un comune italiano"
    >
      <div className="w-full sm:max-w-xl h-[90vh] sm:h-[82vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#131B26] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-5 pt-3 pb-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-3 sm:hidden" />
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Seleziona un comune
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {allComuni.length > 0
                  ? `${allComuni.length.toLocaleString('it-IT')} comuni italiani disponibili`
                  : 'Elenco completo comuni italiani'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Chiudi"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="mt-3 grid grid-cols-1 sm:grid-cols-[1fr_170px] gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cerca tra tutti i comuni..."
                autoFocus
                className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B4F8C]"
              />
            </div>

            <select
              value={regionFilter}
              onChange={(e) => setRegionFilter(e.target.value)}
              aria-label="Filtra per regione"
              className="min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0B4F8C] cursor-pointer"
            >
              <option value="all">Tutte le regioni</option>
              {availableRegions.map((reg) => (
                <option key={reg} value={reg}>
                  {reg}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleUseGeolocation}
            disabled={geoLoading}
            className="mt-2.5 w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-lg text-xs font-medium text-[#0B4F8C] dark:text-sky-300 bg-[#0B4F8C]/8 dark:bg-sky-400/10 hover:bg-[#0B4F8C]/12 dark:hover:bg-sky-400/15 transition-colors cursor-pointer disabled:opacity-60"
          >
            {geoLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Navigation className="w-4 h-4" />
            )}
            <span>{geoLoading ? 'Rilevamento posizione...' : 'Usa la mia posizione attuale'}</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-3">
          {error && (
            <p className="mb-3 text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-xl px-4 py-3">
              {error}
            </p>
          )}

          {loadingList ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-sm text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin text-[#0B4F8C] dark:text-sky-400" />
              <span>Caricamento elenco completo dei comuni italiani...</span>
            </div>
          ) : filtered.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Nessun comune trovato per «{query}». Prova a cambiare testo o regione.
            </p>
          ) : (
            <>
              <div className="flex items-center justify-between pb-2 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                <span className="tabular-nums">
                  {filtered.length.toLocaleString('it-IT')}{' '}
                  {filtered.length === 1 ? 'comune trovato' : 'comuni trovati'}
                </span>
                <span>Ordine alfabetico</span>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {shown.map((c) => {
                  const key = `${c.name}|${c.region}|${c.dpcZone}`;
                  const isBusy = resolvingKey === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={resolvingKey !== null}
                      onClick={() => handleSelectComune(c)}
                      className="w-full min-h-[56px] py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 px-2 -mx-2 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {c.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {[c.region !== 'Italia' ? c.region : '', c.dpcZone]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </div>
                      {isBusy ? (
                        <Loader2 className="w-4 h-4 animate-spin text-[#0B4F8C] dark:text-sky-400 shrink-0" />
                      ) : (
                        <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {remaining > 0 && (
                <button
                  type="button"
                  onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                  className="mt-4 mb-2 w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-[#0B4F8C] dark:text-sky-300 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer tabular-nums"
                >
                  Mostra altri {Math.min(PAGE_SIZE, remaining)} comuni ({remaining.toLocaleString('it-IT')} rimanenti)
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
