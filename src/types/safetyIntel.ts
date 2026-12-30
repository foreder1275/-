export type SafetyAlertSeverity = 'normal' | 'caution' | 'warning' | 'danger';

export interface FieldSafetyAlert {
  id: string;
  category: 'heat' | 'cold' | 'wind' | 'rain' | 'air' | 'special';
  severity: SafetyAlertSeverity;
  title: string;
  actionGuide: string;
  metricLabel: string;
}

export interface YeosuWeatherSnapshot {
  locationName: string;
  observedAt: string;
  source: 'kma_airkorea' | 'open_meteo_live';
  sourceLabel: string;
  officialKeyConfigured: boolean;
  temperatureC: number | null;
  apparentTemperatureC: number | null;
  humidityPct: number | null;
  windSpeedMs: number | null;
  windGustMs: number | null;
  precipitationMm: number | null;
  uvIndex: number | null;
  weatherLabel: string;
  pm10: number | null;
  pm25: number | null;
  airStationName: string;
  airGradeLabel: string;
  kmaWarnings: string[];
  alerts: FieldSafetyAlert[];
  overallSeverity: SafetyAlertSeverity;
}

export interface KoshaAccidentCase {
  id: string;
  title: string;
  industry: string;
  publishedDate: string;
  summary: string;
  cause: string;
  prevention: string;
  detailUrl: string | null;
}

export interface KoshaAccidentsResponse {
  configured: boolean;
  requiredEnvVar: 'DATA_GO_KR_API_KEY';
  sourceName: string;
  portalUrl: string;
  keyword: string;
  business: string;
  pageNo: number;
  numOfRows: number;
  totalCount: number;
  items: KoshaAccidentCase[];
  notice?: string;
}

export interface KosisAccidentStatRow {
  period: string;
  category: string;
  itemName: string;
  value: number;
  unit: string;
}

export interface KosisStatsResponse {
  configured: boolean;
  requiredEnvVar: 'KOSIS_API_KEY';
  sourceName: string;
  portalUrl: string;
  orgId: string;
  tblId: string;
  startYear: string;
  endYear: string;
  rows: KosisAccidentStatRow[];
  notice?: string;
}

export interface KoshaLawSearchItem {
  id: string;
  category: string;
  title: string;
  lawName: string;
  articleTitle: string;
  snippet: string;
  detailUrl: string | null;
}

export interface KoshaLawSearchResponse {
  configured: boolean;
  requiredEnvVar: 'DATA_GO_KR_API_KEY';
  sourceName: string;
  portalUrl: string;
  query: string;
  category: string;
  pageNo: number;
  numOfRows: number;
  totalCount: number;
  items: KoshaLawSearchItem[];
  notice?: string;
}
