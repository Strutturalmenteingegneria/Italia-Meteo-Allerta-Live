import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Clock,
  CloudRain,
  Droplets,
  ExternalLink,
  Gauge,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sun,
  Sunrise,
  Sunset,
  Wind,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { ALERT_META } from '../data/regions';
import type {
  AlertLevel,
  MunicipalityStatusResponse,
  SavedMunicipality,
} from '../types';
import { ItalyAlertMap } from './ItalyAlertMap';
import { MunicipalOrdinanceCard } from './MunicipalOrdinanceCard';
import { RegionalSensorsCard } from './RegionalSensorsCard';
import { WeatherIcon } from './WeatherIcon';

interface OverviewViewProps {
  municipalities: SavedMunicipality[];
  activeMunicipality: SavedMunicipality;
  status: MunicipalityStatusResponse | null;
  loading: boolean;
  error: string | null;
  onSelectMunicipality: (id: string) => void;
  onRefresh: () => void;
  onOpenSearch: () => void;
}

const HERO_THEMES: Record<
  AlertLevel,
  { bg: string; glow: string; border: string; iconColor: string; labelColor: string }
> = {
  green: {
    bg: 'bg-gradient-to-br from-[#064E3B] via-[#047857] to-[#0B4F8C]',
    glow: 'radial-gradient(520px 320px at 88% 18%, rgba(74, 222, 128, 0.28), transparent 70%)',
    border: 'border-emerald-700/40 dark:border-emerald-500/30',
    iconColor: 'text-emerald-200',
    labelColor: 'text-emerald-100',
  },
  yellow: {
    bg: 'bg-gradient-to-br from-[#7A6300] via-[#947800] to-[#24303F]',
    glow: 'radial-gradient(520px 320px at 88% 18%, rgba(250, 224, 30, 0.24), transparent 70%)',
    border: 'border-yellow-500/50 dark:border-yellow-400/40',
    iconColor: 'text-yellow-200',
    labelColor: 'text-yellow-100',
  },
  orange: {
    bg: 'bg-gradient-to-br from-[#7C2D12] via-[#C2410C] to-[#1E293B]',
    glow: 'radial-gradient(520px 320px at 88% 18%, rgba(251, 146, 60, 0.32), transparent 70%)',
    border: 'border-orange-600/45 dark:border-orange-400/35',
    iconColor: 'text-orange-200',
    labelColor: 'text-orange-100',
  },
  red: {
    bg: 'bg-gradient-to-br from-[#7F1D1D] via-[#B91C1C] to-[#1E1B4B]',
    glow: 'radial-gradient(520px 320px at 88% 18%, rgba(248, 113, 113, 0.34), transparent 70%)',
    border: 'border-red-600/45 dark:border-red-400/35',
    iconColor: 'text-red-200',
    labelColor: 'text-red-100',
  },
};

const ON_DARK_LEVEL_TEXT: Record<AlertLevel, string> = {
  green: 'text-emerald-200',
  yellow: 'text-yellow-200',
  orange: 'text-orange-200',
  red: 'text-red-200',
};

