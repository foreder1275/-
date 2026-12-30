import { useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  ClipboardPlus,
  CloudUpload,
  FileDown,
  Loader2,
  Trash2,
} from 'lucide-react';
import type { MatchedDocument, OrderChecklist } from '../types/safety';
import type { DocumentVerificationResult } from '../types/verification';
import {
  loadPreferredApprovalLine,
  savePreferredApprovalLine,
  type ApprovalLineType,
} from '../utils/approvalLine';
import { exportChecklistToPdf } from '../utils/checklistExport';
import {
  calculateChecklistProgress,
  filterRequiredDocuments,
  getContractLabel,
  getHazardLabel,
} from '../utils/safetyLogic';
import { ApprovalLineSelector } from './ApprovalLineSelector';
import {
  ChecklistProgressCard,
  ChecklistStageGroup,
} from './ChecklistStageGroup';

interface MyChecklistsViewProps {
  checklists: OrderChecklist[];
  selectedId: string | null;
  onSelectChecklist: (id: string | null) => void;
  onToggleDocCheck: (checklistId: string, docId: string) => void;
  onResetChecks: (checklistId: string) => void;
  onUpdateMemo: (checklistId: string, memo: string) => void;
  onDeleteChecklist: (checklistId: string) => void;
  onOpenDetail: (item: MatchedDocument, checklistId: string) => void;
  onOpenVerify?: (item: MatchedDocument, checklist: OrderChecklist) => void;
  getVerificationMap?: (
    checklistId: string
  ) => Record<string, DocumentVerificationResult>;
  onGoToDiagnosis: () => void;
  onNotify?: (message: string) => void;
  legacyLocalCount?: number;
  onImportLocalChecklists?: () => void;
  isImportingLocal?: boolean;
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

export function MyChecklistsView({
  checklists,
  selectedId,
  onSelectChecklist,
  onToggleDocCheck,
  onResetChecks,
  onUpdateMemo,
  onDeleteChecklist,
  onOpenDetail,
  onOpenVerify,
  getVerificationMap,
  onGoToDiagnosis,
  onNotify,
  legacyLocalCount = 0,
  onImportLocalChecklists,
  isImportingLocal = false,
}: MyChecklistsViewProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [approvalLine, setApprovalLine] = useState<ApprovalLineType>(() =>
    loadPreferredApprovalLine()
  );

  const handleChangeApprovalLine = (next: ApprovalLineType) => {
    setApprovalLine(next);
    savePreferredApprovalLine(next);
  };

  const handleExportPdf = async (checklist: OrderChecklist) => {
    if (exportingId) return;
    setExportingId(checklist.id);
    try {
      await exportChecklistToPdf(checklist, approvalLine);
      onNotify?.(`"${checklist.title}" PDF 파일이 저장되었습니다.`);
    } catch {
      onNotify?.('PDF 생성 중 오류가 발생했습니다. 다시 시도해 주세요.');
    } finally {
      setExportingId(null);
    }
  };

  const selectedChecklist =
    checklists.find((item) => item.id === selectedId) ?? null;

  // Detail View for a single saved order project
  if (selectedChecklist) {
    const matchedDocs = filterRequiredDocuments(
      selectedChecklist.contractType,
      selectedChecklist.hazards
    );
    const progress = calculateChecklistProgress(
      matchedDocs,
      selectedChecklist.checkedDocIds
    );
    const isConfirmingDelete = confirmDeleteId === selectedChecklist.id;
    const isExporting = exportingId === selectedChecklist.id;

    return (
      <>
        <div className="space-y-5 print:hidden">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setConfirmDeleteId(null);
                onSelectChecklist(null);
              }}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3 -ml-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-200/70 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>목록으로</span>
            </button>

            {isConfirmingDelete ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(null)}
                  className="min-h-[40px] px-3 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200"
                >
                  취소
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteChecklist(selectedChecklist.id);
                    setConfirmDeleteId(null);
                  }}
                  className="min-h-[40px] px-3 rounded-lg text-xs font-bold bg-red-600 text-white hover:bg-red-700"
                >
                  삭제 확정
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDeleteId(selectedChecklist.id)}
                aria-label={`${selectedChecklist.title} 삭제`}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>발주 건 삭제</span>
              </button>
            )}
          </div>

          {/* Project Summary Header */}
          <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-3.5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                  <span className="font-semibold text-[#1E3A8A]">
                    {getContractLabel(selectedChecklist.contractType)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedChecklist.department}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedChecklist.vendorName}</span>
                </div>
                <h1 className="text-lg sm:text-xl font-bold text-slate-900">
                  {selectedChecklist.title}
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  포함 위험 작업:{' '}
                  <strong className="font-semibold text-slate-700">
                    {selectedChecklist.hazards.map(getHazardLabel).join(' · ')}
                  </strong>
                </p>
              </div>

              {/* Approval Line + PDF Save Action */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 shrink-0">
                <ApprovalLineSelector
                  value={approvalLine}
                  onChange={handleChangeApprovalLine}
                  compact
                  label="결재란"
                />
                <button
                  type="button"
                  onClick={() => void handleExportPdf(selectedChecklist)}
                  disabled={exportingId !== null}
                  aria-label={`${selectedChecklist.title} 결과 PDF 저장`}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-bold bg-[#1E3A8A] text-white hover:bg-[#1E40AF] active:scale-[0.99] disabled:opacity-60 transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-[#1E3A8A]"
                >
                  {isExporting ? (
                    <Loader2
                      className="w-4 h-4 shrink-0 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <FileDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{isExporting ? 'PDF 생성 중...' : 'PDF 저장'}</span>
                </button>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100">
              <label
                htmlFor="active-checklist-memo"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                현장 특이사항 메모 (자동 저장 · PDF 저장 시 함께 포함)
              </label>
              <textarea
                id="active-checklist-memo"
                rows={2}
                value={selectedChecklist.memo}
                onChange={(e) =>
                  onUpdateMemo(selectedChecklist.id, e.target.value)
                }
                placeholder="착공 일정, 방재센터 협의 내역, 보완 요청 사항 등을 기록하세요."
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
              />
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-4 lg:sticky lg:top-28">
              <ChecklistProgressCard
                progress={progress}
                title="현재 발주 건 준비 현황"
                subtitle={`최근 수정: ${formatDateKo(selectedChecklist.updatedAt)}`}
                onResetChecks={() => onResetChecks(selectedChecklist.id)}
              />
            </div>
            <div className="lg:col-span-8">
              <ChecklistStageGroup
                matchedDocs={matchedDocs}
                checkedDocIds={selectedChecklist.checkedDocIds}
                onToggleCheck={(docId) =>
                  onToggleDocCheck(selectedChecklist.id, docId)
                }
                onOpenDetail={(item) =>
                  onOpenDetail(item, selectedChecklist.id)
                }
                verificationMap={getVerificationMap?.(selectedChecklist.id)}
                onOpenVerify={
                  onOpenVerify
                    ? (item) => onOpenVerify(item, selectedChecklist)
                    : undefined
                }
              />
            </div>
          </div>
        </div>
      </>
    );
  }

  // List View of All Saved Checklists
  return (
    <>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              내 발주 체크리스트
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              진행 중인 도급·용역·공사 건별 안전보건 서류 수령 현황을 확인하고 PDF로 저장할 수 있습니다.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToDiagnosis}
            className="self-start sm:self-auto inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl text-sm font-bold bg-[#1E3A8A] text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0"
          >
            <ClipboardPlus className="w-4 h-4" aria-hidden="true" />
            <span>새 발주 진단하기</span>
          </button>
        </div>

        {legacyLocalCount > 0 && onImportLocalChecklists && (
          <div className="rounded-2xl bg-blue-50/80 border border-blue-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs sm:text-sm text-slate-700">
              <strong className="font-bold text-[#1E3A8A]">
                이 기기에 기존 저장된 발주 체크리스트 {legacyLocalCount}건
              </strong>
              이 있습니다. 내 계정으로 불러와 클라우드에 동기화할 수 있습니다.
            </div>
            <button
              type="button"
              disabled={isImportingLocal}
              onClick={onImportLocalChecklists}
              className="self-start sm:self-auto inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-[#1E3A8A] hover:bg-[#1E40AF] text-white text-xs font-bold disabled:opacity-60 whitespace-nowrap shrink-0 transition-colors"
            >
              {isImportingLocal ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <CloudUpload className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{isImportingLocal ? '불러오는 중...' : '내 계정으로 불러오기'}</span>
            </button>
          </div>
        )}

        {checklists.length > 0 && (
          <div className="rounded-2xl bg-white border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
            <ApprovalLineSelector
              value={approvalLine}
              onChange={handleChangeApprovalLine}
              compact
              label="결과표 PDF 결재라인"
            />
            <span className="text-xs text-slate-500">
              부서 특성에 맞게 결재란 구성을 선택한 뒤 PDF로 저장하세요.
            </span>
          </div>
        )}

        {checklists.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-3">
            <p className="text-base font-bold text-slate-900">
              저장된 발주 체크리스트가 없습니다.
            </p>
            <p className="text-sm text-slate-500">
              홈/진단 탭에서 계약 유형과 위험 작업을 선택한 뒤 발주 건으로 저장해 보세요.
            </p>
            <button
              type="button"
              onClick={onGoToDiagnosis}
              className="inline-flex items-center justify-center min-h-[46px] px-5 rounded-xl bg-[#1E3A8A] text-white text-sm font-bold hover:bg-[#1E40AF]"
            >
              맞춤형 서류 진단 시작
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {checklists.map((item) => {
              const matchedDocs = filterRequiredDocuments(
                item.contractType,
                item.hazards
              );
              const progress = calculateChecklistProgress(
                matchedDocs,
                item.checkedDocIds
              );
              const isComplete =
                progress.totalCount > 0 &&
                progress.checkedCount === progress.totalCount;
              const isExporting = exportingId === item.id;

              return (
                <article
                  key={item.id}
                  className="rounded-2xl bg-white border border-slate-200 hover:border-[#1E3A8A]/40 transition-colors overflow-hidden flex flex-col justify-between"
                >
                  <button
                    type="button"
                    onClick={() => onSelectChecklist(item.id)}
                    className="w-full p-4 sm:p-5 text-left flex-1 flex flex-col justify-between gap-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1E3A8A]"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1.5">
                        <span className="font-semibold text-[#1E3A8A]">
                          {getContractLabel(item.contractType)} · {item.department}
                        </span>
                        <span className="tabular-nums">
                          {formatDateKo(item.updatedAt)}
                        </span>
                      </div>
                      <h2 className="text-base font-bold text-slate-900 leading-snug">
                        {item.title}
                      </h2>
                      <p className="text-xs text-slate-600 mt-1">
                        수급업체: {item.vendorName} · 위험작업:{' '}
                        {item.hazards.map(getHazardLabel).join(', ')}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span
                          className={`font-bold ${
                            isComplete ? 'text-emerald-700' : 'text-slate-700'
                          }`}
                        >
                          {isComplete ? '서류 준비 완료' : '서류 준비 중'}
                        </span>
                        <span className="font-mono font-bold text-[#1E3A8A] tabular-nums">
                          {progress.checkedCount}/{progress.totalCount}건 (
                          {progress.percentage}%)
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            isComplete ? 'bg-emerald-600' : 'bg-[#1E3A8A]'
                          }`}
                          style={{ width: `${progress.percentage}%` }}
                        />
                      </div>
                    </div>
                  </button>

                  {/* Card Footer: Quick PDF Save + Open */}
                  <div className="px-4 sm:px-5 py-2.5 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => void handleExportPdf(item)}
                      disabled={exportingId !== null}
                      aria-label={`${item.title} PDF 저장`}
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

                    <button
                      type="button"
                      onClick={() => onSelectChecklist(item.id)}
                      className="min-h-[38px] px-2.5 rounded-lg inline-flex items-center text-xs font-semibold text-[#1E3A8A] hover:bg-blue-50 whitespace-nowrap transition-colors"
                    >
                      <span>체크리스트 열기</span>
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
    </>
  );
}

