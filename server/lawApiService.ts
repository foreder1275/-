import {
  detectLawRevisionStatus,
  getMonitoredLawById,
  getTodayKstYmd,
  MONITORED_LAWS,
  parseLawDetailResponse,
  parseLawSearchResponse,
  stripMarkupText,
  summarizeLawSyncStatuses,
  type LawRevisionDetailResponse,
  type LawSyncItem,
  type LawSyncStatusResponse,
  type MonitoredLawConfig,
  type RemoteLawSummary,
} from '../src/utils/lawSyncLogic.ts';

const LAW_SEARCH_ENDPOINT = 'https://www.law.go.kr/DRF/lawSearch.do';
const LAW_SERVICE_ENDPOINT = 'https://www.law.go.kr/DRF/lawService.do';
const FETCH_TIMEOUT_MS = 8000;
const STATUS_CACHE_TTL_MS = 30 * 60 * 1000;
const DETAIL_CACHE_TTL_MS = 30 * 60 * 1000;
const FORCE_REFRESH_COOLDOWN_MS = 15 * 1000;
const CONCURRENCY_LIMIT = 6;

interface CachedStatusEntry {
  data: LawSyncStatusResponse;
  expiresAt: number;
  lastRefreshAt: number;
}

interface CachedDetailEntry {
  data: LawRevisionDetailResponse;
  expiresAt: number;
}

let statusCache: CachedStatusEntry | null = null;
const detailCache = new Map<string, CachedDetailEntry>();

function getConfiguredOcKey(): string {
  const raw = process.env.LAW_GO_KR_OC;
  if (!raw) return '';
  const trimmed = raw.trim();
  // Ignore obvious placeholder values from .env.example
  if (
    !trimmed ||
    trimmed === 'MY_LAW_GO_KR_OC' ||
    trimmed.toUpperCase().startsWith('YOUR_')
  ) {
    return '';
  }
  return trimmed;
}

async function fetchLawGoKrJson(
  endpoint: typeof LAW_SEARCH_ENDPOINT | typeof LAW_SERVICE_ENDPOINT,
  params: Record<string, string>,
  timeoutMs: number = FETCH_TIMEOUT_MS
): Promise<unknown | null> {
  const url = new URL(endpoint);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        Accept: 'application/json, text/plain;q=0.9',
        'User-Agent': 'YEMC-Safety-Manual/1.0',
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      return null;
    }

    const text = await response.text();
    if (!text || text.trim().startsWith('<')) {
      return null;
    }

    return JSON.parse(text) as unknown;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function querySingleLawSummary(
  config: MonitoredLawConfig,
  ocKey: string
): Promise<RemoteLawSummary | null> {
  const params: Record<string, string> = {
    OC: ocKey,
    target: config.target,
    type: 'JSON',
    query: config.searchQuery,
    display: '20',
  };

  // Include both 시행예정(2) and 현행(3) for statutes so upcoming amendments are detected immediately
  if (config.target === 'law') {
    params.nw = '2,3';
  }

  const json = await fetchLawGoKrJson(LAW_SEARCH_ENDPOINT, params);

  if (!json) return null;
  return parseLawSearchResponse(config, json);
}

function buildBaselineItem(
  config: MonitoredLawConfig,
  configured: boolean,
  remote: RemoteLawSummary | null,
  checkedAt: string,
  todayYmd: string
): LawSyncItem {
  const detection = detectLawRevisionStatus({
    configured,
    baseline: {
      promulgationNo: config.baselinePromulgationNo,
      effectiveDate: config.baselineEffectiveDate,
    },
    remote,
    todayYmd,
  });

  return {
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
    remote,
    status: detection.status,
    statusMessage: detection.statusMessage,
    officialWebUrl: remote?.detailWebUrl ?? config.officialWebUrl,
    checkedAt,
  };
}