function formatTimeIt(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('it-IT', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function tempToColor(temp: number): string {
  const stops: Array<[number, [number, number, number]]> = [
    [-5, [99, 102, 241]],  // icy indigo
    [2, [56, 189, 248]],   // cold sky blue
    [10, [34, 211, 238]],  // cool cyan
    [16, [52, 211, 153]],  // mild emerald
    [22, [250, 204, 21]],  // warm yellow
    [28, [249, 115, 22]],  // hot orange
    [35, [239, 68, 68]],   // scorching red
  ];
  if (temp <= stops[0][0]) return `rgb(${stops[0][1].join(', ')})`;
  const last = stops[stops.length - 1];
  if (temp >= last[0]) return `rgb(${last[1].join(', ')})`;
  for (let i = 0; i < stops.length - 1; i++) {
    const [t0, c0] = stops[i];
    const [t1, c1] = stops[i + 1];
    if (temp >= t0 && temp <= t1) {
      const f = (temp - t0) / (t1 - t0);
      const rgb = c0.map((ch, idx) => Math.round(ch + (c1[idx] - ch) * f));
      return `rgb(${rgb.join(', ')})`;
    }
  }
  return 'rgb(56, 189, 248)';
}

export function OverviewView({
  municipalities,
  activeMunicipality,
  status,
  loading,
  error,
  onSelectMunicipality,
  onRefresh,
  onOpenSearch,
}: OverviewViewProps) {
  const [selectedDay, setSelectedDay] = useState<'today' | 'tomorrow'>('today');
  const [expandedDay, setExpandedDay] = useState<string | null>(null);
  const [showGuidance, setShowGuidance] = useState(false);

  const isTomorrowPending =
    selectedDay === 'tomorrow' && Boolean(status?.bulletin.tomorrowPending);
  const activeLevel: AlertLevel =
    selectedDay === 'today'
      ? status?.highestLevelToday ?? 'green'
      : status?.highestLevelTomorrow ?? 'green';
  const activeMeta = ALERT_META[activeLevel];
  const heroTheme = HERO_THEMES[activeLevel];
  const activeZone = selectedDay === 'today' ? status?.dpcToday : status?.dpcTomorrow;
  const erLevels =
    selectedDay === 'today'
      ? status?.emiliaRomagna?.todayLevels
      : status?.emiliaRomagna?.tomorrowLevels;
  const regLevels =
    selectedDay === 'today'
      ? status?.regionalAlert?.todayLevels
      : status?.regionalAlert?.tomorrowLevels;

  const weather = status?.weather;
  const globalMin = weather?.daily.length
    ? Math.min(...weather.daily.map((d) => d.tempMin))
    : 0;
  const globalMax = weather?.daily.length
    ? Math.max(...weather.daily.map((d) => d.tempMax))
    : 1;
  const tempSpan = Math.max(1, globalMax - globalMin);

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Single-line municipality switcher + compact refresh */}
      <div className="flex items-center gap-2">
        <div className="flex-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0 py-0.5">
          {municipalities.map((m) => {
            const active = m.id === activeMunicipality.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelectMunicipality(m.id)}
                className={`min-h-[38px] px-3.5 rounded-xl text-sm font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#0B4F8C] text-white shadow-sm'
                    : 'bg-white dark:bg-[#131B26] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-[#0B4F8C]/50 dark:hover:border-sky-500/50'
                }`}
              >
                <span>{m.name}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={onOpenSearch}
            className="min-h-[38px] px-3 inline-flex items-center gap-1 rounded-xl text-xs font-medium text-[#0B4F8C] dark:text-sky-300 border border-dashed border-slate-300 dark:border-slate-700 hover:border-[#0B4F8C] dark:hover:border-sky-400 hover:bg-white/60 dark:hover:bg-slate-800/40 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            aria-label="Aggiungi comune"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Aggiungi comune</span>
            <span className="sm:hidden">Comune</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="min-h-[38px] w-[38px] sm:w-auto sm:px-3.5 inline-flex items-center justify-center gap-1.5 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#131B26] border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 civic-card"
          aria-label="Aggiorna dati meteo e allerte"
          title="Aggiorna"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">Aggiorna</span>
        </button>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/35 px-4 py-3 text-sm text-red-800 dark:text-red-200 flex items-center justify-between gap-3">
          <span className="text-xs sm:text-sm">{error}</span>
          <button
            type="button"
            onClick={onRefresh}
            className="min-h-[36px] px-3 rounded-lg bg-white dark:bg-red-900/40 border border-red-200 dark:border-red-800 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            Riprova
          </button>
        </div>
      )}

      {/* Main 12-column responsive dashboard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        {/* Left column (7 cols): Visual hero + quick 24h + alerts + ordinances + sensors + guidance */}
        <div className="lg:col-span-7 space-y-4 sm:space-y-6">
          <section
            className={`relative overflow-hidden rounded-3xl border ${heroTheme.border} ${heroTheme.bg} text-white p-4 sm:p-6 shadow-[0_18px_42px_-20px_rgba(15,23,42,0.5)] transition-colors`}
            aria-label="Stato allerta Protezione Civile"
          >
            <div
              className="absolute inset-0 pointer-events-none"
              style={{ backgroundImage: heroTheme.glow }}
              aria-hidden="true"
            />

            <div className="relative z-10 space-y-3.5">
              {/* Top row: location + Oggi/Domani switch */}
              <div className="flex items-start justify-between gap-2.5">
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-white/75 truncate">
                    {activeMunicipality.region}
                    {activeMunicipality.province &&
                    activeMunicipality.province !== activeMunicipality.name
                      ? ` · ${activeMunicipality.province}`
                      : ''}
                    {activeZone ? ` · ${activeZone.zoneName}` : ''}
                  </p>
                  <h1 className="mt-0.5 text-2xl sm:text-4xl font-bold tracking-tight text-white truncate">
                    {activeMunicipality.name}
                  </h1>
                  <p className={`mt-1 inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold ${heroTheme.labelColor}`}>
                    {isTomorrowPending ? (
                      <Clock className={`w-4 h-4 shrink-0 ${heroTheme.iconColor}`} />
                    ) : activeLevel === 'green' ? (
                      <CheckCircle2 className={`w-4 h-4 shrink-0 ${heroTheme.iconColor}`} />
                    ) : activeLevel === 'red' ? (
                      <ShieldAlert className={`w-4 h-4 shrink-0 ${heroTheme.iconColor}`} />
                    ) : (
                      <AlertTriangle className={`w-4 h-4 shrink-0 ${heroTheme.iconColor}`} />
                    )}
                    <span>
                      {isTomorrowPending
                        ? 'In attesa del bollettino di domani'
                        : activeMeta.title}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-0.5 p-1 rounded-xl bg-black/20 backdrop-blur-sm border border-white/15 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelectedDay('today')}
                    className={`min-h-[30px] px-2.5 sm:px-3 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      selectedDay === 'today'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-white/80 hover:text-white'
                    }`}
                  >
                    Oggi
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedDay('tomorrow')}
                    className={`min-h-[30px] px-2.5 sm:px-3 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      selectedDay === 'tomorrow'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-white/80 hover:text-white'
                    }`}
                  >
                    Domani
                  </button>
                </div>
              </div>

              {/* Visual centerpiece: Current weather (left) + Regional alert map (right) */}
              <div className="grid grid-cols-12 gap-3 items-center">
                <div className="col-span-6 sm:col-span-6 flex flex-col justify-center">
                  {weather ? (
                    <>
                      <div className="flex items-center gap-2.5">
                        <span className="text-4xl sm:text-5xl font-bold tracking-tight font-display text-white tabular-nums leading-none">
                          {weather.current.temperature}°
                        </span>
                        <WeatherIcon
                          code={weather.current.weatherCode}
                          isDay={weather.current.isDay}
                          className="w-10 h-10 sm:w-12 sm:h-12 shrink-0 drop-shadow-sm"
                        />
                      </div>
                      <p className="mt-1.5 text-xs font-medium text-white/90 truncate">
                        {weather.current.conditionLabel}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-white/80 tabular-nums">
                        {weather.daily[0] && (
                          <span>
                            {weather.daily[0].tempMin}° / {weather.daily[0].tempMax}°
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <Wind className="w-3 h-3 text-white/75" />
                          {weather.current.windSpeed} km/h
                        </span>
                        {weather.daily[0] && weather.daily[0].precipitationProbabilityMax >= 10 && (
                          <span className="inline-flex items-center gap-1">
                            <CloudRain className="w-3 h-3 text-white/75" />
                            {weather.daily[0].precipitationProbabilityMax}%
                          </span>
                        )}
                      </div>
                    </>
                  ) : loading ? (
                    <div className="h-20 rounded-xl bg-white/10 animate-pulse" />
                  ) : (
                    <p className="text-xs text-white/80">
                      Meteo locale momentaneamente non disponibile.
                    </p>
                  )}
                </div>

                <div className="col-span-6 sm:col-span-6 rounded-2xl bg-slate-950/55 border border-white/15 backdrop-blur-sm p-2 sm:p-3 flex flex-col items-center justify-center">
                  <ItalyAlertMap
                    day={selectedDay}
                    region={status?.municipality.region || activeMunicipality.region}
                    highlightZone={activeZone?.zoneName}
                    refreshToken={`${status?.bulletin.timestamp || ''}|${status?.bulletin.effectiveDate || ''}`}
                    onDarkSurface
                    compact
                    hideLegend
                  />
                </div>
              </div>

              {/* 3 Compact DPC Risk Indicators (single row even on mobile!) */}
              {loading && !status ? (
                <div className="h-14 rounded-xl bg-white/10 animate-pulse" />
              ) : (
                <>
                  {activeZone ? (
                    <div className="pt-3 border-t border-white/15 grid grid-cols-3 gap-2">
                      {[
                        { key: 'idraulico', title: 'Idraulico', icon: Droplets, data: activeZone.idraulico },
                        { key: 'temporali', title: 'Temporali', icon: Zap, data: activeZone.temporali },
                        { key: 'idrogeologico', title: 'Idrogeol.', icon: CloudRain, data: activeZone.idrogeologico },
                      ].map(({ key, title, icon: Icon, data }) => {
                        const dotColor =
                          data.level === 'red'
                            ? 'bg-red-400'
                            : data.level === 'orange'
                              ? 'bg-orange-400'
                              : data.level === 'yellow'
                                ? 'bg-yellow-300'
                                : 'bg-emerald-300';
                        return (
                          <div
                            key={key}
                            className="rounded-xl bg-white/12 border border-white/15 backdrop-blur-sm px-2.5 py-2 flex flex-col gap-1"
                          >
                            <div className="flex items-center justify-between gap-1 text-[11px] font-medium text-white/80">
                              <span className="truncate">{title}</span>
                              <Icon className="w-3.5 h-3.5 text-white/75 shrink-0" />
                            </div>
                            <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${ON_DARK_LEVEL_TEXT[data.level]}`}>
                              <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`} />
                              <span className="truncate">{ALERT_META[data.level].shortLabel}</span>
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ) : isTomorrowPending ? (
                    <div className="pt-3 border-t border-white/15 text-xs text-white/85 flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 shrink-0 text-white/75" />
                      <span>Bollettino di domani atteso nel pomeriggio.</span>
                    </div>
                  ) : null}

                  {/* Official Emilia-Romagna regional API block (when applicable) */}
                  {status?.emiliaRomagna && erLevels && Object.keys(erLevels).length > 0 && (
                    <div className="pt-3 border-t border-white/15">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[11px] font-semibold text-white">
                          Bollettino regionale Emilia-Romagna
                        </p>
                        {status.emiliaRomagna.pdfUrl && (
                          <a
                            href={status.emiliaRomagna.pdfUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[11px] font-medium text-white/90 underline underline-offset-2 inline-flex items-center gap-1 hover:text-white"
                          >
                            <span>PDF</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
                        {Object.entries(erLevels).map(([label, lv]) => (
                          <span key={label} className="inline-flex items-center gap-1">
                            <span className="text-white/75">{label}:</span>
                            <strong className={`font-semibold ${ON_DARK_LEVEL_TEXT[lv]}`}>
                              {ALERT_META[lv].shortLabel}
                            </strong>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Official regional Protezione Civile alert block (Liguria, Piemonte, VdA, Lombardia, Calabria, Toscana) */}
                  {status?.regionalAlert && regLevels && Object.keys(regLevels).length > 0 && (
                    <div className="pt-3 border-t border-white/15">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[11px] font-semibold text-white">
                          {status.regionalAlert.sourceLabel}
                          {status.regionalAlert.zoneCode ? ` · ${status.regionalAlert.zoneCode}` : ''}
                        </p>
                        <a
                          href={status.regionalAlert.portalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] font-medium text-white/90 underline underline-offset-2 inline-flex items-center gap-1 hover:text-white"
                        >
                          <span>Portale</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
                        {Object.entries(regLevels).map(([label, lv]) => (
                          <span key={label} className="inline-flex items-center gap-1">
                            <span className="text-white/75">{label}:</span>
                            <strong className={`font-semibold ${ON_DARK_LEVEL_TEXT[lv]}`}>
                              {ALERT_META[lv].shortLabel}
                            </strong>
                          </span>
                        ))}
                      </div>
                      {status.regionalAlert.note && (
                        <p className="mt-1.5 text-[11px] leading-snug text-white/75 line-clamp-2">
                          {status.regionalAlert.note}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Ultra-compact footer meta + links */}
                  {status && (
                    <div className="pt-2.5 border-t border-white/15 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-[11px] text-white/75">
                      <span className="tabular-nums truncate">
                        Bollettino {formatTimeIt(status.bulletin.publishedAt)}
                        {status.bulletin.rolledOverFromYesterday && selectedDay === 'today'
                          ? ' · valido per oggi'
                          : ''}
                      </span>
                      <div className="flex items-center gap-3 font-medium text-white/90 shrink-0">
                        <a
                          href={status.regionalPortal.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 hover:text-white underline underline-offset-2"
                        >
                          <span>Portale</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                        <a
                          href={status.bulletin.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 hover:text-white underline underline-offset-2"
                        >
                          <span>DPC</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </section>

          {/* Visual 24-hour weather strip — placed right under Hero so it's visible with minimal/no scroll! */}
          <section className="rounded-2xl bg-white dark:bg-[#131B26] border border-slate-200/90 dark:border-slate-800 p-4 sm:p-5 civic-card">
            <div className="flex items-baseline justify-between gap-2 mb-3">
              <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100">
                Prossime 24 ore
              </h2>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Scorri per ora
              </span>
            </div>

            {loading && !weather ? (
              <div className="h-24 rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
            ) : weather ? (
              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5 -mx-1 px-1">
                {weather.hourly.map((h, idx) => (
                  <div
                    key={h.time}
                    className={`min-w-[60px] sm:min-w-[68px] flex flex-col items-center py-2.5 px-1.5 rounded-2xl border text-center shrink-0 transition-colors ${
                      idx === 0
                        ? 'bg-[#0B4F8C] text-white border-[#0B4F8C] shadow-sm'
                        : 'bg-slate-50/90 dark:bg-slate-900/60 border-slate-200/70 dark:border-slate-800 hover:border-[#0B4F8C]/40 dark:hover:border-sky-500/40'
                    }`}
                  >
                    <span
                      className={`text-[11px] font-medium font-mono tabular-nums ${
                        idx === 0 ? 'text-sky-100' : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {h.hourLabel}
                    </span>
                    <div className="my-1.5">
                      <WeatherIcon code={h.weatherCode} isDay={h.isDay} className="w-5 h-5 sm:w-6 sm:h-6" />
                    </div>
                    <span
                      className={`text-sm font-semibold font-mono tabular-nums ${
                        idx === 0 ? 'text-white' : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {h.temperature}°
                    </span>
                    {h.precipitationProbability >= 10 && (
                      <span
                        className={`mt-0.5 text-[10px] font-mono tabular-nums ${
                          idx === 0
                            ? h.precipitationProbability >= 30
                              ? 'text-sky-100 font-semibold'
                              : 'text-sky-200/80'
                            : h.precipitationProbability >= 30
                              ? 'text-[#0B4F8C] dark:text-sky-400 font-medium'
                              : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {h.precipitationProbability}%
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Previsioni orarie momentaneamente non disponibili.
              </p>
            )}
          </section>

          {/* MeteoAlarm CAP weather notices (informational only, never classified as Protezione Civile alerts) */}
          {status && status.meteoAlarmWarnings.length > 0 && (
            <section className="rounded-2xl bg-white dark:bg-[#131B26] border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 civic-card">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Segnalazioni meteo ({status.municipality.region})
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  MeteoAlarm · non costituisce allerta PC
                </span>
              </div>
              <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                {status.meteoAlarmWarnings.slice(0, 4).map((w) => (
                  <div key={w.id} className="py-3 first:pt-1 last:pb-0 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {w.eventIt}
                      </p>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                        Segnalazione valida fino al {formatTimeIt(w.expires)}
                      </p>
                    </div>
                    <a
                      href={w.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[36px] px-2.5 inline-flex items-center gap-1 text-xs font-medium text-[#0B4F8C] dark:text-sky-300 hover:underline shrink-0"
                    >
                      <span>Dettagli</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Municipal Ordinances & Albo Pretorio (prominent during active alerts, compact on green days) */}
          <MunicipalOrdinanceCard
            municipalityName={activeMunicipality.name}
            region={status?.municipality.region || activeMunicipality.region}
            highestLevel={
              status
                ? status.highestLevelToday === 'red' || status.highestLevelTomorrow === 'red'
                  ? 'red'
                  : status.highestLevelToday === 'orange' || status.highestLevelTomorrow === 'orange'
                    ? 'orange'
                    : status.highestLevelToday === 'yellow' || status.highestLevelTomorrow === 'yellow'
                      ? 'yellow'
                      : 'green'
                : 'green'
            }
            refreshToken={status?.fetchedAt}
          />

          {/* Live Regional Sensor Network (OMIRL, ARPA Lombardia/Piemonte, ARPAE ER, PC FVG, Meteotrentino/BZ) */}
          <RegionalSensorsCard
            region={status?.municipality.region || activeMunicipality.region}
            lat={activeMunicipality.lat}
            lon={activeMunicipality.lon}
            municipalityName={activeMunicipality.name}
            refreshToken={status?.fetchedAt}
          />

          {/* Civic self-protection guidance (collapsed on mobile, expanded on desktop) */}
          <section className="rounded-2xl bg-white dark:bg-[#131B26] border border-slate-200/90 dark:border-slate-800 p-4 sm:p-6 civic-card">
            <button
              type="button"
              onClick={() => setShowGuidance((v) => !v)}
              className="w-full flex items-center justify-between gap-2 text-left sm:pointer-events-none cursor-pointer"
            >
              <div>
                <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100">
                  Comportamenti consigliati
                </h2>
                <p className="mt-0.5 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                  {isTomorrowPending
                    ? 'Norme generali di autoprotezione'
                    : `Norme di autoprotezione · ${activeMeta.title}`}
                </p>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 sm:hidden transition-transform duration-200 shrink-0 ${
                  showGuidance ? 'rotate-180' : ''
                }`}
              />
            </button>
            <ul
              className={`${showGuidance ? 'block' : 'hidden'} sm:block mt-3.5 space-y-2.5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed`}
            >
              {activeMeta.guidance.map((tip, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span className="font-mono text-xs text-[#0B4F8C] dark:text-sky-400 font-semibold mt-0.5 shrink-0 tabular-nums">
                    0{i + 1}.
                  </span>
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* Right column (5 cols): 7-day forecast + weather parameters detail */}
        <div className="lg:col-span-5 space-y-4 sm:space-y-6">
          {/* Compact weather parameters grid (full temp hero already sits above the fold on mobile!) */}
          <section className="rounded-2xl bg-white dark:bg-[#131B26] border border-slate-200/90 dark:border-slate-800 p-4 sm:p-6 civic-card">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100">
                Dettagli meteo
              </h2>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Open-Meteo
              </span>
            </div>

            {loading && !weather ? (
              <div className="mt-3 h-28 rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
            ) : weather ? (
              <>
                <div className="mt-3 hidden lg:flex rounded-2xl bg-gradient-to-br from-sky-50 via-white to-slate-50 dark:from-sky-950/35 dark:via-slate-900/40 dark:to-slate-900/20 border border-slate-200/70 dark:border-slate-800/80 p-4 items-center justify-between gap-4">
                  <div>
                    <p className="text-5xl font-bold tracking-tight font-display text-slate-900 dark:text-white tabular-nums">
                      {weather.current.temperature}°
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-200">
                      {weather.current.conditionLabel}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      Percepita {weather.current.apparentTemperature}°
                      {weather.daily[0] && (
                        <> · Max {weather.daily[0].tempMax}° / Min {weather.daily[0].tempMin}°</>
                      )}
                    </p>
                  </div>
                  <WeatherIcon
                    code={weather.current.weatherCode}
                    isDay={weather.current.isDay}
                    className="w-16 h-16 shrink-0"
                  />
                </div>

                <div className="mt-3 lg:mt-4 grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl bg-slate-50/80 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800/80 p-3">
                    <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <Wind className="w-3.5 h-3.5 text-[#0B4F8C] dark:text-sky-400" /> Vento
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                      {weather.current.windSpeed} km/h
                      <span className="block text-[11px] font-sans font-normal text-slate-500 dark:text-slate-400">
                        Raffiche {weather.current.windGusts} km/h
                      </span>
                    </p>
                  </div>

                  <div className="rounded-xl bg-slate-50/80 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800/80 p-3">
                    <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <Droplets className="w-3.5 h-3.5 text-[#0B4F8C] dark:text-sky-400" /> Umidità
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                      {weather.current.humidity}%
                      <span className="block text-[11px] font-sans font-normal text-slate-500 dark:text-slate-400">
                        Nuvolosità {weather.current.cloudCover}%
                      </span>
                    </p>
                  </div>

                  <div className="rounded-xl bg-slate-50/80 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800/80 p-3">
                    <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <CloudRain className="w-3.5 h-3.5 text-[#0B4F8C] dark:text-sky-400" /> Precipitazioni
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                      {weather.current.precipitation} mm
                      {weather.daily[0] && (
                        <span className="block text-[11px] font-sans font-normal text-slate-500 dark:text-slate-400">
                          Oggi {weather.daily[0].precipitationSum} mm ({weather.daily[0].precipitationProbabilityMax}%)
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="rounded-xl bg-slate-50/80 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800/80 p-3">
                    <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <Gauge className="w-3.5 h-3.5 text-[#0B4F8C] dark:text-sky-400" /> Pressione
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                      {weather.current.pressure} hPa
                      {weather.daily[0] && (
                        <span className="block text-[11px] font-sans font-normal text-slate-500 dark:text-slate-400">
                          Indice UV max {weather.daily[0].uvIndexMax}
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                {weather.daily[0] && (
                  <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                    <span className="inline-flex items-center gap-1.5">
                      <Sunrise className="w-4 h-4 text-amber-500" />
                      Alba <strong className="font-mono text-slate-800 dark:text-slate-200">{weather.daily[0].sunrise}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Sunset className="w-4 h-4 text-orange-500" />
                      Tramonto <strong className="font-mono text-slate-800 dark:text-slate-200">{weather.daily[0].sunset}</strong>
                    </span>
                  </div>
                )}
              </>
            ) : (
              <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                Dati meteo non disponibili.
              </p>
            )}
          </section>

          {/* 7-day forecast */}
          <section className="rounded-2xl bg-white dark:bg-[#131B26] border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 civic-card">
            <div className="flex items-baseline justify-between gap-2 mb-3">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Previsioni 7 giorni
              </h2>
              {weather?.daily.length ? (
                <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  Scala {globalMin}° – {globalMax}° · tocca per dettagli
                </span>
              ) : null}
            </div>

            {loading && !weather ? (
              <div className="space-y-2">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="h-12 rounded-lg bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
                ))}
              </div>
            ) : weather ? (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/90">
                {weather.daily.map((day, idx) => {
                  const isToday = idx === 0;
                  const isExpanded = expandedDay === day.date;
                  const leftPct = ((day.tempMin - globalMin) / tempSpan) * 100;
                  const widthPct = Math.max(10, ((day.tempMax - day.tempMin) / tempSpan) * 100);
                  const midTemp = (day.tempMin + day.tempMax) / 2;
                  const barGradient = `linear-gradient(90deg, ${tempToColor(day.tempMin)}, ${tempToColor(midTemp)}, ${tempToColor(day.tempMax)})`;
                  const currentPct = isToday
                    ? Math.max(
                        leftPct,
                        Math.min(
                          Math.min(100, leftPct + widthPct),
                          ((weather.current.temperature - globalMin) / tempSpan) * 100
                        )
                      )
                    : null;

                  return (
                    <div key={day.date} className="first:pt-0.5 last:pb-0.5">
                      <button
                        type="button"
                        onClick={() => setExpandedDay(isExpanded ? null : day.date)}
                        className="w-full min-h-[50px] py-2.5 grid grid-cols-[54px_38px_30px_1fr_30px_16px] sm:grid-cols-[68px_40px_32px_1fr_32px_18px] items-center gap-2 text-left rounded-xl hover:bg-slate-50/90 dark:hover:bg-slate-800/40 -mx-1.5 px-1.5 transition-colors cursor-pointer"
                      >
                        <span
                          className={`text-sm truncate ${
                            isToday
                              ? 'font-bold text-slate-900 dark:text-white'
                              : 'font-medium text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {day.dayLabel}
                        </span>

                        <div className="flex flex-col items-center justify-center leading-none">
                          <WeatherIcon code={day.weatherCode} isDay className="w-5 h-5" />
                          {day.precipitationProbabilityMax >= 10 && (
                            <span
                              className={`mt-0.5 text-[10px] font-mono tabular-nums font-semibold ${
                                day.precipitationProbabilityMax >= 30
                                  ? 'text-[#0B4F8C] dark:text-sky-400'
                                  : 'text-slate-400 dark:text-slate-500'
                              }`}
                            >
                              {day.precipitationProbabilityMax}%
                            </span>
                          )}
                        </div>

                        <span className="text-right text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {day.tempMin}°
                        </span>

                        <div className="relative h-2.5 rounded-full bg-slate-100 dark:bg-slate-800/90">
                          <div
                            className="absolute inset-y-0 rounded-full shadow-xs"
                            style={{
                              left: `${leftPct}%`,
                              width: `${Math.min(100 - leftPct, widthPct)}%`,
                              background: barGradient,
                            }}
                          />
                          {isToday && currentPct !== null && (
                            <span
                              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-white border-2 border-[#0B4F8C] dark:border-slate-950 shadow-sm"
                              style={{ left: `${currentPct}%` }}
                              title={`Adesso: ${weather.current.temperature}°`}
                            />
                          )}
                        </div>

                        <span className="text-left text-xs font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                          {day.tempMax}°
                        </span>

                        <ChevronDown
                          className={`w-3.5 h-3.5 text-slate-400 dark:text-slate-500 transition-transform duration-200 ${
                            isExpanded ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      {isExpanded && (
                        <div className="mb-2.5 mx-1 rounded-xl bg-slate-50/90 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-800 px-3 py-2.5 space-y-2">
                          <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                            {day.conditionLabel}
                            {isToday && (
                              <span className="ml-1.5 text-slate-500 dark:text-slate-400 font-normal">
                                · Adesso {weather.current.temperature}°
                              </span>
                            )}
                          </p>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-slate-600 dark:text-slate-400 tabular-nums">
                            <span className="inline-flex items-center gap-1.5">
                              <CloudRain className="w-3.5 h-3.5 text-[#0B4F8C] dark:text-sky-400 shrink-0" />
                              {day.precipitationSum} mm ({day.precipitationProbabilityMax}%)
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <Wind className="w-3.5 h-3.5 text-[#0B4F8C] dark:text-sky-400 shrink-0" />
                              max {day.windSpeedMax} km/h
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <Sun className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                              UV max {day.uvIndexMax}
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <Sunrise className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                              {day.sunrise} – {day.sunset}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Previsioni settimanali non disponibili.
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
