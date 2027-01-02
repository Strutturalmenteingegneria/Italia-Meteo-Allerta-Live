import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import * as webpush from 'web-push';
import type {
  AlertLevel,
  BulletinMeta,
  CurrentWeather,
  DailyForecastItem,
  DpcZoneRisks,
  EarthquakeEvent,
  EarthquakesResponse,
  EmiliaRomagnaAlert,
  HourlyForecastItem,
  ItalyComuneItem,
  MapZonePath,
  MeteoAlarmWarning,
  MunicipalOrdinancesResponse,
  MunicipalityStatusResponse,
  NationalAlertsResponse,
  NationalMapResponse,
  NationalZoneAlert,
  OrdinanceLinkItem,
  RegionalAlertOverlay,
  RegionalPortal,
  RegionalSensorReading,
  RegionalSensorsResponse,
  SearchMunicipalityResult,
  SensorCategory,
  SensorThresholds,
  ThresholdStatus,
  WeatherPayload,
} from './src/types.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const DPC_REPO = 'pcm-dpc/DPC-Bollettini-Criticita-Idrogeologica-Idraulica';
const DPC_RAW_BASE = `https://raw.githubusercontent.com/${DPC_REPO}/master`;
const DPC_NATIONAL_MAP = 'https://mappe.protezionecivile.gov.it/it/mappe-rischi/bollettino-di-criticita/';
const METEOALARM_FEED = 'https://feeds.meteoalarm.org/feeds/meteoalarm-legacy-atom-italy';
const ER_ALERT_API = 'https://allertameteo.regione.emilia-romagna.it/o/get-stato-allerta';

const REGIONAL_PORTALS: RegionalPortal[] = [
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

function canonicalizeRegionName(input?: string): string {
  const s = (input || '').trim();
  if (!s) return 'Italia';
  const n = normalizeText(s);
  if (n.includes('abruzz')) return 'Abruzzo';
  if (n.includes('basilic')) return 'Basilicata';
  if (n.includes('calabr')) return 'Calabria';
  if (n.includes('campan')) return 'Campania';
  if (n.includes('emilia') || n.includes('romagn')) return 'Emilia-Romagna';
  if (n.includes('friuli') || n.includes('venezia giulia')) return 'Friuli-Venezia Giulia';
  if (n.includes('lazio')) return 'Lazio';
  if (n.includes('ligur')) return 'Liguria';
  if (n.includes('lombard')) return 'Lombardia';
  if (n.includes('march')) return 'Marche';
  if (n.includes('molis')) return 'Molise';
  if (n.includes('piemont') || n.includes('piedmont')) return 'Piemonte';
  if (n.includes('pugl') || n.includes('apuli')) return 'Puglia';
  if (n.includes('sardeg') || n.includes('sardin')) return 'Sardegna';
  if (n.includes('sicil')) return 'Sicilia';
  if (n.includes('toscan') || n.includes('tuscan')) return 'Toscana';
  if (
    n.includes('trentino') ||
    n.includes('bolzano') ||
    n.includes('trento') ||
    n.includes('alto adige') ||
    n.includes('south tyrol')
  ) {
    return 'Trentino-Alto Adige';
  }
  if (n.includes('umbri')) return 'Umbria';
  if (n.includes('aosta') || n.includes('vallee')) return "Valle d'Aosta";
  if (n.includes('venet')) return 'Veneto';
  return s;
}

function normalizeMeteoAlarmRegion(areaDesc: string): string {
  return canonicalizeRegionName(areaDesc);
}

const LEVEL_ORDER: Record<AlertLevel, number> = {
  green: 0,
  yellow: 1,
  orange: 2,
  red: 3,
};

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’`-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseDpcLevel(raw?: string): AlertLevel {
  const s = (raw || '').toLowerCase();
  if (s.includes('rossa') || s.includes('elevata')) return 'red';
  if (s.includes('arancione') || s.includes('moderata')) return 'orange';
  if (s.includes('gialla') || s.includes('ordinaria')) return 'yellow';
  return 'green';
}

function cleanDpcLabel(raw?: string, fallbackLevel?: AlertLevel): string {
  if (!raw || !raw.trim()) {
    if (fallbackLevel === 'red') return 'Elevata criticità / Allerta rossa';
    if (fallbackLevel === 'orange') return 'Moderata criticità / Allerta arancione';
    if (fallbackLevel === 'yellow') return 'Ordinaria criticità / Allerta gialla';
    return 'Assenza di fenomeni significativi prevedibili';
  }
  return raw
    .replace(/NESSUNA ALLERTA/gi, 'Nessuna allerta')
    .replace(/ALLERTA GIALLA/gi, 'Allerta gialla')
    .replace(/ALLERTA ARANCIONE/gi, 'Allerta arancione')
    .replace(/ALLERTA ROSSA/gi, 'Allerta rossa')
    .replace(/CRITICITA'/gi, 'criticità')
    .trim();
}

function maxLevel(...levels: AlertLevel[]): AlertLevel {
  return levels.reduce<AlertLevel>(
    (acc, curr) => (LEVEL_ORDER[curr] > LEVEL_ORDER[acc] ? curr : acc),
    'green'
  );
}

function findRegionalPortal(regionName?: string): RegionalPortal {
  if (!regionName) {
    return {
      region: 'Italia',
      label: 'Dipartimento della Protezione Civile',
      url: DPC_NATIONAL_MAP,
    };
  }
  const n = normalizeText(regionName).replace(/\s+/g, '');
  const found = REGIONAL_PORTALS.find((p) => {
    const pn = normalizeText(p.region).replace(/\s+/g, '');
    return pn.includes(n) || n.includes(pn);
  });
  return (
    found ?? {
      region: regionName,
      label: 'Dipartimento della Protezione Civile',
      url: DPC_NATIONAL_MAP,
    }
  );
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCharCode(Number(dec)));
}

function parseBulletinHtmlLines(html?: string): string[] {
  if (!html) return [];
  return decodeHtmlEntities(html)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line.length > 0 && !line.startsWith('Per la giornata di'));
}

function parseRegionZoneMapFromHtml(html?: string): Map<string, string> {
  const map = new Map<string, string>();
  const lines = parseBulletinHtmlLines(html);
  for (const line of lines) {
    const colonIdx = line.indexOf(':');
    if (colonIdx <= 0 || colonIdx > 30) continue;
    const regionPart = line.slice(0, colonIdx).trim();
    const zonesPart = line.slice(colonIdx + 1).trim();
    if (/CRITICITA|ALLERTA/i.test(regionPart)) continue;
    for (const z of zonesPart.split(',')) {
      const zn = normalizeText(z);
      if (zn.length >= 3) {
        map.set(zn, canonicalizeRegionName(regionPart));
      }
    }
  }
  return map;
}

interface ParsedGeoZone {
  zoneName: string;
  region: string;
  overallLevel: AlertLevel;
  overallLabel: string;
  idraulico: { level: AlertLevel; label: string };
  temporali: { level: AlertLevel; label: string };
  idrogeologico: { level: AlertLevel; label: string };
  comuni: string[];
  comuniNormalized: string[];
  featureIndex: number;
}

interface CachedBulletin {
  meta: BulletinMeta;
  todayZones: ParsedGeoZone[];
  tomorrowZones: ParsedGeoZone[];
  todayPaths: MapZonePath[];
  tomorrowPaths: MapZonePath[];
  todayFeatures: RawGeoFeature[];
  tomorrowFeatures: RawGeoFeature[];
  regionMapCache: Map<string, NationalMapResponse>;
  allComuni: ItalyComuneItem[];
  zoneCentroids: Map<string, { lat: number; lon: number }>;
  comuneToTodayZone: Map<string, ParsedGeoZone>;
  comuneToTomorrowZone: Map<string, ParsedGeoZone>;
  comuneRegionGuess: Map<string, string>;
  fetchedAt: number;
}

let bulletinCache: CachedBulletin | null = null;
let bulletinInFlight: Promise<CachedBulletin> | null = null;
let meteoAlarmCache: { items: MeteoAlarmWarning[]; fetchedAt: number } | null = null;
let erCache: { data: EmiliaRomagnaAlert | null; fetchedAt: number } | null = null;
const weatherCache = new Map<string, { data: WeatherPayload; fetchedAt: number }>();

const DPC_TS_CACHE_FILE = '/tmp/allerta_comune_dpc_ts.txt';
const BULLETIN_TTL_MS = 10 * 60 * 1000;
const METEOALARM_TTL_MS = 10 * 60 * 1000;
const ER_TTL_MS = 10 * 60 * 1000;
const WEATHER_TTL_MS = 15 * 60 * 1000;
let openMeteoCooldownUntil = 0;

async function fetchWithTimeout(url: string, init?: RequestInit, timeoutMs = 10000): Promise<globalThis.Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

interface RawGeoFeature {
  geometry?: {
    type?: string;
    coordinates?: unknown;
  };
  properties?: {
    'Rappresentata nella mappa'?: string;
    'Per rischio idraulico'?: string;
    'Per rischio temporali'?: string;
    'Per rischio idrogeologico'?: string;
    'Nome zona'?: string;
    Regione?: string;
    Comuni?: string[];
  };
}

// Web Mercator projection fitted cleanly to Italy bbox inside 600x720 SVG viewBox
const MAP_W = 600;
const MAP_H = 720;
const MAP_PAD = 18;
const ITALY_MIN_LON = 6.55;
const ITALY_MAX_LON = 18.6;
const ITALY_MIN_LAT = 35.42;
const ITALY_MAX_LAT = 47.18;

function mercY(lat: number): number {
  const rad = (lat * Math.PI) / 180;
  return Math.log(Math.tan(Math.PI / 4 + rad / 2));
}

const MERC_MIN_Y = mercY(ITALY_MIN_LAT);
const MERC_MAX_Y = mercY(ITALY_MAX_LAT);
const LON_SPAN = ITALY_MAX_LON - ITALY_MIN_LON;
const LAT_SPAN = MERC_MAX_Y - MERC_MIN_Y;
const LON_RAD_SCALE = (Math.PI / 180);
const MAP_SCALE = Math.min(
  (MAP_W - MAP_PAD * 2) / (LON_SPAN * LON_RAD_SCALE),
  (MAP_H - MAP_PAD * 2) / LAT_SPAN
);
const MAP_OFFSET_X = (MAP_W - LON_SPAN * LON_RAD_SCALE * MAP_SCALE) / 2;
const MAP_OFFSET_Y = (MAP_H - LAT_SPAN * MAP_SCALE) / 2;

function projectLonLat(lon: number, lat: number): [number, number] {
  const x = MAP_OFFSET_X + (lon - ITALY_MIN_LON) * LON_RAD_SCALE * MAP_SCALE;
  const y = MAP_OFFSET_Y + (MERC_MAX_Y - mercY(lat)) * MAP_SCALE;
  return [x, y];
}

function buildRingPath(ring: number[][], minStepPx = 1.4): { d: string; area: number } | null {
  if (!Array.isArray(ring) || ring.length < 3) return null;
  const pts: Array<[number, number]> = [];
  let prevX = -9999;
  let prevY = -9999;

  for (let i = 0; i < ring.length; i++) {
    const coord = ring[i];
    if (!coord || typeof coord[0] !== 'number' || typeof coord[1] !== 'number') continue;
    const [x, y] = projectLonLat(coord[0], coord[1]);
    if (i === 0 || i === ring.length - 1 || Math.hypot(x - prevX, y - prevY) >= minStepPx) {
      pts.push([x, y]);
      prevX = x;
      prevY = y;
    }
  }
  if (pts.length < 3) return null;

  let area2 = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    area2 += x1 * y2 - x2 * y1;
  }
  const area = Math.abs(area2) / 2;
  const d =
    pts
      .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
      .join('') + 'Z';
  return { d, area };
}

function buildFeaturePath(geometry?: { type?: string; coordinates?: unknown }): string {
  if (!geometry?.coordinates || !geometry.type) return '';
  const polygons: number[][][][] =
    geometry.type === 'Polygon'
      ? [geometry.coordinates as number[][][]]
      : geometry.type === 'MultiPolygon'
      ? (geometry.coordinates as number[][][][])
      : [];

  const rings: Array<{ d: string; area: number }> = [];
  for (const poly of polygons) {
    if (!Array.isArray(poly)) continue;
    for (const ring of poly) {
      const built = buildRingPath(ring, 1.3);
      if (built) rings.push(built);
    }
  }
  if (rings.length === 0) return '';
  const maxArea = Math.max(...rings.map((r) => r.area));
  // Drop tiny noise specks while always preserving at least the main ring and visible islands
  return rings
    .filter((r) => r.area >= 0.8 || r.area === maxArea)
    .map((r) => r.d)
    .join('');
}

function computeZoneCentroid(geometry?: { type?: string; coordinates?: unknown }): { lat: number; lon: number } | null {
  if (!geometry?.coordinates || !geometry.type) return null;
  let sumLon = 0;
  let sumLat = 0;
  let count = 0;
  const walk = (arr: unknown) => {
    if (!Array.isArray(arr) || arr.length === 0) return;
    if (typeof arr[0] === 'number' && typeof arr[1] === 'number') {
      sumLon += arr[0];
      sumLat += arr[1];
      count += 1;
      return;
    }
    for (const child of arr) walk(child);
  };
  walk(geometry.coordinates);
  if (count === 0) return null;
  return { lat: Number((sumLat / count).toFixed(4)), lon: Number((sumLon / count).toFixed(4)) };
}

function buildMapPaths(features: RawGeoFeature[], parsedZones: ParsedGeoZone[]): MapZonePath[] {
  const out: MapZonePath[] = [];
  const limit = Math.min(features.length, parsedZones.length);
  for (let i = 0; i < limit; i++) {
    const z = parsedZones[i];
    const d = buildFeaturePath(features[i]?.geometry);
    if (!d) continue;
    out.push({
      zoneName: z.zoneName,
      region: z.region,
      overallLevel: z.overallLevel,
      idraulico: z.idraulico.level,
      temporali: z.temporali.level,
      idrogeologico: z.idrogeologico.level,
      comuniCount: z.comuni.length,
      d,
    });
  }
  // Paint green zones first and alerted zones last so colored borders stay crisp on top
  out.sort((a, b) => LEVEL_ORDER[a.overallLevel] - LEVEL_ORDER[b.overallLevel]);
  return out;
}

function buildRegionalMap(
  features: RawGeoFeature[],
  parsedZones: ParsedGeoZone[],
  targetRegion: string
): { viewBox: string; zones: MapZonePath[] } {
  const canonicalTarget = canonicalizeRegionName(targetRegion);
  const matching: Array<{ feature: RawGeoFeature; zone: ParsedGeoZone }> = [];

  for (let i = 0; i < Math.min(features.length, parsedZones.length); i++) {
    const z = parsedZones[i];
    if (canonicalizeRegionName(z.region) === canonicalTarget) {
      matching.push({ feature: features[i], zone: z });
    }
  }

  if (matching.length === 0) {
    return { viewBox: `0 0 ${MAP_W} ${MAP_H}`, zones: [] };
  }

  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  const walkBounds = (arr: unknown) => {
    if (!Array.isArray(arr) || arr.length === 0) return;
    if (typeof arr[0] === 'number' && typeof arr[1] === 'number') {
      if (arr[0] < minLon) minLon = arr[0];
      if (arr[0] > maxLon) maxLon = arr[0];
      if (arr[1] < minLat) minLat = arr[1];
      if (arr[1] > maxLat) maxLat = arr[1];
      return;
    }
    for (const child of arr) walkBounds(child);
  };
  for (const m of matching) {
    if (m.feature.geometry?.coordinates) walkBounds(m.feature.geometry.coordinates);
  }
  if (!Number.isFinite(minLon) || !Number.isFinite(minLat)) {
    return { viewBox: `0 0 ${MAP_W} ${MAP_H}`, zones: [] };
  }

  const rW = 440;
  const rH = 380;
  const rPad = 24;
  const yMin = mercY(minLat);
  const yMax = mercY(maxLat);
  const lonSpan = Math.max(0.05, maxLon - minLon);
  // yMin/yMax are Web Mercator radians (~0.017 rad per degree at 45°N), not degrees
  const latSpan = Math.max(0.001, yMax - yMin);
  const scale = Math.min(
    (rW - rPad * 2) / (lonSpan * LON_RAD_SCALE),
    (rH - rPad * 2) / latSpan
  );
  const offX = (rW - lonSpan * LON_RAD_SCALE * scale) / 2;
  const offY = (rH - latSpan * scale) / 2;

  const projectLocal = (lon: number, lat: number): [number, number] => [
    offX + (lon - minLon) * LON_RAD_SCALE * scale,
    offY + (yMax - mercY(lat)) * scale,
  ];

  const buildLocalRing = (ring: number[][]): { d: string; area: number } | null => {
    if (!Array.isArray(ring) || ring.length < 3) return null;
    const pts: Array<[number, number]> = [];
    let px = -9999;
    let py = -9999;
    for (let i = 0; i < ring.length; i++) {
      const c = ring[i];
      if (!c || typeof c[0] !== 'number' || typeof c[1] !== 'number') continue;
      const [x, y] = projectLocal(c[0], c[1]);
      if (i === 0 || i === ring.length - 1 || Math.hypot(x - px, y - py) >= 1.1) {
        pts.push([x, y]);
        px = x;
        py = y;
      }
    }
    if (pts.length < 3) return null;
    let area2 = 0;
    for (let i = 0; i < pts.length; i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[(i + 1) % pts.length];
      area2 += x1 * y2 - x2 * y1;
    }
    return {
      d: pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join('') + 'Z',
      area: Math.abs(area2) / 2,
    };
  };

  const zones: MapZonePath[] = [];
  for (const m of matching) {
    const g = m.feature.geometry;
    if (!g?.coordinates || !g.type) continue;
    const polys: number[][][][] =
      g.type === 'Polygon'
        ? [g.coordinates as number[][][]]
        : g.type === 'MultiPolygon'
        ? (g.coordinates as number[][][][])
        : [];
    const rings: Array<{ d: string; area: number }> = [];
    for (const poly of polys) {
      if (!Array.isArray(poly)) continue;
      for (const ring of poly) {
        const b = buildLocalRing(ring);
        if (b) rings.push(b);
      }
    }
    if (rings.length === 0) continue;
    const maxArea = Math.max(...rings.map((r) => r.area));
    const d = rings
      .filter((r) => r.area >= 0.7 || r.area === maxArea)
      .map((r) => r.d)
      .join('');
    zones.push({
      zoneName: m.zone.zoneName,
      region: m.zone.region,
      overallLevel: m.zone.overallLevel,
      idraulico: m.zone.idraulico.level,
      temporali: m.zone.temporali.level,
      idrogeologico: m.zone.idrogeologico.level,
      comuniCount: m.zone.comuni.length,
      d,
    });
  }

  zones.sort((a, b) => LEVEL_ORDER[a.overallLevel] - LEVEL_ORDER[b.overallLevel]);
  return { viewBox: `0 0 ${rW} ${rH}`, zones };
}

function guessRegionFromZoneName(zoneName: string, htmlRegionMap: Map<string, string>): string {
  const zn = normalizeText(zoneName);
  if (htmlRegionMap.has(zn)) return canonicalizeRegionName(htmlRegionMap.get(zn)!);
  if (/^basi-/i.test(zoneName)) return 'Basilicata';
  if (/^marc-/i.test(zoneName)) return 'Marche';
  // Disambiguate cross-region keywords before broader regional regexes
  if (/aosta|dora\s*baltea|cervino|monte\s*bianco|cogne|valsavarenche|rh[eê]mes|valgrisenche|valdigne|dorsale\s+settentrionale/i.test(zoneName)) return "Valle d'Aosta";
  if (/friul|isonzo|isont|carso|carnia|julie|fvg|udine|gorizia|tagliamento\s+e\s+del\s+torre|livenza\s+e\s+del\s+lemene/i.test(zoneName)) return 'Friuli-Venezia Giulia';
  if (/trent|bolzan|alto\s*adige|isarco|val\s*venosta|pusteria/i.test(zoneName)) return 'Trentino-Alto Adige';
  if (/molis|biferno|trigno|frentani|^litoranea$|alto\s*volturno\s*-\s*medio\s*sangro/i.test(zoneName)) return 'Molise';
  if (/venet|adige|brenta|piave|livenza|tagliamento|po\s*e\s*brondolo|alto\s*piave|basso\s*piave|dolomiti|feltrino|cismon|euganei|berici|bacchiglione/i.test(zoneName)) return 'Veneto';
  if (/campan|vesuv|cilento|volturno|sarno|picentini|sele|partenio|irpin|tanagro/i.test(zoneName)) return 'Campania';
  if (/bologn|moden|reggian|parmen|piacentin|ferrar|ravenn|romagnol|forli|cesen|emilian/i.test(zoneName)) return 'Emilia-Romagna';
  if (/calabr|jonico|jionico|tirrenic[oa]\s*(sett|centro|mer)/i.test(zoneName)) return 'Calabria';
  if (/sicil|simeto|etn|peloritan|ible|messin|palerm|catan|siracus|trapan|eolie|egadi|ustica|pantelleria|pelagie|versante\s+(ionico|tirrenico)|sud-occidentale|sud-orientale|centro-meridionale|centro-settentrionale|nord-occidentale|nord-orientale/i.test(zoneName)) return 'Sicilia';
  if (/lombard|milanes|comasc|brescian|bergamas|mantovan|paves|valtellin|lario|orobi|ticin|adda|valchiavenna|iseo|verbano|garda|nodo\s*idraulico|varesin|valcamonica|laghi\s+e\s+prealpi|alta\s+pianura\s+orientale|bassa\s+pianura|^pianura\s+centrale$/i.test(zoneName)) return 'Lombardia';
  if (/piemont|toce|sesia|tanaro|bormida|scrivia|stura|belbo|dora\s*riparia|pianura\s*sett|pianura\s*to|orco|lanzo|sangone|susa|chisone|pellice|cuneese/i.test(zoneName)) return 'Piemonte';
  if (/ligur|bacini\s+liguri|bacini\s*marittimi/i.test(zoneName)) return 'Liguria';
  if (/toscan|arno|serchio|magra|ombrone|bisenzio|sieve|valdelsa|etruria|fiora|albegna|valdichian|valtiberina|casentin|mugell|lunigian|versili|garfagnan|elba|arcipelag|^reno$|^isole$/i.test(zoneName)) return 'Toscana';
  if (/umbri|chiascio|topino|nestore|narni|orviet|nera\s*-\s*corno|chiani|^alto\s*tevere$|^medio\s*tevere$/i.test(zoneName)) return 'Umbria';
  if (/laz[io]|tevere|aniene|liri|bacini\s*costieri\s*(nord|sud)|roma|rieti/i.test(zoneName)) return 'Lazio';
  if (/pugl|gargano|tavoliere|salento|bradanic|basso\s*fortore|ofanto|murgia|lato\s+e\s+del\s+lenne|sub-appennino\s+dauno/i.test(zoneName)) return 'Puglia';
  if (/sardeg|campidan|gallur|logudor|iglesient|montevecchi|tirso|flumendosa/i.test(zoneName)) return 'Sardegna';
  if (/abruzz|tordino|vomano|pescara|marsica|peligna|sangro|atern|fucino/i.test(zoneName)) return 'Abruzzo';
  if (/basilic|sinni|agri|basento|bradano|cavone/i.test(zoneName)) return 'Basilicata';
  if (/march|tronto|metauro|esino|potenza|chienti|tenna|ascoli/i.test(zoneName)) return 'Marche';
  return 'Italia';
}

function parseGeoZones(features: RawGeoFeature[], htmlRegionMap: Map<string, string>): ParsedGeoZone[] {
  return features
    .map((f, idx) => {
      const p = f.properties || {};
      const rawName = (p['Nome zona'] || 'Zona di allerta').trim();
      const zoneName = rawName
        .replace(/d\?Aosta/gi, "d'Aosta")
        .replace(/d\?Ayas/gi, "d'Ayas")
        .replace(/\s*,\s*/g, ', ')
        .replace(/\s+/g, ' ');
      const rawOverall = p['Rappresentata nella mappa'];
      const rawIdr = p['Per rischio idraulico'];
      const rawTemp = p['Per rischio temporali'];
      const rawIdro = p['Per rischio idrogeologico'];

      const idrLevel = parseDpcLevel(rawIdr);
      const tempLevel = parseDpcLevel(rawTemp);
      const idroLevel = parseDpcLevel(rawIdro);
      const overallLevel = maxLevel(parseDpcLevel(rawOverall), idrLevel, tempLevel, idroLevel);

      const comuni = Array.isArray(p.Comuni) ? p.Comuni.map((c) => String(c).trim()).filter(Boolean) : [];
      const region = p.Regione
        ? canonicalizeRegionName(String(p.Regione))
        : guessRegionFromZoneName(zoneName, htmlRegionMap);

      return {
        zoneName,
        region,
        overallLevel,
        overallLabel: cleanDpcLabel(rawOverall, overallLevel),
        idraulico: { level: idrLevel, label: cleanDpcLabel(rawIdr, idrLevel) },
        temporali: { level: tempLevel, label: cleanDpcLabel(rawTemp, tempLevel) },
        idrogeologico: { level: idroLevel, label: cleanDpcLabel(rawIdro, idroLevel) },
        comuni,
        comuniNormalized: comuni.map((c) => normalizeText(c)),
        featureIndex: idx,
      };
    })
    .filter((z) => z.zoneName.length > 0);
}

function readSavedTimestamp(): string | null {
  try {
    if (fs.existsSync(DPC_TS_CACHE_FILE)) {
      const saved = fs.readFileSync(DPC_TS_CACHE_FILE, 'utf8').trim();
      if (/^\d{8}_\d{4}$/.test(saved)) return saved;
    }
  } catch {
    // Ignore disk cache errors
  }
  return null;
}

function saveTimestamp(ts: string): void {
  try {
    fs.writeFileSync(DPC_TS_CACHE_FILE, ts, 'utf8');
  } catch {
    // Ignore disk cache errors
  }
}

async function getLatestBulletinTimestamp(): Promise<string> {
  // 1. Primary source: official DPC web portal (no GitHub API rate limit)
  try {
    const pageRes = await fetchWithTimeout(
      DPC_NATIONAL_MAP,
      { headers: { 'User-Agent': 'AllertaComune-PWA/1.0' } },
      10000
    );
    if (pageRes.ok) {
      const html = await pageRes.text();
      const matches = html.match(/\b(20\d{6}_\d{4})\b/g);
      if (matches && matches.length > 0) {
        const latest = Array.from(new Set(matches)).sort().pop()!;
        saveTimestamp(latest);
        return latest;
      }
    }
  } catch {
    // Continue to fallback
  }

  // 2. Fallback: GitHub API
  try {
    const commitsRes = await fetchWithTimeout(
      `https://api.github.com/repos/${DPC_REPO}/commits?per_page=1`,
      { headers: { 'User-Agent': 'AllertaComune-PWA/1.0' } },
      8000
    );
    if (!commitsRes.ok) {
      throw new Error(`GitHub API HTTP ${commitsRes.status}`);
    }
    const commits = (await commitsRes.json()) as Array<{ sha?: string }>;
    const latestSha = commits[0]?.sha;
    if (!latestSha) throw new Error('Nessun commit DPC disponibile');

    const commitRes = await fetchWithTimeout(
      `https://api.github.com/repos/${DPC_REPO}/commits/${latestSha}`,
      { headers: { 'User-Agent': 'AllertaComune-PWA/1.0' } },
      8000
    );
    if (!commitRes.ok) {
      throw new Error(`GitHub Commit API HTTP ${commitRes.status}`);
    }
    const detail = (await commitRes.json()) as { files?: Array<{ filename?: string }> };
    for (const f of detail.files || []) {
      const match = (f.filename || '').match(/(\d{8}_\d{4})/);
      if (match?.[1]) {
        saveTimestamp(match[1]);
        return match[1];
      }
    }
  } catch (err) {
    const fallbackTs = bulletinCache?.meta.timestamp || readSavedTimestamp();
    if (fallbackTs) return fallbackTs;
    throw err;
  }

  const fallbackTs = bulletinCache?.meta.timestamp || readSavedTimestamp();
  if (fallbackTs) return fallbackTs;
  throw new Error('Timestamp bollettino non trovato');
}

