import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  CloudRain,
  Droplets,
  ExternalLink,
  FileText,
  Gauge,
  Info,
  Mail,
  ShieldAlert,
  Thermometer,
  Zap,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { ALERT_META, findRegionalPortal } from '../data/regions';
import type { AlertLevel, MunicipalityStatusResponse, SavedMunicipality } from '../types';

interface InfoViewProps {
  activeMunicipality: SavedMunicipality | null;
  activeStatus: MunicipalityStatusResponse | null;
}

const LEVELS: AlertLevel[] = ['green', 'yellow', 'orange', 'red'];

const RISK_TYPES = [
  {
    key: 'idraulico',
    title: 'Rischio idraulico',
    icon: Droplets,
    description:
      'Piene e possibili esondazioni di fiumi, torrenti e canali con allagamenti delle aree golenali e dei centri abitati attraversati dal reticolo idrografico.',
  },
  {
    key: 'temporali',
    title: 'Temporali',
    icon: Zap,
    description:
      'Fenomeni intensi e rapidi, spesso localizzati e difficili da prevedere nel punto esatto: fulminazioni, grandinate, raffiche di vento e possibili allagamenti lampo.',
  },
  {
    key: 'idrogeologico',
    title: 'Rischio idrogeologico',
    icon: CloudRain,
    description:
      'Frane, smottamenti, caduta massi, ruscellamento superficiale e allagamenti causati da piogge persistenti o intense su versanti e rete fognaria urbana.',
  },
];

const THRESHOLD_LEGEND = [
  {
    color: 'bg-emerald-500',
    label: 'Sotto soglia (< 70% di S1)',
    detail: 'Valore nella norma rispetto alla prima soglia di riferimento ufficiale.',
  },
  {
    color: 'bg-amber-400',
    label: 'Vicino a S1 (≥ 70% di S1)',
    detail: 'Avvicinamento al primo livello di attenzione; utile monitorare l’evoluzione.',
  },
  {
    color: 'bg-amber-500',
    label: 'Oltre S1 · Attenzione',
    detail: 'Superata la prima soglia idrometrica o pluviometrica fissata dall’ente regionale.',
  },
  {
    color: 'bg-orange-500',
    label: 'Oltre S2 · Preallarme',
    detail: 'Superata la seconda soglia: prestare massima cautela vicino a corsi d’acqua e sottopassi.',
  },
  {
    color: 'bg-red-600',
    label: 'Oltre S3 · Pericolo',
    detail: 'Superata la soglia di criticità elevata: attenersi alle disposizioni della Protezione Civile.',
  },
];

const OPEN_DATA_SOURCES = [
  {
    name: 'Dipartimento della Protezione Civile (DPC)',
    desc: 'Bollettini e zone di criticità nazionali',
    url: 'https://mappe.protezionecivile.gov.it/it/mappe-rischi/bollettino-di-criticita/',
    license: 'CC BY 4.0',
  },
  {
    name: 'INGV — Istituto Nazionale di Geofisica e Vulcanologia',
    desc: 'Eventi sismici in tempo reale',
    url: 'https://terremoti.ingv.it/',
    license: 'CC BY 4.0',
  },
  {
    name: 'Meteo 3R · ARPA Piemonte / ARPAL Liguria / CF VdA',
    desc: 'Sensori meteo-idrometrici e soglie ufficiali',
    url: 'https://www.meteo3r.it/',
    license: 'CC BY 4.0',
  },
  {
    name: 'ARPA Lombardia · ARPAE ER · PC FVG · Meteotrentino · ODH BZ',
    desc: 'Reti sensori regionali e provinciali',
    url: 'https://allertameteo.regione.emilia-romagna.it/',
    license: 'Open Data PA',
  },
  {
    name: 'MeteoAlarm (EUMETNET)',
    desc: 'Segnalazioni meteo europee (non costituiscono allerta PC)',
    url: 'https://meteoalarm.org/',
    license: 'CC BY 4.0',
  },
  {
    name: 'Italia Meteo Network',
    desc: 'Stazioni volontarie di supporto entro 50 km',
    url: 'https://italiameteonetwork.it/',
    license: 'CC BY 4.0',
  },
  {
    name: 'Open-Meteo',
    desc: 'Previsioni meteo orarie e 7 giorni (uso non commerciale)',
    url: 'https://open-meteo.com/',
    license: 'CC BY 4.0',
  },
  {
    name: 'OpenStreetMap / Nominatim · IndicePA',
    desc: 'Geolocalizzazione inversa e recapiti ufficiali Comuni',
    url: 'https://www.openstreetmap.org/copyright',
    license: 'ODbL / IODL 2.0',
  },
];

