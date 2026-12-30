import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  Camera,
  Check,
  ClipboardCheck,
  Eye,
  FileDown,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Loader2,
  Minus,
  PenSquare,
  Plus,
  Printer,
  RefreshCw,
  Save,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  ChecklistResultStatus,
  GeneratedDocType,
  GeneratedSafetyDocument,
  HazardPhotoAttachment,
  RiskAssessmentDoc,
  RiskAssessmentMode,
  RiskScoreValue,
  SafetyChecklistDoc,
  SafetyDocInput,
  SavedSafetyDocumentRecord,
  TbmLogDoc,
} from '../types/safetyDocGen';
import {
  loadPreferredApprovalLine,
  savePreferredApprovalLine,
  type ApprovalLineType,
} from '../utils/approvalLine';
import { attachmentsToPhotoPayloads } from '../utils/hazardPhotoUtils';
import { exportGeneratedSafetyDocToPdf } from '../utils/safetyDocExport';
import {
  AI_DRAFT_DISCLAIMER,
  calculateRiskLevel,
  DOC_TYPE_OPTIONS,
  getDocTypeLabel,
  getTodayDateString,
  INDUSTRY_PRESETS,
  QUICK_SAMPLE_PRESETS,
  validateSafetyDocInput,
} from '../utils/safetyDocGenHelpers';
import { ApprovalLineSelector } from './ApprovalLineSelector';
import { HazardPhotoUploader } from './HazardPhotoUploader';
import { SafetyDocPrintPreview } from './SafetyDocPrintPreview';
import { SavedSafetyDocsList } from './SavedSafetyDocsList';

interface SafetyDocGeneratorViewProps {
  savedDocs: SavedSafetyDocumentRecord[];
  onSaveDoc: (
    doc: GeneratedSafetyDocument,
    existingDocId: string | null
  ) => Promise<string | null>;
  onDeleteDoc: (docId: string) => void;
  pendingOpenDoc?: SavedSafetyDocumentRecord | null;
  onConsumePendingOpenDoc?: () => void;
  onNotify?: (message: string) => void;
}

type WizardStep = 1 | 2 | 3;
type ResultMode = 'edit' | 'preview';
type ViewSection = 'create' | 'saved';

function getGradeBadgeClass(grade: '상' | '중' | '하'): string {
  switch (grade) {
    case '상':
      return 'bg-red-100 text-red-800 border-red-200';
    case '중':
      return 'bg-amber-100 text-amber-900 border-amber-200';
    case '하':
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';
  }
}