async function fetchDpcBulletinInternal(): Promise<CachedBulletin> {
  const ts = await getLatestBulletinTimestamp();
  // Skip re-downloading large GeoJSON files when the bulletin timestamp has not changed
  if (bulletinCache && bulletinCache.meta.timestamp === ts) {
    bulletinCache.fetchedAt = Date.now();
    return bulletinCache;
  }

  const [metaRes, todayGeoRes, tomorrowGeoRes] = await Promise.all([
    fetchWithTimeout(`${DPC_RAW_BASE}/files/${ts}.json`, undefined, 10000),
    fetchWithTimeout(`${DPC_RAW_BASE}/files/geojson/${ts}_today.json`, undefined, 12000),
    fetchWithTimeout(`${DPC_RAW_BASE}/files/geojson/${ts}_tomorrow.json`, undefined, 12000),
  ]);

  if (!metaRes.ok || !todayGeoRes.ok || !tomorrowGeoRes.ok) {
    throw new Error('Errore nel download dei file GeoJSON DPC');
  }

    const rawMeta = (await metaRes.json()) as {
      date?: string;
      name?: string;
      today?: { html_descrition?: string; attachment?: Array<Record<string, string>> };
      tomorrow?: { html_descrition?: string; attachment?: Array<Record<string, string>> };
    };
    const todayGeo = (await todayGeoRes.json()) as { features?: RawGeoFeature[] };
    const tomorrowGeo = (await tomorrowGeoRes.json()) as { features?: RawGeoFeature[] };

    const todayHtmlMap = parseRegionZoneMapFromHtml(rawMeta.today?.html_descrition);
    const tomorrowHtmlMap = parseRegionZoneMapFromHtml(rawMeta.tomorrow?.html_descrition);

    const todayZones = parseGeoZones(todayGeo.features || [], todayHtmlMap);
    const tomorrowZones = parseGeoZones(tomorrowGeo.features || [], tomorrowHtmlMap);
    const todayPaths = buildMapPaths(todayGeo.features || [], todayZones);
    const tomorrowPaths = buildMapPaths(tomorrowGeo.features || [], tomorrowZones);

    const zoneCentroids = new Map<string, { lat: number; lon: number }>();
    const rawTodayFeatures = todayGeo.features || [];
    for (let i = 0; i < Math.min(rawTodayFeatures.length, todayZones.length); i++) {
      const c = computeZoneCentroid(rawTodayFeatures[i]?.geometry);
      if (c) zoneCentroids.set(normalizeText(todayZones[i].zoneName), c);
    }

    const comuneSeen = new Map<string, ItalyComuneItem>();
    for (const z of todayZones) {
      for (const cName of z.comuni) {
        const clean = cName.trim();
        if (!clean) continue;
        // Dedupe per (name, region) so homonymous municipalities in different regions stay selectable
        const key = `${normalizeText(clean)}|${canonicalizeRegionName(z.region)}`;
        if (!comuneSeen.has(key)) {
          comuneSeen.set(key, {
            name: clean,
            region: z.region,
            dpcZone: z.zoneName,
          });
        }
      }
    }
    const allComuni = Array.from(comuneSeen.values()).sort((a, b) =>
      a.name.localeCompare(b.name, 'it')
    );

    const comuneToTodayZone = new Map<string, ParsedGeoZone>();
    const comuneToTomorrowZone = new Map<string, ParsedGeoZone>();
    const comuneRegionGuess = new Map<string, string>();

    for (const z of todayZones) {
      for (const cn of z.comuniNormalized) {
        if (!comuneToTodayZone.has(cn)) {
          comuneToTodayZone.set(cn, z);
          if (z.region !== 'Italia') comuneRegionGuess.set(cn, z.region);
        } else if (LEVEL_ORDER[z.overallLevel] > LEVEL_ORDER[comuneToTodayZone.get(cn)!.overallLevel]) {
          comuneToTodayZone.set(cn, z);
        }
      }
    }

    for (const z of tomorrowZones) {
      for (const cn of z.comuniNormalized) {
        if (!comuneToTomorrowZone.has(cn)) {
          comuneToTomorrowZone.set(cn, z);
          if (!comuneRegionGuess.has(cn) && z.region !== 'Italia') {
            comuneRegionGuess.set(cn, z.region);
          }
        } else if (LEVEL_ORDER[z.overallLevel] > LEVEL_ORDER[comuneToTomorrowZone.get(cn)!.overallLevel]) {
          comuneToTomorrowZone.set(cn, z);
        }
      }
    }

    const todayPdf = rawMeta.today?.attachment?.find((a) => a.pdf)?.pdf;
    const tomorrowPdf = rawMeta.tomorrow?.attachment?.find((a) => a.pdf)?.pdf;

    const meta: BulletinMeta = {
      timestamp: ts,
      name: rawMeta.name || `Bollettino Protezione Civile (${ts})`,
      publishedAt: rawMeta.date || new Date().toISOString(),
      todaySummary: parseBulletinHtmlLines(rawMeta.today?.html_descrition),
      tomorrowSummary: parseBulletinHtmlLines(rawMeta.tomorrow?.html_descrition),
      attachments: {
        todayPdf,
        tomorrowPdf,
        nationalMapUrl: DPC_NATIONAL_MAP,
      },
      mapTodayUrl: `/api/alerts/map/today?ts=${encodeURIComponent(ts)}`,
      mapTomorrowUrl: `/api/alerts/map/tomorrow?ts=${encodeURIComponent(ts)}`,
      sourceUrl: DPC_NATIONAL_MAP,
    };

    bulletinCache = {
      meta,
      todayZones,
      tomorrowZones,
      todayPaths,
      tomorrowPaths,
      todayFeatures: todayGeo.features || [],
      tomorrowFeatures: tomorrowGeo.features || [],
      regionMapCache: new Map<string, NationalMapResponse>(),
      allComuni,
      zoneCentroids,
      comuneToTodayZone,
      comuneToTomorrowZone,
      comuneRegionGuess,
      fetchedAt: Date.now(),
    };
    return bulletinCache;
}

async function loadDpcBulletin(forceRefresh = false): Promise<CachedBulletin> {
  if (!forceRefresh && bulletinCache && Date.now() - bulletinCache.fetchedAt < BULLETIN_TTL_MS) {
    return bulletinCache;
  }
  if (bulletinInFlight) {
    return bulletinInFlight;
  }
  bulletinInFlight = fetchDpcBulletinInternal()
    .catch((err) => {
      if (bulletinCache) {
        return bulletinCache;
      }
      throw err;
    })
    .finally(() => {
      bulletinInFlight = null;
    });
  return bulletinInFlight;
}

function getRomeYmd(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Rome',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) map[p.type] = p.value;
  return `${map.year}${map.month}${map.day}`;
}

function formatYmdIso(ymd: string): string {
  if (!/^\d{8}$/.test(ymd)) return ymd;
  return `${ymd.slice(0, 4)}-${ymd.slice(4, 6)}-${ymd.slice(6, 8)}`;
}

function diffCalendarDaysYmd(fromYmd: string, toYmd: string): number {
  if (!/^\d{8}$/.test(fromYmd) || !/^\d{8}$/.test(toYmd)) return 0;
  const fromMs = Date.UTC(
    Number(fromYmd.slice(0, 4)),
    Number(fromYmd.slice(4, 6)) - 1,
    Number(fromYmd.slice(6, 8))
  );
  const toMs = Date.UTC(
    Number(toYmd.slice(0, 4)),
    Number(toYmd.slice(4, 6)) - 1,
    Number(toYmd.slice(6, 8))
  );
  return Math.round((toMs - fromMs) / 86_400_000);
}

const EMPTY_ZONE_MAP = new Map<string, ParsedGeoZone>();

/**
 * DPC publishes one bulletin per afternoon (e.g. `20261231_1410`), where:
 *   - `*_today.json`    = validity for the issuance day (YYYY-MM-DD of timestamp)
 *   - `*_tomorrow.json` = validity for the next day (issuance day + 1)
 * When viewed the next morning (offset === 1 in Europe/Rome) before the new
 * afternoon bulletin is issued, yesterday's `tomorrow` forecast IS actually TODAY,
 * and tomorrow's bulletin is pending publication.
 */
function resolveEffectiveBulletin(bulletin: CachedBulletin) {
  const bulletinYmd = bulletin.meta.timestamp.slice(0, 8);
  const todayYmd = getRomeYmd();
  const effectiveDate = formatYmdIso(todayYmd);
  const offset = diffCalendarDaysYmd(bulletinYmd, todayYmd);

  if (offset === 1) {
    return {
      offset,
      effectiveDate,
      meta: {
        ...bulletin.meta,
        todaySummary: bulletin.meta.tomorrowSummary,
        tomorrowSummary: [],
        mapTodayUrl: `/api/alerts/map/today?ts=${encodeURIComponent(bulletin.meta.timestamp)}&d=${todayYmd}`,
        mapTomorrowUrl: `/api/alerts/map/tomorrow?ts=${encodeURIComponent(bulletin.meta.timestamp)}&d=${todayYmd}`,
        effectiveDate,
        rolledOverFromYesterday: true,
        tomorrowPending: true,
      } satisfies BulletinMeta,
      todayZones: bulletin.tomorrowZones,
      tomorrowZones: [] as ParsedGeoZone[],
      todayPaths: bulletin.tomorrowPaths,
      tomorrowPaths: [] as MapZonePath[],
      todayFeatures: bulletin.tomorrowFeatures,
      tomorrowFeatures: [] as RawGeoFeature[],
      comuneToTodayZone: bulletin.comuneToTomorrowZone,
      comuneToTomorrowZone: EMPTY_ZONE_MAP,
      tomorrowPending: true,
      todayPending: false,
    };
  }

  if (offset >= 2) {
    return {
      offset,
      effectiveDate,
      meta: {
        ...bulletin.meta,
        todaySummary: [],
        tomorrowSummary: [],
        effectiveDate,
        rolledOverFromYesterday: false,
        tomorrowPending: true,
      } satisfies BulletinMeta,
      todayZones: [] as ParsedGeoZone[],
      tomorrowZones: [] as ParsedGeoZone[],
      todayPaths: [] as MapZonePath[],
      tomorrowPaths: [] as MapZonePath[],
      todayFeatures: [] as RawGeoFeature[],
      tomorrowFeatures: [] as RawGeoFeature[],
      comuneToTodayZone: EMPTY_ZONE_MAP,
      comuneToTomorrowZone: EMPTY_ZONE_MAP,
      tomorrowPending: true,
      todayPending: true,
    };
  }

  return {
    offset,
    effectiveDate,
    meta: {
      ...bulletin.meta,
      effectiveDate,
      rolledOverFromYesterday: false,
      tomorrowPending: false,
    } satisfies BulletinMeta,
    todayZones: bulletin.todayZones,
    tomorrowZones: bulletin.tomorrowZones,
    todayPaths: bulletin.todayPaths,
    tomorrowPaths: bulletin.tomorrowPaths,
    todayFeatures: bulletin.todayFeatures,
    tomorrowFeatures: bulletin.tomorrowFeatures,
    comuneToTodayZone: bulletin.comuneToTodayZone,
    comuneToTomorrowZone: bulletin.comuneToTomorrowZone,
    tomorrowPending: false,
    todayPending: false,
  };
}

function extractXmlTag(block: string, tag: string): string {
  const regex = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const m = block.match(regex);
  if (!m?.[1]) return '';
  return decodeHtmlEntities(m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').trim());
}

function parseMeteoAlarmLevel(event: string, severity: string): AlertLevel {
  const e = event.toLowerCase();
  const s = severity.toLowerCase();
  if (e.includes('red') || s.includes('extreme')) return 'red';
  if (e.includes('orange') || s.includes('severe')) return 'orange';
  if (e.includes('yellow') || s.includes('moderate')) return 'yellow';
  return 'green';
}

function translateMeteoAlarmEvent(event: string): string {
  const e = event.toLowerCase();
  if (e.includes('rain')) return 'Pioggia intensa';
  if (e.includes('thunderstorm')) return 'Temporali';
  if (e.includes('wind')) return 'Vento forte';
  if (e.includes('snow') || e.includes('ice')) return 'Neve o ghiaccio';
  if (e.includes('fog')) return 'Nebbia fitta';
  if (e.includes('coast')) return 'Mareggiate / evento costiero';
  if (e.includes('high temperature') || e.includes('heat')) return 'Temperature elevate';
  if (e.includes('low temperature') || e.includes('cold')) return 'Temperature rigide';
  if (e.includes('flood')) return 'Rischio piene / allagamenti';
  if (e.includes('avalanche')) return 'Valanghe';
  if (e.includes('forest fire') || e.includes('fire')) return 'Rischio incendi';
  return event;
}

async function loadMeteoAlarmWarnings(): Promise<MeteoAlarmWarning[]> {
  if (meteoAlarmCache && Date.now() - meteoAlarmCache.fetchedAt < METEOALARM_TTL_MS) {
    return meteoAlarmCache.items;
  }

  try {
    const res = await fetchWithTimeout(METEOALARM_FEED, undefined, 9000);
    if (!res.ok) throw new Error(`MeteoAlarm HTTP ${res.status}`);
    const xml = await res.text();
    const entries = xml.match(/<entry>[\s\S]*?<\/entry>/g) || [];
    const now = Date.now();
    const items: MeteoAlarmWarning[] = [];

    for (const entry of entries) {
      const emmaMatch = entry.match(/<valueName>EMMA_ID<\/valueName>\s*<value>([^<]+)<\/value>/i);
      const emmaId = emmaMatch?.[1]?.trim() || '';
      const areaDesc = extractXmlTag(entry, 'cap:areaDesc');
      const event = extractXmlTag(entry, 'cap:event');
      const severity = extractXmlTag(entry, 'cap:severity');
      const onset = extractXmlTag(entry, 'cap:onset') || extractXmlTag(entry, 'cap:effective');
      const expires = extractXmlTag(entry, 'cap:expires');
      const identifier = extractXmlTag(entry, 'cap:identifier');
      const summary = extractXmlTag(entry, 'summary');

      if (!event || !expires) continue;
      if (new Date(expires).getTime() < now) continue;

      const level = parseMeteoAlarmLevel(event, severity);
      if (level === 'green') continue;

      const region = normalizeMeteoAlarmRegion(areaDesc);
      const linkMatch = entry.match(/<link[^>]+rel="alternate"[^>]+href="([^"]+)"/i) ||
        entry.match(/<link[^>]+href="(https:\/\/meteoalarm\.org[^"]*)"/i);

      items.push({
        id: identifier || `${emmaId}-${event}-${onset}`,
        region,
        emmaId,
        event,
        eventIt: translateMeteoAlarmEvent(event),
        level,
        severity,
        onset,
        expires,
        description: summary || `${translateMeteoAlarmEvent(event)} segnalato per ${region}.`,
        link: linkMatch?.[1] || 'https://meteoalarm.org',
      });
    }

    items.sort((a, b) => LEVEL_ORDER[b.level] - LEVEL_ORDER[a.level]);
    meteoAlarmCache = { items, fetchedAt: Date.now() };
    return items;
  } catch {
    return meteoAlarmCache?.items ?? [];
  }
}

function normalizeErLevel(raw: unknown): AlertLevel {
  const s = String(raw || '').toLowerCase();
  if (s === 'red' || s === 'rossa') return 'red';
  if (s === 'orange' || s === 'arancione') return 'orange';
  if (s === 'yellow' || s === 'gialla') return 'yellow';
  return 'green';
}

async function loadEmiliaRomagnaAlert(): Promise<EmiliaRomagnaAlert | null> {
  if (erCache && Date.now() - erCache.fetchedAt < ER_TTL_MS) {
    return erCache.data;
  }

  try {
    const res = await fetchWithTimeout(ER_ALERT_API, undefined, 7000);
    if (!res.ok) throw new Error(`ER HTTP ${res.status}`);
    const raw = (await res.json()) as {
      dataEmissione?: string;
      titolo?: string;
      link?: string;
      G1?: Record<string, unknown>;
      G2?: Record<string, unknown>;
    };

    const extractLevels = (obj?: Record<string, unknown>): Record<string, AlertLevel> => {
      const out: Record<string, AlertLevel> = {};
      if (!obj) return out;
      const keyLabels: Record<string, string> = {
        idraulica: 'Idraulica',
        idrogeologica: 'Idrogeologica',
        temporali: 'Temporali',
        vento: 'Vento',
        neve: 'Neve',
        ghiaccio_pioggia_gela: 'Ghiaccio',
        mareggiate: 'Mareggiate',
        stato_mare: 'Stato mare',
        temperature_estreme: 'Temperature estreme',
      };
      for (const [k, label] of Object.entries(keyLabels)) {
        if (obj[k] !== undefined && obj[k] !== null) {
          out[label] = normalizeErLevel(obj[k]);
        }
      }
      return out;
    };

    const data: EmiliaRomagnaAlert = {
      issuedAt: raw.dataEmissione || '',
      title: raw.titolo || 'Bollettino Emilia-Romagna',
      pdfUrl: raw.link ? `https://allertameteo.regione.emilia-romagna.it${raw.link}` : null,
      todayLevels: extractLevels(raw.G1),
      tomorrowLevels: extractLevels(raw.G2),
      portalUrl: 'https://allertameteo.regione.emilia-romagna.it/',
    };

    erCache = { data, fetchedAt: Date.now() };
    return data;
  } catch {
    return erCache?.data ?? null;
  }
}

const METEO3R_ALLERTA_AREE_URL =
  'https://staticm3r.arpa.piemonte.it/meteo3r_production/mappe/allertaAree.json';
const METEO3R_AREA_DETAIL_BASE =
  'https://staticm3r.arpa.piemonte.it/meteo3r_production/aree';
const METEO3R_TTL_MS = 10 * 60 * 1000;

let meteo3RSummaryCache: {
  byCodeDate: Map<string, Record<string, AlertLevel>>;
  fetchedAt: number;
} | null = null;
const meteo3RDetailCache = new Map<
  string,
  {
    raw: Array<Record<string, string>>;
    fetchedAt: number;
  }
>();

const METEO3R_ZONE_ENTRIES: Array<[string, string]> = [
  ['Bacini Liguri Marittimi di Ponente', 'Lig-A'],
  ['Bacini Liguri Marittimi di Centro', 'Lig-B'],
  ['Bacini Liguri Marittimi di Levante', 'Lig-C'],
  ['Bacini Liguri Padani di Ponente', 'Lig-D'],
  ['Bacini Liguri Padani di Levante', 'Lig-E'],
  ['Toce', 'Piem-A'],
  ['Val Sesia, Cervo e Chiusella', 'Piem-B'],
  ['Valli Orco, Lanzo e Sangone', 'Piem-C'],
  ['Valli Susa, Chisone, Pellice e Po', 'Piem-D'],
  ['Valli Varaita, Maira e Stura', 'Piem-E'],
  ['Valle Tanaro', 'Piem-F'],
  ['Belbo e Bormida', 'Piem-G'],
  ['Scrivia', 'Piem-H'],
  ['Pianura settentrionale', 'Piem-I'],
  ['Pianura Torinese e Colline', 'Piem-L'],
  ['Pianura Cuneese', 'Piem-M'],
  [
    "Valle d'Aosta centrale, Valle del Gran San Bernardo da Aosta a Valpelline, Valle di Saint-Barthélemy e Valtournenche",
    'Vda-A',
  ],
  [
    "Bassa Valle d'Aosta, dalla Gola di Montjovet a Pont-Saint-Martin, Valle del torrente Chalamy, Valle d'Ayas, Valle di Champorcher e Valle di Gresso",
    'Vda-B',
  ],
  ['Valle di Cogne, Valsavarenche e Valle di Rhêmes', 'Vda-C'],
  ['Dorsale settentrionale e nord-occidentale, Valgrisenche e Valdigne', 'Vda-D'],
];

const METEO3R_CODE_BY_NORM_ZONE = new Map<string, string>(
  METEO3R_ZONE_ENTRIES.map(([name, code]) => [normalizeText(name), code])
);

function findMeteo3RCode(zoneName?: string): string | null {
  if (!zoneName) return null;
  const norm = normalizeText(zoneName);
  return METEO3R_CODE_BY_NORM_ZONE.get(norm) ?? null;
}

function parseMeteo3RLetter(val?: string): AlertLevel {
  const s = (val || '').trim().toUpperCase();
  if (s === 'R' || s === 'RED') return 'red';
  if (s === 'A' || s === 'O' || s === 'ORANGE') return 'orange';
  if (s === 'G' || s === 'Y' || s === 'YELLOW') return 'yellow';
  return 'green';
}

function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

async function loadMeteo3RAreasSummary(
  force = false
): Promise<Map<string, Record<string, AlertLevel>>> {
  if (!force && meteo3RSummaryCache && Date.now() - meteo3RSummaryCache.fetchedAt < METEO3R_TTL_MS) {
    return meteo3RSummaryCache.byCodeDate;
  }

  try {
    const res = await fetchWithTimeout(METEO3R_ALLERTA_AREE_URL, undefined, 6000);
    if (!res.ok) throw new Error(`Meteo3R HTTP ${res.status}`);
    const rows = (await res.json()) as Array<Record<string, string>>;
    const byCodeDate = new Map<string, Record<string, AlertLevel>>();

    if (Array.isArray(rows)) {
      for (const row of rows) {
        const code = String(row.CODICE || '').trim();
        if (!code) continue;
        const dateMax: Record<string, AlertLevel> = {};
        for (const [k, v] of Object.entries(row)) {
          if (k === 'CODICE') continue;
          const m = k.match(/^(\d{4}-\d{2}-\d{2})/);
          if (!m) continue;
          const dateStr = m[1];
          const lv = parseMeteo3RLetter(v);
          dateMax[dateStr] = maxLevel(dateMax[dateStr] || 'green', lv);
        }
        byCodeDate.set(code, dateMax);
      }
    }

    meteo3RSummaryCache = { byCodeDate, fetchedAt: Date.now() };
    return byCodeDate;
  } catch (err) {
    console.warn('[meteo3r] summary fallback:', (err as Error).message);
    return meteo3RSummaryCache?.byCodeDate ?? new Map();
  }
}

async function loadMeteo3RAreaOverlay(
  zoneCode: string,
  todayIso: string,
  tomorrowIso: string,
  force = false
): Promise<{
  sourceLabel: string;
  zoneCode: string;
  portalUrl: string;
  todayLevels: Record<string, AlertLevel>;
  tomorrowLevels: Record<string, AlertLevel>;
} | null> {
  let rows =
    !force && meteo3RDetailCache.get(zoneCode) && Date.now() - meteo3RDetailCache.get(zoneCode)!.fetchedAt < METEO3R_TTL_MS
      ? meteo3RDetailCache.get(zoneCode)!.raw
      : null;

  if (!rows) {
    try {
      const res = await fetchWithTimeout(
        `${METEO3R_AREA_DETAIL_BASE}/area_${encodeURIComponent(zoneCode)}_allerta.json`,
        undefined,
        6000
      );
      if (!res.ok) throw new Error(`Meteo3R detail HTTP ${res.status}`);
      const json = (await res.json()) as { ALLERTE?: Array<Record<string, string>> };
      rows = Array.isArray(json.ALLERTE) ? json.ALLERTE : [];
      meteo3RDetailCache.set(zoneCode, { raw: rows, fetchedAt: Date.now() });
    } catch (err) {
      console.warn(`[meteo3r] detail ${zoneCode} failed:`, (err as Error).message);
      rows = meteo3RDetailCache.get(zoneCode)?.raw ?? null;
    }
  }

  if (!rows || rows.length === 0) return null;

  const riskMap: Array<[string, string]> = [
    ['IDRA', 'Idraulica'],
    ['IDRO', 'Idrogeologica'],
    ['TEMP', 'Temporali'],
    ['NEVE', 'Neve'],
    ['VALA', 'Valanghe'],
  ];

  const extractForDate = (targetDate: string): Record<string, AlertLevel> => {
    const out: Record<string, AlertLevel> = {};
    for (const row of rows!) {
      const datePrefix = String(row.DATA_I || '').slice(0, 10);
      if (datePrefix !== targetDate) continue;
      for (const [key, label] of riskMap) {
        const rawVal = row[key];
        if (rawVal === undefined || rawVal === null || String(rawVal).trim() === '') continue;
        const lv = parseMeteo3RLetter(String(rawVal));
        out[label] = maxLevel(out[label] || 'green', lv);
      }
    }
    return out;
  };

  const isLig = zoneCode.startsWith('Lig-');
  const isVda = zoneCode.startsWith('Vda-');
  const sourceLabel = isLig
    ? 'Allerta Liguria (ARPAL · Meteo3R)'
    : isVda
      ? "Centro Funzionale Valle d'Aosta (Meteo3R)"
      : 'ARPA Piemonte (Meteo3R)';
  const portalUrl = isLig
    ? 'https://allertaliguria.regione.liguria.it/'
    : isVda
      ? 'https://cf.regione.vda.it/'
      : 'https://www.arpa.piemonte.it/rischi_naturali/';

  return {
    sourceLabel,
    zoneCode,
    portalUrl,
    todayLevels: extractForDate(todayIso),
    tomorrowLevels: extractForDate(tomorrowIso),
  };
}

