import type {
  KoshaAccidentAttachmentsResponse,
  KoshaAccidentsResponse,
  KoshaLawSearchResponse,
  KoshaSmartSearchResponse,
  KosisStatsResponse,
  YeosuWeatherSnapshot,
} from '../src/types/safetyIntel.ts';
import {
  classifyAirQualityGrade,
  evaluateYeosuFieldAlerts,
  extractXmlItems,
  interpretKmaPtyCode,
  interpretWmoWeatherCode,
  isAllowedKoshaFileUrl,
  isKoshaGuideCodeQuery,
  KOSHA_BUSINESS_OPTIONS,
  KOSHA_SMART_LAW_CATEGORIES,
  parseKoshaAccidentsPayload,
  parseKoshaAttachmentsPayload,
  parseKoshaLawSearchPayload,
  parseKoshaSmartSearchPayload,
  parseKosisStatsPayload,
  pickHighestSeverity,
  stripHtmlTags,
  YEOSU_EXPO_COORDS,
} from '../src/utils/safetyIntelLogic.ts';

const FETCH_TIMEOUT_MS = 10000;
const KOSIS_FETCH_TIMEOUT_MS = 20000;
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
const KOSHA_ACCIDENT_ATTACHMENTS_URL =
  'https://apis.data.go.kr/B552468/disaster_attach_api02/Disaster_attach_api02';
const KOSHA_GUIDE_URL =
  'https://apis.data.go.kr/B552468/koshaguide/getKoshaGuide';
const KOSHA_SMART_SEARCH_URL =
  'https://apis.data.go.kr/B552468/srch/smartSearch';
const KOSIS_STATS_URL =
  'https://kosis.kr/openapi/Param/statisticsParameterData.do';
const OPEN_METEO_WEATHER_URL = 'https://api.open-meteo.com/v1/forecast';
const OPEN_METEO_AIR_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';

const DEFAULT_KOSIS_ORG_ID = '118';
const DEFAULT_KOSIS_TBL_ID = 'DT_11806_N000';
const ATTACHMENTS_CACHE_TTL_MS = 30 * 60 * 1000;
const MAX_ATTACHMENTS_CACHE_ENTRIES = 200;
const BOARD_NO_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;
const KOSHA_GUIDE_NO_PATTERN = /^[a-zA-Z0-9-]{2,32}$/;

let weatherCache: {
  data: YeosuWeatherSnapshot;
  expiresAt: number;
  lastRefreshAt: number;
} | null = null;

const statsCache = new Map<
  string,
  { data: KosisStatsResponse; expiresAt: number }
>();

const attachmentsCache = new Map<
  string,
  { data: KoshaAccidentAttachmentsResponse; expiresAt: number }
>();

const koshaGuideByNoCache = new Map<
  string,
  { title: string; fileUrl: string; expiresAt: number }
>();

