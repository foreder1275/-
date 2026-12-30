import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  FileCheck2,
  FileSearch,
  FileText,
  FileUp,
  Loader2,
  RefreshCw,
  ScanText,
  Sparkles,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { STAGES } from '../data/documents';
import type { ContractType, HazardType, SafetyDocument } from '../types/safety';
import type {
  CriterionStatus,
  DocumentVerificationResult,
  VerificationVerdict,
  VerifyDocumentRequestPayload,
} from '../types/verification';
import { registerBackModalHandler } from '../utils/backNavigation';
import { preprocessFileForVerification } from '../utils/pdfOcrPreprocessor';
import {
  buildRevisionRequestMessage,
  getInputStyleLabel,
  getOcrConfidenceLabel,
  getVerdictLabel,
  MAX_VERIFY_PAGES,
  validateUploadFile,
} from '../utils/verificationHelpers';

interface DocumentVerifyModalProps {
  document: SafetyDocument | null;
  contractType?: ContractType | null;
  hazards?: HazardType[];
  workTitle?: string;
  existingResult?: DocumentVerificationResult | null;
  isChecked?: boolean;
  onVerified: (result: DocumentVerificationResult) => void;
  onClearResult?: () => void;
  onToggleCheck?: (docId: string) => void;
  onNotify?: (message: string) => void;
  onClose: () => void;
}

