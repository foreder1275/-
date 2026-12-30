import type {
  KoshaAccidentsResponse,
  KoshaLawSearchResponse,
  KosisStatsResponse,
  YeosuWeatherSnapshot,
} from '../src/types/safetyIntel.ts';
import {
  classifyAirQualityGrade,
  evaluateYeosuFieldAlerts,
  extractXmlItems,
  interpretKmaPtyCode,
  interpretWmoWeatherCode,
  KOSHA_BUSINESS_OPTIONS,
  KOSHA_LAW_CATEGORIES,
  parseKoshaAccidentsPayload,
  parseKoshaLawSearchPayload,
  parseKosisStatsPayload,
  pickHighestSeverity,
  stripHtmlTags,
  YEOSU_EXPO_COORDS,
} from '../src/utils/safetyIntelLogic.ts';

const FETCH_TIMEOUT_MS = 8500;
const WEATHER_CACHE_TTL_MS = 10 * 60 * 1000;
const STATS_CACHE_TTL_MS = 30 * 60 * 1000;
const FORCE_REFRESH_COOLDOWN_MS = 15 * 1000;

const KMA_ULTRA_NCST_URL =
  'https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0/getUltraSrtNcst';
const KMA_WRN_MSG_URL =
  'https://apis.data.go.kr/1360000/WthrWrnInfoService/getWthrWrnMsg';
const AIRKOREA_STATION_URL =
  'https://apis.data.go.kr/B552584/ArpltnInforInqireSvc/getMsrstnAcctoRltmMesureDnsty';
const KOSHA_ACCIDENTS_URL =
  'https://apis.data.go.kr/B552468/disaster_api02/getdisaster_api02';
const KOSHA_SMART_SEARCH_URL =
  'https://apis.data.go.kr/B552468/srch/smartSearch';
const KOSIS_STATS_URL =
  'https://kosis.kr/openapi/Param/statisticsParameterData.do';
const OPEN_METEO_WEATHER_URL = 'https://api.open-meteo.com/v1/forecast';
const OPEN_METEO_AIR_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';

const DEFAULT_KOSIS_ORG_ID = '118';
const DEFAULT_KOSIS_TBL_ID = 'DT_11806_N000';

let weatherCache: {
  data: YeosuWeatherSnapshot;
  expiresAt: number;
  lastRefreshAt: number;
} | null = null;

const statsCache = new Map<
  string,
  { data: KosisStatsResponse; expiresAt: number }
>();

function readEnvKey(name: string): string {
  const raw = process.env[name];
  if (!raw) return '';
  const trimmed = raw.trim();
  if (
    !trimmed ||
    trimmed.toUpperCase().startsWith('MY_') ||
    trimmed.toUpperCase().startsWith('YOUR_')
  ) {
    return '';
  }
  return trimmed;
}

function normalizeDataGoKrKey(rawKey: string): string {
  if (!rawKey) return '';
  if (/%[0-9A-Fa-f]{2}/.test(rawKey)) {
    try {
      return decodeURIComponent(rawKey);
    } catch {
      return rawKey;
    }
  }
  return rawKey;
}