function readEnvKey(name: string): string {
  const raw = process.env[name];
  if (!raw) return '';
  const trimmed = raw.trim().replace(/^["']|["']$/g, '').trim();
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

interface RawFetchResult {
  ok: boolean;
  status: number;
  text: string | null;
}

async function fetchRawWithTimeout(
  url: string,
  timeoutMs = FETCH_TIMEOUT_MS
): Promise<RawFetchResult> {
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
    const text = await res.text();
    return { ok: res.ok, status: res.status, text };
  } catch {
    return { ok: false, status: 0, text: null };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchTextWithTimeout(
  url: string,
  timeoutMs = FETCH_TIMEOUT_MS
): Promise<string | null> {
  const res = await fetchRawWithTimeout(url, timeoutMs);
  if (!res.ok) return null;
  return res.text;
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

function extractDataGoKrError(
  rawText: string | null,
  status: number
): { code: string; message: string } | null {
  if (!rawText) {
    if (status === 0) {
      return {
        code: 'NETWORK_TIMEOUT',
        message: '공공데이터포털 서버 응답 시간이 초과되었습니다. 잠시 후 다시 시도해 주세요.',
      };
    }
    return {
      code: `HTTP_${status}`,
      message: `공공데이터포털 응답 오류(HTTP ${status})가 발생했습니다.`,
    };
  }

  const trimmed = rawText.trim();
  const codeMatch =
    trimmed.match(/<returnReasonCode>([^<]+)<\/returnReasonCode>/i) ??
    trimmed.match(/<resultCode>([^<]+)<\/resultCode>/i) ??
    trimmed.match(/"returnReasonCode"\s*:\s*"([^"]+)"/i) ??
    trimmed.match(/"resultCode"\s*:\s*"([^"]+)"/i);
  const authMsgMatch =
    trimmed.match(/<returnAuthMsg>([^<]+)<\/returnAuthMsg>/i) ??
    trimmed.match(/<errMsg>([^<]+)<\/errMsg>/i) ??
    trimmed.match(/<resultMsg>([^<]+)<\/resultMsg>/i) ??
    trimmed.match(/"returnAuthMsg"\s*:\s*"([^"]+)"/i) ??
    trimmed.match(/"errMsg"\s*:\s*"([^"]+)"/i) ??
    trimmed.match(/"resultMsg"\s*:\s*"([^"]+)"/i);

  const code = (codeMatch?.[1] ?? '').trim();
  const msg = (authMsgMatch?.[1] ?? '').trim();

  const isSuccessCode = code === '00' || code === '0' || code === '0000' || msg.toUpperCase() === 'NORMAL_SERVICE' || msg.toUpperCase() === 'NORMAL SERVICE.' || msg.toUpperCase() === 'OK';
  if (status >= 200 && status < 300 && (isSuccessCode || (!code && !msg))) {
    return null;
  }

  const upper = `${code} ${msg}`.toUpperCase();
  if (
    status === 401 ||
    status === 403 ||
    upper.includes('SERVICE_KEY_IS_NOT_REGISTERED') ||
    upper.includes('SERVICE_ACCESS_DENIED') ||
    upper.includes('UNREGISTERED') ||
    code === '20' ||
    code === '30' ||
    code === '32'
  ) {
    return {
      code: code || `HTTP_${status}`,
      message:
        '공공데이터포털 인증키가 등록되지 않았거나 해당 API 활용신청이 아직 승인·반영되지 않았습니다. (data.go.kr 마이페이지에서 해당 API 활용신청 완료 여부 및 일반 인증키를 확인해 주세요. 신청 직후에는 반영까지 1~2시간 소요될 수 있습니다.)',
    };
  }

  if (upper.includes('LIMITED_NUMBER_OF_SERVICE_REQUESTS') || code === '22') {
    return {
      code: code || '22',
      message: '공공데이터포털 일일 호출 한도를 초과했습니다. 내일 다시 시도해 주세요.',
    };
  }

  if (upper.includes('INVALID_REQUEST_PARAMETER') || code === '10' || code === '11') {
    return {
      code: code || '10',
      message: `API 요청 파라미터 오류(${code || msg})가 발생했습니다.`,
    };
  }

  if (status >= 400 || code || msg) {
    return {
      code: code || `HTTP_${status}`,
      message: `공공데이터포털 API 오류(${code || `HTTP ${status}`}${msg ? `: ${stripHtmlTags(msg).slice(0, 80)}` : ''})가 반환되었습니다.`,
    };
  }

  return null;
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
  url.searchParams.set('callApiId', '1060');
  url.searchParams.set('pageNo', String(pageNo));
  url.searchParams.set('numOfRows', String(numOfRows));
  if (business) url.searchParams.set('business', business);
  if (keyword) url.searchParams.set('keyword', keyword);

  let rawRes = await fetchRawWithTimeout(url.toString());
  let parsed = rawRes.text
    ? parseKoshaAccidentsPayload(rawRes.text)
    : { items: [], totalCount: 0 };

  // Fallback without callApiId if initial call returned empty without auth error
  const firstErr = extractDataGoKrError(rawRes.text, rawRes.status);
  if (parsed.items.length === 0 && !firstErr) {
    url.searchParams.delete('callApiId');
    const retryRes = await fetchRawWithTimeout(url.toString());
    if (retryRes.text) {
      const retryParsed = parseKoshaAccidentsPayload(retryRes.text);
      if (retryParsed.items.length > 0) {
        rawRes = retryRes;
        parsed = retryParsed;
      }
    }
  }

  const upstreamErr = extractDataGoKrError(rawRes.text, rawRes.status);
  if (parsed.items.length === 0 && upstreamErr) {
    return {
      ...baseResponse,
      notice: upstreamErr.message,
    };
  }

  return {
    ...baseResponse,
    totalCount: parsed.totalCount,
    items: parsed.items,
    notice:
      parsed.items.length === 0
        ? '검색 조건에 해당하는 국내 재해사례가 없습니다. 다른 키워드나 업종으로 검색해 보세요.'
        : undefined,
  };
}