export function SafetyDocGeneratorView({
  savedDocs,
  onSaveDoc,
  onDeleteDoc,
  pendingOpenDoc,
  onConsumePendingOpenDoc,
  onNotify,
}: SafetyDocGeneratorViewProps) {
  const [viewSection, setViewSection] = useState<ViewSection>('create');
  const [step, setStep] = useState<WizardStep>(1);
  const [resultMode, setResultMode] = useState<ResultMode>('edit');

  const [formInput, setFormInput] = useState<SafetyDocInput>({
    docType: 'risk_assessment',
    assessmentMode: 'manual',
    industry: '',
    taskName: '',
    location: '',
    equipmentAndMaterials: '',
    workerCount: 4,
    date: getTodayDateString(),
    photoNote: '',
  });
  const [hazardPhotos, setHazardPhotos] = useState<HazardPhotoAttachment[]>([]);
  const [approvalLine, setApprovalLine] = useState<ApprovalLineType>(() =>
    loadPreferredApprovalLine()
  );

  const [generatedDoc, setGeneratedDoc] =
    useState<GeneratedSafetyDocument | null>(null);
  const [activeSavedDocId, setActiveSavedDocId] = useState<string | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSavingDoc, setIsSavingDoc] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const openSavedRecordInEditor = (record: SavedSafetyDocumentRecord) => {
    setFormInput({
      docType: record.docType,
      assessmentMode: record.assessmentMode,
      industry: record.industry,
      taskName: record.taskName,
      location: record.location,
      equipmentAndMaterials: record.document.meta.equipmentAndMaterials,
      workerCount: record.workerCount,
      date: record.workDate,
      photoNote: '',
    });
    setHazardPhotos([]);
    setApprovalLine(record.approvalLine);
    setGeneratedDoc(record.document);
    setActiveSavedDocId(record.id);
    setHasUnsavedChanges(false);
    setErrorMessage(null);
    setResultMode('edit');
    setStep(3);
    setViewSection('create');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    if (!pendingOpenDoc) return;
    openSavedRecordInEditor(pendingOpenDoc);
    onConsumePendingOpenDoc?.();
  }, [pendingOpenDoc, onConsumePendingOpenDoc]);

  const handleChangeApprovalLine = (next: ApprovalLineType) => {
    setApprovalLine(next);
    savePreferredApprovalLine(next);
    setGeneratedDoc((prev) => (prev ? { ...prev, approvalLine: next } : prev));
    if (generatedDoc) setHasUnsavedChanges(true);
  };

  const isPhotoRiskMode =
    formInput.docType === 'risk_assessment' &&
    formInput.assessmentMode === 'photo';

  const handleSelectDocType = (docType: GeneratedDocType) => {
    setFormInput((prev) => ({
      ...prev,
      docType,
      assessmentMode:
        docType === 'risk_assessment' ? (prev.assessmentMode ?? 'manual') : 'manual',
    }));
    setErrorMessage(null);
  };

  const handleSelectAssessmentMode = (mode: RiskAssessmentMode) => {
    setFormInput((prev) => ({ ...prev, assessmentMode: mode }));
    setErrorMessage(null);
  };

  const handleApplyQuickPreset = (presetId: string) => {
    const preset = QUICK_SAMPLE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setFormInput((prev) => ({
      ...prev,
      industry: preset.industry,
      taskName: preset.taskName,
      location: preset.location,
      equipmentAndMaterials: preset.equipmentAndMaterials,
      workerCount: preset.workerCount,
    }));
    setErrorMessage(null);
  };

  const handleGenerate = async () => {
    if (isGenerating) return;

    const payloadInput: Partial<SafetyDocInput> = {
      ...formInput,
      assessmentMode: isPhotoRiskMode ? 'photo' : 'manual',
      hazardPhotos: isPhotoRiskMode
        ? attachmentsToPhotoPayloads(hazardPhotos)
        : undefined,
    };

    const validation = validateSafetyDocInput(payloadInput);
    if (!validation.ok) {
      setErrorMessage(validation.error);
      return;
    }

    setIsGenerating(true);
    setErrorMessage(null);

    try {
      const response = await fetch('/api/generate-safety-doc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validation.sanitized),
      });

      let data: { document?: GeneratedSafetyDocument; error?: string } = {};
      try {
        data = await response.json();
      } catch {
        // Non-JSON response
      }

      if (!response.ok || !data.document) {
        throw new Error(
          data.error ||
            '안전문서 초안 생성에 실패했습니다. 잠시 후 다시 시도해 주세요.'
        );
      }

      let finalDoc: GeneratedSafetyDocument = {
        ...data.document,
        approvalLine,
      };
      if (
        finalDoc.docType === 'risk_assessment' &&
        isPhotoRiskMode &&
        hazardPhotos.length > 0
      ) {
        const findings = finalDoc.photoFindings ?? [];
        finalDoc = {
          ...finalDoc,
          attachedPhotos: hazardPhotos.map((photo, idx) => ({
            ...photo,
            finding: findings[idx] || photo.caption || '',
          })),
        };
      }

      setGeneratedDoc(finalDoc);
      setActiveSavedDocId(null);
      setHasUnsavedChanges(true);
      setResultMode('edit');
      setStep(3);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      onNotify?.(
        isPhotoRiskMode
          ? `현장 사진 ${hazardPhotos.length}장을 분석해 위험성평가표 초안을 생성했습니다.`
          : `${getDocTypeLabel(finalDoc.docType)} 초안이 생성되었습니다. 현장 확인 후 수정·저장하세요.`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'AI 안전문서 생성 중 오류가 발생했습니다.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveToCloud = async () => {
    if (!generatedDoc || isSavingDoc) return;
    setIsSavingDoc(true);
    setErrorMessage(null);
    try {
      const savedId = await onSaveDoc(generatedDoc, activeSavedDocId);
      if (savedId) {
        setActiveSavedDocId(savedId);
        setHasUnsavedChanges(false);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : '안전문서 저장 중 오류가 발생했습니다. 다시 시도해 주세요.'
      );
    } finally {
      setIsSavingDoc(false);
    }
  };

  const handleStartNewDoc = () => {
    setViewSection('create');
    setStep(1);
    setActiveSavedDocId(null);
    setHasUnsavedChanges(false);
    setErrorMessage(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleExportPdf = async () => {
    if (!generatedDoc || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      const fileName = await exportGeneratedSafetyDocToPdf(generatedDoc);
      onNotify?.(`PDF가 저장되었습니다: ${fileName}`);
    } catch {
      onNotify?.('PDF 생성 중 오류가 발생했습니다. 다시 시도해 주세요.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  // Updaters for Risk Assessment
  const updateRiskDoc = (
    updater: (doc: RiskAssessmentDoc) => RiskAssessmentDoc
  ) => {
    setGeneratedDoc((prev) =>
      prev && prev.docType === 'risk_assessment' ? updater(prev) : prev
    );
    setHasUnsavedChanges(true);
  };

  // Updaters for TBM Log
  const updateTbmDoc = (updater: (doc: TbmLogDoc) => TbmLogDoc) => {
    setGeneratedDoc((prev) =>
      prev && prev.docType === 'tbm_log' ? updater(prev) : prev
    );
    setHasUnsavedChanges(true);
  };

  // Updaters for Safety Checklist
  const updateChecklistDoc = (
    updater: (doc: SafetyChecklistDoc) => SafetyChecklistDoc
  ) => {
    setGeneratedDoc((prev) =>
      prev && prev.docType === 'safety_checklist' ? updater(prev) : prev
    );
    setHasUnsavedChanges(true);
  };

  const selectedTypeMeta = DOC_TYPE_OPTIONS.find(
    (opt) => opt.id === formInput.docType
  );

  return (
    <div className="space-y-5">
      {/* Interactive Screen UI (hidden when browser prints) */}
      <div className="space-y-5 print:hidden">
        {/* Page Heading + View Switcher (Create vs Saved Docs) */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3.5">
          <div>
            <p className="text-xs font-semibold text-[#1E3A8A] mb-1">
              현장 안전서류 AI 자동 작성 · 개인 보관함
            </p>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              안전문서 생성
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              위험성평가표(3×3)·TBM 일지·안전점검표 초안을 작성해 내 계정에 저장하고
              언제든 다시 열어 수정·PDF 저장할 수 있습니다.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="안전문서 작성 및 보관함 전환"
            className="grid grid-cols-2 sm:inline-flex gap-1 p-1 rounded-xl bg-white border border-slate-200 shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewSection === 'create'}
              onClick={() => setViewSection('create')}
              className={`min-h-[42px] px-3.5 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                viewSection === 'create'
                  ? 'bg-[#1E3A8A] text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <FilePlus2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>새 문서 작성</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewSection === 'saved'}
              onClick={() => setViewSection('saved')}
              className={`min-h-[42px] px-3.5 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                viewSection === 'saved'
                  ? 'bg-[#1E3A8A] text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <FolderOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>내 저장 안전문서</span>
              <span
                className={`font-mono text-[11px] px-1.5 py-0.5 rounded tabular-nums ${
                  viewSection === 'saved'
                    ? 'bg-white/20 text-white'
                    : 'bg-[#EFF6FF] text-[#1E3A8A]'
                }`}
              >
                {savedDocs.length}
              </span>
            </button>
          </div>
        </div>

        {/* ===================== SAVED SAFETY DOCUMENTS LIST ===================== */}
        {viewSection === 'saved' && (
          <SavedSafetyDocsList
            docs={savedDocs}
            onOpenDoc={openSavedRecordInEditor}
            onDeleteDoc={(docId) => {
              if (activeSavedDocId === docId) {
                setActiveSavedDocId(null);
              }
              onDeleteDoc(docId);
            }}
            onCreateNew={handleStartNewDoc}
            onNotify={onNotify}
          />
        )}

        {/* Mobile-First 3-Step Indicator */}
        {viewSection === 'create' && (
          <nav
            aria-label="안전문서 생성 단계"
            className="rounded-2xl bg-white border border-slate-200 p-2 grid grid-cols-3 gap-1.5"
          >
            {(
              [
                { id: 1, num: '01', label: '문서 선택' },
                { id: 2, num: '02', label: '작업 입력' },
                { id: 3, num: '03', label: '편집·저장' },
              ] as const
            ).map((item) => {
              const isCurrent = step === item.id;
              const isDone =
                item.id < step || (item.id === 3 && generatedDoc !== null);
              const canClick =
                item.id === 1 ||
                item.id === 2 ||
                (item.id === 3 && generatedDoc !== null);
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={!canClick}
                  onClick={() => canClick && setStep(item.id)}
                  className={`min-h-[46px] px-2.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                    isCurrent
                      ? 'bg-[#1E3A8A] text-white'
                      : isDone
                        ? 'bg-[#EFF6FF] text-[#1E3A8A] hover:bg-blue-100'
                        : 'bg-slate-50 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <span className="font-mono text-[11px] tabular-nums opacity-90">
                    {item.num}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        )}

        {/* ===================== STEP 1: DOCUMENT TYPE ===================== */}
        {viewSection === 'create' && step === 1 && (
          <section className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {DOC_TYPE_OPTIONS.map((option) => {
                const isSelected = formInput.docType === option.id;
                const Icon =
                  option.id === 'risk_assessment'
                    ? ShieldAlert
                    : option.id === 'tbm_log'
                      ? ClipboardCheck
                      : FileSpreadsheet;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectDocType(option.id)}
                    className={`rounded-2xl border p-5 text-left transition-all flex flex-col justify-between gap-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] ${
                      isSelected
                        ? 'bg-[#EFF6FF] border-[#1E3A8A] ring-2 ring-[#1E3A8A]'
                        : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/60'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div
                          className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                            isSelected
                              ? 'bg-[#1E3A8A] text-white'
                              : 'bg-slate-100 text-[#1E3A8A]'
                          }`}
                        >
                          <Icon className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <span
                          aria-hidden="true"
                          className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            isSelected
                              ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white'
                              : 'border-slate-300 bg-white text-transparent'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </span>
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-[#1E3A8A]">
                          {option.badge}
                        </p>
                        <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                          {option.label}
                        </h2>
                        <p className="text-xs sm:text-[13px] text-slate-600 mt-1.5 leading-relaxed">
                          {option.description}
                        </p>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-200/80 text-[11px] text-slate-500 leading-relaxed">
                      <strong className="font-semibold text-slate-700">
                        구성 항목:
                      </strong>{' '}
                      {option.structureHint}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
              {formInput.docType === 'risk_assessment' && (
                <button
                  type="button"
                  onClick={() => {
                    handleSelectAssessmentMode('photo');
                    setStep(2);
                  }}
                  className="min-h-[52px] px-6 rounded-xl bg-[#EFF6FF] hover:bg-blue-100 border-2 border-[#1E3A8A]/25 text-[#1E3A8A] text-sm sm:text-base font-bold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <Camera className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span>현장 위험 사진 찍고 바로 평가</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (formInput.docType === 'risk_assessment') {
                    handleSelectAssessmentMode('manual');
                  }
                  setStep(2);
                }}
                className="min-h-[52px] px-7 rounded-xl bg-[#1E3A8A] hover:bg-[#1E40AF] active:scale-[0.99] text-white text-sm sm:text-base font-bold inline-flex items-center justify-center gap-2 transition-all"
              >
                <span>
                  {selectedTypeMeta?.label} 선택 · 작업 정보 입력하기
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </section>
        )}

        {/* ===================== STEP 2: FIELD WORK INPUTS ===================== */}
        {viewSection === 'create' && step === 2 && (
          <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-6 space-y-5">
            {/* Risk Assessment Mode Switcher (Text Input vs Site Hazard Photo Capture) */}
            {formInput.docType === 'risk_assessment' && (
              <div className="space-y-2 pb-4 border-b border-slate-100">
                <p className="text-xs font-bold text-slate-500">
                  위험성평가 실시 방식 선택
                </p>
                <div
                  role="tablist"
                  aria-label="위험성평가 방식 선택"
                  className="grid grid-cols-2 gap-2"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={!isPhotoRiskMode}
                    onClick={() => handleSelectAssessmentMode('manual')}
                    className={`min-h-[52px] px-3.5 py-2.5 rounded-xl border-2 text-left transition-all flex items-center gap-2.5 ${
                      !isPhotoRiskMode
                        ? 'bg-[#EFF6FF] border-[#1E3A8A] text-[#1E3A8A]'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <PenSquare
                      className="w-5 h-5 shrink-0"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold leading-tight">
                        작업 정보 입력
                      </p>
                      <p className="text-[11px] opacity-80 mt-0.5 truncate">
                        업종·작업명·장비 입력
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={isPhotoRiskMode}
                    onClick={() => handleSelectAssessmentMode('photo')}
                    className={`min-h-[52px] px-3.5 py-2.5 rounded-xl border-2 text-left transition-all flex items-center gap-2.5 ${
                      isPhotoRiskMode
                        ? 'bg-[#EFF6FF] border-[#1E3A8A] text-[#1E3A8A]'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Camera className="w-5 h-5 shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold leading-tight">
                        위험 사진 촬영·첨부
                      </p>
                      <p className="text-[11px] opacity-80 mt-0.5 truncate">
                        사진 속 위험요인 AI 판독
                      </p>
                    </div>
                  </button>
                </div>
              </div>
            )}

            {/* Photo Upload Block (when Risk Assessment Photo Mode is active) */}
            {isPhotoRiskMode && (
              <div className="space-y-4 pb-4 border-b border-slate-200">
                <HazardPhotoUploader
                  photos={hazardPhotos}
                  onChange={(next) => {
                    setHazardPhotos(next);
                    setErrorMessage(null);
                  }}
                  disabled={isGenerating}
                />

                <div className="space-y-1.5">
                  <label
                    htmlFor="sdg-photo-note"
                    className="block text-xs sm:text-sm font-bold text-slate-800"
                  >
                    현장 상황 추가 메모{' '}
                    <span className="font-normal text-slate-500">(선택)</span>
                  </label>
                  <textarea
                    id="sdg-photo-note"
                    rows={2}
                    value={formInput.photoNote ?? ''}
                    onChange={(e) =>
                      setFormInput((prev) => ({
                        ...prev,
                        photoNote: e.target.value,
                      }))
                    }
                    placeholder="사진만으로는 파악하기 어려운 작업 조건이 있다면 적어 주세요. (예: 우천 직후 미끄러움, 높이 12m 외벽 보수 예정)"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-[#F8FAFC] focus:bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                  />
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3.5 border-b border-slate-100">
              <div>
                <p className="text-xs font-semibold text-[#1E3A8A]">
                  {isPhotoRiskMode
                    ? '추가 작업 정보 (선택 입력)'
                    : `선택 문서: ${selectedTypeMeta?.label}`}
                </p>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 mt-0.5">
                  {isPhotoRiskMode
                    ? '비워두어도 사진에서 AI가 자동 판별합니다'
                    : '현장 작업 정보를 입력하세요'}
                </h2>
              </div>

              {/* Quick Sample Presets */}
              {!isPhotoRiskMode && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-slate-500 mr-0.5">
                    예시 채우기:
                  </span>
                  {QUICK_SAMPLE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleApplyQuickPreset(preset.id)}
                      className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-[#EFF6FF] hover:text-[#1E3A8A] text-xs font-semibold text-slate-700 transition-colors whitespace-nowrap"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 1. Industry */}
            <div className="space-y-2">
              <label
                htmlFor="sdg-industry"
                className="block text-sm font-bold text-slate-900"
              >
                1. 업종{' '}
                {isPhotoRiskMode ? (
                  <span className="font-normal text-xs text-slate-500">
                    (선택)
                  </span>
                ) : (
                  <span className="text-red-600">*</span>
                )}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {INDUSTRY_PRESETS.map((ind) => {
                  const active = formInput.industry === ind;
                  return (
                    <button
                      key={ind}
                      type="button"
                      onClick={() =>
                        setFormInput((prev) => ({ ...prev, industry: ind }))
                      }
                      className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-[#1E3A8A]/50 hover:bg-[#EFF6FF]'
                      }`}
                    >
                      {ind}
                    </button>
                  );
                })}
              </div>
              <input
                id="sdg-industry"
                type="text"
                value={formInput.industry}
                onChange={(e) =>
                  setFormInput((prev) => ({ ...prev, industry: e.target.value }))
                }
                placeholder={
                  isPhotoRiskMode
                    ? '미입력 시 사진에서 자동 판별 (예: 건설·방수공사, 전기설비)'
                    : '업종을 선택하거나 직접 입력 (예: 시설유지보수, 건설 방수공사, 전기설비)'
                }
                className="w-full min-h-[48px] px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-[#F8FAFC] focus:bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A] focus:border-[#1E3A8A]"
              />
            </div>

            {/* 2. Task Name & 3. Location */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="sdg-task-name"
                  className="block text-sm font-bold text-slate-900"
                >
                  2. 작업명{' '}
                  {isPhotoRiskMode ? (
                    <span className="font-normal text-xs text-slate-500">
                      (선택)
                    </span>
                  ) : (
                    <span className="text-red-600">*</span>
                  )}
                </label>
                <input
                  id="sdg-task-name"
                  type="text"
                  value={formInput.taskName}
                  onChange={(e) =>
                    setFormInput((prev) => ({
                      ...prev,
                      taskName: e.target.value,
                    }))
                  }
                  placeholder={
                    isPhotoRiskMode
                      ? '미입력 시 사진에서 자동 판별'
                      : '예: 국제관 옥상 우레탄 방수 도장작업'
                  }
                  className="w-full min-h-[48px] px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-[#F8FAFC] focus:bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A] focus:border-[#1E3A8A]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="sdg-location"
                  className="block text-sm font-bold text-slate-900"
                >
                  3. 작업 장소{' '}
                  {isPhotoRiskMode ? (
                    <span className="font-normal text-xs text-slate-500">
                      (선택)
                    </span>
                  ) : (
                    <span className="text-red-600">*</span>
                  )}
                </label>
                <input
                  id="sdg-location"
                  type="text"
                  value={formInput.location}
                  onChange={(e) =>
                    setFormInput((prev) => ({
                      ...prev,
                      location: e.target.value,
                    }))
                  }
                  placeholder={
                    isPhotoRiskMode
                      ? '예: 국제관 A동 옥상, 지하 1층 전기실 (선택)'
                      : '예: 박람회장 국제관 A동 옥상, 지하 1층 전기실'
                  }
                  className="w-full min-h-[48px] px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-[#F8FAFC] focus:bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A] focus:border-[#1E3A8A]"
                />
              </div>
            </div>

            {/* 4. Equipment & Materials */}
            <div className="space-y-1.5">
              <label
                htmlFor="sdg-equipment"
                className="block text-sm font-bold text-slate-900"
              >
                4. 사용 장비·물질
              </label>
              <textarea
                id="sdg-equipment"
                rows={3}
                value={formInput.equipmentAndMaterials}
                onChange={(e) =>
                  setFormInput((prev) => ({
                    ...prev,
                    equipmentAndMaterials: e.target.value,
                  }))
                }
                placeholder="구체적인 장비·공구·화학물질을 적을수록 현장 맞춤형 위험요인이 정밀하게 도출됩니다. (예: 고소작업대, 아크용접기, 우레탄 방수재·신나, 복합가스측정기)"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-[#F8FAFC] focus:bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A] focus:border-[#1E3A8A]"
              />
            </div>

            {/* 5. Worker Count & 6. Date */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="sdg-workers"
                  className="block text-sm font-bold text-slate-900"
                >
                  5. 작업 인원 (명)
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="작업 인원 1명 감소"
                    onClick={() =>
                      setFormInput((prev) => ({
                        ...prev,
                        workerCount: Math.max(1, prev.workerCount - 1),
                      }))
                    }
                    className="min-w-[48px] min-h-[48px] rounded-xl border border-slate-300 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    id="sdg-workers"
                    type="number"
                    min={1}
                    max={50}
                    value={formInput.workerCount}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setFormInput((prev) => ({
                        ...prev,
                        workerCount: Number.isFinite(val)
                          ? Math.max(1, Math.min(50, Math.round(val)))
                          : 1,
                      }));
                    }}
                    className="flex-1 min-h-[48px] px-3 text-center font-mono font-bold tabular-nums text-base rounded-xl border border-slate-300 bg-[#F8FAFC] focus:bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                  />
                  <button
                    type="button"
                    aria-label="작업 인원 1명 증가"
                    onClick={() =>
                      setFormInput((prev) => ({
                        ...prev,
                        workerCount: Math.min(50, prev.workerCount + 1),
                      }))
                    }
                    className="min-w-[48px] min-h-[48px] rounded-xl border border-slate-300 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="sdg-date"
                  className="block text-sm font-bold text-slate-900"
                >
                  6. 작성일
                </label>
                <input
                  id="sdg-date"
                  type="date"
                  value={formInput.date}
                  onChange={(e) =>
                    setFormInput((prev) => ({ ...prev, date: e.target.value }))
                  }
                  className="w-full min-h-[48px] px-3.5 py-2.5 font-mono tabular-nums text-sm rounded-xl border border-slate-300 bg-[#F8FAFC] focus:bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                />
              </div>
            </div>

            {/* 7. Department Approval Line Selection */}
            <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div>
                <p className="text-sm font-bold text-slate-900">
                  7. 부서 결재라인 선택
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  인쇄 미리보기와 PDF 우측 상단 결재란 구성을 부서 특성에 맞게 선택하세요.
                </p>
              </div>
              <ApprovalLineSelector
                value={approvalLine}
                onChange={handleChangeApprovalLine}
                label="결재란"
              />
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-red-800"
              >
                <AlertCircle
                  className="w-4 h-4 text-red-600 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{errorMessage}</span>
              </div>
            )}

            {isGenerating && (
              <div
                role="status"
                aria-live="polite"
                className="rounded-xl bg-slate-900 text-white px-4 py-3.5 flex items-center gap-3"
              >
                <Loader2
                  className="w-5 h-5 text-[#F59E0B] animate-spin shrink-0"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold">
                    {isPhotoRiskMode
                      ? `Gemini가 현장 위험 사진 ${hazardPhotos.length}장을 판독하여 위험성평가표를 작성 중입니다...`
                      : `Gemini가 현장 맞춤형 ${selectedTypeMeta?.label} 초안을 작성 중입니다...`}
                  </p>
                  <p className="text-[11px] text-slate-300 mt-0.5">
                    {isPhotoRiskMode
                      ? '사진 속 유해·위험요인을 식별하고 3×3 위험성 추정과 감소대책을 산출하고 있습니다.'
                      : '입력하신 작업과 장비·물질을 반영해 구체적 위험요인 5~8개를 도출하고 있습니다.'}
                  </p>
                </div>
              </div>
            )}

            {/* Step 2 Bottom Actions */}
            <div className="pt-2 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
              <button
                type="button"
                disabled={isGenerating}
                onClick={() => setStep(1)}
                className="min-h-[50px] px-5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>이전: 문서 종류</span>
              </button>

              <button
                type="button"
                disabled={isGenerating}
                onClick={() => void handleGenerate()}
                className="min-h-[52px] px-7 rounded-xl bg-[#1E3A8A] hover:bg-[#1E40AF] active:scale-[0.99] text-white text-sm sm:text-base font-bold disabled:opacity-60 inline-flex items-center justify-center gap-2 transition-all"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <span>
                      {isPhotoRiskMode ? '사진 분석·생성 중...' : '초안 생성 중...'}
                    </span>
                  </>
                ) : isPhotoRiskMode ? (
                  <>
                    <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>사진 분석하여 위험성평가표 생성</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>AI로 {selectedTypeMeta?.label} 초안 생성</span>
                  </>
                )}
              </button>
            </div>
          </section>
        )}

        {/* ===================== STEP 3: EDITABLE TABLE & PRINT PREVIEW ===================== */}
        {viewSection === 'create' && step === 3 && generatedDoc && (
          <div className="space-y-4">
            {/* Action Toolbar */}
            <div className="rounded-2xl bg-white border border-slate-200 p-3.5 sm:p-4 space-y-3">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                {/* Mode Toggle */}
                <div
                  role="tablist"
                  aria-label="문서 편집 및 인쇄 미리보기 전환"
                  className="grid grid-cols-2 sm:inline-flex gap-1 p-1 rounded-xl bg-slate-100"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={resultMode === 'edit'}
                    onClick={() => setResultMode('edit')}
                    className={`min-h-[42px] px-4 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                      resultMode === 'edit'
                        ? 'bg-white text-[#1E3A8A] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <PenSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>표 수정 모드</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={resultMode === 'preview'}
                    onClick={() => setResultMode('preview')}
                    className={`min-h-[42px] px-4 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                      resultMode === 'preview'
                        ? 'bg-white text-[#1E3A8A] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>인쇄용 미리보기</span>
                  </button>
                </div>

                {/* Primary Save, Export & Regenerate Actions */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="min-h-[44px] px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                    <span>입력 수정</span>
                  </button>
                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={() => void handleGenerate()}
                    className="min-h-[44px] px-3.5 rounded-xl bg-[#EFF6FF] hover:bg-blue-100 border border-blue-200 text-[#1E3A8A] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
                  >
                    {isGenerating ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>다시 생성</span>
                  </button>
                  <button
                    type="button"
                    disabled={isSavingDoc || (activeSavedDocId !== null && !hasUnsavedChanges)}
                    onClick={() => void handleSaveToCloud()}
                    className={`min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                      activeSavedDocId !== null && !hasUnsavedChanges
                        ? 'bg-emerald-50 border border-emerald-200 text-emerald-800 cursor-default'
                        : 'bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-60'
                    }`}
                  >
                    {isSavingDoc ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                        <span>저장 중...</span>
                      </>
                    ) : activeSavedDocId !== null && !hasUnsavedChanges ? (
                      <>
                        <BookmarkCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>내 문서함에 저장됨</span>
                      </>
                    ) : activeSavedDocId !== null ? (
                      <>
                        <Save className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>변경사항 저장</span>
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>내 문서함에 저장</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handlePrint}
                    className="min-h-[44px] px-3.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>인쇄</span>
                  </button>
                  <button
                    type="button"
                    disabled={isExportingPdf}
                    onClick={() => void handleExportPdf()}
                    className="flex-1 sm:flex-initial min-h-[44px] px-5 rounded-xl bg-[#1E3A8A] hover:bg-[#1E40AF] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60 whitespace-nowrap"
                  >
                    {isExportingPdf ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                        <span>PDF 생성 중...</span>
                      </>
                    ) : (
                      <>
                        <FileDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>PDF 저장</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Approval Line Live Switcher Bar + Saved Status */}
              <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <ApprovalLineSelector
                  value={generatedDoc.approvalLine ?? approvalLine}
                  onChange={handleChangeApprovalLine}
                  compact
                  label="결재라인"
                />
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                  {generatedDoc.docType === 'risk_assessment' &&
                    (generatedDoc.attachedPhotos?.length ?? 0) > 0 && (
                      <span className="text-[#1E3A8A] font-medium">
                        현장 사진은 PDF·인쇄에 포함되며, 평가표·판독 내용은 내 계정에 안전하게 저장됩니다.
                      </span>
                    )}
                  {activeSavedDocId && (
                    <button
                      type="button"
                      onClick={() => setViewSection('saved')}
                      className="text-xs font-bold text-[#1E3A8A] hover:underline whitespace-nowrap"
                    >
                      저장 목록 보기 ({savedDocs.length})
                    </button>
                  )}
                </div>
              </div>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs sm:text-sm text-red-800"
              >
                {errorMessage}
              </div>
            )}

            {/* PREVIEW MODE */}
            {resultMode === 'preview' && (
              <SafetyDocPrintPreview doc={generatedDoc} />
            )}

            {/* EDIT MODE */}
            {resultMode === 'edit' && (
              <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-6 space-y-5">
                {/* Editable Document Title & Meta Summary */}
                <div className="space-y-3 pb-4 border-b border-slate-200">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
                    <span className="font-bold text-[#1E3A8A]">
                      {getDocTypeLabel(generatedDoc.docType)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{generatedDoc.meta.industry}</span>
                    <span aria-hidden="true">·</span>
                    <span>{generatedDoc.meta.location}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {generatedDoc.meta.workerCount}명 / {generatedDoc.meta.date}
                    </span>
                  </div>
                  <input
                    type="text"
                    aria-label="문서 제목 수정"
                    value={generatedDoc.title}
                    onChange={(e) => {
                      const title = e.target.value;
                      setGeneratedDoc((prev) =>
                        prev ? { ...prev, title } : prev
                      );
                    }}
                    className="w-full text-lg sm:text-xl font-bold text-slate-900 bg-[#F8FAFC] focus:bg-white border border-slate-200 focus:border-[#1E3A8A] rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                  />
                </div>

                {/* === RISK ASSESSMENT EDITABLE TABLE === */}
                {generatedDoc.docType === 'risk_assessment' && (
                  <div className="space-y-4">
                    {/* Attached Site Hazard Photos (Editable Captions & Findings) */}
                    {generatedDoc.attachedPhotos &&
                      generatedDoc.attachedPhotos.length > 0 && (
                        <div className="rounded-xl border border-blue-200 bg-[#EFF6FF]/60 p-3.5 sm:p-4 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs sm:text-sm font-bold text-[#1E3A8A] inline-flex items-center gap-1.5">
                              <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <span>
                                현장 위험요인 사진 대지 (
                                {generatedDoc.attachedPhotos.length}장)
                              </span>
                            </p>
                            <span className="text-[11px] text-slate-600">
                              인쇄 미리보기 및 PDF에 함께 포함됩니다
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            {generatedDoc.attachedPhotos.map((photo, idx) => (
                              <div
                                key={photo.id}
                                className="rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col"
                              >
                                <div className="relative aspect-[16/10] bg-slate-100">
                                  <img
                                    src={photo.dataUrl}
                                    alt={`현장 위험요인 사진 ${idx + 1}`}
                                    className="w-full h-full object-cover"
                                  />
                                  <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded bg-[#1E3A8A]/90 text-white text-[11px] font-bold">
                                    사진 {idx + 1}
                                  </span>
                                  <button
                                    type="button"
                                    aria-label={`결과에서 사진 ${idx + 1} 제거`}
                                    onClick={() =>
                                      updateRiskDoc((d) => ({
                                        ...d,
                                        attachedPhotos: (
                                          d.attachedPhotos ?? []
                                        ).filter((p) => p.id !== photo.id),
                                      }))
                                    }
                                    className="absolute top-1.5 right-1.5 w-7 h-7 rounded-md bg-slate-900/75 hover:bg-red-600 text-white flex items-center justify-center"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                                <div className="p-2">
                                  <textarea
                                    rows={2}
                                    value={photo.finding ?? photo.caption}
                                    onChange={(e) =>
                                      updateRiskDoc((d) => ({
                                        ...d,
                                        attachedPhotos: (
                                          d.attachedPhotos ?? []
                                        ).map((p) =>
                                          p.id === photo.id
                                            ? { ...p, finding: e.target.value }
                                            : p
                                        ),
                                      }))
                                    }
                                    aria-label={`사진 ${idx + 1} 위험 관찰 소견`}
                                    placeholder="사진에서 확인된 위험요인 소견"
                                    className="w-full p-1.5 text-xs rounded-lg border border-slate-200 focus:border-[#1E3A8A] focus:outline-none leading-snug"
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-700">
                        평가 개요 ({generatedDoc.guidelineReference})
                      </label>
                      <textarea
                        rows={2}
                        value={generatedDoc.overview}
                        onChange={(e) =>
                          updateRiskDoc((d) => ({
                            ...d,
                            overview: e.target.value,
                          }))
                        }
                        className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs sm:text-sm font-bold text-slate-900">
                        유해·위험요인 평가표 ({generatedDoc.rows.length}건)
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          updateRiskDoc((d) => ({
                            ...d,
                            rows: [
                              ...d.rows,
                              {
                                id: `ra-${Date.now()}`,
                                hazardFactor: '',
                                currentMeasure: '',
                                frequency: 2,
                                severity: 2,
                                reductionMeasure: '',
                                afterFrequency: 1,
                                afterSeverity: 2,
                              },
                            ],
                          }))
                        }
                        className="min-h-[38px] px-3 rounded-lg bg-[#EFF6FF] hover:bg-blue-100 border border-blue-200 text-xs font-bold text-[#1E3A8A] inline-flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>행 추가</span>
                      </button>
                    </div>

                    {/* Desktop Spreadsheet-Style Table */}
                    <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-xl">
                      <table className="w-full border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#1E3A8A] text-white">
                            <th className="px-2 py-2.5 text-center w-9">No</th>
                            <th className="px-2.5 py-2.5 text-left min-w-[180px]">
                              유해·위험요인
                            </th>
                            <th className="px-2.5 py-2.5 text-left min-w-[150px]">
                              현재 안전조치
                            </th>
                            <th className="px-1.5 py-2.5 text-center w-14">
                              빈도
                            </th>
                            <th className="px-1.5 py-2.5 text-center w-14">
                              강도
                            </th>
                            <th className="px-1.5 py-2.5 text-center w-20 whitespace-nowrap">
                              위험성(3×3)
                            </th>
                            <th className="px-2.5 py-2.5 text-left min-w-[200px]">
                              감소대책
                            </th>
                            <th className="px-1.5 py-2.5 text-center w-28 whitespace-nowrap">
                              개선 후 위험성
                            </th>
                            <th className="px-1.5 py-2.5 text-center w-10">
                              삭제
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {generatedDoc.rows.map((row, idx) => {
                            const before = calculateRiskLevel(
                              row.frequency,
                              row.severity
                            );
                            const after = calculateRiskLevel(
                              row.afterFrequency,
                              row.afterSeverity
                            );
                            return (
                              <tr key={row.id} className="align-top bg-white">
                                <td className="px-2 py-2.5 text-center font-mono font-bold text-slate-500 tabular-nums">
                                  {idx + 1}
                                </td>
                                <td className="p-1.5">
                                  <textarea
                                    rows={3}
                                    value={row.hazardFactor}
                                    onChange={(e) =>
                                      updateRiskDoc((d) => ({
                                        ...d,
                                        rows: d.rows.map((r) =>
                                          r.id === row.id
                                            ? {
                                                ...r,
                                                hazardFactor: e.target.value,
                                              }
                                            : r
                                        ),
                                      }))
                                    }
                                    className="w-full p-2 text-xs rounded-lg border border-slate-200 focus:border-[#1E3A8A] focus:outline-none leading-relaxed"
                                  />
                                </td>
                                <td className="p-1.5">
                                  <textarea
                                    rows={3}
                                    value={row.currentMeasure}
                                    onChange={(e) =>
                                      updateRiskDoc((d) => ({
                                        ...d,
                                        rows: d.rows.map((r) =>
                                          r.id === row.id
                                            ? {
                                                ...r,
                                                currentMeasure: e.target.value,
                                              }
                                            : r
                                        ),
                                      }))
                                    }
                                    className="w-full p-2 text-xs rounded-lg border border-slate-200 focus:border-[#1E3A8A] focus:outline-none leading-relaxed"
                                  />
                                </td>
                                <td className="p-1.5 text-center">
                                  <select
                                    aria-label={`${idx + 1}번 빈도`}
                                    value={row.frequency}
                                    onChange={(e) =>
                                      updateRiskDoc((d) => ({
                                        ...d,
                                        rows: d.rows.map((r) =>
                                          r.id === row.id
                                            ? {
                                                ...r,
                                                frequency: Number(
                                                  e.target.value
                                                ) as RiskScoreValue,
                                              }
                                            : r
                                        ),
                                      }))
                                    }
                                    className="w-12 h-9 rounded-lg border border-slate-300 font-mono font-bold text-center bg-white"
                                  >
                                    <option value={1}>1</option>
                                    <option value={2}>2</option>
                                    <option value={3}>3</option>
                                  </select>
                                </td>
                                <td className="p-1.5 text-center">
                                  <select
                                    aria-label={`${idx + 1}번 강도`}
                                    value={row.severity}
                                    onChange={(e) =>
                                      updateRiskDoc((d) => ({
                                        ...d,
                                        rows: d.rows.map((r) =>
                                          r.id === row.id
                                            ? {
                                                ...r,
                                                severity: Number(
                                                  e.target.value
                                                ) as RiskScoreValue,
                                              }
                                            : r
                                        ),
                                      }))
                                    }
                                    className="w-12 h-9 rounded-lg border border-slate-300 font-mono font-bold text-center bg-white"
                                  >
                                    <option value={1}>1</option>
                                    <option value={2}>2</option>
                                    <option value={3}>3</option>
                                  </select>
                                </td>
                                <td className="p-2 text-center">
                                  <span
                                    className={`inline-block px-2 py-1 rounded-md border font-mono font-bold tabular-nums whitespace-nowrap ${getGradeBadgeClass(
                                      before.grade
                                    )}`}
                                  >
                                    {before.score} ({before.grade})
                                  </span>
                                </td>
                                <td className="p-1.5">
                                  <textarea
                                    rows={3}
                                    value={row.reductionMeasure}
                                    onChange={(e) =>
                                      updateRiskDoc((d) => ({
                                        ...d,
                                        rows: d.rows.map((r) =>
                                          r.id === row.id
                                            ? {
                                                ...r,
                                                reductionMeasure:
                                                  e.target.value,
                                              }
                                            : r
                                        ),
                                      }))
                                    }
                                    className="w-full p-2 text-xs rounded-lg border border-slate-200 focus:border-[#1E3A8A] focus:outline-none leading-relaxed"
                                  />
                                </td>
                                <td className="p-1.5 text-center space-y-1.5">
                                  <div className="flex items-center justify-center gap-1">
                                    <select
                                      aria-label={`${idx + 1}번 개선 후 빈도`}
                                      value={row.afterFrequency}
                                      onChange={(e) =>
                                        updateRiskDoc((d) => ({
                                          ...d,
                                          rows: d.rows.map((r) =>
                                            r.id === row.id
                                              ? {
                                                  ...r,
                                                  afterFrequency: Number(
                                                    e.target.value
                                                  ) as RiskScoreValue,
                                                }
                                              : r
                                          ),
                                        }))
                                      }
                                      className="w-11 h-8 rounded border border-slate-300 font-mono font-bold text-center bg-white"
                                    >
                                      <option value={1}>1</option>
                                      <option value={2}>2</option>
                                      <option value={3}>3</option>
                                    </select>
                                    <span className="text-slate-400">×</span>
                                    <select
                                      aria-label={`${idx + 1}번 개선 후 강도`}
                                      value={row.afterSeverity}
                                      onChange={(e) =>
                                        updateRiskDoc((d) => ({
                                          ...d,
                                          rows: d.rows.map((r) =>
                                            r.id === row.id
                                              ? {
                                                  ...r,
                                                  afterSeverity: Number(
                                                    e.target.value
                                                  ) as RiskScoreValue,
                                                }
                                              : r
                                          ),
                                        }))
                                      }
                                      className="w-11 h-8 rounded border border-slate-300 font-mono font-bold text-center bg-white"
                                    >
                                      <option value={1}>1</option>
                                      <option value={2}>2</option>
                                      <option value={3}>3</option>
                                    </select>
                                  </div>
                                  <span
                                    className={`inline-block px-2 py-0.5 rounded border font-mono font-bold tabular-nums whitespace-nowrap ${getGradeBadgeClass(
                                      after.grade
                                    )}`}
                                  >
                                    {after.score} ({after.grade})
                                  </span>
                                </td>
                                <td className="p-1.5 text-center">
                                  <button
                                    type="button"
                                    aria-label={`${idx + 1}번 행 삭제`}
                                    disabled={generatedDoc.rows.length <= 1}
                                    onClick={() =>
                                      updateRiskDoc((d) => ({
                                        ...d,
                                        rows: d.rows.filter(
                                          (r) => r.id !== row.id
                                        ),
                                      }))
                                    }
                                    className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-30"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile Touch-Friendly Editable Cards */}
                    <div className="md:hidden space-y-3">
                      {generatedDoc.rows.map((row, idx) => {
                        const before = calculateRiskLevel(
                          row.frequency,
                          row.severity
                        );
                        const after = calculateRiskLevel(
                          row.afterFrequency,
                          row.afterSeverity
                        );
                        return (
                          <div
                            key={row.id}
                            className="rounded-xl border border-slate-200 p-3.5 space-y-3 bg-[#F8FAFC]/60"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-[#1E3A8A] font-mono tabular-nums">
                                위험요인 #{idx + 1}
                              </span>
                              <button
                                type="button"
                                disabled={generatedDoc.rows.length <= 1}
                                onClick={() =>
                                  updateRiskDoc((d) => ({
                                    ...d,
                                    rows: d.rows.filter((r) => r.id !== row.id),
                                  }))
                                }
                                className="text-xs font-semibold text-red-600 disabled:opacity-30 inline-flex items-center gap-1 py-1 px-2"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>삭제</span>
                              </button>
                            </div>

                            <div className="space-y-1">
                              <label className="text-[11px] font-bold text-slate-600">
                                유해·위험요인
                              </label>
                              <textarea
                                rows={2}
                                value={row.hazardFactor}
                                onChange={(e) =>
                                  updateRiskDoc((d) => ({
                                    ...d,
                                    rows: d.rows.map((r) =>
                                      r.id === row.id
                                        ? { ...r, hazardFactor: e.target.value }
                                        : r
                                    ),
                                  }))
                                }
                                className="w-full p-2.5 text-xs rounded-lg border border-slate-300 bg-white"
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="text-[11px] font-bold text-slate-600">
                                현재 안전조치
                              </label>
                              <textarea
                                rows={2}
                                value={row.currentMeasure}
                                onChange={(e) =>
                                  updateRiskDoc((d) => ({
                                    ...d,
                                    rows: d.rows.map((r) =>
                                      r.id === row.id
                                        ? {
                                            ...r,
                                            currentMeasure: e.target.value,
                                          }
                                        : r
                                    ),
                                  }))
                                }
                                className="w-full p-2.5 text-xs rounded-lg border border-slate-300 bg-white"
                              />
                            </div>

                            <div className="grid grid-cols-3 gap-2">
                              <div>
                                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                  빈도
                                </label>
                                <select
                                  value={row.frequency}
                                  onChange={(e) =>
                                    updateRiskDoc((d) => ({
                                      ...d,
                                      rows: d.rows.map((r) =>
                                        r.id === row.id
                                          ? {
                                              ...r,
                                              frequency: Number(
                                                e.target.value
                                              ) as RiskScoreValue,
                                            }
                                          : r
                                      ),
                                    }))
                                  }
                                  className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white font-mono font-bold text-center text-sm"
                                >
                                  <option value={1}>1 (낮음)</option>
                                  <option value={2}>2 (보통)</option>
                                  <option value={3}>3 (높음)</option>
                                </select>
                              </div>
                              <div>
                                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                  강도
                                </label>
                                <select
                                  value={row.severity}
                                  onChange={(e) =>
                                    updateRiskDoc((d) => ({
                                      ...d,
                                      rows: d.rows.map((r) =>
                                        r.id === row.id
                                          ? {
                                              ...r,
                                              severity: Number(
                                                e.target.value
                                              ) as RiskScoreValue,
                                            }
                                          : r
                                      ),
                                    }))
                                  }
                                  className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white font-mono font-bold text-center text-sm"
                                >
                                  <option value={1}>1 (경미)</option>
                                  <option value={2}>2 (휴업)</option>
                                  <option value={3}>3 (중대)</option>
                                </select>
                              </div>
                              <div>
                                <span className="block text-[11px] font-bold text-slate-600 mb-1">
                                  위험성(3×3)
                                </span>
                                <div
                                  className={`min-h-[40px] rounded-lg border flex items-center justify-center font-mono font-bold text-xs tabular-nums ${getGradeBadgeClass(
                                    before.grade
                                  )}`}
                                >
                                  {before.score} ({before.grade})
                                </div>
                              </div>
                            </div>

                            <div className="space-y-1">
                              <label className="text-[11px] font-bold text-slate-600">
                                감소대책
                              </label>
                              <textarea
                                rows={2}
                                value={row.reductionMeasure}
                                onChange={(e) =>
                                  updateRiskDoc((d) => ({
                                    ...d,
                                    rows: d.rows.map((r) =>
                                      r.id === row.id
                                        ? {
                                            ...r,
                                            reductionMeasure: e.target.value,
                                          }
                                        : r
                                    ),
                                  }))
                                }
                                className="w-full p-2.5 text-xs rounded-lg border border-slate-300 bg-white"
                              />
                            </div>

                            <div className="grid grid-cols-3 gap-2">
                              <div>
                                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                  개선 후 빈도
                                </label>
                                <select
                                  value={row.afterFrequency}
                                  onChange={(e) =>
                                    updateRiskDoc((d) => ({
                                      ...d,
                                      rows: d.rows.map((r) =>
                                        r.id === row.id
                                          ? {
                                              ...r,
                                              afterFrequency: Number(
                                                e.target.value
                                              ) as RiskScoreValue,
                                            }
                                          : r
                                      ),
                                    }))
                                  }
                                  className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white font-mono font-bold text-center text-sm"
                                >
                                  <option value={1}>1</option>
                                  <option value={2}>2</option>
                                  <option value={3}>3</option>
                                </select>
                              </div>
                              <div>
                                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                  개선 후 강도
                                </label>
                                <select
                                  value={row.afterSeverity}
                                  onChange={(e) =>
                                    updateRiskDoc((d) => ({
                                      ...d,
                                      rows: d.rows.map((r) =>
                                        r.id === row.id
                                          ? {
                                              ...r,
                                              afterSeverity: Number(
                                                e.target.value
                                              ) as RiskScoreValue,
                                            }
                                          : r
                                      ),
                                    }))
                                  }
                                  className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white font-mono font-bold text-center text-sm"
                                >
                                  <option value={1}>1</option>
                                  <option value={2}>2</option>
                                  <option value={3}>3</option>
                                </select>
                              </div>
                              <div>
                                <span className="block text-[11px] font-bold text-slate-600 mb-1">
                                  개선 후 위험성
                                </span>
                                <div
                                  className={`min-h-[40px] rounded-lg border flex items-center justify-center font-mono font-bold text-xs tabular-nums ${getGradeBadgeClass(
                                    after.grade
                                  )}`}
                                >
                                  {after.score} ({after.grade})
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* === TBM LOG EDITABLE SECTIONS === */}
                {generatedDoc.docType === 'tbm_log' && (
                  <div className="space-y-5">
                    {/* 1. 작업 개요 */}
                    <section className="space-y-1.5">
                      <label className="block text-sm font-bold text-[#1E3A8A]">
                        1. 작업 개요
                      </label>
                      <textarea
                        rows={3}
                        value={generatedDoc.workSummary}
                        onChange={(e) =>
                          updateTbmDoc((d) => ({
                            ...d,
                            workSummary: e.target.value,
                          }))
                        }
                        className="w-full p-3 text-xs sm:text-sm rounded-xl border border-slate-300 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                      />
                    </section>

                    {/* 2. 주요 위험요인 */}
                    <section className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-[#1E3A8A]">
                          2. 주요 위험요인 ({generatedDoc.hazards.length}건)
                        </h3>
                        <button
                          type="button"
                          onClick={() =>
                            updateTbmDoc((d) => ({
                              ...d,
                              hazards: [
                                ...d.hazards,
                                {
                                  id: `tbm-h-${Date.now()}`,
                                  hazard: '',
                                  countermeasure: '',
                                },
                              ],
                            }))
                          }
                          className="min-h-[36px] px-3 rounded-lg bg-[#EFF6FF] hover:bg-blue-100 border border-blue-200 text-xs font-bold text-[#1E3A8A] inline-flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>행 추가</span>
                        </button>
                      </div>
                      <div className="overflow-x-auto border border-slate-200 rounded-xl">
                        <table className="w-full border-collapse text-xs">
                          <thead>
                            <tr className="bg-slate-100 text-slate-800">
                              <th className="px-2 py-2 text-center w-9">No</th>
                              <th className="px-2.5 py-2 text-left min-w-[200px]">
                                주요 위험요인
                              </th>
                              <th className="px-2.5 py-2 text-left min-w-[220px]">
                                현장 예방 대책
                              </th>
                              <th className="px-2 py-2 text-center w-10">
                                삭제
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {generatedDoc.hazards.map((item, idx) => (
                              <tr key={item.id} className="align-top">
                                <td className="px-2 py-2.5 text-center font-mono font-bold text-slate-500">
                                  {idx + 1}
                                </td>
                                <td className="p-1.5">
                                  <textarea
                                    rows={2}
                                    value={item.hazard}
                                    onChange={(e) =>
                                      updateTbmDoc((d) => ({
                                        ...d,
                                        hazards: d.hazards.map((h) =>
                                          h.id === item.id
                                            ? { ...h, hazard: e.target.value }
                                            : h
                                        ),
                                      }))
                                    }
                                    className="w-full p-2 text-xs rounded-lg border border-slate-200 focus:border-[#1E3A8A] focus:outline-none"
                                  />
                                </td>
                                <td className="p-1.5">
                                  <textarea
                                    rows={2}
                                    value={item.countermeasure}
                                    onChange={(e) =>
                                      updateTbmDoc((d) => ({
                                        ...d,
                                        hazards: d.hazards.map((h) =>
                                          h.id === item.id
                                            ? {
                                                ...h,
                                                countermeasure: e.target.value,
                                              }
                                            : h
                                        ),
                                      }))
                                    }
                                    className="w-full p-2 text-xs rounded-lg border border-slate-200 focus:border-[#1E3A8A] focus:outline-none"
                                  />
                                </td>
                                <td className="p-1.5 text-center">
                                  <button
                                    type="button"
                                    disabled={generatedDoc.hazards.length <= 1}
                                    onClick={() =>
                                      updateTbmDoc((d) => ({
                                        ...d,
                                        hazards: d.hazards.filter(
                                          (h) => h.id !== item.id
                                        ),
                                      }))
                                    }
                                    className="p-2 rounded-lg text-slate-400 hover:text-red-600 disabled:opacity-30"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </section>

                    {/* 3. 안전수칙 & 4. 보호구 */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      <section className="space-y-2">
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-bold text-[#1E3A8A]">
                            3. 안전수칙
                          </h3>
                          <button
                            type="button"
                            onClick={() =>
                              updateTbmDoc((d) => ({
                                ...d,
                                safetyRules: [...d.safetyRules, ''],
                              }))
                            }
                            className="text-xs font-bold text-[#1E3A8A] hover:underline inline-flex items-center gap-0.5"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>추가</span>
                          </button>
                        </div>
                        <div className="space-y-2">
                          {generatedDoc.safetyRules.map((rule, idx) => (
                            <div key={idx} className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={rule}
                                onChange={(e) =>
                                  updateTbmDoc((d) => ({
                                    ...d,
                                    safetyRules: d.safetyRules.map((r, i) =>
                                      i === idx ? e.target.value : r
                                    ),
                                  }))
                                }
                                className="flex-1 min-h-[40px] px-3 text-xs sm:text-sm rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#1E3A8A] focus:outline-none"
                              />
                              <button
                                type="button"
                                disabled={generatedDoc.safetyRules.length <= 1}
                                onClick={() =>
                                  updateTbmDoc((d) => ({
                                    ...d,
                                    safetyRules: d.safetyRules.filter(
                                      (_, i) => i !== idx
                                    ),
                                  }))
                                }
                                className="p-2 text-slate-400 hover:text-red-600 disabled:opacity-30"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </section>

                      <section className="space-y-2">
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-bold text-[#1E3A8A]">
                            4. 보호구
                          </h3>
                          <button
                            type="button"
                            onClick={() =>
                              updateTbmDoc((d) => ({
                                ...d,
                                ppeItems: [...d.ppeItems, ''],
                              }))
                            }
                            className="text-xs font-bold text-[#1E3A8A] hover:underline inline-flex items-center gap-0.5"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>추가</span>
                          </button>
                        </div>
                        <div className="space-y-2">
                          {generatedDoc.ppeItems.map((ppe, idx) => (
                            <div key={idx} className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={ppe}
                                onChange={(e) =>
                                  updateTbmDoc((d) => ({
                                    ...d,
                                    ppeItems: d.ppeItems.map((p, i) =>
                                      i === idx ? e.target.value : p
                                    ),
                                  }))
                                }
                                className="flex-1 min-h-[40px] px-3 text-xs sm:text-sm rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#1E3A8A] focus:outline-none"
                              />
                              <button
                                type="button"
                                disabled={generatedDoc.ppeItems.length <= 1}
                                onClick={() =>
                                  updateTbmDoc((d) => ({
                                    ...d,
                                    ppeItems: d.ppeItems.filter(
                                      (_, i) => i !== idx
                                    ),
                                  }))
                                }
                                className="p-2 text-slate-400 hover:text-red-600 disabled:opacity-30"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </section>
                    </div>

                    {/* 5. 질의응답 */}
                    <section className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-[#1E3A8A]">
                          5. 질의응답 (Q&amp;A)
                        </h3>
                        <button
                          type="button"
                          onClick={() =>
                            updateTbmDoc((d) => ({
                              ...d,
                              qaItems: [
                                ...d.qaItems,
                                {
                                  id: `tbm-qa-${Date.now()}`,
                                  question: '',
                                  answer: '',
                                },
                              ],
                            }))
                          }
                          className="text-xs font-bold text-[#1E3A8A] hover:underline inline-flex items-center gap-0.5"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>질의 추가</span>
                        </button>
                      </div>
                      <div className="space-y-2.5">
                        {generatedDoc.qaItems.map((qa, idx) => (
                          <div
                            key={qa.id}
                            className="rounded-xl border border-slate-200 p-3 space-y-2 bg-[#F8FAFC]/60"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-slate-600">
                                Q&amp;A #{idx + 1}
                              </span>
                              <button
                                type="button"
                                disabled={generatedDoc.qaItems.length <= 1}
                                onClick={() =>
                                  updateTbmDoc((d) => ({
                                    ...d,
                                    qaItems: d.qaItems.filter(
                                      (q) => q.id !== qa.id
                                    ),
                                  }))
                                }
                                className="text-slate-400 hover:text-red-600 disabled:opacity-30"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <input
                              type="text"
                              value={qa.question}
                              placeholder="근로자 질의 내용"
                              onChange={(e) =>
                                updateTbmDoc((d) => ({
                                  ...d,
                                  qaItems: d.qaItems.map((q) =>
                                    q.id === qa.id
                                      ? { ...q, question: e.target.value }
                                      : q
                                  ),
                                }))
                              }
                              className="w-full min-h-[38px] px-3 text-xs sm:text-sm font-semibold rounded-lg border border-slate-200 bg-white focus:border-[#1E3A8A] focus:outline-none"
                            />
                            <textarea
                              rows={2}
                              value={qa.answer}
                              placeholder="관리감독자 조치 답변"
                              onChange={(e) =>
                                updateTbmDoc((d) => ({
                                  ...d,
                                  qaItems: d.qaItems.map((q) =>
                                    q.id === qa.id
                                      ? { ...q, answer: e.target.value }
                                      : q
                                  ),
                                }))
                              }
                              className="w-full p-2.5 text-xs sm:text-sm rounded-lg border border-slate-200 bg-white focus:border-[#1E3A8A] focus:outline-none"
                            />
                          </div>
                        ))}
                      </div>
                    </section>

                    {/* 6. 참석자 서명란 */}
                    <section className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-[#1E3A8A]">
                          6. 참석자 서명란 ({generatedDoc.attendees.length}명)
                        </h3>
                        <button
                          type="button"
                          onClick={() =>
                            updateTbmDoc((d) => ({
                              ...d,
                              attendees: [
                                ...d.attendees,
                                {
                                  id: `att-${Date.now()}`,
                                  name: '',
                                  role: '작업원',
                                  healthStatus: '양호',
                                },
                              ],
                            }))
                          }
                          className="min-h-[36px] px-3 rounded-lg bg-[#EFF6FF] hover:bg-blue-100 border border-blue-200 text-xs font-bold text-[#1E3A8A] inline-flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>참석자 추가</span>
                        </button>
                      </div>
                      <div className="overflow-x-auto border border-slate-200 rounded-xl">
                        <table className="w-full border-collapse text-xs">
                          <thead>
                            <tr className="bg-slate-100 text-slate-800">
                              <th className="px-2 py-2 text-center w-9">No</th>
                              <th className="px-2 py-2 text-left min-w-[110px]">
                                성명
                              </th>
                              <th className="px-2 py-2 text-left min-w-[120px]">
                                역할(직책)
                              </th>
                              <th className="px-2 py-2 text-left min-w-[120px]">
                                건강·보호구 상태
                              </th>
                              <th className="px-2 py-2 text-center w-20">
                                서명란
                              </th>
                              <th className="px-2 py-2 text-center w-10">
                                삭제
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {generatedDoc.attendees.map((att, idx) => (
                              <tr key={att.id}>
                                <td className="px-2 py-2 text-center font-mono font-bold text-slate-500">
                                  {idx + 1}
                                </td>
                                <td className="p-1.5">
                                  <input
                                    type="text"
                                    value={att.name}
                                    placeholder="성명 입력"
                                    onChange={(e) =>
                                      updateTbmDoc((d) => ({
                                        ...d,
                                        attendees: d.attendees.map((a) =>
                                          a.id === att.id
                                            ? { ...a, name: e.target.value }
                                            : a
                                        ),
                                      }))
                                    }
                                    className="w-full min-h-[36px] px-2.5 text-xs rounded-lg border border-slate-200"
                                  />
                                </td>
                                <td className="p-1.5">
                                  <input
                                    type="text"
                                    value={att.role}
                                    onChange={(e) =>
                                      updateTbmDoc((d) => ({
                                        ...d,
                                        attendees: d.attendees.map((a) =>
                                          a.id === att.id
                                            ? { ...a, role: e.target.value }
                                            : a
                                        ),
                                      }))
                                    }
                                    className="w-full min-h-[36px] px-2.5 text-xs rounded-lg border border-slate-200"
                                  />
                                </td>
                                <td className="p-1.5">
                                  <input
                                    type="text"
                                    value={att.healthStatus}
                                    onChange={(e) =>
                                      updateTbmDoc((d) => ({
                                        ...d,
                                        attendees: d.attendees.map((a) =>
                                          a.id === att.id
                                            ? {
                                                ...a,
                                                healthStatus: e.target.value,
                                              }
                                            : a
                                        ),
                                      }))
                                    }
                                    className="w-full min-h-[36px] px-2.5 text-xs rounded-lg border border-slate-200"
                                  />
                                </td>
                                <td className="px-2 py-2 text-center text-slate-400">
                                  (서명)
                                </td>
                                <td className="p-1.5 text-center">
                                  <button
                                    type="button"
                                    disabled={
                                      generatedDoc.attendees.length <= 1
                                    }
                                    onClick={() =>
                                      updateTbmDoc((d) => ({
                                        ...d,
                                        attendees: d.attendees.filter(
                                          (a) => a.id !== att.id
                                        ),
                                      }))
                                    }
                                    className="p-1.5 text-slate-400 hover:text-red-600 disabled:opacity-30"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </section>
                  </div>
                )}

                {/* === SAFETY CHECKLIST EDITABLE TABLE === */}
                {generatedDoc.docType === 'safety_checklist' && (
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-700">
                        점검 범위
                      </label>
                      <textarea
                        rows={2}
                        value={generatedDoc.inspectionScope}
                        onChange={(e) =>
                          updateChecklistDoc((d) => ({
                            ...d,
                            inspectionScope: e.target.value,
                          }))
                        }
                        className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs sm:text-sm font-bold text-slate-900">
                        안전점검 항목 ({generatedDoc.rows.length}건)
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          updateChecklistDoc((d) => ({
                            ...d,
                            rows: [
                              ...d.rows,
                              {
                                id: `sc-${Date.now()}`,
                                category: '현장 안전',
                                item: '',
                                standard: '',
                                status: '적정',
                                actionNote: '',
                              },
                            ],
                          }))
                        }
                        className="min-h-[38px] px-3 rounded-lg bg-[#EFF6FF] hover:bg-blue-100 border border-blue-200 text-xs font-bold text-[#1E3A8A] inline-flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>항목 추가</span>
                      </button>
                    </div>

                    <div className="overflow-x-auto border border-slate-200 rounded-xl">
                      <table className="w-full border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#1E3A8A] text-white">
                            <th className="px-2 py-2.5 text-center w-9">No</th>
                            <th className="px-2 py-2.5 text-left w-28">구분</th>
                            <th className="px-2.5 py-2.5 text-left min-w-[200px]">
                              구체적 점검 항목
                            </th>
                            <th className="px-2.5 py-2.5 text-left min-w-[180px]">
                              적정 기준
                            </th>
                            <th className="px-2 py-2.5 text-center w-24">
                              점검 결과
                            </th>
                            <th className="px-2.5 py-2.5 text-left min-w-[160px]">
                              조치사항·비고
                            </th>
                            <th className="px-1.5 py-2.5 text-center w-10">
                              삭제
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {generatedDoc.rows.map((row, idx) => (
                            <tr key={row.id} className="align-top bg-white">
                              <td className="px-2 py-2.5 text-center font-mono font-bold text-slate-500">
                                {idx + 1}
                              </td>
                              <td className="p-1.5">
                                <input
                                  type="text"
                                  value={row.category}
                                  onChange={(e) =>
                                    updateChecklistDoc((d) => ({
                                      ...d,
                                      rows: d.rows.map((r) =>
                                        r.id === row.id
                                          ? { ...r, category: e.target.value }
                                          : r
                                      ),
                                    }))
                                  }
                                  className="w-full min-h-[38px] px-2 text-xs font-bold text-[#1E3A8A] rounded-lg border border-slate-200"
                                />
                              </td>
                              <td className="p-1.5">
                                <textarea
                                  rows={2}
                                  value={row.item}
                                  onChange={(e) =>
                                    updateChecklistDoc((d) => ({
                                      ...d,
                                      rows: d.rows.map((r) =>
                                        r.id === row.id
                                          ? { ...r, item: e.target.value }
                                          : r
                                      ),
                                    }))
                                  }
                                  className="w-full p-2 text-xs rounded-lg border border-slate-200"
                                />
                              </td>
                              <td className="p-1.5">
                                <textarea
                                  rows={2}
                                  value={row.standard}
                                  onChange={(e) =>
                                    updateChecklistDoc((d) => ({
                                      ...d,
                                      rows: d.rows.map((r) =>
                                        r.id === row.id
                                          ? { ...r, standard: e.target.value }
                                          : r
                                      ),
                                    }))
                                  }
                                  className="w-full p-2 text-xs rounded-lg border border-slate-200"
                                />
                              </td>
                              <td className="p-1.5 text-center">
                                <select
                                  aria-label={`${idx + 1}번 점검 결과`}
                                  value={row.status}
                                  onChange={(e) =>
                                    updateChecklistDoc((d) => ({
                                      ...d,
                                      rows: d.rows.map((r) =>
                                        r.id === row.id
                                          ? {
                                              ...r,
                                              status: e.target
                                                .value as ChecklistResultStatus,
                                            }
                                          : r
                                      ),
                                    }))
                                  }
                                  className={`w-full min-h-[38px] px-1.5 rounded-lg border font-bold text-xs ${
                                    row.status === '적정'
                                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                      : row.status === '부적정'
                                        ? 'bg-red-50 border-red-300 text-red-800'
                                        : 'bg-slate-50 border-slate-300 text-slate-600'
                                  }`}
                                >
                                  <option value="적정">적정</option>
                                  <option value="부적정">부적정</option>
                                  <option value="해당없음">해당없음</option>
                                </select>
                              </td>
                              <td className="p-1.5">
                                <textarea
                                  rows={2}
                                  value={row.actionNote}
                                  onChange={(e) =>
                                    updateChecklistDoc((d) => ({
                                      ...d,
                                      rows: d.rows.map((r) =>
                                        r.id === row.id
                                          ? { ...r, actionNote: e.target.value }
                                          : r
                                      ),
                                    }))
                                  }
                                  className="w-full p-2 text-xs rounded-lg border border-slate-200"
                                />
                              </td>
                              <td className="p-1.5 text-center">
                                <button
                                  type="button"
                                  disabled={generatedDoc.rows.length <= 1}
                                  onClick={() =>
                                    updateChecklistDoc((d) => ({
                                      ...d,
                                      rows: d.rows.filter(
                                        (r) => r.id !== row.id
                                      ),
                                    }))
                                  }
                                  className="p-2 text-slate-400 hover:text-red-600 disabled:opacity-30"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-700">
                        점검 종합 소견 및 특이사항
                      </label>
                      <textarea
                        rows={2}
                        value={generatedDoc.overallNote}
                        onChange={(e) =>
                          updateChecklistDoc((d) => ({
                            ...d,
                            overallNote: e.target.value,
                          }))
                        }
                        className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                      />
                    </div>
                  </div>
                )}

                {/* Mandatory Footer Disclaimer on Edit Screen */}
                <div className="pt-3 border-t border-slate-200">
                  <div className="rounded-xl bg-amber-50 border border-amber-300 px-4 py-2.5 text-center text-xs sm:text-sm font-bold text-amber-900 flex items-center justify-center gap-2">
                    <FileText
                      className="w-4 h-4 text-amber-700 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{generatedDoc.disclaimer || AI_DRAFT_DISCLAIMER}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Dedicated Print-Only Output so window.print() always outputs clean A4 layout */}
      {generatedDoc && (
        <div className="hidden print:block">
          <SafetyDocPrintPreview doc={generatedDoc} />
        </div>
      )}
    </div>
  );
}