function applyMeteo3RToZone(
  zone: ParsedGeoZone,
  targetIso: string,
  m3rSummary: Map<string, Record<string, AlertLevel>>
): ParsedGeoZone {
  const code = findMeteo3RCode(zone.zoneName);
  if (!code) return zone;
  const regLevel = m3rSummary.get(code)?.[targetIso];
  if (!regLevel || LEVEL_ORDER[regLevel] <= LEVEL_ORDER[zone.overallLevel]) return zone;
  return {
    ...zone,
    overallLevel: regLevel,
    overallLabel:
      regLevel === 'red'
        ? 'Elevata criticità (bollettino regionale)'
        : regLevel === 'orange'
          ? 'Moderata criticità (bollettino regionale)'
          : 'Ordinaria criticità / Allerta gialla (bollettino regionale)',
  };
}

function applyMeteo3RToPaths(
  paths: MapZonePath[],
  targetIso: string,
  m3rSummary: Map<string, Record<string, AlertLevel>>
): MapZonePath[] {
  if (m3rSummary.size === 0) return paths;
  return paths.map((p) => {
    const code = findMeteo3RCode(p.zoneName);
    if (!code) return p;
    const regLevel = m3rSummary.get(code)?.[targetIso];
    if (!regLevel || LEVEL_ORDER[regLevel] <= LEVEL_ORDER[p.overallLevel]) return p;
    return { ...p, overallLevel: regLevel };
  });
}

// ---------- Calabria (Protezione Civile Calabria ws_last_mau.php) ----------
const CALABRIA_ALERT_URL =
  'https://www.protezionecivilecalabria.it/bollettino-meteo/ws/ws_last_mau.php';
const CALABRIA_TTL_MS = 10 * 60 * 1000;

const CALABRIA_AREA_ENTRIES: Array<[string, string]> = [
  ['Versante Tirrenico Settentrionale', 'area1'],
  ['Versante Tirrenico Centro-settentrionale', 'area2'],
  ['Versante Tirrenico Centro-meridionale', 'area3'],
  ['Versante Tirrenico Meridionale', 'area4'],
  ['Versante Jonico Settentrionale', 'area5'],
  ['Versante Jonico Centro-settentrionale', 'area6'],
  ['Versante Jionico Centro-meridionale', 'area7'], // DPC typo
  ['Versante Jonico Centro-meridionale', 'area7'],
  ['Versante Jonico Meridionale', 'area8'],
];

const CALABRIA_CODE_BY_NORM_ZONE = new Map<string, string>(
  CALABRIA_AREA_ENTRIES.map(([name, code]) => [normalizeText(name), code])
);

function findCalabriaCode(zoneName?: string): string | null {
  if (!zoneName) return null;
  return CALABRIA_CODE_BY_NORM_ZONE.get(normalizeText(zoneName)) ?? null;
}

function parseNumericAlertLevel(val: unknown): AlertLevel {
  const n = Number(val);
  if (n >= 3) return 'red';
  if (n === 2) return 'orange';
  if (n === 1) return 'yellow';
  return 'green';
}

interface CalabriaAlertData {
  issuedAt: string;
  byDateArea: Map<string, Record<string, AlertLevel>>;
  notesByDate: Map<string, string>;
}

let calabriaCache: { data: CalabriaAlertData; fetchedAt: number } | null = null;

async function loadCalabriaAlerts(force = false): Promise<CalabriaAlertData | null> {
  if (!force && calabriaCache && Date.now() - calabriaCache.fetchedAt < CALABRIA_TTL_MS) {
    return calabriaCache.data;
  }

  try {
    const res = await fetchWithTimeout(CALABRIA_ALERT_URL, undefined, 7000);
    if (!res.ok) throw new Error(`Calabria HTTP ${res.status}`);
    const raw = (await res.json()) as {
      oggi?: Record<string, unknown>;
      domani?: Record<string, unknown>;
      documentDate?: string;
    };

    const issuedDateObj = raw.documentDate ? new Date(raw.documentDate) : new Date();
    const issuedIso = Number.isNaN(issuedDateObj.getTime())
      ? formatYmdIso(getRomeYmd())
      : formatYmdIso(getRomeYmd(issuedDateObj));
    const nextIso = addDaysIso(issuedIso, 1);

    const byDateArea = new Map<string, Record<string, AlertLevel>>();
    const notesByDate = new Map<string, string>();

    const ingestDay = (iso: string, obj?: Record<string, unknown>) => {
      if (!obj || typeof obj !== 'object') return;
      const levels: Record<string, AlertLevel> = {};
      for (let i = 1; i <= 8; i += 1) {
        const key = `area${i}`;
        if (obj[key] !== undefined && obj[key] !== null) {
          levels[key] = parseNumericAlertLevel(obj[key]);
        }
      }
      if (Object.keys(levels).length > 0) byDateArea.set(iso, levels);
      if (typeof obj.testo === 'string' && obj.testo.trim()) {
        notesByDate.set(iso, obj.testo.replace(/\s+/g, ' ').trim());
      }
    };

    ingestDay(issuedIso, raw.oggi);
    ingestDay(nextIso, raw.domani);

    const data: CalabriaAlertData = {
      issuedAt: raw.documentDate || '',
      byDateArea,
      notesByDate,
    };
    calabriaCache = { data, fetchedAt: Date.now() };
    return data;
  } catch (err) {
    console.warn('[calabria] fallback:', (err as Error).message);
    return calabriaCache?.data ?? null;
  }
}

// ---------- Lombardia (allertaLOM · ArcGIS MapServer/1) ----------
const LOMBARDIA_ARCGIS_URL =
  'https://www.cartografia.servizirl.it/expo/rest/services/gestcom/previsioni/MapServer/1/query?where=CD_LIVELLO%3E0&outFields=DS_ZONA,DN_ZONA,CD_TIPOLOGIA,CD_LIVELLO,DT_PREVISIONE&returnGeometry=false&f=json';
const LOMBARDIA_TTL_MS = 10 * 60 * 1000;

// Verified from https://www.allertalom.regione.lombardia.it/espcom/tipologie-mappa
const LOMBARDIA_TIPOLOGIA_LABELS: Record<number, string> = {
  1: 'Valanghe',
  2: 'Neve',
  3: 'Incendi boschivi',
  7: 'Temporali',
  8: 'Vento forte',
  9: 'Idrogeologica',
  10: 'Idraulica',
};

interface LombardiaZoneDay {
  zoneCode: string;
  levels: Record<string, AlertLevel>;
  max: AlertLevel;
}

interface LombardiaAlertData {
  // key = normalizeText(DN_ZONA) -> isoDate -> LombardiaZoneDay
  byNormZoneDate: Map<string, Map<string, LombardiaZoneDay>>;
  fetchedAtIso: string;
}

let lombardiaCache: { data: LombardiaAlertData; fetchedAt: number } | null = null;

async function loadLombardiaAlerts(force = false): Promise<LombardiaAlertData | null> {
  if (!force && lombardiaCache && Date.now() - lombardiaCache.fetchedAt < LOMBARDIA_TTL_MS) {
    return lombardiaCache.data;
  }

  try {
    const res = await fetchWithTimeout(LOMBARDIA_ARCGIS_URL, undefined, 7000);
    if (!res.ok) throw new Error(`Lombardia HTTP ${res.status}`);
    const raw = (await res.json()) as {
      features?: Array<{
        attributes?: {
          DS_ZONA?: string;
          DN_ZONA?: string;
          CD_TIPOLOGIA?: number;
          CD_LIVELLO?: number;
          DT_PREVISIONE?: number;
        };
      }>;
    };

    const byNormZoneDate = new Map<string, Map<string, LombardiaZoneDay>>();
    const feats = Array.isArray(raw.features) ? raw.features : [];

    for (const f of feats) {
      const a = f.attributes;
      if (!a || !a.DN_ZONA || !a.DT_PREVISIONE) continue;
      const lv = parseNumericAlertLevel(a.CD_LIVELLO);
      if (lv === 'green') continue;

      const dsZone = String(a.DS_ZONA || '').trim();
      const tipCode = Math.round(Number(a.CD_TIPOLOGIA));
      const label = LOMBARDIA_TIPOLOGIA_LABELS[tipCode];
      if (!label) continue;

      const isoDate = formatYmdIso(getRomeYmd(new Date(Number(a.DT_PREVISIONE))));
      const normName = normalizeText(String(a.DN_ZONA));
      let dateMap = byNormZoneDate.get(normName);
      if (!dateMap) {
        dateMap = new Map();
        byNormZoneDate.set(normName, dateMap);
      }
      let entry = dateMap.get(isoDate);
      if (!entry) {
        entry = { zoneCode: dsZone, levels: {}, max: 'green' };
        dateMap.set(isoDate, entry);
      } else if (!entry.zoneCode.startsWith('IM-') && dsZone.startsWith('IM-')) {
        entry.zoneCode = dsZone;
      }
      entry.levels[label] = maxLevel(entry.levels[label] || 'green', lv);
      entry.max = maxLevel(entry.max, lv);
    }

    const data: LombardiaAlertData = {
      byNormZoneDate,
      fetchedAtIso: new Date().toISOString(),
    };
    lombardiaCache = { data, fetchedAt: Date.now() };
    return data;
  } catch (err) {
    console.warn('[lombardia] fallback:', (err as Error).message);
    return lombardiaCache?.data ?? null;
  }
}

// ---------- Toscana (CFR Toscana · quadro regionale) ----------
const TOSCANA_CFR_URL = 'https://www.cfr.toscana.it/';
const TOSCANA_TTL_MS = 10 * 60 * 1000;

const ITALIAN_MONTHS: Record<string, string> = {
  gennaio: '01',
  febbraio: '02',
  marzo: '03',
  aprile: '04',
  maggio: '05',
  giugno: '06',
  luglio: '07',
  agosto: '08',
  settembre: '09',
  ottobre: '10',
  novembre: '11',
  dicembre: '12',
};

const TOSCANA_RISK_LABELS: Record<string, string> = {
  idraulico: 'Idraulica',
  temporali: 'Temporali',
  idrogeologico: 'Idrogeologica',
  neve: 'Neve',
  ghiaccio: 'Ghiaccio',
  vento: 'Vento',
  mareggiate: 'Mareggiate',
  valanghe: 'Valanghe',
};

function parseToscanaLevel(token: string): AlertLevel {
  const s = token.toLowerCase();
  if (s.includes('elevat') || s.includes('ross') || s.includes('alt')) return 'red';
  if (s.includes('medi') || s.includes('aranci')) return 'orange';
  if (s.includes('bass') || s.includes('giall')) return 'yellow';
  return 'green';
}

function parseItalianDateToIso(dayStr: string, monthStr: string, yearStr: string): string | null {
  const mm = ITALIAN_MONTHS[monthStr.trim().toLowerCase()];
  if (!mm) return null;
  const dd = String(Number(dayStr)).padStart(2, '0');
  const yyyy = yearStr.trim();
  if (!/^\d{4}$/.test(yyyy)) return null;
  return `${yyyy}-${mm}-${dd}`;
}

interface ToscanaAlertData {
  byDateLevels: Map<string, Record<string, AlertLevel>>;
}

let toscanaCache: { data: ToscanaAlertData; fetchedAt: number } | null = null;

async function loadToscanaAlert(force = false): Promise<ToscanaAlertData | null> {
  if (!force && toscanaCache && Date.now() - toscanaCache.fetchedAt < TOSCANA_TTL_MS) {
    return toscanaCache.data;
  }

  try {
    const res = await fetchWithTimeout(TOSCANA_CFR_URL, undefined, 7000);
    if (!res.ok) throw new Error(`Toscana CFR HTTP ${res.status}`);
    const html = await res.text();

    const byDateLevels = new Map<string, Record<string, AlertLevel>>();

    // Parse "Situazione di <Giorno>, <DD> <Mese> <YYYY>" rows with 7 weather risk icons
    const sections = html.split(/Situazione di\s+[A-Za-zÀ-ÿ]+,\s*(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/i);
    for (let i = 1; i + 3 < sections.length; i += 4) {
      const iso = parseItalianDateToIso(sections[i], sections[i + 1], sections[i + 2]);
      const chunk = sections[i + 3].slice(0, 3200);
      if (!iso) continue;
      const levels: Record<string, AlertLevel> = {};
      const imgRegex = /banner_allerta_meteo_395\/([a-z]+)_([a-z]+)\.png/gi;
      let match: RegExpExecArray | null;
      while ((match = imgRegex.exec(chunk)) !== null) {
        const riskKey = match[1].toLowerCase();
        const riskLabel = TOSCANA_RISK_LABELS[riskKey];
        if (!riskLabel || riskKey === 'valanghe') continue;
        levels[riskLabel] = parseToscanaLevel(match[2]);
      }
      if (Object.keys(levels).length > 0) {
        byDateLevels.set(iso, levels);
      }
    }

    // Attach Valanghe only if its explicit date matches an already parsed date
    const valRegex =
      /banner_allerta_meteo_395\/valanghe_([a-z]+)\.png[^>]*title="Situazione valanghe di\s+[A-Za-zÀ-ÿ]+,\s*(\d{1,2})(?:<br\s*\/?>|\s)+([A-Za-z]+)\s+(\d{4})/gi;
    let vm: RegExpExecArray | null;
    while ((vm = valRegex.exec(html)) !== null) {
      const iso = parseItalianDateToIso(vm[2], vm[3], vm[4]);
      if (!iso) continue;
      const existing = byDateLevels.get(iso);
      if (existing) {
        existing.Valanghe = parseToscanaLevel(vm[1]);
      }
    }

    const data: ToscanaAlertData = { byDateLevels };
    toscanaCache = { data, fetchedAt: Date.now() };
    return data;
  } catch (err) {
    console.warn('[toscana] fallback:', (err as Error).message);
    return toscanaCache?.data ?? null;
  }
}

// ---------- Unified zone-level regional overlay helpers ----------
interface RegionalZoneSummaries {
  m3r: Map<string, Record<string, AlertLevel>>;
  calabria: CalabriaAlertData | null;
  lombardia: LombardiaAlertData | null;
}

async function loadAllRegionalZoneSummaries(force = false): Promise<RegionalZoneSummaries> {
  const [m3r, calabria, lombardia] = await Promise.all([
    loadMeteo3RAreasSummary(force),
    loadCalabriaAlerts(force),
    loadLombardiaAlerts(force),
  ]);
  return { m3r, calabria, lombardia };
}

function getRegionalZoneMaxLevel(
  zoneName: string | undefined,
  targetIso: string,
  reg: RegionalZoneSummaries
): AlertLevel | null {
  if (!zoneName) return null;
  let best: AlertLevel | null = null;
  const consider = (lv?: AlertLevel) => {
    if (!lv) return;
    best = best ? maxLevel(best, lv) : lv;
  };

  const m3rCode = findMeteo3RCode(zoneName);
  if (m3rCode) consider(reg.m3r.get(m3rCode)?.[targetIso]);

  const calCode = findCalabriaCode(zoneName);
  if (calCode) consider(reg.calabria?.byDateArea.get(targetIso)?.[calCode]);

  const lombDay = reg.lombardia?.byNormZoneDate.get(normalizeText(zoneName))?.get(targetIso);
  if (lombDay) consider(lombDay.max);

  return best;
}

function applyRegionalZoneSummariesToZone(
  zone: ParsedGeoZone,
  targetIso: string,
  reg: RegionalZoneSummaries
): ParsedGeoZone {
  const regLevel = getRegionalZoneMaxLevel(zone.zoneName, targetIso, reg);
  if (!regLevel || LEVEL_ORDER[regLevel] <= LEVEL_ORDER[zone.overallLevel]) return zone;
  return {
    ...zone,
    overallLevel: regLevel,
    overallLabel:
      regLevel === 'red'
        ? 'Elevata criticità (bollettino regionale)'
        : regLevel === 'orange'
          ? 'Moderata criticità (bollettino regionale)'
          : 'Ordinaria criticità / Allerta gialla (bollettino regionale)',
  };
}

function applyRegionalZoneSummariesToPaths(
  paths: MapZonePath[],
  targetIso: string,
  reg: RegionalZoneSummaries
): MapZonePath[] {
  return paths.map((p) => {
    const regLevel = getRegionalZoneMaxLevel(p.zoneName, targetIso, reg);
    if (!regLevel || LEVEL_ORDER[regLevel] <= LEVEL_ORDER[p.overallLevel]) return p;
    return { ...p, overallLevel: regLevel };
  });
}

function wmoToItalian(code: number): string {
  switch (code) {
    case 0: return 'Cielo sereno';
    case 1: return 'Prevalentemente sereno';
    case 2: return 'Parzialmente nuvoloso';
    case 3: return 'Nuvoloso';
    case 45:
    case 48: return 'Nebbia';
    case 51:
    case 53:
    case 55: return 'Pioviggine';
    case 56:
    case 57: return 'Pioviggine gelata';
    case 61: return 'Pioggia debole';
    case 63: return 'Pioggia moderata';
    case 65: return 'Pioggia intensa';
    case 66:
    case 67: return 'Pioggia gelata';
    case 71: return 'Neve debole';
    case 73: return 'Neve moderata';
    case 75: return 'Neve intensa';
    case 77: return 'Granuli di neve';
    case 80: return 'Rovesci deboli';
    case 81: return 'Rovesci moderati';
    case 82: return 'Rovesci forti';
    case 85:
    case 86: return 'Rovesci di neve';
    case 95: return 'Temporale';
    case 96:
    case 99: return 'Temporale con grandine';
    default: return 'Variabile';
  }
}

const WEEKDAY_SHORT = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];

function metNoSymbolToWmo(symbolCode?: string): number {
  const s = (symbolCode || '').toLowerCase().replace(/_(day|night|polartwilight)$/, '');
  if (!s) return 3;
  if (s.includes('thunder')) return s.includes('heavy') ? 99 : 95;
  if (s === 'clearsky') return 0;
  if (s === 'fair') return 1;
  if (s === 'partlycloudy') return 2;
  if (s === 'cloudy') return 3;
  if (s === 'fog') return 45;
  if (s.includes('sleet')) return s.includes('heavy') ? 69 : 68;
  if (s.includes('snow')) {
    if (s.includes('heavy')) return 75;
    if (s.includes('light')) return 71;
    return 73;
  }
  if (s.includes('rainshowers')) {
    if (s.includes('heavy')) return 82;
    if (s.includes('light')) return 80;
    return 81;
  }
  if (s.includes('rain')) {
    if (s.includes('heavy')) return 65;
    if (s.includes('light')) return 61;
    return 63;
  }
  return 3;
}

function formatRomeParts(isoUtc: string): {
  date: string;
  time: string;
  hour: number;
  isoLocal: string;
} {
  const d = new Date(isoUtc);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Rome',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value || '00';
  const y = get('year');
  const m = get('month');
  const day = get('day');
  const hh = get('hour') === '24' ? '00' : get('hour');
  const mm = get('minute');
  return {
    date: `${y}-${m}-${day}`,
    time: `${hh}:${mm}`,
    hour: Number(hh),
    isoLocal: `${y}-${m}-${day}T${hh}:${mm}`,
  };
}

function estimateSunTimesRome(dateStr: string, lat: number, lon: number): { sunrise: string; sunset: string } {
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    const utcMidnight = Date.UTC(y, m - 1, d);
    const startOfYear = Date.UTC(y, 0, 1);
    const dayOfYear = Math.floor((utcMidnight - startOfYear) / 86400000) + 1;
    const rad = Math.PI / 180;
    const decl = 23.45 * Math.sin(rad * ((360 / 365) * (dayOfYear - 81)));
    const cosH = Math.max(
      -0.99,
      Math.min(0.99, -Math.tan(lat * rad) * Math.tan(decl * rad) - 0.0145 / (Math.cos(lat * rad) * Math.cos(decl * rad)))
    );
    const halfDayHrs = (Math.acos(cosH) / rad) / 15;
    const b = (2 * Math.PI * (dayOfYear - 81)) / 364;
    const eotMin = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
    const solarNoonUtcMin = 720 - 4 * lon - eotMin;
    const toLocalHm = (utcMin: number) => {
      const dt = new Date(utcMidnight + Math.round(utcMin) * 60000);
      return formatRomeParts(dt.toISOString()).time;
    };
    return {
      sunrise: toLocalHm(solarNoonUtcMin - halfDayHrs * 60),
      sunset: toLocalHm(solarNoonUtcMin + halfDayHrs * 60),
    };
  } catch {
    return { sunrise: '', sunset: '' };
  }
}

async function loadWeatherFromMetNo(lat: number, lon: number): Promise<WeatherPayload | null> {
  const url = `https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}`;
  const res = await fetchWithTimeout(
    url,
    {
      headers: {
        'User-Agent': 'ItaliaMeteoAllertaLive/1.0 (https://italia-meteo-allerta-live.onrender.com; strutturalmenteing@gmail.com)',
        Accept: 'application/json',
      },
    },
    9000
  );
  if (!res.ok) throw new Error(`MET Norway HTTP ${res.status}`);

  const raw = (await res.json()) as {
    properties?: {
      timeseries?: Array<{
        time: string;
        data: {
          instant: {
            details: {
              air_temperature?: number;
              apparent_air_temperature?: number;
              relative_humidity?: number;
              wind_speed?: number;
              wind_speed_of_gust?: number;
              wind_from_direction?: number;
              cloud_area_fraction?: number;
              air_pressure_at_sea_level?: number;
              ultraviolet_index_clear_sky?: number;
            };
          };
          next_1_hours?: {
            summary?: { symbol_code?: string };
            details?: { precipitation_amount?: number; probability_of_precipitation?: number };
          };
          next_6_hours?: {
            summary?: { symbol_code?: string };
            details?: {
              precipitation_amount?: number;
              probability_of_precipitation?: number;
              air_temperature_max?: number;
              air_temperature_min?: number;
            };
          };
        };
      }>;
    };
  };

  const series = raw.properties?.timeseries || [];
  if (series.length === 0) throw new Error('MET Norway empty timeseries');

  const nowMs = Date.now();
  let curIdx = series.findIndex((entry) => Date.parse(entry.time) >= nowMs - 30 * 60 * 1000);
  if (curIdx < 0) curIdx = 0;
  const curEntry = series[curIdx];
  const cd = curEntry.data.instant.details;
  const curSym =
    curEntry.data.next_1_hours?.summary?.symbol_code ||
    curEntry.data.next_6_hours?.summary?.symbol_code ||
    'cloudy';
  const curLocal = formatRomeParts(curEntry.time);
  const curCode = metNoSymbolToWmo(curSym);
  const isDayNow = curSym.includes('_night')
    ? false
    : curSym.includes('_day')
      ? true
      : curLocal.hour >= 7 && curLocal.hour < 18;
  const windKmh = Math.round((cd.wind_speed ?? 0) * 3.6);
  const gustKmh = Math.round((cd.wind_speed_of_gust ?? (cd.wind_speed ?? 0) * 1.4) * 3.6);

  const current: CurrentWeather = {
    temperature: Math.round(cd.air_temperature ?? 0),
    apparentTemperature: Math.round(cd.apparent_air_temperature ?? cd.air_temperature ?? 0),
    humidity: Math.round(cd.relative_humidity ?? 0),
    windSpeed: windKmh,
    windGusts: Math.max(windKmh, gustKmh),
    windDirection: Math.round(cd.wind_from_direction ?? 0),
    precipitation: Number((curEntry.data.next_1_hours?.details?.precipitation_amount ?? 0).toFixed(1)),
    weatherCode: curCode,
    conditionLabel: wmoToItalian(curCode),
    isDay: isDayNow,
    pressure: Math.round(cd.air_pressure_at_sea_level ?? 1013),
    cloudCover: Math.round(cd.cloud_area_fraction ?? 0),
    time: curLocal.isoLocal,
  };

  const hourly: HourlyForecastItem[] = [];
  for (let i = curIdx; i < series.length && hourly.length < 24; i++) {
    const entry = series[i];
    const loc = formatRomeParts(entry.time);
    const det = entry.data.instant.details;
    const sym =
      entry.data.next_1_hours?.summary?.symbol_code ||
      entry.data.next_6_hours?.summary?.symbol_code ||
      'cloudy';
    const code = metNoSymbolToWmo(sym);
    const precAmt = entry.data.next_1_hours?.details?.precipitation_amount ?? 0;
    const precProb = entry.data.next_1_hours?.details?.probability_of_precipitation ?? 0;
    hourly.push({
      time: loc.isoLocal,
      hourLabel: hourly.length === 0 ? 'Ora' : loc.time,
      temperature: Math.round(det.air_temperature ?? 0),
      precipitationProbability: Math.round(precProb),
      precipitation: Number(precAmt.toFixed(1)),
      weatherCode: code,
      conditionLabel: wmoToItalian(code),
      windSpeed: Math.round((det.wind_speed ?? 0) * 3.6),
      isDay: sym.includes('_night') ? false : sym.includes('_day') ? true : loc.hour >= 7 && loc.hour < 18,
    });
  }

  // Group all series entries by Rome date for up to 7 days
  const byDate = new Map<string, typeof series>();
  for (const entry of series) {
    const dateKey = formatRomeParts(entry.time).date;
    const arr = byDate.get(dateKey);
    if (arr) arr.push(entry);
    else byDate.set(dateKey, [entry]);
  }

  const todayStr = curLocal.date;
  const daily: DailyForecastItem[] = Array.from(byDate.entries())
    .filter(([dateKey]) => dateKey >= todayStr)
    .slice(0, 7)
    .map(([dateStr, entries], idx) => {
      let minT = Infinity;
      let maxT = -Infinity;
      let maxWind = 0;
      let maxUv = 0;
      let precipSum = 0;
      let maxProb = 0;
      let bestCode = 3;
      let bestPriority = -1;

      for (const entry of entries) {
        const det = entry.data.instant.details;
        const loc = formatRomeParts(entry.time);
        if (typeof det.air_temperature === 'number') {
          minT = Math.min(minT, det.air_temperature);
          maxT = Math.max(maxT, det.air_temperature);
        }
        const n6 = entry.data.next_6_hours?.details;
        if (n6) {
          if (typeof n6.air_temperature_min === 'number') minT = Math.min(minT, n6.air_temperature_min);
          if (typeof n6.air_temperature_max === 'number') maxT = Math.max(maxT, n6.air_temperature_max);
          if (typeof n6.probability_of_precipitation === 'number') {
            maxProb = Math.max(maxProb, n6.probability_of_precipitation);
          }
        }
        const n1 = entry.data.next_1_hours?.details;
        if (n1) {
          precipSum += n1.precipitation_amount ?? 0;
          if (typeof n1.probability_of_precipitation === 'number') {
            maxProb = Math.max(maxProb, n1.probability_of_precipitation);
          }
        } else if (n6 && [0, 6, 12, 18].includes(loc.hour)) {
          precipSum += n6.precipitation_amount ?? 0;
        }
        maxWind = Math.max(maxWind, (det.wind_speed ?? 0) * 3.6);
        maxUv = Math.max(maxUv, det.ultraviolet_index_clear_sky ?? 0);

        const sym =
          entry.data.next_6_hours?.summary?.symbol_code ||
          entry.data.next_1_hours?.summary?.symbol_code;
        if (sym) {
          const score = Math.abs(loc.hour - 12) <= 3 ? 2 : 1;
          if (score > bestPriority) {
            bestPriority = score;
            bestCode = metNoSymbolToWmo(sym);
          }
        }
      }

      if (!Number.isFinite(minT)) minT = current.temperature;
      if (!Number.isFinite(maxT)) maxT = current.temperature;
      const [y, m, d] = dateStr.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      const dayLabel = idx === 0 ? 'Oggi' : idx === 1 ? 'Domani' : `${WEEKDAY_SHORT[dt.getDay()]} ${d}`;
      const sun = estimateSunTimesRome(dateStr, lat, lon);

      return {
        date: dateStr,
        dayLabel,
        weatherCode: bestCode,
        conditionLabel: wmoToItalian(bestCode),
        tempMax: Math.round(maxT),
        tempMin: Math.round(minT),
        precipitationSum: Number(precipSum.toFixed(1)),
        precipitationProbabilityMax: Math.round(maxProb),
        windSpeedMax: Math.round(maxWind),
        uvIndexMax: Number(maxUv.toFixed(1)),
        sunrise: sun.sunrise,
        sunset: sun.sunset,
      };
    });

  return {
    current,
    hourly,
    daily,
    fetchedAt: new Date().toISOString(),
  };
}

