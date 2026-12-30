import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  BookMarked,
  ExternalLink,
  KeyRound,
  Loader2,
  Search,
} from 'lucide-react';
import type { KoshaLawSearchResponse } from '../types/safetyIntel';
import {
  KOSHA_LAW_CATEGORIES,
  KOSHA_SMART_KEYWORDS,
} from '../utils/safetyIntelLogic';

export function KoshaSmartLawSearchPanel() {
  const [query, setQuery] = useState('고소작업대');
  const [category, setCategory] = useState('all');
  const [pageNo, setPageNo] = useState(1);
  const [result, setResult] = useState<KoshaLawSearchResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const runSearch = useCallback(
    async (opts: { q: string; category: string; pageNo: number }) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          q: opts.q.trim(),
          category: opts.category,
          pageNo: String(opts.pageNo),
          numOfRows: '10',
        });
        const res = await fetch(
          `/api/safety-intel/kosha-search?${params.toString()}`
        );
        if (!res.ok) {
          throw new Error('안전보건법령 스마트검색에 실패했습니다.');
        }
        const data = (await res.json()) as KoshaLawSearchResponse;
        setResult(data);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : '법령 스마트검색 중 오류가 발생했습니다.'
        );
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    void runSearch({ q: '고소작업대', category: 'all', pageNo: 1 });
  }, [runSearch]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPageNo(1);
    void runSearch({ q: query, category, pageNo: 1 });
  };

  return (
    <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
      <div>
        <div className="flex items-center gap-2">
          <BookMarked className="w-5 h-5 text-[#1E3A8A] shrink-0" aria-hidden="true" />
          <h2 className="text-base sm:text-lg font-bold text-slate-900">
            한국산업안전보건공단 법령 스마트검색
          </h2>
        </div>
        <p className="text-xs sm:text-sm text-slate-600 mt-1">
          현장 용어(예: 고소작업대, 보호구, 밀폐공간)만 입력해도 산업안전보건법·안전보건기준규칙·중대재해처벌법·KOSHA GUIDE의 연관 조문을 AI 유의어 사전으로 통합 검색합니다.
        </p>
      </div>

      {/* Category Filter + Search Input */}
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {KOSHA_LAW_CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setCategory(cat.id);
                  setPageNo(1);
                  void runSearch({ q: query, category: cat.id, pageNo: 1 });
                }}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-bold transition-colors ${
                  active
                    ? 'bg-[#1E3A8A] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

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
              placeholder="현장 용어 또는 법령 키워드 입력 (예: 고소작업대, 안전대, 밀폐공간)"
              aria-label="안전보건법령 스마트검색어"
              className="w-full min-h-[46px] pl-10 pr-3 rounded-xl border border-slate-300 bg-[#F8FAFC] focus:bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="min-h-[46px] px-6 rounded-xl bg-[#1E3A8A] hover:bg-[#1E40AF] text-white text-sm font-bold disabled:opacity-60 whitespace-nowrap"
          >
            스마트검색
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
              onClick={() => {
                setQuery(kw);
                setPageNo(1);
                void runSearch({ q: kw, category, pageNo: 1 });
              }}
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

      {/* Results Area */}
      {loading ? (
        <div className="py-8 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-[#1E3A8A]" aria-hidden="true" />
          <span>안전보건공단 법령 스마트검색 결과를 조회하는 중입니다...</span>
        </div>
      ) : error ? (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs sm:text-sm text-red-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : result && !result.configured ? (
        <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 sm:p-5 space-y-3">
          <div className="flex items-start gap-2.5">
            <KeyRound className="w-5 h-5 text-[#1E3A8A] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-sm font-bold text-slate-900">
                공공데이터포털 인증키 연동 대기 중
              </p>
              <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                {result.notice}
              </p>
              <p className="text-xs text-slate-500">
                활용신청 API: <strong className="text-slate-700">한국산업안전보건공단_안전보건법령 스마트검색</strong> ·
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
              href="https://portal.kosha.or.kr"
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] px-3.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <span>안전보건공단 산업안전포털</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      ) : result && result.items.length > 0 ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              &ldquo;{result.query}&rdquo; 검색 결과{' '}
              <strong className="font-mono font-bold text-slate-800">
                {result.totalCount.toLocaleString('ko-KR')}건
              </strong>
            </span>
            <span className="font-mono tabular-nums">페이지 {pageNo}</span>
          </div>

          <div className="space-y-2.5">
            {result.items.map((item) => (
              <article
                key={item.id}
                className="rounded-xl border border-slate-200 p-4 space-y-1.5 hover:border-[#1E3A8A]/40 transition-colors"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#1E3A8A]">{item.category}</span>
                  {item.articleTitle && (
                    <span className="font-semibold text-slate-600">
                      {item.articleTitle}
                    </span>
                  )}
                </div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  {item.lawName}
                </h3>
                {item.snippet && (
                  <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                    {item.snippet}
                  </p>
                )}
                {item.detailUrl && (
                  <div className="pt-1">
                    <a
                      href={item.detailUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#1E3A8A] hover:underline"
                    >
                      <span>조문 원문 보기</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </div>
                )}
              </article>
            ))}
          </div>

          {result.totalCount > 10 && (
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                disabled={pageNo <= 1}
                onClick={() => {
                  const prev = Math.max(1, pageNo - 1);
                  setPageNo(prev);
                  void runSearch({ q: query, category, pageNo: prev });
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
                disabled={pageNo * 10 >= result.totalCount}
                onClick={() => {
                  const next = pageNo + 1;
                  setPageNo(next);
                  void runSearch({ q: query, category, pageNo: next });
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
          {result?.notice || '검색 결과가 없습니다.'}
        </p>
      )}
    </section>
  );
}