async function runWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  async function runWorker(): Promise<void> {
    while (nextIndex < items.length) {
      const current = nextIndex;
      nextIndex += 1;
      results[current] = await worker(items[current]);
    }
  }

  const workers = Array.from(
    { length: Math.min(limit, items.length) },
    () => runWorker()
  );
  await Promise.all(workers);
  return results;
}

export async function getLawSyncStatus(
  forceRefresh = false
): Promise<LawSyncStatusResponse> {
  const now = Date.now();
  const checkedAt = new Date(now).toISOString();
  const todayYmd = getTodayKstYmd(new Date(now));
  const ocKey = getConfiguredOcKey();

  if (!ocKey) {
    const items = MONITORED_LAWS.map((config) =>
      buildBaselineItem(config, false, null, checkedAt, todayYmd)
    );
    return {
      configured: false,
      source: 'baseline_only',
      syncedAt: checkedAt,
      cached: false,
      nextRefreshAllowedAt: null,
      setupMessage: `법제처 국가법령정보센터 Open API 인증키(LAW_GO_KR_OC)가 서버에 설정되면 도급·용역·건설공사 관계 법령 ${MONITORED_LAWS.length}종의 개정·시행예정 여부가 실시간으로 감지됩니다.`,
      summary: summarizeLawSyncStatuses(items),
      items,
    };
  }

  if (statusCache) {
    const withinTtl = now < statusCache.expiresAt;
    const withinCooldown =
      now - statusCache.lastRefreshAt < FORCE_REFRESH_COOLDOWN_MS;
    if ((!forceRefresh && withinTtl) || (forceRefresh && withinCooldown)) {
      return {
        ...statusCache.data,
        cached: true,
        nextRefreshAllowedAt: new Date(
          statusCache.lastRefreshAt + FORCE_REFRESH_COOLDOWN_MS
        ).toISOString(),
      };
    }
  }

  const items = await runWithConcurrency(
    MONITORED_LAWS,
    CONCURRENCY_LIMIT,
    async (config) => {
      const remote = await querySingleLawSummary(config, ocKey);
      return buildBaselineItem(config, true, remote, checkedAt, todayYmd);
    }
  );

  const response: LawSyncStatusResponse = {
    configured: true,
    source: 'law_go_kr',
    syncedAt: checkedAt,
    cached: false,
    nextRefreshAllowedAt: new Date(now + FORCE_REFRESH_COOLDOWN_MS).toISOString(),
    setupMessage: null,
    summary: summarizeLawSyncStatuses(items),
    items,
  };

  statusCache = {
    data: response,
    expiresAt: now + STATUS_CACHE_TTL_MS,
    lastRefreshAt: now,
  };

  return response;
}

function extractOldAndNewSummary(rawJson: unknown): string | null {
  if (!rawJson || typeof rawJson !== 'object') return null;
  const root = rawJson as Record<string, unknown>;
  const container = (root.OldAndNewService ?? root.신구법 ?? root) as Record<
    string,
    unknown
  >;

  const newList = (container.신조문목록 as Record<string, unknown> | undefined)
    ?.조문;
  if (newList) {
    const items = Array.isArray(newList) ? newList : [newList];
    const snippets = items
      .map((entry) => {
        if (typeof entry === 'string') return stripMarkupText(entry, 240);
        if (entry && typeof entry === 'object') {
          const content = (entry as Record<string, unknown>).content;
          return stripMarkupText(content, 240);
        }
        return '';
      })
      .filter((text) => Boolean(text) && !text.includes('(현행과 같음)'))
      .slice(0, 4);

    if (snippets.length > 0) {
      return stripMarkupText(snippets.join('\n\n'), 800) || null;
    }
  }

  const oldPart = container.구조문 ?? container.현행조문;
  const newPart = container.신조문 ?? container.개정조문;
  if (!oldPart && !newPart) return null;

  const newText = stripMarkupText(
    typeof newPart === 'string' ? newPart : JSON.stringify(newPart),
    600
  );
  return newText || null;
}

