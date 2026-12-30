import type {
  FieldSafetyAlert,
  KoshaAccidentAttachment,
  KoshaAccidentCase,
  KoshaLawSearchItem,
  KoshaSmartSearchItem,
  KosisAccidentStatRow,
  SafetyAlertSeverity,
} from '../types/safetyIntel';

export const YEOSU_EXPO_COORDS = {
  latitude: 34.7536,
  longitude: 127.7484,
  kmaNx: 73,
  kmaNy: 66,
  kmaStnId: '156',
  airStationCandidates: ['문수동', '덕충동', '쌍봉동'],
  locationName: '여수시 박람회장 (덕충동)',
} as const;

export const KOSHA_BUSINESS_OPTIONS = [
  { id: '', label: '전체 업종' },
  { id: '건설업', label: '건설업' },
  { id: '제조업', label: '제조업' },
  { id: '서비스업', label: '서비스업·시설관리' },
  { id: '운수창고통신업', label: '운수·창고·통신업' },
  { id: '기타의사업', label: '기타 사업' },
] as const;

export const KOSHA_LAW_CATEGORIES = [
  { id: 'guide', label: 'KOSHA GUIDE' },
] as const;

export const KOSHA_SMART_LAW_CATEGORIES = [
  { id: '0', label: '전체' },
  { id: '1', label: '산업안전보건법' },
  { id: '2', label: '산안법 시행령' },
  { id: '3', label: '산안법 시행규칙' },
  { id: '4', label: '안전보건기준규칙' },
  { id: '5', label: '고시·훈령·예규' },
  { id: '8', label: '중대재해처벌법' },
  { id: '9', label: '중처법 시행령' },
  { id: '11', label: '취업제한규칙' },
  { id: '7', label: 'KOSHA GUIDE(조문)' },
  { id: '6', label: '안전보건 미디어' },
] as const;

export const KOSHA_SMART_KEYWORDS = [
  '고소작업대',
  '밀폐공간',
  '화기작업',
  '잠수작업',
  '추락',
  '보호구',
  '사다리',
  '위험성평가',
] as const;

const SEVERITY_RANK: Record<SafetyAlertSeverity, number> = {
  normal: 0,
  caution: 1,
  warning: 2,
  danger: 3,
};

export function pickHighestSeverity(
  alerts: FieldSafetyAlert[]
): SafetyAlertSeverity {
  let highest: SafetyAlertSeverity = 'normal';
  for (const alert of alerts) {
    if (SEVERITY_RANK[alert.severity] > SEVERITY_RANK[highest]) {
      highest = alert.severity;
    }
  }
  return highest;
}

export function stripHtmlTags(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeHttpUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function sanitizeKoshaAttachmentUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('//')) return null;
  if (trimmed.startsWith('/')) {
    try {
      const resolved = new URL(trimmed, 'https://portal.kosha.or.kr');
      if (
        resolved.protocol === 'https:' &&
        resolved.origin === 'https://portal.kosha.or.kr'
      ) {
        return resolved.toString();
      }
      return null;
    } catch {
      return null;
    }
  }
  return sanitizeHttpUrl(trimmed);
}

export function extractFileExtension(fileName: string): string {
  const cleaned = fileName.trim();
  const lastDot = cleaned.lastIndexOf('.');
  if (lastDot <= 0 || lastDot === cleaned.length - 1) return '';
  const ext = cleaned.slice(lastDot + 1).toUpperCase();
  return /^[A-Z0-9]{1,6}$/.test(ext) ? ext : '';
}

const ALLOWED_KOSHA_FILE_HOSTS = new Set([
  'portal.kosha.or.kr',
  'www.kosha.or.kr',
  'kosha.or.kr',
]);

export function isAllowedKoshaFileUrl(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    if (parsed.username || parsed.password) return false;
    const hostname = parsed.hostname.toLowerCase();
    return ALLOWED_KOSHA_FILE_HOSTS.has(hostname);
  } catch {
    return false;
  }
}

export type AttachmentPreviewKind = 'pdf' | 'image' | 'download_only';

const PREVIEWABLE_IMAGE_EXTS = new Set(['PNG', 'JPG', 'JPEG', 'GIF', 'WEBP']);

export function classifyAttachmentPreviewType(
  fileName: string,
  fileExtension?: string
): AttachmentPreviewKind {
  const ext = (fileExtension || extractFileExtension(fileName)).toUpperCase();
  if (ext === 'PDF') return 'pdf';
  if (PREVIEWABLE_IMAGE_EXTS.has(ext)) return 'image';
  return 'download_only';
}

