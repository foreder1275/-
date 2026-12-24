import { useMemo, useState } from 'react';
import { ChevronRight, Search, X } from 'lucide-react';
import { SAFETY_DOCUMENTS, STAGES } from '../data/documents';
import type { DocumentOwner, SafetyDocument, StageId } from '../types/safety';
import { searchAndFilterDocuments } from '../utils/safetyLogic';

interface AllDocumentsViewProps {
  onOpenDocument: (doc: SafetyDocument) => void;
}

const OWNER_FILTERS: (DocumentOwner | 'all')[] = [
  'all',
  '발주부서',
  '수급업체',
  '발주부서·수급업체 합동',
];

const STAGE_THEME: Record<
  StageId,
  {
    card: string;
    dot: string;
    labelText: string;
    divider: string;
    filterIdle: string;
    filterActive: string;
  }
> = {
  pre_contract: {
    card: 'bg-blue-50/90 border-blue-200 hover:bg-blue-100/70 hover:border-blue-300',
    dot: 'bg-[#1E3A8A]',
    labelText: 'text-[#1E3A8A]',
    divider: 'border-blue-200/60',
    filterIdle:
      'bg-blue-50 text-[#1E3A8A] border border-blue-200 hover:bg-blue-100',
    filterActive: 'bg-[#1E3A8A] text-white border border-[#1E3A8A]',
  },
  pre_work: {
    card: 'bg-amber-50/90 border-amber-200 hover:bg-amber-100/70 hover:border-amber-300',
    dot: 'bg-amber-600',
    labelText: 'text-amber-900',
    divider: 'border-amber-200/60',
    filterIdle:
      'bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100',
    filterActive: 'bg-amber-600 text-white border border-amber-600',
  },
  during_work: {
    card: 'bg-emerald-50/90 border-emerald-200 hover:bg-emerald-100/70 hover:border-emerald-300',
    dot: 'bg-emerald-600',
    labelText: 'text-emerald-900',
    divider: 'border-emerald-200/60',
    filterIdle:
      'bg-emerald-50 text-emerald-900 border border-emerald-200 hover:bg-emerald-100',
    filterActive: 'bg-emerald-700 text-white border border-emerald-700',
  },
};