async function loadWeather(lat: number, lon: number): Promise<WeatherPayload | null> {
  const key = `${lat.toFixed(2)}_${lon.toFixed(2)}`;
  const cached = weatherCache.get(key);
  if (cached && Date.now() - cached.fetchedAt < WEATHER_TTL_MS) {
    return cached.data;
  }

  if (Date.now() >= openMeteoCooldownUntil) {
    try {
      const params = new URLSearchParams({
        latitude: String(lat),
        longitude: String(lon),
        timezone: 'Europe/Rome',
        forecast_days: '7',
        current:
          'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m',
        hourly: 'temperature_2m,precipitation_probability,precipitation,weather_code,wind_speed_10m,is_day',
        daily:
          'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_sum,precipitation_probability_max,wind_speed_10m_max',
      });

      const res = await fetchWithTimeout(`https://api.open-meteo.com/v1/forecast?${params.toString()}`, undefined, 9000);
      if (res.status === 429) {
        openMeteoCooldownUntil = Date.now() + 10 * 60 * 1000;
        throw new Error('Open-Meteo HTTP 429 (cooldown 10m)');
      }
      if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);

      const raw = (await res.json()) as {
        current: {
          time: string;
          temperature_2m: number;
          relative_humidity_2m: number;
          apparent_temperature: number;
          is_day: number;
          precipitation: number;
          weather_code: number;
          cloud_cover: number;
          surface_pressure: number;
          wind_speed_10m: number;
          wind_direction_10m: number;
          wind_gusts_10m: number;
        };
        hourly: {
          time: string[];
          temperature_2m: number[];
          precipitation_probability: number[];
          precipitation: number[];
          weather_code: number[];
          wind_speed_10m: number[];
          is_day: number[];
        };
        daily: {
          time: string[];
          weather_code: number[];
          temperature_2m_max: number[];
          temperature_2m_min: number[];
          sunrise: string[];
          sunset: string[];
          uv_index_max: number[];
          precipitation_sum: number[];
          precipitation_probability_max: number[];
          wind_speed_10m_max: number[];
        };
      };

      const current: CurrentWeather = {
        temperature: Math.round(raw.current.temperature_2m),
        apparentTemperature: Math.round(raw.current.apparent_temperature),
        humidity: Math.round(raw.current.relative_humidity_2m),
        windSpeed: Math.round(raw.current.wind_speed_10m),
        windGusts: Math.round(raw.current.wind_gusts_10m),
        windDirection: Math.round(raw.current.wind_direction_10m),
        precipitation: Number((raw.current.precipitation || 0).toFixed(1)),
        weatherCode: raw.current.weather_code,
        conditionLabel: wmoToItalian(raw.current.weather_code),
        isDay: raw.current.is_day === 1,
        pressure: Math.round(raw.current.surface_pressure),
        cloudCover: Math.round(raw.current.cloud_cover),
        time: raw.current.time,
      };

      const currentHourPrefix = raw.current.time.slice(0, 13);
      let startIdx = raw.hourly.time.findIndex((t) => t.startsWith(currentHourPrefix));
      if (startIdx < 0) startIdx = 0;

      const hourly: HourlyForecastItem[] = raw.hourly.time
        .slice(startIdx, startIdx + 24)
        .map((t, offset) => {
          const idx = startIdx + offset;
          const hh = t.slice(11, 16);
          return {
            time: t,
            hourLabel: offset === 0 ? 'Ora' : hh,
            temperature: Math.round(raw.hourly.temperature_2m[idx]),
            precipitationProbability: Math.round(raw.hourly.precipitation_probability[idx] || 0),
            precipitation: Number((raw.hourly.precipitation[idx] || 0).toFixed(1)),
            weatherCode: raw.hourly.weather_code[idx],
            conditionLabel: wmoToItalian(raw.hourly.weather_code[idx]),
            windSpeed: Math.round(raw.hourly.wind_speed_10m[idx] || 0),
            isDay: raw.hourly.is_day[idx] === 1,
          };
        });

      const daily: DailyForecastItem[] = raw.daily.time.map((dateStr, idx) => {
        const [y, m, d] = dateStr.split('-').map(Number);
        const dt = new Date(y, m - 1, d);
        const dayLabel = idx === 0 ? 'Oggi' : idx === 1 ? 'Domani' : `${WEEKDAY_SHORT[dt.getDay()]} ${d}`;
        return {
          date: dateStr,
          dayLabel,
          weatherCode: raw.daily.weather_code[idx],
          conditionLabel: wmoToItalian(raw.daily.weather_code[idx]),
          tempMax: Math.round(raw.daily.temperature_2m_max[idx]),
          tempMin: Math.round(raw.daily.temperature_2m_min[idx]),
          precipitationSum: Number((raw.daily.precipitation_sum[idx] || 0).toFixed(1)),
          precipitationProbabilityMax: Math.round(raw.daily.precipitation_probability_max[idx] || 0),
          windSpeedMax: Math.round(raw.daily.wind_speed_10m_max[idx] || 0),
          uvIndexMax: Number((raw.daily.uv_index_max[idx] || 0).toFixed(1)),
          sunrise: (raw.daily.sunrise[idx] || '').slice(11, 16),
          sunset: (raw.daily.sunset[idx] || '').slice(11, 16),
        };
      });

      const payload: WeatherPayload = {
        current,
        hourly,
        daily,
        fetchedAt: new Date().toISOString(),
      };
      weatherCache.set(key, { data: payload, fetchedAt: Date.now() });
      return payload;
    } catch (err) {
      console.warn('[weather] Open-Meteo fallback:', (err as Error).message);
    }
  }

  try {
    const metPayload = await loadWeatherFromMetNo(lat, lon);
    if (metPayload) {
      weatherCache.set(key, { data: metPayload, fetchedAt: Date.now() });
      return metPayload;
    }
  } catch (err) {
    console.warn('[weather] MET Norway failed:', (err as Error).message);
  }

  return cached?.data ?? null;
}

function toZoneRisks(zone: ParsedGeoZone | undefined): DpcZoneRisks | null {
  if (!zone) return null;
  return {
    zoneName: zone.zoneName,
    overallLevel: zone.overallLevel,
    overallLabel: zone.overallLabel,
    idraulico: zone.idraulico,
    temporali: zone.temporali,
    idrogeologico: zone.idrogeologico,
    comuniCount: zone.comuni.length,
    regionGuess: zone.region,
  };
}