async function fetchTextWithTimeout(
  url: string,
  timeoutMs = FETCH_TIMEOUT_MS
): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json, application/xml, text/xml, text/plain;q=0.9',
        'User-Agent': 'YEMC-Safety-Manual/1.0',
      },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchJsonWithTimeout(
  url: string,
  timeoutMs = FETCH_TIMEOUT_MS
): Promise<unknown | null> {
  const text = await fetchTextWithTimeout(url, timeoutMs);
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

function getKmaUltraNcstBaseDateTime(): { baseDate: string; baseTime: string } {
  // KMA UltraSrtNcst updates ~40 minutes past each hour (KST, UTC+9)
  const kstNow = new Date(Date.now() + 9 * 60 * 60 * 1000);
  if (kstNow.getUTCMinutes() < 42) {
    kstNow.setUTCHours(kstNow.getUTCHours() - 1);
  }
  const y = kstNow.getUTCFullYear();
  const m = String(kstNow.getUTCMonth() + 1).padStart(2, '0');
  const d = String(kstNow.getUTCDate()).padStart(2, '0');
  const h = String(kstNow.getUTCHours()).padStart(2, '0');
  return { baseDate: `${y}${m}${d}`, baseTime: `${h}00` };
}

function computeApparentTempC(
  tempC: number | null,
  humidityPct: number | null,
  windSpeedMs: number | null
): number | null {
  if (tempC === null) return null;
  const rh = humidityPct ?? 50;
  const ws = windSpeedMs ?? 0;
  // Steadman apparent temperature approximation
  const e = (rh / 100) * 6.105 * Math.exp((17.27 * tempC) / (237.7 + tempC));
  const apparent = tempC + 0.33 * e - 0.7 * ws - 4.0;
  return Number(apparent.toFixed(1));
}

interface OpenMeteoBundle {
  observedAt: string;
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
}

async function fetchOpenMeteoYeosu(): Promise<OpenMeteoBundle | null> {
  const weatherUrl = new URL(OPEN_METEO_WEATHER_URL);
  weatherUrl.searchParams.set('latitude', String(YEOSU_EXPO_COORDS.latitude));
  weatherUrl.searchParams.set('longitude', String(YEOSU_EXPO_COORDS.longitude));
  weatherUrl.searchParams.set(
    'current',
    'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,wind_gusts_10m'
  );
  weatherUrl.searchParams.set('wind_speed_unit', 'ms');
  weatherUrl.searchParams.set('timezone', 'Asia/Seoul');

  const airUrl = new URL(OPEN_METEO_AIR_URL);
  airUrl.searchParams.set('latitude', String(YEOSU_EXPO_COORDS.latitude));
  airUrl.searchParams.set('longitude', String(YEOSU_EXPO_COORDS.longitude));
  airUrl.searchParams.set('current', 'pm10,pm2_5,uv_index');
  airUrl.searchParams.set('timezone', 'Asia/Seoul');

  const [weatherRaw, airRaw] = await Promise.all([
    fetchJsonWithTimeout(weatherUrl.toString()),
    fetchJsonWithTimeout(airUrl.toString()),
  ]);

  const wCurrent =
    weatherRaw && typeof weatherRaw === 'object'
      ? ((weatherRaw as Record<string, unknown>).current as
          | Record<string, unknown>
          | undefined)
      : undefined;
  const aCurrent =
    airRaw && typeof airRaw === 'object'
      ? ((airRaw as Record<string, unknown>).current as
          | Record<string, unknown>
          | undefined)
      : undefined;

  if (!wCurrent && !aCurrent) return null;

  const toNum = (v: unknown): number | null => {
    const n = Number(v);
    return Number.isFinite(n) ? Number(n.toFixed(1)) : null;
  };

  return {
    observedAt:
      typeof wCurrent?.time === 'string'
        ? wCurrent.time
        : new Date().toISOString(),
    temperatureC: toNum(wCurrent?.temperature_2m),
    apparentTemperatureC: toNum(wCurrent?.apparent_temperature),
    humidityPct: toNum(wCurrent?.relative_humidity_2m),
    windSpeedMs: toNum(wCurrent?.wind_speed_10m),
    windGustMs: toNum(wCurrent?.wind_gusts_10m),
    precipitationMm: toNum(wCurrent?.precipitation),
    uvIndex: toNum(aCurrent?.uv_index),
    weatherLabel: interpretWmoWeatherCode(toNum(wCurrent?.weather_code)),
    pm10: toNum(aCurrent?.pm10),
    pm25: toNum(aCurrent?.pm2_5),
  };
}

async function fetchKmaAndAirKoreaYeosu(serviceKey: string): Promise<{
  temperatureC: number | null;
  humidityPct: number | null;
  windSpeedMs: number | null;
  precipitationMm: number | null;
  weatherLabel: string;
  pm10: number | null;
  pm25: number | null;
  airStationName: string;
  kmaWarnings: string[];
  observedAt: string;
} | null> {
  const { baseDate, baseTime } = getKmaUltraNcstBaseDateTime();

  const ncstUrl = new URL(KMA_ULTRA_NCST_URL);
  ncstUrl.searchParams.set('serviceKey', serviceKey);
  ncstUrl.searchParams.set('pageNo', '1');
  ncstUrl.searchParams.set('numOfRows', '20');
  ncstUrl.searchParams.set('dataType', 'JSON');
  ncstUrl.searchParams.set('base_date', baseDate);
  ncstUrl.searchParams.set('base_time', baseTime);
  ncstUrl.searchParams.set('nx', String(YEOSU_EXPO_COORDS.kmaNx));
  ncstUrl.searchParams.set('ny', String(YEOSU_EXPO_COORDS.kmaNy));

  const wrnUrl = new URL(KMA_WRN_MSG_URL);
  wrnUrl.searchParams.set('serviceKey', serviceKey);
  wrnUrl.searchParams.set('pageNo', '1');
  wrnUrl.searchParams.set('numOfRows', '5');
  wrnUrl.searchParams.set('dataType', 'JSON');
  wrnUrl.searchParams.set('stnId', YEOSU_EXPO_COORDS.kmaStnId);

  const [ncstRaw, wrnRaw] = await Promise.all([
    fetchJsonWithTimeout(ncstUrl.toString()),
    fetchJsonWithTimeout(wrnUrl.toString()),
  ]);

  let temperatureC: number | null = null;
  let humidityPct: number | null = null;
  let windSpeedMs: number | null = null;
  let precipitationMm: number | null = null;
  let ptyCode: number | null = null;

  const ncstItems = (
    ncstRaw as {
      response?: { body?: { items?: { item?: Array<Record<string, unknown>> } } };
    } | null
  )?.response?.body?.items?.item;

  if (Array.isArray(ncstItems)) {
    for (const row of ncstItems) {
      const cat = String(row.category ?? '');
      const val = Number(row.obsrValue);
      if (!Number.isFinite(val)) continue;
      if (cat === 'T1H') temperatureC = val;
      else if (cat === 'REH') humidityPct = val;
      else if (cat === 'WSD') windSpeedMs = val;
      else if (cat === 'RN1') precipitationMm = val;
      else if (cat === 'PTY') ptyCode = val;
    }
  }

  const kmaWarnings: string[] = [];
  const wrnItems = (
    wrnRaw as {
      response?: { body?: { items?: { item?: Array<Record<string, unknown>> } } };
    } | null
  )?.response?.body?.items?.item;
  if (Array.isArray(wrnItems)) {
    for (const item of wrnItems) {
      const t6 = stripHtmlTags(String(item.t6 ?? item.title ?? ''));
      if (t6 && (t6.includes('여수') || t6.includes('전남'))) {
        kmaWarnings.push(t6.slice(0, 120));
      }
    }
  }

  // Try Yeosu AirKorea monitoring stations
  let pm10: number | null = null;
  let pm25: number | null = null;
  let airStationName = '여수 문수동 측정소';
  for (const station of YEOSU_EXPO_COORDS.airStationCandidates) {
    const airUrl = new URL(AIRKOREA_STATION_URL);
    airUrl.searchParams.set('serviceKey', serviceKey);
    airUrl.searchParams.set('returnType', 'json');
    airUrl.searchParams.set('numOfRows', '1');
    airUrl.searchParams.set('pageNo', '1');
    airUrl.searchParams.set('stationName', station);
    airUrl.searchParams.set('dataTerm', 'DAILY');
    airUrl.searchParams.set('ver', '1.3');

    const airRaw = await fetchJsonWithTimeout(airUrl.toString());
    const airItems = (
      airRaw as {
        response?: { body?: { items?: Array<Record<string, unknown>> } };
      } | null
    )?.response?.body?.items;
    if (Array.isArray(airItems) && airItems.length > 0) {
      const latest = airItems[0];
      const p10 = Number(latest.pm10Value);
      const p25 = Number(latest.pm25Value);
      if (Number.isFinite(p10) || Number.isFinite(p25)) {
        pm10 = Number.isFinite(p10) ? p10 : null;
        pm25 = Number.isFinite(p25) ? p25 : null;
        airStationName = `여수 ${station} 측정소`;
        break;
      }
    }
  }

  if (temperatureC === null && pm10 === null && kmaWarnings.length === 0) {
    return null;
  }

  return {
    temperatureC,
    humidityPct,
    windSpeedMs,
    precipitationMm,
    weatherLabel: interpretKmaPtyCode(ptyCode),
    pm10,
    pm25,
    airStationName,
    kmaWarnings,
    observedAt: `${baseDate.slice(0, 4)}-${baseDate.slice(4, 6)}-${baseDate.slice(
      6,
      8
    )} ${baseTime.slice(0, 2)}:00 KST`,
  };
}

export async function getYeosuFieldWeather(
  forceRefresh = false
): Promise<YeosuWeatherSnapshot> {
  const now = Date.now();
  if (
    weatherCache &&
    (!forceRefresh || now - weatherCache.lastRefreshAt < FORCE_REFRESH_COOLDOWN_MS) &&
    now < weatherCache.expiresAt
  ) {
    return weatherCache.data;
  }

  const dataGoKrKey = normalizeDataGoKrKey(readEnvKey('DATA_GO_KR_API_KEY'));
  const officialKeyConfigured = dataGoKrKey.length > 0;

  const [kmaData, openMeteo] = await Promise.all([
    officialKeyConfigured ? fetchKmaAndAirKoreaYeosu(dataGoKrKey) : Promise.resolve(null),
    fetchOpenMeteoYeosu(),
  ]);

  const useOfficial = kmaData !== null;
  const temperatureC = useOfficial
    ? (kmaData.temperatureC ?? openMeteo?.temperatureC ?? null)
    : (openMeteo?.temperatureC ?? null);
  const humidityPct = useOfficial
    ? (kmaData.humidityPct ?? openMeteo?.humidityPct ?? null)
    : (openMeteo?.humidityPct ?? null);
  const windSpeedMs = useOfficial
    ? (kmaData.windSpeedMs ?? openMeteo?.windSpeedMs ?? null)
    : (openMeteo?.windSpeedMs ?? null);
  const windGustMs = openMeteo?.windGustMs ?? null;
  const apparentTemperatureC =
    openMeteo?.apparentTemperatureC ??
    computeApparentTempC(temperatureC, humidityPct, windSpeedMs);
  const precipitationMm = useOfficial
    ? (kmaData.precipitationMm ?? openMeteo?.precipitationMm ?? null)
    : (openMeteo?.precipitationMm ?? null);
  const uvIndex = openMeteo?.uvIndex ?? null;
  const pm10 = useOfficial
    ? (kmaData.pm10 ?? openMeteo?.pm10 ?? null)
    : (openMeteo?.pm10 ?? null);
  const pm25 = useOfficial
    ? (kmaData.pm25 ?? openMeteo?.pm25 ?? null)
    : (openMeteo?.pm25 ?? null);
  const kmaWarnings = kmaData?.kmaWarnings ?? [];
  const airGrade = classifyAirQualityGrade(pm10, pm25);

  const alerts = evaluateYeosuFieldAlerts({
    temperatureC,
    apparentTemperatureC,
    windSpeedMs,
    windGustMs,
    precipitationMm,
    pm10,
    pm25,
    kmaWarnings,
  });

  const snapshot: YeosuWeatherSnapshot = {
    locationName: YEOSU_EXPO_COORDS.locationName,
    observedAt: useOfficial
      ? kmaData.observedAt
      : (openMeteo?.observedAt ?? new Date().toISOString()),
    source: useOfficial ? 'kma_airkorea' : 'open_meteo_live',
    sourceLabel: useOfficial
      ? '기상청 초단기실황·특보 + 에어코리아 공식 API'
      : '실시간 여수 기상·대기 관측 (Open-Meteo)',
    officialKeyConfigured,
    temperatureC,
    apparentTemperatureC,
    humidityPct,
    windSpeedMs,
    windGustMs,
    precipitationMm,
    uvIndex,
    weatherLabel: useOfficial
      ? kmaData.weatherLabel
      : (openMeteo?.weatherLabel ?? '관측 중'),
    pm10,
    pm25,
    airStationName: useOfficial ? kmaData.airStationName : '여수 박람회장 좌표',
    airGradeLabel: airGrade.label,
    kmaWarnings,
    alerts,
    overallSeverity: pickHighestSeverity(alerts),
  };

  weatherCache = {
    data: snapshot,
    expiresAt: now + WEATHER_CACHE_TTL_MS,
    lastRefreshAt: now,
  };

  return snapshot;
}

export async function queryKoshaAccidents(params: {
  keyword?: string;
  business?: string;
  pageNo?: number;
  numOfRows?: number;
}): Promise<KoshaAccidentsResponse> {
  const keyword = (params.keyword ?? '').trim().slice(0, 80);
  const allowedBusinesses = new Set<string>(
    KOSHA_BUSINESS_OPTIONS.map((opt) => opt.id)
  );
  const business = allowedBusinesses.has(params.business ?? '')
    ? (params.business ?? '')
    : '';
  const pageNo = Math.min(20, Math.max(1, Math.round(params.pageNo ?? 1)));
  const numOfRows = Math.min(20, Math.max(1, Math.round(params.numOfRows ?? 10)));

  const serviceKey = normalizeDataGoKrKey(readEnvKey('DATA_GO_KR_API_KEY'));
  const baseResponse: KoshaAccidentsResponse = {
    configured: serviceKey.length > 0,
    requiredEnvVar: 'DATA_GO_KR_API_KEY',
    sourceName: '한국산업안전보건공단 국내재해사례 게시판 조회 Open API',
    portalUrl: 'https://www.data.go.kr',
    keyword,
    business,
    pageNo,
    numOfRows,
    totalCount: 0,
    items: [],
  };

  if (!serviceKey) {
    return {
      ...baseResponse,
      notice:
        '서버 환경변수에 공공데이터포털 인증키(DATA_GO_KR_API_KEY)가 설정되면 한국산업안전보건공단 국내재해사례가 실시간 조회됩니다.',
    };
  }

  const url = new URL(KOSHA_ACCIDENTS_URL);
  url.searchParams.set('serviceKey', serviceKey);
  url.searchParams.set('callApiId', '국내재해사례 게시판 조회');
  url.searchParams.set('pageNo', String(pageNo));
  url.searchParams.set('numOfRows', String(numOfRows));
  if (business) url.searchParams.set('business', business);
  if (keyword) url.searchParams.set('keyword', keyword);

  const rawText = await fetchTextWithTimeout(url.toString());
  if (!rawText) {
    return {
      ...baseResponse,
      notice:
        '안전보건공단 API 응답을 불러오지 못했습니다. 공공데이터포털 활용신청 상태와 인증키를 확인해 주세요.',
    };
  }

  const parsed = parseKoshaAccidentsPayload(rawText);
  return {
    ...baseResponse,
    totalCount: parsed.totalCount,
    items: parsed.items,
    notice:
      parsed.items.length === 0
        ? '검색 조건에 해당하는 국내 재해사례가 없거나 API 승인 대기 중입니다.'
        : undefined,
  };
}

export async function queryKosisAccidentStats(params: {
  startYear?: string;
  endYear?: string;
  forceRefresh?: boolean;
}): Promise<KosisStatsResponse> {
  const yearPattern = /^20\d{2}$/;
  const currentYear = new Date().getFullYear();
  const rawEnd = yearPattern.test(params.endYear ?? '')
    ? Number(params.endYear)
    : currentYear - 1;
  const endYearNum = Math.min(currentYear, Math.max(2010, rawEnd));
  const rawStart = yearPattern.test(params.startYear ?? '')
    ? Number(params.startYear)
    : Math.max(2018, endYearNum - 4);
  const startYearNum = Math.min(endYearNum, Math.max(2010, rawStart));
  const endYear = String(endYearNum);
  const startYear = String(startYearNum);

  const tblId = readEnvKey('KOSIS_ACCIDENT_TBL_ID') || DEFAULT_KOSIS_TBL_ID;
  const apiKey = readEnvKey('KOSIS_API_KEY');
  const cacheKey = `${tblId}:${startYear}:${endYear}`;

  const baseResponse: KosisStatsResponse = {
    configured: apiKey.length > 0,
    requiredEnvVar: 'KOSIS_API_KEY',
    sourceName: '국가통계포털(KOSIS) 고용노동부 산업재해현황 Open API',
    portalUrl: 'https://kosis.kr/openapi',
    orgId: DEFAULT_KOSIS_ORG_ID,
    tblId,
    startYear,
    endYear,
    rows: [],
  };

  if (!apiKey) {
    return {
      ...baseResponse,
      notice:
        '서버 환경변수에 KOSIS 인증키(KOSIS_API_KEY)를 설정하면 고용노동부 연도별·업종별 산업재해 통계가 실시간 연동됩니다.',
    };
  }

  const now = Date.now();
  const cached = statsCache.get(cacheKey);
  if (!params.forceRefresh && cached && now < cached.expiresAt) {
    return cached.data;
  }

  const url = new URL(KOSIS_STATS_URL);
  url.searchParams.set('method', 'getList');
  url.searchParams.set('apiKey', apiKey);
  url.searchParams.set('orgId', DEFAULT_KOSIS_ORG_ID);
  url.searchParams.set('tblId', tblId);
  url.searchParams.set('format', 'json');
  url.searchParams.set('jsonVD', 'Y');
  url.searchParams.set('prdSe', 'Y');
  url.searchParams.set('startPrdDe', startYear);
  url.searchParams.set('endPrdDe', endYear);
  url.searchParams.set('itmId', 'ALL');
  url.searchParams.set('objL1', 'ALL');

  const rawJson = await fetchJsonWithTimeout(url.toString());
  if (!rawJson) {
    return {
      ...baseResponse,
      notice:
        'KOSIS 통계 API 응답을 가져오지 못했습니다. KOSIS 인증키 및 통계표 ID(KOSIS_ACCIDENT_TBL_ID)를 확인해 주세요.',
    };
  }

  const rows = parseKosisStatsPayload(rawJson);
  const result: KosisStatsResponse = {
    ...baseResponse,
    rows,
    notice:
      rows.length === 0
        ? '조회된 통계 데이터가 없습니다. KOSIS 통계표 ID와 조회 기간을 확인해 주세요.'
        : undefined,
  };

  statsCache.set(cacheKey, { data: result, expiresAt: now + STATS_CACHE_TTL_MS });
  return result;
}

export async function queryKoshaSmartLawSearch(params: {
  q?: string;
  category?: string;
  pageNo?: number;
  numOfRows?: number;
}): Promise<KoshaLawSearchResponse> {
  const query = (params.q ?? '').trim().slice(0, 100);
  const allowedCategories = new Set<string>(
    KOSHA_LAW_CATEGORIES.map((c) => c.id)
  );
  const category = allowedCategories.has(params.category ?? '')
    ? (params.category as string)
    : 'all';
  const pageNo = Math.min(10, Math.max(1, Math.round(params.pageNo ?? 1)));
  const numOfRows = Math.min(20, Math.max(1, Math.round(params.numOfRows ?? 10)));

  const serviceKey = normalizeDataGoKrKey(readEnvKey('DATA_GO_KR_API_KEY'));
  const baseResponse: KoshaLawSearchResponse = {
    configured: serviceKey.length > 0,
    requiredEnvVar: 'DATA_GO_KR_API_KEY',
    sourceName: '한국산업안전보건공단 안전보건법령 스마트검색 Open API',
    portalUrl: 'https://www.data.go.kr',
    query,
    category,
    pageNo,
    numOfRows,
    totalCount: 0,
    items: [],
  };

  if (!serviceKey) {
    return {
      ...baseResponse,
      notice:
        '서버 환경변수에 공공데이터포털 인증키(DATA_GO_KR_API_KEY)가 설정되면 산업안전보건법·중대재해처벌법·KOSHA GUIDE 스마트검색이 실시간 동작합니다.',
    };
  }

  if (!query) {
    return {
      ...baseResponse,
      notice: '검색어(예: 고소작업대, 밀폐공간, 보호구)를 입력해 주세요.',
    };
  }

  const url = new URL(KOSHA_SMART_SEARCH_URL);
  url.searchParams.set('serviceKey', serviceKey);
  url.searchParams.set('searchValue', query);
  url.searchParams.set('pageNo', String(pageNo));
  url.searchParams.set('numOfRows', String(numOfRows));
  if (category !== 'all') {
    url.searchParams.set('category', category);
  }

  const rawText = await fetchTextWithTimeout(url.toString());
  if (!rawText) {
    return {
      ...baseResponse,
      notice:
        '안전보건공단 법령 스마트검색 API 응답을 불러오지 못했습니다. 공공데이터포털 활용신청 및 인증키를 확인해 주세요.',
    };
  }

  const parsed = parseKoshaLawSearchPayload(rawText);
  return {
    ...baseResponse,
    totalCount: parsed.totalCount,
    items: parsed.items,
    notice:
      parsed.items.length === 0
        ? `"${query}"에 대한 스마트검색 결과가 없습니다.`
        : undefined,
  };
}
