import {
  CloudRain,
  Droplets,
  ExternalLink,
  Gauge,
  Loader2,
  Snowflake,
  Thermometer,
  Waves,
  Wind,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { RegionalSensorsResponse, SensorCategory, ThresholdStatus } from '../types';

interface RegionalSensorsCardProps {
  region: string;
  lat: number;
  lon: number;
  municipalityName: string;
  refreshToken?: string;
}

const CATEGORY_ICONS: Record<SensorCategory, typeof CloudRain> = {
  rain: CloudRain,
  river: Waves,
  temp: Thermometer,
  wind: Wind,
  pressure: Gauge,
  snow: Snowflake,
  humidity: Droplets,
};

const THRESHOLD_STATUS_META: Record<
  ThresholdStatus,
  { label: string; bar: string; text: string; border: string }
> = {
  normal: {
    label: 'Sotto soglia',
    bar: 'bg-emerald-500 dark:bg-emerald-400',
    text: 'text-emerald-700 dark:text-emerald-400',
    border: 'border-slate-200/70 dark:border-slate-800',
  },
  near: {
    label: 'Vicino a S1',
    bar: 'bg-amber-500 dark:bg-amber-400',
    text: 'text-amber-700 dark:text-amber-400',
    border: 'border-amber-300/80 dark:border-amber-800/70',
  },
  s1: {
    label: 'Oltre S1 · Attenzione',
    bar: 'bg-amber-500 dark:bg-amber-400',
    text: 'text-amber-700 dark:text-amber-400',
    border: 'border-amber-400/80 dark:border-amber-700/80',
  },
  s2: {
    label: 'Oltre S2 · Preallarme',
    bar: 'bg-orange-500 dark:bg-orange-400',
    text: 'text-orange-700 dark:text-orange-400',
    border: 'border-orange-400/80 dark:border-orange-700/80',
  },
  s3: {
    label: 'Oltre S3 · Pericolo',
    bar: 'bg-red-600 dark:bg-red-500',
    text: 'text-red-700 dark:text-red-400',
    border: 'border-red-400/90 dark:border-red-700/80',
  },
};

const THRESHOLD_RANK: Record<ThresholdStatus, number> = {
  s3: 4,
  s2: 3,
  s1: 2,
  near: 1,
  normal: 0,
};

function windDirLabel(deg?: number): string {
  if (deg === undefined || !Number.isFinite(deg)) return '';
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
  return dirs[Math.round(deg / 45) % 8];
}

function formatSensorTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
}

function formatThresholdsList(t: { s1: number; s2?: number; s3?: number }, unit: string): string {
  const vals = [t.s1, t.s2, t.s3]
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
    .map((v) => v.toLocaleString('it-IT'));
  return `Soglie: ${vals.join(' / ')} ${unit}`;
}