function pointInRing(lon: number, lat: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect =
      yi > lat !== yj > lat &&
      lon < ((xj - xi) * (lat - yi)) / (yj - yi || 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointInGeometry(
  lon: number,
  lat: number,
  geometry?: { type?: string; coordinates?: unknown }
): boolean {
  if (!geometry?.coordinates || !geometry.type) return false;
  const polys: number[][][][] =
    geometry.type === 'Polygon'
      ? [geometry.coordinates as number[][][]]
      : geometry.type === 'MultiPolygon'
      ? (geometry.coordinates as number[][][][])
      : [];
  for (const poly of polys) {
    if (!Array.isArray(poly) || poly.length === 0) continue;
    if (!pointInRing(lon, lat, poly[0])) continue;
    let inHole = false;
    for (let h = 1; h < poly.length; h++) {
      if (pointInRing(lon, lat, poly[h])) {
        inHole = true;
        break;
      }
    }
    if (!inHole) return true;
  }
  return false;
}

function findZoneForMunicipality(
  comuneName: string,
  lookup: Map<string, ParsedGeoZone>,
  allZones: ParsedGeoZone[],
  preferredRegion?: string,
  coords?: { lat: number; lon: number },
  features?: RawGeoFeature[]
): ParsedGeoZone | undefined {
  const norm = normalizeText(comuneName);
  const cleaned = norm.replace(/^comune di\s+/, '').trim();
  const canonicalPref =
    preferredRegion && preferredRegion !== 'Italia'
      ? canonicalizeRegionName(preferredRegion)
      : '';

  const pickBest = (candidates: ParsedGeoZone[]): ParsedGeoZone => {
    candidates.sort((a, b) => {
      // 1. Highest alert level first (safety first)
      const lvDiff = LEVEL_ORDER[b.overallLevel] - LEVEL_ORDER[a.overallLevel];
      if (lvDiff !== 0) return lvDiff;
      // 2. If coordinates & polygons are provided, prefer the zone containing the municipality center
      if (coords && features) {
        const aIn = pointInGeometry(coords.lon, coords.lat, features[a.featureIndex]?.geometry) ? 1 : 0;
        const bIn = pointInGeometry(coords.lon, coords.lat, features[b.featureIndex]?.geometry) ? 1 : 0;
        if (aIn !== bIn) return bIn - aIn;
      }
      // 3. Prefer a zone whose name explicitly includes the municipality (e.g. "Bacini di Roma" for Roma)
      const aNamed = cleaned.length >= 4 && normalizeText(a.zoneName).includes(cleaned) ? 1 : 0;
      const bNamed = cleaned.length >= 4 && normalizeText(b.zoneName).includes(cleaned) ? 1 : 0;
      if (aNamed !== bNamed) return bNamed - aNamed;
      // 4. Otherwise the most specific zone (fewest municipalities)
      return a.comuni.length - b.comuni.length;
    });
    return candidates[0];
  };

  // 1. Prefer exact municipality match inside the selected region (handles homonyms like San Teodoro, Castro, Livo)
  if (canonicalPref && canonicalPref !== 'Italia') {
    const regionMatches = allZones.filter(
      (z) =>
        canonicalizeRegionName(z.region) === canonicalPref &&
        z.comuniNormalized.some((cn) => cn === cleaned)
    );
    if (regionMatches.length > 0) return pickBest(regionMatches);

    const regionPrefixMatches = allZones.filter(
      (z) =>
        canonicalizeRegionName(z.region) === canonicalPref &&
        z.comuniNormalized.some((cn) => cn.startsWith(`${cleaned} `))
    );
    if (regionPrefixMatches.length > 0) return pickBest(regionPrefixMatches);
  }

  // 2. Fallback global exact lookup
  if (lookup.has(norm)) return lookup.get(norm);
  if (lookup.has(cleaned)) return lookup.get(cleaned);

  for (const z of allZones) {
    if (z.comuniNormalized.some((cn) => cn === cleaned || cn.startsWith(`${cleaned} `))) {
      return z;
    }
  }
  return undefined;
}

const app = express();
app.use(express.json());

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

app.get('/api/comuni/search', async (req: Request, res: Response) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) {
    res.json({ results: [] });
    return;
  }

  try {
    const params = new URLSearchParams({
      name: q,
      count: '12',
      language: 'it',
      countryCode: 'IT',
      format: 'json',
    });

    const [geoRes, bulletin] = await Promise.all([
      fetchWithTimeout(`https://geocoding-api.open-meteo.com/v1/search?${params.toString()}`, undefined, 7000),
      loadDpcBulletin().catch(() => null),
    ]);

    if (!geoRes.ok) {
      res.status(502).json({ error: 'Servizio ricerca comuni temporaneamente non disponibile.' });
      return;
    }

    const data = (await geoRes.json()) as {
      results?: Array<{
        name: string;
        admin1?: string;
        admin2?: string;
        latitude: number;
        longitude: number;
        elevation?: number;
        population?: number;
      }>;
    };

    const seen = new Set<string>();
    const results: SearchMunicipalityResult[] = [];

    for (const item of data.results || []) {
      const province = (item.admin2 || '')
        .replace(/^Città Metropolitana di\s+/i, '')
        .replace(/^Provincia (di|del|della|dello|dell')\s+/i, '')
        .trim();
      const region = canonicalizeRegionName(item.admin1 || 'Italia');
      const dedupeKey = `${normalizeText(item.name)}-${normalizeText(province || region)}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const matchedZone = bulletin
        ? (() => {
            const eff = resolveEffectiveBulletin(bulletin);
            return findZoneForMunicipality(
              item.name,
              eff.todayPending ? bulletin.comuneToTodayZone : eff.comuneToTodayZone,
              eff.todayPending ? bulletin.todayZones : eff.todayZones,
              region
            );
          })()
        : undefined;

      results.push({
        name: item.name,
        province,
        region: region !== 'Italia' ? region : matchedZone?.region || 'Italia',
        lat: item.latitude,
        lon: item.longitude,
        elevation: item.elevation !== undefined ? Math.round(item.elevation) : undefined,
        population: item.population,
        dpcZone: matchedZone?.zoneName,
      });
    }

    res.json({ results: results.slice(0, 10) });
  } catch {
    res.status(500).json({ error: 'Errore durante la ricerca del comune.' });
  }
});

app.get('/api/comuni/all', async (_req: Request, res: Response) => {
  try {
    const bulletin = await loadDpcBulletin();
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.json({
      total: bulletin.allComuni.length,
      timestamp: bulletin.meta.timestamp,
      comuni: bulletin.allComuni,
    });
  } catch (err) {
    console.error('Errore /api/comuni/all:', err);
    res.status(502).json({ error: 'Impossibile caricare la lista completa dei comuni italiani.' });
  }
});

app.get('/api/comuni/resolve', async (req: Request, res: Response) => {
  const name = String(req.query.name || '').trim();
  const region = String(req.query.region || '').trim();
  const dpcZone = String(req.query.dpcZone || '').trim();
  if (!name) {
    res.status(400).json({ error: 'Nome comune mancante.' });
    return;
  }

  try {
    const normName = normalizeText(name);
    const normReg = normalizeText(region).replace(/\s+/g, '');

    // 1. Try Open-Meteo Geocoding first (exact & fast, returns elevation + province)
    const params = new URLSearchParams({
      name,
      count: '10',
      language: 'it',
      countryCode: 'IT',
      format: 'json',
    });
    const geoRes = await fetchWithTimeout(
      `https://geocoding-api.open-meteo.com/v1/search?${params.toString()}`,
      undefined,
      6000
    ).catch(() => null);

    if (geoRes?.ok) {
      const data = (await geoRes.json()) as {
        results?: Array<{
          name: string;
          admin1?: string;
          admin2?: string;
          latitude: number;
          longitude: number;
          elevation?: number;
        }>;
      };
      const items = data.results || [];
      const exactMatch =
        items.find(
          (i) =>
            normalizeText(i.name) === normName &&
            normReg &&
            normReg !== 'italia' &&
            normalizeText(i.admin1 || '').replace(/\s+/g, '').includes(normReg)
        ) ||
        items.find((i) => normalizeText(i.name) === normName) ||
        items.find(
          (i) =>
            normReg &&
            normReg !== 'italia' &&
            normalizeText(i.admin1 || '').replace(/\s+/g, '').includes(normReg)
        ) ||
        items[0];

      if (exactMatch) {
        const province = (exactMatch.admin2 || '')
          .replace(/^Città Metropolitana di\s+/i, '')
          .replace(/^Provincia (di|del|della|dello|dell')\s+/i, '')
          .trim();
        res.json({
          municipality: {
            name,
            province,
            region: region && region !== 'Italia' ? region : exactMatch.admin1 || 'Italia',
            lat: exactMatch.latitude,
            lon: exactMatch.longitude,
            elevation: exactMatch.elevation !== undefined ? Math.round(exactMatch.elevation) : undefined,
            dpcZone: dpcZone || undefined,
          },
        });
        return;
      }
    }

    // 2. Fallback: Nominatim structured Italian municipality lookup
    const nomQuery = region && region !== 'Italia' ? `${name}, ${region}, Italia` : `${name}, Italia`;
    const nomRes = await fetchWithTimeout(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=it&q=${encodeURIComponent(nomQuery)}`,
      { headers: { 'User-Agent': 'AllertaComune-PWA/1.0 (civic weather alert app)' } },
      6000
    ).catch(() => null);

    if (nomRes?.ok) {
      const arr = (await nomRes.json()) as Array<{ lat?: string; lon?: string }>;
      const lat = Number(arr[0]?.lat);
      const lon = Number(arr[0]?.lon);
      if (Number.isFinite(lat) && Number.isFinite(lon)) {
        res.json({
          municipality: {
            name,
            province: '',
            region: region || 'Italia',
            lat,
            lon,
            dpcZone: dpcZone || undefined,
          },
        });
        return;
      }
    }

    // 3. Final guaranteed fallback: official DPC zone polygon centroid
    const bulletin = await loadDpcBulletin().catch(() => null);
    const centroid =
      bulletin && dpcZone ? bulletin.zoneCentroids.get(normalizeText(dpcZone)) : null;
    if (centroid) {
      res.json({
        municipality: {
          name,
          province: '',
          region: region || 'Italia',
          lat: centroid.lat,
          lon: centroid.lon,
          dpcZone: dpcZone || undefined,
        },
      });
      return;
    }

    res.status(404).json({ error: 'Coordinate non trovate per questo comune.' });
  } catch {
    res.status(500).json({ error: 'Errore nella risoluzione delle coordinate del comune.' });
  }
});

app.get('/api/comuni/reverse', async (req: Request, res: Response) => {
  const lat = Number(req.query.lat);
  const lon = Number(req.query.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    res.status(400).json({ error: 'Coordinate non valide.' });
    return;
  }

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lon))}&accept-language=it&zoom=10`;
    const r = await fetchWithTimeout(
      url,
      { headers: { 'User-Agent': 'AllertaComune-PWA/1.0 (civic weather alert app)' } },
      7000
    );
    if (!r.ok) {
      res.status(502).json({ error: 'Impossibile determinare il comune dalle coordinate.' });
      return;
    }
    const d = (await r.json()) as {
      address?: {
        city?: string;
        town?: string;
        village?: string;
        municipality?: string;
        county?: string;
        state?: string;
      };
    };
    const a = d.address || {};
    const name = a.municipality || a.city || a.town || a.village || '';
    if (!name) {
      res.status(404).json({ error: 'Comune non individuato in questa posizione.' });
      return;
    }
    res.json({
      municipality: {
        name,
        province: (a.county || '').replace(/^Provincia di\s+/i, '').trim(),
        region: a.state || 'Italia',
        lat,
        lon,
      },
    });
  } catch {
    res.status(500).json({ error: 'Errore nella geolocalizzazione inversa.' });
  }
});

app.get('/api/alerts/comune', async (req: Request, res: Response) => {
  const name = String(req.query.name || '').trim();
  const region = String(req.query.region || '').trim();
  const lat = Number(req.query.lat);
  const lon = Number(req.query.lon);
  const force = req.query.refresh === '1';

  if (!name || !Number.isFinite(lat) || !Number.isFinite(lon)) {
    res.status(400).json({ error: 'Parametri comune mancanti (name, lat, lon).' });
    return;
  }

  try {
    const normReqRegion = normalizeText(region);
    const isEmiliaRomagna = normReqRegion.includes('emilia');
    const isToscanaHint = normReqRegion.includes('toscana');

    const [bulletin, meteoAlarmAll, weather, erData, regSummaries, toscanaHintData] =
      await Promise.all([
        loadDpcBulletin(force),
        loadMeteoAlarmWarnings(),
        loadWeather(lat, lon),
        isEmiliaRomagna ? loadEmiliaRomagnaAlert() : Promise.resolve(null),
        loadAllRegionalZoneSummaries(force),
        isToscanaHint ? loadToscanaAlert(force) : Promise.resolve(null),
      ]);

    const eff = resolveEffectiveBulletin(bulletin);
    const todayIso = eff.effectiveDate;
    const tomorrowIso = addDaysIso(eff.effectiveDate, 1);

    const todayZone = eff.todayPending
      ? undefined
      : findZoneForMunicipality(
          name,
          eff.comuneToTodayZone,
          eff.todayZones,
          region,
          { lat, lon },
          eff.todayFeatures
        );
    const tomorrowZone = eff.tomorrowPending
      ? undefined
      : findZoneForMunicipality(
          name,
          eff.comuneToTomorrowZone,
          eff.tomorrowZones,
          region,
          { lat, lon },
          eff.tomorrowFeatures
        );

    const effectiveRegion =
      region && region !== 'Italia'
        ? canonicalizeRegionName(region)
        : canonicalizeRegionName(todayZone?.region || tomorrowZone?.region || 'Italia');
    const normRegion = normalizeText(effectiveRegion).replace(/\s+/g, '');

    const activeZoneName = todayZone?.zoneName || tomorrowZone?.zoneName;
    const normZoneName = activeZoneName ? normalizeText(activeZoneName) : '';

    const m3rZoneCode = findMeteo3RCode(activeZoneName);
    const calabriaCode = !m3rZoneCode ? findCalabriaCode(activeZoneName) : null;
    const lombToday =
      !m3rZoneCode && !calabriaCode && normZoneName
        ? regSummaries.lombardia?.byNormZoneDate.get(normZoneName)?.get(todayIso)
        : undefined;
    const lombTomorrow =
      !m3rZoneCode && !calabriaCode && normZoneName
        ? regSummaries.lombardia?.byNormZoneDate.get(normZoneName)?.get(tomorrowIso)
        : undefined;

    let regionalAlert: RegionalAlertOverlay | null = null;
    let regionalSummaryToday: AlertLevel | undefined;
    let regionalSummaryTomorrow: AlertLevel | undefined;

    if (m3rZoneCode) {
      regionalAlert = await loadMeteo3RAreaOverlay(m3rZoneCode, todayIso, tomorrowIso, force);
      regionalSummaryToday = regSummaries.m3r.get(m3rZoneCode)?.[todayIso];
      regionalSummaryTomorrow = regSummaries.m3r.get(m3rZoneCode)?.[tomorrowIso];
    } else if (calabriaCode && regSummaries.calabria) {
      const tLv = regSummaries.calabria.byDateArea.get(todayIso)?.[calabriaCode];
      const nLv = regSummaries.calabria.byDateArea.get(tomorrowIso)?.[calabriaCode];
      if (tLv || nLv) {
        const areaNum = calabriaCode.replace('area', 'Area ');
        regionalAlert = {
          sourceLabel: 'Protezione Civile Calabria',
          zoneCode: areaNum,
          portalUrl: 'https://www.protezionecivilecalabria.it/',
          todayLevels: tLv ? { 'Livello regionale': tLv } : {},
          tomorrowLevels: nLv ? { 'Livello regionale': nLv } : {},
          note:
            regSummaries.calabria.notesByDate.get(todayIso) ||
            regSummaries.calabria.notesByDate.get(tomorrowIso) ||
            undefined,
          issuedAt: regSummaries.calabria.issuedAt || undefined,
        };
        regionalSummaryToday = tLv;
        regionalSummaryTomorrow = nLv;
      }
    } else if (lombToday || lombTomorrow) {
      regionalAlert = {
        sourceLabel: 'allertaLOM (Regione Lombardia)',
        zoneCode: lombToday?.zoneCode || lombTomorrow?.zoneCode || '',
        portalUrl: 'https://www.allertalom.regione.lombardia.it/allerta',
        todayLevels: lombToday?.levels || {},
        tomorrowLevels: lombTomorrow?.levels || {},
      };
      regionalSummaryToday = lombToday?.max;
      regionalSummaryTomorrow = lombTomorrow?.max;
    } else if (normRegion === 'toscana') {
      const tosData = toscanaHintData ?? (await loadToscanaAlert(force));
      const tLevels = tosData?.byDateLevels.get(todayIso) || {};
      const nLevels = tosData?.byDateLevels.get(tomorrowIso) || {};
      if (Object.keys(tLevels).length > 0 || Object.keys(nLevels).length > 0) {
        regionalAlert = {
          sourceLabel: 'CFR Toscana',
          zoneCode: 'Quadro regionale',
          portalUrl: 'https://www.regione.toscana.it/allertameteo',
          todayLevels: tLevels,
          tomorrowLevels: nLevels,
          zoneWide: true,
        };
      }
    }

    const mergeDpcWithRegional = (
      base: DpcZoneRisks | null,
      regLevels?: Record<string, AlertLevel>,
      summaryFallback?: AlertLevel
    ): DpcZoneRisks | null => {
      if (!base) return null;
      if (!regLevels && !summaryFallback) return base;
      const upgradeRisk = (cur: { level: AlertLevel; label: string }, rLv?: AlertLevel) => {
        if (!rLv || LEVEL_ORDER[rLv] <= LEVEL_ORDER[cur.level]) return cur;
        return {
          level: rLv,
          label:
            rLv === 'red'
              ? 'Elevata / Allerta rossa (regionale)'
              : rLv === 'orange'
                ? 'Moderata / Allerta arancione (regionale)'
                : 'Ordinaria / Allerta gialla (regionale)',
        };
      };
      const idraulico = upgradeRisk(base.idraulico, regLevels?.Idraulica);
      const temporali = upgradeRisk(base.temporali, regLevels?.Temporali);
      const idrogeologico = upgradeRisk(base.idrogeologico, regLevels?.Idrogeologica);
      const regAllMax = regLevels ? maxLevel(...Object.values(regLevels)) : 'green';
      const overallLevel = maxLevel(
        base.overallLevel,
        idraulico.level,
        temporali.level,
        idrogeologico.level,
        regAllMax,
        summaryFallback || 'green'
      );
      return {
        ...base,
        idraulico,
        temporali,
        idrogeologico,
        overallLevel,
        overallLabel:
          overallLevel !== base.overallLevel
            ? overallLevel === 'red'
              ? 'Elevata criticità (bollettino regionale)'
              : overallLevel === 'orange'
                ? 'Moderata criticità (bollettino regionale)'
                : 'Ordinaria criticità / Allerta gialla (bollettino regionale)'
            : base.overallLabel,
      };
    };

    // Only merge subzone-specific regional bulletins into the municipality's DPC alert level.
    // Region-wide summaries (zoneWide: true, e.g. CFR Toscana) are shown for context without
    // falsely elevating green inland zones.
    const canMergeRegional = Boolean(regionalAlert && !regionalAlert.zoneWide);
    const mergedToday = mergeDpcWithRegional(
      toZoneRisks(todayZone),
      canMergeRegional ? regionalAlert?.todayLevels : undefined,
      canMergeRegional ? regionalSummaryToday : undefined
    );
    const mergedTomorrow = mergeDpcWithRegional(
      toZoneRisks(tomorrowZone),
      canMergeRegional ? regionalAlert?.tomorrowLevels : undefined,
      canMergeRegional ? regionalSummaryTomorrow : undefined
    );

    const meteoAlarmWarnings = meteoAlarmAll.filter((w) => {
      const wr = normalizeText(w.region).replace(/\s+/g, '');
      return wr === normRegion || wr.includes(normRegion) || normRegion.includes(wr);
    });

    const erMaxToday = erData
      ? maxLevel(...Object.values(erData.todayLevels))
      : 'green';
    const erMaxTomorrow = erData
      ? maxLevel(...Object.values(erData.tomorrowLevels))
      : 'green';

    const regMaxToday = canMergeRegional
      ? maxLevel(
          ...(regionalAlert ? Object.values(regionalAlert.todayLevels) : []),
          regionalSummaryToday || 'green'
        )
      : 'green';
    const regMaxTomorrow = canMergeRegional
      ? maxLevel(
          ...(regionalAlert ? Object.values(regionalAlert.tomorrowLevels) : []),
          regionalSummaryTomorrow || 'green'
        )
      : 'green';

    // Only official Protezione Civile bulletins (DPC / regional PC) determine alert levels;
    // MeteoAlarm warnings remain informational only (e.g. yellow wind is not a DPC alert).
    const highestLevelToday = maxLevel(
      mergedToday?.overallLevel || 'green',
      erMaxToday,
      regMaxToday
    );
    const highestLevelTomorrow = maxLevel(
      mergedTomorrow?.overallLevel || 'green',
      erMaxTomorrow,
      regMaxTomorrow
    );

    const response: MunicipalityStatusResponse = {
      municipality: {
        name,
        region: effectiveRegion,
        lat,
        lon,
      },
      bulletin: eff.meta,
      dpcToday: mergedToday,
      dpcTomorrow: mergedTomorrow,
      meteoAlarmWarnings,
      regionalPortal: findRegionalPortal(effectiveRegion),
      emiliaRomagna: erData,
      regionalAlert,
      weather,
      highestLevelToday,
      highestLevelTomorrow,
      fetchedAt: new Date().toISOString(),
    };

    res.json(response);
  } catch (err) {
    console.error('Errore /api/alerts/comune:', err);
    res.status(502).json({ error: 'Impossibile recuperare i bollettini ufficiali di Protezione Civile.' });
  }
});

app.get('/api/alerts/national', async (req: Request, res: Response) => {
  const force = req.query.refresh === '1';
  try {
    const [bulletin, meteoAlarmWarnings, regSummaries] = await Promise.all([
      loadDpcBulletin(force),
      loadMeteoAlarmWarnings(),
      loadAllRegionalZoneSummaries(force),
    ]);

    const formatZones = (zones: ParsedGeoZone[]): NationalZoneAlert[] =>
      zones
        .filter((z) => z.overallLevel !== 'green')
        .sort((a, b) => LEVEL_ORDER[b.overallLevel] - LEVEL_ORDER[a.overallLevel] || a.region.localeCompare(b.region))
        .map((z) => ({
          zoneName: z.zoneName,
          region: z.region,
          overallLevel: z.overallLevel,
          overallLabel: z.overallLabel,
          idraulico: z.idraulico.level,
          temporali: z.temporali.level,
          idrogeologico: z.idrogeologico.level,
          comuniSample: z.comuni.slice(0, 6),
          comuniCount: z.comuni.length,
        }));

    const countLevels = (zones: ParsedGeoZone[]): Record<AlertLevel, number> => {
      const counts: Record<AlertLevel, number> = { green: 0, yellow: 0, orange: 0, red: 0 };
      for (const z of zones) counts[z.overallLevel] += 1;
      return counts;
    };

    const eff = resolveEffectiveBulletin(bulletin);
    const todayIso = eff.effectiveDate;
    const tomorrowIso = addDaysIso(eff.effectiveDate, 1);
    const mergedTodayZones = eff.todayZones.map((z) =>
      applyRegionalZoneSummariesToZone(z, todayIso, regSummaries)
    );
    const mergedTomorrowZones = eff.tomorrowZones.map((z) =>
      applyRegionalZoneSummariesToZone(z, tomorrowIso, regSummaries)
    );

    const payload: NationalAlertsResponse = {
      bulletin: eff.meta,
      todayAlerts: formatZones(mergedTodayZones),
      tomorrowAlerts: formatZones(mergedTomorrowZones),
      meteoAlarmWarnings,
      stats: {
        todayCounts: countLevels(mergedTodayZones),
        tomorrowCounts: countLevels(mergedTomorrowZones),
        totalZones: mergedTodayZones.length || bulletin.todayZones.length,
      },
      regionalPortals: REGIONAL_PORTALS,
      fetchedAt: new Date().toISOString(),
    };

    res.json(payload);
  } catch (err) {
    console.error('Errore /api/alerts/national:', err);
    res.status(502).json({ error: 'Impossibile caricare il riepilogo nazionale della Protezione Civile.' });
  }
});

app.get('/api/alerts/map-vector/:day', async (req: Request, res: Response) => {
  const day: 'today' | 'tomorrow' = req.params.day === 'tomorrow' ? 'tomorrow' : 'today';
  try {
    const [bulletin, regSummaries] = await Promise.all([
      loadDpcBulletin(),
      loadAllRegionalZoneSummaries(),
    ]);
    const eff = resolveEffectiveBulletin(bulletin);
    const isPending = day === 'tomorrow' ? eff.tomorrowPending : eff.todayPending;

    if (isPending) {
      const payload: NationalMapResponse = {
        timestamp: bulletin.meta.timestamp,
        name: eff.meta.name,
        day,
        viewBox: `0 0 ${MAP_W} ${MAP_H}`,
        zones: [],
        pending: true,
        message:
          day === 'tomorrow'
            ? 'Bollettino di domani non ancora emesso (atteso nel pomeriggio).'
            : 'Bollettino di oggi non ancora aggiornato.',
      };
      res.setHeader('Cache-Control', 'public, max-age=60, must-revalidate');
      res.json(payload);
      return;
    }

    const targetIso = day === 'tomorrow' ? addDaysIso(eff.effectiveDate, 1) : eff.effectiveDate;
    const rawPaths = day === 'tomorrow' ? eff.tomorrowPaths : eff.todayPaths;
    const payload: NationalMapResponse = {
      timestamp: bulletin.meta.timestamp,
      name: eff.meta.name,
      day,
      viewBox: `0 0 ${MAP_W} ${MAP_H}`,
      zones: applyRegionalZoneSummariesToPaths(rawPaths, targetIso, regSummaries),
    };
    res.setHeader('Cache-Control', 'public, max-age=60, must-revalidate');
    res.json(payload);
  } catch (err) {
    console.error('Errore /api/alerts/map-vector:', err);
    res.status(502).json({ error: 'Impossibile generare la mappa vettoriale DPC.' });
  }
});

app.get('/api/alerts/region-map/:day', async (req: Request, res: Response) => {
  const day: 'today' | 'tomorrow' = req.params.day === 'tomorrow' ? 'tomorrow' : 'today';
  const region = String(req.query.region || '').trim();
  if (!region) {
    res.status(400).json({ error: 'Parametro region mancante.' });
    return;
  }

  try {
    const [bulletin, regSummaries] = await Promise.all([
      loadDpcBulletin(),
      loadAllRegionalZoneSummaries(),
    ]);
    const eff = resolveEffectiveBulletin(bulletin);
    const canonicalRegion = canonicalizeRegionName(region);
    const isPending = day === 'tomorrow' ? eff.tomorrowPending : eff.todayPending;

    if (isPending) {
      const payload: NationalMapResponse = {
        timestamp: bulletin.meta.timestamp,
        name: `${canonicalRegion} · ${eff.meta.name}`,
        day,
        viewBox: `0 0 ${MAP_W} ${MAP_H}`,
        zones: [],
        pending: true,
        message:
          day === 'tomorrow'
            ? 'Bollettino di domani non ancora emesso (atteso nel pomeriggio).'
            : 'Bollettino di oggi non ancora aggiornato.',
      };
      res.setHeader('Cache-Control', 'public, max-age=60, must-revalidate');
      res.json(payload);
      return;
    }

    const cacheKey = `${eff.effectiveDate}|${day}|${normalizeText(canonicalRegion)}`;
    let basePayload = bulletin.regionMapCache.get(cacheKey);
    if (!basePayload) {
      const built = buildRegionalMap(
        day === 'tomorrow' ? eff.tomorrowFeatures : eff.todayFeatures,
        day === 'tomorrow' ? eff.tomorrowZones : eff.todayZones,
        canonicalRegion
      );

      basePayload = {
        timestamp: bulletin.meta.timestamp,
        name: `${canonicalRegion} · ${eff.meta.name}`,
        day,
        viewBox: built.viewBox,
        zones: built.zones,
      };
      bulletin.regionMapCache.set(cacheKey, basePayload);
    }

    const targetIso = day === 'tomorrow' ? addDaysIso(eff.effectiveDate, 1) : eff.effectiveDate;
    const payload: NationalMapResponse = {
      ...basePayload,
      zones: applyRegionalZoneSummariesToPaths(basePayload.zones, targetIso, regSummaries),
    };

    res.setHeader('Cache-Control', 'public, max-age=60, must-revalidate');
    res.json(payload);
  } catch (err) {
    console.error('Errore /api/alerts/region-map:', err);
    res.status(502).json({ error: 'Impossibile generare la mappa regionale DPC.' });
  }
});

app.get('/api/alerts/map/:day', async (req: Request, res: Response) => {
  const day = req.params.day === 'tomorrow' ? 'tomorrow' : 'today';
  try {
    const bulletin = await loadDpcBulletin();
    const eff = resolveEffectiveBulletin(bulletin);
    if ((day === 'tomorrow' && eff.tomorrowPending) || (day === 'today' && eff.todayPending)) {
      res.status(404).send('Bollettino non ancora disponibile');
      return;
    }
    const suffix = day === 'tomorrow' || eff.offset === 1 ? 'domani' : 'oggi';
    const url = `${DPC_RAW_BASE}/files/preview/${bulletin.meta.timestamp}_${suffix}.png`;
    const imgRes = await fetchWithTimeout(url, undefined, 10000);
    if (!imgRes.ok) {
      res.status(404).send('Mappa non disponibile');
      return;
    }
    const buf = Buffer.from(await imgRes.arrayBuffer());
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=600');
    res.send(buf);
  } catch {
    res.status(502).send('Errore caricamento mappa DPC');
  }
});

// ---------------- REGIONAL LIVE SENSORS (OMIRL Liguria, ARPA Lombardia, Meteotrentino) ----------------

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const SENSOR_CATEGORY_LABELS: Record<SensorCategory, string> = {
  rain: 'Pioggia',
  river: 'Idrometri',
  temp: 'Temperatura',
  wind: 'Vento',
  pressure: 'Pressione',
  snow: 'Neve',
  humidity: 'Umidità',
};

interface RawOmirlStation {
  name?: string;
  municipality?: string;
  shortCode?: string;
  lat?: number;
  lon?: number;
  alt?: number;
  value?: number;
  increment?: number;
  refDate?: string;
}

let omirlCache: { items: Omit<RegionalSensorReading, 'distanceKm'>[]; updatedAt: string; fetchedAt: number } | null = null;
let omirlLastFailAt = 0;
const OMIRL_TTL_MS = 3 * 60 * 1000;
const OMIRL_FAIL_COOLDOWN_MS = 10 * 60 * 1000;
const OMIRL_CACHE_FILE = '/tmp/allerta_comune_omirl.json';

function readOmirlDiskCache(): typeof omirlCache {
  try {
    if (fs.existsSync(OMIRL_CACHE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(OMIRL_CACHE_FILE, 'utf8')) as typeof omirlCache;
      if (parsed && Array.isArray(parsed.items) && parsed.items.length > 0 && parsed.updatedAt) {
        return parsed;
      }
    }
  } catch {
    // Ignore disk cache errors
  }
  return null;
}

function saveOmirlDiskCache(cache: NonNullable<typeof omirlCache>): void {
  try {
    fs.writeFileSync(OMIRL_CACHE_FILE, JSON.stringify(cache), 'utf8');
  } catch {
    // Ignore disk cache errors
  }
}

async function loadOmirlLiguria(lat: number, lon: number): Promise<RegionalSensorsResponse> {
  if (!omirlCache) {
    omirlCache = readOmirlDiskCache();
  }

  const cacheExpired = !omirlCache || Date.now() - omirlCache.fetchedAt >= OMIRL_TTL_MS;
  const inCooldown = omirlLastFailAt > 0 && Date.now() - omirlLastFailAt < OMIRL_FAIL_COOLDOWN_MS;

  if (cacheExpired && !inCooldown) {
    const specs: Array<{ code: string; category: SensorCategory; unit: string }> = [
      { code: 'Pluvio', category: 'rain', unit: 'mm' },
      { code: 'Idro', category: 'river', unit: 'm' },
      { code: 'Termo', category: 'temp', unit: '°C' },
      { code: 'Vento', category: 'wind', unit: 'km/h' },
      { code: 'Press', category: 'pressure', unit: 'hPa' },
      { code: 'Neve', category: 'snow', unit: 'cm' },
    ];

    const results = await Promise.all(
      specs.map(async (spec) => {
        try {
          const r = await fetchWithTimeout(
            `https://omirl.regione.liguria.it/Omirl/rest/stations/${spec.code}`,
            { headers: { 'User-Agent': 'AllertaComune-PWA/1.0' } },
            3500
          );
          if (!r.ok) return [];
          const list = (await r.json()) as RawOmirlStation[];
          if (!Array.isArray(list)) return [];
          return list
            .filter(
              (s) =>
                typeof s.lat === 'number' &&
                typeof s.lon === 'number' &&
                typeof s.value === 'number' &&
                Number.isFinite(s.value) &&
                s.name
            )
            .map((s): Omit<RegionalSensorReading, 'distanceKm'> => ({
              id: `omirl-${spec.code}-${s.shortCode || s.name}`,
              name: String(s.name).trim(),
              municipality: String(s.municipality || '').trim(),
              category: spec.category,
              categoryLabel: SENSOR_CATEGORY_LABELS[spec.category],
              value: Number(s.value!.toFixed(spec.category === 'river' ? 2 : 1)),
              unit: spec.unit,
              directionDeg:
                spec.category === 'wind' && typeof s.increment === 'number' && s.increment >= 0
                  ? Math.round(s.increment)
                  : undefined,
              altitude: typeof s.alt === 'number' && Number.isFinite(s.alt) ? Math.round(s.alt) : undefined,
              lat: s.lat!,
              lon: s.lon!,
              refDate: s.refDate || new Date().toISOString(),
            }));
        } catch {
          return [];
        }
      })
    );

    const merged = results.flat();
    if (merged.length > 0) {
      const latestRef = merged
        .map((m) => m.refDate)
        .filter(Boolean)
        .sort()
        .pop();
      omirlCache = {
        items: merged,
        updatedAt: latestRef || new Date().toISOString(),
        fetchedAt: Date.now(),
      };
      omirlLastFailAt = 0;
      saveOmirlDiskCache(omirlCache);
    } else {
      omirlLastFailAt = Date.now();
    }
  }

  if (!omirlCache) {
    const meteo3rFallback = await loadMeteo3RRegion(
      'LIG',
      'Liguria',
      'ARPAL Liguria · Meteo 3R (OMIRL)',
      'https://omirl.regione.liguria.it/',
      lat,
      lon
    );
    if (meteo3rFallback) {
      return meteo3rFallback;
    }
    return {
      supported: false,
      region: 'Liguria',
      networkName: 'OMIRL · ARPAL Liguria',
      portalUrl: 'https://omirl.regione.liguria.it/',
      updatedAt: new Date().toISOString(),
      categories: [],
      sensors: [],
      supportedRegions: OFFICIAL_SENSOR_REGIONS,
      note: 'La rete OMIRL ARPAL Liguria è momentaneamente non raggiungibile. Puoi consultare i sensori direttamente sul portale ufficiale qui sotto.',
    };
  }

  // Pick nearest readings across every category so every tab has rich local data
  const withDist: RegionalSensorReading[] = omirlCache.items.map((item) => ({
    ...item,
    distanceKm: Number(haversineKm(lat, lon, item.lat, item.lon).toFixed(1)),
  }));

  const categoriesOrder: SensorCategory[] = ['rain', 'river', 'temp', 'wind', 'pressure', 'snow'];
  const picked: RegionalSensorReading[] = [];
  const categories: Array<{ id: SensorCategory; label: string; count: number }> = [];

  for (const cat of categoriesOrder) {
    const group = withDist
      .filter((s) => s.category === cat)
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 12);
    if (group.length > 0) {
      categories.push({ id: cat, label: SENSOR_CATEGORY_LABELS[cat], count: group.length });
      picked.push(...group);
    }
  }
  picked.sort((a, b) => a.distanceKm - b.distanceKm);

  return {
    supported: true,
    region: 'Liguria',
    networkName: 'OMIRL · ARPAL Liguria',
    portalUrl: 'https://omirl.regione.liguria.it/',
    updatedAt: omirlCache.updatedAt,
    categories,
    sensors: picked,
  };
}

interface RawLombardiaStation {
  idsensore?: string;
  tipologia?: string;
  unit_dimisura?: string;
  nomestazione?: string;
  quota?: string;
  provincia?: string;
  lat?: string;
  lng?: string;
  storico?: string;
}

interface LombStationNorm {
  id: string;
  name: string;
  province: string;
  category: SensorCategory;
  unit: string;
  convertWind: boolean;
  altitude?: number;
  lat: number;
  lon: number;
}

let lombStationsCache: { items: LombStationNorm[]; fetchedAt: number } | null = null;
const LOMB_STATIONS_TTL_MS = 6 * 60 * 60 * 1000;

function mapLombardiaType(raw?: string): { category: SensorCategory; unit: string; convertWind: boolean } | null {
  const s = (raw || '').toLowerCase();
  if (s.includes('precipitaz')) return { category: 'rain', unit: 'mm', convertWind: false };
  if (s.includes('idrometric')) return { category: 'river', unit: 'cm', convertWind: false };
  if (s.includes('temperatura')) return { category: 'temp', unit: '°C', convertWind: false };
  if (s.includes('velocità vento') || s.includes('velocita vento')) {
    return { category: 'wind', unit: 'km/h', convertWind: true };
  }
  if (s.includes('umidità') || s.includes('umidita')) return { category: 'humidity', unit: '%', convertWind: false };
  if (s.includes('neve')) return { category: 'snow', unit: 'cm', convertWind: false };
  return null;
}

async function loadArpaLombardia(lat: number, lon: number): Promise<RegionalSensorsResponse> {
  if (!lombStationsCache || Date.now() - lombStationsCache.fetchedAt >= LOMB_STATIONS_TTL_MS) {
    const r = await fetchWithTimeout(
      'https://www.dati.lombardia.it/resource/nf78-nj6b.json?$where=storico=%27N%27&$limit=2000',
      { headers: { 'User-Agent': 'AllertaComune-PWA/1.0' } },
      10000
    );
    if (!r.ok) throw new Error('ARPA Lombardia registry unavailable');
    const raw = (await r.json()) as RawLombardiaStation[];
    const parsed: LombStationNorm[] = [];
    for (const s of raw) {
      const meta = mapLombardiaType(s.tipologia);
      const sLat = Number(s.lat);
      const sLon = Number(s.lng);
      if (!meta || !s.idsensore || !s.nomestazione || !Number.isFinite(sLat) || !Number.isFinite(sLon)) {
        continue;
      }
      const alt = Number(s.quota);
      parsed.push({
        id: s.idsensore,
        name: s.nomestazione.trim(),
        province: s.provincia || '',
        category: meta.category,
        unit: meta.unit,
        convertWind: meta.convertWind,
        altitude: Number.isFinite(alt) ? Math.round(alt) : undefined,
        lat: sLat,
        lon: sLon,
      });
    }
    lombStationsCache = { items: parsed, fetchedAt: Date.now() };
  }

  const categoriesOrder: SensorCategory[] = ['rain', 'river', 'temp', 'wind', 'humidity', 'snow'];
  const nearestById = new Map<string, LombStationNorm & { distanceKm: number }>();

  for (const cat of categoriesOrder) {
    const group = lombStationsCache.items
      .filter((s) => s.category === cat)
      .map((s) => ({ ...s, distanceKm: Number(haversineKm(lat, lon, s.lat, s.lon).toFixed(1)) }))
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 6);
    for (const g of group) nearestById.set(g.id, g);
  }

  const ids = Array.from(nearestById.keys());
  if (ids.length === 0) {
    return {
      supported: false,
      region: 'Lombardia',
      networkName: 'ARPA Lombardia',
      portalUrl: 'https://www.arpalombardia.it/',
      updatedAt: new Date().toISOString(),
      categories: [],
      sensors: [],
    };
  }

  const inClause = ids.map((id) => `'${id.replace(/[^0-9]/g, '')}'`).join(',');
  const where = `idsensore in (${inClause}) AND stato='VA'`;
  const valsRes = await fetchWithTimeout(
    `https://www.dati.lombardia.it/resource/647i-nhxk.json?$where=${encodeURIComponent(where)}&$order=data%20DESC&$limit=350`,
    { headers: { 'User-Agent': 'AllertaComune-PWA/1.0' } },
    10000
  );
  if (!valsRes.ok) throw new Error('ARPA Lombardia values unavailable');
  const vals = (await valsRes.json()) as Array<{ idsensore?: string; data?: string; valore?: string }>;

  const latestBySensor = new Map<string, { value: number; refDate: string }>();
  for (const v of vals) {
    const id = v.idsensore;
    const num = Number(v.valore);
    if (!id || !Number.isFinite(num) || num <= -900 || latestBySensor.has(id)) continue;
    latestBySensor.set(id, { value: num, refDate: v.data || '' });
  }

  const sensors: RegionalSensorReading[] = [];
  for (const [id, st] of nearestById.entries()) {
    const latest = latestBySensor.get(id);
    if (!latest) continue;
    const finalValue = st.convertWind ? latest.value * 3.6 : latest.value;
    sensors.push({
      id: `lomb-${id}`,
      name: st.name,
      municipality: st.province ? `Prov. ${st.province}` : 'Lombardia',
      category: st.category,
      categoryLabel: SENSOR_CATEGORY_LABELS[st.category],
      value: Number(finalValue.toFixed(st.category === 'river' ? 1 : 1)),
      unit: st.unit,
      altitude: st.altitude,
      lat: st.lat,
      lon: st.lon,
      distanceKm: st.distanceKm,
      refDate: latest.refDate || new Date().toISOString(),
    });
  }
  sensors.sort((a, b) => a.distanceKm - b.distanceKm);

  const categories: Array<{ id: SensorCategory; label: string; count: number }> = [];
  for (const cat of categoriesOrder) {
    const count = sensors.filter((s) => s.category === cat).length;
    if (count > 0) categories.push({ id: cat, label: SENSOR_CATEGORY_LABELS[cat], count });
  }

  const latestDate = sensors.map((s) => s.refDate).filter(Boolean).sort().pop();

  return {
    supported: true,
    region: 'Lombardia',
    networkName: 'ARPA Lombardia · Open Data',
    portalUrl: 'https://www.arpalombardia.it/temi-ambientali/meteo-e-clima/form-dati-meteo/',
    updatedAt: latestDate || new Date().toISOString(),
    categories,
    sensors,
  };
}

const OFFICIAL_SENSOR_REGIONS = [
  'Liguria',
  'Lombardia',
  'Piemonte',
  "Valle d'Aosta",
  'Emilia-Romagna',
  'Friuli-Venezia Giulia',
  'Trentino-Alto Adige',
];

// --- Meteo 3R (ARPA Piemonte / ARPAL Liguria / Centro Funzionale VdA) ---

interface RawMeteo3RAnagrafica {
  IDRETE?: string;
  CODSTAZ?: string;
  IDRETE_CODSTAZ?: string;
  DENOMINAZIONE?: string;
  COMUNE?: string;
  QUOTA?: number | string | null;
  CORSO_ACQUA?: string;
  SOGLIA_PRE?: string | number | null;
  SOGLIA_GUARDIA?: string | number | null;
  SOGLIA_PERICOLO?: string | number | null;
  LAT?: number;
  LON?: number;
}

interface RawMeteo3RFeature {
  type?: string;
  properties?: {
    IDRETE_CODSTAZ?: string;
    T?: string | number | null;
    P_3H?: string | number | null;
    VV?: string | number | null;
    DD?: string | number | null;
    HS?: string | number | null;
    I?: string | number | null;
  };
  geometry?: {
    type?: string;
    coordinates?: Array<string | number>;
  };
}

let meteo3rAnagCache: { byCode: Map<string, RawMeteo3RAnagrafica>; fetchedAt: number } | null = null;
let meteo3rGeoCache: { features: RawMeteo3RFeature[]; updatedAt: string; fetchedAt: number } | null = null;
const METEO3R_ANAG_TTL_MS = 6 * 60 * 60 * 1000;
const METEO3R_GEO_TTL_MS = 3 * 60 * 1000;

function parseMeteo3RNum(v: string | number | null | undefined): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

async function loadMeteo3RRegion(
  prefix: 'LIG' | 'VDA',
  regionLabel: string,
  networkName: string,
  portalUrl: string,
  lat: number,
  lon: number
): Promise<RegionalSensorsResponse | null> {
  try {
    const needAnag = !meteo3rAnagCache || Date.now() - meteo3rAnagCache.fetchedAt >= METEO3R_ANAG_TTL_MS;
    const needGeo = !meteo3rGeoCache || Date.now() - meteo3rGeoCache.fetchedAt >= METEO3R_GEO_TTL_MS;

    const tasks: Promise<void>[] = [];
    if (needAnag) {
      tasks.push(
        (async () => {
          const r = await fetchWithTimeout(
            'https://staticm3r.arpa.piemonte.it/meteo3r_production/misure/misureAnagrafica.json',
            { headers: { 'User-Agent': 'AllertaComune-PWA/1.0' } },
            10000
          );
          if (!r.ok) return;
          const list = (await r.json()) as RawMeteo3RAnagrafica[];
          if (!Array.isArray(list)) return;
          const byCode = new Map<string, RawMeteo3RAnagrafica>();
          for (const st of list) {
            if (st?.IDRETE_CODSTAZ) byCode.set(st.IDRETE_CODSTAZ, st);
          }
          if (byCode.size > 0) {
            meteo3rAnagCache = { byCode, fetchedAt: Date.now() };
          }
        })()
      );
    }
    if (needGeo) {
      tasks.push(
        (async () => {
          const r = await fetchWithTimeout(
            'https://staticm3r.arpa.piemonte.it/meteo3r_production/mappe/misure.geojson',
            { headers: { 'User-Agent': 'AllertaComune-PWA/1.0' } },
            10000
          );
          if (!r.ok) return;
          const lastMod = r.headers.get('last-modified');
          const parsedMod = lastMod ? new Date(lastMod) : null;
          const updatedAt =
            parsedMod && !Number.isNaN(parsedMod.getTime())
              ? parsedMod.toISOString()
              : new Date().toISOString();
          const geo = (await r.json()) as { features?: RawMeteo3RFeature[] };
          if (Array.isArray(geo.features) && geo.features.length > 0) {
            meteo3rGeoCache = { features: geo.features, updatedAt, fetchedAt: Date.now() };
          }
        })()
      );
    }
    if (tasks.length > 0) await Promise.all(tasks);
  } catch {
    // Use existing cache if available
  }

  if (!meteo3rGeoCache) return null;

  const keyPrefix = `${prefix}_`;
  const items: Array<Omit<RegionalSensorReading, 'distanceKm'>> = [];
  const refDate = meteo3rGeoCache.updatedAt;

  for (const feat of meteo3rGeoCache.features) {
    const props = feat.properties;
    const code = props?.IDRETE_CODSTAZ;
    if (!code || !code.startsWith(keyPrefix)) continue;

    const coords = feat.geometry?.coordinates;
    const stLon = parseMeteo3RNum(coords?.[0]);
    const stLat = parseMeteo3RNum(coords?.[1]);
    if (stLat === null || stLon === null) continue;

    const anag = meteo3rAnagCache?.byCode.get(code);
    const rawName = String(anag?.DENOMINAZIONE || code.replace(keyPrefix, '')).trim();
    const municipality = String(anag?.COMUNE || regionLabel).trim();
    const quotaNum = parseMeteo3RNum(anag?.QUOTA);
    const altitude = quotaNum !== null ? Math.round(quotaNum) : undefined;
    const corsoAcqua = String(anag?.CORSO_ACQUA || '').trim();

    const base = {
      name: rawName,
      municipality,
      altitude,
      lat: stLat,
      lon: stLon,
      refDate,
    };

    const p3h = parseMeteo3RNum(props.P_3H);
    if (p3h !== null && p3h >= 0) {
      items.push({
        ...base,
        id: `m3r-${code}-rain`,
        category: 'rain',
        categoryLabel: 'Pioggia (3h)',
        value: Number(p3h.toFixed(1)),
        unit: 'mm',
      });
    }

    const river = parseMeteo3RNum(props.I);
    if (river !== null) {
      const thresholds = buildOrderedThresholds([
        anag?.SOGLIA_PRE,
        anag?.SOGLIA_GUARDIA,
        anag?.SOGLIA_PERICOLO,
      ]);
      const tState = computeThresholdState(river, thresholds);
      items.push({
        ...base,
        id: `m3r-${code}-river`,
        name: corsoAcqua && !rawName.toLowerCase().includes(corsoAcqua.toLowerCase())
          ? `${rawName} · ${corsoAcqua}`
          : rawName,
        category: 'river',
        categoryLabel: SENSOR_CATEGORY_LABELS.river,
        value: Number(river.toFixed(2)),
        unit: 'm',
        ...tState,
      });
    }

    const temp = parseMeteo3RNum(props.T);
    if (temp !== null) {
      items.push({
        ...base,
        id: `m3r-${code}-temp`,
        category: 'temp',
        categoryLabel: SENSOR_CATEGORY_LABELS.temp,
        value: Number(temp.toFixed(1)),
        unit: '°C',
      });
    }

    const wind = parseMeteo3RNum(props.VV);
    if (wind !== null && wind >= 0) {
      const dir = parseMeteo3RNum(props.DD);
      items.push({
        ...base,
        id: `m3r-${code}-wind`,
        category: 'wind',
        categoryLabel: SENSOR_CATEGORY_LABELS.wind,
        value: Number(wind.toFixed(1)),
        unit: 'km/h',
        directionDeg: dir !== null && dir >= 0 ? Math.round(dir) : undefined,
      });
    }

    const snow = parseMeteo3RNum(props.HS);
    if (snow !== null && snow >= 0) {
      items.push({
        ...base,
        id: `m3r-${code}-snow`,
        category: 'snow',
        categoryLabel: SENSOR_CATEGORY_LABELS.snow,
        value: Math.round(snow),
        unit: 'cm',
      });
    }
  }

  if (items.length === 0) return null;

  const { sensors, categories } = pickNearestByCategory(
    items,
    lat,
    lon,
    ['rain', 'river', 'temp', 'wind', 'snow'],
    10
  );

  return {
    supported: true,
    region: regionLabel,
    networkName,
    portalUrl,
    updatedAt: refDate,
    categories,
    sensors,
  };
}

function pickNearestByCategory(
  items: Array<Omit<RegionalSensorReading, 'distanceKm'>>,
  lat: number,
  lon: number,
  categoriesOrder: SensorCategory[],
  perCategory = 10
): {
  sensors: RegionalSensorReading[];
  categories: Array<{ id: SensorCategory; label: string; count: number }>;
} {
  const withDist: RegionalSensorReading[] = items.map((item) => ({
    ...item,
    distanceKm: Number(haversineKm(lat, lon, item.lat, item.lon).toFixed(1)),
  }));

  const picked: RegionalSensorReading[] = [];
  const categories: Array<{ id: SensorCategory; label: string; count: number }> = [];

  for (const cat of categoriesOrder) {
    const group = withDist
      .filter((s) => s.category === cat)
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, perCategory);
    if (group.length > 0) {
      categories.push({ id: cat, label: SENSOR_CATEGORY_LABELS[cat], count: group.length });
      picked.push(...group);
    }
  }
  picked.sort((a, b) => a.distanceKm - b.distanceKm);
  return { sensors: picked, categories };
}

function buildOrderedThresholds(rawValues: Array<number | string | null | undefined>): SensorThresholds | undefined {
  const nums = rawValues
    .map((v) => (v === null || v === undefined || v === '' ? NaN : Number(v)))
    .filter((n) => Number.isFinite(n) && n > 0)
    .sort((a, b) => a - b);
  const unique: number[] = [];
  for (const n of nums) {
    if (unique.length === 0 || Math.abs(n - unique[unique.length - 1]) > 1e-4) {
      unique.push(Number(n.toFixed(2)));
    }
  }
  if (unique.length === 0) return undefined;
  return {
    s1: unique[0],
    ...(unique[1] !== undefined ? { s2: unique[1] } : {}),
    ...(unique[2] !== undefined ? { s3: unique[2] } : {}),
  };
}

function computeThresholdState(
  value: number,
  thresholds?: SensorThresholds
): {
  thresholds?: SensorThresholds;
  thresholdStatus?: ThresholdStatus;
  thresholdPctOfS1?: number;
  thresholdBarPct?: number;
} {
  if (!thresholds || !Number.isFinite(value)) return {};
  const { s1, s2, s3 } = thresholds;
  const maxRef = Math.max(s1, s2 ?? 0, s3 ?? 0) * 1.15;
  const thresholdPctOfS1 = s1 > 0 ? Math.max(0, Math.round((value / s1) * 100)) : 0;
  const thresholdBarPct = maxRef > 0 ? Math.max(0, Math.min(100, (value / maxRef) * 100)) : 0;

  let thresholdStatus: ThresholdStatus = 'normal';
  if (s3 !== undefined && value >= s3) {
    thresholdStatus = 's3';
  } else if (s2 !== undefined && value >= s2) {
    thresholdStatus = 's2';
  } else if (value >= s1) {
    thresholdStatus = 's1';
  } else if (s1 > 0 && value >= s1 * 0.7) {
    thresholdStatus = 'near';
  }

  return { thresholds, thresholdStatus, thresholdPctOfS1, thresholdBarPct };
}

// --- Piemonte: ARPA Piemonte API Realtime (374 stations) ---

interface RawPiemonteStation {
  station_code?: string;
  name?: string;
  municipality?: string;
  lat?: number;
  lng?: number;
  quote?: number;
  threshold_level?: string | number | null;
  guard_threshold?: string | number | null;
  danger_threshold?: string | number | null;
}

interface RawPiemonteDataRow {
  station_code?: string;
  date?: string;
  air_temperature?: number | null;
  humidity?: number | null;
  cum_rain_1h?: number | null;
  wind?: number | null;
  wind_direction?: number | null;
  snow_height?: number | null;
  hydrometric_level?: number | null;
}

let piemonteAnagCache: { byCode: Map<string, RawPiemonteStation>; fetchedAt: number } | null = null;
let piemonteDataCache: { items: Array<Omit<RegionalSensorReading, 'distanceKm'>>; updatedAt: string; fetchedAt: number } | null = null;
const PIEMONTE_ANAG_TTL_MS = 6 * 60 * 60 * 1000;
const PIEMONTE_DATA_TTL_MS = 5 * 60 * 1000;

function formatRomeLocalIsoMinute(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Rome',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) map[p.type] = p.value;
  return `${map.year}-${map.month}-${map.day}T${map.hour}:${map.minute}`;
}

async function loadArpaPiemonte(lat: number, lon: number): Promise<RegionalSensorsResponse> {
  if (!piemonteAnagCache || Date.now() - piemonteAnagCache.fetchedAt >= PIEMONTE_ANAG_TTL_MS) {
    const r = await fetchWithTimeout(
      'https://utility.arpa.piemonte.it/api_realtime/pie_anag',
      { headers: { 'User-Agent': 'AllertaComune-PWA/1.0' } },
      10000
    );
    if (!r.ok) throw new Error('ARPA Piemonte anagrafica non raggiungibile');
    const list = (await r.json()) as RawPiemonteStation[];
    const byCode = new Map<string, RawPiemonteStation>();
    if (Array.isArray(list)) {
      for (const st of list) {
        if (st.station_code && typeof st.lat === 'number' && typeof st.lng === 'number') {
          byCode.set(String(st.station_code), st);
        }
      }
    }
    piemonteAnagCache = { byCode, fetchedAt: Date.now() };
  }

  if (!piemonteDataCache || Date.now() - piemonteDataCache.fetchedAt >= PIEMONTE_DATA_TTL_MS) {
    const now = Date.now();
    const dFrom = formatRomeLocalIsoMinute(new Date(now - 6 * 60 * 60 * 1000));
    const dTo = formatRomeLocalIsoMinute(new Date(now));
    const url = `https://utility.arpa.piemonte.it/api_realtime/data_pie?date_from=${encodeURIComponent(dFrom)}&date_to=${encodeURIComponent(dTo)}&page_size=1000`;
    const r = await fetchWithTimeout(url, { headers: { 'User-Agent': 'AllertaComune-PWA/1.0' } }, 12000);
    if (!r.ok) throw new Error('ARPA Piemonte dati non raggiungibili');
    const payload = (await r.json()) as { data?: RawPiemonteDataRow[]; total_pages?: number };
    let rows: RawPiemonteDataRow[] = Array.isArray(payload.data) ? payload.data : [];

    // Fetch up to 2 extra pages if needed so we capture the newest hourly reading per station
    const pages = Math.min(payload.total_pages || 1, 3);
    if (pages > 1) {
      const extra = await Promise.all(
        Array.from({ length: pages - 1 }, (_, i) =>
          fetchWithTimeout(`${url}&page=${i + 2}`, { headers: { 'User-Agent': 'AllertaComune-PWA/1.0' } }, 10000)
            .then(async (res) => (res.ok ? ((await res.json()) as { data?: RawPiemonteDataRow[] }).data || [] : []))
            .catch(() => [])
        )
      );
      rows = rows.concat(extra.flat());
    }

    // Keep newest non-null reading per (station_code, category)
    const latestByKey = new Map<string, Omit<RegionalSensorReading, 'distanceKm'>>();
    const upsert = (
      st: RawPiemonteStation,
      code: string,
      category: SensorCategory,
      val: number | null | undefined,
      unit: string,
      decimals: number,
      refDate: string,
      directionDeg?: number
    ) => {
      if (typeof val !== 'number' || !Number.isFinite(val)) return;
      const key = `${code}-${category}`;
      const existing = latestByKey.get(key);
      if (existing && existing.refDate >= refDate) return;
      const riverThresholds =
        category === 'river'
          ? buildOrderedThresholds([st.threshold_level, st.guard_threshold, st.danger_threshold])
          : undefined;
      const value = Number(val.toFixed(decimals));
      latestByKey.set(key, {
        id: `pie-${code}-${category}`,
        name: String(st.name || code).trim(),
        municipality: String(st.municipality || 'Piemonte').trim(),
        category,
        categoryLabel: SENSOR_CATEGORY_LABELS[category],
        value,
        unit,
        directionDeg,
        altitude: typeof st.quote === 'number' && Number.isFinite(st.quote) ? Math.round(st.quote) : undefined,
        lat: st.lat!,
        lon: st.lng!,
        refDate,
        ...computeThresholdState(value, riverThresholds),
      });
    };

    for (const row of rows) {
      const code = row.station_code ? String(row.station_code) : '';
      if (!code || !row.date) continue;
      const st = piemonteAnagCache.byCode.get(code);
      if (!st) continue;
      const dir =
        typeof row.wind_direction === 'number' && Number.isFinite(row.wind_direction) && row.wind_direction >= 0
          ? Math.round(row.wind_direction)
          : undefined;
      upsert(st, code, 'rain', row.cum_rain_1h, 'mm', 1, row.date);
      upsert(st, code, 'river', row.hydrometric_level, 'm', 2, row.date);
      upsert(st, code, 'temp', row.air_temperature, '°C', 1, row.date);
      upsert(st, code, 'wind', row.wind, 'km/h', 1, row.date, dir);
      upsert(st, code, 'humidity', row.humidity, '%', 0, row.date);
      upsert(st, code, 'snow', row.snow_height, 'cm', 0, row.date);
    }

    const items = Array.from(latestByKey.values());
    if (items.length > 0) {
      const latestRef = items.map((i) => i.refDate).filter(Boolean).sort().pop();
      piemonteDataCache = {
        items,
        updatedAt: latestRef || new Date().toISOString(),
        fetchedAt: Date.now(),
      };
    } else if (!piemonteDataCache) {
      throw new Error('Nessun dato disponibile da ARPA Piemonte');
    }
  }

  const { sensors, categories } = pickNearestByCategory(
    piemonteDataCache.items,
    lat,
    lon,
    ['rain', 'river', 'temp', 'wind', 'humidity', 'snow'],
    10
  );

  return {
    supported: sensors.length > 0,
    region: 'Piemonte',
    networkName: 'ARPA Piemonte · Rete meteo-idro',
    portalUrl: 'https://www.arpa.piemonte.it/rischi_naturali/',
    updatedAt: piemonteDataCache.updatedAt,
    categories,
    sensors,
  };
}

// --- Friuli-Venezia Giulia: Protezione Civile FVG REST API ---

let fvgStationsCache: { altById: Map<number, number>; fetchedAt: number } | null = null;
let fvgMeasuresCache: { items: Array<Omit<RegionalSensorReading, 'distanceKm'>>; updatedAt: string; fetchedAt: number } | null = null;
const FVG_STATIONS_TTL_MS = 6 * 60 * 60 * 1000;
const FVG_MEASURES_TTL_MS = 3 * 60 * 1000;

interface RawFvgMeasure {
  station_id?: number;
  station_name?: string;
  sensor_id?: number;
  lat?: number;
  lon?: number;
  dt?: string;
  value?: number;
}

function parseFvgUtc(dt?: string): string {
  if (!dt) return new Date().toISOString();
  const normalized = dt.trim().replace(' ', 'T');
  return normalized.endsWith('Z') ? normalized : `${normalized}Z`;
}

async function loadFvgSensors(lat: number, lon: number): Promise<RegionalSensorsResponse> {
  if (!fvgStationsCache || Date.now() - fvgStationsCache.fetchedAt >= FVG_STATIONS_TTL_MS) {
    try {
      const r = await fetchWithTimeout(
        'https://monitor.protezionecivile.fvg.it/api/stations',
        { headers: { 'User-Agent': 'AllertaComune-PWA/1.0' } },
        10000
      );
      if (r.ok) {
        const d = (await r.json()) as { stations?: Array<{ id?: number; alt?: number }> };
        const altById = new Map<number, number>();
        for (const st of d.stations || []) {
          if (typeof st.id === 'number' && typeof st.alt === 'number' && Number.isFinite(st.alt)) {
            altById.set(st.id, Math.round(st.alt));
          }
        }
        fvgStationsCache = { altById, fetchedAt: Date.now() };
      }
    } catch {
      // Altitude metadata is optional; keep going without it
    }
  }

  if (!fvgMeasuresCache || Date.now() - fvgMeasuresCache.fetchedAt >= FVG_MEASURES_TTL_MS) {
    const r = await fetchWithTimeout(
      'https://monitor.protezionecivile.fvg.it/api/measures/latest',
      { headers: { 'User-Agent': 'AllertaComune-PWA/1.0' } },
      12000
    );
    if (!r.ok) throw new Error('Protezione Civile FVG temporaneamente non raggiungibile');
    const d = (await r.json()) as { measures?: RawFvgMeasure[] };
    const measures = Array.isArray(d.measures) ? d.measures : [];

    // Pair wind direction (sensor_id 5) per station_id
    const windDirByStation = new Map<number, number>();
    for (const m of measures) {
      if (
        m.sensor_id === 5 &&
        typeof m.station_id === 'number' &&
        typeof m.value === 'number' &&
        Number.isFinite(m.value) &&
        m.value >= 0
      ) {
        windDirByStation.set(m.station_id, Math.round(m.value));
      }
    }

    const sensorSpecs: Record<number, { category: SensorCategory; unit: string; scale?: number; decimals: number }> = {
      53: { category: 'rain', unit: 'mm', decimals: 1 }, // Prec_60_min
      24: { category: 'river', unit: 'm', decimals: 2 }, // IDRO
      2: { category: 'temp', unit: '°C', decimals: 1 }, // T
      6: { category: 'wind', unit: 'km/h', scale: 3.6, decimals: 1 }, // Vv m/s -> km/h
      17: { category: 'pressure', unit: 'hPa', decimals: 1 }, // B
      23: { category: 'snow', unit: 'cm', decimals: 0 }, // NIVO
      3: { category: 'humidity', unit: '%', decimals: 0 }, // U
    };

    const items: Array<Omit<RegionalSensorReading, 'distanceKm'>> = [];
    for (const m of measures) {
      if (typeof m.sensor_id !== 'number' || typeof m.station_id !== 'number') continue;
      const spec = sensorSpecs[m.sensor_id];
      if (!spec) continue;
      if (
        typeof m.lat !== 'number' ||
        typeof m.lon !== 'number' ||
        typeof m.value !== 'number' ||
        !Number.isFinite(m.value) ||
        !m.station_name
      ) {
        continue;
      }
      const val = spec.scale ? m.value * spec.scale : m.value;
      items.push({
        id: `fvg-${m.sensor_id}-${m.station_id}`,
        name: String(m.station_name).trim(),
        municipality: 'Friuli-Venezia Giulia',
        category: spec.category,
        categoryLabel: SENSOR_CATEGORY_LABELS[spec.category],
        value: Number(val.toFixed(spec.decimals)),
        unit: spec.unit,
        directionDeg: spec.category === 'wind' ? windDirByStation.get(m.station_id) : undefined,
        altitude: fvgStationsCache?.altById.get(m.station_id),
        lat: m.lat,
        lon: m.lon,
        refDate: parseFvgUtc(m.dt),
      });
    }

    if (items.length > 0) {
      const latestRef = items.map((i) => i.refDate).filter(Boolean).sort().pop();
      fvgMeasuresCache = {
        items,
        updatedAt: latestRef || new Date().toISOString(),
        fetchedAt: Date.now(),
      };
    } else if (!fvgMeasuresCache) {
      throw new Error('Nessuna misura disponibile da Protezione Civile FVG');
    }
  }

  const { sensors, categories } = pickNearestByCategory(
    fvgMeasuresCache.items,
    lat,
    lon,
    ['rain', 'river', 'temp', 'wind', 'pressure', 'snow', 'humidity'],
    10
  );

  return {
    supported: sensors.length > 0,
    region: 'Friuli-Venezia Giulia',
    networkName: 'Protezione Civile FVG · Rete idrometeo',
    portalUrl: 'https://www.meteo.fvg.it/',
    updatedAt: fvgMeasuresCache.updatedAt,
    categories,
    sensors,
  };
}

// --- Emilia-Romagna: Allerta Meteo Emilia-Romagna / ARPAE ---

interface RawErSensorRow {
  idstazione?: string;
  nomestaz?: string;
  lon?: string;
  lat?: string;
  value?: number | null;
  soglia1?: number | null;
  soglia2?: number | null;
  soglia3?: number | null;
}

let erSensorsCache: { items: Array<Omit<RegionalSensorReading, 'distanceKm'>>; updatedAt: string; fetchedAt: number } | null = null;
const ER_SENSORS_TTL_MS = 3 * 60 * 1000;

async function fetchErVariable(variable: string, bucketMs: number): Promise<RawErSensorRow[]> {
  const url = `https://allertameteo.regione.emilia-romagna.it/o/api/allerta/get-sensor-values-no-time?variabile=${encodeURIComponent(variable)}&time=${bucketMs}`;
  const r = await fetchWithTimeout(url, { headers: { 'User-Agent': 'AllertaComune-PWA/1.0' } }, 10000);
  if (!r.ok) return [];
  const data = (await r.json()) as RawErSensorRow[];
  return Array.isArray(data) ? data.slice(1) : [];
}

async function loadEmiliaRomagnaSensors(lat: number, lon: number): Promise<RegionalSensorsResponse> {
  if (!erSensorsCache || Date.now() - erSensorsCache.fetchedAt >= ER_SENSORS_TTL_MS) {
    const nowMs = Date.now();
    const halfHourMs = 30 * 60 * 1000;
    const candidateBuckets = [
      Math.floor(nowMs / halfHourMs) * halfHourMs,
      Math.floor((nowMs - halfHourMs) / halfHourMs) * halfHourMs,
      Math.floor((nowMs - 2 * halfHourMs) / halfHourMs) * halfHourMs,
    ];

    let activeBucket = candidateBuckets[0];
    let probeRows: RawErSensorRow[] = [];
    for (const b of candidateBuckets) {
      const rows = await fetchErVariable('254,0,0/1,-,-,-/B13215', b).catch(() => []);
      const validCount = rows.filter((x) => typeof x.value === 'number' && Number.isFinite(x.value)).length;
      if (validCount >= 20) {
        activeBucket = b;
        probeRows = rows;
        break;
      }
    }

    const [rainRows, tempRows, windRows, windDirRows, pressRows, humRows] = await Promise.all([
      // 30m precipitation carries official soglia1/soglia2/soglia3 thresholds on 223 stations
      fetchErVariable('1,0,1800/1,-,-,-/B13011', activeBucket).catch(() => []),
      fetchErVariable('254,0,0/103,2000,-,-/B12101', activeBucket).catch(() => []),
      fetchErVariable('254,0,0/103,10000,-,-/B11002', activeBucket).catch(() => []),
      fetchErVariable('254,0,0/103,10000,-,-/B11001', activeBucket).catch(() => []),
      fetchErVariable('254,0,0/1,-,-,-/B10004', activeBucket).catch(() => []),
      fetchErVariable('254,0,0/103,2000,-,-/B13003', activeBucket).catch(() => []),
    ]);

    const refIso = new Date(activeBucket).toISOString();
    const windDirByStation = new Map<string, number>();
    for (const d of windDirRows) {
      if (d.idstazione && typeof d.value === 'number' && Number.isFinite(d.value) && d.value >= 0) {
        windDirByStation.set(String(d.idstazione), Math.round(d.value));
      }
    }

    const items: Array<Omit<RegionalSensorReading, 'distanceKm'>> = [];
    const appendRows = (
      rows: RawErSensorRow[],
      category: SensorCategory,
      unit: string,
      transform: (v: number) => number,
      decimals: number,
      withThresholds = false
    ) => {
      for (const row of rows) {
        if (typeof row.value !== 'number' || !Number.isFinite(row.value) || !row.nomestaz) continue;
        const sLat = Number(row.lat) / 100000;
        const sLon = Number(row.lon) / 100000;
        if (!Number.isFinite(sLat) || !Number.isFinite(sLon) || sLat < 43 || sLat > 46 || sLon < 8 || sLon > 14) {
          continue;
        }
        const stId = String(row.idstazione || row.nomestaz);
        const value = transform(row.value);
        if (!Number.isFinite(value)) continue;
        const rounded = Number(value.toFixed(decimals));
        const thresholds = withThresholds
          ? buildOrderedThresholds([row.soglia1, row.soglia2, row.soglia3])
          : undefined;
        items.push({
          id: `er-${category}-${stId}`,
          name: String(row.nomestaz).trim(),
          municipality: 'Emilia-Romagna',
          category,
          categoryLabel: SENSOR_CATEGORY_LABELS[category],
          value: rounded,
          unit,
          directionDeg: category === 'wind' ? windDirByStation.get(stId) : undefined,
          lat: sLat,
          lon: sLon,
          refDate: refIso,
          ...computeThresholdState(rounded, thresholds),
        });
      }
    };

    appendRows(rainRows, 'rain', 'mm/30m', (v) => v, 1, true);
    appendRows(probeRows, 'river', 'm', (v) => v, 2, true);
    appendRows(tempRows, 'temp', '°C', (v) => v - 273.15, 1); // Kelvin -> °C
    appendRows(windRows, 'wind', 'km/h', (v) => v * 3.6, 1); // m/s -> km/h
    appendRows(pressRows, 'pressure', 'hPa', (v) => v / 100, 1); // Pa -> hPa
    appendRows(humRows, 'humidity', '%', (v) => v, 0);

    if (items.length > 0) {
      erSensorsCache = {
        items,
        updatedAt: refIso,
        fetchedAt: Date.now(),
      };
    } else if (!erSensorsCache) {
      throw new Error('Allerta Meteo Emilia-Romagna temporaneamente non raggiungibile');
    }
  }

  const { sensors, categories } = pickNearestByCategory(
    erSensorsCache.items,
    lat,
    lon,
    ['rain', 'river', 'temp', 'wind', 'pressure', 'humidity'],
    10
  );

  return {
    supported: sensors.length > 0,
    region: 'Emilia-Romagna',
    networkName: 'Allerta Meteo Emilia-Romagna · ARPAE',
    portalUrl: 'https://allertameteo.regione.emilia-romagna.it/',
    updatedAt: erSensorsCache.updatedAt,
    categories,
    sensors,
  };
}

// --- Trentino-Alto Adige: Meteotrentino (TN) + Open Data Hub / SIAG (BZ) ---

interface TrentinoStation {
  code: string;
  name: string;
  lat: number;
  lon: number;
  altitude?: number;
}

interface RawOdhMeteoRow {
  scode?: string;
  sname?: string;
  smetadata?: { name_it?: string; name_de?: string };
  scoordinate?: { x?: number; y?: number };
  mvalue?: number;
  mvalidtime?: string;
  sorigin?: string;
}

let trentinoStationsCache: { items: TrentinoStation[]; fetchedAt: number } | null = null;
const TRENTINO_STATIONS_TTL_MS = 6 * 60 * 60 * 1000;

let bolzanoCache: { items: Array<Omit<RegionalSensorReading, 'distanceKm'>>; updatedAt: string; fetchedAt: number } | null = null;
const BOLZANO_TTL_MS = 5 * 60 * 1000;

function parseOdhTime(raw?: string): string {
  if (!raw) return new Date().toISOString();
  const normalized = raw.trim().replace(' ', 'T').replace(/\+0000$/, 'Z');
  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

async function loadBolzanoOdhItems(): Promise<Array<Omit<RegionalSensorReading, 'distanceKm'>>> {
  if (bolzanoCache && Date.now() - bolzanoCache.fetchedAt < BOLZANO_TTL_MS) {
    return bolzanoCache.items;
  }

  const sinceIso = new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString().slice(0, 19);
  const specs: Array<{ slug: string; category: SensorCategory; unit: string; scale?: number; decimals: number }> = [
    { slug: 'precipitation', category: 'rain', unit: 'mm', decimals: 1 },
    { slug: 'air-temperature', category: 'temp', unit: '°C', decimals: 1 },
    { slug: 'wind-speed', category: 'wind', unit: 'km/h', scale: 3.6, decimals: 1 },
    { slug: 'air-humidity', category: 'humidity', unit: '%', decimals: 0 },
  ];

  const results = await Promise.all(
    specs.map(async (spec) => {
      try {
        const url = `https://mobility.api.opendatahub.com/v2/flat,node/MeteoStation/${spec.slug}/latest?limit=250&where=and(savailable.eq.true,mvalidtime.gt.${encodeURIComponent(sinceIso)})`;
        const r = await fetchWithTimeout(url, { headers: { 'User-Agent': 'AllertaComune-PWA/1.0' } }, 9000);
        if (!r.ok) return [];
        const d = (await r.json()) as { data?: RawOdhMeteoRow[] };
        const rows = Array.isArray(d.data) ? d.data : [];

        // Keep newest valid row per station
        const latestByStation = new Map<string, Omit<RegionalSensorReading, 'distanceKm'>>();
        for (const row of rows) {
          const code = row.scode;
          const sLon = row.scoordinate?.x;
          const sLat = row.scoordinate?.y;
          const valRaw = row.mvalue;
          if (
            !code ||
            typeof sLon !== 'number' ||
            typeof sLat !== 'number' ||
            typeof valRaw !== 'number' ||
            !Number.isFinite(valRaw)
          ) {
            continue;
          }
          const refDate = parseOdhTime(row.mvalidtime);
          const existing = latestByStation.get(code);
          if (existing && existing.refDate >= refDate) continue;

          const name = String(row.smetadata?.name_it || row.sname || code).trim();
          const finalVal = spec.scale ? valRaw * spec.scale : valRaw;
          latestByStation.set(code, {
            id: `bz-${spec.category}-${code}`,
            name,
            municipality: 'Provincia di Bolzano',
            category: spec.category,
            categoryLabel: SENSOR_CATEGORY_LABELS[spec.category],
            value: Number(finalVal.toFixed(spec.decimals)),
            unit: spec.unit,
            lat: sLat,
            lon: sLon,
            refDate,
          });
        }
        return Array.from(latestByStation.values());
      } catch {
        return [];
      }
    })
  );

  const items = results.flat();
  if (items.length > 0) {
    const latestRef = items.map((i) => i.refDate).filter(Boolean).sort().pop();
    bolzanoCache = {
      items,
      updatedAt: latestRef || new Date().toISOString(),
      fetchedAt: Date.now(),
    };
  }
  return bolzanoCache?.items || [];
}

async function loadMeteotrentino(lat: number, lon: number): Promise<RegionalSensorsResponse> {
  const [trentinoItems, bolzanoItems] = await Promise.all([
    (async (): Promise<Array<Omit<RegionalSensorReading, 'distanceKm'>>> => {
      try {
        if (!trentinoStationsCache || Date.now() - trentinoStationsCache.fetchedAt >= TRENTINO_STATIONS_TTL_MS) {
          const r = await fetchWithTimeout(
            'https://dati.meteotrentino.it/service.asmx/listaStazioni',
            { headers: { 'User-Agent': 'AllertaComune-PWA/1.0' } },
            10000
          );
          if (!r.ok) return [];
          const xml = await r.text();
          const blocks = xml.match(/<anagrafica>[\s\S]*?<\/anagrafica>/g) || [];
          const parsed: TrentinoStation[] = [];
          for (const b of blocks) {
            const code = extractXmlTag(b, 'codice');
            const name = extractXmlTag(b, 'nome');
            const sLat = Number(extractXmlTag(b, 'latitudine'));
            const sLon = Number(extractXmlTag(b, 'longitudine'));
            const alt = Number(extractXmlTag(b, 'quota'));
            if (!code || !name || !Number.isFinite(sLat) || !Number.isFinite(sLon)) continue;
            parsed.push({
              code,
              name,
              lat: sLat,
              lon: sLon,
              altitude: Number.isFinite(alt) ? Math.round(alt) : undefined,
            });
          }
          trentinoStationsCache = { items: parsed, fetchedAt: Date.now() };
        }

        const nearest = trentinoStationsCache.items
          .map((s) => ({ ...s, distanceKm: haversineKm(lat, lon, s.lat, s.lon) }))
          .sort((a, b) => a.distanceKm - b.distanceKm)
          .slice(0, 6);

        const fetched = await Promise.all(
          nearest.map(async (st) => {
            try {
              const r = await fetchWithTimeout(
                `https://dati.meteotrentino.it/service.asmx/ultimiDatiStazione?codice=${encodeURIComponent(st.code)}`,
                { headers: { 'User-Agent': 'AllertaComune-PWA/1.0' } },
                8000
              );
              if (!r.ok) return [];
              const xml = await r.text();
              const out: Array<Omit<RegionalSensorReading, 'distanceKm'>> = [];

              const tempMatches = [
                ...xml.matchAll(/<temperatura_aria[^>]*>[\s\S]*?<data>([^<]+)<\/data>[\s\S]*?<temperatura>([^<]+)<\/temperatura>/g),
              ];
              const lastTemp = tempMatches[tempMatches.length - 1];
              if (lastTemp && Number.isFinite(Number(lastTemp[2]))) {
                out.push({
                  id: `tn-temp-${st.code}`,
                  name: st.name,
                  municipality: 'Provincia di Trento',
                  category: 'temp',
                  categoryLabel: SENSOR_CATEGORY_LABELS.temp,
                  value: Number(Number(lastTemp[2]).toFixed(1)),
                  unit: '°C',
                  altitude: st.altitude,
                  lat: st.lat,
                  lon: st.lon,
                  refDate: lastTemp[1],
                });
              }

              const rainVal = Number(extractXmlTag(xml, 'rain'));
              if (Number.isFinite(rainVal)) {
                out.push({
                  id: `tn-rain-${st.code}`,
                  name: st.name,
                  municipality: 'Provincia di Trento',
                  category: 'rain',
                  categoryLabel: SENSOR_CATEGORY_LABELS.rain,
                  value: Number(rainVal.toFixed(1)),
                  unit: 'mm',
                  altitude: st.altitude,
                  lat: st.lat,
                  lon: st.lon,
                  refDate: lastTemp?.[1] || new Date().toISOString(),
                });
              }
              return out;
            } catch {
              return [];
            }
          })
        );
        return fetched.flat();
      } catch {
        return [];
      }
    })(),
    loadBolzanoOdhItems().catch(() => []),
  ]);

  const combined = [...trentinoItems, ...bolzanoItems];
  const { sensors, categories } = pickNearestByCategory(
    combined,
    lat,
    lon,
    ['rain', 'temp', 'wind', 'humidity'],
    8
  );
  const latestDate = sensors.map((s) => s.refDate).filter(Boolean).sort().pop();

  const hasTn = sensors.some((s) => s.id.startsWith('tn-'));
  const hasBz = sensors.some((s) => s.id.startsWith('bz-'));
  const networkName =
    hasTn && hasBz
      ? 'Meteotrentino (TN) · Open Data Hub Alto Adige (BZ)'
      : hasBz
        ? 'Open Data Hub · Provincia di Bolzano (SIAG)'
        : 'Meteotrentino · Provincia di Trento';

  return {
    supported: sensors.length > 0,
    region: 'Trentino-Alto Adige',
    networkName,
    portalUrl: hasBz && !hasTn ? 'https://meteo.provincia.bz.it/' : 'https://www.meteotrentino.it/',
    updatedAt: latestDate || new Date().toISOString(),
    categories,
    sensors,
  };
}

// --- Secondary volunteer fallback: Italia Meteo Network (CC BY 4.0) ---

interface RawImnStation {
  id?: number;
  name?: string;
  region?: string;
  lat?: number;
  lon?: number;
  altitude?: number;
  online?: boolean;
  ts?: number;
  temp?: number | null;
  hum?: number | null;
  press?: number | null;
  wind?: number | null;
  wdir?: number | null;
  rain_day?: number | null;
}

let imnCache: { items: RawImnStation[]; fetchedAt: number } | null = null;
const IMN_TTL_MS = 5 * 60 * 1000;

async function loadItaliaMeteoNetworkFallback(
  region: string,
  lat: number,
  lon: number
): Promise<RegionalSensorsResponse | null> {
  if (!imnCache || Date.now() - imnCache.fetchedAt >= IMN_TTL_MS) {
    try {
      const r = await fetchWithTimeout(
        'https://italiameteonetwork.it/api/v1/stazioni',
        { headers: { 'User-Agent': 'AllertaComune-PWA/1.0' } },
        8000
      );
      if (!r.ok) return null;
      const d = (await r.json()) as { stazioni?: RawImnStation[] };
      const stazioni = Array.isArray(d.stazioni) ? d.stazioni.filter((s) => s.online) : [];
      imnCache = { items: stazioni, fetchedAt: Date.now() };
    } catch {
      return null;
    }
  }

  const MAX_VOLUNTEER_DISTANCE_KM = 50;
  const canonical = canonicalizeRegionName(region);
  const matching = imnCache.items.filter(
    (s) =>
      s.online &&
      typeof s.lat === 'number' &&
      typeof s.lon === 'number' &&
      canonicalizeRegionName(s.region || '') === canonical &&
      haversineKm(lat, lon, s.lat, s.lon) <= MAX_VOLUNTEER_DISTANCE_KM
  );

  if (matching.length === 0) return null;

  const items: Array<Omit<RegionalSensorReading, 'distanceKm'>> = [];
  for (const st of matching) {
    const refDate =
      typeof st.ts === 'number' && st.ts > 0
        ? new Date(st.ts * 1000).toISOString()
        : new Date().toISOString();
    const base = {
      name: String(st.name || 'Stazione meteo').trim(),
      municipality: canonical,
      altitude: typeof st.altitude === 'number' && Number.isFinite(st.altitude) ? Math.round(st.altitude) : undefined,
      lat: st.lat!,
      lon: st.lon!,
      refDate,
    };
    const idPrefix = `imn-${st.id ?? base.name}`;

    if (typeof st.rain_day === 'number' && Number.isFinite(st.rain_day)) {
      items.push({ ...base, id: `${idPrefix}-rain`, category: 'rain', categoryLabel: SENSOR_CATEGORY_LABELS.rain, value: Number(st.rain_day.toFixed(1)), unit: 'mm' });
    }
    if (typeof st.temp === 'number' && Number.isFinite(st.temp)) {
      items.push({ ...base, id: `${idPrefix}-temp`, category: 'temp', categoryLabel: SENSOR_CATEGORY_LABELS.temp, value: Number(st.temp.toFixed(1)), unit: '°C' });
    }
    if (typeof st.wind === 'number' && Number.isFinite(st.wind)) {
      items.push({
        ...base,
        id: `${idPrefix}-wind`,
        category: 'wind',
        categoryLabel: SENSOR_CATEGORY_LABELS.wind,
        value: Number(st.wind.toFixed(1)),
        unit: 'km/h',
        directionDeg: typeof st.wdir === 'number' && Number.isFinite(st.wdir) && st.wdir >= 0 ? Math.round(st.wdir) : undefined,
      });
    }
    if (typeof st.press === 'number' && Number.isFinite(st.press)) {
      items.push({ ...base, id: `${idPrefix}-press`, category: 'pressure', categoryLabel: SENSOR_CATEGORY_LABELS.pressure, value: Number(st.press.toFixed(1)), unit: 'hPa' });
    }
    if (typeof st.hum === 'number' && Number.isFinite(st.hum)) {
      items.push({ ...base, id: `${idPrefix}-hum`, category: 'humidity', categoryLabel: SENSOR_CATEGORY_LABELS.humidity, value: Math.round(st.hum), unit: '%' });
    }
  }

  if (items.length === 0) return null;

  const { sensors, categories } = pickNearestByCategory(
    items,
    lat,
    lon,
    ['rain', 'temp', 'wind', 'pressure', 'humidity'],
    8
  );
  const latestDate = sensors.map((s) => s.refDate).filter(Boolean).sort().pop();

  return {
    supported: true,
    isVolunteer: true,
    region: canonical,
    networkName: 'Italia Meteo Network (rete volontaria)',
    portalUrl: findRegionalPortal(canonical).url,
    updatedAt: latestDate || new Date().toISOString(),
    categories,
    sensors,
    supportedRegions: OFFICIAL_SENSOR_REGIONS,
    note: 'Dati da stazioni volontarie Italia Meteo Network (CC BY 4.0): utili come riferimento locale, possono contenere imprecisioni.',
  };
}

app.get('/api/sensors/region', async (req: Request, res: Response) => {
  const region = canonicalizeRegionName(String(req.query.region || ''));
  const lat = Number(req.query.lat);
  const lon = Number(req.query.lon);

  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    res.status(400).json({ error: 'Coordinate mancanti (lat, lon).' });
    return;
  }

  try {
    let payload: RegionalSensorsResponse;
    if (region === 'Liguria') {
      payload = await loadOmirlLiguria(lat, lon);
    } else if (region === 'Lombardia') {
      payload = await loadArpaLombardia(lat, lon);
    } else if (region === 'Piemonte') {
      payload = await loadArpaPiemonte(lat, lon);
    } else if (region === "Valle d'Aosta") {
      const vdaPayload = await loadMeteo3RRegion(
        'VDA',
        "Valle d'Aosta",
        'Centro Funzionale VdA · Meteo 3R',
        'https://cf.regione.vda.it/',
        lat,
        lon
      );
      if (vdaPayload) {
        payload = vdaPayload;
      } else {
        const portal = findRegionalPortal(region);
        payload = {
          supported: false,
          region,
          networkName: portal.label,
          portalUrl: portal.url,
          updatedAt: new Date().toISOString(),
          categories: [],
          sensors: [],
          supportedRegions: OFFICIAL_SENSOR_REGIONS,
          note: `I sensori ufficiali di ${region} sono consultabili direttamente sul portale regionale qui sotto.`,
        };
      }
    } else if (region === 'Emilia-Romagna') {
      payload = await loadEmiliaRomagnaSensors(lat, lon);
    } else if (region === 'Friuli-Venezia Giulia') {
      payload = await loadFvgSensors(lat, lon);
    } else if (region === 'Trentino-Alto Adige') {
      payload = await loadMeteotrentino(lat, lon);
    } else {
      const volunteerFallback = await loadItaliaMeteoNetworkFallback(region, lat, lon);
      if (volunteerFallback) {
        payload = volunteerFallback;
      } else {
        const portal = findRegionalPortal(region);
        payload = {
          supported: false,
          region,
          networkName: portal.label,
          portalUrl: portal.url,
          updatedAt: new Date().toISOString(),
          categories: [],
          sensors: [],
          supportedRegions: OFFICIAL_SENSOR_REGIONS,
          note: `I sensori ufficiali di ${region} sono consultabili direttamente sul portale regionale qui sotto.`,
        };
      }
    }
    res.setHeader('Cache-Control', 'public, max-age=120, must-revalidate');
    res.json(payload);
  } catch (err) {
    console.warn('Sensori regionali non raggiungibili per', region, (err as Error)?.message || err);
    const portal = findRegionalPortal(region);
    res.setHeader('Cache-Control', 'public, max-age=60, must-revalidate');
    res.json({
      supported: false,
      region,
      networkName: portal.label,
      portalUrl: portal.url,
      updatedAt: new Date().toISOString(),
      categories: [],
      sensors: [],
      supportedRegions: OFFICIAL_SENSOR_REGIONS,
      note: `I sensori di ${region} sono momentaneamente non raggiungibili. Consulta il portale ufficiale regionale qui sotto.`,
    } satisfies RegionalSensorsResponse);
  }
});

// ---------------- MUNICIPAL ORDINANCES (IndicePA + official municipality website scan) ----------------

const INDICEPA_RESOURCE_ID = 'd09adf99-dc10-4349-8c53-27b1e5aa97b6';
const ORDINANCES_TTL_MS = 15 * 60 * 1000;
const ordinancesCache = new Map<string, { data: MunicipalOrdinancesResponse; fetchedAt: number }>();

function isSafePublicHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (!host || !host.includes('.')) return false;
    if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return false;
    // Block raw IPv4 / IPv6 literals to prevent SSRF to internal networks
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':')) return false;
    return true;
  } catch {
    return false;
  }
}

function normalizeInstitutionalUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().replace(/\s+/g, '');
  if (!trimmed) return null;
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return isSafePublicHttpUrl(withProto) ? withProto : null;
}

function getBaseDomain(hostname: string): string {
  const parts = hostname.toLowerCase().split('.').filter(Boolean);
  if (parts.length <= 2) return parts.join('.');
  // Keep 3 parts for institutional Italian domains like comune.genova.it or comune.sestri-levante.ge.it
  if (parts.length >= 4 && parts[parts.length - 1] === 'it' && parts[parts.length - 2].length === 2) {
    return parts.slice(-4).join('.');
  }
  return parts.slice(-3).join('.');
}

function extractHtmlLinks(
  html: string,
  baseUrl: string
): Array<{ text: string; url: string; blob: string }> {
  const results: Array<{ text: string; url: string; blob: string }> = [];
  const regex = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    const rawHref = match[1].trim();
    if (!rawHref || rawHref.startsWith('#') || /^(javascript|mailto|tel|data):/i.test(rawHref)) continue;
    let resolved: string;
    try {
      resolved = new URL(rawHref, baseUrl).toString();
    } catch {
      continue;
    }
    if (!isSafePublicHttpUrl(resolved)) continue;
    const text = decodeHtmlEntities(match[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
    if (text.length < 4 || text.length > 220) continue;
    results.push({
      text,
      url: resolved,
      blob: `${text} ${resolved}`.toLowerCase(),
    });
  }
  return results;
}

interface IndicePaRecord {
  Denominazione_ente?: string;
  Sito_istituzionale?: string;
  Codice_Categoria?: string;
  Tipologia?: string;
  Indirizzo?: string;
}

async function resolveMunicipalityWebsite(
  municipalityName: string
): Promise<{ officialName: string; websiteUrl: string } | null> {
  const cleanName = municipalityName.trim();
  const normTarget = normalizeText(cleanName);
  const queryTerm = normTarget === 'roma' ? 'Roma Capitale' : `Comune di ${cleanName}`;

  const q = new URLSearchParams({
    resource_id: INDICEPA_RESOURCE_ID,
    q: queryTerm,
    limit: '25',
  });
  const res = await fetchWithTimeout(
    `https://indicepa.gov.it/ipa-dati/api/3/action/datastore_search?${q.toString()}`,
    { headers: { 'User-Agent': 'AllertaComune-PWA/1.0' } },
    8000
  );
  if (!res.ok) return null;
  const json = (await res.json()) as { result?: { records?: IndicePaRecord[] } };
  const records = json.result?.records || [];

  const candidates = records.filter((r) => {
    const denom = normalizeText(r.Denominazione_ente || '');
    const exactMatch =
      normTarget === 'roma'
        ? denom === 'roma capitale'
        : denom === `comune di ${normTarget}`;
    return exactMatch && Boolean(normalizeInstitutionalUrl(r.Sito_istituzionale));
  });

  if (candidates.length === 0) return null;
  // Prefer official municipality category L6 when present
  const best = candidates.find((c) => c.Codice_Categoria === 'L6') || candidates[0];
  const websiteUrl = normalizeInstitutionalUrl(best.Sito_istituzionale);
  if (!websiteUrl) return null;
  return {
    officialName: (best.Denominazione_ente || `Comune di ${cleanName}`).trim(),
    websiteUrl,
  };
}

async function fetchMunicipalHtml(url: string, timeoutMs = 7000): Promise<string | null> {
  if (!isSafePublicHttpUrl(url)) return null;
  try {
    const r = await fetchWithTimeout(
      url,
      {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; AllertaComune-PWA/1.0)',
          Accept: 'text/html,application/xhtml+xml',
        },
      },
      timeoutMs
    );
    if (!r.ok) return null;
    const ct = (r.headers.get('content-type') || '').toLowerCase();
    if (ct && !ct.includes('html') && !ct.includes('xml')) return null;
    const text = await r.text();
    return text.slice(0, 350000);
  } catch {
    return null;
  }
}

