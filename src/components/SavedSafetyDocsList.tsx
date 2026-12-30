import { useMemo, useState } from 'react';
import {
  ChevronRight,
  FileDown,
  FilePlus2,
  Loader2,
  Search,
  Trash2,
} from 'lucide-react';
import type { SavedSafetyDocumentRecord } from '../types/safetyDocGen';
import { getApprovalLineLabel } from '../utils/approvalLine';
import { exportGeneratedSafetyDocToPdf } from '../utils/safetyDocExport';
import {
  filterSavedSafetyDocs,
  getSafetyDocSummaryMetric,
  getSafetyDocTypeBadge,
  type SavedSafetyDocFilter,
} from '../utils/savedSafetyDocHelpers';

interface SavedSafetyDocsListProps {
  docs: SavedSafetyDocumentRecord[];
  onOpenDoc: (record: SavedSafetyDocumentRecord) => void;
  onDeleteDoc: (docId: string) => void;
  onCreateNew?: () => void;
  onNotify?: (message: string) => void;
  emptyTitle?: string;
  emptyDescription?: string;
}

function formatDateKo(iso: string): string {
  try {
    const d = new Date(iso);
    return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(
      d.getDate()
    ).padStart(2, '0')}`;
  } catch {
    return '';
  }
}

export function SavedSafetyDocsList({
  docs,
  onOpenDoc,
  onDeleteDoc,
  onCreateNew,
  onNotify,
  emptyTitle = '저장된 안전문서가 없습니다.',
  emptyDescription = '위험성평가표·TBM 활동일지·안전작업허가서·안전점검표를 생성한 뒤 "내 문서함에 저장" 버튼을 눌러 보관하세요.',
}: SavedSafetyDocsListProps) {
  const [filterType, setFilterType] = useState<SavedSafetyDocFilter>('all');
  const [keyword, setKeyword] = useState('');
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const counts = useMemo(() => {
    let risk = 0;
    let tbm = 0;
    let ptw = 0;
    let checklist = 0;
    for (const item of docs) {
      if (item.docType === 'risk_assessment') risk += 1;
      else if (item.docType === 'tbm_log') tbm += 1;
      else if (item.docType === 'ptw_permit') ptw += 1;
      else checklist += 1;
    }
    return { all: docs.length, risk, tbm, ptw, checklist };
  }, [docs]);

  const filteredDocs = useMemo(
    () => filterSavedSafetyDocs(docs, filterType, keyword),
    [docs, filterType, keyword]
  );

  const handleExportPdf = async (record: SavedSafetyDocumentRecord) => {
    if (exportingId) return;
    setExportingId(record.id);
    try {
      const fileName = await exportGeneratedSafetyDocToPdf(record.document);
      onNotify?.(`PDF가 저장되었습니다: ${fileName}`);
    } catch {
      onNotify?.('PDF 생성 중 오류가 발생했습니다. 다시 시도해 주세요.');
    } finally {
      setExportingId(null);
    }
  };

  if (docs.length === 0) {
    return (
      <div className="rounded-2xl bg-white border border-slate-200 p-8 sm:p-10 text-center space-y-3">
        <p className="text-base font-bold text-slate-900">{emptyTitle}</p>
        <p className="text-sm text-slate-500 max-w-md mx-auto">
          {emptyDescription}
        </p>
        {onCreateNew && (
          <button
            type="button"
            onClick={onCreateNew}
            className="inline-flex items-center justify-center gap-1.5 min-h-[46px] px-5 rounded-xl bg-[#1E3A8A] text-white text-sm font-bold hover:bg-[#1E40AF] transition-colors"
          >
            <FilePlus2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>새 안전문서 작성하기</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filter & Search Bar */}
      <div className="rounded-2xl bg-white border border-slate-200 p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="안전문서 종류별 필터"
          className="flex flex-wrap items-center gap-1.5"
        >
          {(
            [
              { id: 'all', label: '전체', count: counts.all },
              { id: 'risk_assessment', label: '위험성평가표', count: counts.risk },
              { id: 'tbm_log', label: 'TBM 활동일지', count: counts.tbm },
              { id: 'ptw_permit', label: '안전작업허가서', count: counts.ptw },
              { id: 'safety_checklist', label: '안전점검표', count: counts.checklist },
            ] as const
          ).map((tab) => {
            const active = filterType === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilterType(tab.id)}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#1E3A8A] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    active ? 'text-blue-200' : 'text-slate-500'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-64">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="문서명·작업명·장소 검색"
            aria-label="저장된 안전문서 검색"
            className="w-full min-h-[40px] pl-9 pr-3 py-1.5 text-xs sm:text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
          />
        </div>
      </div>

      {/* Filtered Cards */}
      {filteredDocs.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center space-y-2">
          <p className="text-sm font-bold text-slate-800">
            조건에 맞는 저장 안전문서가 없습니다.
          </p>
          <p className="text-xs text-slate-500">
            다른 문서 유형이나 검색어로 다시 확인해 보세요.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredDocs.map((record) => {
            const typeMeta = getSafetyDocTypeBadge(record.docType);
            const approvalLabel = getApprovalLineLabel(record.approvalLine);
            const isExporting = exportingId === record.id;
            const isConfirmingDelete = confirmDeleteId === record.id;

            return (
              <article
                key={record.id}
                className="rounded-2xl bg-white border border-slate-200 hover:border-[#1E3A8A]/40 transition-colors overflow-hidden flex flex-col justify-between"
              >
                <button
                  type="button"
                  onClick={() => onOpenDoc(record)}
                  className="w-full p-4 sm:p-5 text-left flex-1 flex flex-col justify-between gap-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1E3A8A]"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-bold whitespace-nowrap ${typeMeta.badgeClass}`}
                        >
                          {typeMeta.label}
                        </span>
                        <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap">
                          결재: {approvalLabel}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400 font-mono tabular-nums shrink-0">
                        {formatDateKo(record.updatedAt)}
                      </span>
                    </div>

                    <h2 className="text-base font-bold text-slate-900 leading-snug">
                      {record.title}
                    </h2>

                    <p className="text-xs text-slate-600 leading-relaxed">
                      {[
                        record.industry || '업종 미입력',
                        record.location || '장소 미입력',
                        `${record.workerCount}명`,
                        `작성일 ${record.workDate}`,
                      ].join(' · ')}
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#1E3A8A]">
                      {getSafetyDocSummaryMetric(record)}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      클릭하여 열기·수정
                    </span>
                  </div>
                </button>

                {/* Card Footer Actions */}
                <div className="px-4 sm:px-5 py-2.5 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleExportPdf(record)}
                      disabled={exportingId !== null}
                      aria-label={`${record.title} PDF 저장`}
                      className="min-h-[38px] px-3 rounded-lg text-xs font-bold text-[#1E3A8A] bg-[#EFF6FF] border border-blue-200 hover:bg-blue-100 disabled:opacity-60 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                    >
                      {isExporting ? (
                        <Loader2
                          className="w-3.5 h-3.5 animate-spin shrink-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <FileDown
                          className="w-3.5 h-3.5 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span>{isExporting ? '생성 중' : 'PDF 저장'}</span>
                    </button>

                    {isConfirmingDelete ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[38px] px-2.5 rounded-lg text-xs font-semibold bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 whitespace-nowrap"
                        >
                          취소
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteDoc(record.id);
                            setConfirmDeleteId(null);
                          }}
                          className="min-h-[38px] px-2.5 rounded-lg text-xs font-bold bg-red-600 text-white hover:bg-red-700 whitespace-nowrap"
                        >
                          삭제 확정
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(record.id)}
                        aria-label={`${record.title} 삭제`}
                        className="min-h-[38px] px-2.5 rounded-lg text-xs font-semibold text-red-700 hover:bg-red-50 inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>삭제</span>
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenDoc(record)}
                    className="min-h-[38px] px-2.5 rounded-lg inline-flex items-center text-xs font-semibold text-[#1E3A8A] hover:bg-blue-50 whitespace-nowrap transition-colors"
                  >
                    <span>열기·수정</span>
                    <ChevronRight
                      className="w-4 h-4 ml-0.5 shrink-0"
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