export function RegionalSensorsCard({
  region,
  lat,
  lon,
  municipalityName,
  refreshToken,
}: RegionalSensorsCardProps) {
  const [data, setData] = useState<RegionalSensorsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<'all' | SensorCategory>('all');
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setCategory('all');
    setShowAll(false);

    const params = new URLSearchParams({
      region,
      lat: String(lat),
      lon: String(lon),
    });
    if (refreshToken) params.set('ts', refreshToken);

    fetch(`/api/sensors/region?${params.toString()}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error('Sensori regionali non disponibili');
        return (await res.json()) as RegionalSensorsResponse;
      })
      .then((json) => {
        setData(json);
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError('Rete sensori momentaneamente non raggiungibile.');
          setData(null);
        }
      })
      .finally(() => {
        setLoading(false);
      });

    return () => controller.abort();
  }, [region, lat, lon, refreshToken]);

  const sortedSensors = useMemo(() => {
    if (!data?.sensors) return [];
    const base =
      category === 'all' ? data.sensors : data.sensors.filter((s) => s.category === category);
    // Float stations near or above official thresholds to the top, preserving distance order
    return [...base].sort((a, b) => {
      const ra = a.thresholdStatus ? THRESHOLD_RANK[a.thresholdStatus] : 0;
      const rb = b.thresholdStatus ? THRESHOLD_RANK[b.thresholdStatus] : 0;
      if (rb !== ra) return rb - ra;
      return a.distanceKm - b.distanceKm;
    });
  }, [data, category]);

  const filteredSensors = useMemo(
    () => (showAll ? sortedSensors : sortedSensors.slice(0, 8)),
    [sortedSensors, showAll]
  );

  const groupedStations = useMemo(() => {
    if (category !== 'all' || !data?.sensors) return [];
    const map = new Map<
      string,
      {
        key: string;
        name: string;
        municipality: string;
        distanceKm: number;
        altitude?: number;
        refDate: string;
        maxRank: number;
        readings: typeof sortedSensors;
      }
    >();
    for (const s of sortedSensors) {
      const key = `${s.name.toLowerCase()}|${s.distanceKm}`;
      const rank = s.thresholdStatus ? THRESHOLD_RANK[s.thresholdStatus] : 0;
      const existing = map.get(key);
      if (existing) {
        existing.readings.push(s);
        if (rank > existing.maxRank) existing.maxRank = rank;
        if (s.refDate && s.refDate > existing.refDate) existing.refDate = s.refDate;
      } else {
        map.set(key, {
          key,
          name: s.name,
          municipality: s.municipality,
          distanceKm: s.distanceKm,
          altitude: s.altitude,
          refDate: s.refDate,
          maxRank: rank,
          readings: [s],
        });
      }
    }
    const categoryOrder: SensorCategory[] = [
      'river',
      'rain',
      'temp',
      'wind',
      'pressure',
      'humidity',
      'snow',
    ];
    return [...map.values()]
      .map((g) => ({
        ...g,
        readings: [...g.readings].sort(
          (a, b) => categoryOrder.indexOf(a.category) - categoryOrder.indexOf(b.category)
        ),
      }))
      .sort((a, b) => {
        if (b.maxRank !== a.maxRank) return b.maxRank - a.maxRank;
        return a.distanceKm - b.distanceKm;
      });
  }, [sortedSensors, category]);

  const useGroupedView = category === 'all';
  const totalMatching = useGroupedView ? groupedStations.length : sortedSensors.length;
  const visibleGroups = useMemo(
    () => (showAll ? groupedStations : groupedStations.slice(0, 8)),
    [groupedStations, showAll]
  );

  const elevatedCount = useMemo(
    () =>
      (data?.sensors || []).filter(
        (s) => s.thresholdStatus && s.thresholdStatus !== 'normal'
      ).length,
    [data]
  );

  if (error) {
    return null;
  }

  if (!loading && data && !data.supported) {
    const regionsList =
      data.supportedRegions?.join(', ') ||
      "Liguria, Lombardia, Piemonte, Valle d'Aosta, Emilia-Romagna, Friuli-Venezia Giulia, Trentino-Alto Adige";
    return (
      <section className="rounded-2xl bg-white dark:bg-[#131B26] border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 civic-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Rete sensori regionale · {region}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {data.note ||
                `I sensori ufficiali di ${region} sono consultabili direttamente sul portale regionale.`}
            </p>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-500">
              Sensori ufficiali diretti attivi per: {regionsList}.
            </p>
          </div>

          {data.portalUrl && (
            <a
              href={data.portalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800/90 hover:bg-slate-200/80 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 text-xs font-medium text-[#0B4F8C] dark:text-sky-300 transition-colors shrink-0"
            >
              <span>Portale {region}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-2xl bg-white dark:bg-[#131B26] border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 civic-card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Sensori regionali vicini a {municipalityName}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {data?.networkName || `Rete monitoraggio ${region}`}
            {data?.updatedAt && (
              <>
                {' · '}
                Aggiornamento <span className="font-mono tabular-nums">{formatSensorTime(data.updatedAt)}</span>
              </>
            )}
            {elevatedCount > 0 && (
              <>
                {' · '}
                <span className="font-semibold text-amber-700 dark:text-amber-400">
                  {elevatedCount === 1
                    ? '1 stazione vicina o oltre soglia'
                    : `${elevatedCount} stazioni vicine o oltre soglia`}
                </span>
              </>
            )}
          </p>
        </div>

        {data?.portalUrl && (
          <a
            href={data.portalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[36px] px-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-[#0B4F8C] dark:text-sky-300 hover:underline shrink-0"
          >
            <span>{data.isVolunteer ? `Portale ${region}` : 'Apri portale'}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>

      {data?.isVolunteer && (
        <p className="mt-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          Fonte di supporto:{' '}
          <a
            href="https://italiameteonetwork.it/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[#0B4F8C] dark:text-sky-300 hover:underline"
          >
            Italia Meteo Network
          </a>{' '}
          (stazioni volontarie, CC BY 4.0) — i dati potrebbero contenere imprecisioni.
        </p>
      )}

      {loading && !data ? (
        <div className="mt-4 py-8 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin text-[#0B4F8C] dark:text-sky-400" />
          <span>Caricamento sensori in tempo reale...</span>
        </div>
      ) : data && data.sensors.length > 0 ? (
        <>
          {/* Category filter bar */}
          {data.categories.length > 1 && (
            <div className="mt-4 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              <button
                type="button"
                onClick={() => {
                  setCategory('all');
                  setShowAll(false);
                }}
                className={`min-h-[36px] px-3 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  category === 'all'
                    ? 'bg-[#0B4F8C] text-white'
                    : 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-800'
                }`}
              >
                Tutti ({groupedStations.length})
              </button>
              {data.categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setCategory(cat.id);
                    setShowAll(false);
                  }}
                  className={`min-h-[36px] px-3 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    category === cat.id
                      ? 'bg-[#0B4F8C] text-white'
                      : 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-800'
                  }`}
                >
                  {cat.label} ({cat.count})
                </button>
              ))}
            </div>
          )}

          {/* Sensor readings grid */}
          {useGroupedView ? (
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {visibleGroups.map((group) => {
                if (group.readings.length === 1) {
                  const s = group.readings[0];
                  const Icon = CATEGORY_ICONS[s.category];
                  const statusMeta = s.thresholdStatus
                    ? THRESHOLD_STATUS_META[s.thresholdStatus]
                    : null;
                  const isHighRain = !s.thresholds && s.category === 'rain' && s.value >= 10;
                  const isStrongWind = !s.thresholds && s.category === 'wind' && s.value >= 40;
                  const maxScale = s.thresholds
                    ? Math.max(s.thresholds.s1, s.thresholds.s2 ?? 0, s.thresholds.s3 ?? 0) * 1.15
                    : 0;
                  return (
                    <div
                      key={group.key}
                      className={`rounded-xl bg-slate-50/85 dark:bg-slate-900/55 border px-3.5 py-3 flex flex-col gap-2 ${
                        statusMeta ? statusMeta.border : 'border-slate-200/70 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className="mt-0.5 text-[#0B4F8C] dark:text-sky-400 shrink-0">
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {s.name}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                              {s.categoryLabel}
                              {' · '}
                              {s.distanceKm.toLocaleString('it-IT')} km
                              {s.altitude !== undefined ? ` · ${s.altitude} m` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <p
                            className={`text-sm font-bold font-mono tabular-nums ${
                              statusMeta && s.thresholdStatus !== 'normal'
                                ? statusMeta.text
                                : isHighRain || isStrongWind
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {s.value.toLocaleString('it-IT')} {s.unit}
                          </p>
                          <p className="text-[11px] text-slate-400 dark:text-slate-500 font-mono tabular-nums">
                            {s.directionDeg !== undefined
                              ? `${windDirLabel(s.directionDeg)} · `
                              : ''}
                            {formatSensorTime(s.refDate)}
                          </p>
                        </div>
                      </div>

                      {s.thresholds && statusMeta && maxScale > 0 && (
                        <div className="pt-1 border-t border-slate-200/60 dark:border-slate-800/80 space-y-1">
                          <div className="relative h-2 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                            <div
                              className={`absolute inset-y-0 left-0 rounded-full transition-all duration-300 ${statusMeta.bar}`}
                              style={{
                                width: `${Math.max(2, Math.min(100, s.thresholdBarPct ?? 0))}%`,
                              }}
                            />
                            {[s.thresholds.s1, s.thresholds.s2, s.thresholds.s3].map((thr, idx) =>
                              typeof thr === 'number' && thr > 0 ? (
                                <span
                                  key={idx}
                                  className="absolute inset-y-0 w-0.5 bg-slate-700/70 dark:bg-white/70"
                                  style={{ left: `${Math.min(99, (thr / maxScale) * 100)}%` }}
                                  title={`Soglia ${idx + 1}: ${thr} ${s.unit}`}
                                />
                              ) : null
                            )}
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-x-2 text-[11px] leading-tight">
                            <span className={`font-medium ${statusMeta.text}`}>
                              {statusMeta.label}
                              {s.thresholdStatus === 'normal' || s.thresholdStatus === 'near'
                                ? ` (${s.thresholdPctOfS1 ?? 0}% di S1)`
                                : ''}
                            </span>
                            <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                              {formatThresholdsList(s.thresholds, s.unit)}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                }

                // Multi-metric station card (single card, never repeated!)
                const highestReading = group.readings.find(
                  (r) => r.thresholdStatus && r.thresholdStatus !== 'normal'
                );
                const cardBorder = highestReading?.thresholdStatus
                  ? THRESHOLD_STATUS_META[highestReading.thresholdStatus].border
                  : 'border-slate-200/70 dark:border-slate-800';

                return (
                  <div
                    key={group.key}
                    className={`rounded-xl bg-slate-50/85 dark:bg-slate-900/55 border px-3.5 py-3 flex flex-col gap-2.5 ${cardBorder}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {group.name}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                          {group.distanceKm.toLocaleString('it-IT')} km
                          {group.altitude !== undefined ? ` · ${group.altitude} m` : ''}
                        </p>
                      </div>
                      <span className="text-[11px] text-slate-400 dark:text-slate-500 font-mono tabular-nums shrink-0 mt-0.5">
                        {formatSensorTime(group.refDate)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-x-3 gap-y-2 pt-2 border-t border-slate-200/60 dark:border-slate-800/80">
                      {group.readings.map((r) => {
                        const Icon = CATEGORY_ICONS[r.category];
                        const statusMeta = r.thresholdStatus
                          ? THRESHOLD_STATUS_META[r.thresholdStatus]
                          : null;
                        const isHighRain = !r.thresholds && r.category === 'rain' && r.value >= 10;
                        const isStrongWind =
                          !r.thresholds && r.category === 'wind' && r.value >= 40;
                        return (
                          <div key={r.id} className="flex items-center gap-1.5 min-w-0">
                            <Icon className="w-3.5 h-3.5 text-[#0B4F8C] dark:text-sky-400 shrink-0" />
                            <div className="min-w-0">
                              <p className="text-[10px] leading-tight text-slate-500 dark:text-slate-400 truncate">
                                {r.categoryLabel}
                              </p>
                              <p
                                className={`text-xs font-bold font-mono tabular-nums leading-tight ${
                                  statusMeta && r.thresholdStatus !== 'normal'
                                    ? statusMeta.text
                                    : isHighRain || isStrongWind
                                      ? 'text-amber-700 dark:text-amber-400'
                                      : 'text-slate-900 dark:text-slate-100'
                                }`}
                              >
                                {r.value.toLocaleString('it-IT')} {r.unit}
                                {r.directionDeg !== undefined && (
                                  <span className="ml-1 font-sans font-normal text-[10px] text-slate-400 dark:text-slate-500">
                                    {windDirLabel(r.directionDeg)}
                                  </span>
                                )}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {group.readings
                      .filter((r) => r.thresholds && r.thresholdStatus)
                      .map((r) => {
                        const statusMeta = THRESHOLD_STATUS_META[r.thresholdStatus!];
                        const maxScale =
                          Math.max(r.thresholds!.s1, r.thresholds!.s2 ?? 0, r.thresholds!.s3 ?? 0) *
                          1.15;
                        if (maxScale <= 0) return null;
                        return (
                          <div
                            key={`${r.id}-thr`}
                            className="pt-1.5 border-t border-slate-200/60 dark:border-slate-800/80 space-y-1"
                          >
                            <div className="relative h-2 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                              <div
                                className={`absolute inset-y-0 left-0 rounded-full transition-all duration-300 ${statusMeta.bar}`}
                                style={{
                                  width: `${Math.max(2, Math.min(100, r.thresholdBarPct ?? 0))}%`,
                                }}
                              />
                              {[r.thresholds!.s1, r.thresholds!.s2, r.thresholds!.s3].map(
                                (thr, idx) =>
                                  typeof thr === 'number' && thr > 0 ? (
                                    <span
                                      key={idx}
                                      className="absolute inset-y-0 w-0.5 bg-slate-700/70 dark:bg-white/70"
                                      style={{ left: `${Math.min(99, (thr / maxScale) * 100)}%` }}
                                      title={`Soglia ${idx + 1}: ${thr} ${r.unit}`}
                                    />
                                  ) : null
                              )}
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-x-2 text-[11px] leading-tight">
                              <span className={`font-medium ${statusMeta.text}`}>
                                {r.categoryLabel}: {statusMeta.label}
                                {r.thresholdStatus === 'normal' || r.thresholdStatus === 'near'
                                  ? ` (${r.thresholdPctOfS1 ?? 0}% di S1)`
                                  : ''}
                              </span>
                              <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                                {formatThresholdsList(r.thresholds!, r.unit)}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {filteredSensors.map((s) => {
                const Icon = CATEGORY_ICONS[s.category];
                const statusMeta = s.thresholdStatus
                  ? THRESHOLD_STATUS_META[s.thresholdStatus]
                  : null;
                const isHighRain = !s.thresholds && s.category === 'rain' && s.value >= 10;
                const isStrongWind = !s.thresholds && s.category === 'wind' && s.value >= 40;
                const maxScale = s.thresholds
                  ? Math.max(s.thresholds.s1, s.thresholds.s2 ?? 0, s.thresholds.s3 ?? 0) * 1.15
                  : 0;
                return (
                  <div
                    key={s.id}
                    className={`rounded-xl bg-slate-50/85 dark:bg-slate-900/55 border px-3.5 py-3 flex flex-col gap-2 ${
                      statusMeta ? statusMeta.border : 'border-slate-200/70 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div className="mt-0.5 text-[#0B4F8C] dark:text-sky-400 shrink-0">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {s.name}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                            {s.categoryLabel}
                            {' · '}
                            {s.distanceKm.toLocaleString('it-IT')} km
                            {s.altitude !== undefined ? ` · ${s.altitude} m` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p
                          className={`text-sm font-bold font-mono tabular-nums ${
                            statusMeta && s.thresholdStatus !== 'normal'
                              ? statusMeta.text
                              : isHighRain || isStrongWind
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {s.value.toLocaleString('it-IT')} {s.unit}
                        </p>
                        <p className="text-[11px] text-slate-400 dark:text-slate-500 font-mono tabular-nums">
                          {s.directionDeg !== undefined
                            ? `${windDirLabel(s.directionDeg)} · `
                            : ''}
                          {formatSensorTime(s.refDate)}
                        </p>
                      </div>
                    </div>

                    {s.thresholds && statusMeta && maxScale > 0 && (
                      <div className="pt-1 border-t border-slate-200/60 dark:border-slate-800/80 space-y-1">
                        <div className="relative h-2 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`absolute inset-y-0 left-0 rounded-full transition-all duration-300 ${statusMeta.bar}`}
                            style={{
                              width: `${Math.max(2, Math.min(100, s.thresholdBarPct ?? 0))}%`,
                            }}
                          />
                          {[s.thresholds.s1, s.thresholds.s2, s.thresholds.s3].map((thr, idx) =>
                            typeof thr === 'number' && thr > 0 ? (
                              <span
                                key={idx}
                                className="absolute inset-y-0 w-0.5 bg-slate-700/70 dark:bg-white/70"
                                style={{ left: `${Math.min(99, (thr / maxScale) * 100)}%` }}
                                title={`Soglia ${idx + 1}: ${thr} ${s.unit}`}
                              />
                            ) : null
                          )}
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-x-2 text-[11px] leading-tight">
                          <span className={`font-medium ${statusMeta.text}`}>
                            {statusMeta.label}
                            {s.thresholdStatus === 'normal' || s.thresholdStatus === 'near'
                              ? ` (${s.thresholdPctOfS1 ?? 0}% di S1)`
                              : ''}
                          </span>
                          <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                            {formatThresholdsList(s.thresholds, s.unit)}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {totalMatching > 8 && (
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="mt-3.5 w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-[#0B4F8C] dark:text-sky-300 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
            >
              {showAll
                ? 'Mostra meno sensori'
                : `Mostra altre ${totalMatching - 8} stazioni vicine`}
            </button>
          )}
        </>
      ) : null}
    </section>
  );
}
