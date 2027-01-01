import type { AlertLevel, RegionalPortal } from '../types';

export const REGIONAL_PORTALS: RegionalPortal[] = [
  { region: 'Abruzzo', label: 'Centro Funzionale Abruzzo', url: 'https://allarmeteo.regione.abruzzo.it/' },
  { region: 'Basilicata', label: 'Centro Funzionale Basilicata', url: 'https://www.centrofunzionalebasilicata.it/' },
  { region: 'Calabria', label: 'Protezione Civile Calabria', url: 'https://www.protezionecivilecalabria.it/' },
  { region: 'Campania', label: 'Protezione Civile Campania', url: 'https://bollettinimeteo.regione.campania.it/' },
  { region: 'Emilia-Romagna', label: 'Allerta Meteo Emilia-Romagna', url: 'https://allertameteo.regione.emilia-romagna.it/' },
  { region: 'Friuli-Venezia Giulia', label: 'Protezione Civile FVG', url: 'https://www.protezionecivile.fvg.it/it/allerte' },
  { region: 'Lazio', label: 'Centro Funzionale Lazio', url: 'https://www.regione.lazio.it/enti/protezionecivile' },
  { region: 'Liguria', label: 'Allerta Liguria (ARPAL)', url: 'https://allertaliguria.regione.liguria.it/' },
  { region: 'Lombardia', label: 'Allerta Lombardia', url: 'https://www.allertalom.regione.lombardia.it/' },
  { region: 'Marche', label: 'Protezione Civile Marche', url: 'https://www.regione.marche.it/Regione-Utile/Protezione-Civile' },
  { region: 'Molise', label: 'Protezione Civile Molise', url: 'https://www.protezionecivile.molise.it/' },
  { region: 'Piemonte', label: 'ARPA Piemonte Allerte', url: 'https://www.arpa.piemonte.it/rischi_naturali/' },
  { region: 'Puglia', label: 'Protezione Civile Puglia', url: 'https://protezionecivile.puglia.it/' },
  { region: 'Sardegna', label: 'Sardegna Protezione Civile', url: 'https://www.sardegnaambiente.it/protezionecivile/' },
  { region: 'Sicilia', label: 'Protezione Civile Sicilia', url: 'https://www.protezionecivilesicilia.it/' },
  { region: 'Toscana', label: 'Allerte Meteo Toscana', url: 'https://www.regione.toscana.it/allertameteo' },
  { region: 'Trentino-Alto Adige', label: 'Protezione Civile Trento / Bolzano', url: 'https://allerte.provincia.tn.it/' },
  { region: 'Umbria', label: 'Centro Funzionale Umbria', url: 'https://www.cfumbria.it/' },
  { region: "Valle d'Aosta", label: "Centro Funzionale Valle d'Aosta", url: 'https://cf.regione.vda.it/' },
  { region: 'Veneto', label: 'Centro Funzionale Veneto', url: 'https://www.regione.veneto.it/web/protezione-civile/cfd' },
];

export const ALERT_LEVEL_ORDER: Record<AlertLevel, number> = {
  green: 0,
  yellow: 1,
  orange: 2,
  red: 3,
};

export interface AlertMeta {
  level: AlertLevel;
  shortLabel: string;
  title: string;
  criticalityLabel: string;
  surfaceClass: string;
  strongBgClass: string;
  textClass: string;
  borderClass: string;
  dotColor: string;
  guidance: string[];
}

