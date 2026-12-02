import { ArrowDown, BookmarkPlus, Check, RotateCcw, X } from 'lucide-react';
import { CONTRACT_OPTIONS, HAZARD_OPTIONS } from '../data/documents';
import type {
  ChecklistProgress,
  ContractType,
  HazardType,
  MatchedDocument,
} from '../types/safety';
import {
  ChecklistProgressCard,
  ChecklistStageGroup,
} from './ChecklistStageGroup';

const WORK_TITLE_PLACEHOLDERS: Record<ContractType, string> = {
  service: '예: 박람회장 승강기 종합유지보수 용역, 환경관리 용역 등',
  maintenance: '예: 빅오(Big-O) 설비 정기점검 도급, 수변전실 유지보수 등',
  construction: '예: 국제관 옥상 방수공사, 외벽 보수공사 등',
};

interface DiagnosisViewProps {
  contractType: ContractType;
  workTitle: string;
  hazards: HazardType[];
  matchedDocs: MatchedDocument[];
  checkedDocIds: string[];
  progress: ChecklistProgress;
  onSelectContract: (type: ContractType) => void;
  onChangeWorkTitle: (value: string) => void;
  onToggleHazard: (hazard: HazardType) => void;
  onToggleCheck: (docId: string) => void;
  onResetChecks: () => void;
  onResetDiagnosis: () => void;
  onOpenDetail: (item: MatchedDocument) => void;
  onOpenSaveModal: () => void;
}