type ResultTab = 'review' | 'ocr';

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatVerifiedAt(iso: string): string {
  try {
    const d = new Date(iso);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${yyyy}.${mm}.${dd} ${hh}:${min}`;
  } catch {
    return '';
  }
}

function getVerdictTheme(verdict: VerificationVerdict): {
  bannerBg: string;
  border: string;
  badgeBg: string;
  badgeText: string;
  scoreText: string;
} {
  switch (verdict) {
    case 'appropriate':
      return {
        bannerBg: 'bg-emerald-50/90',
        border: 'border-emerald-200',
        badgeBg: 'bg-emerald-700',
        badgeText: 'text-white',
        scoreText: 'text-emerald-800',
      };
    case 'needs_revision':
      return {
        bannerBg: 'bg-amber-50/90',
        border: 'border-amber-200',
        badgeBg: 'bg-amber-600',
        badgeText: 'text-white',
        scoreText: 'text-amber-900',
      };
    case 'inappropriate':
      return {
        bannerBg: 'bg-red-50/90',
        border: 'border-red-200',
        badgeBg: 'bg-red-600',
        badgeText: 'text-white',
        scoreText: 'text-red-800',
      };
  }
}

function getCriterionBadge(status: CriterionStatus): {
  label: string;
  className: string;
} {
  switch (status) {
    case 'pass':
      return {
        label: '충족',
        className: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      };
    case 'warning':
      return {
        label: '보완',
        className: 'bg-amber-100 text-amber-900 border-amber-200',
      };
    case 'fail':
      return {
        label: '미흡',
        className: 'bg-red-100 text-red-800 border-red-200',
      };
  }
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to execCommand below
  }
  try {
    const textarea = window.document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    window.document.body.appendChild(textarea);
    textarea.select();
    const ok = window.document.execCommand('copy');
    window.document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function DocumentVerifyModal({
  document: doc,
  contractType,
  hazards,
  workTitle,
  existingResult,
  isChecked,
  onVerified,
  onClearResult,
  onToggleCheck,
  onNotify,
  onClose,
}: DocumentVerifyModalProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [enableHandwritingOcr, setEnableHandwritingOcr] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<DocumentVerificationResult | null>(
    existingResult ?? null
  );
  const [showUploadPanel, setShowUploadPanel] = useState(!existingResult);
  const [activeTab, setActiveTab] = useState<ResultTab>('review');
  const [copiedTarget, setCopiedTarget] = useState<'revision' | 'ocr' | null>(
    null
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Reset local state when switching target document
  useEffect(() => {
    setSelectedFile(null);
    setErrorMessage(null);
    setProgressText('');
    setIsProcessing(false);
    setResult(existingResult ?? null);
    setShowUploadPanel(!existingResult);
    setActiveTab('review');
    setCopiedTarget(null);
  }, [doc?.id, existingResult]);

  // Register Escape key and mobile back button handler
  useEffect(() => {
    if (!doc) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isProcessing) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    const unregisterBack = registerBackModalHandler(() => {
      if (!isProcessing) {
        onClose();
      }
    });
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      unregisterBack();
    };
  }, [doc, isProcessing, onClose]);

  // Abort in-flight verification request on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!copiedTarget) return;
    const timer = window.setTimeout(() => setCopiedTarget(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copiedTarget]);

  if (!doc) return null;

  const stageMeta = STAGES.find((s) => s.id === doc.stage);

  const handleSelectFile = (file: File | null) => {
    setErrorMessage(null);
    if (!file) return;
    const validation = validateUploadFile({
      name: file.name,
      type: file.type,
      size: file.size,
    });
    if (!validation.ok) {
      setSelectedFile(null);
      setErrorMessage(validation.error);
      return;
    }
    setSelectedFile(file);
  };

  const handleFileInputChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0] ?? null;
    handleSelectFile(file);
    event.target.value = '';
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (isProcessing) return;
    const file = event.dataTransfer.files?.[0] ?? null;
    handleSelectFile(file);
  };

  const handleRunVerification = async () => {
    if (!selectedFile || isProcessing) return;

    setIsProcessing(true);
    setErrorMessage(null);
    setProgressText('첨부 파일 확인 및 OCR 전처리 준비 중...');

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const bundle = await preprocessFileForVerification(selectedFile, {
        enableHandwritingOcr,
        onProgress: (msg) => setProgressText(msg),
      });

      if (controller.signal.aborted) return;

      setProgressText(
        bundle.ocrEnhanced
          ? `수기 글자 자동 OCR 인식 및 "${doc.title}" 법정 기준 AI 적정성 검증 중...`
          : `"${doc.title}" 텍스트 추출 및 법정 기준 AI 적정성 검증 중...`
      );

      const payload: VerifyDocumentRequestPayload = {
        docId: doc.id,
        fileName: bundle.fileName,
        contractType: contractType ?? null,
        hazards: hazards ?? [],
        workTitle: workTitle?.trim() || undefined,
        ocrEnhanced: bundle.ocrEnhanced,
        totalPages: bundle.totalPages,
        extractedPdfText: bundle.extractedPdfText || undefined,
        pageImages:
          bundle.pageImages.length > 0 ? bundle.pageImages : undefined,
        rawPdfBase64: bundle.rawPdfBase64,
      };

      const response = await fetch('/api/verify-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      let data: {
        result?: DocumentVerificationResult;
        error?: string;
      } = {};
      try {
        data = await response.json();
      } catch {
        // Non-JSON error response
      }

      if (!response.ok || !data.result) {
        throw new Error(
          data.error ||
            'AI 서류 검증 요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.'
        );
      }

      setResult(data.result);
      setShowUploadPanel(false);
      setActiveTab('review');
      onVerified(data.result);
      onNotify?.(
        `"${doc.title}" AI 검증 완료: ${getVerdictLabel(data.result.verdict)} (${data.result.score}점)`
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      const message =
        err instanceof Error
          ? err.message
          : '서류 검증 중 오류가 발생했습니다.';
      setErrorMessage(message);
    } finally {
      setIsProcessing(false);
      setProgressText('');
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
    }
  };

  const handleCopyRevisionMessage = async () => {
    if (!result) return;
    const text = buildRevisionRequestMessage(result, workTitle);
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedTarget('revision');
      onNotify?.('수급사 보완 요청 문구가 클립보드에 복사되었습니다.');
    }
  };

  const handleCopyOcrText = async () => {
    if (!result?.ocrFullText) return;
    const ok = await copyTextToClipboard(result.ocrFullText);
    if (ok) {
      setCopiedTarget('ocr');
      onNotify?.('자동 OCR 변환 원문이 클립보드에 복사되었습니다.');
    }
  };

  const handleClearSavedResult = () => {
    onClearResult?.();
    setResult(null);
    setSelectedFile(null);
    setShowUploadPanel(true);
    setErrorMessage(null);
  };

  const verdictTheme = result ? getVerdictTheme(result.verdict) : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="verify-modal-title"
      onClick={() => {
        if (!isProcessing) onClose();
      }}
    >
      <div
        className="w-full md:max-w-2xl bg-white rounded-t-3xl md:rounded-2xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile Drag Handle */}
        <div className="md:hidden pt-3 pb-1 flex justify-center shrink-0">
          <div
            className="w-10 h-1.5 rounded-full bg-slate-300"
            aria-hidden="true"
          />
        </div>

        {/* Header */}
        <div className="px-5 pt-3 md:pt-5 pb-4 border-b border-slate-200 flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-xs mb-1">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#EFF6FF] text-[#1E3A8A] font-bold">
                <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>AI 서류 적정성 검증 · 수기 자동 OCR</span>
              </span>
              {stageMeta && (
                <span className="text-slate-500 font-medium">
                  {stageMeta.shortLabel}
                </span>
              )}
            </div>
            <h2
              id="verify-modal-title"
              className="text-base sm:text-lg font-bold text-slate-900 leading-snug"
            >
              {doc.title}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              기준 법령: {doc.legalBasis} · 작성주체: {doc.owner}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isProcessing}
            aria-label="AI 서류 검증 창 닫기"
            className="min-w-[44px] min-h-[44px] -mr-2 -mt-1 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-5 py-5 space-y-5 flex-1">
          {showUploadPanel || !result ? (
            <>
              {/* Target Review Criteria Preview */}
              <section className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5 sm:p-4">
                <p className="text-xs font-bold text-[#1E3A8A] mb-2">
                  AI가 중점 검증하는 법정·실무 기준 ({doc.reviewPoints.length}개 항목 + 서명·날짜 확인)
                </p>
                <ul className="space-y-1.5">
                  {doc.reviewPoints.map((point, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-xs text-slate-700 leading-relaxed"
                    >
                      <span className="w-4 h-4 rounded bg-[#1E3A8A]/10 text-[#1E3A8A] font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                        {idx + 1}
                      </span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </section>

              {/* Upload Dropzone */}
              <section>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,application/pdf,image/jpeg,image/png,image/webp"
                  onChange={handleFileInputChange}
                  disabled={isProcessing}
                  className="hidden"
                  aria-label="검증할 수기 PDF 또는 일반 PDF 파일 선택"
                />

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (!isProcessing) setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => {
                    if (!isProcessing) fileInputRef.current?.click();
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && !isProcessing) {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  className={`rounded-2xl border-2 border-dashed p-5 sm:p-6 text-center transition-all cursor-pointer ${
                    isDragging
                      ? 'border-[#1E3A8A] bg-[#EFF6FF]'
                      : selectedFile
                        ? 'border-emerald-300 bg-emerald-50/40'
                        : 'border-slate-300 bg-slate-50/70 hover:border-[#1E3A8A]/60 hover:bg-[#EFF6FF]/40'
                  } ${isProcessing ? 'opacity-60 pointer-events-none' : ''}`}
                >
                  {selectedFile ? (
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                        <FileUp className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0 max-w-full">
                        <p className="text-sm font-bold text-slate-900 break-all">
                          {selectedFile.name}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                          {formatFileSize(selectedFile.size)} · 클릭하여 다른 파일로 변경
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 text-[#1E3A8A] flex items-center justify-center shadow-xs">
                        <Upload className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          수기 작성 PDF · 일반 PDF · 스캔 이미지를 첨부하세요
                        </p>
                        <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                          수급사 제출 서류나 직접 수기로 작성한 스캔본(PDF, JPG, PNG, WEBP) 첨부 가능
                          <br />
                          최대 15MB · 앞 {MAX_VERIFY_PAGES}페이지 자동 OCR 변환 및 정밀 검증
                        </p>
                      </div>
                      <span className="mt-1 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-800 shadow-2xs">
                        <FileSearch className="w-3.5 h-3.5 text-[#1E3A8A]" aria-hidden="true" />
                        <span>파일 선택하기</span>
                      </span>
                    </div>
                  )}
                </div>
              </section>

              {/* Automatic Handwriting OCR Enhancement Toggle */}
              <section className="rounded-xl bg-[#EFF6FF]/70 border border-blue-200/80 p-3.5 sm:p-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <ScanText
                      className="w-4 h-4 text-[#1E3A8A] shrink-0"
                      aria-hidden="true"
                    />
                    <span className="text-xs sm:text-sm font-bold text-slate-900">
                      수기 글자 선명화 자동 OCR 보정
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    손글씨·스캔 PDF의 어두운 배경을 흰색으로 정돈하고 흐린 볼펜·연필 획을 고대비로 선명화하여 한글 수기 인식률을 높입니다. (붉은 도장·서명 색감 유지)
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enableHandwritingOcr}
                  aria-label="수기 글자 선명화 자동 OCR 보정 사용"
                  disabled={isProcessing}
                  onClick={() => setEnableHandwritingOcr((prev) => !prev)}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] ${
                    enableHandwritingOcr ? 'bg-[#1E3A8A]' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                      enableHandwritingOcr ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </section>

              {/* Processing Status */}
              {isProcessing && (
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
                    <p className="text-xs sm:text-sm font-bold leading-snug">
                      {progressText || 'AI 서류 검증 진행 중...'}
                    </p>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      수기 글자 OCR 판독 및 법정 항목 대조에 10~25초 정도 소요될 수 있습니다.
                    </p>
                  </div>
                </div>
              )}

              {/* Error Banner */}
              {errorMessage && (
                <div
                  role="alert"
                  className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-red-800"
                >
                  <AlertCircle
                    className="w-4 h-4 text-red-600 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <p className="leading-relaxed">{errorMessage}</p>
                </div>
              )}
            </>
          ) : (
            <>
              {/* Result View: 2-Tab Navigation */}
              <div
                role="tablist"
                aria-label="AI 검증 결과 보기 전환"
                className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'review'}
                  onClick={() => setActiveTab('review')}
                  className={`min-h-[40px] px-3 py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-colors ${
                    activeTab === 'review'
                      ? 'bg-white text-[#1E3A8A] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileCheck2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>AI 적정성 검증 결과</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'ocr'}
                  onClick={() => setActiveTab('ocr')}
                  className={`min-h-[40px] px-3 py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-colors ${
                    activeTab === 'ocr'
                      ? 'bg-white text-[#1E3A8A] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ScanText className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>자동 OCR 변환 원문</span>
                </button>
              </div>

              {activeTab === 'review' && verdictTheme && (
                <div className="space-y-4">
                  {/* Verdict Summary Banner */}
                  <section
                    className={`rounded-2xl border p-4 sm:p-5 ${verdictTheme.bannerBg} ${verdictTheme.border}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs sm:text-sm font-bold ${verdictTheme.badgeBg} ${verdictTheme.badgeText}`}
                          >
                            {result.verdict === 'appropriate' && (
                              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                            )}
                            {result.verdict === 'needs_revision' && (
                              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                            )}
                            {result.verdict === 'inappropriate' && (
                              <XCircle className="w-4 h-4" aria-hidden="true" />
                            )}
                            <span>판정: {getVerdictLabel(result.verdict)}</span>
                          </span>
                          <span className="text-xs font-medium text-slate-600 truncate max-w-[220px] sm:max-w-[320px]">
                            {result.fileName}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-semibold text-slate-600">
                          <span>{getInputStyleLabel(result.inputStyle)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{getOcrConfidenceLabel(result.ocrConfidence)}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {result.analyzedPages}/{result.totalPages}p 분석
                          </span>
                          {result.ocrEnhanced && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#1E3A8A]">수기 OCR 보정</span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div
                          className={`text-2xl sm:text-3xl font-bold font-mono tabular-nums leading-none ${verdictTheme.scoreText}`}
                        >
                          {result.score}
                          <span className="text-xs sm:text-sm font-sans font-semibold ml-0.5">
                            점
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                          {formatVerifiedAt(result.verifiedAt)}
                        </p>
                      </div>
                    </div>

                    {!result.documentTypeMatch && (
                      <div className="mt-3 rounded-xl bg-red-100/90 border border-red-300 px-3.5 py-2.5 text-xs text-red-900 leading-relaxed">
                        <strong className="font-bold">서류 종류 불일치 주의:</strong>{' '}
                        첨부된 파일은 &ldquo;{result.detectedDocumentTitle}&rdquo; 서류로 판독되었습니다. 선택하신 항목({doc.title})과 맞는 파일인지 확인해 주세요.
                      </div>
                    )}

                    <p className="mt-3 text-sm text-slate-800 leading-relaxed font-medium">
                      {result.summary}
                    </p>
                  </section>

                  {/* Criteria Breakdown */}
                  {result.criteriaChecks.length > 0 && (
                    <section className="space-y-2.5">
                      <h3 className="text-sm font-bold text-slate-900">
                        항목별 적정성 점검 결과
                      </h3>
                      <div className="space-y-2.5">
                        {result.criteriaChecks.map((check, index) => {
                          const badge = getCriterionBadge(check.status);
                          return (
                            <div
                              key={index}
                              className="rounded-xl bg-white border border-slate-200 p-3.5 space-y-1.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                                  {check.criterion}
                                </p>
                                <span
                                  className={`px-2 py-0.5 rounded border text-[11px] font-bold whitespace-nowrap shrink-0 ${badge.className}`}
                                >
                                  {badge.label}
                                </span>
                              </div>
                              <p className="text-xs text-slate-600 leading-relaxed">
                                <span className="font-semibold text-slate-700">
                                  판독 근거:
                                </span>{' '}
                                {check.evidence}
                              </p>
                              {check.recommendation && (
                                <p className="text-xs text-[#1E3A8A] bg-[#EFF6FF]/70 rounded-lg px-2.5 py-1.5 leading-relaxed">
                                  <span className="font-bold">보완 안내:</span>{' '}
                                  {check.recommendation}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {/* Missing Items & Improvement Actions */}
                  {(result.missingItems.length > 0 ||
                    result.improvementActions.length > 0) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {result.missingItems.length > 0 && (
                        <section className="rounded-xl bg-red-50/70 border border-red-200 p-3.5 space-y-1.5">
                          <h4 className="text-xs font-bold text-red-900">
                            누락·미흡 사항
                          </h4>
                          <ul className="space-y-1 text-xs text-red-950 leading-relaxed list-disc pl-4">
                            {result.missingItems.map((item, i) => (
                              <li key={i}>{item}</li>
                            ))}
                          </ul>
                        </section>
                      )}
                      {result.improvementActions.length > 0 && (
                        <section className="rounded-xl bg-amber-50/70 border border-amber-200 p-3.5 space-y-1.5">
                          <h4 className="text-xs font-bold text-amber-900">
                            수급사 보완 요청 사항
                          </h4>
                          <ul className="space-y-1 text-xs text-amber-950 leading-relaxed list-disc pl-4">
                            {result.improvementActions.map((action, i) => (
                              <li key={i}>{action}</li>
                            ))}
                          </ul>
                        </section>
                      )}
                    </div>
                  )}

                  {/* Quick Copy Revision Message */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => void handleCopyRevisionMessage()}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 transition-colors"
                    >
                      {copiedTarget === 'revision' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                          <span className="text-emerald-800">보완 요청 문구 복사됨</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                          <span>수급사 보완 요청 문구 복사</span>
                        </>
                      )}
                    </button>

                    {onClearResult && (
                      <button
                        type="button"
                        onClick={handleClearSavedResult}
                        className="inline-flex items-center gap-1 min-h-[38px] px-2.5 rounded-lg text-xs font-medium text-slate-500 hover:text-red-700 hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>검증 기록 삭제</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'ocr' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs text-slate-600">
                      <strong className="font-bold text-slate-900">
                        자동 OCR 변환 텍스트
                      </strong>{' '}
                      ({getInputStyleLabel(result.inputStyle)} ·{' '}
                      {getOcrConfidenceLabel(result.ocrConfidence)})
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopyOcrText()}
                      disabled={!result.ocrFullText}
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-[#EFF6FF] hover:bg-blue-100 border border-blue-200 text-xs font-bold text-[#1E3A8A] disabled:opacity-40 transition-colors"
                    >
                      {copiedTarget === 'ocr' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                          <span className="text-emerald-800">원문 복사됨</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>OCR 텍스트 복사</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 max-h-[340px] overflow-y-auto">
                    {result.ocrFullText ? (
                      <pre className="whitespace-pre-wrap break-words font-sans text-xs sm:text-[13px] text-slate-800 leading-relaxed">
                        {result.ocrFullText}
                      </pre>
                    ) : (
                      <p className="text-xs text-slate-500">
                        인식된 텍스트가 없습니다. 글자가 선명하게 촬영·스캔된 PDF로 다시 시도해 주세요.
                      </p>
                    )}
                  </div>

                  {result.pageSummaries.length > 0 && (
                    <section className="space-y-2">
                      <h3 className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-[#1E3A8A]" aria-hidden="true" />
                        <span>페이지별 OCR 판독 메모</span>
                      </h3>
                      <div className="space-y-2">
                        {result.pageSummaries.map((page) => (
                          <div
                            key={page.pageNumber}
                            className="rounded-xl bg-white border border-slate-200 px-3.5 py-2.5 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-[#1E3A8A] tabular-nums">
                                {page.pageNumber}페이지
                              </span>
                              {page.readabilityNote && (
                                <span className="text-slate-500 truncate">
                                  {page.readabilityNote}
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2 pb-safe shrink-0">
          {showUploadPanel || !result ? (
            <>
              <div className="flex items-center gap-2">
                {result && (
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => {
                      setShowUploadPanel(false);
                      setErrorMessage(null);
                    }}
                    className="min-h-[44px] px-3.5 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 transition-colors"
                  >
                    이전 결과 보기
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2 flex-1 sm:flex-initial justify-end">
                <button
                  type="button"
                  disabled={!selectedFile || isProcessing}
                  onClick={() => void handleRunVerification()}
                  className="flex-1 sm:flex-initial min-h-[46px] px-4 sm:px-5 rounded-xl bg-[#1E3A8A] hover:bg-[#1E40AF] text-white text-xs sm:text-sm font-bold disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                      <span>OCR · AI 검증 중...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>자동 OCR 변환 · AI 검증 실행</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={onClose}
                  className="min-h-[46px] px-4 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-45 transition-colors whitespace-nowrap"
                >
                  닫기
                </button>
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setSelectedFile(null);
                  setErrorMessage(null);
                  setShowUploadPanel(true);
                }}
                className="min-h-[44px] px-3.5 rounded-xl text-xs sm:text-sm font-bold text-[#1E3A8A] bg-[#EFF6FF] hover:bg-blue-100 border border-blue-200 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>다른 PDF 재검증</span>
              </button>

              <div className="flex items-center gap-2 flex-1 sm:flex-initial justify-end">
                {onToggleCheck && !isChecked && (
                  <button
                    type="button"
                    onClick={() => {
                      onToggleCheck(doc.id);
                      onNotify?.(`"${doc.title}" 수령·확인 완료로 체크했습니다.`);
                    }}
                    className="flex-1 sm:flex-initial min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-bold bg-emerald-700 hover:bg-emerald-800 text-white inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <ClipboardCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>수령·확인 완료 체크</span>
                  </button>
                )}
                {onToggleCheck && isChecked && (
                  <span className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 whitespace-nowrap">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>확인 완료됨</span>
                  </span>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors whitespace-nowrap"
                >
                  닫기
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