export async function getLawRevisionDetail(
  lawId: string
): Promise<LawRevisionDetailResponse | null> {
  const config = getMonitoredLawById(lawId);
  if (!config) return null;

  const now = Date.now();
  const fetchedAt = new Date(now).toISOString();
  const todayYmd = getTodayKstYmd(new Date(now));
  const ocKey = getConfiguredOcKey();

  if (!ocKey) {
    const baselineItem = buildBaselineItem(
      config,
      false,
      null,
      fetchedAt,
      todayYmd
    );
    return {
      configured: false,
      lawId: config.lawId,
      title: config.title,
      target: config.target,
      contractScopes: config.contractScopes,
      contractRelevanceNote: config.contractRelevanceNote,
      status: baselineItem.status,
      statusMessage: baselineItem.statusMessage,
      baseline: baselineItem.baseline,
      remote: null,
      officialWebUrl: config.officialWebUrl,
      revisionReason: null,
      revisionSummary: null,
      oldAndNewSummary: null,
      keyArticles: [],
      fetchedAt,
    };
  }

  const cached = detailCache.get(lawId);
  if (cached && now < cached.expiresAt) {
    return cached.data;
  }

  const cachedStatusItem = statusCache?.data.items.find(
    (item) => item.lawId === lawId
  );
  const remote =
    cachedStatusItem?.remote ?? (await querySingleLawSummary(config, ocKey));
  const item = buildBaselineItem(config, true, remote, fetchedAt, todayYmd);

  let revisionReason: string | null = null;
  let revisionSummary: string | null = null;
  let oldAndNewSummary: string | null = null;
  let keyArticles: LawRevisionDetailResponse['keyArticles'] = [];
  let errorMessage: string | undefined;

  if (remote?.mst) {
    const detailParams: Record<string, string> = {
      OC: ocKey,
      target: config.target,
      type: 'JSON',
      ...(config.target === 'admrul'
        ? { ID: remote.mst }
        : { MST: remote.mst }),
    };

    const detailJson = await fetchLawGoKrJson(
      LAW_SERVICE_ENDPOINT,
      detailParams
    );

    if (detailJson) {
      const parsed = parseLawDetailResponse(config.target, detailJson);
      revisionReason = parsed.revisionReason;
      revisionSummary = parsed.revisionSummary;
      keyArticles = parsed.keyArticles;
    } else {
      errorMessage =
        '법제처 상세 본문 조회에 일시적 지연이 발생했습니다. 아래 국가법령정보센터 원문 링크에서 바로 확인하실 수 있습니다.';
    }

    if (config.target === 'law' && (item.status === 'amended' || item.status === 'upcoming')) {
      const oldNewJson = await fetchLawGoKrJson(
        LAW_SERVICE_ENDPOINT,
        {
          OC: ocKey,
          target: 'oldAndNew',
          MST: remote.mst,
          type: 'JSON',
        },
        5000
      );
      if (oldNewJson) {
        oldAndNewSummary = extractOldAndNewSummary(oldNewJson);
      }
    }
  } else {
    errorMessage =
      '법제처 최신 법령 일련번호(MST)를 확인하지 못했습니다. 국가법령정보센터 원문 링크에서 직접 확인해 주세요.';
  }

  const response: LawRevisionDetailResponse = {
    configured: true,
    lawId: config.lawId,
    title: config.title,
    target: config.target,
    contractScopes: config.contractScopes,
    contractRelevanceNote: config.contractRelevanceNote,
    status: item.status,
    statusMessage: item.statusMessage,
    baseline: item.baseline,
    remote,
    officialWebUrl: item.officialWebUrl,
    revisionReason,
    revisionSummary,
    oldAndNewSummary,
    keyArticles,
    fetchedAt,
    ...(errorMessage ? { errorMessage } : {}),
  };

  detailCache.set(lawId, {
    data: response,
    expiresAt: now + DETAIL_CACHE_TTL_MS,
  });

  return response;
}