app.get('/api/municipalities/ordinances', async (req: Request, res: Response) => {
  const name = String(req.query.name || '').trim();
  const region = canonicalizeRegionName(String(req.query.region || ''));
  if (!name || name.length > 100) {
    res.status(400).json({ error: 'Nome comune non valido.' });
    return;
  }

  const cacheKey = `${normalizeText(name)}|${region}`;
  const cached = ordinancesCache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < ORDINANCES_TTL_MS) {
    res.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
    res.json(cached.data);
    return;
  }

  try {
    const resolved = await resolveMunicipalityWebsite(name);
    if (!resolved) {
      const fallback: MunicipalOrdinancesResponse = {
        municipality: name,
        region,
        officialName: null,
        websiteUrl: null,
        alboUrl: null,
        protezioneCivileUrl: null,
        ordinances: [],
        fetchedAt: new Date().toISOString(),
        note: `Sito istituzionale ufficiale non trovato automaticamente nell'indice PA per ${name}.`,
      };
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.json(fallback);
      return;
    }

    const { officialName, websiteUrl } = resolved;
    let html = await fetchMunicipalHtml(websiteUrl);
    if (!html && websiteUrl.startsWith('https://')) {
      html = await fetchMunicipalHtml(websiteUrl.replace(/^https:\/\//i, 'http://'));
    }

    let alboUrl: string | null = null;
    let protezioneCivileUrl: string | null = null;
    const ordinances: OrdinanceLinkItem[] = [];
    const seenUrls = new Set<string>();

    const addOrdinance = (title: string, url: string, source: OrdinanceLinkItem['source']) => {
      if (ordinances.length >= 8 || seenUrls.has(url)) return;
      seenUrls.add(url);
      ordinances.push({ title, url, source });
    };

    if (html) {
      const links = extractHtmlLinks(html, websiteUrl);
      for (const l of links) {
        if (
          !alboUrl &&
          (l.blob.includes('albo pretorio') ||
            l.blob.includes('albo online') ||
            l.blob.includes('albopretorio') ||
            l.blob.includes('albo-pretorio') ||
            l.blob.includes('alboon'))
        ) {
          alboUrl = l.url;
        }
        if (
          !protezioneCivileUrl &&
          (l.blob.includes('protezione civile') ||
            l.blob.includes('protezione-civile') ||
            l.blob.includes('protezionecivile'))
        ) {
          protezioneCivileUrl = l.url;
        }
      }

      const strongKeywords = [
        'ordinanza',
        'chiusura scuole',
        'scuole chiuse',
        'allerta meteo',
        'allerta rossa',
        'allerta arancione',
        'allerta gialla',
        'chiusura parchi',
        'chiusura cimiter',
        'sospensione attivit',
        'sottopass',
        'centro operativo comunale',
        'evacuazion',
        'esondazion',
      ];
      for (const l of links) {
        if (l.url === alboUrl || l.url === protezioneCivileUrl) continue;
        const lowerText = l.text.toLowerCase();
        // Skip generic 1-word menu items like "Ordinanze" when scanning homepage news
        const isMatched = strongKeywords.some((k) => lowerText.includes(k));
        if (isMatched && l.text.length >= 12) {
          addOrdinance(l.text, l.url, 'home');
        }
      }

      // Optional lightweight scan of the municipality's Albo Pretorio page (same institutional domain)
      if (alboUrl && ordinances.length < 6) {
        try {
          const siteBase = getBaseDomain(new URL(websiteUrl).hostname);
          const alboBase = getBaseDomain(new URL(alboUrl).hostname);
          if (siteBase === alboBase) {
            const alboHtml = await fetchMunicipalHtml(alboUrl, 5000);
            if (alboHtml) {
              const alboLinks = extractHtmlLinks(alboHtml, alboUrl);
              const alboKeywords = ['ordinanza', 'allerta', 'chiusura', 'scuol', 'meteo', 'protezione civile', 'sospensione'];
              for (const l of alboLinks) {
                if (alboKeywords.some((k) => l.text.toLowerCase().includes(k)) && l.text.length >= 14) {
                  addOrdinance(l.text, l.url, 'albo');
                }
              }
            }
          }
        } catch {
          // Ignore secondary Albo scan failures
        }
      }
    }

    const payload: MunicipalOrdinancesResponse = {
      municipality: name,
      region,
      officialName,
      websiteUrl,
      alboUrl,
      protezioneCivileUrl,
      ordinances,
      fetchedAt: new Date().toISOString(),
      note:
        ordinances.length === 0
          ? alboUrl
            ? 'Nessuna ordinanza di allerta individuata automaticamente in home page: consulta l’Albo Pretorio ufficiale per eventuali atti pubblicati.'
            : 'Nessun link diretto ad ordinanze rilevato in home page: verifica sul sito istituzionale del Comune.'
          : undefined,
    };

    ordinancesCache.set(cacheKey, { data: payload, fetchedAt: Date.now() });
    res.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
    res.json(payload);
  } catch (err) {
    console.error('Errore /api/municipalities/ordinances:', err);
    res.status(502).json({ error: 'Impossibile verificare le ordinanze comunali al momento.' });
  }
});

// ---------------- INGV REAL-TIME EARTHQUAKES (FDSNWS Event API) ----------------

interface IngvFeature {
  properties?: {
    eventId?: number;
    time?: string;
    mag?: number;
    magType?: string;
    place?: string;
  };
  geometry?: {
    coordinates?: [number, number, number];
  };
}

const earthquakesCache = new Map<string, { items: Omit<EarthquakeEvent, 'distanceKm'>[]; fetchedAt: number }>();
const INGV_TTL_MS = 3 * 60 * 1000;

app.get('/api/earthquakes', async (req: Request, res: Response) => {
  const rawDays = Number(req.query.days || 7);
  const days = rawDays === 1 ? 1 : rawDays === 30 ? 30 : 7;
  const rawMinMag = Number(req.query.minMag || 0);
  const minMag = Number.isFinite(rawMinMag) ? Math.max(0, Math.min(6, rawMinMag)) : 0;
  const userLat = req.query.lat !== undefined ? Number(req.query.lat) : NaN;
  const userLon = req.query.lon !== undefined ? Number(req.query.lon) : NaN;
  const userName = String(req.query.name || '').trim();
  const force = req.query.refresh === '1';

  const cacheKey = `${days}|${minMag}`;

  try {
    let cached = earthquakesCache.get(cacheKey);
    if (force || !cached || Date.now() - cached.fetchedAt >= INGV_TTL_MS) {
      const startTime = new Date(Date.now() - days * 86400 * 1000).toISOString().slice(0, 19);
      const params = new URLSearchParams({
        format: 'geojson',
        limit: '60',
        orderby: 'time',
        minlat: '35.0',
        maxlat: '47.6',
        minlon: '6.2',
        maxlon: '19.0',
        starttime: startTime,
      });
      if (minMag > 0) params.set('minmag', String(minMag));

      const r = await fetchWithTimeout(
        `https://webservices.ingv.it/fdsnws/event/1/query?${params.toString()}`,
        { headers: { 'User-Agent': 'AllertaComune-PWA/1.0' } },
        10000
      );
      if (!r.ok) {
        if (r.status === 204) {
          cached = { items: [], fetchedAt: Date.now() };
          earthquakesCache.set(cacheKey, cached);
        } else {
          throw new Error(`INGV HTTP ${r.status}`);
        }
      } else {
        const geo = (await r.json()) as { features?: IngvFeature[] };
        const items: Omit<EarthquakeEvent, 'distanceKm'>[] = [];
        for (const f of geo.features || []) {
          const p = f.properties;
          const coords = f.geometry?.coordinates;
          if (!p?.eventId || !p.time || typeof p.mag !== 'number' || !coords) continue;
          const [lon, lat, depth] = coords;
          const [x, y] = projectLonLat(lon, lat);
          // Append Z if INGV timestamp lacks timezone (INGV returns UTC ISO without trailing Z)
          const isoTime = p.time.endsWith('Z') ? p.time : `${p.time}Z`;
          items.push({
            id: String(p.eventId),
            time: isoTime,
            mag: Number(p.mag.toFixed(1)),
            magType: p.magType || 'ML',
            place: p.place || 'Italia',
            depthKm: Number(Math.max(0, depth || 0).toFixed(1)),
            lat,
            lon,
            x: Number(x.toFixed(1)),
            y: Number(y.toFixed(1)),
            detailUrl: `https://terremoti.ingv.it/event/${p.eventId}`,
          });
        }
        cached = { items, fetchedAt: Date.now() };
        earthquakesCache.set(cacheKey, cached);
      }
    }

    const hasUserCoords = Number.isFinite(userLat) && Number.isFinite(userLon);
    const events: EarthquakeEvent[] = cached.items.map((ev) => ({
      ...ev,
      distanceKm: hasUserCoords ? Math.round(haversineKm(userLat, userLon, ev.lat, ev.lon)) : undefined,
    }));

    const maxMag = events.length > 0 ? Math.max(...events.map((e) => e.mag)) : null;
    const pinCoords = hasUserCoords ? projectLonLat(userLon, userLat) : null;

    const payload: EarthquakesResponse = {
      source: 'INGV · Rete Sismica Nazionale',
      sourceUrl: 'https://terremoti.ingv.it/',
      days,
      minMag,
      viewBox: `0 0 ${MAP_W} ${MAP_H}`,
      events,
      maxMag,
      municipalityPin:
        pinCoords && userName
          ? { name: userName, x: Number(pinCoords[0].toFixed(1)), y: Number(pinCoords[1].toFixed(1)) }
          : null,
      fetchedAt: new Date(cached.fetchedAt).toISOString(),
    };

    res.setHeader('Cache-Control', 'public, max-age=120, must-revalidate');
    res.json(payload);
  } catch (err) {
    console.error('Errore /api/earthquakes:', err);
    res.status(502).json({ error: 'Impossibile recuperare i dati sismici da INGV.' });
  }
});

app.get('/healthz', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ ok: true, service: 'italia-meteo-allerta-live' });
});