export async function queryKoshaAccidentAttachments(params: {
  boardNo: string;
}): Promise<KoshaAccidentAttachmentsResponse> {
  const boardNo = (params.boardNo ?? '').trim();
  const dedicatedKey = normalizeDataGoKrKey(
    readEnvKey('KOSHA_ATTACHMENTS_API_KEY')
  );
  const sharedKey = normalizeDataGoKrKey(readEnvKey('DATA_GO_KR_API_KEY'));
  const serviceKey = dedicatedKey || sharedKey;

  const baseResponse: KoshaAccidentAttachmentsResponse = {
    configured: serviceKey.length > 0,
    requiredEnvVar: dedicatedKey
      ? 'KOSHA_ATTACHMENTS_API_KEY'
      : 'DATA_GO_KR_API_KEY',
    sourceName: '한국산업안전보건공단 국내재해사례 게시판 첨부파일 정보 조회서비스',
    boardNo,
    totalCount: 0,
    items: [],
  };

  if (!BOARD_NO_PATTERN.test(boardNo)) {
    return {
      ...baseResponse,
      notice: '유효하지 않은 재해사례 게시판 번호입니다.',
    };
  }

  if (!serviceKey) {
    return {
      ...baseResponse,
      notice:
        '서버 환경변수에 공공데이터포털 인증키(DATA_GO_KR_API_KEY 또는 KOSHA_ATTACHMENTS_API_KEY)가 설정되면 재해사례 첨부파일이 실시간 조회됩니다.',
    };
  }

  const now = Date.now();
  const cached = attachmentsCache.get(boardNo);
  if (cached && now < cached.expiresAt) {
    return cached.data;
  }

  const url = new URL(KOSHA_ACCIDENT_ATTACHMENTS_URL);
  url.searchParams.set('serviceKey', serviceKey);
  url.searchParams.set('pageNo', '1');
  url.searchParams.set('numOfRows', '20');
  url.searchParams.set('boardno', boardNo);
  url.searchParams.set('callApiId', '1070');

  const rawRes = await fetchRawWithTimeout(url.toString());
  const parsed = rawRes.text
    ? parseKoshaAttachmentsPayload(rawRes.text, boardNo)
    : { items: [], totalCount: 0 };

  const upstreamErr = extractDataGoKrError(rawRes.text, rawRes.status);
  if (parsed.items.length === 0 && upstreamErr) {
    return {
      ...baseResponse,
      notice: upstreamErr.message,
    };
  }

  const result: KoshaAccidentAttachmentsResponse = {
    ...baseResponse,
    totalCount: parsed.totalCount,
    items: parsed.items,
    notice:
      parsed.items.length === 0
        ? '이 재해사례에 등록된 첨부파일이 없습니다.'
        : undefined,
  };

  if (attachmentsCache.size >= MAX_ATTACHMENTS_CACHE_ENTRIES) {
    const oldestKey = attachmentsCache.keys().next().value;
    if (oldestKey) attachmentsCache.delete(oldestKey);
  }
  attachmentsCache.set(boardNo, {
    data: result,
    expiresAt: now + ATTACHMENTS_CACHE_TTL_MS,
  });

  return result;
}

