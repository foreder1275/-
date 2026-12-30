import { Check, ChevronRight, Sparkles } from 'lucide-react';
import { STAGES } from '../data/documents';
import type {
  ChecklistProgress,
  MatchedDocument,
  StageId,
} from '../types/safety';
import type {
  DocumentVerificationResult,
  VerificationVerdict,
} from '../types/verification';

interface ChecklistProgressCardProps {
  progress: ChecklistProgress;
  title?: string;
  subtitle?: string;
  onResetChecks?: () => void;
}

export function ChecklistProgressCard({
  progress,
  title = '서류 준비 진행률',
  subtitle,
  onResetChecks,
}: ChecklistProgressCardProps) {
  const isComplete =
    progress.totalCount > 0 && progress.checkedCount === progress.totalCount;

  return (
    <section
      aria-label="서류 준비 진행률"
      className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">{title}</h2>
          {subtitle && (
            <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
          )}
        </div>
        <div className="text-right shrink-0">
          <div className="flex items-baseline justify-end gap-1">
            <span
              data-testid="progress-percentage"
              className={`text-2xl font-bold font-mono tabular-nums leading-none ${
                isComplete ? 'text-emerald-700' : 'text-[#1E3A8A]'
              }`}
            >
              {progress.percentage}%
            </span>
          </div>
          <p
            data-testid="progress-count"
            className="text-xs text-slate-500 mt-1 tabular-nums"
          >
            {progress.checkedCount} / {progress.totalCount}건 완료
          </p>
        </div>
      </div>

      {/* Main Progress Bar */}
      <div
        role="progressbar"
        aria-valuenow={progress.percentage}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`전체 서류 준비율 ${progress.percentage}%`}
        className="mt-3.5 h-3 w-full rounded-full bg-slate-100 overflow-hidden"
      >
        <div
          className={`h-full rounded-full transition-all duration-200 ${
            isComplete
              ? 'bg-emerald-600'
              : progress.percentage > 0
                ? 'bg-[#1E3A8A]'
                : 'bg-slate-300'
          }`}
          style={{ width: `${progress.percentage}%` }}
        />
      </div>

      {/* Stage Breakdown */}
      <div className="mt-3.5 pt-3.5 border-t border-slate-100 grid grid-cols-3 gap-2">
        {STAGES.map((stage) => {
          const sp = progress.byStage[stage.id];
          const stageDone = sp.total > 0 && sp.checked === sp.total;
          return (
            <div key={stage.id} className="min-w-0">
              <p className="text-[11px] font-medium text-slate-500 truncate">
                {stage.shortLabel}
              </p>
              <p
                className={`text-xs sm:text-sm font-bold font-mono tabular-nums mt-0.5 ${
                  stageDone ? 'text-emerald-700' : 'text-slate-800'
                }`}
              >
                {sp.checked}/{sp.total}
              </p>
            </div>
          );
        })}
      </div>

      {onResetChecks && progress.checkedCount > 0 && (
        <div className="mt-3 pt-3 border-t border-slate-100 flex justify-end">
          <button
            type="button"
            onClick={onResetChecks}
            className="text-xs font-medium text-slate-500 hover:text-slate-900 underline underline-offset-4 py-1 px-1"
          >
            체크 초기화
          </button>
        </div>
      )}
    </section>
  );
}

function getCompactVerdictStyle(verdict: VerificationVerdict): {
  label: string;
  className: string;
} {
  switch (verdict) {
    case 'appropriate':
      return {
        label: '적정',
        className:
          'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100',
      };
    case 'needs_revision':
      return {
        label: '보완',
        className:
          'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100',
      };
    case 'inappropriate':
      return {
        label: '부적정',
        className: 'bg-red-50 text-red-800 border-red-300 hover:bg-red-100',
      };
  }
}

interface ChecklistStageGroupProps {
  matchedDocs: MatchedDocument[];
  checkedDocIds: string[];
  onToggleCheck: (docId: string) => void;
  onOpenDetail: (item: MatchedDocument) => void;
  verificationMap?: Record<string, DocumentVerificationResult>;
  onOpenVerify?: (item: MatchedDocument) => void;
}