export function buildKoshaAttachmentProxyUrl(
  boardNo: string,
  attachmentIndex: number,
  options?: { download?: boolean }
): string {
  const base = `/api/safety-intel/accidents/${encodeURIComponent(
    boardNo
  )}/attachments/${Math.max(0, Math.floor(attachmentIndex))}/file`;
  return options?.download ? `${base}?download=1` : base;
}

const KOSHA_GUIDE_FIELD_LABELS: Record<string, string> = {
  A: '작업환경측정·분석',
  C: '건설안전',
  D: '시스템·설계안전',
  E: '전기안전',
  G: '안전일반',
  H: '산업보건',
  M: '기계안전',
  P: '화공·공정안전',
  W: '산업위생',
  X: '안전경영·리스크',
};

export function inferKoshaGuideFieldLabel(guideNo: string): string {
  const prefix = guideNo.trim().toUpperCase().match(/^([A-Z])(?:-|$)/)?.[1];
  if (prefix && KOSHA_GUIDE_FIELD_LABELS[prefix]) {
    return `KOSHA GUIDE · ${KOSHA_GUIDE_FIELD_LABELS[prefix]}`;
  }
  return 'KOSHA GUIDE';
}

export function isKoshaGuideCodeQuery(query: string): boolean {
  return /^[A-Za-z]-\d+(?:-\d+)?$/.test(query.trim());
}

export function buildKoshaGuideFileProxyUrl(
  guideNo: string,
  options?: { download?: boolean }
): string {
  const base = `/api/safety-intel/kosha-guide/${encodeURIComponent(
    guideNo.trim()
  )}/file`;
  return options?.download ? `${base}?download=1` : base;
}

const KOSHA_SMART_CATEGORY_LABEL_MAP: Record<string, string> = {
  '0': '전체',
  '1': '산업안전보건법',
  '2': '산업안전보건법 시행령',
  '3': '산업안전보건법 시행규칙',
  '4': '산업안전보건기준에 관한 규칙',
  '5': '고시·훈령·예규',
  '6': '안전보건 미디어',
  '7': 'KOSHA GUIDE',
  '8': '중대재해처벌법',
  '9': '중대재해처벌법 시행령',
  '11': '유해·위험작업 취업제한규칙',
};

export function getKoshaSmartCategoryLabel(code: string): string {
  const key = code.trim();
  return KOSHA_SMART_CATEGORY_LABEL_MAP[key] ?? '안전보건 법령·자료';
}

export function interpretWmoWeatherCode(code: number | null): string {
  if (code === null || !Number.isFinite(code)) return '관측 중';
  if (code === 0) return '맑음';
  if (code === 1 || code === 2) return '구름 조금';
  if (code === 3) return '흐림';
  if (code === 45 || code === 48) return '안개';
  if (code >= 51 && code <= 57) return '이슬비';
  if (code >= 61 && code <= 67) return '비';
  if (code >= 71 && code <= 77) return '눈';
  if (code >= 80 && code <= 82) return '소나기';
  if (code >= 85 && code <= 86) return '눈보라';
  if (code >= 95) return '뇌우·낙뢰';
  return '흐림';
}

export function interpretKmaPtyCode(pty: number | null): string {
  switch (pty) {
    case 0:
      return '맑음/강수없음';
    case 1:
      return '비';
    case 2:
      return '비/눈';
    case 3:
      return '눈';
    case 5:
      return '빗방울';
    case 6:
      return '빗방울·눈날림';
    case 7:
      return '눈날림';
    default:
      return '실황 관측 중';
  }
}

export function classifyAirQualityGrade(
  pm10: number | null,
  pm25: number | null
): { label: string; severity: SafetyAlertSeverity } {
  const pm10Val = pm10 ?? -1;
  const pm25Val = pm25 ?? -1;

  if (pm10Val >= 151 || pm25Val >= 76) {
    return { label: '매우나쁨', severity: 'danger' };
  }
  if (pm10Val >= 81 || pm25Val >= 36) {
    return { label: '나쁨', severity: 'warning' };
  }
  if (pm10Val >= 31 || pm25Val >= 16) {
    return { label: '보통', severity: 'normal' };
  }
  if (pm10Val >= 0 || pm25Val >= 0) {
    return { label: '좋음', severity: 'normal' };
  }
  return { label: '정보없음', severity: 'normal' };
}

