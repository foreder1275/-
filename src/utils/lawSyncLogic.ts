export type LawApiTarget = 'law' | 'admrul' | 'ordin';

export type ContractScopeTag = '도급' | '용역' | '건설공사' | '위험물';

export type LawRevisionStatus =
  | 'up_to_date'
  | 'amended'
  | 'upcoming'
  | 'unconfigured'
  | 'error';

export interface MonitoredLawConfig {
  lawId: string;
  title: string;
  target: LawApiTarget;
  searchQuery: string;
  baselineDocCode: string;
  baselinePromulgationNo: string;
  baselineEffectiveDate: string; // YYYYMMDD
  baselineDisplayDate: string; // YYYY.MM.DD.
  contractScopes: ContractScopeTag[];
  contractRelevanceNote: string;
  officialWebUrl: string;
}

export interface RemoteLawSummary {
  mst: string | null;
  lawIdCode: string | null;
  title: string;
  promulgationDate: string | null; // YYYYMMDD
  promulgationNo: string | null;
  effectiveDate: string | null; // YYYYMMDD
  revisionType: string | null;
  enforcementState: string | null;
  department: string | null;
  detailWebUrl: string;
}

export interface LawSyncItem {
  lawId: string;
  title: string;
  target: LawApiTarget;
  contractScopes: ContractScopeTag[];
  contractRelevanceNote: string;
  baseline: {
    docCode: string;
    promulgationNo: string;
    effectiveDate: string;
    displayDate: string;
  };
  remote: RemoteLawSummary | null;
  status: LawRevisionStatus;
  statusMessage: string;
  officialWebUrl: string;
  checkedAt: string;
}

export interface LawSyncSummaryCounts {
  total: number;
  upToDate: number;
  amended: number;
  upcoming: number;
  unconfigured: number;
  error: number;
}

export interface LawSyncStatusResponse {
  configured: boolean;
  source: 'law_go_kr' | 'baseline_only';
  syncedAt: string;
  cached: boolean;
  nextRefreshAllowedAt: string | null;
  setupMessage: string | null;
  summary: LawSyncSummaryCounts;
  items: LawSyncItem[];
}

export interface LawArticleExcerpt {
  articleNo: string;
  articleTitle: string;
  excerpt: string;
}

export interface LawRevisionDetailResponse {
  configured: boolean;
  lawId: string;
  title: string;
  target: LawApiTarget;
  contractScopes: ContractScopeTag[];
  contractRelevanceNote: string;
  status: LawRevisionStatus;
  statusMessage: string;
  baseline: {
    docCode: string;
    promulgationNo: string;
    effectiveDate: string;
    displayDate: string;
  };
  remote: RemoteLawSummary | null;
  officialWebUrl: string;
  revisionReason: string | null;
  revisionSummary: string | null;
  oldAndNewSummary: string | null;
  keyArticles: LawArticleExcerpt[];
  fetchedAt: string;
  errorMessage?: string;
}

export function buildOfficialLawWebUrl(
  target: LawApiTarget,
  title: string,
  mst?: string | null
): string {
  const cleanMst = mst ? String(mst).replace(/[^0-9]/g, '') : '';
  if (cleanMst) {
    if (target === 'admrul') {
      return `https://www.law.go.kr/LSW/admRulLsInfoP.do?admRulSeq=${cleanMst}`;
    }
    if (target === 'ordin') {
      return `https://www.law.go.kr/LSW/ordinInfoP.do?ordinSeq=${cleanMst}`;
    }
    return `https://www.law.go.kr/LSW/lsInfoP.do?lsiSeq=${cleanMst}`;
  }

  const encoded = encodeURIComponent(title.trim());
  if (target === 'admrul') {
    return `https://www.law.go.kr/행정규칙/${encoded}`;
  }
  if (target === 'ordin') {
    return `https://www.law.go.kr/자치법규/${encoded}`;
  }
  return `https://www.law.go.kr/법령/${encoded}`;
}

