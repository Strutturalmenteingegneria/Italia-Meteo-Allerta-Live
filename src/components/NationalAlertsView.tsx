import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Maximize2,
  RefreshCw,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { ALERT_META } from '../data/regions';
import type { AlertLevel, NationalAlertsResponse } from '../types';
import { ItalyAlertMap } from './ItalyAlertMap';

interface NationalAlertsViewProps {
  data: NationalAlertsResponse | null;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
}

export function NationalAlertsView({ data, loading, error, onRefresh }: NationalAlertsViewProps) {
  const [day, setDay] = useState<'today' | 'tomorrow'>('today');
  const [levelFilter, setLevelFilter] = useState<'all' | AlertLevel>('all');
  const [zoomMap, setZoomMap] = useState(false);

  const isTomorrowPending =
    day === 'tomorrow' && Boolean(data?.bulletin.tomorrowPending);
  const zones = day === 'today' ? data?.todayAlerts ?? [] : data?.tomorrowAlerts ?? [];
  const counts = day === 'today' ? data?.stats.todayCounts : data?.stats.tomorrowCounts;
  const mapRefreshToken = `${data?.bulletin.timestamp || ''}|${data?.bulletin.effectiveDate || ''}`;

  const filteredZones = useMemo(
    () => (levelFilter === 'all' ? zones : zones.filter((z) => z.overallLevel === levelFilter)),
    [zones, levelFilter]
  );

  const groupedByRegion = useMemo(() => {
    const map = new Map<string, typeof filteredZones>();
    for (const z of filteredZones) {
      const list = map.get(z.region) ?? [];
      list.push(z);
      map.set(z.region, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [filteredZones]);

  const activePdf =
    day === 'today' ? data?.bulletin.attachments.todayPdf : data?.bulletin.attachments.tomorrowPdf;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Allerte nazionali
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {data?.bulletin.name || 'Bollettino ufficiale del Dipartimento della Protezione Civile'}
            {data?.bulletin.rolledOverFromYesterday ? ' · valido per oggi' : ''}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setDay('today')}
              className={`min-h-[38px] px-3.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                day === 'today'
                  ? 'bg-white dark:bg-[#131B26] text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Oggi
            </button>
            <button
              type="button"
              onClick={() => setDay('tomorrow')}
              className={`min-h-[38px] px-3.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                day === 'tomorrow'
                  ? 'bg-white dark:bg-[#131B26] text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Domani
            </button>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="min-h-[44px] px-3.5 inline-flex items-center gap-2 rounded-lg text-xs font-medium bg-white dark:bg-[#131B26] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Aggiorna</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/35 px-5 py-4 text-sm text-red-800 dark:text-red-200">
          {error}
        </div>
      )}

      {/* National zone count summary */}
      {isTomorrowPending ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B26] px-5 py-4 flex items-center gap-3 text-sm text-slate-700 dark:text-slate-300 civic-card">
          <Clock className="w-5 h-5 text-[#0B4F8C] dark:text-sky-400 shrink-0" />
          <span>Bollettino di domani non ancora emesso (atteso nel pomeriggio).</span>
        </div>
      ) : counts ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {(['red', 'orange', 'yellow', 'green'] as AlertLevel[]).map((lv) => {
            const meta = ALERT_META[lv];
            return (
              <div
                key={lv}
                className={`rounded-2xl border ${meta.borderClass} ${meta.surfaceClass} p-4`}
              >
                <p className="text-xs font-medium opacity-80">{meta.title}</p>
                <p className="mt-1 text-2xl font-bold font-display tabular-nums">
                  {counts[lv]}
                  <span className="ml-1.5 text-xs font-normal opacity-75">
                    {counts[lv] === 1 ? 'zona' : 'zone'}
                  </span>
                </p>
              </div>
            );
          })}
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Official DPC preview map */}
        <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#131B26] border border-slate-200/90 dark:border-slate-800 overflow-hidden civic-card">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Mappa di criticità ({day === 'today' ? 'oggi' : 'domani'})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Dipartimento della Protezione Civile
              </p>
            </div>
            <button
              type="button"
              onClick={() => setZoomMap(true)}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Ingrandisci mappa nazionale"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>

          <div className="bg-slate-50 dark:bg-slate-900/60 p-4 flex items-center justify-center min-h-[360px]">
            <ItalyAlertMap day={day} refreshToken={mapRefreshToken} />
          </div>

          <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-4 text-xs font-medium">
            {activePdf && !isTomorrowPending && (
              <a
                href={activePdf}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[#0B4F8C] dark:text-sky-300 hover:underline"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Bollettino PDF ufficiale</span>
              </a>
            )}
            <a
              href="https://mappe.protezionecivile.gov.it/it/mappe-rischi/bollettino-di-criticita/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:underline"
            >
              <span>Apri portale nazionale</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </section>

        {/* Alerted zones list */}
        <div className="lg:col-span-7 space-y-6">
          <section className="rounded-2xl bg-white dark:bg-[#131B26] border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 civic-card">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Zone con allerta attiva ({filteredZones.length})
              </h2>

              <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 overflow-x-auto no-scrollbar">
                {(
                  [
                    ['all', 'Tutte'],
                    ['yellow', 'Gialla'],
                    ['orange', 'Arancione'],
                    ['red', 'Rossa'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setLevelFilter(key)}
                    className={`min-h-[34px] px-2.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      levelFilter === key
                        ? 'bg-white dark:bg-[#131B26] text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {loading && !data ? (
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-16 rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
                ))}
              </div>
            ) : groupedByRegion.length === 0 ? (
              <div className="py-10 text-center">
                {isTomorrowPending ? (
                  <>
                    <Clock className="w-8 h-8 text-[#0B4F8C] dark:text-sky-400 mx-auto" />
                    <p className="mt-2 text-sm font-medium text-slate-800 dark:text-slate-200">
                      Bollettino di domani non ancora emesso (atteso nel pomeriggio).
                    </p>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                    <p className="mt-2 text-sm font-medium text-slate-800 dark:text-slate-200">
                      Nessuna zona in allerta per il filtro selezionato.
                    </p>
                  </>
                )}
              </div>
            ) : (
              <div className="space-y-5">
                {groupedByRegion.map(([region, regionZones]) => (
                  <div key={region}>
                    <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 pb-2 border-b border-slate-100 dark:border-slate-800">
                      {region}
                    </h3>
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {regionZones.map((z) => {
                        const meta = ALERT_META[z.overallLevel];
                        const risks = [
                          z.idraulico !== 'green' ? `Idraulico (${ALERT_META[z.idraulico].shortLabel})` : null,
                          z.temporali !== 'green' ? `Temporali (${ALERT_META[z.temporali].shortLabel})` : null,
                          z.idrogeologico !== 'green' ? `Idrogeologico (${ALERT_META[z.idrogeologico].shortLabel})` : null,
                        ].filter(Boolean);

                        return (
                          <div key={`${region}-${z.zoneName}`} className="py-3.5 flex items-start justify-between gap-4">
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                {z.zoneName}
                              </p>
                              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                                {risks.join(' · ') || meta.criticalityLabel}
                              </p>
                              {z.comuniSample.length > 0 && (
                                <p className="mt-1 text-xs text-slate-500 dark:text-slate-500 truncate">
                                  Tra i comuni: {z.comuniSample.join(', ')}
                                  {z.comuniCount > z.comuniSample.length ? ` (+${z.comuniCount - z.comuniSample.length})` : ''}
                                </p>
                              )}
                            </div>
                            <span
                              className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap shrink-0 ${meta.textClass}`}
                            >
                              {z.overallLevel === 'red' ? (
                                <ShieldAlert className="w-4 h-4" />
                              ) : (
                                <AlertTriangle className="w-4 h-4" />
                              )}
                              <span>{meta.shortLabel}</span>
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* MeteoAlarm regional warnings across Italy */}
          {data && data.meteoAlarmWarnings.length > 0 && (
            <section className="rounded-2xl bg-white dark:bg-[#131B26] border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 civic-card">
              <div className="flex items-baseline justify-between gap-2 mb-3">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Segnalazioni meteo attive in Italia
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  MeteoAlarm CAP
                </span>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto pr-1">
                {data.meteoAlarmWarnings.slice(0, 16).map((w) => (
                  <div key={w.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                        {w.region} · {w.eventIt}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        Scadenza: {new Date(w.expires).toLocaleString('it-IT', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                    <a
                      href={w.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-medium text-[#0B4F8C] dark:text-sky-300 hover:underline whitespace-nowrap shrink-0"
                    >
                      Info
                    </a>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* All 20 Regional Protezione Civile portals */}
      {data && (
        <section className="rounded-2xl bg-white dark:bg-[#131B26] border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 civic-card">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Portali regionali di Protezione Civile
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Accesso diretto ai Centri Funzionali Decentrati di tutte le regioni italiane
          </p>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {data.regionalPortals.map((portal) => (
              <a
                key={portal.region}
                href={portal.url}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[52px] px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-[#0B4F8C] dark:hover:border-sky-500/60 hover:bg-slate-50 dark:hover:bg-slate-800/40 flex items-center justify-between gap-2 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                    {portal.region}
                  </p>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </a>
            ))}
          </div>
        </section>
      )}

      {/* Fullscreen map dialog */}
      {zoomMap && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Mappa nazionale Protezione Civile ingrandita"
          onClick={() => setZoomMap(false)}
        >
          <button
            type="button"
            onClick={() => setZoomMap(false)}
            className="fixed top-4 right-4 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
            aria-label="Chiudi mappa"
          >
            <X className="w-5 h-5" />
          </button>
          <div
            className="w-full max-w-2xl rounded-2xl bg-white dark:bg-[#131B26] border border-slate-200 dark:border-slate-700 p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
              Mappa di criticità ({day === 'today' ? 'oggi' : 'domani'}) — {data?.bulletin.name}
            </p>
            <ItalyAlertMap day={day} refreshToken={mapRefreshToken} expanded />
          </div>
        </div>
      )}
    </div>
  );
}