/**
 * Evaluates Yeosu Expo field work safety alerts (Heatwave, Coldwave, Wind/Height/Diving,
 * Rain/Electrical, Fine Dust, and KMA Weather Warnings) based on Korean OSH Act standards.
 */
export function evaluateYeosuFieldAlerts(metrics: {
  temperatureC: number | null;
  apparentTemperatureC: number | null;
  windSpeedMs: number | null;
  windGustMs: number | null;
  precipitationMm: number | null;
  pm10: number | null;
  pm25: number | null;
  kmaWarnings?: string[];
}): FieldSafetyAlert[] {
  const alerts: FieldSafetyAlert[] = [];
  const feelTemp = metrics.apparentTemperatureC ?? metrics.temperatureC;

  // 1. KMA Official Weather Warnings
  if (metrics.kmaWarnings && metrics.kmaWarnings.length > 0) {
    alerts.push({
      id: 'alert-kma-special',
      category: 'special',
      severity: 'danger',
      title: '기상청 특보 발효 중',
      actionGuide:
        '여수 구역 기상특보 내용을 확인하고, 옥외·고소·해상(잠수) 작업 중지 여부를 즉시 검토하세요.',
      metricLabel: metrics.kmaWarnings.join(' · ').slice(0, 80),
    });
  }

  // 2. Heatwave (고용노동부 폭염 대응 4단계 기준: 체감온도 31/33/35/38℃)
  if (feelTemp !== null) {
    if (feelTemp >= 35) {
      alerts.push({
        id: 'alert-heat',
        category: 'heat',
        severity: 'danger',
        title: '폭염 경고·위험 단계 (체감온도 35℃ 이상)',
        actionGuide:
          '매시간 15분 이상 그늘 휴식을 부여하고, 14~17시 무더위 시간대 불가피한 작업 외 옥외작업을 중지하세요.',
        metricLabel: `체감 ${feelTemp.toFixed(1)}℃`,
      });
    } else if (feelTemp >= 33) {
      alerts.push({
        id: 'alert-heat',
        category: 'heat',
        severity: 'warning',
        title: '폭염 주의 단계 (체감온도 33℃ 이상)',
        actionGuide:
          '시원한 물·그늘·휴식(매시간 10~15분)을 제공하고, 작업 시간대 조정 및 온열질환 증상 수시 점검을 실시하세요.',
        metricLabel: `체감 ${feelTemp.toFixed(1)}℃`,
      });
    } else if (feelTemp >= 31) {
      alerts.push({
        id: 'alert-heat',
        category: 'heat',
        severity: 'caution',
        title: '폭염 관심 단계 (체감온도 31℃ 이상)',
        actionGuide:
          '식염 포도당·냉수 비치, 그늘막 점검 및 작업자 건강상태(어지럼증·두통)를 작업 전 TBM에서 확인하세요.',
        metricLabel: `체감 ${feelTemp.toFixed(1)}℃`,
      });
    } else if (feelTemp <= -12) {
      alerts.push({
        id: 'alert-cold',
        category: 'cold',
        severity: 'danger',
        title: '한파 경보 수준 (체감온도 -12℃ 이하)',
        actionGuide:
          '한랭질환 예방을 위해 방한복·방한장갑 지급, 따뜻한 휴게시설 확보 및 새벽·야간 옥외작업을 최소화하세요.',
        metricLabel: `체감 ${feelTemp.toFixed(1)}℃`,
      });
    } else if (feelTemp <= -3) {
      alerts.push({
        id: 'alert-cold',
        category: 'cold',
        severity: 'caution',
        title: '동절기 저온·결빙 주의',
        actionGuide:
          '박람회장 해안 데크·옥상 결빙 미끄럼을 사전 점검하고, 작업자 방한구 착용 및 따뜻한 휴식을 확보하세요.',
        metricLabel: `체감 ${feelTemp.toFixed(1)}℃`,
      });
    }
  }

  // 3. Wind / Gust (산안법 안전보건규칙 제37조·제383조: 순간풍속 10m/s 이상 고소·크레인 중지 기준)
  const effectiveWind = Math.max(
    metrics.windSpeedMs ?? 0,
    metrics.windGustMs ?? 0
  );
  if (metrics.windSpeedMs !== null || metrics.windGustMs !== null) {
    if (effectiveWind >= 10) {
      alerts.push({
        id: 'alert-wind',
        category: 'wind',
        severity: 'danger',
        title: '강풍 작업중지 권고 (풍속 10m/s 이상)',
        actionGuide:
          '타워크레인·고소작업대·비계·외벽 작업 및 해상 잠수작업을 즉시 중지하고 자재 비산 방지 결속을 점검하세요.',
        metricLabel: `풍속 ${(metrics.windSpeedMs ?? 0).toFixed(1)}m/s${
          metrics.windGustMs ? ` (돌풍 ${metrics.windGustMs.toFixed(1)}m/s)` : ''
        }`,
      });
    } else if (effectiveWind >= 7) {
      alerts.push({
        id: 'alert-wind',
        category: 'wind',
        severity: 'caution',
        title: '해안 강풍 주의 (풍속 7m/s 이상)',
        actionGuide:
          '여수 해안 특성상 돌풍이 발생할 수 있으므로 고소작업대·가설물 고정 상태와 현수막·자재 낙하 위험을 점검하세요.',
        metricLabel: `풍속 ${(metrics.windSpeedMs ?? 0).toFixed(1)}m/s`,
      });
    }
  }

  // 4. Precipitation (우천 시 감전·미끄럼·고소작업 주의)
  if (metrics.precipitationMm !== null && metrics.precipitationMm >= 10) {
    alerts.push({
      id: 'alert-rain',
      category: 'rain',
      severity: 'danger',
      title: '호우·강우 작업중지 검토 (시간당 10mm 이상)',
      actionGuide:
        '옥외 전기·용접·고소작업 및 밀폐공간(배수로·집수정) 침수 위험 작업을 즉시 중단하고 누전차단기를 점검하세요.',
      metricLabel: `강수 ${metrics.precipitationMm.toFixed(1)}mm/h`,
    });
  } else if (metrics.precipitationMm !== null && metrics.precipitationMm > 0) {
    alerts.push({
      id: 'alert-rain',
      category: 'rain',
      severity: 'caution',
      title: '우천 감전·미끄럼 주의',
      actionGuide:
        '이동식 전동공구·용접기 방수 및 누전차단기 작동 여부를 확인하고 미끄럼 방지 안전화를 착용하세요.',
      metricLabel: `강수 ${metrics.precipitationMm.toFixed(1)}mm/h`,
    });
  }

  // 5. Fine Dust (PM10 / PM2.5)
  const airGrade = classifyAirQualityGrade(metrics.pm10, metrics.pm25);
  if (airGrade.severity === 'danger' || airGrade.severity === 'warning') {
    alerts.push({
      id: 'alert-air',
      category: 'air',
      severity: airGrade.severity,
      title: `미세먼지 ${airGrade.label} 단계`,
      actionGuide:
        '옥외 작업자에게 KF80·KF94 이상 방진·보건용 마스크를 지급하고, 민감군(호흡기·심혈관 질환자)의 중노동 작업을 조정하세요.',
      metricLabel: `PM10 ${metrics.pm10 ?? '-'} / PM2.5 ${metrics.pm25 ?? '-'} ㎍/㎥`,
    });
  }

  if (alerts.length === 0) {
    alerts.push({
      id: 'alert-normal',
      category: 'special',
      severity: 'normal',
      title: '현재 여수 현장 기상·대기 상태 양호',
      actionGuide:
        '특이 기상 경보는 없으나, 작업 전 TBM 및 개인보호구 착용 점검 등 기본 안전수칙을 준수해 주세요.',
      metricLabel: '정상 작업 가능',
    });
  }

  return alerts;
}