export const MONITORED_LAWS: readonly MonitoredLawConfig[] = [
  {
    lawId: 'law-01',
    title: '중대재해 처벌 등에 관한 법률',
    target: 'law',
    searchQuery: '중대재해 처벌 등에 관한 법률',
    baselineDocCode: '법률 제17907호',
    baselinePromulgationNo: '17907',
    baselineEffectiveDate: '20220127',
    baselineDisplayDate: '2022.01.27.',
    contractScopes: ['도급', '용역', '건설공사'],
    contractRelevanceNote:
      '제4조·제5조 도급·용역·위탁 관계 안전·보건 확보의무 및 공중이용시설 중대시민재해 관리 기준',
    officialWebUrl: buildOfficialLawWebUrl('law', '중대재해 처벌 등에 관한 법률'),
  },
  {
    lawId: 'law-02',
    title: '중대재해 처벌 등에 관한 법률 시행령',
    target: 'law',
    searchQuery: '중대재해 처벌 등에 관한 법률 시행령',
    baselineDocCode: '대통령령 제35805호',
    baselinePromulgationNo: '35805',
    baselineEffectiveDate: '20251001',
    baselineDisplayDate: '2025.10.01.',
    contractScopes: ['도급', '용역', '건설공사'],
    contractRelevanceNote:
      '제4조제9호 적격수급인 평가기준·안전보건관리비용·공사기간 기준 및 반기 1회 점검·5년 서면보관',
    officialWebUrl: buildOfficialLawWebUrl(
      'law',
      '중대재해 처벌 등에 관한 법률 시행령'
    ),
  },
  {
    lawId: 'law-03',
    title: '산업안전보건법',
    target: 'law',
    searchQuery: '산업안전보건법',
    baselineDocCode: '법률 제21534호',
    baselinePromulgationNo: '21534',
    baselineEffectiveDate: '20261208',
    baselineDisplayDate: '2026.12.08.',
    contractScopes: ['도급', '용역', '건설공사'],
    contractRelevanceNote:
      '제5장(제58~76조) 도급 시 산재예방, 적격수급인 선정, 협의체·순회/합동점검, 건설공사 안전보건대장·산안비',
    officialWebUrl: buildOfficialLawWebUrl('law', '산업안전보건법'),
  },
  {
    lawId: 'law-04',
    title: '산업안전보건법 시행령',
    target: 'law',
    searchQuery: '산업안전보건법 시행령',
    baselineDocCode: '대통령령 제36905호',
    baselinePromulgationNo: '36905',
    baselineEffectiveDate: '20261208',
    baselineDisplayDate: '2026.12.08.',
    contractScopes: ['도급', '용역', '건설공사'],
    contractRelevanceNote:
      '안전보건총괄책임자 지정 규모(100명·20억원), 건설공사 안전보건대장·조정자(50억원), 기술지도계약 대상',
    officialWebUrl: buildOfficialLawWebUrl('law', '산업안전보건법 시행령'),
  },
  {
    lawId: 'law-05',
    title: '산업안전보건법 시행규칙',
    target: 'law',
    searchQuery: '산업안전보건법 시행규칙',
    baselineDocCode: '고용노동부령 제490호',
    baselinePromulgationNo: '490',
    baselineEffectiveDate: '20261208',
    baselineDisplayDate: '2026.12.08.',
    contractScopes: ['도급', '용역', '건설공사'],
    contractRelevanceNote:
      '협의체 월 1회, 작업장 순회점검(2일·1주), 합동점검 분기 1회, 안전보건교육 및 법정 별지 서식 기준',
    officialWebUrl: buildOfficialLawWebUrl('law', '산업안전보건법 시행규칙'),
  },
  {
    lawId: 'law-06',
    title: '산업안전보건기준에 관한 규칙',
    target: 'law',
    searchQuery: '산업안전보건기준에 관한 규칙',
    baselineDocCode: '고용노동부령 제450호',
    baselinePromulgationNo: '450',
    baselineEffectiveDate: '20260302',
    baselineDisplayDate: '2026.03.02.',
    contractScopes: ['도급', '용역', '건설공사'],
    contractRelevanceNote:
      '화기·전기·밀폐공간·고소·잠수 등 현장 위험작업 안전작업허가(PTW) 및 보호구·점검 기술기준',
    officialWebUrl: buildOfficialLawWebUrl(
      'law',
      '산업안전보건기준에 관한 규칙'
    ),
  },
  {
    lawId: 'law-07',
    title: '사업장 위험성평가에 관한 지침',
    target: 'admrul',
    searchQuery: '사업장 위험성평가에 관한 지침',
    baselineDocCode: '고용노동부고시 제2026-73호',
    baselinePromulgationNo: '2026-73',
    baselineEffectiveDate: '20261104',
    baselineDisplayDate: '2026.11.04.',
    contractScopes: ['도급', '용역', '건설공사'],
    contractRelevanceNote:
      '착수 전 최초·수시·상시 위험성평가(TBM 연계), 근로자 참여·공유 및 도급사업 위험성평가 실시 기준',
    officialWebUrl: buildOfficialLawWebUrl(
      'admrul',
      '사업장 위험성평가에 관한 지침'
    ),
  },
  {
    lawId: 'law-08',
    title: '위험물안전관리법',
    target: 'law',
    searchQuery: '위험물안전관리법',
    baselineDocCode: '법률 제20231호',
    baselinePromulgationNo: '20231',
    baselineEffectiveDate: '20250807',
    baselineDisplayDate: '2025.08.07.',
    contractScopes: ['도급', '건설공사', '위험물'],
    contractRelevanceNote:
      '지정수량 이상 위험물 저장·취급소 설치·변경 공사 및 위험물안전관리자 선임·정기점검 기준',
    officialWebUrl: buildOfficialLawWebUrl('law', '위험물안전관리법'),
  },
  {
    lawId: 'law-09',
    title: '위험물안전관리법 시행령',
    target: 'law',
    searchQuery: '위험물안전관리법 시행령',
    baselineDocCode: '대통령령 제36432호',
    baselinePromulgationNo: '36432',
    baselineEffectiveDate: '20260701',
    baselineDisplayDate: '2026.07.01.',
    contractScopes: ['도급', '건설공사', '위험물'],
    contractRelevanceNote:
      '제1~6류 위험물 지정수량([별표 1]), 저장소·취급소 구분 및 위험물안전관리자 선임 자격 기준',
    officialWebUrl: buildOfficialLawWebUrl('law', '위험물안전관리법 시행령'),
  },
  {
    lawId: 'law-10',
    title: '위험물안전관리법 시행규칙',
    target: 'law',
    searchQuery: '위험물안전관리법 시행규칙',
    baselineDocCode: '행정안전부령 제628호',
    baselinePromulgationNo: '628',
    baselineEffectiveDate: '20260701',
    baselineDisplayDate: '2026.07.01.',
    contractScopes: ['도급', '건설공사', '위험물'],
    contractRelevanceNote:
      '위험물 시설 위치·구조·소화설비 기술기준, 화기주의·누출방지 및 연 1회 정기점검 기록 보존 기준',
    officialWebUrl: buildOfficialLawWebUrl('law', '위험물안전관리법 시행규칙'),
  },
  {
    lawId: 'law-11',
    title: '전남광주통합특별시 위험물 안전관리 조례',
    target: 'ordin',
    searchQuery: '전남광주통합특별시 위험물 안전관리 조례',
    baselineDocCode: '조례 제229호',
    baselinePromulgationNo: '229',
    baselineEffectiveDate: '20260701',
    baselineDisplayDate: '2026.07.01.',
    contractScopes: ['도급', '위험물'],
    contractRelevanceNote:
      '여수 관할 지정수량 미만 소량위험물 저장·취급 기준 및 임시저장·취급 승인 절차',
    officialWebUrl: buildOfficialLawWebUrl(
      'ordin',
      '전남광주통합특별시 위험물 안전관리 조례'
    ),
  },
  {
    lawId: 'law-12',
    title: '건설기술 진흥법',
    target: 'law',
    searchQuery: '건설기술 진흥법',
    baselineDocCode: '법률 제21065호',
    baselinePromulgationNo: '21065',
    baselineEffectiveDate: '20251001',
    baselineDisplayDate: '2025.10.01.',
    contractScopes: ['건설공사'],
    contractRelevanceNote:
      '건설공사 발주청 안전관리계획 승인, 설계안전성 검토(DFS), 안전관리비 계상 및 건설사고 신고·조사 의무',
    officialWebUrl: buildOfficialLawWebUrl('law', '건설기술 진흥법', '276921'),
  },
  {
    lawId: 'law-13',
    title: '건설기술 진흥법 시행령',
    target: 'law',
    searchQuery: '건설기술 진흥법 시행령',
    baselineDocCode: '대통령령 제36404호',
    baselinePromulgationNo: '36404',
    baselineEffectiveDate: '20260609',
    baselineDisplayDate: '2026.06.09.',
    contractScopes: ['건설공사'],
    contractRelevanceNote:
      '안전관리계획 수립 대상 공사(1·2종 시설물·지하 10m 굴착·가설구조물), 정기안전점검 시기 및 안전관리조직 기준',
    officialWebUrl: buildOfficialLawWebUrl(
      'law',
      '건설기술 진흥법 시행령',
      '286847'
    ),
  },
  {
    lawId: 'law-14',
    title: '건설기술 진흥법 시행규칙',
    target: 'law',
    searchQuery: '건설기술 진흥법 시행규칙',
    baselineDocCode: '국토교통부령 제1597호',
    baselinePromulgationNo: '1597',
    baselineEffectiveDate: '20260611',
    baselineDisplayDate: '2026.06.11.',
    contractScopes: ['건설공사'],
    contractRelevanceNote:
      '안전관리계획 작성 기준([별표 7]), 건설공사 안전관리비 항목별 계상·정산 및 안전점검 종합보고서 서식',
    officialWebUrl: buildOfficialLawWebUrl(
      'law',
      '건설기술 진흥법 시행규칙',
      '286885'
    ),
  },
  {
    lawId: 'law-15',
    title: '건설업 산업안전보건관리비 계상 및 사용기준',
    target: 'admrul',
    searchQuery: '건설업 산업안전보건관리비 계상 및 사용기준',
    baselineDocCode: '고용노동부고시 제2025-11호',
    baselinePromulgationNo: '2025-11',
    baselineEffectiveDate: '20250212',
    baselineDisplayDate: '2025.02.12.',
    contractScopes: ['건설공사'],
    contractRelevanceNote:
      '총공사금액 2천만원 이상 건설공사 발주 시 산안비 요율 계상, 사용 가능 항목(스마트 안전장비 포함) 및 정산 기준',
    officialWebUrl: buildOfficialLawWebUrl(
      'admrul',
      '건설업 산업안전보건관리비 계상 및 사용기준',
      '2100000254546'
    ),
  },
  {
    lawId: 'law-16',
    title: '건설공사 안전관리 업무수행 지침',
    target: 'admrul',
    searchQuery: '건설공사 안전관리 업무수행 지침',
    baselineDocCode: '국토교통부고시 제2022-791호',
    baselinePromulgationNo: '2022-791',
    baselineEffectiveDate: '20230101',
    baselineDisplayDate: '2023.01.01.',
    contractScopes: ['건설공사'],
    contractRelevanceNote:
      '발주청·설계자·시공자·감리자별 안전관리 체크리스트, DFS 검토 및 가설구조물·CSI 안전관리 세부 절차',
    officialWebUrl: buildOfficialLawWebUrl(
      'admrul',
      '건설공사 안전관리 업무수행 지침',
      '2100000216960'
    ),
  },
  {
    lawId: 'law-17',
    title: '건설산업기본법',
    target: 'law',
    searchQuery: '건설산업기본법',
    baselineDocCode: '법률 제21894호',
    baselinePromulgationNo: '21894',
    baselineEffectiveDate: '20270101',
    baselineDisplayDate: '2027.01.01.',
    contractScopes: ['건설공사', '도급'],
    contractRelevanceNote:
      '건설공사 도급계약 필수사항, 건설업 등록·업역 확인, 불법 하도급 제한 및 건설기술인 현장 배치 기준',
    officialWebUrl: buildOfficialLawWebUrl('law', '건설산업기본법', '289287'),
  },
  {
    lawId: 'law-18',
    title: '시설물의 안전 및 유지관리에 관한 특별법',
    target: 'law',
    searchQuery: '시설물의 안전 및 유지관리에 관한 특별법',
    baselineDocCode: '법률 제21411호',
    baselinePromulgationNo: '21411',
    baselineEffectiveDate: '20260828',
    baselineDisplayDate: '2026.08.28.',
    contractScopes: ['건설공사', '용역'],
    contractRelevanceNote:
      '박람회장 1·2·3종 공중이용시설물 안전·유지관리계획, 정기점검·정밀안전진단 용역 및 보수·보강 공사 발주 기준',
    officialWebUrl: buildOfficialLawWebUrl(
      'law',
      '시설물의 안전 및 유지관리에 관한 특별법',
      '283765'
    ),
  },
  {
    lawId: 'law-19',
    title: '건설기계관리법',
    target: 'law',
    searchQuery: '건설기계관리법',
    baselineDocCode: '법률 제21408호',
    baselinePromulgationNo: '21408',
    baselineEffectiveDate: '20270228',
    baselineDisplayDate: '2027.02.28.',
    contractScopes: ['건설공사'],
    contractRelevanceNote:
      '타워크레인·굴착기·고소작업대 등 건설기계 정기검사 합격 확인, 조종사 면허·안전교육 및 임대차 계약 기준',
    officialWebUrl: buildOfficialLawWebUrl('law', '건설기계관리법', '283763'),
  },
  {
    lawId: 'law-20',
    title: '전기공사업법',
    target: 'law',
    searchQuery: '전기공사업법',
    baselineDocCode: '법률 제21467호',
    baselinePromulgationNo: '21467',
    baselineEffectiveDate: '20260918',
    baselineDisplayDate: '2026.09.18.',
    contractScopes: ['건설공사', '도급'],
    contractRelevanceNote:
      '산안법상 건설공사에 포함되는 전기공사 분리발주, 등록업체 도급, 하도급 제한 및 시공관리책임자 지정 기준',
    officialWebUrl: buildOfficialLawWebUrl('law', '전기공사업법', '284381'),
  },
  {
    lawId: 'law-21',
    title: '소방시설공사업법',
    target: 'law',
    searchQuery: '소방시설공사업법',
    baselineDocCode: '법률 제20157호',
    baselinePromulgationNo: '20157',
    baselineEffectiveDate: '20250131',
    baselineDisplayDate: '2025.01.31.',
    contractScopes: ['건설공사', '도급'],
    contractRelevanceNote:
      '산안법상 건설공사에 포함되는 소방시설공사 분리도급, 착공신고·완공검사, 소방기술자 배치 및 감리 의무',
    officialWebUrl: buildOfficialLawWebUrl('law', '소방시설공사업법', '259473'),
  },
];

