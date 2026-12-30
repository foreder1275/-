import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  Eye,
  FileText,
  FileWarning,
  KeyRound,
  Loader2,
  Paperclip,
  RefreshCw,
  Search,
} from 'lucide-react';
import type {
  KoshaAccidentAttachmentsResponse,
  KoshaAccidentsResponse,
  KosisStatsResponse,
} from '../types/safetyIntel';
import { downloadFileFromUrl } from '../utils/fileDownload';
import {
  buildKoshaAttachmentProxyUrl,
  classifyAttachmentPreviewType,
  getKosisIndustryRanking,
  getKosisYearlyTrend,
  KOSHA_BUSINESS_OPTIONS,
  summarizeKosisStats,
} from '../utils/safetyIntelLogic';
import { ImageAttachmentPreviewModal } from './ImageAttachmentPreviewModal';
import { PdfPreviewModal } from './PdfPreviewModal';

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
  const [selectedMetric, setSelectedMetric] = useState<string>('재해자수');
  const [statsViewMode, setStatsViewMode] = useState<'trend' | 'industry'>('trend');

  // KOSHA Domestic Accident Cases State
  const [business, setBusiness] = useState('');
  const [keyword, setKeyword] = useState('');
  const [pageNo, setPageNo] = useState(1);
  const [accidents, setAccidents] = useState<KoshaAccidentsResponse | null>(null);
  const [accidentsLoading, setAccidentsLoading] = useState(true);
  const [accidentsError, setAccidentsError] = useState<string | null>(null);
  const [expandedCaseId, setExpandedCaseId] = useState<string | null>(null);
  const [previewAttachment, setPreviewAttachment] = useState<{
    kind: 'pdf' | 'image';
    caseTitle: string;
    industry: string;
    fileName: string;
    fileExtension: string;
    previewUrl: string;
    downloadUrl: string;
  } | null>(null);
  const [downloadingAttachmentId, setDownloadingAttachmentId] = useState<string | null>(null);
  const [attachmentsByBoardNo, setAttachmentsByBoardNo] = useState<
    Record<
      string,
      {
        loading: boolean;
        data: KoshaAccidentAttachmentsResponse | null;
        error: string | null;
      }
    >
  >({});

  const handleDownloadAttachment = async (
    attId: string,
    boardNo: string,
    attIdx: number,
    fileName: string
  ) => {
    if (downloadingAttachmentId) return;
    setDownloadingAttachmentId(attId);
    const downloadUrl = buildKoshaAttachmentProxyUrl(boardNo, attIdx, {
      download: true,
    });
    await downloadFileFromUrl(downloadUrl, fileName);
    setDownloadingAttachmentId(null);
  };

  const loadAttachmentsForBoardNo = useCallback(
    async (boardNo: string, forceReload = false) => {
      if (!boardNo) return;
      let shouldFetch = true;
      setAttachmentsByBoardNo((prev) => {
        const existing = prev[boardNo];
        if (
          !forceReload &&
          existing &&
          (existing.loading || (existing.data && !existing.error))
        ) {
          shouldFetch = false;
          return prev;
        }
        return {
          ...prev,
          [boardNo]: {
            loading: true,
            data: existing?.data ?? null,
            error: null,
          },
        };
      });

      if (!shouldFetch) return;

      try {
        const res = await fetch(
          `/api/safety-intel/accidents/${encodeURIComponent(boardNo)}/attachments`
        );
        if (!res.ok) {
          throw new Error('첨부파일 정보를 불러오지 못했습니다.');
        }
        const data = (await res.json()) as KoshaAccidentAttachmentsResponse;
        setAttachmentsByBoardNo((prev) => ({
          ...prev,
          [boardNo]: {
            loading: false,
            data,
            error: null,
          },
        }));
      } catch (err) {
        setAttachmentsByBoardNo((prev) => ({
          ...prev,
          [boardNo]: {
            loading: false,
            data: null,
            error:
              err instanceof Error
                ? err.message
                : '첨부파일 조회 중 오류가 발생했습니다.',
          },
        }));
      }
    },
    []
  );

  const loadKosisStats = useCallback(
    async (span: '5' | '3', forceRefresh = false) => {
      setStatsLoading(true);
      setStatsError(null);
      const endYear = new Date().getFullYear() - 1;
      const startYear = endYear - (span === '5' ? 5 : 3);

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

  const kosisSummary = useMemo(
    () => summarizeKosisStats(stats?.rows ?? []),
    [stats]
  );

  const activeMetric = useMemo(() => {
    if (kosisSummary.availableMetrics.includes(selectedMetric)) {
      return selectedMetric;
    }
    return kosisSummary.availableMetrics[0] ?? '재해자수';
  }, [kosisSummary.availableMetrics, selectedMetric]);

  const displayedStatsRows = useMemo(() => {
    if (!stats?.rows.length) return [];
    if (statsViewMode === 'trend') {
      const trend = getKosisYearlyTrend(stats.rows, activeMetric);
      if (trend.length > 0) return trend;
    }
    if (kosisSummary.latestPeriod) {
      const ranking = getKosisIndustryRanking(
        stats.rows,
        activeMetric,
        kosisSummary.latestPeriod,
        10
      );
      if (ranking.length > 0) return ranking;
    }
    return stats.rows.filter((r) => r.itemName === activeMetric).slice(0, 12);
  }, [stats, statsViewMode, activeMetric, kosisSummary.latestPeriod]);

  const maxStatValue = useMemo(() => {
    let max = 0;
    for (const r of displayedStatsRows) {
      if (r.value > max) max = r.value;
    }
    return max || 1;
  }, [displayedStatsRows]);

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
        ) : displayedStatsRows.length > 0 ? (
          <div className="space-y-4">
            {/* Latest Confirmed Year Headline KPIs */}
            {kosisSummary.headlineMetrics.length > 0 && kosisSummary.latestPeriod && (
              <div className="space-y-2">
                <p className="text-[11px] font-bold text-slate-500">
                  최신 확정 연도({kosisSummary.latestPeriod}년) 전국 산업재해 주요 지표
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {kosisSummary.headlineMetrics.map((m) => (
                    <div
                      key={m.itemName}
                      className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3"
                    >
                      <p className="text-[11px] font-semibold text-slate-500">
                        {m.itemName}
                      </p>
                      <p className="text-base sm:text-lg font-mono font-bold text-[#1E3A8A] tabular-nums mt-0.5">
                        {m.value.toLocaleString('ko-KR')}
                        <span className="text-xs font-sans font-semibold text-slate-500 ml-1">
                          {m.unit}
                        </span>
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Metric & View Mode Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap gap-1.5">
                {kosisSummary.availableMetrics.slice(0, 6).map((metric) => (
                  <button
                    key={metric}
                    type="button"
                    onClick={() => setSelectedMetric(metric)}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-bold border transition-colors ${
                      activeMetric === metric
                        ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-[#EFF6FF] hover:text-[#1E3A8A]'
                    }`}
                  >
                    {metric}
                  </button>
                ))}
              </div>

              <div className="inline-flex rounded-lg bg-slate-100 p-0.5 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setStatsViewMode('trend')}
                  className={`min-h-[32px] px-2.5 rounded-md text-xs font-bold transition-colors ${
                    statsViewMode === 'trend'
                      ? 'bg-white text-[#1E3A8A] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  연도별 추이
                </button>
                <button
                  type="button"
                  onClick={() => setStatsViewMode('industry')}
                  className={`min-h-[32px] px-2.5 rounded-md text-xs font-bold transition-colors ${
                    statsViewMode === 'industry'
                      ? 'bg-white text-[#1E3A8A] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  업종별 상위
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {displayedStatsRows.map((row, idx) => {
                const widthPct = Math.max(
                  4,
                  Math.round((row.value / maxStatValue) * 100)
                );
                const isHighlightIndustry =
                  statsViewMode === 'industry' &&
                  (row.category.includes('건설') ||
                    row.category.includes('전기') ||
                    row.category.includes('시설'));
                return (
                  <div
                    key={`${row.period}-${row.category}-${row.itemName}-${idx}`}
                    className="space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span
                        className={`font-semibold truncate ${
                          isHighlightIndustry ? 'text-[#1E3A8A] font-bold' : 'text-slate-800'
                        }`}
                      >
                        {statsViewMode === 'trend'
                          ? `${row.period}년 (${row.category})`
                          : `${idx + 1}. ${row.category} (${row.period}년)`}
                      </span>
                      <span className="font-mono font-bold text-[#1E3A8A] tabular-nums shrink-0">
                        {row.value.toLocaleString('ko-KR')} {row.unit}
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          isHighlightIndustry ? 'bg-amber-500' : 'bg-[#1E3A8A]'
                        }`}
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
                const attachState = item.boardNo
                  ? attachmentsByBoardNo[item.boardNo]
                  : undefined;

                const handleToggleExpand = () => {
                  const nextOpen = !isOpen;
                  setExpandedCaseId(nextOpen ? item.id : null);
                  if (nextOpen && item.boardNo && item.attachmentCount > 0) {
                    void loadAttachmentsForBoardNo(item.boardNo);
                  }
                };

                return (
                  <article key={item.id} className="bg-white">
                    <button
                      type="button"
                      onClick={handleToggleExpand}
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
                          {item.attachmentCount > 0 && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#EFF6FF] text-[#1E3A8A] font-semibold">
                              <Paperclip className="w-3 h-3" aria-hidden="true" />
                              <span>첨부 {item.attachmentCount}건</span>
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
                      <div className="px-4 pb-4 pt-2 bg-[#F8FAFC] border-t border-slate-100 space-y-3 text-xs sm:text-[13px] text-slate-700 leading-relaxed">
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

                        {/* KOSHA Domestic Accident Case Attachments */}
                        {item.boardNo && (
                          <div className="rounded-xl bg-white border border-slate-200 p-3 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                                <Paperclip
                                  className="w-3.5 h-3.5 text-[#1E3A8A] shrink-0"
                                  aria-hidden="true"
                                />
                                <span>
                                  첨부파일
                                  {item.attachmentCount > 0
                                    ? ` (${item.attachmentCount}건)`
                                    : ''}
                                </span>
                              </div>
                              {!attachState && item.attachmentCount === 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void loadAttachmentsForBoardNo(item.boardNo, true)
                                  }
                                  className="text-[11px] font-semibold text-[#1E3A8A] hover:underline"
                                >
                                  첨부파일 조회
                                </button>
                              )}
                              {attachState && !attachState.loading && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void loadAttachmentsForBoardNo(item.boardNo, true)
                                  }
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-[#1E3A8A]"
                                >
                                  <RefreshCw className="w-3 h-3" aria-hidden="true" />
                                  <span>다시 조회</span>
                                </button>
                              )}
                            </div>

                            {attachState?.loading ? (
                              <div className="py-2 flex items-center gap-2 text-xs text-slate-500">
                                <Loader2
                                  className="w-3.5 h-3.5 animate-spin text-[#1E3A8A]"
                                  aria-hidden="true"
                                />
                                <span>안전보건공단 첨부파일 정보를 조회하는 중입니다...</span>
                              </div>
                            ) : attachState?.error ? (
                              <div className="flex items-center justify-between gap-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-2.5 py-2">
                                <span>{attachState.error}</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void loadAttachmentsForBoardNo(item.boardNo, true)
                                  }
                                  className="font-bold underline shrink-0"
                                >
                                  재시도
                                </button>
                              </div>
                            ) : attachState?.data && attachState.data.items.length > 0 ? (
                              <ul className="space-y-1.5">
                                {attachState.data.items.map((att, attIdx) => {
                                  const previewKind = classifyAttachmentPreviewType(
                                    att.fileName,
                                    att.fileExtension
                                  );
                                  const canPreview =
                                    Boolean(att.fileUrl) &&
                                    (previewKind === 'pdf' || previewKind === 'image');
                                  const proxyPreviewUrl = buildKoshaAttachmentProxyUrl(
                                    item.boardNo,
                                    attIdx
                                  );
                                  const proxyDownloadUrl = buildKoshaAttachmentProxyUrl(
                                    item.boardNo,
                                    attIdx,
                                    { download: true }
                                  );
                                  const isDownloadingThis =
                                    downloadingAttachmentId === att.id;

                                  const openPreview = () => {
                                    if (!canPreview) return;
                                    setPreviewAttachment({
                                      kind: previewKind === 'image' ? 'image' : 'pdf',
                                      caseTitle: item.title,
                                      industry: item.industry,
                                      fileName: att.fileName,
                                      fileExtension: att.fileExtension || 'PDF',
                                      previewUrl: proxyPreviewUrl,
                                      downloadUrl: proxyDownloadUrl,
                                    });
                                  };

                                  return (
                                    <li
                                      key={att.id}
                                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg bg-[#F8FAFC] border border-slate-200/80 px-2.5 py-2"
                                    >
                                      <div className="flex items-center gap-2 min-w-0">
                                        <FileText
                                          className="w-4 h-4 text-[#1E3A8A] shrink-0"
                                          aria-hidden="true"
                                        />
                                        {canPreview ? (
                                          <button
                                            type="button"
                                            onClick={openPreview}
                                            className="text-xs font-semibold text-slate-800 hover:text-[#1E3A8A] hover:underline truncate text-left"
                                          >
                                            {att.fileName}
                                          </button>
                                        ) : (
                                          <span className="text-xs font-semibold text-slate-800 truncate">
                                            {att.fileName}
                                          </span>
                                        )}
                                        {att.fileExtension && (
                                          <span className="px-1.5 py-0.5 rounded bg-slate-200/80 text-[10px] font-mono font-bold text-slate-700 shrink-0">
                                            {att.fileExtension}
                                          </span>
                                        )}
                                      </div>

                                      {att.fileUrl ? (
                                        <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-auto">
                                          {canPreview && (
                                            <button
                                              type="button"
                                              onClick={openPreview}
                                              className="min-h-[34px] px-2.5 rounded-lg bg-[#1E3A8A] hover:bg-[#1E40AF] text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
                                            >
                                              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                              <span>미리보기</span>
                                            </button>
                                          )}
                                          <button
                                            type="button"
                                            disabled={isDownloadingThis}
                                            onClick={() =>
                                              void handleDownloadAttachment(
                                                att.id,
                                                item.boardNo,
                                                attIdx,
                                                att.fileName
                                              )
                                            }
                                            className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 shrink-0 disabled:opacity-60 ${
                                              canPreview
                                                ? 'bg-white border border-slate-300 hover:bg-slate-100 text-slate-700'
                                                : 'bg-[#1E3A8A] hover:bg-[#1E40AF] text-white'
                                            }`}
                                          >
                                            {isDownloadingThis ? (
                                              <Loader2
                                                className="w-3.5 h-3.5 animate-spin"
                                                aria-hidden="true"
                                              />
                                            ) : (
                                              <Download
                                                className="w-3.5 h-3.5"
                                                aria-hidden="true"
                                              />
                                            )}
                                            <span>다운로드</span>
                                          </button>
                                        </div>
                                      ) : (
                                        <span className="text-[11px] text-slate-400 shrink-0">
                                          경로 없음
                                        </span>
                                      )}
                                    </li>
                                  );
                                })}
                              </ul>
                            ) : attachState?.data?.notice ? (
                              <p className="text-xs text-slate-500">
                                {attachState.data.notice}
                              </p>
                            ) : (
                              <p className="text-xs text-slate-500">
                                등록된 첨부파일이 없습니다.
                              </p>
                            )}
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

      {/* In-App PDF Attachment Preview Modal */}
      {previewAttachment && previewAttachment.kind === 'pdf' && (
        <PdfPreviewModal
          form={{
            title: previewAttachment.fileName,
            fileType: 'PDF',
            fileUrl: previewAttachment.previewUrl,
            downloadFileName: previewAttachment.fileName,
          }}
          stageLabel={`국내 재해사례 · ${previewAttachment.industry}`}
          loadingLabel="재해사례 첨부파일을 불러오는 중입니다..."
          downloadUrl={previewAttachment.downloadUrl}
          onClose={() => setPreviewAttachment(null)}
        />
      )}

      {/* In-App Image Attachment Preview Modal */}
      {previewAttachment && previewAttachment.kind === 'image' && (
        <ImageAttachmentPreviewModal
          title={previewAttachment.fileName}
          subtitle={`국내 재해사례 · ${previewAttachment.industry} · ${previewAttachment.fileExtension}`}
          imageUrl={previewAttachment.previewUrl}
          downloadUrl={previewAttachment.downloadUrl}
          downloadFileName={previewAttachment.fileName}
          onClose={() => setPreviewAttachment(null)}
        />
      )}
    </div>
  );
}
