import { Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ALERT_META } from '../data/regions';
import type { AlertLevel, MapZonePath, NationalMapResponse } from '../types';

interface ItalyAlertMapProps {
  day: 'today' | 'tomorrow';
  region?: string;
  highlightZone?: string;
  refreshToken?: string;
  expanded?: boolean;
  compact?: boolean;
  onDarkSurface?: boolean;
  hideLegend?: boolean;
}

const FILL_COLORS: Record<AlertLevel, { light: string; dark: string }> = {
  green: { light: '#4ADE80', dark: '#16A34A' },
  yellow: { light: '#FFEE00', dark: '#EEDC00' },
  orange: { light: '#F97316', dark: '#EA580C' },
  red: { light: '#EF4444', dark: '#DC2626' },
};

const MAP_CLIENT_CACHE = new Map<string, { data: NationalMapResponse; fetchedAt: number }>();
const MAP_CLIENT_TTL_MS = 5 * 60 * 1000;
const MAP_CLIENT_MAX = 30;

function readCachedMap(key: string): NationalMapResponse | null {
  const entry = MAP_CLIENT_CACHE.get(key);
  if (!entry) return null;
  if (Date.now() - entry.fetchedAt > MAP_CLIENT_TTL_MS) {
    MAP_CLIENT_CACHE.delete(key);
    return null;
  }
  return entry.data;
}

function writeCachedMap(key: string, data: NationalMapResponse): void {
  if (MAP_CLIENT_CACHE.size >= MAP_CLIENT_MAX) {
    const oldestKey = MAP_CLIENT_CACHE.keys().next().value;
    if (oldestKey) MAP_CLIENT_CACHE.delete(oldestKey);
  }
  MAP_CLIENT_CACHE.set(key, { data, fetchedAt: Date.now() });
}