export const MONITORED_LAW_BY_ID: Readonly<Record<string, MonitoredLawConfig>> =
  Object.freeze(
    MONITORED_LAWS.reduce(
      (acc, item) => {
        acc[item.lawId] = item;
        return acc;
      },
      {} as Record<string, MonitoredLawConfig>
    )
  );

export function getMonitoredLawById(lawId: string): MonitoredLawConfig | null {
  if (!lawId || typeof lawId !== 'string') return null;
  return MONITORED_LAW_BY_ID[lawId] ?? null;
}

/**
 * Normalizes various Korean date strings ('2026.12.08.', '2026-12-08', '20261208')
 * into strict 8-digit 'YYYYMMDD' format.
 */
export function normalizeDateYmd(input: unknown): string | null {
  if (input === null || input === undefined) return null;
  const digits = String(input).replace(/[^0-9]/g, '');
  if (digits.length !== 8) return null;
  const year = Number(digits.slice(0, 4));
  const month = Number(digits.slice(4, 6));
  const day = Number(digits.slice(6, 8));
  if (year < 1945 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  return digits;
}

export function formatYmdDisplay(ymd: string | null | undefined): string {
  const normalized = normalizeDateYmd(ymd);
  if (!normalized) return '-';
  return `${normalized.slice(0, 4)}.${normalized.slice(4, 6)}.${normalized.slice(6, 8)}.`;
}

/**
 * Normalizes Korean promulgation/notice numbers for comparison:
 * '제00490호' -> '490', '고용노동부고시 제2026-073호' -> '2026-73', '21534' -> '21534'
 */
export function normalizePromulgationNo(input: unknown): string | null {
  if (input === null || input === undefined) return null;
  const raw = String(input).trim();
  if (!raw) return null;

  const hyphenMatch = raw.match(/(\d+)\s*-\s*(\d+)/);
  if (hyphenMatch) {
    const left = String(Number(hyphenMatch[1]));
    const right = String(Number(hyphenMatch[2]));
    return `${left}-${right}`;
  }

  const numMatch = raw.match(/(\d+)/);
  if (!numMatch) return null;
  return String(Number(numMatch[1]));
}

/**
 * Strips HTML/XML tags and normalizes whitespace safely for plain-text React rendering.
 */
export function stripMarkupText(input: unknown, maxLength = 2000): string {
  if (input === null || input === undefined) return '';
  const text = String(input)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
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

  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength).trimEnd()}…`;
}

/**
 * Strictly ensures any external link points only to https://www.law.go.kr/...
 * and NEVER leaks an OC query parameter.
 */
export function sanitizeLawGoKrUrl(
  rawUrl: unknown,
  fallbackUrl: string
): string {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return fallbackUrl;
  }

  const trimmed = rawUrl.trim();
  try {
    const parsed = trimmed.startsWith('/')
      ? new URL(trimmed, 'https://www.law.go.kr')
      : new URL(trimmed);

    if (
      parsed.protocol !== 'https:' &&
      parsed.protocol !== 'http:'
    ) {
      return fallbackUrl;
    }

    const host = parsed.hostname.toLowerCase();
    if (host !== 'www.law.go.kr' && host !== 'law.go.kr') {
      return fallbackUrl;
    }

    parsed.protocol = 'https:';
    parsed.hostname = 'www.law.go.kr';

    // Never leak API OC key if upstream detail link contains it
    const keysToDelete: string[] = [];
    parsed.searchParams.forEach((_, key) => {
      if (key.toLowerCase() === 'oc') {
        keysToDelete.push(key);
      }
    });
    for (const key of keysToDelete) {
      parsed.searchParams.delete(key);
    }

    return parsed.toString();
  } catch {
    return fallbackUrl;
  }
}

export function getTodayKstYmd(now: Date = new Date()): string {
  const kstMs = now.getTime() + 9 * 60 * 60 * 1000;
  const kst = new Date(kstMs);
  const year = kst.getUTCFullYear();
  const month = String(kst.getUTCMonth() + 1).padStart(2, '0');
  const day = String(kst.getUTCDate()).padStart(2, '0');
  return `${year}${month}${day}`;
}

export function detectLawRevisionStatus(params: {
  configured: boolean;
  baseline: {
    promulgationNo: string;
    effectiveDate: string;
  };
  remote: RemoteLawSummary | null;
  todayYmd?: string;
}): { status: LawRevisionStatus; statusMessage: string } {
  const { configured, baseline, remote } = params;
  const todayYmd = normalizeDateYmd(params.todayYmd) ?? getTodayKstYmd();

  if (!configured) {
    return {
      status: 'unconfigured',
      statusMessage:
        '법제처 Open API 인증키(OC) 미설정 · 앱 등록 기준 표시 중',
    };
  }

  if (!remote) {
    return {
      status: 'error',
      statusMessage: '법제처 최신 법령 정보를 조회하지 못했습니다.',
    };
  }

  const baseEff = normalizeDateYmd(baseline.effectiveDate);
  const remEff = normalizeDateYmd(remote.effectiveDate);
  const baseNo = normalizePromulgationNo(baseline.promulgationNo);
  const remNo = normalizePromulgationNo(remote.promulgationNo);

  const hasNewerEffectiveDate = Boolean(baseEff && remEff && remEff > baseEff);
  const hasNewerPromulgationNo = Boolean(
    baseNo &&
      remNo &&
      remNo !== baseNo &&
      (!baseEff || !remEff || remEff >= baseEff)
  );
  const isChanged = hasNewerEffectiveDate || hasNewerPromulgationNo;

  const isFutureEffective = Boolean(
    (remEff && remEff > todayYmd) ||
      (remote.enforcementState && remote.enforcementState.includes('예정'))
  );

  if (isChanged) {
    const revPart = remote.revisionType ? ` (${remote.revisionType})` : '';
    const effPart = remEff ? `시행일 ${formatYmdDisplay(remEff)}` : '최신 개정본';
    const noPart = remNo ? `제${remNo}호` : '';

    if (isFutureEffective) {
      return {
        status: 'upcoming',
        statusMessage: `시행 예정 개정 감지 · ${[noPart, effPart].filter(Boolean).join(', ')}${revPart}`,
      };
    }

    return {
      status: 'amended',
      statusMessage: `개정 감지 · ${[noPart, effPart].filter(Boolean).join(', ')}${revPart}`,
    };
  }

  return {
    status: 'up_to_date',
    statusMessage: '앱 등록 법령이 법제처 최신 기준과 일치합니다.',
  };
}

function asArray<T>(value: T | T[] | null | undefined): T[] {
  if (value === null || value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

function normalizeLawTitleForMatch(title: string): string {
  return title.replace(/\s+/g, '').replace(/[()（）]/g, '').trim();
}

function pickFirstString(
  record: Record<string, unknown>,
  keys: readonly string[]
): string | null {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' && value.trim()) {
      return value.trim();
    }
    if (typeof value === 'number' && Number.isFinite(value)) {
      return String(value);
    }
  }
  return null;
}

/**
 * Parses 법제처 DRF lawSearch.do JSON response for target = law | admrul | ordin.
 * Picks the exact title match with the latest effective/promulgation date.
 */
export function parseLawSearchResponse(
  config: MonitoredLawConfig,
  rawJson: unknown
): RemoteLawSummary | null {
  if (!rawJson || typeof rawJson !== 'object') return null;
  const root = rawJson as Record<string, unknown>;

  let candidates: Record<string, unknown>[] = [];
  if (config.target === 'law') {
    const container = root.LawSearch as Record<string, unknown> | undefined;
    candidates = asArray(container?.law as Record<string, unknown> | Record<string, unknown>[]);
  } else if (config.target === 'admrul') {
    const container = root.AdmRulSearch as Record<string, unknown> | undefined;
    candidates = asArray(
      container?.admrul as Record<string, unknown> | Record<string, unknown>[]
    );
  } else {
    const container = root.OrdinSearch as Record<string, unknown> | undefined;
    candidates = asArray(
      (container?.ordin ?? container?.law) as
        | Record<string, unknown>
        | Record<string, unknown>[]
    );
  }

  if (candidates.length === 0) return null;

  const targetNorm = normalizeLawTitleForMatch(config.title);
  const scored = candidates
    .map((item) => {
      const title =
        pickFirstString(item, [
          '법령명한글',
          '법령명',
          '행정규칙명',
          '자치법규명',
        ]) ?? '';
      const mst = pickFirstString(item, [
        '법령일련번호',
        '행정규칙일련번호',
        '자치법규일련번호',
      ]);
      const lawIdCode = pickFirstString(item, [
        '법령ID',
        '행정규칙ID',
        '자치법규ID',
      ]);
      const promulgationDate = normalizeDateYmd(
        pickFirstString(item, ['공포일자', '발령일자'])
      );
      const promulgationNo = normalizePromulgationNo(
        pickFirstString(item, ['공포번호', '발령번호'])
      );
      const effectiveDate = normalizeDateYmd(
        pickFirstString(item, ['시행일자'])
      );
      const revisionType = pickFirstString(item, ['제개정구분명']);
      const enforcementState = pickFirstString(item, [
        '현행연혁코드',
        '현행여부',
      ]);
      const department = pickFirstString(item, [
        '소관부처명',
        '지자체기관명',
      ]);

      const titleNorm = normalizeLawTitleForMatch(title);
      const exactMatch = titleNorm === targetNorm ? 2 : titleNorm.includes(targetNorm) ? 1 : 0;
      const isCurrentOrUpcoming =
        !enforcementState ||
        enforcementState.includes('현행') ||
        enforcementState.includes('예정')
          ? 1
          : 0;

      const summary: RemoteLawSummary = {
        mst,
        lawIdCode,
        title: stripMarkupText(title || config.title, 200),
        promulgationDate,
        promulgationNo,
        effectiveDate,
        revisionType: revisionType ? stripMarkupText(revisionType, 60) : null,
        enforcementState: enforcementState
          ? stripMarkupText(enforcementState, 40)
          : null,
        department: department ? stripMarkupText(department, 100) : null,
        detailWebUrl: sanitizeLawGoKrUrl(
          buildOfficialLawWebUrl(config.target, title || config.title, mst),
          config.officialWebUrl
        ),
      };

      return {
        exactMatch,
        isCurrentOrUpcoming,
        sortEff: effectiveDate ?? '00000000',
        sortProm: promulgationDate ?? '00000000',
        summary,
      };
    })
    .filter((entry) => entry.exactMatch > 0);

  if (scored.length === 0) return null;

  scored.sort((a, b) => {
    if (b.exactMatch !== a.exactMatch) return b.exactMatch - a.exactMatch;
    if (b.isCurrentOrUpcoming !== a.isCurrentOrUpcoming) {
      return b.isCurrentOrUpcoming - a.isCurrentOrUpcoming;
    }
    if (b.sortEff !== a.sortEff) return b.sortEff.localeCompare(a.sortEff);
    return b.sortProm.localeCompare(a.sortProm);
  });

  return scored[0].summary;
}

function flattenTextField(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  if (Array.isArray(value)) {
    return value
      .map((item) => flattenTextField(item))
      .filter(Boolean)
      .join('\n');
  }
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    if ('content' in obj) return flattenTextField(obj.content);
    return Object.values(obj)
      .map((v) => flattenTextField(v))
      .filter(Boolean)
      .join('\n');
  }
  return '';
}

function extractParagraphText(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (Array.isArray(value)) {
    return value
      .map((item) => extractParagraphText(item))
      .filter(Boolean)
      .join(' ');
  }
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const parts: string[] = [];
    for (const textKey of ['항내용', '호내용', '목내용', 'content']) {
      const textVal = obj[textKey];
      if (textVal !== undefined && textVal !== null) {
        const extracted = flattenTextField(textVal).trim();
        if (extracted) parts.push(extracted);
      }
    }
    for (const childKey of ['호', '목']) {
      if (obj[childKey]) {
        const nested = extractParagraphText(obj[childKey]);
        if (nested) parts.push(nested);
      }
    }
    return parts.join(' ');
  }
  return '';
}

const CONTRACT_SAFETY_KEYWORDS = [
  '도급',
  '용역',
  '수급인',
  '건설공사',
  '산업안전보건관리비',
  '안전보건총괄책임자',
  '협의체',
  '위험성평가',
  '중대재해',
  '작업중지',
  '위험물',
  '발주청',
  '발주자',
  '안전관리계획',
  '안전관리비',
  '하도급',
  '시설물',
  '안전점검',
  '건설기계',
  '전기공사',
  '소방시설공사',
];

/**
 * Parses 법제처 DRF lawService.do detail JSON response safely into revision reason,
 * revision text, and relevant contracting/safety article excerpts.
 */
export function parseLawDetailResponse(
  target: LawApiTarget,
  rawJson: unknown
): {
  revisionReason: string | null;
  revisionSummary: string | null;
  keyArticles: LawArticleExcerpt[];
} {
  if (!rawJson || typeof rawJson !== 'object') {
    return { revisionReason: null, revisionSummary: null, keyArticles: [] };
  }

  const root = rawJson as Record<string, unknown>;
  const body =
    (target === 'law'
      ? (root.법령 as Record<string, unknown> | undefined)
      : target === 'admrul'
        ? (root.AdmRulService as Record<string, unknown> | undefined)
        : (root.LawService as Record<string, unknown> | undefined)) ?? root;

  const reasonRaw =
    body.제개정이유 ??
    (body.제개정이유내용 as unknown) ??
    (root.제개정이유 as unknown);
  const revisionTextRaw =
    body.개정문 ??
    (body.개정문내용 as unknown) ??
    (root.개정문 as unknown);

  const revisionReason = stripMarkupText(flattenTextField(reasonRaw), 1200) || null;
  const revisionSummary =
    stripMarkupText(flattenTextField(revisionTextRaw), 1200) || null;

  const articlesContainer = body.조문 as Record<string, unknown> | undefined;
  const rawArticles = asArray(
    (articlesContainer?.조문단위 ??
      articlesContainer?.조 ??
      body.조문내용 ??
      []) as unknown | unknown[]
  );

  const prioritizedArticles: { priority: number; excerpt: LawArticleExcerpt }[] = [];
  for (const item of rawArticles) {
    if (typeof item === 'string') {
      const cleaned = stripMarkupText(item, 280);
      if (!cleaned) continue;
      const articleMatch = cleaned.match(/^(제\d+조(?:의\d+)?)\s*\(([^)]+)\)/);
      if (!articleMatch) continue;
      if (CONTRACT_SAFETY_KEYWORDS.some((kw) => cleaned.includes(kw))) {
        prioritizedArticles.push({
          priority: 1,
          excerpt: {
            articleNo: articleMatch[1],
            articleTitle: articleMatch[2].trim() || '관련 안전보건 조항',
            excerpt: cleaned,
          },
        });
      }
      continue;
    }

    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const clauseKind = pickFirstString(record, ['조문여부']);
    if (clauseKind === '전문') continue;

    const baseContent = flattenTextField(record.조문내용 ?? record.조내용 ?? '');
    const paragraphContent = extractParagraphText(record.항 ?? '');
    const mergedContent = [baseContent, paragraphContent]
      .filter((part) => part.trim().length > 0)
      .join(' ');
    const content = stripMarkupText(mergedContent, 260);
    if (!content) continue;

    let articleNo = stripMarkupText(
      pickFirstString(record, ['조문번호']) ?? '',
      20
    );
    if (!articleNo && Array.isArray(record.조문번호)) {
      const firstRaw = String(record.조문번호[0] ?? '').replace(/[^0-9]/g, '');
      if (firstRaw.length >= 4) {
        const major = Number(firstRaw.slice(0, 4));
        const minor = firstRaw.length >= 6 ? Number(firstRaw.slice(4, 6)) : 0;
        if (major > 0) {
          articleNo = minor > 0 ? `${major}조의${minor}` : `${major}`;
        }
      }
    }

    const contentMatch = content.match(/^(제\d+조(?:의\d+)?)\s*(?:\(([^)]+)\))?/);
    const articleTitle = stripMarkupText(
      pickFirstString(record, ['조문제목', '조제목']) ??
        contentMatch?.[2] ??
        '',
      80
    );
    const formattedNo = contentMatch?.[1]
      ? contentMatch[1]
      : articleNo
        ? articleNo.startsWith('제')
          ? articleNo
          : articleNo.includes('조')
            ? `제${articleNo}`
            : `제${articleNo}조`
        : '조문';

    const combined = `${articleTitle} ${content}`;
    const isChanged = pickFirstString(record, ['조문변경여부']) === 'Y';
    const matchesKeyword = CONTRACT_SAFETY_KEYWORDS.some((kw) =>
      combined.includes(kw)
    );
    if (isChanged || matchesKeyword) {
      const priority = isChanged && matchesKeyword ? 3 : isChanged ? 2 : 1;
      prioritizedArticles.push({
        priority,
        excerpt: {
          articleNo: formattedNo,
          articleTitle: articleTitle || '관련 안전보건 조항',
          excerpt: content,
        },
      });
    }
  }

  // Show amended contracting/safety articles first, then other amended articles, then keyword matches
  prioritizedArticles.sort((a, b) => b.priority - a.priority);
  const keyArticles = prioritizedArticles.slice(0, 5).map((entry) => entry.excerpt);

  return { revisionReason, revisionSummary, keyArticles };
}

export function summarizeLawSyncStatuses(
  items: readonly Pick<LawSyncItem, 'status'>[]
): LawSyncSummaryCounts {
  const counts: LawSyncSummaryCounts = {
    total: items.length,
    upToDate: 0,
    amended: 0,
    upcoming: 0,
    unconfigured: 0,
    error: 0,
  };

  for (const item of items) {
    switch (item.status) {
      case 'up_to_date':
        counts.upToDate += 1;
        break;
      case 'amended':
        counts.amended += 1;
        break;
      case 'upcoming':
        counts.upcoming += 1;
        break;
      case 'unconfigured':
        counts.unconfigured += 1;
        break;
      case 'error':
        counts.error += 1;
        break;
    }
  }

  return counts;
}