export function InfoView({ activeMunicipality, activeStatus }: InfoViewProps) {
  const activeAlertLevel: AlertLevel = activeStatus?.highestLevelToday ?? 'green';
  const [selectedLevel, setSelectedLevel] = useState<AlertLevel>(activeAlertLevel);

  useEffect(() => {
    setSelectedLevel(activeAlertLevel);
  }, [activeAlertLevel]);

  const regionalPortal =
    activeStatus?.regionalPortal ?? findRegionalPortal(activeMunicipality?.region);
  const selectedMeta = ALERT_META[selectedLevel];
  const currentRegion = activeStatus?.municipality.region || activeMunicipality?.region;

  return (
    <div className="space-y-4 sm:space-y-6 max-w-4xl mx-auto">
      {/* Author & Civic Project Card */}
      <section className="rounded-3xl bg-gradient-to-br from-[#07264A] via-[#0B4F8C] to-[#0E7490] text-white p-5 sm:p-7 shadow-[0_18px_42px_-20px_rgba(15,23,42,0.45)] border border-sky-900/30">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
            <Info className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              Informazioni e guide
            </h1>
            <p className="mt-2 text-sm sm:text-[15px] leading-relaxed text-sky-50 font-medium">
              Un progetto civico gratuito sviluppato da Ing. Davide Bellegoni · Strutturalmente Ingegneria · Volontario di Protezione Civile.
            </p>
            <p className="mt-2.5 text-xs leading-relaxed text-sky-100/85">
              Applicazione indipendente senza pubblicità né scopi commerciali, pensata per consultare rapidamente allerte ufficiali, sensori regionali, ordinanze comunali e sismi vicino a casa. Non è uno strumento istituzionale e non sostituisce i canali ufficiali di Protezione Civile.
            </p>
          </div>
        </div>
      </section>

      {/* Behavioral guidance by alert level + regional reference */}
      <section className="rounded-2xl bg-white dark:bg-[#131B26] border border-slate-200/90 dark:border-slate-800 p-4 sm:p-6 civic-card space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#0B4F8C] dark:text-sky-400 shrink-0" />
              <span>Norme di comportamento per livello di allerta</span>
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {activeMunicipality
                ? `Riferimento attivo: ${activeMunicipality.name} (${currentRegion}). Seleziona un colore per leggere le buone pratiche.`
                : 'Seleziona un livello di allerta per consultare le buone pratiche di autoprotezione.'}
            </p>
          </div>
        </div>

        {/* Interactive alert level selector */}
        <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
          {LEVELS.map((lv) => {
            const meta = ALERT_META[lv];
            const isSelected = selectedLevel === lv;
            const isActiveToday = activeMunicipality !== null && activeAlertLevel === lv;
            return (
              <button
                key={lv}
                type="button"
                onClick={() => setSelectedLevel(lv)}
                className={`min-h-[44px] px-2 py-2 rounded-xl border text-xs font-semibold transition-all flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                  isSelected
                    ? `${meta.strongBgClass} border-transparent shadow-sm`
                    : 'bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${isSelected ? 'bg-white' : ''}`}
                    style={!isSelected ? { backgroundColor: meta.dotColor } : undefined}
                  />
                  <span>{meta.shortLabel}</span>
                </span>
                {isActiveToday && (
                  <span className={`text-[10px] font-normal leading-none ${isSelected ? 'text-white/90' : 'text-slate-500 dark:text-slate-400'}`}>
                    oggi
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Selected level guidance */}
        <div
          className={`rounded-2xl border p-4 space-y-2.5 ${selectedMeta.surfaceClass} ${selectedMeta.borderClass}`}
        >
          <div className="flex items-center gap-2">
            {selectedLevel === 'green' ? (
              <CheckCircle2 className="w-5 h-5 shrink-0" />
            ) : selectedLevel === 'red' ? (
              <ShieldAlert className="w-5 h-5 shrink-0" />
            ) : (
              <AlertTriangle className="w-5 h-5 shrink-0" />
            )}
            <div>
              <p className="text-sm font-bold leading-tight">{selectedMeta.title}</p>
              <p className="text-xs opacity-80">{selectedMeta.criticalityLabel}</p>
            </div>
          </div>

          <ul className="space-y-2 text-xs sm:text-sm leading-relaxed pt-1">
            {selectedMeta.guidance.map((tip, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="font-mono text-xs font-bold opacity-75 mt-0.5 shrink-0">
                  0{i + 1}.
                </span>
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Official regional & national behavior references */}
        <div className="rounded-xl bg-slate-50/90 dark:bg-slate-900/55 border border-slate-200/70 dark:border-slate-800 p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Indicazioni ufficiali {currentRegion ? `· ${currentRegion}` : 'nazionali'}
            </p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
              Per le norme specifiche del territorio, le ordinanze e le mappe di autoprotezione fai sempre riferimento al portale regionale e alla campagna nazionale Io Non Rischio.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={regionalPortal.url}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[38px] px-3 rounded-xl bg-[#0B4F8C] text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#083D6D] transition-colors whitespace-nowrap"
            >
              <span>{regionalPortal.label}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <a
              href="https://iononrischio.protezionecivile.it/"
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[38px] px-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-[#0B4F8C] dark:text-sky-300 inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
            >
              <span>Io Non Rischio</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {/* 3 risk typologies explained */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-3">
            Tipologie di allerta (Protezione Civile)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {RISK_TYPES.map(({ key, title, icon: Icon, description }) => (
              <div
                key={key}
                className="rounded-xl bg-slate-50/80 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800 p-3 space-y-1.5"
              >
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <Icon className="w-3.5 h-3.5 text-[#0B4F8C] dark:text-sky-400 shrink-0" />
                  <span>{title}</span>
                </p>
                <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                  {description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Legends */}
      <section className="rounded-2xl bg-white dark:bg-[#131B26] border border-slate-200/90 dark:border-slate-800 p-4 sm:p-6 civic-card space-y-5">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <Gauge className="w-4 h-4 text-[#0B4F8C] dark:text-sky-400 shrink-0" />
          <span>Legenda dei simboli e delle barre</span>
        </h2>

        {/* Alert colors legend */}
        <div className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Colori mappa e allerte
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {LEVELS.map((lv) => {
              const meta = ALERT_META[lv];
              return (
                <div
                  key={lv}
                  className="flex items-start gap-2.5 rounded-xl bg-slate-50/80 dark:bg-slate-900/50 border border-slate-200/60 dark:border-slate-800 px-3 py-2.5"
                >
                  <span
                    className="w-3 h-3 rounded-full mt-0.5 shrink-0"
                    style={{ backgroundColor: meta.dotColor }}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {meta.shortLabel} · {meta.title}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      {meta.criticalityLabel}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 pt-1">
            Le <strong>segnalazioni meteo MeteoAlarm</strong> (es. vento forte o nebbia) sono mostrate solo a scopo informativo e <strong>non</strong> modificano il colore dell’allerta di Protezione Civile.
          </p>
        </div>

        {/* Sensor thresholds legend */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Soglie dei sensori regionali (S1 / S2 / S3)
          </h3>
          <div className="space-y-1.5">
            {THRESHOLD_LEGEND.map((item) => (
              <div key={item.label} className="flex items-start gap-2.5 text-xs">
                <span className={`w-2.5 h-2.5 rounded-full mt-1 shrink-0 ${item.color}`} />
                <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                  <strong className="font-semibold text-slate-800 dark:text-slate-200">
                    {item.label}:
                  </strong>{' '}
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">
            Le tacche verticali sulla barra di ogni stazione segnano la posizione esatta delle soglie S1, S2 e S3 definite dall’ente gestore.
          </p>
        </div>

        {/* Temperature bars legend */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Thermometer className="w-3.5 h-3.5 text-[#0B4F8C] dark:text-sky-400" />
            <span>Barre temperatura (previsioni 7 giorni)</span>
          </h3>
          <div className="h-2.5 w-full max-w-sm rounded-full bg-gradient-to-r from-indigo-500 via-cyan-400 via-emerald-400 via-yellow-400 to-orange-500" />
          <div className="flex justify-between max-w-sm text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            <span>Freddo (&lt; 0 °C)</span>
            <span>Mite (~15 °C)</span>
            <span>Caldo (&gt; 28 °C)</span>
          </div>
          <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
            Ogni barra mostra l’intervallo tra la minima (sinistra) e la massima (destra) del giorno rispetto alla scala dell’intera settimana. Il pallino bianco sulla riga di <strong>Oggi</strong> indica la temperatura attuale.
          </p>
        </div>
      </section>

      {/* Open Data sources & licenses */}
      <section className="rounded-2xl bg-white dark:bg-[#131B26] border border-slate-200/90 dark:border-slate-800 p-4 sm:p-6 civic-card space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Fonti dati e licenze
          </h2>
          <a
            href="https://creativecommons.org/licenses/by/4.0/deed.it"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-medium text-[#0B4F8C] dark:text-sky-300 hover:underline inline-flex items-center gap-1"
          >
            <span>Licenza CC BY 4.0</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          I dati sono aggregati e rielaborati graficamente «così come sono» a partire da sorgenti pubbliche aperte. Eventuali ritardi, errori o indisponibilità dipendono dai rispettivi portali di origine.
        </p>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {OPEN_DATA_SOURCES.map((src) => (
            <div key={src.name} className="py-2.5 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <a
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 hover:text-[#0B4F8C] dark:hover:text-sky-300 inline-flex items-center gap-1"
                >
                  <span className="truncate">{src.name}</span>
                  <ExternalLink className="w-3 h-3 shrink-0 opacity-60" />
                </a>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{src.desc}</p>
              </div>
              <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 shrink-0 pt-0.5">
                {src.license}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Privacy Policy, Terms & Contact (Play Store requirement) */}
      <section className="rounded-2xl bg-white dark:bg-[#131B26] border border-slate-200/90 dark:border-slate-800 p-4 sm:p-5 civic-card flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#0B4F8C] dark:text-sky-400 shrink-0" />
            <span>Privacy, termini e contatti</span>
          </h2>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Nessun account, nessuna pubblicità e dati preferiti salvati solo sul tuo dispositivo.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href="/privacy-policy.html"
            className="min-h-[38px] px-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <span>Privacy Policy</span>
            <ExternalLink className="w-3 h-3 opacity-60" />
          </a>
          <a
            href="/terms.html"
            className="min-h-[38px] px-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <span>Termini d’uso</span>
            <ExternalLink className="w-3 h-3 opacity-60" />
          </a>
          <a
            href="mailto:strutturalmenteing@gmail.com"
            className="min-h-[38px] px-3 rounded-xl bg-[#0B4F8C]/10 dark:bg-sky-500/15 text-xs font-medium text-[#0B4F8C] dark:text-sky-300 inline-flex items-center gap-1.5 hover:bg-[#0B4F8C]/15 dark:hover:bg-sky-500/25 transition-colors whitespace-nowrap"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Contatta</span>
          </a>
        </div>
      </section>
    </div>
  );
}