/**
 * Lightweight XML tag value extractor for Korean data.go.kr APIs that sometimes return XML.
 */
export function extractXmlItems(xml: string, itemTag = 'item'): Record<string, string>[] {
  const results: Record<string, string>[] = [];
  const itemRegex = new RegExp(`<${itemTag}[^>]*>([\\s\\S]*?)<\\/${itemTag}>`, 'gi');
  let match: RegExpExecArray | null;
  while ((match = itemRegex.exec(xml)) !== null) {
    const inner = match[1];
    const obj: Record<string, string> = {};
    const fieldRegex = /<([a-zA-Z0-9_:-]+)>([\s\S]*?)<\/\1>/g;
    let fMatch: RegExpExecArray | null;
    while ((fMatch = fieldRegex.exec(inner)) !== null) {
      obj[fMatch[1]] = stripHtmlTags(fMatch[2]);
    }
    if (Object.keys(obj).length > 0) {
      results.push(obj);
    }
  }
  return results;
}

export function extractXmlTotalCount(xml: string): number {
  const match = xml.match(/<totalCount>\s*(\d+)\s*<\/totalCount>/i);
  return match ? Number(match[1]) : 0;
}

function getStringField(
  obj: Record<string, unknown>,
  keys: string[]
): string {
  const lowerMap = new Map<string, unknown>();
  for (const [k, v] of Object.entries(obj)) {
    lowerMap.set(k.toLowerCase(), v);
  }
  for (const key of keys) {
    const val = obj[key] ?? lowerMap.get(key.toLowerCase());
    if (typeof val === 'string' && val.trim().length > 0) {
      return stripHtmlTags(val);
    }
    if (typeof val === 'number' && Number.isFinite(val)) {
      return String(val);
    }
  }
  return '';
}