const ATTACHMENT_FILE_FETCH_TIMEOUT_MS = 15000;
const MAX_ATTACHMENT_FILE_BYTES = 20 * 1024 * 1024;
const MAX_ATTACHMENT_REDIRECTS = 2;

const SAFE_INLINE_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
]);

function inferSafeAttachmentContentType(
  rawHeader: string | null,
  fileExtension: string
): { contentType: string; allowInline: boolean } {
  const normalized = (rawHeader ?? '').split(';')[0].trim().toLowerCase();
  if (SAFE_INLINE_MIME_TYPES.has(normalized)) {
    return { contentType: normalized, allowInline: true };
  }
  const ext = fileExtension.toUpperCase();
  if (ext === 'PDF') {
    return { contentType: 'application/pdf', allowInline: true };
  }
  if (ext === 'PNG') {
    return { contentType: 'image/png', allowInline: true };
  }
  if (ext === 'JPG' || ext === 'JPEG') {
    return { contentType: 'image/jpeg', allowInline: true };
  }
  if (ext === 'GIF') {
    return { contentType: 'image/gif', allowInline: true };
  }
  if (ext === 'WEBP') {
    return { contentType: 'image/webp', allowInline: true };
  }
  return { contentType: 'application/octet-stream', allowInline: false };
}

export interface KoshaAttachmentBinaryResult {
  ok: true;
  buffer: Buffer;
  contentType: string;
  allowInline: boolean;
  fileName: string;
}

export interface KoshaAttachmentBinaryError {
  ok: false;
  statusCode: number;
  message: string;
}