export const ALERT_META: Record<AlertLevel, AlertMeta> = {
  green: {
    level: 'green',
    shortLabel: 'Verde',
    title: 'Nessuna allerta',
    criticalityLabel: 'Assenza di fenomeni significativi prevedibili',
    surfaceClass: 'bg-emerald-50 text-emerald-950 dark:bg-emerald-950/35 dark:text-emerald-100',
    strongBgClass: 'bg-emerald-700 text-white',
    textClass: 'text-emerald-800 dark:text-emerald-300',
    borderClass: 'border-emerald-200 dark:border-emerald-800/70',
    dotColor: '#15803D',
    guidance: [
      'Non sono previste criticità rilevanti sul territorio comunale.',
      'Mantieni comunque attive le notifiche per ricevere tempestivamente eventuali aggiornamenti straordinari.',
    ],
  },
  yellow: {
    level: 'yellow',
    shortLabel: 'Gialla',
    title: 'Allerta gialla',
    criticalityLabel: 'Ordinaria criticità',
    surfaceClass: 'bg-yellow-50 text-yellow-950 dark:bg-yellow-950/35 dark:text-yellow-100',
    strongBgClass: 'bg-yellow-500 text-slate-950',
    textClass: 'text-yellow-800 dark:text-yellow-300',
    borderClass: 'border-yellow-400/80 dark:border-yellow-600/70',
    dotColor: '#E6CE00',
    guidance: [
      'Presta attenzione in prossimità di corsi d’acqua, sottopassi stradali e aree soggette a ristagni.',
      'Verifica la stabilità di oggetti mobili su balconi o terrazzi in caso di temporali e raffiche di vento.',
      'Consulta gli aggiornamenti del bollettino regionale prima di spostamenti in auto.',
    ],
  },
  orange: {
    level: 'orange',
    shortLabel: 'Arancione',
    title: 'Allerta arancione',
    criticalityLabel: 'Moderata criticità',
    surfaceClass: 'bg-orange-50 text-orange-950 dark:bg-orange-950/40 dark:text-orange-100',
    strongBgClass: 'bg-orange-600 text-white',
    textClass: 'text-orange-800 dark:text-orange-300',
    borderClass: 'border-orange-300 dark:border-orange-700/70',
    dotColor: '#C2410C',
    guidance: [
      'Limita gli spostamenti non indispensabili e evita di transitare vicino a fiumi, argini e ponti.',
      'Non sostare o parcheggiare in sottopassi, garage seminterrati o aree depresse soggette ad allagamento.',
      'Segui scrupolosamente le indicazioni del Sindaco e della Protezione Civile locale.',
    ],
  },
  red: {
    level: 'red',
    shortLabel: 'Rossa',
    title: 'Allerta rossa',
    criticalityLabel: 'Elevata criticità',
    surfaceClass: 'bg-red-50 text-red-950 dark:bg-red-950/45 dark:text-red-100',
    strongBgClass: 'bg-red-700 text-white',
    textClass: 'text-red-800 dark:text-red-300',
    borderClass: 'border-red-300 dark:border-red-700/80',
    dotColor: '#B91C1C',
    guidance: [
      'Resta in luogo sicuro ed evita assolutamente ogni spostamento se non strettamente necessario o disposto dalle autorità.',
      'Allontanati da piani interrati, pianterreni a rischio allagamento, argini fluviali e versanti franosi.',
      'Tieni a portata di mano torcia, telefono carico e documenti essenziali; segui solo comunicazioni ufficiali.',
    ],
  },
};

export function compareAlertLevel(a: AlertLevel, b: AlertLevel): number {
  return ALERT_LEVEL_ORDER[a] - ALERT_LEVEL_ORDER[b];
}

export function maxAlertLevel(...levels: AlertLevel[]): AlertLevel {
  return levels.reduce<AlertLevel>((acc, curr) =>
    ALERT_LEVEL_ORDER[curr] > ALERT_LEVEL_ORDER[acc] ? curr : acc,
    'green'
  );
}

export function findRegionalPortal(regionName?: string): RegionalPortal {
  if (!regionName) {
    return {
      region: 'Italia',
      label: 'Dipartimento della Protezione Civile',
      url: 'https://mappe.protezionecivile.gov.it/it/mappe-rischi/bollettino-di-criticita/',
    };
  }
  const normalized = regionName
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z]/g, '');

  const found = REGIONAL_PORTALS.find((p) => {
    const pNorm = p.region
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z]/g, '');
    return pNorm.includes(normalized) || normalized.includes(pNorm);
  });

  return (
    found ?? {
      region: regionName,
      label: 'Dipartimento della Protezione Civile',
      url: 'https://mappe.protezionecivile.gov.it/it/mappe-rischi/bollettino-di-criticita/',
    }
  );
}

export const QUICK_CITIES = [
  { name: 'Roma', province: 'Roma', region: 'Lazio', lat: 41.89193, lon: 12.51133 },
  { name: 'Milano', province: 'Milano', region: 'Lombardia', lat: 45.46427, lon: 9.18951 },
  { name: 'Napoli', province: 'Napoli', region: 'Campania', lat: 40.85216, lon: 14.26811 },
  { name: 'Torino', province: 'Torino', region: 'Piemonte', lat: 45.07049, lon: 7.68682 },
  { name: 'Bologna', province: 'Bologna', region: 'Emilia-Romagna', lat: 44.49381, lon: 11.33875 },
  { name: 'Palermo', province: 'Palermo', region: 'Sicilia', lat: 38.13205, lon: 13.33561 },
  { name: 'Firenze', province: 'Firenze', region: 'Toscana', lat: 43.77925, lon: 11.24626 },
  { name: 'Bari', province: 'Bari', region: 'Puglia', lat: 41.12066, lon: 16.86982 },
];