function extractDateFromAccidentSummary(summary: string): string {
  const match = summary.match(/(20\d{2})\s*\.\s*(\d{1,2})\s*\.\s*(\d{1,2}|00|\.+)?/);
  if (!match) return '';
  const year = match[1];
  const month = match[2].padStart(2, '0');
  const dayRaw = (match[3] ?? '').replace(/\./g, '').trim();
  if (dayRaw && dayRaw !== '00' && /^\d{1,2}$/.test(dayRaw)) {
    return `${year}-${month}-${dayRaw.padStart(2, '0')}`;
  }
  return `${year}-${month}`;
}

function deriveTitleFromSummary(summary: string, fallbackIndex: number): string {
  if (!summary) return `국내 재해사례 #${fallbackIndex + 1}`;
  const stripped = summary
    .replace(
      /^20\d{2}\s*\.\s*\d{1,2}\s*\.\s*(?:\d{1,2}|00)?\.?\s*(?:\([월화수목금토일]\))?\s*(?:\d{1,2}\s*[:시]\s*\d{1,2}\s*분?경?)?\s*/i,
      ''
    )
    .trim();
  const base = stripped || summary;
  return base.length > 72 ? `${base.slice(0, 72).trim()}…` : base;
}

function extractItemsArrayFromDataGoKrJson(raw: unknown): {
  items: Record<string, unknown>[];
  totalCount: number;
} {
  if (!raw || typeof raw !== 'object') {
    return { items: [], totalCount: 0 };
  }
  const root = raw as Record<string, unknown>;
  const response = (root.response ?? root) as Record<string, unknown>;
  const body = (response.body ?? response) as Record<string, unknown>;
  const totalCount = Number(body.totalCount ?? root.totalCount ?? 0) || 0;

  let itemsNode: unknown = body.items ?? body.data ?? root.items ?? root.data;
  if (itemsNode && typeof itemsNode === 'object' && !Array.isArray(itemsNode)) {
    itemsNode = (itemsNode as Record<string, unknown>).item ?? itemsNode;
  }

  if (Array.isArray(itemsNode)) {
    return {
      items: itemsNode.filter(
        (x): x is Record<string, unknown> => Boolean(x && typeof x === 'object')
      ),
      totalCount: totalCount || itemsNode.length,
    };
  }
  if (itemsNode && typeof itemsNode === 'object') {
    return {
      items: [itemsNode as Record<string, unknown>],
      totalCount: totalCount || 1,
    };
  }
  return { items: [], totalCount };
}

