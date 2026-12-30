import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  BookMarked,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  Eye,
  KeyRound,
  Loader2,
  Scale,
  Search,
} from 'lucide-react';
import type {
  KoshaLawSearchResponse,
  KoshaSmartSearchResponse,
} from '../types/safetyIntel';
import { downloadFileFromUrl } from '../utils/fileDownload';
import {
  buildKoshaGuideFileProxyUrl,
  KOSHA_SMART_KEYWORDS,
  KOSHA_SMART_LAW_CATEGORIES,
} from '../utils/safetyIntelLogic';
import { PdfPreviewModal } from './PdfPreviewModal';

type SearchMode = 'smart_law' | 'kosha_guide';

export function KoshaSmartLawSearchPanel() {
  const [mode, setMode] = useState<SearchMode>('smart_law');
  const [query, setQuery] = useState('고소작업대');

  // Smart Law Search state
  const [smartCategory, setSmartCategory] = useState('0');
  const [smartPageNo, setSmartPageNo] = useState(1);
  const [smartResult, setSmartResult] =
    useState<KoshaSmartSearchResponse | null>(null);
  const [smartLoading, setSmartLoading] = useState(true);
  const [smartError, setSmartError] = useState<string | null>(null);
  const [expandedSmartId, setExpandedSmartId] = useState<string | null>(null);

  // KOSHA GUIDE state
  const [guidePageNo, setGuidePageNo] = useState(1);
  const [guideResult, setGuideResult] =
    useState<KoshaLawSearchResponse | null>(null);
  const [guideLoading, setGuideLoading] = useState(false);
  const [guideError, setGuideError] = useState<string | null>(null);
  const [downloadingGuideNo, setDownloadingGuideNo] = useState<string | null>(
    null
  );
  const [previewGuide, setPreviewGuide] = useState<{
    guideNo: string;
    title: string;
    category: string;
    previewUrl: string;
    downloadUrl: string;
    downloadFileName: string;
  } | null>(null);

  const runSmartLawSearch = useCallback(
    async (opts: { q: string; category: string; pageNo: number }) => {
      setSmartLoading(true);
      setSmartError(null);
      try {
        const params = new URLSearchParams({
          q: opts.q.trim(),
          category: opts.category,
          pageNo: String(opts.pageNo),
          numOfRows: '10',
        });
        const res = await fetch(
          `/api/safety-intel/law-smart-search?${params.toString()}`
        );
        if (!res.ok) {
          throw new Error('안전보건법령 스마트검색에 실패했습니다.');
        }
        const data = (await res.json()) as KoshaSmartSearchResponse;
        setSmartResult(data);
      } catch (err) {
        setSmartError(
          err instanceof Error
            ? err.message
            : '안전보건법령 스마트검색 중 오류가 발생했습니다.'
        );
      } finally {
        setSmartLoading(false);
      }
    },
    []
  );

  const runKoshaGuideSearch = useCallback(
    async (opts: { q: string; pageNo: number }) => {
      setGuideLoading(true);
      setGuideError(null);
      try {
        const params = new URLSearchParams({
          q: opts.q.trim(),
          category: 'guide',
          pageNo: String(opts.pageNo),
          numOfRows: '10',
        });
        const res = await fetch(
          `/api/safety-intel/kosha-search?${params.toString()}`
        );
        if (!res.ok) {
          throw new Error('코샤가이드(KOSHA GUIDE) 검색에 실패했습니다.');
        }
        const data = (await res.json()) as KoshaLawSearchResponse;
        setGuideResult(data);
      } catch (err) {
        setGuideError(
          err instanceof Error
            ? err.message
            : '코샤가이드 검색 중 오류가 발생했습니다.'
        );
      } finally {
        setGuideLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    void runSmartLawSearch({ q: '고소작업대', category: '0', pageNo: 1 });
  }, [runSmartLawSearch]);

  const handleModeSwitch = (nextMode: SearchMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    if (nextMode === 'smart_law') {
      setSmartPageNo(1);
      void runSmartLawSearch({
        q: query,
        category: smartCategory,
        pageNo: 1,
      });
    } else {
      setGuidePageNo(1);
      void runKoshaGuideSearch({ q: query, pageNo: 1 });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'smart_law') {
      setSmartPageNo(1);
      void runSmartLawSearch({ q: query, category: smartCategory, pageNo: 1 });
    } else {
      setGuidePageNo(1);
      void runKoshaGuideSearch({ q: query, pageNo: 1 });
    }
  };

  const handleQuickKeyword = (kw: string) => {
    setQuery(kw);
    if (mode === 'smart_law') {
      setSmartPageNo(1);
      void runSmartLawSearch({ q: kw, category: smartCategory, pageNo: 1 });
    } else {
      setGuidePageNo(1);
      void runKoshaGuideSearch({ q: kw, pageNo: 1 });
    }
  };

  const handleDownloadGuide = async (guideNo: string, title: string) => {
    if (downloadingGuideNo) return;
    setDownloadingGuideNo(guideNo);
    const downloadUrl = buildKoshaGuideFileProxyUrl(guideNo, { download: true });
    const fileName = `${guideNo}_${title}.pdf`;
    await downloadFileFromUrl(downloadUrl, fileName);
    setDownloadingGuideNo(null);
  };

  const isLoading = mode === 'smart_law' ? smartLoading : guideLoading;

  return (
    <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <BookMarked
            className="w-5 h-5 text-[#1E3A8A] shrink-0"
            aria-hidden="true"
          />
          <h2 className="text-base sm:text-lg font-bold text-slate-900">
            안전보건법령 및 코샤가이드(KOSHA GUIDE) 검색
          </h2>
        </div>
        <p className="text-xs sm:text-sm text-slate-600">
          {mode === 'smart_law'
            ? '현장 용어(예: 스카이, 사다리, 추락, 보호구)를 입력하면 산업안전보건법·안전보건기준규칙·중대재해처벌법·KOSHA GUIDE 조문을 AI 유의어 사전으로 통합 검색합니다.'
            : '기술지원규정명(예: 고소작업대, 밀폐공간, 추락) 또는 규정번호(예: C-74-2015)를 입력하면 KOSHA GUIDE 기술지침과 원문 PDF 미리보기·다운로드를 제공합니다.'}
        </p>
      </div>

      {/* Mode Switcher: Smart Law Search vs KOSHA GUIDE PDF Search */}
      <div
        role="tablist"
        aria-label="검색 대상 선택"
        className="rounded-xl bg-slate-100 p-1 grid grid-cols-1 sm:grid-cols-2 gap-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'smart_law'}
          onClick={() => handleModeSwitch('smart_law')}
          className={`min-h-[42px] px-3.5 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors ${
            mode === 'smart_law'
              ? 'bg-white text-[#1E3A8A] shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Scale className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>안전보건법령 스마트검색</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mode === 'kosha_guide'}
          onClick={() => handleModeSwitch('kosha_guide')}
          className={`min-h-[42px] px-3.5 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors ${
            mode === 'kosha_guide'
              ? 'bg-white text-[#1E3A8A] shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <BookMarked className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>코샤가이드(KOSHA GUIDE) 원문</span>
        </button>
      </div>

      {/* Search Form */}
      <form onSubmit={handleSubmit} className="space-y-3">
        {mode === 'smart_law' && (
          <div className="flex flex-wrap items-center gap-1.5">
            {KOSHA_SMART_LAW_CATEGORIES.map((cat) => {
              const active = smartCategory === cat.id;
              const count =
                cat.id === '0'
                  ? smartResult?.totalCount
                  : smartResult?.categoryCounts[cat.id];
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setSmartCategory(cat.id);
                    setSmartPageNo(1);
                    void runSmartLawSearch({
                      q: query,
                      category: cat.id,
                      pageNo: 1,
                    });
                  }}
                  className={`min-h-[34px] px-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                    active
                      ? 'bg-[#1E3A8A] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <span>{cat.label}</span>
                  {typeof count === 'number' && count > 0 && (
                    <span
                      className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded ${
                        active
                          ? 'bg-white/20 text-white'
                          : 'bg-white text-slate-600'
                      }`}
                    >
                      {count.toLocaleString('ko-KR')}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                mode === 'smart_law'
                  ? '현장 용어 또는 법령 키워드 입력 (예: 고소작업대, 추락, 사다리, 보호구)'
                  : '규정명 또는 규정번호 입력 (예: 고소작업대, 밀폐공간, C-74-2015)'
              }
              aria-label={
                mode === 'smart_law'
                  ? '안전보건법령 스마트검색어'
                  : '코샤가이드 검색어'
              }
              className="w-full min-h-[46px] pl-10 pr-3 rounded-xl border border-slate-300 bg-[#F8FAFC] focus:bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>
          <button
            type="submit"
            disabled={isLoading}
            className="min-h-[46px] px-6 rounded-xl bg-[#1E3A8A] hover:bg-[#1E40AF] text-white text-sm font-bold disabled:opacity-60 whitespace-nowrap"
          >
            {mode === 'smart_law' ? '법령 검색' : '가이드 검색'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-500 mr-0.5">
            현장 추천 키워드:
          </span>
          {KOSHA_SMART_KEYWORDS.map((kw) => (
            <button
              key={kw}
              type="button"
              onClick={() => handleQuickKeyword(kw)}
              className={`min-h-[32px] px-2.5 rounded-lg text-xs font-semibold border transition-colors ${
                query === kw
                  ? 'bg-[#EFF6FF] text-[#1E3A8A] border-[#1E3A8A]'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {kw}
            </button>
          ))}
        </div>
      </form>

      {/* MODE 1: Smart Law Search Results */}
      {mode === 'smart_law' && (
        <>
          {smartLoading ? (
            <div className="py-8 flex items-center justify-center gap-2 text-sm text-slate-500">
              <Loader2
                className="w-4 h-4 animate-spin text-[#1E3A8A]"
                aria-hidden="true"
              />
              <span>안전보건법령 스마트검색 결과를 조회하는 중입니다...</span>
            </div>
          ) : smartError ? (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs sm:text-sm text-red-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{smartError}</span>
            </div>
          ) : smartResult && !smartResult.configured ? (
            <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 sm:p-5 space-y-3">
              <div className="flex items-start gap-2.5">
                <KeyRound
                  className="w-5 h-5 text-[#1E3A8A] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-900">
                    공공데이터포털 인증키 연동 대기 중
                  </p>
                  <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                    {smartResult.notice}
                  </p>
                  <p className="text-xs text-slate-500">
                    활용신청 API:{' '}
                    <strong className="text-slate-700">
                      한국산업안전보건공단_안전보건법령 스마트검색
                    </strong>{' '}
                    · 환경변수{' '}
                    <code className="px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-800 font-mono">
                      DATA_GO_KR_API_KEY
                    </code>
                  </p>
                </div>
              </div>
              <a
                href="https://www.data.go.kr/data/15123696/openapi.do"
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] px-3.5 rounded-xl bg-[#1E3A8A] hover:bg-[#1E40AF] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <span>공공데이터포털 활용신청</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          ) : smartResult && smartResult.items.length > 0 ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>
                  &ldquo;{smartResult.query}&rdquo; 법령·자료 검색 결과{' '}
                  <strong className="font-mono font-bold text-slate-800">
                    {smartResult.totalCount.toLocaleString('ko-KR')}건
                  </strong>
                </span>
                <span className="font-mono tabular-nums">
                  페이지 {smartPageNo}
                </span>
              </div>

              {smartResult.associatedWords.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-[#F8FAFC] border border-slate-200/80 px-3 py-2">
                  <span className="text-[11px] font-bold text-slate-500">
                    AI 연관 검색어:
                  </span>
                  {smartResult.associatedWords.map((word) => (
                    <button
                      key={word}
                      type="button"
                      onClick={() => handleQuickKeyword(word)}
                      className="px-2 py-0.5 rounded-md bg-white border border-slate-200 hover:border-[#1E3A8A] hover:text-[#1E3A8A] text-[11px] font-semibold text-slate-700 transition-colors"
                    >
                      {word}
                    </button>
                  ))}
                </div>
              )}

              <div className="space-y-2.5">
                {smartResult.items.map((item) => {
                  const isLong = item.content.length > 260;
                  const isExpanded = expandedSmartId === item.id;
                  const displayedContent =
                    isLong && !isExpanded
                      ? `${item.content.slice(0, 260).trim()}…`
                      : item.content;

                  return (
                    <article
                      key={item.id}
                      className="rounded-xl border border-slate-200 p-4 space-y-2 hover:border-[#1E3A8A]/40 transition-colors"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded bg-[#EFF6FF] text-[#1E3A8A] font-bold text-[11px]">
                            {item.categoryLabel}
                          </span>
                          {item.mediaStyle && (
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold text-[11px]">
                              {item.mediaStyle}
                            </span>
                          )}
                        </div>
                      </div>

                      <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
                        {item.title}
                      </h3>

                      {displayedContent && (
                        <p className="text-xs sm:text-[13px] text-slate-700 leading-relaxed whitespace-pre-line">
                          {displayedContent}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-3 pt-0.5">
                        {isLong && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedSmartId(isExpanded ? null : item.id)
                            }
                            className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-[#1E3A8A]"
                          >
                            {isExpanded ? (
                              <>
                                <span>내용 접기</span>
                                <ChevronUp
                                  className="w-3.5 h-3.5"
                                  aria-hidden="true"
                                />
                              </>
                            ) : (
                              <>
                                <span>전문 펼치기</span>
                                <ChevronDown
                                  className="w-3.5 h-3.5"
                                  aria-hidden="true"
                                />
                              </>
                            )}
                          </button>
                        )}

                        {item.fileUrl && (
                          <a
                            href={item.fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-bold text-[#1E3A8A] hover:underline"
                          >
                            <span>안전보건공단 자료 보기</span>
                            <ExternalLink
                              className="w-3.5 h-3.5"
                              aria-hidden="true"
                            />
                          </a>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>

              {smartResult.totalCount > 10 && (
                <div className="flex items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={smartPageNo <= 1}
                    onClick={() => {
                      const prev = Math.max(1, smartPageNo - 1);
                      setSmartPageNo(prev);
                      void runSmartLawSearch({
                        q: query,
                        category: smartCategory,
                        pageNo: prev,
                      });
                    }}
                    className="min-h-[38px] px-3.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 disabled:opacity-40"
                  >
                    이전
                  </button>
                  <span className="text-xs font-mono font-bold text-slate-700 px-2 tabular-nums">
                    {smartPageNo}
                  </span>
                  <button
                    type="button"
                    disabled={smartPageNo * 10 >= smartResult.totalCount}
                    onClick={() => {
                      const next = smartPageNo + 1;
                      setSmartPageNo(next);
                      void runSmartLawSearch({
                        q: query,
                        category: smartCategory,
                        pageNo: next,
                      });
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
              {smartResult?.notice || '검색 결과가 없습니다.'}
            </p>
          )}
        </>
      )}

      {/* MODE 2: KOSHA GUIDE Original PDF Search Results */}
      {mode === 'kosha_guide' && (
        <>
          {guideLoading ? (
            <div className="py-8 flex items-center justify-center gap-2 text-sm text-slate-500">
              <Loader2
                className="w-4 h-4 animate-spin text-[#1E3A8A]"
                aria-hidden="true"
              />
              <span>안전보건공단 KOSHA GUIDE 기술지원규정을 조회하는 중입니다...</span>
            </div>
          ) : guideError ? (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs sm:text-sm text-red-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{guideError}</span>
            </div>
          ) : guideResult && !guideResult.configured ? (
            <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 sm:p-5 space-y-3">
              <div className="flex items-start gap-2.5">
                <KeyRound
                  className="w-5 h-5 text-[#1E3A8A] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-900">
                    공공데이터포털 인증키 연동 대기 중
                  </p>
                  <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                    {guideResult.notice}
                  </p>
                  <p className="text-xs text-slate-500">
                    활용신청 API:{' '}
                    <strong className="text-slate-700">
                      한국산업안전보건공단_기술지원규정(코샤가이드) 조회 서비스
                    </strong>{' '}
                    · 환경변수{' '}
                    <code className="px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-800 font-mono">
                      DATA_GO_KR_API_KEY
                    </code>
                  </p>
                </div>
              </div>
              <a
                href="https://www.data.go.kr/data/15144147/openapi.do"
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] px-3.5 rounded-xl bg-[#1E3A8A] hover:bg-[#1E40AF] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <span>공공데이터포털 활용신청</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          ) : guideResult && guideResult.items.length > 0 ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>
                  {guideResult.query ? (
                    <>&ldquo;{guideResult.query}&rdquo; </>
                  ) : (
                    '전체 '
                  )}
                  KOSHA GUIDE 검색 결과{' '}
                  <strong className="font-mono font-bold text-slate-800">
                    {guideResult.totalCount.toLocaleString('ko-KR')}건
                  </strong>
                </span>
                <span className="font-mono tabular-nums">
                  페이지 {guidePageNo}
                </span>
              </div>

              <div className="space-y-2.5">
                {guideResult.items.map((item) => {
                  const hasProxyPdf = Boolean(item.guideNo && item.detailUrl);
                  const isDownloadingThis =
                    Boolean(item.guideNo) && downloadingGuideNo === item.guideNo;

                  const openPreview = () => {
                    if (!item.guideNo) return;
                    setPreviewGuide({
                      guideNo: item.guideNo,
                      title: item.lawName || item.title,
                      category: item.category,
                      previewUrl: buildKoshaGuideFileProxyUrl(item.guideNo),
                      downloadUrl: buildKoshaGuideFileProxyUrl(item.guideNo, {
                        download: true,
                      }),
                      downloadFileName: `${item.guideNo}_${item.lawName || item.title}.pdf`,
                    });
                  };

                  return (
                    <article
                      key={item.id}
                      className="rounded-xl border border-slate-200 p-4 space-y-2 hover:border-[#1E3A8A]/40 transition-colors"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-[#1E3A8A]">
                            {item.category}
                          </span>
                          {item.guideNo && (
                            <span className="px-2 py-0.5 rounded bg-[#EFF6FF] text-[#1E3A8A] font-mono font-bold text-[11px]">
                              {item.guideNo}
                            </span>
                          )}
                        </div>
                        {item.publishedDate && (
                          <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                            공표일 {item.publishedDate}
                          </span>
                        )}
                      </div>

                      <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
                        {item.lawName}
                      </h3>

                      {hasProxyPdf ? (
                        <div className="pt-1 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={openPreview}
                            className="min-h-[36px] px-3 rounded-lg bg-[#1E3A8A] hover:bg-[#1E40AF] text-white text-xs font-bold inline-flex items-center gap-1.5"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>PDF 미리보기</span>
                          </button>
                          <button
                            type="button"
                            disabled={isDownloadingThis}
                            onClick={() =>
                              void handleDownloadGuide(
                                item.guideNo,
                                item.lawName || item.title
                              )
                            }
                            className="min-h-[36px] px-3 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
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
                            <span>PDF 다운로드</span>
                          </button>
                        </div>
                      ) : item.detailUrl ? (
                        <div className="pt-1">
                          <a
                            href={item.detailUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-bold text-[#1E3A8A] hover:underline"
                          >
                            <span>원문 보기</span>
                            <ExternalLink
                              className="w-3.5 h-3.5"
                              aria-hidden="true"
                            />
                          </a>
                        </div>
                      ) : null}
                    </article>
                  );
                })}
              </div>

              {guideResult.totalCount > 10 && (
                <div className="flex items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={guidePageNo <= 1}
                    onClick={() => {
                      const prev = Math.max(1, guidePageNo - 1);
                      setGuidePageNo(prev);
                      void runKoshaGuideSearch({ q: query, pageNo: prev });
                    }}
                    className="min-h-[38px] px-3.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 disabled:opacity-40"
                  >
                    이전
                  </button>
                  <span className="text-xs font-mono font-bold text-slate-700 px-2 tabular-nums">
                    {guidePageNo}
                  </span>
                  <button
                    type="button"
                    disabled={guidePageNo * 10 >= guideResult.totalCount}
                    onClick={() => {
                      const next = guidePageNo + 1;
                      setGuidePageNo(next);
                      void runKoshaGuideSearch({ q: query, pageNo: next });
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
              {guideResult?.notice || '검색 결과가 없습니다.'}
            </p>
          )}
        </>
      )}

      {/* In-App KOSHA GUIDE PDF Preview Modal */}
      {previewGuide && (
        <PdfPreviewModal
          form={{
            title: `${previewGuide.guideNo} ${previewGuide.title}`,
            fileType: 'PDF',
            fileUrl: previewGuide.previewUrl,
            downloadFileName: previewGuide.downloadFileName,
          }}
          stageLabel={previewGuide.category}
          loadingLabel="코샤가이드(KOSHA GUIDE) PDF를 불러오는 중입니다..."
          downloadUrl={previewGuide.downloadUrl}
          onClose={() => setPreviewGuide(null)}
        />
      )}
    </section>
  );
}