export function ChecklistStageGroup({
  matchedDocs,
  checkedDocIds,
  onToggleCheck,
  onOpenDetail,
  verificationMap,
  onOpenVerify,
}: ChecklistStageGroupProps) {
  const checkedSet = new Set(checkedDocIds);

  const grouped: Record<StageId, MatchedDocument[]> = {
    pre_contract: [],
    pre_work: [],
    during_work: [],
  };

  for (const item of matchedDocs) {
    grouped[item.document.stage].push(item);
  }

  return (
    <div className="space-y-5">
      {STAGES.map((stage) => {
        const items = grouped[stage.id];
        if (items.length === 0) return null;
        const doneCount = items.filter((m) =>
          checkedSet.has(m.document.id)
        ).length;

        return (
          <section
            key={stage.id}
            aria-labelledby={`stage-heading-${stage.id}`}
            className="rounded-2xl bg-white border border-slate-200 overflow-hidden"
          >
            <div className="px-4 sm:px-5 py-3.5 bg-slate-50/90 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3
                  id={`stage-heading-${stage.id}`}
                  className="text-sm sm:text-[15px] font-bold text-slate-900"
                >
                  {stage.label}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                  {stage.description}
                </p>
              </div>
              <span className="text-xs font-bold font-mono tabular-nums text-[#1E3A8A] whitespace-nowrap shrink-0">
                {doneCount} / {items.length}
              </span>
            </div>

            <ul className="divide-y divide-slate-100">
              {items.map((item) => {
                const { document: doc, level, matchedReason } = item;
                const isChecked = checkedSet.has(doc.id);
                const verification = verificationMap?.[doc.id];
                const compactVerdict = verification
                  ? getCompactVerdictStyle(verification.verdict)
                  : null;

                return (
                  <li
                    key={doc.id}
                    className={`flex items-stretch transition-colors ${
                      isChecked ? 'bg-slate-50/70' : 'bg-white hover:bg-slate-50/40'
                    }`}
                  >
                    {/* Large Touch Checkbox Area (48px+) */}
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={isChecked}
                      aria-label={`${doc.title} 수령 확인`}
                      onClick={() => onToggleCheck(doc.id)}
                      className="min-w-[48px] sm:min-w-[52px] min-h-[56px] flex items-center justify-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1E3A8A]"
                    >
                      <span
                        className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-colors duration-100 ${
                          isChecked
                            ? 'bg-[#1E3A8A] border-[#1E3A8A] text-white'
                            : 'bg-white border-slate-300 text-transparent'
                        }`}
                      >
                        <Check className="w-4 h-4 stroke-[3]" aria-hidden="true" />
                      </span>
                    </button>

                    {/* Document Info & Detail Trigger */}
                    <button
                      type="button"
                      onClick={() => onOpenDetail(item)}
                      aria-label={`${doc.title} 상세 가이드 열기`}
                      className="flex-1 min-w-0 py-3.5 pr-2 pl-0.5 text-left flex items-center justify-between gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1E3A8A]"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                          <span
                            className={`text-sm sm:text-[15px] font-semibold leading-snug ${
                              isChecked
                                ? 'line-through text-slate-400'
                                : 'text-slate-900'
                            }`}
                          >
                            {doc.title}
                          </span>
                          <span
                            className={`inline-block px-1.5 py-0.5 rounded text-[11px] font-bold leading-none whitespace-nowrap shrink-0 ${
                              level === 'mandatory'
                                ? 'bg-[#1E3A8A]/10 text-[#1E3A8A]'
                                : 'bg-[#FEF3C7] text-[#92400E]'
                            }`}
                          >
                            {level === 'mandatory' ? '필수' : '조건부'}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                          <span className="font-medium text-slate-700">
                            {doc.owner}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate max-w-full">
                            {matchedReason}
                          </span>
                        </div>
                      </div>
                      {!onOpenVerify && (
                        <ChevronRight
                          className="w-4 h-4 text-slate-400 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </button>

                    {/* AI PDF Verification Trigger */}
                    {onOpenVerify && (
                      <div className="flex items-center gap-1 pr-3 sm:pr-4 shrink-0">
                        <button
                          type="button"
                          onClick={() => onOpenVerify(item)}
                          aria-label={
                            verification
                              ? `${doc.title} AI 검증 결과 보기 (${compactVerdict?.label} ${verification.score}점)`
                              : `${doc.title} PDF 첨부 AI 검증`
                          }
                          className={`min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-lg border text-[11px] sm:text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] ${
                            compactVerdict
                              ? compactVerdict.className
                              : 'bg-[#EFF6FF] text-[#1E3A8A] border-blue-200 hover:bg-blue-100'
                          }`}
                        >
                          <Sparkles
                            className="w-3.5 h-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          {verification && compactVerdict ? (
                            <span className="tabular-nums">
                              {compactVerdict.label} {verification.score}점
                            </span>
                          ) : (
                            <span>AI 검증</span>
                          )}
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