export function ItalyAlertMap({
  day,
  region,
  highlightZone,
  refreshToken,
  expanded = false,
  compact = false,
  onDarkSurface = false,
  hideLegend = false,
}: ItalyAlertMapProps) {
  const requestKey = `${day}|${region || '__italy__'}|${refreshToken || ''}`;
  const initialCached = readCachedMap(requestKey);

  const [mapData, setMapData] = useState<NationalMapResponse | null>(initialCached);
  const [loadedKey, setLoadedKey] = useState<string>(initialCached ? requestKey : '');
  const [loading, setLoading] = useState(!initialCached);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<MapZonePath | null>(null);

  useEffect(() => {
    const cached = readCachedMap(requestKey);
    setSelected(null);
    setError(null);
    if (cached) {
      setMapData(cached);
      setLoadedKey(requestKey);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setMapData(null);

    const endpoint = region
      ? `/api/alerts/region-map/${day}?region=${encodeURIComponent(region)}&v=2${refreshToken ? `&ts=${encodeURIComponent(refreshToken)}` : ''}`
      : `/api/alerts/map-vector/${day}?v=2${refreshToken ? `&ts=${encodeURIComponent(refreshToken)}` : ''}`;

    fetch(endpoint, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error('Mappa vettoriale non disponibile');
        return (await res.json()) as NationalMapResponse;
      })
      .then((json) => {
        writeCachedMap(requestKey, json);
        setMapData(json);
        setLoadedKey(requestKey);
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError('Impossibile caricare la mappa.');
        }
      })
      .finally(() => {
        setLoading(false);
      });

    return () => controller.abort();
  }, [day, region, refreshToken, requestKey]);

  const activeMapData = loadedKey === requestKey ? mapData : null;

  if (loading && !activeMapData) {
    return (
      <div className={`w-full flex flex-col items-center justify-center gap-2 text-sm ${region ? 'min-h-[210px]' : 'min-h-[340px]'} ${onDarkSurface ? 'text-sky-100/80' : 'text-slate-500 dark:text-slate-400'}`}>
        <Loader2 className={`w-5 h-5 animate-spin ${onDarkSurface ? 'text-white' : 'text-[#0B4F8C] dark:text-sky-400'}`} />
        <span className="text-xs">Caricamento mappa...</span>
      </div>
    );
  }

  if (activeMapData?.pending) {
    return (
      <div className={`w-full flex flex-col items-center justify-center gap-1.5 text-center px-4 ${region ? 'min-h-[150px]' : 'min-h-[260px]'} ${onDarkSurface ? 'text-sky-100/85' : 'text-slate-600 dark:text-slate-400'}`}>
        <span className="text-xs font-medium">
          {activeMapData.message || 'Bollettino non ancora disponibile.'}
        </span>
      </div>
    );
  }

  if (error || !activeMapData || activeMapData.zones.length === 0) {
    return (
      <div className={`w-full flex items-center justify-center text-xs px-4 text-center ${region ? 'min-h-[160px]' : 'min-h-[280px]'} ${onDarkSurface ? 'text-sky-100/75' : 'text-slate-500 dark:text-slate-400'}`}>
        {error || 'Sagoma regionale non disponibile.'}
      </div>
    );
  }

  const normHighlight = (highlightZone || '').toLowerCase().trim();
  // Draw highlighted zone last so its crisp white/dark outline always sits on top
  const orderedZones = normHighlight
    ? [...activeMapData.zones].sort((a, b) => {
        const aHit = a.zoneName.toLowerCase().trim() === normHighlight ? 1 : 0;
        const bHit = b.zoneName.toLowerCase().trim() === normHighlight ? 1 : 0;
        return aHit - bHit;
      })
    : activeMapData.zones;

  return (
    <div className="w-full flex flex-col items-center gap-2.5">
      <div className="relative w-full flex items-center justify-center">
        <svg
          viewBox={activeMapData.viewBox}
          role="img"
          aria-label={
            region
              ? `Mappa delle zone di allerta della regione ${region} per ${day === 'today' ? 'oggi' : 'domani'}`
              : `Mappa interattiva delle zone di criticità Protezione Civile per ${day === 'today' ? 'oggi' : 'domani'}`
          }
          className={`w-full h-auto select-none drop-shadow-[0_8px_20px_rgba(15,23,42,0.18)] ${
            expanded
              ? 'max-h-[75vh]'
              : compact
                ? 'max-h-[124px] sm:max-h-[200px]'
                : region
                  ? 'max-h-[260px]'
                  : 'max-h-[440px]'
          }`}
        >
          {orderedZones.map((zone) => {
            const isHighlighted =
              normHighlight.length > 0 && zone.zoneName.toLowerCase().trim() === normHighlight;
            const isSelected =
              selected?.zoneName === zone.zoneName && selected?.region === zone.region;
            const colors = FILL_COLORS[zone.overallLevel];
            return (
              <path
                key={`${zone.region}-${zone.zoneName}`}
                d={zone.d}
                fillRule="evenodd"
                onMouseEnter={() => setSelected(zone)}
                onMouseLeave={() => setSelected(null)}
                onClick={() => setSelected((prev) => (prev?.zoneName === zone.zoneName ? null : zone))}
                className="cursor-pointer transition-all duration-150 hover:brightness-105"
                style={{
                  fill: onDarkSurface
                    ? colors.light
                    : `var(--zone-fill-${zone.overallLevel}, ${colors.light})`,
                  opacity: normHighlight && !isHighlighted && !isSelected
                    ? onDarkSurface
                      ? 0.78
                      : 0.62
                    : 1,
                  stroke: isHighlighted
                    ? onDarkSurface
                      ? '#FFFFFF'
                      : '#0F172A'
                    : isSelected
                    ? '#FFFFFF'
                    : onDarkSurface
                    ? 'rgba(7,38,74,0.75)'
                    : 'rgba(15,23,42,0.45)',
                  strokeWidth: isHighlighted ? 2.4 : isSelected ? 1.8 : region ? 0.9 : 0.6,
                }}
              >
                <title>{`${zone.zoneName} (${zone.region}) — ${ALERT_META[zone.overallLevel].title}`}</title>
              </path>
            );
          })}
        </svg>

        {selected && (
          <div className="absolute bottom-1 left-1 right-1 rounded-xl bg-white/95 dark:bg-[#0B111A]/95 border border-slate-200 dark:border-slate-700 backdrop-blur-md px-3 py-2 shadow-xl text-left pointer-events-none">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                {selected.zoneName}
              </p>
              <span className={`text-[11px] font-semibold whitespace-nowrap shrink-0 ${ALERT_META[selected.overallLevel].textClass}`}>
                {ALERT_META[selected.overallLevel].shortLabel}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
              {selected.comuniCount} comuni · Idr: {ALERT_META[selected.idraulico].shortLabel} · Temp:{' '}
              {ALERT_META[selected.temporali].shortLabel} · Idrog: {ALERT_META[selected.idrogeologico].shortLabel}
            </p>
          </div>
        )}
      </div>

      {!hideLegend && (
        <div
          className={`flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1 text-[11px] font-medium ${
            onDarkSurface ? 'text-white/85' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          {(
            [
              ['green', 'Nessuna allerta'],
              ['yellow', 'Gialla'],
              ['orange', 'Arancione'],
              ['red', 'Rossa'],
            ] as Array<[AlertLevel, string]>
          ).map(([lv, label]) => (
            <span key={lv} className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-sm border border-black/20 shrink-0"
                style={{
                  backgroundColor: onDarkSurface
                    ? FILL_COLORS[lv].light
                    : `var(--zone-fill-${lv}, ${FILL_COLORS[lv].light})`,
                }}
                aria-hidden="true"
              />
              <span>{label}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
