import { Activity, ExternalLink, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { EarthquakesResponse, SavedMunicipality } from '../types';
import { ItalyEarthquakeMap } from './ItalyEarthquakeMap';

interface EarthquakesViewProps {
  activeMunicipality: SavedMunicipality | null;
}

function formatEventDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('it-IT', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function magToneClass(mag: number): string {
  if (mag >= 5) return 'text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900/60';
  if (mag >= 4) return 'text-orange-700 dark:text-orange-300 bg-orange-50 dark:bg-orange-950/50 border-orange-200 dark:border-orange-900/60';
  if (mag >= 3) return 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-900/60';
  if (mag >= 2) return 'text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-900/60';
  return 'text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700';
}

export function EarthquakesView({ activeMunicipality }: EarthquakesViewProps) {
  const [days, setDays] = useState<1 | 7 | 30>(7);
  const [minMag, setMinMag] = useState<0 | 2 | 3 | 4>(0);
  const [data, setData] = useState<EarthquakesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const loadEvents = useCallback(
    async (force = false) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          days: String(days),
          minMag: String(minMag),
        });
        if (activeMunicipality) {
          params.set('lat', String(activeMunicipality.lat));
          params.set('lon', String(activeMunicipality.lon));
          params.set('name', activeMunicipality.name);
        }
        if (force) params.set('refresh', '1');

        const res = await fetch(`/api/earthquakes?${params.toString()}`);
        const json = (await res.json()) as EarthquakesResponse & { error?: string };
        if (!res.ok) throw new Error(json.error || 'Impossibile recuperare i dati sismici da INGV.');
        setData(json);
        setSelectedId(null);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setLoading(false);
      }
    },
    [days, minMag, activeMunicipality]
  );

  useEffect(() => {
    loadEvents(false);
  }, [loadEvents]);

  const closestEvent = useMemo(() => {
    if (!data?.events.length) return null;
    const withDist = data.events.filter((e) => e.distanceKm !== undefined);
    if (withDist.length === 0) return null;
    return withDist.reduce((best, curr) =>
      (curr.distanceKm ?? Infinity) < (best.distanceKm ?? Infinity) ? curr : best
    );
  }, [data]);

  const maxEvent = useMemo(() => {
    if (!data?.events.length) return null;
    return data.events.reduce((best, curr) => (curr.mag > best.mag ? curr : best));
  }, [data]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Terremoti recenti
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Rete Sismica Nazionale · Istituto Nazionale di Geofisica e Vulcanologia (INGV)
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadEvents(true)}
          disabled={loading}
          className="min-h-[42px] px-3.5 inline-flex items-center gap-2 rounded-xl text-xs font-medium bg-white dark:bg-[#131B26] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 civic-card"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Aggiorna</span>
        </button>
      </div>

      {/* Filters row */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800">
          {(
            [
              [1, '24 ore'],
              [7, '7 giorni'],
              [30, '30 giorni'],
            ] as const
          ).map(([d, label]) => (
            <button
              key={d}
              type="button"
              onClick={() => setDays(d)}
              className={`min-h-[36px] px-3 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                days === d
                  ? 'bg-white dark:bg-[#131B26] text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800">
          {(
            [
              [0, 'Tutti'],
              [2, 'M ≥ 2.0'],
              [3, 'M ≥ 3.0'],
              [4, 'M ≥ 4.0'],
            ] as const
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              onClick={() => setMinMag(m)}
              className={`min-h-[36px] px-3 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                minMag === m
                  ? 'bg-white dark:bg-[#131B26] text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/35 px-5 py-4 text-sm text-red-800 dark:text-red-200">
          {error}
        </div>
      )}

      {/* Summary KPI strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl bg-white dark:bg-[#131B26] border border-slate-200/90 dark:border-slate-800 p-4 civic-card">
          <p className="text-xs text-slate-500 dark:text-slate-400">Eventi rilevati</p>
          <p className="mt-1 text-2xl font-bold font-display text-slate-900 dark:text-slate-100 tabular-nums">
            {data ? data.events.length : '—'}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Ultimi {days === 1 ? '24 ore' : `${days} giorni`}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#131B26] border border-slate-200/90 dark:border-slate-800 p-4 civic-card">
          <p className="text-xs text-slate-500 dark:text-slate-400">Magnitudo massima</p>
          <p className="mt-1 text-2xl font-bold font-display text-slate-900 dark:text-slate-100 tabular-nums">
            {maxEvent ? `${maxEvent.magType} ${maxEvent.mag.toFixed(1)}` : '—'}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {maxEvent ? maxEvent.place : 'Nessun evento nel periodo'}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#131B26] border border-slate-200/90 dark:border-slate-800 p-4 civic-card">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {activeMunicipality ? `Più vicino a ${activeMunicipality.name}` : 'Distanza dal comune'}
          </p>
          <p className="mt-1 text-2xl font-bold font-display text-slate-900 dark:text-slate-100 tabular-nums">
            {closestEvent ? `${closestEvent.distanceKm} km` : '—'}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {closestEvent
              ? `${closestEvent.magType} ${closestEvent.mag.toFixed(1)} · ${closestEvent.place}`
              : activeMunicipality
              ? 'Nessun evento nel filtro'
              : 'Seleziona un comune per calcolare la distanza'}
          </p>
        </div>
      </div>

      {/* Main 12-col map + list */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#131B26] border border-slate-200/90 dark:border-slate-800 overflow-hidden civic-card">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Mappa epicentri
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tocca un punto per i dettagli
              </p>
            </div>
            <Activity className="w-4 h-4 text-[#0B4F8C] dark:text-sky-400 shrink-0" />
          </div>

          <div className="bg-slate-50 dark:bg-slate-900/50 p-4 flex items-center justify-center min-h-[380px]">
            <ItalyEarthquakeMap
              events={data?.events ?? []}
              selectedId={selectedId}
              onSelectEvent={setSelectedId}
              municipalityPin={data?.municipalityPin}
            />
          </div>

          <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 text-xs">
            <a
              href="https://terremoti.ingv.it/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-medium text-[#0B4F8C] dark:text-sky-300 hover:underline"
            >
              <span>Apri portale ufficiale INGV Terremoti</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </section>

        <section className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#131B26] border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 civic-card">
          <div className="flex items-baseline justify-between gap-2 mb-3">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Elenco eventi sismici ({data?.events.length ?? 0})
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Ordine cronologico
            </span>
          </div>

          {loading && !data ? (
            <div className="space-y-2.5">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-16 rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
              ))}
            </div>
          ) : !data || data.events.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Nessun terremoto registrato con i filtri selezionati.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[540px] overflow-y-auto pr-1">
              {data.events.map((ev) => {
                const isSelected = ev.id === selectedId;
                return (
                  <div
                    key={ev.id}
                    onClick={() => setSelectedId(isSelected ? null : ev.id)}
                    className={`py-3 px-2 -mx-2 rounded-xl flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#0B4F8C]/8 dark:bg-sky-400/12'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`min-w-[58px] h-11 px-2 rounded-xl border flex flex-col items-center justify-center shrink-0 font-mono tabular-nums ${magToneClass(ev.mag)}`}
                      >
                        <span className="text-[10px] leading-none opacity-80">{ev.magType}</span>
                        <span className="text-sm font-bold leading-tight">{ev.mag.toFixed(1)}</span>
                      </div>

                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {ev.place}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {formatEventDate(ev.time)} · Prof. {ev.depthKm} km
                          {ev.distanceKm !== undefined ? ` · ${ev.distanceKm} km` : ''}
                        </p>
                      </div>
                    </div>

                    <a
                      href={ev.detailUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="min-h-[38px] px-2.5 inline-flex items-center gap-1 text-xs font-medium text-[#0B4F8C] dark:text-sky-300 hover:underline shrink-0"
                      aria-label={`Scheda INGV per ${ev.place}`}
                    >
                      <span className="hidden sm:inline">INGV</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
