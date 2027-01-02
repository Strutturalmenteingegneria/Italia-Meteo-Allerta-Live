export type AlertLevel = 'green' | 'yellow' | 'orange' | 'red';

export interface SavedMunicipality {
  id: string;
  name: string;
  province?: string;
  region: string;
  lat: number;
  lon: number;
  elevation?: number;
  dpcZone?: string;
  addedAt: string;
}

export interface ItalyComuneItem {
  name: string;
  region: string;
  dpcZone: string;
}

export interface SearchMunicipalityResult {
  name: string;
  province: string;
  region: string;
  lat: number;
  lon: number;
  elevation?: number;
  population?: number;
  dpcZone?: string;
}

export interface DpcZoneRisks {
  zoneName: string;
  overallLevel: AlertLevel;
  overallLabel: string;
  idraulico: { level: AlertLevel; label: string };
  temporali: { level: AlertLevel; label: string };
  idrogeologico: { level: AlertLevel; label: string };
  comuniCount: number;
  regionGuess?: string;
}

export interface MeteoAlarmWarning {
  id: string;
  region: string;
  emmaId: string;
  event: string;
  eventIt: string;
  level: AlertLevel;
  severity: string;
  onset: string;
  expires: string;
  description: string;
  link: string;
}

export interface RegionalPortal {
  region: string;
  label: string;
  url: string;
  feedType?: string;
}

export interface EmiliaRomagnaAlert {
  issuedAt: string;
  title: string;
  pdfUrl: string | null;
  todayLevels: Record<string, AlertLevel>;
  tomorrowLevels: Record<string, AlertLevel>;
  portalUrl: string;
}

export interface CurrentWeather {
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  windSpeed: number;
  windGusts: number;
  windDirection: number;
  precipitation: number;
  weatherCode: number;
  conditionLabel: string;
  isDay: boolean;
  pressure: number;
  cloudCover: number;
  time: string;
}

export interface HourlyForecastItem {
  time: string;
  hourLabel: string;
  temperature: number;
  precipitationProbability: number;
  precipitation: number;
  weatherCode: number;
  conditionLabel: string;
  windSpeed: number;
  isDay: boolean;
}

export interface DailyForecastItem {
  date: string;
  dayLabel: string;
  weatherCode: number;
  conditionLabel: string;
  tempMax: number;
  tempMin: number;
  precipitationSum: number;
  precipitationProbabilityMax: number;
  windSpeedMax: number;
  uvIndexMax: number;
  sunrise: string;
  sunset: string;
}

export interface WeatherPayload {
  current: CurrentWeather;
  hourly: HourlyForecastItem[];
  daily: DailyForecastItem[];
  fetchedAt: string;
}

export interface BulletinMeta {
  timestamp: string;
  name: string;
  publishedAt: string;
  todaySummary: string[];
  tomorrowSummary: string[];
  attachments: {
    todayPdf?: string;
    tomorrowPdf?: string;
    nationalMapUrl: string;
  };
  mapTodayUrl: string;
  mapTomorrowUrl: string;
  sourceUrl: string;
  effectiveDate?: string;
  rolledOverFromYesterday?: boolean;
  tomorrowPending?: boolean;
}

export interface RegionalAlertOverlay {
  sourceLabel: string;
  zoneCode: string;
  portalUrl: string;
  todayLevels: Record<string, AlertLevel>;
  tomorrowLevels: Record<string, AlertLevel>;
  zoneWide?: boolean;
  note?: string;
  issuedAt?: string;
}

export interface MunicipalityStatusResponse {
  municipality: {
    name: string;
    region: string;
    lat: number;
    lon: number;
  };
  bulletin: BulletinMeta;
  dpcToday: DpcZoneRisks | null;
  dpcTomorrow: DpcZoneRisks | null;
  meteoAlarmWarnings: MeteoAlarmWarning[];
  regionalPortal: RegionalPortal;
  emiliaRomagna: EmiliaRomagnaAlert | null;
  regionalAlert?: RegionalAlertOverlay | null;
  weather: WeatherPayload | null;
  highestLevelToday: AlertLevel;
  highestLevelTomorrow: AlertLevel;
  fetchedAt: string;
}

