import {
  ArrowDown,
  BookmarkPlus,
  Check,
  ClipboardList,
  RotateCcw,
  X,
} from 'lucide-react';
import { CONTRACT_OPTIONS, HAZARD_OPTIONS } from '../data/documents';
import type {
  ChecklistProgress,
  ContractType,
  HazardType,
  MatchedDocument,
} from '../types/safety';
import type { DocumentVerificationResult } from '../types/verification';
import { getHazardLabel } from '../utils/safetyLogic';
import {
  ChecklistProgressCard,
  ChecklistStageGroup,
} from './ChecklistStageGroup';

const DEFAULT_WORK_TITLE_PLACEHOLDER =
  '예: 박람회장 승강기 유지보수 용역, 국제관 옥상 방수공사 등';

const WORK_TITLE_PLACEHOLDERS: Record<ContractType, string> = {
  service: '예: 박람회장 승강기 종합유지보수 용역, 환경관리 용역 등',
  maintenance: '예: 빅오(Big-O) 설비 정기점검 도급, 수변전실 유지보수 등',
  construction: '예: 국제관 옥상 방수공사, 외벽 보수공사 등',
};

interface DiagnosisViewProps {
  contractType: ContractType | null;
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
  verificationMap?: Record<string, DocumentVerificationResult>;
  onOpenVerify?: (item: MatchedDocument) => void;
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
  verificationMap,
  onOpenVerify,
}: DiagnosisViewProps) {
  const hasContractSelected = contractType !== null;
  const isDiagnosisEmpty =
    contractType === null &&
    hazards.length === 0 &&
    workTitle.trim() === '' &&
    checkedDocIds.length === 0;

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
          disabled={isDiagnosisEmpty}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-white disabled:hover:text-slate-600 transition-colors whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>진단 초기화</span>
        </button>
      </div>

      {/* Top Save Current Diagnosis Bar */}
      <div className="rounded-2xl bg-[#1E3A8A] text-white px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="min-w-0 space-y-1">
          {workTitle.trim() && (
            <p className="text-sm font-bold text-white truncate">
              {workTitle.trim()}
            </p>
          )}
          {hasContractSelected ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <p className="text-xs sm:text-[13px] font-medium text-blue-100 tabular-nums">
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
          ) : (
            <p className="text-xs sm:text-[13px] font-medium text-blue-100 leading-relaxed">
              아래 <strong className="text-white font-bold">01. 계약 유형</strong>을
              선택하면 필수 서류 진단 결과와 저장 기능이 활성화됩니다.
            </p>
          )}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
          {hasContractSelected ? (
            <>
              <button
                type="button"
                onClick={scrollToResults}
                className="lg:hidden min-h-[44px] px-4 rounded-xl bg-white/15 text-white border border-white/25 text-sm font-bold hover:bg-white/20 active:scale-[0.99] transition-all flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <span>단계별 서류 {matchedDocs.length}종 확인하기</span>
                <ArrowDown className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onOpenSaveModal}
                className="min-h-[44px] px-4 sm:px-5 rounded-xl bg-[#F59E0B] text-slate-950 text-sm font-bold hover:bg-amber-400 active:scale-[0.99] transition-all flex items-center justify-center gap-2 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <BookmarkPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>내 체크리스트에 발주 건으로 저장</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled
              className="min-h-[44px] px-4 sm:px-5 rounded-xl bg-white/15 text-blue-100/80 border border-white/15 text-sm font-semibold cursor-not-allowed flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <BookmarkPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>계약 유형 선택 후 발주 건으로 저장</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Responsive Grid: Left Sticky Wizard / Right Real-time Checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        {/* Left Column: Diagnosis Wizard */}
        <div className="lg:col-span-5 space-y-3.5 lg:sticky lg:top-28">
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
                  placeholder={
                    contractType
                      ? WORK_TITLE_PLACEHOLDERS[contractType]
                      : DEFAULT_WORK_TITLE_PLACEHOLDER
                  }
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
        </div>

        {/* Right Column: Empty Prompt or Real-time 3-Stage Checklist */}
        <div
          id="diagnosis-results"
          className="lg:col-span-7 space-y-5 scroll-mt-28"
        >
          {hasContractSelected ? (
            <>
              <ChecklistProgressCard
                progress={progress}
                title={
                  workTitle.trim()
                    ? `${workTitle.trim()} 준비 진행률`
                    : '진단 서류 준비 진행률'
                }
                subtitle="각 서류를 누르면 검토 가이드가 열리며, 우측 'AI 검증'으로 수기·일반 PDF를 자동 OCR 검증할 수 있습니다."
                onResetChecks={onResetChecks}
              />

              <ChecklistStageGroup
                matchedDocs={matchedDocs}
                checkedDocIds={checkedDocIds}
                onToggleCheck={onToggleCheck}
                onOpenDetail={onOpenDetail}
                verificationMap={verificationMap}
                onOpenVerify={onOpenVerify}
              />
            </>
          ) : (
            <section
              aria-label="진단 시작 안내"
              className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8"
            >
              <div className="flex flex-col items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-[#EFF6FF] border border-blue-100 text-[#1E3A8A] flex items-center justify-center shrink-0">
                  <ClipboardList className="w-6 h-6" aria-hidden="true" />
                </div>

                <div>
                  <h2 className="text-base sm:text-lg font-bold text-slate-900">
                    계약 유형을 선택해 서류 진단을 시작하세요
                  </h2>
                  <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                    좌측에서 발주 대상의 계약 유형과 현장 위험 작업을 선택하면{' '}
                    <strong className="font-semibold text-slate-800">
                      계약 전 · 착공 전 · 작업 중
                    </strong>{' '}
                    단계별 필수 안전보건 서류가 즉시 도출됩니다.
                  </p>
                </div>

                {hazards.length > 0 && (
                  <div className="w-full rounded-xl bg-[#FFFBEB] border border-amber-200 px-4 py-3 text-xs text-amber-950 leading-relaxed">
                    <span className="font-bold">선택된 위험 작업:</span>{' '}
                    {hazards.map(getHazardLabel).join(' · ')} — 좌측{' '}
                    <strong className="font-bold">01. 계약 유형</strong>을 선택하면
                    해당 위험 작업 서류가 함께 도출됩니다.
                  </div>
                )}

                <div className="w-full grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                  <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5">
                    <span className="block font-mono text-[11px] font-bold text-[#1E3A8A]">
                      STEP 01
                    </span>
                    <p className="text-xs sm:text-[13px] font-bold text-slate-900 mt-1">
                      계약 유형 선택
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                      단순 용역 · 일반 도급 · 건설공사 중 해당 항목 선택
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5">
                    <span className="block font-mono text-[11px] font-bold text-[#1E3A8A]">
                      STEP 02
                    </span>
                    <p className="text-xs sm:text-[13px] font-bold text-slate-900 mt-1">
                      위험 작업 체크
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                      화기·전기·밀폐·고소·잠수 작업 포함 시 복수 선택
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5">
                    <span className="block font-mono text-[11px] font-bold text-[#1E3A8A]">
                      STEP 03
                    </span>
                    <p className="text-xs sm:text-[13px] font-bold text-slate-900 mt-1">
                      서류 확인·저장
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                      단계별 필수 서류 점검 후 내 체크리스트에 보관
                    </p>
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