async function fetchAllowedKoshaBinary(params: {
  initialUrl: string;
  fileName: string;
  fileExtension: string;
}): Promise<KoshaAttachmentBinaryResult | KoshaAttachmentBinaryError> {
  let currentUrl = params.initialUrl;
  if (!isAllowedKoshaFileUrl(currentUrl)) {
    return {
      ok: false,
      statusCode: 403,
      message: '허용되지 않은 외부 첨부파일 경로입니다.',
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ATTACHMENT_FILE_FETCH_TIMEOUT_MS);

  try {
    let response: Response | null = null;
    for (let hop = 0; hop <= MAX_ATTACHMENT_REDIRECTS; hop += 1) {
      response = await fetch(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        headers: {
          'User-Agent': 'YEMC-Safety-Manual/1.0',
          Accept: 'application/pdf, image/*, application/octet-stream;q=0.9',
        },
        signal: controller.signal,
      });

      if (
        response.status >= 300 &&
        response.status < 400 &&
        response.headers.get('location')
      ) {
        const nextLocation = response.headers.get('location')!;
        let resolvedNext: string;
        try {
          resolvedNext = new URL(nextLocation, currentUrl).toString();
        } catch {
          return {
            ok: false,
            statusCode: 502,
            message: '첨부파일 이동 경로가 올바르지 않습니다.',
          };
        }
        if (!isAllowedKoshaFileUrl(resolvedNext)) {
          return {
            ok: false,
            statusCode: 403,
            message: '허용되지 않은 외부 경로로 이동이 차단되었습니다.',
          };
        }
        currentUrl = resolvedNext;
        continue;
      }

      break;
    }

    if (!response || !response.ok) {
      return {
        ok: false,
        statusCode: 502,
        message: '안전보건공단 서버에서 파일을 불러오지 못했습니다.',
      };
    }

    const declaredLength = Number(response.headers.get('content-length') ?? '0');
    if (Number.isFinite(declaredLength) && declaredLength > MAX_ATTACHMENT_FILE_BYTES) {
      return {
        ok: false,
        statusCode: 413,
        message: '파일 크기가 미리보기 허용 한도(20MB)를 초과했습니다.',
      };
    }

    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    const reader = response.body?.getReader();
    if (reader) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;
        totalBytes += value.byteLength;
        if (totalBytes > MAX_ATTACHMENT_FILE_BYTES) {
          try {
            await reader.cancel();
          } catch {
            // Ignore cancel errors
          }
          return {
            ok: false,
            statusCode: 413,
            message: '파일 크기가 미리보기 허용 한도(20MB)를 초과했습니다.',
          };
        }
        chunks.push(value);
      }
    } else {
      const arrayBuf = await response.arrayBuffer();
      if (arrayBuf.byteLength > MAX_ATTACHMENT_FILE_BYTES) {
        return {
          ok: false,
          statusCode: 413,
          message: '파일 크기가 미리보기 허용 한도(20MB)를 초과했습니다.',
        };
      }
      chunks.push(new Uint8Array(arrayBuf));
      totalBytes = arrayBuf.byteLength;
    }

    if (totalBytes === 0) {
      return {
        ok: false,
        statusCode: 502,
        message: '파일 내용이 비어 있습니다.',
      };
    }

    const buffer = Buffer.concat(chunks, totalBytes);
    const { contentType, allowInline } = inferSafeAttachmentContentType(
      response.headers.get('content-type'),
      params.fileExtension
    );

    return {
      ok: true,
      buffer,
      contentType,
      allowInline,
      fileName: params.fileName,
    };
  } catch {
    return {
      ok: false,
      statusCode: 504,
      message: '파일 다운로드 응답 시간이 초과되었습니다. 잠시 후 다시 시도해 주세요.',
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchKoshaAccidentAttachmentFile(params: {
  boardNo: string;
  attachmentIndex: number;
}): Promise<KoshaAttachmentBinaryResult | KoshaAttachmentBinaryError> {
  const boardNo = (params.boardNo ?? '').trim();
  const idx = params.attachmentIndex;

  if (!BOARD_NO_PATTERN.test(boardNo)) {
    return {
      ok: false,
      statusCode: 400,
      message: '유효하지 않은 재해사례 게시판 번호입니다.',
    };
  }

  if (!Number.isInteger(idx) || idx < 0 || idx >= 20) {
    return {
      ok: false,
      statusCode: 400,
      message: '유효하지 않은 첨부파일 순번입니다.',
    };
  }

  const list = await queryKoshaAccidentAttachments({ boardNo });
  if (!list.configured) {
    return {
      ok: false,
      statusCode: 503,
      message: '공공데이터포털 인증키가 설정되지 않아 첨부파일을 불러올 수 없습니다.',
    };
  }

  const target = list.items[idx];
  if (!target || !target.fileUrl) {
    return {
      ok: false,
      statusCode: 404,
      message: '요청한 재해사례 첨부파일을 찾을 수 없습니다.',
    };
  }

  return fetchAllowedKoshaBinary({
    initialUrl: target.fileUrl,
    fileName: target.fileName || `kosha_case_${boardNo}_${idx + 1}.pdf`,
    fileExtension: target.fileExtension || 'PDF',
  });
}

const KOSIS_TBL_ID_PATTERN = /^DT_[A-Z0-9_]{3,40}$/i;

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

  const rawTblId = readEnvKey('KOSIS_ACCIDENT_TBL_ID');
  const tblId = KOSIS_TBL_ID_PATTERN.test(rawTblId)
    ? rawTblId
    : DEFAULT_KOSIS_TBL_ID;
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

  const rawRes = await fetchRawWithTimeout(url.toString(), KOSIS_FETCH_TIMEOUT_MS);
  if (!rawRes.ok || !rawRes.text) {
    return {
      ...baseResponse,
      notice:
        rawRes.status === 0
          ? 'KOSIS 통계 서버 응답이 지연되고 있습니다. 잠시 후 새로고침을 눌러 다시 시도해 주세요.'
          : `KOSIS 통계 API 응답 오류(HTTP ${rawRes.status})가 발생했습니다. KOSIS 인증키(KOSIS_API_KEY)를 확인해 주세요.`,
    };
  }

  let rawJson: unknown = null;
  try {
    rawJson = JSON.parse(rawRes.text) as unknown;
  } catch {
    return {
      ...baseResponse,
      notice:
        'KOSIS 통계 API에서 예상하지 못한 응답이 반환되었습니다. KOSIS 인증키를 확인해 주세요.',
    };
  }

  if (
    rawJson &&
    typeof rawJson === 'object' &&
    !Array.isArray(rawJson) &&
    'errMsg' in rawJson
  ) {
    const errMsg = stripHtmlTags(
      String((rawJson as Record<string, unknown>).errMsg ?? '')
    );
    return {
      ...baseResponse,
      notice: errMsg
        ? `KOSIS API 안내: ${errMsg}`
        : 'KOSIS 인증키 또는 조회 조건을 확인해 주세요.',
    };
  }

  const rows = parseKosisStatsPayload(rawJson);
  const result: KosisStatsResponse = {
    ...baseResponse,
    rows,
    notice:
      rows.length === 0
        ? '조회된 통계 데이터가 없습니다. KOSIS 인증키와 조회 기간을 확인해 주세요.'
        : undefined,
  };

  if (rows.length > 0) {
    statsCache.set(cacheKey, { data: result, expiresAt: now + STATS_CACHE_TTL_MS });
  }
  return result;
}

export async function queryKoshaSmartLawSearch(params: {
  q?: string;
  category?: string;
  pageNo?: number;
  numOfRows?: number;
}): Promise<KoshaLawSearchResponse> {
  const query = (params.q ?? '').trim().slice(0, 100);
  const category = 'guide';
  const pageNo = Math.min(50, Math.max(1, Math.round(params.pageNo ?? 1)));
  const numOfRows = Math.min(20, Math.max(1, Math.round(params.numOfRows ?? 10)));

  const dedicatedKey = normalizeDataGoKrKey(readEnvKey('KOSHA_GUIDE_API_KEY'));
  const sharedKey = normalizeDataGoKrKey(readEnvKey('DATA_GO_KR_API_KEY'));
  const serviceKey = dedicatedKey || sharedKey;

  const baseResponse: KoshaLawSearchResponse = {
    configured: serviceKey.length > 0,
    requiredEnvVar: dedicatedKey ? 'KOSHA_GUIDE_API_KEY' : 'DATA_GO_KR_API_KEY',
    sourceName: '한국산업안전보건공단 기술지원규정(코샤가이드) 조회서비스 Open API',
    portalUrl: 'https://www.data.go.kr/data/15144147/openapi.do',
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
        '서버 환경변수에 공공데이터포털 인증키(DATA_GO_KR_API_KEY 또는 KOSHA_GUIDE_API_KEY)가 설정되면 KOSHA GUIDE 기술지원규정이 실시간 조회됩니다.',
    };
  }

  const url = new URL(KOSHA_GUIDE_URL);
  url.searchParams.set('serviceKey', serviceKey);
  url.searchParams.set('callApiId', '1050');
  url.searchParams.set('pageNo', String(pageNo));
  url.searchParams.set('numOfRows', String(numOfRows));
  if (query) {
    if (isKoshaGuideCodeQuery(query)) {
      url.searchParams.set('techGdlnNo', query.toUpperCase());
    } else {
      url.searchParams.set('techGdlnNm', query);
    }
  }

  const rawRes = await fetchRawWithTimeout(url.toString());
  const parsed = rawRes.text
    ? parseKoshaLawSearchPayload(rawRes.text)
    : { items: [], totalCount: 0 };

  const upstreamErr = extractDataGoKrError(rawRes.text, rawRes.status);
  if (parsed.items.length === 0 && upstreamErr) {
    return {
      ...baseResponse,
      notice: upstreamErr.message,
    };
  }

  const now = Date.now();
  for (const item of parsed.items) {
    if (item.guideNo && item.detailUrl) {
      if (koshaGuideByNoCache.size >= MAX_ATTACHMENTS_CACHE_ENTRIES) {
        const oldest = koshaGuideByNoCache.keys().next().value;
        if (oldest) koshaGuideByNoCache.delete(oldest);
      }
      koshaGuideByNoCache.set(item.guideNo.toUpperCase(), {
        title: item.lawName || item.title,
        fileUrl: item.detailUrl,
        expiresAt: now + ATTACHMENTS_CACHE_TTL_MS,
      });
    }
  }

  return {
    ...baseResponse,
    totalCount: parsed.totalCount,
    items: parsed.items,
    notice:
      parsed.items.length === 0
        ? query
          ? `"${query}"에 해당하는 KOSHA GUIDE 기술지원규정이 없습니다.`
          : '조회된 KOSHA GUIDE 기술지원규정이 없습니다.'
        : undefined,
  };
}