export function DiagnosisView({
  contractType,
  workTitle,
  hazards,
  matchedDocs,
  checkedDocIds,
  progress,
  onSelectContract,
  onChangeWorkTitle,
  onToggleHazard,
  onToggleCheck,
  onResetChecks,
  onResetDiagnosis,
  onOpenDetail,
  onOpenSaveModal,
}: DiagnosisViewProps) {
  const mandatoryCount = matchedDocs.filter(
    (m) => m.level === 'mandatory'
  ).length;
  const conditionalCount = matchedDocs.filter(
    (m) => m.level === 'conditional'
  ).length;

  const scrollToResults = () => {
    const el = document.getElementById('diagnosis-results');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="space-y-5">
      {/* Page Title & Action Intro */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#1E3A8A] mb-1">
            여수엑스포관리(주) 도급·용역·공사 발주 담당자용
          </p>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            맞춤형 안전보건 서류 진단
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            계약 유형과 현장 위험 작업을 선택하면 단계별 필수 서류가 즉시 도출됩니다.
          </p>
        </div>
        <button
          type="button"
          onClick={onResetDiagnosis}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>진단 초기화</span>
        </button>
      </div>

      {/* Main Responsive Grid: Left Sticky Wizard / Right Real-time Checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        {/* Left Column: Diagnosis Wizard */}
        <div className="lg:col-span-5 space-y-3.5 lg:sticky lg:top-20">
          {/* Step 1: Contract Type */}
          <section
            aria-labelledby="wizard-step-1"
            className="rounded-2xl bg-white border border-slate-200 p-4"
          >
            <div className="flex items-baseline justify-between gap-2 mb-2.5">
              <h2
                id="wizard-step-1"
                className="text-sm sm:text-[15px] font-bold text-slate-900"
              >
                01. 계약 유형 선택
              </h2>
              <span className="text-xs text-slate-500">단일 선택</span>
            </div>

            <div
              role="radiogroup"
              aria-labelledby="wizard-step-1"
              className="space-y-2"
            >
              {CONTRACT_OPTIONS.map((option) => {
                const isSelected = contractType === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => onSelectContract(option.id)}
                    className={`w-full min-h-[52px] px-3.5 py-2.5 rounded-xl border text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] ${
                      isSelected
                        ? 'bg-[#EFF6FF] border-[#1E3A8A] ring-1 ring-[#1E3A8A]'
                        : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-sm font-bold ${
                          isSelected ? 'text-[#1E3A8A]' : 'text-slate-900'
                        }`}
                      >
                        {option.label}
                      </span>
                      <span
                        aria-hidden="true"
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          isSelected
                            ? 'border-[#1E3A8A] bg-[#1E3A8A]'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {isSelected && (
                          <span className="w-2 h-2 rounded-full bg-white" />
                        )}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5 leading-snug">
                      {option.description}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Direct Work Title Input right after Contract Type */}
            <div className="mt-3.5 pt-3.5 border-t border-slate-100">
              <div className="flex items-baseline justify-between gap-2 mb-1.5">
                <label
                  htmlFor="diagnosis-work-title"
                  className="text-xs sm:text-[13px] font-bold text-slate-800"
                >
                  작업명 (발주 건명) 직접 입력
                </label>
                <span className="text-[11px] text-slate-500">저장 시 자동 반영</span>
              </div>
              <div className="relative">
                <input
                  id="diagnosis-work-title"
                  type="text"
                  value={workTitle}
                  onChange={(e) => onChangeWorkTitle(e.target.value)}
                  placeholder={WORK_TITLE_PLACEHOLDERS[contractType]}
                  className="w-full min-h-[44px] pl-3.5 pr-10 py-2 text-sm rounded-xl border border-slate-300 bg-[#F8FAFC] focus:bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A] focus:border-[#1E3A8A] transition-colors"
                />
                {workTitle && (
                  <button
                    type="button"
                    onClick={() => onChangeWorkTitle('')}
                    aria-label="작업명 지우기"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* Step 2: Hazard Works (Multi-select) */}
          <section
            aria-labelledby="wizard-step-2"
            className="rounded-2xl bg-white border border-slate-200 p-4"
          >
            <div className="flex items-baseline justify-between gap-2 mb-2.5">
              <h2
                id="wizard-step-2"
                className="text-sm sm:text-[15px] font-bold text-slate-900"
              >
                02. 위험 작업 포함 여부
              </h2>
              <span className="text-xs font-medium text-slate-500">
                복수 선택 ·{' '}
                <strong className="font-mono font-bold text-[#1E3A8A] tabular-nums">
                  {HAZARD_OPTIONS.length}종
                </strong>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-2">
              {HAZARD_OPTIONS.map((option) => {
                const isSelected = hazards.includes(option.id);
                const isSpecialHazard = option.id !== 'none';
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onToggleHazard(option.id)}
                    className={`min-h-[48px] px-3 py-2.5 rounded-xl border text-left transition-all flex items-start justify-between gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] ${
                      isSelected
                        ? isSpecialHazard
                          ? 'bg-[#FFFBEB] border-[#D97706] ring-1 ring-[#D97706]'
                          : 'bg-[#EFF6FF] border-[#1E3A8A] ring-1 ring-[#1E3A8A]'
                        : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/70'
                    }`}
                  >
                    <div className="min-w-0">
                      <span
                        className={`block text-xs sm:text-[13px] font-bold leading-snug ${
                          isSelected
                            ? isSpecialHazard
                              ? 'text-amber-950'
                              : 'text-[#1E3A8A]'
                            : 'text-slate-900'
                        }`}
                      >
                        {option.label}
                      </span>
                      <span className="block text-[11px] text-slate-500 mt-0.5 leading-snug">
                        {option.detail}
                      </span>
                    </div>
                    <span
                      aria-hidden="true"
                      className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                        isSelected
                          ? isSpecialHazard
                            ? 'bg-[#D97706] border-[#D97706] text-white'
                            : 'bg-[#1E3A8A] border-[#1E3A8A] text-white'
                          : 'border-slate-300 bg-white text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Save Current Diagnosis CTA + Mobile Jump Button */}
          <div className="rounded-2xl bg-[#1E3A8A] text-white p-4 space-y-2.5">
            {workTitle.trim() && (
              <div className="rounded-xl bg-white/10 border border-white/15 px-3 py-2">
                <p className="text-[11px] text-blue-200 font-medium">
                  작성된 작업명
                </p>
                <p className="text-sm font-bold text-white truncate mt-0.5">
                  {workTitle.trim()}
                </p>
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-blue-100 tabular-nums">
                진단 결과: 총{' '}
                <strong className="text-white font-bold">
                  {matchedDocs.length}종
                </strong>{' '}
                (필수 {mandatoryCount} · 조건부 {conditionalCount})
              </p>
              <span className="text-xs font-mono font-bold text-[#F59E0B] tabular-nums">
                {progress.percentage}% 완료
              </span>
            </div>
            <div className="flex flex-col sm:flex-row lg:flex-col gap-2">
              <button
                type="button"
                onClick={scrollToResults}
                className="lg:hidden w-full min-h-[46px] px-4 rounded-xl bg-white/15 text-white border border-white/25 text-sm font-bold hover:bg-white/20 active:scale-[0.99] transition-all flex items-center justify-center gap-1.5"
              >
                <span>단계별 서류 {matchedDocs.length}종 확인하기</span>
                <ArrowDown className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onOpenSaveModal}
                className="w-full min-h-[46px] px-4 rounded-xl bg-[#F59E0B] text-slate-950 text-sm font-bold hover:bg-amber-400 active:scale-[0.99] transition-all flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <BookmarkPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>내 체크리스트에 발주 건으로 저장</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Progress & 3-Stage Checklist */}
        <div
          id="diagnosis-results"
          className="lg:col-span-7 space-y-5 scroll-mt-16"
        >
          <ChecklistProgressCard
            progress={progress}
            title={
              workTitle.trim()
                ? `${workTitle.trim()} 준비 진행률`
                : '진단 서류 준비 진행률'
            }
            subtitle="각 서류를 누르면 법적 근거와 3줄 검토 포인트가 열립니다."
            onResetChecks={onResetChecks}
          />

          <ChecklistStageGroup
            matchedDocs={matchedDocs}
            checkedDocIds={checkedDocIds}
            onToggleCheck={onToggleCheck}
            onOpenDetail={onOpenDetail}
          />
        </div>
      </div>
    </div>
  );
}