export interface NationalZoneAlert {
  zoneName: string;
  region: string;
  overallLevel: AlertLevel;
  overallLabel: string;
  idraulico: AlertLevel;
  temporali: AlertLevel;
  idrogeologico: AlertLevel;
  comuniSample: string[];
  comuniCount: number;
}

export interface NationalAlertsResponse {
  bulletin: BulletinMeta;
  todayAlerts: NationalZoneAlert[];
  tomorrowAlerts: NationalZoneAlert[];
  meteoAlarmWarnings: MeteoAlarmWarning[];
  stats: {
    todayCounts: Record<AlertLevel, number>;
    tomorrowCounts: Record<AlertLevel, number>;
    totalZones: number;
  };
  regionalPortals: RegionalPortal[];
  fetchedAt: string;
}

export interface MapZonePath {
  zoneName: string;
  region: string;
  overallLevel: AlertLevel;
  idraulico: AlertLevel;
  temporali: AlertLevel;
  idrogeologico: AlertLevel;
  comuniCount: number;
  d: string;
}

export interface NationalMapResponse {
  timestamp: string;
  name: string;
  day: 'today' | 'tomorrow';
  viewBox: string;
  zones: MapZonePath[];
  pending?: boolean;
  message?: string;
}

export interface NotificationSettings {
  enabled: boolean;
  minLevel: AlertLevel;
  checkIntervalMinutes: number;
  notifyMeteoAlarm: boolean;
  soundEnabled: boolean;
}

export interface NotificationLogEntry {
  id: string;
  municipalityName: string;
  title: string;
  body: string;
  level: AlertLevel;
  day: 'oggi' | 'domani' | 'test';
  createdAt: string;
  source: string;
}

export type SensorCategory =
  | 'rain'
  | 'river'
  | 'temp'
  | 'wind'
  | 'pressure'
  | 'snow'
  | 'humidity';

export type ThresholdStatus = 'normal' | 'near' | 's1' | 's2' | 's3';

export interface SensorThresholds {
  s1: number;
  s2?: number;
  s3?: number;
}

export interface RegionalSensorReading {
  id: string;
  name: string;
  municipality: string;
  category: SensorCategory;
  categoryLabel: string;
  value: number;
  unit: string;
  directionDeg?: number;
  altitude?: number;
  lat: number;
  lon: number;
  distanceKm: number;
  refDate: string;
  thresholds?: SensorThresholds;
  thresholdStatus?: ThresholdStatus;
  thresholdPctOfS1?: number;
  thresholdBarPct?: number;
}

export interface RegionalSensorsResponse {
  supported: boolean;
  region: string;
  networkName: string;
  portalUrl: string;
  updatedAt: string;
  categories: Array<{ id: SensorCategory; label: string; count: number }>;
  sensors: RegionalSensorReading[];
  isVolunteer?: boolean;
  supportedRegions?: string[];
  note?: string;
}

export interface OrdinanceLinkItem {
  title: string;
  url: string;
  source: 'home' | 'albo' | 'pc';
}

export interface MunicipalOrdinancesResponse {
  municipality: string;
  region: string;
  officialName: string | null;
  websiteUrl: string | null;
  alboUrl: string | null;
  protezioneCivileUrl: string | null;
  ordinances: OrdinanceLinkItem[];
  fetchedAt: string;
  note?: string;
}

export interface EarthquakeEvent {
  id: string;
  time: string;
  mag: number;
  magType: string;
  place: string;
  depthKm: number;
  lat: number;
  lon: number;
  x: number;
  y: number;
  distanceKm?: number;
  detailUrl: string;
}

export interface EarthquakesResponse {
  source: string;
  sourceUrl: string;
  days: number;
  minMag: number;
  viewBox: string;
  events: EarthquakeEvent[];
  maxMag: number | null;
  municipalityPin?: { name: string; x: number; y: number } | null;
  fetchedAt: string;
}