export async function fetchKoshaGuideFile(params: {
  guideNo: string;
}): Promise<KoshaAttachmentBinaryResult | KoshaAttachmentBinaryError> {
  const guideNo = (params.guideNo ?? '').trim();
  if (!KOSHA_GUIDE_NO_PATTERN.test(guideNo)) {
    return {
      ok: false,
      statusCode: 400,
      message: '유효하지 않은 KOSHA GUIDE 규정번호입니다.',
    };
  }

  const normalizedKey = guideNo.toUpperCase();
  const now = Date.now();
  let cached = koshaGuideByNoCache.get(normalizedKey);
  if (cached && now >= cached.expiresAt) {
    cached = undefined;
  }

  let fileUrl = cached?.fileUrl ?? '';
  let title = cached?.title ?? guideNo;

  if (!fileUrl) {
    const dedicatedKey = normalizeDataGoKrKey(readEnvKey('KOSHA_GUIDE_API_KEY'));
    const sharedKey = normalizeDataGoKrKey(readEnvKey('DATA_GO_KR_API_KEY'));
    const serviceKey = dedicatedKey || sharedKey;

    if (!serviceKey) {
      return {
        ok: false,
        statusCode: 503,
        message: '공공데이터포털 인증키가 설정되지 않아 KOSHA GUIDE 원문을 불러올 수 없습니다.',
      };
    }

    const url = new URL(KOSHA_GUIDE_URL);
    url.searchParams.set('serviceKey', serviceKey);
    url.searchParams.set('callApiId', '1050');
    url.searchParams.set('pageNo', '1');
    url.searchParams.set('numOfRows', '5');
    url.searchParams.set('techGdlnNo', normalizedKey);

    const rawRes = await fetchRawWithTimeout(url.toString());
    const parsed = rawRes.text
      ? parseKoshaLawSearchPayload(rawRes.text)
      : { items: [], totalCount: 0 };

    const matched =
      parsed.items.find(
        (item) => item.guideNo.toUpperCase() === normalizedKey && item.detailUrl
      ) ?? parsed.items.find((item) => Boolean(item.detailUrl));

    if (!matched || !matched.detailUrl) {
      return {
        ok: false,
        statusCode: 404,
        message: '요청한 KOSHA GUIDE 원문 파일을 찾을 수 없습니다.',
      };
    }

    fileUrl = matched.detailUrl;
    title = matched.lawName || matched.title || guideNo;
    koshaGuideByNoCache.set(normalizedKey, {
      title,
      fileUrl,
      expiresAt: now + ATTACHMENTS_CACHE_TTL_MS,
    });
  }

  const safeBaseName = `${guideNo}_${title}`
    .replace(/[\\/:*?"<>|\r\n]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 110);

  return fetchAllowedKoshaBinary({
    initialUrl: fileUrl,
    fileName: `${safeBaseName || guideNo}.pdf`,
    fileExtension: 'PDF',
  });
}

export async function queryKoshaLawSmartSearch(params: {
  q?: string;
  category?: string;
  pageNo?: number;
  numOfRows?: number;
}): Promise<KoshaSmartSearchResponse> {
  const query = (params.q ?? '').trim().slice(0, 100);
  const allowedCategories = new Set<string>(
    KOSHA_SMART_LAW_CATEGORIES.map((c) => c.id)
  );
  const category = allowedCategories.has(params.category ?? '')
    ? (params.category as string)
    : '0';
  const pageNo = Math.min(50, Math.max(1, Math.round(params.pageNo ?? 1)));
  const numOfRows = Math.min(20, Math.max(1, Math.round(params.numOfRows ?? 10)));

  const dedicatedKey = normalizeDataGoKrKey(
    readEnvKey('KOSHA_SMART_LAW_API_KEY')
  );
  const sharedKey = normalizeDataGoKrKey(readEnvKey('DATA_GO_KR_API_KEY'));
  const serviceKey = dedicatedKey || sharedKey;

  const baseResponse: KoshaSmartSearchResponse = {
    configured: serviceKey.length > 0,
    requiredEnvVar: dedicatedKey
      ? 'KOSHA_SMART_LAW_API_KEY'
      : 'DATA_GO_KR_API_KEY',
    sourceName: '한국산업안전보건공단 안전보건법령 스마트검색 Open API',
    portalUrl: 'https://www.data.go.kr/data/15123696/openapi.do',
    query,
    category,
    pageNo,
    numOfRows,
    totalCount: 0,
    categoryCounts: {},
    associatedWords: [],
    items: [],
  };

  if (!serviceKey) {
    return {
      ...baseResponse,
      notice:
        '서버 환경변수에 공공데이터포털 인증키(DATA_GO_KR_API_KEY 또는 KOSHA_SMART_LAW_API_KEY)가 설정되면 산업안전보건법·중대재해처벌법·안전보건기준규칙 스마트검색이 실시간 동작합니다.',
    };
  }

  if (!query) {
    return {
      ...baseResponse,
      notice:
        '현장 용어 또는 법령 키워드(예: 고소작업대, 추락, 사다리, 보호구, 밀폐공간)를 입력해 주세요.',
    };
  }

  const url = new URL(KOSHA_SMART_SEARCH_URL);
  url.searchParams.set('serviceKey', serviceKey);
  url.searchParams.set('pageNo', String(pageNo));
  url.searchParams.set('numOfRows', String(numOfRows));
  url.searchParams.set('searchValue', query);
  url.searchParams.set('category', category);

  const rawRes = await fetchRawWithTimeout(url.toString());
  const parsed = rawRes.text
    ? parseKoshaSmartSearchPayload(rawRes.text, category)
    : { items: [], totalCount: 0, categoryCounts: {}, associatedWords: [] };

  const upstreamErr = extractDataGoKrError(rawRes.text, rawRes.status);
  if (parsed.items.length === 0 && upstreamErr) {
    return {
      ...baseResponse,
      notice: upstreamErr.message,
    };
  }

  return {
    ...baseResponse,
    totalCount: parsed.totalCount,
    categoryCounts: parsed.categoryCounts,
    associatedWords: parsed.associatedWords,
    items: parsed.items,
    notice:
      parsed.items.length === 0
        ? `"${query}"에 해당하는 안전보건법령 검색 결과가 없습니다.`
        : undefined,
  };
}
