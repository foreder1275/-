import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  CheckCircle2,
  Circle,
  Download,
  Lightbulb,
  Loader2,
  Scale,
  Sparkles,
  X,
} from 'lucide-react';
import { STAGES } from '../data/documents';
import { getFormsForDocument } from '../data/forms';
import type { RequirementLevel, SafetyDocument } from '../types/safety';
import type { DocumentVerificationResult } from '../types/verification';
import { downloadFileFromUrl } from '../utils/fileDownload';
import { getVerdictLabel } from '../utils/verificationHelpers';

interface DocumentDetailModalProps {
  document: SafetyDocument | null;
  requirementLevel?: RequirementLevel;
  matchedReason?: string;
  isChecked?: boolean;
  onToggleCheck?: (docId: string) => void;
  verificationResult?: DocumentVerificationResult | null;
  onOpenVerify?: () => void;
  onClose: () => void;
}

export function DocumentDetailModal({
  document: doc,
  requirementLevel,
  matchedReason,
  isChecked,
  onToggleCheck,
  verificationResult,
  onOpenVerify,
  onClose,
}: DocumentDetailModalProps) {
  useEffect(() => {
    if (!doc) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [doc, onClose]);

  const [downloadingFormId, setDownloadingFormId] = useState<string | null>(
    null
  );

  if (!doc) return null;

  const stageMeta = STAGES.find((s) => s.id === doc.stage);
  const relatedForms = getFormsForDocument(doc.id);

  const handleDownloadRelatedForm = async (
    formId: string,
    fileUrl: string,
    downloadFileName: string
  ) => {
    if (downloadingFormId) return;
    setDownloadingFormId(formId);
    await downloadFileFromUrl(fileUrl, downloadFileName);
    setDownloadingFormId(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="doc-detail-title"
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-xl bg-white rounded-t-3xl md:rounded-2xl shadow-2xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile Bottom Sheet Drag Handle */}
        <div className="md:hidden pt-3 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-slate-300" aria-hidden="true" />
        </div>

        {/* Sheet Header */}
        <div className="px-5 pt-3 md:pt-5 pb-4 border-b border-slate-200 flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1.5">
              <span className="font-semibold text-[#1E3A8A]">
                {stageMeta?.label}
              </span>
              {requirementLevel && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      requirementLevel === 'mandatory'
                        ? 'font-semibold text-[#1E3A8A]'
                        : 'font-semibold text-amber-800'
                    }
                  >
                    {requirementLevel === 'mandatory' ? '필수 서류' : '조건부 필수'}
                  </span>
                </>
              )}
            </div>
            <h2
              id="doc-detail-title"
              className="text-lg md:text-xl font-bold text-slate-900 leading-snug"
            >
              {doc.title}
            </h2>
            {matchedReason && (
              <p className="text-xs text-slate-500 mt-1">{matchedReason}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="상세 가이드 닫기"
            className="min-w-[44px] min-h-[44px] -mr-2 -mt-1 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto px-5 py-5 space-y-5 flex-1">
          {/* Legal Basis */}
          <section className="rounded-xl bg-[#EFF6FF] border border-blue-200/80 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1E3A8A] mb-1.5">
              <Scale className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>관련 법적 근거</span>
            </div>
            <p className="text-sm font-bold text-slate-900">{doc.legalBasis}</p>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              {doc.legalSummary}
            </p>
          </section>

          {/* Owner & Deadline Grid */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 mb-1">
                <Building2 className="w-3.5 h-3.5 text-[#1E3A8A]" aria-hidden="true" />
                <span>작성 주체</span>
              </div>
              <p className="text-sm font-bold text-slate-900">{doc.owner}</p>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 mb-1">
                <CalendarClock className="w-3.5 h-3.5 text-[#1E3A8A]" aria-hidden="true" />
                <span>제출·확인 기한</span>
              </div>
              <p className="text-sm font-semibold text-slate-900 leading-snug">
                {doc.deadline}
              </p>
            </div>
          </section>

          {/* 3-line Review Points */}
          <section>
            <h3 className="text-sm font-bold text-slate-900 mb-2.5">
              담당자 핵심 검토 포인트 (3줄 요약)
            </h3>
            <ol className="space-y-2.5">
              {doc.reviewPoints.map((point, index) => (
                <li
                  key={index}
                  className="flex items-start gap-3 text-sm text-slate-700 leading-relaxed"
                >
                  <span className="w-6 h-6 rounded-md bg-[#1E3A8A] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                    {index + 1}
                  </span>
                  <span>{point}</span>
                </li>
              ))}
            </ol>
          </section>

          {/* Non-Compliance Risk */}
          <section className="rounded-xl bg-[#FFFBEB] border border-amber-300/90 p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-900 mb-1.5">
              <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0" aria-hidden="true" />
              <span>미비 시 리스크 및 주의사항</span>
            </div>
            <p className="text-sm text-amber-950 leading-relaxed">
              {doc.nonComplianceRisk}
            </p>
          </section>

          {/* Practical Field Tip */}
          <section className="rounded-xl bg-slate-50 border border-slate-200 p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700 mb-1">
              <Lightbulb className="w-4 h-4 text-[#D97706] shrink-0" aria-hidden="true" />
              <span>여수엑스포관리(주) 실무 팁</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {doc.fieldTip}
            </p>
          </section>

          {/* AI Document Verification & Handwriting OCR Launcher */}
          {onOpenVerify && (
            <section className="rounded-xl bg-[#EFF6FF] border border-blue-200 p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#1E3A8A]">
                    <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>첨부 서류 AI 적정성 검증 · 수기 자동 OCR</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    수급사 제출 또는 직접 작성한 수기·일반 PDF를 첨부하면 자동 OCR 변환 후 법정 필수 항목 적정성을 검증합니다.
                  </p>
                </div>
                {verificationResult && (
                  <span
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 tabular-nums ${
                      verificationResult.verdict === 'appropriate'
                        ? 'bg-emerald-100 text-emerald-800'
                        : verificationResult.verdict === 'needs_revision'
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {getVerdictLabel(verificationResult.verdict)}{' '}
                    {verificationResult.score}점
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={onOpenVerify}
                className="w-full min-h-[44px] px-4 rounded-xl bg-[#1E3A8A] hover:bg-[#1E40AF] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {verificationResult
                    ? 'AI 검증 결과 보기 / 다른 PDF 재검증'
                    : '수기·일반 PDF 첨부하여 AI 검증하기'}
                </span>
              </button>
            </section>
          )}

          {/* Linked Official Standard Form Downloads */}
          {relatedForms.length > 0 && (
            <section className="rounded-xl bg-white border border-blue-200 p-4 space-y-2.5">
              <p className="text-xs font-bold text-[#1E3A8A]">
                관련 표준 양식 바로 다운로드
              </p>
              <div className="space-y-2">
                {relatedForms.map((form) => (
                  <button
                    key={form.id}
                    type="button"
                    disabled={downloadingFormId === form.id}
                    onClick={() =>
                      void handleDownloadRelatedForm(
                        form.id,
                        form.fileUrl,
                        form.downloadFileName
                      )
                    }
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#EFF6FF] hover:bg-blue-100 disabled:opacity-70 border border-blue-200/80 text-xs sm:text-sm font-semibold text-[#1E3A8A] flex items-center justify-between gap-2 transition-colors text-left"
                  >
                    <span className="truncate">{form.title}</span>
                    <span className="inline-flex items-center gap-1 font-bold whitespace-nowrap shrink-0">
                      {downloadingFormId === form.id ? (
                        <>
                          <Loader2
                            className="w-4 h-4 shrink-0 animate-spin"
                            aria-hidden="true"
                          />
                          <span>저장 중...</span>
                        </>
                      ) : (
                        <>
                          <Download
                            className="w-4 h-4 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{form.fileType}</span>
                        </>
                      )}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Sticky Bottom Action Bar */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-white flex items-center gap-2.5 pb-safe shrink-0">
          {onToggleCheck ? (
            <>
              <button
                type="button"
                onClick={() => onToggleCheck(doc.id)}
                className={`flex-1 min-h-[48px] px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-[#1E3A8A] ${
                  isChecked
                    ? 'bg-emerald-50 text-emerald-900 border border-emerald-300 hover:bg-emerald-100'
                    : 'bg-[#1E3A8A] text-white hover:bg-[#1E40AF]'
                }`}
              >
                {isChecked ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                    <span>확인 완료됨 (해제하기)</span>
                  </>
                ) : (
                  <>
                    <Circle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>이 서류 수령·확인 완료</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[48px] px-4 rounded-xl text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
              >
                닫기
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[48px] px-4 rounded-xl text-sm font-bold text-white bg-[#1E3A8A] hover:bg-[#1E40AF] transition-colors"
            >
              가이드 닫기
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