export function parseKoshaAccidentsPayload(
  rawText: string
): { items: KoshaAccidentCase[]; totalCount: number } {
  const trimmed = rawText.trim();
  let rawItems: Record<string, unknown>[] = [];
  let totalCount = 0;

  if (trimmed.startsWith('<')) {
    rawItems = extractXmlItems(trimmed, 'item');
    totalCount = extractXmlTotalCount(trimmed) || rawItems.length;
  } else {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      const extracted = extractItemsArrayFromDataGoKrJson(parsed);
      rawItems = extracted.items;
      totalCount = extracted.totalCount;
    } catch {
      return { items: [], totalCount: 0 };
    }
  }

  const items: KoshaAccidentCase[] = rawItems.map((row, idx) => {
    const summary = getStringField(row, [
      'content',
      'contents',
      'cn',
      'summary',
      'outline',
      'accidentOutline',
      'dc',
    ]);
    const rawTitle = getStringField(row, [
      'title',
      'keyword',
      'subject',
      'sj',
      'boardTitle',
      'board_title',
      'medTitle',
      'accTitle',
      'caseTitle',
      'nttSj',
      'bbsSj',
      'name',
    ]);
    const title = rawTitle || deriveTitleFromSummary(summary, idx);
    const industry =
      getStringField(row, ['business', 'induty', 'category', 'upjong', 'boardNm']) ||
      '국내 재해사례';
    const publishedDate =
      getStringField(row, [
        'regDt',
        'regDate',
        'reg_dt',
        'registDe',
        'frstRegisterPnttm',
        'date',
        'occrDe',
        'createDate',
        'wdate',
      ]) || extractDateFromAccidentSummary(summary);
    const cause = getStringField(row, ['cause', 'occrCause', 'accidentCause']);
    const prevention = getStringField(row, [
      'prevention',
      'preventMeasure',
      'countermeasure',
    ]);
    const detailUrl = sanitizeHttpUrl(
      getStringField(row, [
        'url',
        'link',
        'detailUrl',
        'boardUrl',
        'filepath',
        'filePath',
        'fileUrl',
        'atchFileUrl',
      ])
    );

    const boardNo = getStringField(row, [
      'boardno',
      'boardNo',
      'board_no',
      'seq',
      'id',
      'no',
    ]);
    const rawAttachCount = Number(
      getStringField(row, ['atcflcnt', 'atchFileCnt', 'attachCount', 'fileCnt'])
    );
    const attachmentCount =
      Number.isFinite(rawAttachCount) && rawAttachCount > 0
        ? Math.floor(rawAttachCount)
        : 0;

    return {
      id: boardNo || `kosha-case-${idx + 1}`,
      boardNo,
      attachmentCount,
      title,
      industry,
      publishedDate,
      summary,
      cause,
      prevention,
      detailUrl,
    };
  });

  return { items, totalCount };
}

export function parseKoshaAttachmentsPayload(
  rawText: string,
  fallbackBoardNo = ''
): { items: KoshaAccidentAttachment[]; totalCount: number } {
  const trimmed = rawText.trim();
  let rawItems: Record<string, unknown>[] = [];
  let totalCount = 0;

  if (trimmed.startsWith('<')) {
    rawItems = extractXmlItems(trimmed, 'item');
    totalCount = extractXmlTotalCount(trimmed) || rawItems.length;
  } else {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      const extracted = extractItemsArrayFromDataGoKrJson(parsed);
      rawItems = extracted.items;
      totalCount = extracted.totalCount;
    } catch {
      return { items: [], totalCount: 0 };
    }
  }

  const items: KoshaAccidentAttachment[] = [];
  for (let idx = 0; idx < rawItems.length; idx += 1) {
    const row = rawItems[idx];
    const boardNo =
      getStringField(row, ['boardno', 'boardNo', 'board_no']) || fallbackBoardNo;
    const rawPath = getStringField(row, [
      'filepath',
      'filePath',
      'fileUrl',
      'atchFileUrl',
      'downloadUrl',
      'url',
    ]);
    const fileUrl = sanitizeKoshaAttachmentUrl(rawPath);
    const fileName =
      getStringField(row, [
        'filenm',
        'fileNm',
        'fileName',
        'atchFileNm',
        'orignlFileNm',
        'name',
      ]) || (fileUrl ? `첨부파일 #${idx + 1}` : '');

    if (!fileName && !fileUrl) continue;

    items.push({
      id: `${boardNo || 'attach'}-${idx + 1}`,
      boardNo,
      fileName,
      fileUrl,
      fileExtension: extractFileExtension(fileName),
    });
  }

  return {
    items,
    totalCount: totalCount > 0 ? totalCount : items.length,
  };
}