// ---------- Web Push (VAPID) background notifications ----------
const PUSH_DATA_DIR = process.env.PUSH_DATA_DIR
  ? path.resolve(process.env.PUSH_DATA_DIR)
  : path.resolve(__dirname, '.data');
const VAPID_KEYS_PATH = path.join(PUSH_DATA_DIR, 'vapid-keys.json');
const PUSH_SUBS_PATH = path.join(PUSH_DATA_DIR, 'push-subscriptions.json');
const PUSH_CHECK_INTERVAL_MS = 15 * 60 * 1000;
const MAX_PUSH_SUBSCRIPTIONS = 5000;
const MAX_SUB_MUNICIPALITIES = 10;

interface PushMunicipality {
  name: string;
  region: string;
  lat: number;
  lon: number;
}

interface StoredPushSubscription {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  municipalities: PushMunicipality[];
  minLevel: AlertLevel;
  notifyMeteoAlarm: boolean;
  soundEnabled: boolean;
  sentKeys: string[];
  updatedAt: string;
}

function ensurePushDataDir(): void {
  try {
    fs.mkdirSync(PUSH_DATA_DIR, { recursive: true });
  } catch {
    // Ignore
  }
}

function writeJsonAtomic(filePath: string, data: unknown): void {
  ensurePushDataDir();
  const tmp = `${filePath}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data), 'utf8');
  fs.renameSync(tmp, filePath);
}

function initVapid(): { publicKey: string; privateKey: string; subject: string } {
  const envPub = process.env.VAPID_PUBLIC_KEY?.trim();
  const envPriv = process.env.VAPID_PRIVATE_KEY?.trim();
  const envSubj = process.env.VAPID_SUBJECT?.trim() || 'mailto:noreply@italiameteoallertalive.invalid';

  if (envPub && envPriv) {
    webpush.setVapidDetails(envSubj, envPub, envPriv);
    return { publicKey: envPub, privateKey: envPriv, subject: envSubj };
  }

  try {
    if (fs.existsSync(VAPID_KEYS_PATH)) {
      const saved = JSON.parse(fs.readFileSync(VAPID_KEYS_PATH, 'utf8')) as {
        publicKey?: string;
        privateKey?: string;
        subject?: string;
      };
      if (saved.publicKey && saved.privateKey) {
        const subj = saved.subject || envSubj;
        webpush.setVapidDetails(subj, saved.publicKey, saved.privateKey);
        return { publicKey: saved.publicKey, privateKey: saved.privateKey, subject: subj };
      }
    }
  } catch {
    // Regenerate below
  }

  const generated = webpush.generateVAPIDKeys();
  const payload = {
    publicKey: generated.publicKey,
    privateKey: generated.privateKey,
    subject: envSubj,
  };
  try {
    writeJsonAtomic(VAPID_KEYS_PATH, payload);
  } catch {
    // Ephemeral fallback in memory
  }
  webpush.setVapidDetails(payload.subject, payload.publicKey, payload.privateKey);
  console.warn(
    '[push] Chiavi VAPID generate localmente. Imposta VAPID_PUBLIC_KEY e VAPID_PRIVATE_KEY nelle variabili ambiente per mantenere le iscrizioni push tra i redeploy.'
  );
  return payload;
}

const vapidConfig = initVapid();

function loadPushSubscriptions(): StoredPushSubscription[] {
  try {
    if (!fs.existsSync(PUSH_SUBS_PATH)) return [];
    const parsed = JSON.parse(fs.readFileSync(PUSH_SUBS_PATH, 'utf8'));
    return Array.isArray(parsed) ? (parsed as StoredPushSubscription[]) : [];
  } catch {
    return [];
  }
}

let pushSubscriptions: StoredPushSubscription[] = loadPushSubscriptions();

function savePushSubscriptions(): void {
  try {
    writeJsonAtomic(PUSH_SUBS_PATH, pushSubscriptions);
  } catch (err) {
    console.warn('[push] salvataggio iscrizioni fallito:', (err as Error).message);
  }
}

function isValidPushEndpoint(raw: unknown): raw is string {
  if (typeof raw !== 'string' || raw.length > 2048) return false;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:') return true;
    return (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    );
  } catch {
    return false;
  }
}

function normalizeMinLevel(raw: unknown): AlertLevel {
  return raw === 'orange' || raw === 'red' ? raw : 'yellow';
}

app.get('/api/push/public-key', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({ publicKey: vapidConfig.publicKey, enabled: true });
});

app.post('/api/push/subscribe', (req: Request, res: Response) => {
  const body = req.body as {
    subscription?: { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
    municipalities?: unknown;
    minLevel?: unknown;
    notifyMeteoAlarm?: unknown;
    soundEnabled?: unknown;
  };

  const sub = body?.subscription;
  if (
    !sub ||
    !isValidPushEndpoint(sub.endpoint) ||
    typeof sub.keys?.p256dh !== 'string' ||
    !sub.keys.p256dh ||
    typeof sub.keys?.auth !== 'string' ||
    !sub.keys.auth
  ) {
    res.status(400).json({ error: 'Iscrizione push non valida.' });
    return;
  }

  const rawCities = Array.isArray(body.municipalities) ? body.municipalities : [];
  const municipalities: PushMunicipality[] = rawCities
    .slice(0, MAX_SUB_MUNICIPALITIES)
    .map((c) => {
      const obj = c as { name?: unknown; region?: unknown; lat?: unknown; lon?: unknown };
      return {
        name: typeof obj?.name === 'string' ? obj.name.trim().slice(0, 120) : '',
        region: typeof obj?.region === 'string' ? obj.region.trim().slice(0, 80) : 'Italia',
        lat: Number(obj?.lat),
        lon: Number(obj?.lon),
      };
    })
    .filter((c) => c.name.length > 0 && Number.isFinite(c.lat) && Number.isFinite(c.lon));

  const existingIdx = pushSubscriptions.findIndex((s) => s.endpoint === sub.endpoint);
  const existingSent = existingIdx >= 0 ? pushSubscriptions[existingIdx].sentKeys : [];

  const entry: StoredPushSubscription = {
    endpoint: sub.endpoint,
    keys: {
      p256dh: sub.keys.p256dh,
      auth: sub.keys.auth,
    },
    municipalities,
    minLevel: normalizeMinLevel(body.minLevel),
    notifyMeteoAlarm: body.notifyMeteoAlarm !== false,
    soundEnabled: body.soundEnabled !== false,
    sentKeys: existingSent,
    updatedAt: new Date().toISOString(),
  };

  if (existingIdx >= 0) {
    pushSubscriptions[existingIdx] = entry;
  } else {
    if (pushSubscriptions.length >= MAX_PUSH_SUBSCRIPTIONS) {
      pushSubscriptions.shift();
    }
    pushSubscriptions.push(entry);
  }
  savePushSubscriptions();
  res.json({ ok: true });
});

app.post('/api/push/unsubscribe', (req: Request, res: Response) => {
  const endpoint = (req.body as { endpoint?: unknown })?.endpoint;
  if (typeof endpoint === 'string' && endpoint) {
    pushSubscriptions = pushSubscriptions.filter((s) => s.endpoint !== endpoint);
    savePushSubscriptions();
  }
  res.json({ ok: true });
});

app.post('/api/push/test', async (req: Request, res: Response) => {
  const body = req.body as { endpoint?: unknown; municipalityName?: unknown };
  const endpoint = typeof body?.endpoint === 'string' ? body.endpoint : '';
  const target =
    typeof body?.municipalityName === 'string' && body.municipalityName.trim()
      ? body.municipalityName.trim().slice(0, 80)
      : 'il tuo comune';

  const sub = pushSubscriptions.find((s) => s.endpoint === endpoint);
  if (!sub) {
    res.status(404).json({ error: 'Iscrizione push non trovata.' });
    return;
  }

  const payload = JSON.stringify({
    title: 'Italia Meteo Allerta Live · Test push',
    body: `Notifiche push in background attive per ${target}.`,
    tag: `test-${Date.now()}`,
    silent: !sub.soundEnabled,
    url: '/?tab=panoramica',
  });

  try {
    await webpush.sendNotification({ endpoint: sub.endpoint, keys: sub.keys }, payload, {
      TTL: 3600,
    });
    res.json({ ok: true });
  } catch (err) {
    const statusCode = (err as { statusCode?: number }).statusCode;
    if (statusCode === 404 || statusCode === 410) {
      pushSubscriptions = pushSubscriptions.filter((s) => s.endpoint !== sub.endpoint);
      savePushSubscriptions();
    }
    res.status(502).json({ error: 'Invio push non riuscito.' });
  }
});

let pushCheckRunning = false;

async function runBackgroundPushCheck(): Promise<void> {
  if (pushCheckRunning || pushSubscriptions.length === 0) return;
  pushCheckRunning = true;
  try {
    const [bulletin, meteoAlarmAll, regSummaries] = await Promise.all([
      loadDpcBulletin(),
      loadMeteoAlarmWarnings(),
      loadAllRegionalZoneSummaries(),
    ]);
    const eff = resolveEffectiveBulletin(bulletin);
    const todayIso = eff.effectiveDate;
    const tomorrowIso = addDaysIso(eff.effectiveDate, 1);

    let erData: EmiliaRomagnaAlert | null = null;
    const hasErSub = pushSubscriptions.some((s) =>
      s.municipalities.some((m) => normalizeText(m.region).includes('emilia'))
    );
    if (hasErSub) {
      erData = await loadEmiliaRomagnaAlert().catch(() => null);
    }

    const deadEndpoints = new Set<string>();
    let changed = false;

    for (const sub of pushSubscriptions) {
      if (!sub.municipalities.length) continue;
      const sentSet = new Set(sub.sentKeys);

      for (const m of sub.municipalities) {
        const todayZone = eff.todayPending
          ? undefined
          : findZoneForMunicipality(
              m.name,
              eff.comuneToTodayZone,
              eff.todayZones,
              m.region,
              { lat: m.lat, lon: m.lon },
              eff.todayFeatures
            );
        const tomorrowZone = eff.tomorrowPending
          ? undefined
          : findZoneForMunicipality(
              m.name,
              eff.comuneToTomorrowZone,
              eff.tomorrowZones,
              m.region,
              { lat: m.lat, lon: m.lon },
              eff.tomorrowFeatures
            );

        const activeZoneName = todayZone?.zoneName || tomorrowZone?.zoneName;
        const regToday = getRegionalZoneMaxLevel(activeZoneName, todayIso, regSummaries) || 'green';
        const regTom = getRegionalZoneMaxLevel(activeZoneName, tomorrowIso, regSummaries) || 'green';

        const isEr = normalizeText(m.region).includes('emilia');
        const erToday = isEr && erData ? maxLevel(...Object.values(erData.todayLevels)) : 'green';
        const erTom = isEr && erData ? maxLevel(...Object.values(erData.tomorrowLevels)) : 'green';

        const lvToday = maxLevel(todayZone?.overallLevel || 'green', regToday, erToday);
        const lvTom = maxLevel(tomorrowZone?.overallLevel || 'green', regTom, erTom);

        const normReg = normalizeText(canonicalizeRegionName(m.region)).replace(/\s+/g, '');
        const regionWarnings = sub.notifyMeteoAlarm
          ? meteoAlarmAll.filter((w) => {
              const wr = normalizeText(w.region).replace(/\s+/g, '');
              return wr === normReg || wr.includes(normReg) || normReg.includes(wr);
            })
          : [];

        const checks: Array<{ day: 'oggi' | 'domani'; level: AlertLevel; zone?: string }> = [
          { day: 'oggi', level: lvToday, zone: todayZone?.zoneName },
          { day: 'domani', level: lvTom, zone: tomorrowZone?.zoneName },
        ];

        for (const item of checks) {
          if (item.level === 'green') continue;
          if (LEVEL_ORDER[item.level] < LEVEL_ORDER[sub.minLevel]) continue;

          const dedupeKey = `${eff.meta.timestamp}|${eff.effectiveDate}|${m.name}|${item.day}|${item.level}`;
          if (sentSet.has(dedupeKey)) continue;

          const levelLabel =
            item.level === 'red'
              ? 'Allerta rossa'
              : item.level === 'orange'
                ? 'Allerta arancione'
                : 'Allerta gialla';
          const parts = [
            item.level === 'red'
              ? 'Elevata criticità'
              : item.level === 'orange'
                ? 'Moderata criticità'
                : 'Ordinaria criticità',
          ];
          if (item.zone) parts.push(`Zona: ${item.zone}`);
          if (regionWarnings.length > 0) {
            parts.push(regionWarnings.map((w) => w.eventIt).slice(0, 2).join(', '));
          }

          const payload = JSON.stringify({
            title: `${levelLabel} (${item.day}) · ${m.name}`,
            body: parts.join(' · '),
            tag: dedupeKey,
            silent: !sub.soundEnabled,
            url: '/?tab=panoramica',
          });

          try {
            await webpush.sendNotification({ endpoint: sub.endpoint, keys: sub.keys }, payload, {
              TTL: 6 * 3600,
              urgency: item.level === 'red' ? 'high' : 'normal',
            });
            sentSet.add(dedupeKey);
            changed = true;
          } catch (err) {
            const statusCode = (err as { statusCode?: number }).statusCode;
            if (statusCode === 404 || statusCode === 410) {
              deadEndpoints.add(sub.endpoint);
              break;
            }
          }
        }
        if (deadEndpoints.has(sub.endpoint)) break;
      }

      if (sentSet.size > sub.sentKeys.length) {
        sub.sentKeys = Array.from(sentSet).slice(-150);
      }
    }

    if (deadEndpoints.size > 0) {
      pushSubscriptions = pushSubscriptions.filter((s) => !deadEndpoints.has(s.endpoint));
      changed = true;
    }
    if (changed) savePushSubscriptions();
  } catch (err) {
    console.warn('[push] controllo periodico fallito:', (err as Error).message);
  } finally {
    pushCheckRunning = false;
  }
}

async function warmServerCaches(): Promise<void> {
  try {
    await Promise.allSettled([
      loadDpcBulletin(),
      loadMeteoAlarmWarnings(),
      loadAllRegionalZoneSummaries(),
    ]);
  } catch {
    // Ignore warm errors
  }
}

app.get('/download/play-store-grafiche.zip', (_req: Request, res: Response) => {
  const zipPath = path.resolve(__dirname, 'store', 'play-store-grafiche.zip');
  if (!fs.existsSync(zipPath)) {
    res.status(404).json({ error: 'Pacchetto grafiche non disponibile.' });
    return;
  }
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', 'attachment; filename="italia-meteo-play-store-grafiche.zip"');
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(zipPath);
});

async function startServer() {
  if (!isProduction) {
    process.env.DISABLE_HMR = 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });

    // When HMR is disabled behind a reverse proxy, Vite 8's /@vite/client still
    // attempts a WebSocket connection to port 24678 and throws an uncaught error.
    // Keep all client exports intact (updateStyle, createHotContext, etc.) while
    // neutralizing the unused WebSocket transport.
    app.get('/@vite/client', async (_req: Request, res: Response, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) {
          next();
          return;
        }
        const noopDef =
          'const __viteNoopWs = () => ({ close() {}, send() {}, addEventListener() {}, removeEventListener() {}, readyState: 3 });\n';
        const patched =
          noopDef +
          result.code
            .replaceAll('wsTransport.connect(handlers)', 'Promise.resolve()')
            .replaceAll('wsTransport.send(data)', 'void 0')
            .replaceAll('ws.send(', 'ws?.send(')
            .replaceAll('new WebSocket(', '__viteNoopWs(');
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(patched);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(
        express.static(distPath, {
          dotfiles: 'allow',
          maxAge: '1h',
          setHeaders(res, filePath) {
            const baseName = path.basename(filePath);
            if (filePath.endsWith('assetlinks.json')) {
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.setHeader('Cache-Control', 'public, max-age=300');
            } else if (filePath.endsWith('privacy-policy.html') || filePath.endsWith('terms.html')) {
              res.setHeader('Cache-Control', 'public, max-age=300');
            } else if (
              baseName === 'index.html' ||
              baseName === 'sw.js' ||
              baseName === 'push-sw.js' ||
              baseName === 'registerSW.js' ||
              baseName === 'manifest.webmanifest'
            ) {
              res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
              res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
            }
          },
        })
      );
      app.get('*', (req, res) => {
        if (req.path.startsWith('/api/') || req.path.startsWith('/.well-known/')) {
          res.status(404).json({ error: 'Risorsa non trovata.' });
          return;
        }
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Italia Meteo Allerta Live server attivo su http://0.0.0.0:${PORT}`);
    // Pre-warm official alert caches immediately so the very first user request is instant
    void warmServerCaches().then(() => runBackgroundPushCheck());
    setInterval(() => {
      void warmServerCaches().then(() => runBackgroundPushCheck());
    }, PUSH_CHECK_INTERVAL_MS);
  });
}

startServer().catch((err) => {
  console.error('Avvio server fallito:', err);
  process.exit(1);
});
