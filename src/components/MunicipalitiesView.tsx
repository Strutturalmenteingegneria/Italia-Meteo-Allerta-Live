import { AlertTriangle, CheckCircle2, MapPin, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import { ALERT_META } from '../data/regions';
import type { MunicipalityStatusResponse, SavedMunicipality } from '../types';
import { WeatherIcon } from './WeatherIcon';

interface MunicipalitiesViewProps {
  municipalities: SavedMunicipality[];
  activeId: string | null;
  statusMap: Record<string, MunicipalityStatusResponse>;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onOpenSearch: () => void;
}

export function MunicipalitiesView({
  municipalities,
  activeId,
  statusMap,
  onSelect,
  onDelete,
  onOpenSearch,
}: MunicipalitiesViewProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            I tuoi comuni
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Aggiungi o gestisci i comuni italiani da monitorare.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenSearch}
          className="min-h-[44px] px-4 inline-flex items-center gap-2 rounded-lg bg-[#0B4F8C] text-white text-sm font-medium hover:bg-[#083D6D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Aggiungi comune</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {municipalities.map((m) => {
          const st = statusMap[m.id];
          const isActive = m.id === activeId;
          const level = st?.highestLevelToday ?? 'green';
          const meta = ALERT_META[level];

          return (
            <article
              key={m.id}
              className={`rounded-2xl bg-white dark:bg-[#131B26] border p-5 flex flex-col justify-between gap-4 transition-all civic-card ${
                isActive
                  ? 'border-[#0B4F8C] dark:border-sky-500/70'
                  : 'border-slate-200/90 dark:border-slate-800 hover:border-[#0B4F8C]/40 dark:hover:border-sky-500/40'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onSelect(m.id)}
                  className="text-left min-w-0 cursor-pointer group"
                >
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {m.region}
                    {m.province && m.province !== m.name ? ` · ${m.province}` : ''}
                  </p>
                  <h2 className="mt-0.5 text-xl font-bold text-slate-900 dark:text-slate-100 group-hover:text-[#0B4F8C] dark:group-hover:text-sky-400 transition-colors truncate">
                    {m.name}
                  </h2>
                  {(st?.dpcToday?.zoneName || m.dpcZone) && (
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
                      Zona: {st?.dpcToday?.zoneName || m.dpcZone}
                    </p>
                  )}
                </button>

                {st?.weather ? (
                  <div className="flex items-center gap-2 shrink-0">
                    <WeatherIcon
                      code={st.weather.current.weatherCode}
                      isDay={st.weather.current.isDay}
                      className="w-8 h-8"
                    />
                    <span className="text-2xl font-bold font-display text-slate-900 dark:text-slate-100 tabular-nums">
                      {st.weather.current.temperature}°
                    </span>
                  </div>
                ) : (
                  <MapPin className="w-5 h-5 text-slate-400 shrink-0" />
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${meta.textClass}`}>
                  {level === 'green' ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : level === 'red' ? (
                    <ShieldAlert className="w-4 h-4" />
                  ) : (
                    <AlertTriangle className="w-4 h-4" />
                  )}
                  <span>
                    {st ? `${meta.title} oggi` : 'Verifica in corso...'}
                  </span>
                </span>

                <button
                  type="button"
                  onClick={() => onDelete(m.id)}
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                  aria-label={`Rimuovi ${m.name}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </article>
          );
        })}

        <button
          type="button"
          onClick={onOpenSearch}
          className="min-h-[140px] rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-[#0B4F8C] dark:hover:border-sky-400 p-5 flex flex-col items-center justify-center gap-2 text-slate-600 dark:text-slate-400 hover:text-[#0B4F8C] dark:hover:text-sky-300 transition-colors cursor-pointer"
        >
          <Plus className="w-6 h-6" />
          <span className="text-sm font-medium">Aggiungi un comune dalla lista Italia</span>
        </button>
      </div>
    </div>
  );
}
