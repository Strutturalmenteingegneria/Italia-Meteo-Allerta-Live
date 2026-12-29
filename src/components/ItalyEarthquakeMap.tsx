import { Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { EarthquakeEvent, NationalMapResponse } from '../types';

interface ItalyEarthquakeMapProps {
  events: EarthquakeEvent[];
  selectedId: string | null;
  onSelectEvent: (id: string | null) => void;
  municipalityPin?: { name: string; x: number; y: number } | null;
}

function magColor(mag: number): string {
  if (mag >= 5) return '#DC2626';
  if (mag >= 4) return '#EA580C';
  if (mag >= 3) return '#F59E0B';
  if (mag >= 2) return '#0EA5E9';
  return '#64748B';
}

function magRadius(mag: number): number {
  if (mag >= 5) return 15;
  if (mag >= 4) return 12;
  if (mag >= 3) return 9.5;
  if (mag >= 2) return 7;
  return 4.8;
}

export function ItalyEarthquakeMap({
  events,
  selectedId,
  onSelectEvent,
  municipalityPin,
}: ItalyEarthquakeMapProps) {
  const [mapData, setMapData] = useState<NationalMapResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/alerts/map-vector/today?v=2', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: NationalMapResponse | null) => {
        if (json) setMapData(json);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);

  if (loading && !mapData) {
    return (
      <div className="min-h-[340px] flex flex-col items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <Loader2 className="w-5 h-5 animate-spin text-[#0B4F8C] dark:text-sky-400" />
        <span>Caricamento mappa sismica...</span>
      </div>
    );
  }

  // Paint smaller events first, larger/selected events on top so nothing is hidden
  const orderedEvents = [...events].sort((a, b) => {
    if (a.id === selectedId) return 1;
    if (b.id === selectedId) return -1;
    return a.mag - b.mag;
  });

  const activeEvent = events.find((e) => e.id === selectedId) ?? null;

  return (
    <div className="w-full flex flex-col items-center gap-3">
      <div className="relative w-full flex items-center justify-center">
        <svg
          viewBox={mapData?.viewBox || '0 0 600 720'}
          role="img"
          aria-label="Mappa degli epicentri dei terremoti rilevati da INGV in Italia"
          className="w-full h-auto max-h-[440px] select-none"
        >
          {/* Subtle Italian landmass base using official DPC zone polygons */}
          <g>
            {mapData?.zones.map((z) => (
              <path
                key={`${z.region}-${z.zoneName}`}
                d={z.d}
                fillRule="evenodd"
                className="fill-slate-200 dark:fill-slate-700/70 stroke-slate-300 dark:stroke-slate-600/80"
                strokeWidth={0.5}
              />
            ))}
          </g>

          {/* Active municipality reference pin */}
          {municipalityPin && (
            <g transform={`translate(${municipalityPin.x}, ${municipalityPin.y})`}>
              <title>{`Comune selezionato: ${municipalityPin.name}`}</title>
              <path
                d="M0 -8 L7 0 L0 8 L-7 0 Z"
                fill="#0B4F8C"
                stroke="#FFFFFF"
                strokeWidth={2}
              />
            </g>
          )}

          {/* INGV earthquake epicenters */}
          <g>
            {orderedEvents.map((ev) => {
              const r = magRadius(ev.mag);
              const color = magColor(ev.mag);
              const isSelected = ev.id === selectedId;
              return (
                <circle
                  key={ev.id}
                  cx={ev.x}
                  cy={ev.y}
                  r={isSelected ? r + 3 : r}
                  fill={color}
                  fillOpacity={isSelected ? 0.95 : 0.78}
                  stroke={isSelected ? '#0F172A' : '#FFFFFF'}
                  strokeWidth={isSelected ? 2.6 : 1.4}
                  className="cursor-pointer transition-all duration-150"
                  onMouseEnter={() => onSelectEvent(ev.id)}
                  onClick={() => onSelectEvent(isSelected ? null : ev.id)}
                >
                  <title>{`${ev.magType} ${ev.mag.toFixed(1)} — ${ev.place} (prof. ${ev.depthKm} km)`}</title>
                </circle>
              );
            })}
          </g>
        </svg>

        {activeEvent && (
          <div className="absolute bottom-1 left-1 right-1 rounded-xl bg-white/95 dark:bg-[#0B111A]/95 border border-slate-200 dark:border-slate-700 backdrop-blur-md px-3.5 py-2.5 shadow-xl pointer-events-none">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                {activeEvent.place}
              </p>
              <span
                className="text-xs font-bold font-mono shrink-0"
                style={{ color: magColor(activeEvent.mag) }}
              >
                {activeEvent.magType} {activeEvent.mag.toFixed(1)}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400 tabular-nums">
              Prof. {activeEvent.depthKm} km
              {activeEvent.distanceKm !== undefined ? ` · ${activeEvent.distanceKm} km dal tuo comune` : ''}
            </p>
          </div>
        )}
      </div>

      {/* Magnitude legend */}
      <div className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1 text-[11px] font-medium text-slate-600 dark:text-slate-400">
        {[
          { label: '< 2.0', color: '#64748B' },
          { label: '2.0–2.9', color: '#0EA5E9' },
          { label: '3.0–3.9', color: '#F59E0B' },
          { label: '4.0–4.9', color: '#EA580C' },
          { label: '≥ 5.0', color: '#DC2626' },
        ].map((item) => (
          <span key={item.label} className="inline-flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: item.color }}
              aria-hidden="true"
            />
            <span>M {item.label}</span>
          </span>
        ))}
        {municipalityPin && (
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rotate-45 bg-[#0B4F8C] border border-white shrink-0"
              aria-hidden="true"
            />
            <span>{municipalityPin.name}</span>
          </span>
        )}
      </div>
    </div>
  );
}