export function parseKoshaLawSearchPayload(
  rawText: string
): { items: KoshaLawSearchItem[]; totalCount: number } {
  const trimmed = rawText.trim();
  let rawItems: Record<string, unknown>[] = [];
  let totalCount = 0;

  if (trimmed.startsWith('<')) {
    rawItems = extractXmlItems(trimmed, 'item');
    totalCount = extractXmlTotalCount(trimmed) || rawItems.length;
  } else {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      const extracted = extractItemsArrayFromDataGoKrJson(parsed);
      rawItems = extracted.items;
      totalCount = extracted.totalCount;
    } catch {
      return { items: [], totalCount: 0 };
    }
  }

  const items: KoshaLawSearchItem[] = rawItems.map((row, idx) => {
    const guideNo = getStringField(row, [
      'techGdlnNo',
      'tech_gdln_no',
      'guideNo',
      'joNo',
    ]);
    const title =
      getStringField(row, [
        'techGdlnNm',
        'tech_gdln_nm',
        'title',
        'lawNm',
        'docTitle',
        'sj',
        'joTitle',
        'name',
      ]) || `KOSHA GUIDE #${idx + 1}`;
    const publishedDate = getStringField(row, [
      'techGdlnOfancYmd',
      'ofancYmd',
      'regDt',
      'pubDate',
    ]);
    const category =
      getStringField(row, ['category', 'cateNm', 'lawType', 'gubun', 'typeNm']) ||
      (guideNo ? inferKoshaGuideFieldLabel(guideNo) : 'KOSHA GUIDE');
    const lawName = getStringField(row, [
      'techGdlnNm',
      'lawNm',
      'lawName',
      'mstNm',
      'sourceNm',
    ]);
    const articleTitle =
      guideNo ||
      getStringField(row, ['joNo', 'joTitle', 'article', 'clause']);
    const snippet = getStringField(row, [
      'content',
      'highlight',
      'summary',
      'cn',
      'joContent',
      'desc',
    ]);
    const detailUrl = sanitizeKoshaAttachmentUrl(
      getStringField(row, [
        'fileDownloadUrl',
        'file_download_url',
        'url',
        'link',
        'detailUrl',
        'lawUrl',
      ])
    );

    return {
      id:
        guideNo ||
        getStringField(row, ['id', 'docId', 'seq', 'lawId']) ||
        `kosha-guide-${idx + 1}`,
      guideNo,
      category,
      title,
      lawName: lawName || title,
      articleTitle,
      publishedDate,
      snippet,
      detailUrl,
    };
  });

  return { items, totalCount };
}

function stripSmartContentPreservingNewlines(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function parseKoshaSmartSearchPayload(
  rawText: string,
  requestedCategory = '0'
): {
  items: KoshaSmartSearchItem[];
  totalCount: number;
  categoryCounts: Record<string, number>;
  associatedWords: string[];
} {
  const trimmed = rawText.trim();
  const categoryCounts: Record<string, number> = {};
  let associatedWords: string[] = [];
  let rawItems: Record<string, unknown>[] = [];
  let totalCount = 0;

  if (trimmed.startsWith('<')) {
    rawItems = extractXmlItems(trimmed, 'item');
    totalCount = extractXmlTotalCount(trimmed) || rawItems.length;
  } else {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      const response = (parsed.response ?? parsed) as Record<string, unknown>;
      const body = (response.body ?? response) as Record<string, unknown>;

      totalCount = Number(body.totalCount ?? 0) || 0;

      const rawCounts = body.categorycount;
      if (rawCounts && typeof rawCounts === 'object' && !Array.isArray(rawCounts)) {
        for (const [k, v] of Object.entries(rawCounts as Record<string, unknown>)) {
          const n = Number(v);
          if (Number.isFinite(n) && n >= 0) {
            categoryCounts[k] = Math.floor(n);
          }
        }
      }

      const rawAssoc = body.associated_word;
      if (Array.isArray(rawAssoc)) {
        associatedWords = rawAssoc
          .map((w) => stripHtmlTags(String(w ?? '')))
          .filter((w) => w.length > 0)
          .slice(0, 10);
      } else if (typeof rawAssoc === 'string' && rawAssoc.trim()) {
        associatedWords = rawAssoc
          .split(/[,\s]+/)
          .map((w) => stripHtmlTags(w))
          .filter((w) => w.length > 0)
          .slice(0, 10);
      }

      const extracted = extractItemsArrayFromDataGoKrJson(parsed);
      const rawMedia = Array.isArray(body.total_media)
        ? body.total_media.filter(
            (x): x is Record<string, unknown> => Boolean(x && typeof x === 'object')
          )
        : [];

      if (requestedCategory === '6') {
        rawItems = extracted.items.length > 0 ? extracted.items : rawMedia;
      } else {
        rawItems = extracted.items.length > 0 ? extracted.items : rawMedia;
      }
      if (totalCount === 0) {
        totalCount = extracted.totalCount || rawItems.length;
      }
    } catch {
      return { items: [], totalCount: 0, categoryCounts: {}, associatedWords: [] };
    }
  }

  const items: KoshaSmartSearchItem[] = rawItems.map((row, idx) => {
    const categoryCode =
      getStringField(row, ['category', 'cateCode']) || requestedCategory || '0';
    const title =
      getStringField(row, ['title', 'sj', 'docTitle', 'lawNm']) ||
      `검색 결과 #${idx + 1}`;
    const rawContent =
      typeof row.content === 'string' && row.content.trim()
        ? row.content
        : typeof row.highlight_content === 'string'
        ? row.highlight_content
        : '';
    const content = stripSmartContentPreservingNewlines(rawContent);
    const keyword = getStringField(row, ['keyword']);
    const mediaStyle = getStringField(row, ['media_style', 'mediaStyle']);
    const fileUrl = sanitizeKoshaAttachmentUrl(
      getStringField(row, ['filepath', 'filePath', 'url', 'link'])
    );
    const rawScore = Number(row.score);
    const score = Number.isFinite(rawScore) ? rawScore : null;

    return {
      id:
        getStringField(row, ['doc_id', 'docId', 'id']) ||
        `smart-law-${categoryCode}-${idx + 1}`,
      categoryCode,
      categoryLabel: getKoshaSmartCategoryLabel(categoryCode),
      title,
      content,
      keyword,
      mediaStyle,
      fileUrl,
      score,
    };
  });

  return {
    items,
    totalCount: totalCount > 0 ? totalCount : items.length,
    categoryCounts,
    associatedWords,
  };
}

