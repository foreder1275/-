import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileWarning,
  KeyRound,
  Loader2,
  RefreshCw,
  Search,
} from 'lucide-react';
import type {
  KoshaAccidentsResponse,
  KosisStatsResponse,
} from '../types/safetyIntel';
import { KOSHA_BUSINESS_OPTIONS } from '../utils/safetyIntelLogic';

const ACCIDENT_QUICK_KEYWORDS = [
  '추락',
  '끼임',
  '감전',
  '화재',
  '질식',
  '고소작업대',
  '용접',
] as const;

export function AccidentStatsAndCasesPanel() {
  // KOSIS Statistics State
  const [stats, setStats] = useState<KosisStatsResponse | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState<string | null>(null);
  const [yearSpan, setYearSpan] = useState<'5' | '3'>('5');

  // KOSHA Domestic Accident Cases State
  const [business, setBusiness] = useState('');
  const [keyword, setKeyword] = useState('');
  const [pageNo, setPageNo] = useState(1);
  const [accidents, setAccidents] = useState<KoshaAccidentsResponse | null>(null);
  const [accidentsLoading, setAccidentsLoading] = useState(true);
  const [accidentsError, setAccidentsError] = useState<string | null>(null);
  const [expandedCaseId, setExpandedCaseId] = useState<string | null>(null);

  const loadKosisStats = useCallback(
    async (span: '5' | '3', forceRefresh = false) => {
      setStatsLoading(true);
      setStatsError(null);
      const endYear = new Date().getFullYear() - 1;
      const startYear = endYear - (span === '5' ? 4 : 2);

      try {
        const params = new URLSearchParams({
          startYear: String(startYear),
          endYear: String(endYear),
        });
        if (forceRefresh) params.set('refresh', '1');
        const res = await fetch(`/api/safety-intel/stats?${params.toString()}`);
        if (!res.ok) {
          throw new Error('KOSIS 산업재해 통계를 불러오지 못했습니다.');
        }
        const data = (await res.json()) as KosisStatsResponse;
        setStats(data);
      } catch (err) {
        setStatsError(
          err instanceof Error
            ? err.message
            : 'KOSIS 통계 조회 중 오류가 발생했습니다.'
        );
      } finally {
        setStatsLoading(false);
      }
    },
    []
  );

  const loadAccidents = useCallback(
    async (opts: { keyword: string; business: string; pageNo: number }) => {
      setAccidentsLoading(true);
      setAccidentsError(null);
      try {
        const params = new URLSearchParams({
          pageNo: String(opts.pageNo),
          numOfRows: '10',
        });
        if (opts.keyword.trim()) params.set('keyword', opts.keyword.trim());
        if (opts.business) params.set('business', opts.business);

        const res = await fetch(`/api/safety-intel/accidents?${params.toString()}`);
        if (!res.ok) {
          throw new Error('안전보건공단 재해사례를 불러오지 못했습니다.');
        }
        const data = (await res.json()) as KoshaAccidentsResponse;
        setAccidents(data);
      } catch (err) {
        setAccidentsError(
          err instanceof Error
            ? err.message
            : '재해사례 조회 중 오류가 발생했습니다.'
        );
      } finally {
        setAccidentsLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    void loadKosisStats(yearSpan, false);
  }, [loadKosisStats, yearSpan]);

  useEffect(() => {
    void loadAccidents({ keyword: '', business: '', pageNo: 1 });
  }, [loadAccidents]);

  const topStatsRows = useMemo(() => {
    if (!stats?.rows.length) return [];
    return stats.rows.slice(0, 12);
  }, [stats]);

  const maxStatValue = useMemo(() => {
    let max = 0;
    for (const r of topStatsRows) {
      if (r.value > max) max = r.value;
    }
    return max || 1;
  }, [topStatsRows]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPageNo(1);
    void loadAccidents({ keyword, business, pageNo: 1 });
  };

  return (
    <div className="space-y-5">
      {/* SECTION 1: KOSIS Industrial Accident Statistics */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[#1E3A8A] shrink-0" aria-hidden="true" />
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                고용노동부 · KOSIS 산업재해 통계
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              국가통계포털(KOSIS) 고용노동부 공식 산재현황 Open API 실시간 연동
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
              {(['3', '5'] as const).map((span) => (
                <button
                  key={span}
                  type="button"
                  onClick={() => setYearSpan(span)}
                  className={`min-h-[36px] px-3 rounded-md text-xs font-bold transition-colors ${
                    yearSpan === span
                      ? 'bg-white text-[#1E3A8A] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  최근 {span}년
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={statsLoading}
              onClick={() => void loadKosisStats(yearSpan, true)}
              aria-label="KOSIS 통계 새로고침"
              className="min-h-[38px] min-w-[38px] px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 inline-flex items-center justify-center disabled:opacity-50"
            >
              <RefreshCw
                className={`w-4 h-4 ${statsLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        {statsLoading ? (
          <div className="py-8 flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-[#1E3A8A]" aria-hidden="true" />
            <span>KOSIS 산재 통계를 불러오는 중입니다...</span>
          </div>
        ) : statsError ? (
          <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs sm:text-sm text-red-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{statsError}</span>
          </div>
        ) : stats && !stats.configured ? (
          <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 sm:p-5 space-y-3">
            <div className="flex items-start gap-2.5">
              <KeyRound className="w-5 h-5 text-[#1E3A8A] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-slate-900">
                  KOSIS Open API 인증키 연동 대기 중
                </p>
                <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                  {stats.notice}
                </p>
                <p className="text-xs text-slate-500">
                  환경변수: <code className="px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-800 font-mono">KOSIS_API_KEY</code> ·
                  기관코드 <code className="px-1 py-0.5 rounded bg-slate-200/70 font-mono">{stats.orgId}</code> ·
                  통계표 <code className="px-1 py-0.5 rounded bg-slate-200/70 font-mono">{stats.tblId}</code>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href="https://kosis.kr/openapi"
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] px-3.5 rounded-xl bg-[#1E3A8A] hover:bg-[#1E40AF] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <span>KOSIS Open API 인증키 발급</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
              <a
                href="https://kosis.kr/statHtml/statHtml.do?orgId=118&tblId=DT_11806_N000"
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] px-3.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <span>KOSIS 산재통계 원문 보기</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        ) : topStatsRows.length > 0 ? (
          <div className="space-y-3">
            <div className="space-y-2">
              {topStatsRows.map((row, idx) => {
                const widthPct = Math.max(
                  4,
                  Math.round((row.value / maxStatValue) * 100)
                );
                return (
                  <div key={`${row.period}-${row.category}-${idx}`} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-800 truncate">
                        [{row.period}] {row.category} · {row.itemName}
                      </span>
                      <span className="font-mono font-bold text-[#1E3A8A] tabular-nums shrink-0">
                        {row.value.toLocaleString('ko-KR')} {row.unit}
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#1E3A8A]"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <p className="text-xs sm:text-sm text-slate-500 py-4">
            {stats?.notice || '표시할 통계 데이터가 없습니다.'}
          </p>
        )}
      </section>

      {/* SECTION 2: KOSHA Domestic Accident Cases */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
        <div>
          <div className="flex items-center gap-2">
            <FileWarning className="w-5 h-5 text-[#1E3A8A] shrink-0" aria-hidden="true" />
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              한국산업안전보건공단 국내 재해사례 조회
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            작업 전 TBM·위험성평가 작성 시 유사 업종·작업의 실제 재해사례와 예방대책을 조회하세요.
          </p>
        </div>

        {/* Search & Filter Form */}
        <form onSubmit={handleSearchSubmit} className="space-y-2.5">
          <div className="flex flex-col sm:flex-row gap-2">
            <select
              aria-label="업종 분류 선택"
              value={business}
              onChange={(e) => {
                const next = e.target.value;
                setBusiness(next);
                setPageNo(1);
                void loadAccidents({ keyword, business: next, pageNo: 1 });
              }}
              className="min-h-[44px] px-3 rounded-xl border border-slate-300 bg-[#F8FAFC] text-xs sm:text-sm font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            >
              {KOSHA_BUSINESS_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>

            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="재해 유형 또는 작업 키워드 (예: 추락, 고소작업대, 감전)"
                aria-label="재해사례 키워드 검색"
                className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-slate-300 bg-[#F8FAFC] focus:bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
              />
            </div>

            <button
              type="submit"
              disabled={accidentsLoading}
              className="min-h-[44px] px-5 rounded-xl bg-[#1E3A8A] hover:bg-[#1E40AF] text-white text-sm font-bold disabled:opacity-60 whitespace-nowrap"
            >
              사례 조회
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-500 mr-0.5">
              자주 찾는 재해:
            </span>
            {ACCIDENT_QUICK_KEYWORDS.map((kw) => (
              <button
                key={kw}
                type="button"
                onClick={() => {
                  setKeyword(kw);
                  setPageNo(1);
                  void loadAccidents({ keyword: kw, business, pageNo: 1 });
                }}
                className={`min-h-[32px] px-2.5 rounded-lg text-xs font-semibold border transition-colors ${
                  keyword === kw
                    ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-[#EFF6FF] hover:text-[#1E3A8A]'
                }`}
              >
                {kw}
              </button>
            ))}
          </div>
        </form>

        {accidentsLoading ? (
          <div className="py-8 flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-[#1E3A8A]" aria-hidden="true" />
            <span>안전보건공단 국내재해사례를 조회하는 중입니다...</span>
          </div>
        ) : accidentsError ? (
          <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs sm:text-sm text-red-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{accidentsError}</span>
          </div>
        ) : accidents && !accidents.configured ? (
          <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 sm:p-5 space-y-3">
            <div className="flex items-start gap-2.5">
              <KeyRound className="w-5 h-5 text-[#1E3A8A] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-slate-900">
                  공공데이터포털 인증키 연동 대기 중
                </p>
                <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                  {accidents.notice}
                </p>
                <p className="text-xs text-slate-500">
                  활용신청 API: <strong className="text-slate-700">한국산업안전보건공단_국내재해사례 게시판 정보 조회서비스</strong> ·
                  환경변수 <code className="px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-800 font-mono">DATA_GO_KR_API_KEY</code>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href="https://www.data.go.kr"
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] px-3.5 rounded-xl bg-[#1E3A8A] hover:bg-[#1E40AF] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <span>공공데이터포털 활용신청</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
              <a
                href="https://www.kosha.or.kr"
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] px-3.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <span>안전보건공단 재해사례 포털</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        ) : accidents && accidents.items.length > 0 ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>
                검색 결과{' '}
                <strong className="font-mono font-bold text-slate-800">
                  {accidents.totalCount.toLocaleString('ko-KR')}건
                </strong>
              </span>
              <span className="font-mono tabular-nums">페이지 {pageNo}</span>
            </div>

            <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
              {accidents.items.map((item) => {
                const isOpen = expandedCaseId === item.id;
                return (
                  <article key={item.id} className="bg-white">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedCaseId(isOpen ? null : item.id)
                      }
                      aria-expanded={isOpen}
                      className="w-full p-3.5 sm:p-4 text-left hover:bg-slate-50 transition-colors flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                          <span className="font-bold text-[#1E3A8A]">
                            {item.industry}
                          </span>
                          {item.publishedDate && (
                            <span className="font-mono tabular-nums">
                              {item.publishedDate}
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm font-bold text-slate-900 leading-snug">
                          {item.title}
                        </h3>
                      </div>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                      )}
                    </button>

                    {isOpen && (
                      <div className="px-4 pb-4 pt-1 bg-[#F8FAFC] border-t border-slate-100 space-y-2.5 text-xs sm:text-[13px] text-slate-700 leading-relaxed">
                        {item.summary && (
                          <div>
                            <p className="font-bold text-slate-900 mb-0.5">
                              재해 개요
                            </p>
                            <p>{item.summary}</p>
                          </div>
                        )}
                        {item.cause && (
                          <div>
                            <p className="font-bold text-slate-900 mb-0.5">
                              발생 원인
                            </p>
                            <p>{item.cause}</p>
                          </div>
                        )}
                        {item.prevention && (
                          <div>
                            <p className="font-bold text-[#1E3A8A] mb-0.5">
                              예방 대책
                            </p>
                            <p>{item.prevention}</p>
                          </div>
                        )}
                        {item.detailUrl && (
                          <a
                            href={item.detailUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-bold text-[#1E3A8A] hover:underline"
                          >
                            <span>안전보건공단 원문 보기</span>
                            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>

            {accidents.totalCount > 10 && (
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={pageNo <= 1}
                  onClick={() => {
                    const prev = Math.max(1, pageNo - 1);
                    setPageNo(prev);
                    void loadAccidents({ keyword, business, pageNo: prev });
                  }}
                  className="min-h-[38px] px-3.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 disabled:opacity-40"
                >
                  이전
                </button>
                <span className="text-xs font-mono font-bold text-slate-700 px-2 tabular-nums">
                  {pageNo}
                </span>
                <button
                  type="button"
                  disabled={pageNo * 10 >= accidents.totalCount}
                  onClick={() => {
                    const next = pageNo + 1;
                    setPageNo(next);
                    void loadAccidents({ keyword, business, pageNo: next });
                  }}
                  className="min-h-[38px] px-3.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 disabled:opacity-40"
                >
                  다음
                </button>
              </div>
            )}
          </div>
        ) : (
          <p className="text-xs sm:text-sm text-slate-500 py-4">
            {accidents?.notice || '조회된 재해사례가 없습니다.'}
          </p>
        )}
      </section>
    </div>
  );
}
