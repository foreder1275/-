import {
  getMonitoredLawById,
  MONITORED_LAWS,
  summarizeLawSyncStatuses,
  type LawRevisionDetailResponse,
  type LawSyncItem,
  type LawSyncStatusResponse,
} from '../utils/lawSyncLogic';

function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL;
  if (typeof configured === 'string' && configured.trim()) {
    return configured.trim().replace(/\/+$/, '');
  }
  return '';
}

export function buildOfflineLawSyncFallback(): LawSyncStatusResponse {
  const now = new Date().toISOString();
  const items: LawSyncItem[] = MONITORED_LAWS.map((config) => ({
    lawId: config.lawId,
    title: config.title,
    target: config.target,
    contractScopes: config.contractScopes,
    contractRelevanceNote: config.contractRelevanceNote,
    baseline: {
      docCode: config.baselineDocCode,
      promulgationNo: config.baselinePromulgationNo,
      effectiveDate: config.baselineEffectiveDate,
      displayDate: config.baselineDisplayDate,
    },
    remote: null,
    status: 'unconfigured',
    statusMessage: '서버 연결을 확인할 수 없어 앱 등록 기준을 표시합니다.',
    officialWebUrl: config.officialWebUrl,
    checkedAt: now,
  }));

  return {
    configured: false,
    source: 'baseline_only',
    syncedAt: now,
    cached: false,
    nextRefreshAllowedAt: null,
    setupMessage:
      '현재 오프라인이거나 법령 연동 서버에 연결할 수 없어 앱에 등록된 법령 기준을 표시합니다.',
    summary: summarizeLawSyncStatuses(items),
    items,
  };
}

export function buildOfflineLawDetailFallback(
  lawId: string
): LawRevisionDetailResponse | null {
  const config = getMonitoredLawById(lawId);
  if (!config) return null;
  const now = new Date().toISOString();

  return {
    configured: false,
    lawId: config.lawId,
    title: config.title,
    target: config.target,
    contractScopes: config.contractScopes,
    contractRelevanceNote: config.contractRelevanceNote,
    status: 'unconfigured',
    statusMessage: '서버 연결을 확인할 수 없어 앱 등록 기준을 표시합니다.',
    baseline: {
      docCode: config.baselineDocCode,
      promulgationNo: config.baselinePromulgationNo,
      effectiveDate: config.baselineEffectiveDate,
      displayDate: config.baselineDisplayDate,
    },
    remote: null,
    officialWebUrl: config.officialWebUrl,
    revisionReason: null,
    revisionSummary: null,
    oldAndNewSummary: null,
    keyArticles: [],
    fetchedAt: now,
    errorMessage:
      '법령 연동 서버에 연결할 수 없습니다. 아래 국가법령정보센터 원문 링크에서 최신 개정 현황을 직접 확인하실 수 있습니다.',
  };
}

export async function fetchLawSyncStatus(
  forceRefresh = false,
  signal?: AbortSignal
): Promise<{ data: LawSyncStatusResponse; offline: boolean }> {
  const base = getApiBaseUrl();
  const query = forceRefresh ? '?refresh=1' : '';
  const url = `${base}/api/laws/status${query}`;

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal,
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      throw new Error('Unexpected non-JSON response');
    }
    const data = (await response.json()) as LawSyncStatusResponse;
    return { data, offline: false };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw err;
    }
    return { data: buildOfflineLawSyncFallback(), offline: true };
  }
}

export async function fetchLawRevisionDetail(
  lawId: string,
  signal?: AbortSignal
): Promise<{ data: LawRevisionDetailResponse | null; offline: boolean }> {
  const base = getApiBaseUrl();
  const url = `${base}/api/laws/${encodeURIComponent(lawId)}/detail`;

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal,
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      throw new Error('Unexpected non-JSON response');
    }
    const data = (await response.json()) as LawRevisionDetailResponse;
    return { data, offline: false };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw err;
    }
    return { data: buildOfflineLawDetailFallback(lawId), offline: true };
  }
}