export function parseKosisStatsPayload(raw: unknown): KosisAccidentStatRow[] {
  if (!Array.isArray(raw)) return [];
  const rows: KosisAccidentStatRow[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    const rawValue = String(r.DT ?? '').replace(/,/g, '').trim();
    const numericValue = Number(rawValue);
    if (!Number.isFinite(numericValue)) continue;

    const period = stripHtmlTags(String(r.PRD_DE ?? ''));
    const category =
      stripHtmlTags(String(r.C1_NM ?? r.C2_NM ?? '전체')) || '전체';
    const itemName = stripHtmlTags(String(r.ITM_NM ?? '재해자수')) || '재해자수';
    const unit = stripHtmlTags(String(r.UNIT_NM ?? '명')) || '명';

    if (!period) continue;
    rows.push({
      period,
      category,
      itemName,
      value: numericValue,
      unit,
    });
  }

  return rows;
}

const PREFERRED_KOSIS_METRICS = [
  '재해자수',
  '사망자수',
  '재해율',
  '사망만인율',
  '근로자수',
  '사업장수',
] as const;

const TOTAL_CATEGORY_NAMES = new Set(['총계', '전체', '합계', '계']);

export interface KosisSummaryData {
  periods: string[];
  latestPeriod: string | null;
  availableMetrics: string[];
  headlineMetrics: KosisAccidentStatRow[];
}

export function summarizeKosisStats(rows: KosisAccidentStatRow[]): KosisSummaryData {
  const periodSet = new Set<string>();
  const metricSet = new Set<string>();

  for (const row of rows) {
    if (row.period) periodSet.add(row.period);
    if (row.itemName) metricSet.add(row.itemName);
  }

  const periods = Array.from(periodSet).sort((a, b) => b.localeCompare(a));
  const latestPeriod = periods[0] ?? null;

  const preferredPresent = PREFERRED_KOSIS_METRICS.filter((m) => metricSet.has(m));
  const remainingMetrics = Array.from(metricSet).filter(
    (m) => !(PREFERRED_KOSIS_METRICS as readonly string[]).includes(m)
  );
  const availableMetrics = [...preferredPresent, ...remainingMetrics];

  const headlineMetrics: KosisAccidentStatRow[] = [];
  if (latestPeriod) {
    const headlineOrder = ['재해자수', '사망자수', '재해율', '사망만인율'];
    for (const metric of headlineOrder) {
      const found = rows.find(
        (r) =>
          r.period === latestPeriod &&
          r.itemName === metric &&
          TOTAL_CATEGORY_NAMES.has(r.category)
      );
      if (found) headlineMetrics.push(found);
    }
  }

  return {
    periods,
    latestPeriod,
    availableMetrics,
    headlineMetrics,
  };
}

export function getKosisYearlyTrend(
  rows: KosisAccidentStatRow[],
  itemName: string
): KosisAccidentStatRow[] {
  return rows
    .filter((r) => r.itemName === itemName && TOTAL_CATEGORY_NAMES.has(r.category))
    .sort((a, b) => a.period.localeCompare(b.period));
}

export function getKosisIndustryRanking(
  rows: KosisAccidentStatRow[],
  itemName: string,
  period: string,
  limit = 10
): KosisAccidentStatRow[] {
  return rows
    .filter(
      (r) =>
        r.itemName === itemName &&
        r.period === period &&
        !TOTAL_CATEGORY_NAMES.has(r.category) &&
        r.value > 0
    )
    .sort((a, b) => b.value - a.value)
    .slice(0, limit);
}