export function AllDocumentsView({ onOpenDocument }: AllDocumentsViewProps) {
  const [query, setQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<StageId | 'all'>('all');
  const [ownerFilter, setOwnerFilter] = useState<DocumentOwner | 'all'>('all');

  const filteredDocs = useMemo(
    () =>
      searchAndFilterDocuments(SAFETY_DOCUMENTS, {
        query,
        stage: stageFilter,
        owner: ownerFilter,
      }),
    [query, stageFilter, ownerFilter]
  );

  const stageLabelMap = useMemo(
    () =>
      STAGES.reduce(
        (acc, stage) => {
          acc[stage.id] = stage.label;
          return acc;
        },
        {} as Record<StageId, string>
      ),
    []
  );

  const hasFilters =
    query.trim() !== '' || stageFilter !== 'all' || ownerFilter !== 'all';

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          발주 관련 서류
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          산안법·중대재해처벌법 기준 총 {SAFETY_DOCUMENTS.length}종의 필수·조건부
          서류를 검색하고 검토 포인트를 확인하세요.
        </p>
      </div>

      {/* Search & Filter Controls */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3.5">
        <div className="relative">
          <label htmlFor="all-docs-search" className="sr-only">
            서류명, 법령, 키워드 검색
          </label>
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="all-docs-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="서류명, 관련 법령(예: 제36조), 위험작업(예: 밀폐, PTW) 검색"
            className="w-full min-h-[46px] pl-10 pr-10 py-2.5 text-sm rounded-xl border border-slate-300 bg-[#F8FAFC] focus:bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A] focus:border-[#1E3A8A]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="검색어 지우기"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Stage Filter Segmented Bar */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setStageFilter('all')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors border ${
                stageFilter === 'all'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
              }`}
            >
              전체 단계 ({SAFETY_DOCUMENTS.length})
            </button>
            {STAGES.map((stage) => {
              const count = SAFETY_DOCUMENTS.filter(
                (d) => d.stage === stage.id
              ).length;
              const isActive = stageFilter === stage.id;
              const theme = STAGE_THEME[stage.id];
              return (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => setStageFilter(stage.id)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors inline-flex items-center gap-1.5 ${
                    isActive ? theme.filterActive : theme.filterIdle
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      isActive ? 'bg-white' : theme.dot
                    }`}
                    aria-hidden="true"
                  />
                  <span>
                    {stage.stepNumber} {stage.shortLabel} ({count})
                  </span>
                </button>
              );
            })}
          </div>

          {/* Owner Filter */}
          <div className="flex items-center gap-1.5 overflow-x-auto">
            <span className="text-xs font-medium text-slate-500 mr-1 whitespace-nowrap shrink-0">
              작성 주체:
            </span>
            {OWNER_FILTERS.map((owner) => {
              const isActive = ownerFilter === owner;
              return (
                <button
                  key={owner}
                  type="button"
                  onClick={() => setOwnerFilter(owner)}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    isActive
                      ? 'bg-[#FEF3C7] text-[#92400E] font-bold border border-amber-300'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {owner === 'all' ? '전체' : owner}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Results Count */}
      <div className="flex items-center justify-between text-xs text-slate-500 px-1">
        <span className="tabular-nums">
          검색 결과 <strong className="text-slate-900">{filteredDocs.length}</strong>건
        </span>
        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setStageFilter('all');
              setOwnerFilter('all');
            }}
            className="font-semibold text-[#1E3A8A] hover:underline"
          >
            필터 전체 해제
          </button>
        )}
      </div>

      {/* Document Grid */}
      {filteredDocs.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center">
          <p className="text-sm font-bold text-slate-900">
            조건에 맞는 안전보건 서류가 없습니다.
          </p>
          <p className="text-xs text-slate-500 mt-1">
            검색어를 줄이거나 단계·작성 주체 필터를 해제해 보세요.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setStageFilter('all');
              setOwnerFilter('all');
            }}
            className="mt-4 min-h-[44px] px-4 rounded-xl text-xs font-bold bg-[#1E3A8A] text-white hover:bg-[#1E40AF]"
          >
            발주 관련 서류 보기
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredDocs.map((doc) => {
            const isHazardSpecific = doc.requiredForHazards.length > 0;
            const theme = STAGE_THEME[doc.stage];
            return (
              <button
                key={doc.id}
                type="button"
                data-stage={doc.stage}
                onClick={() => onOpenDocument(doc)}
                className={`w-full text-left rounded-2xl border p-4 transition-colors flex flex-col justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] ${theme.card}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span
                      className={`text-xs font-bold inline-flex items-center gap-1.5 ${theme.labelText}`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${theme.dot}`}
                        aria-hidden="true"
                      />
                      <span>{stageLabelMap[doc.stage]}</span>
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-bold leading-none whitespace-nowrap shrink-0 border ${
                        isHazardSpecific
                          ? 'bg-white/90 text-[#92400E] border-amber-300'
                          : 'bg-white/90 text-[#1E3A8A] border-blue-200'
                      }`}
                    >
                      {isHazardSpecific ? '위험작업 조건부' : '기본 필수'}
                    </span>
                  </div>
                  <h2 className="text-[15px] font-bold text-slate-900 leading-snug">
                    {doc.title}
                  </h2>
                  <p className="text-xs text-slate-700 mt-1.5 line-clamp-2 leading-relaxed">
                    {doc.legalBasis}
                  </p>
                </div>

                <div
                  className={`pt-2.5 border-t flex items-center justify-between gap-2 text-xs text-slate-600 ${theme.divider}`}
                >
                  <span className="truncate">
                    {doc.owner} · {doc.triggerNote}
                  </span>
                  <ChevronRight
                    className="w-4 h-4 text-slate-500 shrink-0"
                    aria-hidden="true"
                  />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
