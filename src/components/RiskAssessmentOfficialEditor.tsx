import { useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  ClipboardList,
  FileSpreadsheet,
  FileText,
  ImagePlus,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type {
  RiskAssessmentDoc,
  RiskAssessmentRow,
  RiskScoreValue,
} from '../types/safetyDocGen';
import { prepareHazardPhotoFile } from '../utils/hazardPhotoUtils';
import {
  getHighRiskActionRows,
  HIGH_RISK_ACTION_THRESHOLD,
  OFFICIAL_ACCIDENT_AND_DISEASE_OPTIONS,
  OFFICIAL_ACCIDENT_TYPES,
  OFFICIAL_DISEASE_TYPES,
  OFFICIAL_HAZARD_CATEGORIES,
} from '../utils/riskAssessmentTemplates';
import { calculateRiskLevel } from '../utils/safetyDocGenHelpers';

interface RiskAssessmentOfficialEditorProps {
  doc: RiskAssessmentDoc;
  onChange: (updater: (doc: RiskAssessmentDoc) => RiskAssessmentDoc) => void;
  onOpenOfficialPdf: () => void;
}

type EditorTab = 'form1' | 'form2' | 'form3';

function getGradeBadgeClass(grade: '상' | '중' | '하'): string {
  switch (grade) {
    case '상':
      return 'bg-red-100 text-red-800 border-red-300';
    case '중':
      return 'bg-amber-100 text-amber-900 border-amber-300';
    case '하':
      return 'bg-emerald-100 text-emerald-800 border-emerald-300';
  }
}

export function RiskAssessmentOfficialEditor({
  doc,
  onChange,
  onOpenOfficialPdf,
}: RiskAssessmentOfficialEditorProps) {
  const [activeTab, setActiveTab] = useState<EditorTab>('form2');
  const [photoUploadError, setPhotoUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingPhotoTargetRef = useRef<{
    rowId: string;
    slot: 'beforePhotoDataUrl' | 'afterPhotoDataUrl';
  } | null>(null);

  const highRiskRows = getHighRiskActionRows(doc.rows);

  const updateRow = (
    rowId: string,
    patch: Partial<RiskAssessmentRow>
  ) => {
    onChange((d) => ({
      ...d,
      rows: d.rows.map((r) => (r.id === rowId ? { ...r, ...patch } : r)),
    }));
  };

  const addNewRow = () => {
    const nextIdx = doc.rows.length + 1;
    onChange((d) => ({
      ...d,
      rows: [
        ...d.rows,
        {
          id: `ra-${Date.now()}-${nextIdx}`,
          code: `1-${nextIdx}`,
          subTask: `${d.meta.taskName} 세부작업 ${nextIdx}`,
          hazardCategory: '작업환경 요인',
          hazardSubFactor: '',
          hazardFactor: '',
          accidentType: '사고 ① 떨어짐',
          legalBasis: '산업안전보건기준에 관한 규칙',
          currentMeasure: '',
          frequency: 2,
          severity: 2,
          reductionMeasure: '',
          afterFrequency: 1,
          afterSeverity: 2,
          plannedDate: d.meta.date,
          completedDate: '',
          manager: d.assessorName || '현장담당자',
        },
      ],
    }));
  };

  const deleteRow = (rowId: string) => {
    if (doc.rows.length <= 1) return;
    onChange((d) => ({
      ...d,
      rows: d.rows.filter((r) => r.id !== rowId),
    }));
  };

  const triggerRowPhotoUpload = (
    rowId: string,
    slot: 'beforePhotoDataUrl' | 'afterPhotoDataUrl'
  ) => {
    setPhotoUploadError(null);
    pendingPhotoTargetRef.current = { rowId, slot };
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleRowPhotoSelected = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    const target = pendingPhotoTargetRef.current;
    if (!file || !target) return;
    try {
      const prepared = await prepareHazardPhotoFile(file, 0);
      updateRow(target.rowId, { [target.slot]: prepared.dataUrl });
      setPhotoUploadError(null);
    } catch (err) {
      setPhotoUploadError(
        err instanceof Error
          ? err.message
          : '사진을 불러오는 중 오류가 발생했습니다.'
      );
    } finally {
      pendingPhotoTargetRef.current = null;
    }
  };

  return (
    <div className="space-y-4">
      {/* Hidden shared file input for <붙임 3> Before/After photo uploads */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        aria-label="감소대책 실행 보고서 개선 전·후 사진 업로드"
        onChange={(e) => void handleRowPhotoSelected(e)}
      />

      {/* Official Form Header Notice */}
      <div className="rounded-xl bg-[#EFF6FF] border border-blue-200 px-3.5 py-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0">
          <p className="text-xs sm:text-sm font-extrabold text-[#1E3A8A]">
            &lt;붙임 1~3&gt; 위험성평가 공식 양식 적용 중
          </p>
          <p className="text-[11px] text-slate-600 mt-0.5">
            순회점검 조사표(붙임 1) · 실시 보고서 15항목(붙임 2) · 위험성 4 이상
            감소대책 실행 보고서(붙임 3)가 자동 연동됩니다.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenOfficialPdf}
          className="min-h-[36px] px-3 rounded-lg bg-white hover:bg-blue-50 border border-blue-300 text-[#1E3A8A] text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
        >
          <FileText className="w-3.5 h-3.5" aria-hidden="true" />
          <span>공식 3종 양식(PDF) 보기</span>
        </button>
      </div>

      {/* Attached Site Hazard Photos from Photo Risk Mode (if present) */}
      {doc.attachedPhotos && doc.attachedPhotos.length > 0 && (
        <div className="rounded-xl border border-blue-200 bg-slate-50/70 p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs sm:text-sm font-bold text-[#1E3A8A] inline-flex items-center gap-1.5">
              <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>현장 위험요인 첨부 사진 ({doc.attachedPhotos.length}장)</span>
            </p>
            <span className="text-[11px] text-slate-600">
              붙임 3 개선 전 사진 기본값 및 PDF 사진 대지에 활용됩니다
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {doc.attachedPhotos.map((photo, idx) => (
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
                      onChange((d) => ({
                        ...d,
                        attachedPhotos: (d.attachedPhotos ?? []).filter(
                          (p) => p.id !== photo.id
                        ),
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
                      onChange((d) => ({
                        ...d,
                        attachedPhotos: (d.attachedPhotos ?? []).map((p) =>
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

      {/* 3-Form Official Tab Switcher */}
      <div
        role="tablist"
        aria-label="위험성평가 공식 3종 서식 편집 탭"
        className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 p-1.5 rounded-xl bg-slate-100 border border-slate-200"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'form1'}
          onClick={() => setActiveTab('form1')}
          className={`min-h-[46px] px-3 py-2 rounded-lg text-xs sm:text-[13px] font-bold flex items-center justify-center gap-1.5 transition-colors ${
            activeTab === 'form1'
              ? 'bg-[#1E3A8A] text-white shadow-xs'
              : 'text-slate-700 hover:bg-white'
          }`}
        >
          <ClipboardList className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>붙임 1 · 순회점검 조사표</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'form2'}
          onClick={() => setActiveTab('form2')}
          className={`min-h-[46px] px-3 py-2 rounded-lg text-xs sm:text-[13px] font-bold flex items-center justify-center gap-1.5 transition-colors ${
            activeTab === 'form2'
              ? 'bg-[#1E3A8A] text-white shadow-xs'
              : 'text-slate-700 hover:bg-white'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>붙임 2 · 실시 보고서 ({doc.rows.length}건)</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'form3'}
          onClick={() => setActiveTab('form3')}
          className={`min-h-[46px] px-3 py-2 rounded-lg text-xs sm:text-[13px] font-bold flex items-center justify-center gap-1.5 transition-colors ${
            activeTab === 'form3'
              ? 'bg-red-700 text-white shadow-xs'
              : 'text-slate-700 hover:bg-white'
          }`}
        >
          <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>붙임 3 · 감소대책 실행 ({highRiskRows.length}건)</span>
        </button>
      </div>

      {/* ==================== TAB 1: 붙임 1 유해·위험요인 파악 조사표 ==================== */}
      {activeTab === 'form1' && (
        <section
          aria-label="붙임 1 유해·위험요인 파악 조사표 편집"
          className="space-y-4 rounded-xl border border-slate-200 p-4 bg-slate-50/40"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                붙임 1. 사업장 순회점검에 의한 유해·위험요인 파악 조사표
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                실시방법: 사업장 순회점검을 통한 유해·위험요인 도출 (붙임 2의
                세부작업·위험요인과 자동 동기화됩니다)
              </p>
            </div>
            <button
              type="button"
              onClick={addNewRow}
              className="min-h-[36px] px-3 rounded-lg bg-[#EFF6FF] hover:bg-blue-100 border border-blue-200 text-xs font-bold text-[#1E3A8A] inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>유해·위험작업 추가</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label
                htmlFor="ra-assessor-name"
                className="block text-xs font-bold text-slate-700"
              >
                수행자 성명
              </label>
              <input
                id="ra-assessor-name"
                type="text"
                value={doc.assessorName ?? ''}
                onChange={(e) =>
                  onChange((d) => ({ ...d, assessorName: e.target.value }))
                }
                placeholder="예: 홍길동 (시설안전부)"
                className="w-full min-h-[40px] px-3 text-xs sm:text-sm rounded-lg border border-slate-300 bg-white focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="ra-inspection-date"
                className="block text-xs font-bold text-slate-700"
              >
                수행일시 (평가일시)
              </label>
              <input
                id="ra-inspection-date"
                type="date"
                value={doc.meta.date}
                onChange={(e) =>
                  onChange((d) => ({
                    ...d,
                    meta: { ...d.meta, date: e.target.value },
                  }))
                }
                className="w-full min-h-[40px] px-3 font-mono text-xs sm:text-sm rounded-lg border border-slate-300 bg-white focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="ra-inspection-target"
                className="block text-xs font-bold text-slate-700"
              >
                유해·위험작업 대상
              </label>
              <input
                id="ra-inspection-target"
                type="text"
                value={
                  doc.inspectionTarget ??
                  `${doc.meta.location} — ${doc.meta.taskName}`
                }
                onChange={(e) =>
                  onChange((d) => ({ ...d, inspectionTarget: e.target.value }))
                }
                placeholder="예: 국제관 A동 옥상 방수공사"
                className="w-full min-h-[40px] px-3 text-xs sm:text-sm rounded-lg border border-slate-300 bg-white focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            {doc.rows.map((row, idx) => (
              <div
                key={row.id}
                className="rounded-xl border border-slate-200 bg-white p-3 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-start"
              >
                <div className="md:col-span-1 flex md:flex-col items-center justify-between md:justify-center gap-1 pt-1">
                  <span className="font-mono font-extrabold text-xs text-[#1E3A8A]">
                    ({idx + 1})
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">
                    {row.code || `1-${idx + 1}`}
                  </span>
                </div>

                <div className="md:col-span-7 space-y-1.5">
                  <label
                    htmlFor={`ra-f1-subtask-${row.id}`}
                    className="block text-[11px] font-bold text-slate-600"
                  >
                    세부작업내용 및 파악된 유해·위험요인
                  </label>
                  <input
                    id={`ra-f1-subtask-${row.id}`}
                    type="text"
                    value={row.subTask ?? ''}
                    onChange={(e) =>
                      updateRow(row.id, { subTask: e.target.value })
                    }
                    placeholder="세부작업내용 (예: 고소작업대 탑승 및 외벽 점검)"
                    className="w-full min-h-[36px] px-2.5 text-xs font-semibold rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#1E3A8A] focus:outline-none"
                  />
                  <textarea
                    rows={2}
                    aria-label={`${idx + 1}번 유해·위험작업 위험발생 상황`}
                    value={row.hazardFactor}
                    onChange={(e) =>
                      updateRow(row.id, { hazardFactor: e.target.value })
                    }
                    placeholder="위험발생 상황 및 결과를 입력하세요."
                    className="w-full p-2 text-xs rounded-lg border border-slate-200 focus:border-[#1E3A8A] focus:outline-none leading-relaxed"
                  />
                </div>

                <div className="md:col-span-3 space-y-1.5">
                  <label
                    htmlFor={`ra-f1-type-${row.id}`}
                    className="block text-[11px] font-bold text-slate-600"
                  >
                    사고·질병의 유형
                  </label>
                  <select
                    id={`ra-f1-type-${row.id}`}
                    value={row.accidentType || '사고 ① 떨어짐'}
                    onChange={(e) =>
                      updateRow(row.id, { accidentType: e.target.value })
                    }
                    className="w-full min-h-[38px] px-2 text-xs font-bold rounded-lg border border-slate-300 bg-white text-slate-900 focus:border-[#1E3A8A] focus:outline-none"
                  >
                    {OFFICIAL_ACCIDENT_AND_DISEASE_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-1 flex justify-end md:justify-center pt-1">
                  <button
                    type="button"
                    aria-label={`(${idx + 1})번 항목 삭제`}
                    disabled={doc.rows.length <= 1}
                    onClick={() => deleteRow(row.id)}
                    className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-30"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Official 15 Accident + 5 Disease Reference Legend */}
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs space-y-2">
            <p className="font-bold text-slate-800">
              ※ 공식 양식 분류 기준 (사고의 유형 15종 · 질병의 유형 5종)
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[11px] text-slate-700">
              <div className="space-y-0.5">
                <p className="font-bold text-slate-900 underline mb-1">
                  사고의 유형 (1~8)
                </p>
                {OFFICIAL_ACCIDENT_TYPES.slice(0, 8).map((item) => (
                  <p key={item}>{item}</p>
                ))}
              </div>
              <div className="space-y-0.5">
                <p className="font-bold text-slate-900 underline mb-1">
                  사고의 유형 (9~15)
                </p>
                {OFFICIAL_ACCIDENT_TYPES.slice(8).map((item) => (
                  <p key={item}>{item}</p>
                ))}
              </div>
              <div className="space-y-0.5">
                <p className="font-bold text-slate-900 underline mb-1">
                  질병의 유형 (1~5)
                </p>
                {OFFICIAL_DISEASE_TYPES.map((item) => (
                  <p key={item}>{item}</p>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ==================== TAB 2: 붙임 2 위험성평가 실시 보고서 (15항목) ==================== */}
      {activeTab === 'form2' && (
        <section
          aria-label="붙임 2 위험성평가 실시 보고서 편집"
          className="space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label
                htmlFor="ra-process-name"
                className="block text-xs font-bold text-slate-700"
              >
                작업공정명
              </label>
              <input
                id="ra-process-name"
                type="text"
                value={doc.meta.taskName}
                onChange={(e) =>
                  onChange((d) => ({
                    ...d,
                    meta: { ...d.meta, taskName: e.target.value },
                  }))
                }
                className="w-full min-h-[40px] px-3 text-xs sm:text-sm font-semibold rounded-xl border border-slate-300 bg-[#F8FAFC] focus:bg-white focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="ra-eval-date"
                className="block text-xs font-bold text-slate-700"
              >
                평가일시
              </label>
              <input
                id="ra-eval-date"
                type="date"
                value={doc.meta.date}
                onChange={(e) =>
                  onChange((d) => ({
                    ...d,
                    meta: { ...d.meta, date: e.target.value },
                  }))
                }
                className="w-full min-h-[40px] px-3 font-mono text-xs sm:text-sm rounded-xl border border-slate-300 bg-[#F8FAFC] focus:bg-white focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="ra-overview"
                className="block text-xs font-bold text-slate-700"
              >
                평가 개요 (참고)
              </label>
              <input
                id="ra-overview"
                type="text"
                value={doc.overview}
                onChange={(e) =>
                  onChange((d) => ({ ...d, overview: e.target.value }))
                }
                className="w-full min-h-[40px] px-3 text-xs sm:text-sm rounded-xl border border-slate-300 bg-[#F8FAFC] focus:bg-white focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs sm:text-sm font-extrabold text-slate-900">
                붙임 2. 위험성평가 실시 보고서 ({doc.rows.length}건 · 위험성 4
                이상{' '}
                <span className="text-red-700">{highRiskRows.length}건</span>)
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                위험성(가능성×중대성)이 4 이상인 항목은 &lt;붙임 3&gt; 감소대책
                실행 보고서 작성 대상으로 자동 연결됩니다.
              </p>
            </div>
            <button
              type="button"
              onClick={addNewRow}
              className="min-h-[38px] px-3.5 rounded-lg bg-[#EFF6FF] hover:bg-blue-100 border border-blue-200 text-xs font-bold text-[#1E3A8A] inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>평가 행 추가</span>
            </button>
          </div>

          {/* Structured Official 15-Field Cards (Clean on Desktop & Mobile without cramped horizontal scrolling) */}
          <div className="space-y-3.5">
            {doc.rows.map((row, idx) => {
              const before = calculateRiskLevel(row.frequency, row.severity);
              const after = calculateRiskLevel(
                row.afterFrequency,
                row.afterSeverity
              );
              const isHighRisk = before.score >= HIGH_RISK_ACTION_THRESHOLD;

              return (
                <div
                  key={row.id}
                  className={`rounded-xl border p-3.5 sm:p-4 space-y-3 ${
                    isHighRisk
                      ? 'border-red-300 bg-red-50/25'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  {/* Row Header Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/80">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-extrabold text-xs px-2 py-0.5 rounded bg-[#1E3A8A] text-white">
                        #{idx + 1}
                      </span>
                      <div className="flex items-center gap-1">
                        <label
                          htmlFor={`ra-code-${row.id}`}
                          className="text-[11px] font-bold text-slate-600"
                        >
                          분류번호
                        </label>
                        <input
                          id={`ra-code-${row.id}`}
                          type="text"
                          value={row.code ?? `1-${idx + 1}`}
                          onChange={(e) =>
                            updateRow(row.id, { code: e.target.value })
                          }
                          className="w-16 h-7 px-2 font-mono text-xs font-bold rounded border border-slate-300 bg-white text-center"
                        />
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded border font-mono text-xs font-bold tabular-nums ${getGradeBadgeClass(
                          before.grade
                        )}`}
                      >
                        위험성 {before.score} ({before.grade})
                      </span>
                      {isHighRisk && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('form3')}
                          className="px-2 py-0.5 rounded bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold inline-flex items-center gap-1"
                        >
                          <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                          <span>붙임 3 작성 대상</span>
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      aria-label={`${idx + 1}번 평가 행 삭제`}
                      disabled={doc.rows.length <= 1}
                      onClick={() => deleteRow(row.id)}
                      className="text-xs font-semibold text-slate-500 hover:text-red-600 disabled:opacity-30 inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>삭제</span>
                    </button>
                  </div>

                  {/* Block 1: 세부작업내용 / 유해위험분류 / 세부요인 / 사고유형 */}
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                    <div className="md:col-span-4 space-y-1">
                      <label
                        htmlFor={`ra-subtask-${row.id}`}
                        className="block text-[11px] font-bold text-slate-600"
                      >
                        세부작업내용
                      </label>
                      <input
                        id={`ra-subtask-${row.id}`}
                        type="text"
                        value={row.subTask ?? ''}
                        onChange={(e) =>
                          updateRow(row.id, { subTask: e.target.value })
                        }
                        placeholder="예: 옥상 우레탄 방수 도장"
                        className="w-full min-h-[38px] px-2.5 text-xs rounded-lg border border-slate-300 bg-white focus:border-[#1E3A8A] focus:outline-none"
                      />
                    </div>

                    <div className="md:col-span-3 space-y-1">
                      <label
                        htmlFor={`ra-cat-${row.id}`}
                        className="block text-[11px] font-bold text-slate-600"
                      >
                        유해위험분류
                      </label>
                      <select
                        id={`ra-cat-${row.id}`}
                        value={row.hazardCategory || '작업특성 요인'}
                        onChange={(e) =>
                          updateRow(row.id, { hazardCategory: e.target.value })
                        }
                        className="w-full min-h-[38px] px-2 text-xs rounded-lg border border-slate-300 bg-white focus:border-[#1E3A8A] focus:outline-none"
                      >
                        {OFFICIAL_HAZARD_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                        {row.hazardCategory &&
                          !(
                            OFFICIAL_HAZARD_CATEGORIES as readonly string[]
                          ).includes(row.hazardCategory) && (
                            <option value={row.hazardCategory}>
                              {row.hazardCategory}
                            </option>
                          )}
                      </select>
                    </div>

                    <div className="md:col-span-3 space-y-1">
                      <label
                        htmlFor={`ra-subfactor-${row.id}`}
                        className="block text-[11px] font-bold text-slate-600"
                      >
                        세부요인
                      </label>
                      <input
                        id={`ra-subfactor-${row.id}`}
                        type="text"
                        value={row.hazardSubFactor ?? ''}
                        onChange={(e) =>
                          updateRow(row.id, { hazardSubFactor: e.target.value })
                        }
                        placeholder="예: 단부 안전난간 미설치"
                        className="w-full min-h-[38px] px-2.5 text-xs rounded-lg border border-slate-300 bg-white focus:border-[#1E3A8A] focus:outline-none"
                      />
                    </div>

                    <div className="md:col-span-2 space-y-1">
                      <label
                        htmlFor={`ra-legal-${row.id}`}
                        className="block text-[11px] font-bold text-slate-600"
                      >
                        관련근거(법적기준)
                      </label>
                      <input
                        id={`ra-legal-${row.id}`}
                        type="text"
                        value={row.legalBasis ?? ''}
                        onChange={(e) =>
                          updateRow(row.id, { legalBasis: e.target.value })
                        }
                        placeholder="안전보건규칙 제42조"
                        className="w-full min-h-[38px] px-2.5 text-xs rounded-lg border border-slate-300 bg-white focus:border-[#1E3A8A] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Block 2: 위험발생 상황 및 결과 / 현재의 안전보건조치 / 위험성 감소대책 */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5">
                    <div className="space-y-1">
                      <label
                        htmlFor={`ra-hazard-${row.id}`}
                        className="block text-[11px] font-bold text-slate-600"
                      >
                        위험발생 상황 및 결과
                      </label>
                      <textarea
                        id={`ra-hazard-${row.id}`}
                        rows={3}
                        value={row.hazardFactor}
                        onChange={(e) =>
                          updateRow(row.id, { hazardFactor: e.target.value })
                        }
                        className="w-full p-2.5 text-xs rounded-lg border border-slate-300 bg-white focus:border-[#1E3A8A] focus:outline-none leading-relaxed"
                      />
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor={`ra-current-${row.id}`}
                        className="block text-[11px] font-bold text-slate-600"
                      >
                        현재의 안전보건조치
                      </label>
                      <textarea
                        id={`ra-current-${row.id}`}
                        rows={3}
                        value={row.currentMeasure}
                        onChange={(e) =>
                          updateRow(row.id, { currentMeasure: e.target.value })
                        }
                        className="w-full p-2.5 text-xs rounded-lg border border-slate-300 bg-white focus:border-[#1E3A8A] focus:outline-none leading-relaxed"
                      />
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor={`ra-reduction-${row.id}`}
                        className="block text-[11px] font-bold text-slate-600"
                      >
                        위험성 감소대책
                      </label>
                      <textarea
                        id={`ra-reduction-${row.id}`}
                        rows={3}
                        value={row.reductionMeasure}
                        onChange={(e) =>
                          updateRow(row.id, {
                            reductionMeasure: e.target.value,
                          })
                        }
                        className="w-full p-2.5 text-xs rounded-lg border border-slate-300 bg-white focus:border-[#1E3A8A] focus:outline-none leading-relaxed"
                      />
                    </div>
                  </div>

                  {/* Block 3: 위험성 점수(전/후) + 개선예정일 / 완료일 / 담당자 */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-9 gap-2 items-end pt-1">
                    <div>
                      <label
                        htmlFor={`ra-freq-${row.id}`}
                        className="block text-[11px] font-bold text-slate-600 mb-1"
                      >
                        가능성(빈도)
                      </label>
                      <select
                        id={`ra-freq-${row.id}`}
                        value={row.frequency}
                        onChange={(e) =>
                          updateRow(row.id, {
                            frequency: Number(e.target.value) as RiskScoreValue,
                          })
                        }
                        className="w-full h-9 rounded-lg border border-slate-300 bg-white font-mono font-bold text-center text-xs"
                      >
                        <option value={1}>1 (낮음)</option>
                        <option value={2}>2 (보통)</option>
                        <option value={3}>3 (높음)</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor={`ra-sev-${row.id}`}
                        className="block text-[11px] font-bold text-slate-600 mb-1"
                      >
                        중대성(강도)
                      </label>
                      <select
                        id={`ra-sev-${row.id}`}
                        value={row.severity}
                        onChange={(e) =>
                          updateRow(row.id, {
                            severity: Number(e.target.value) as RiskScoreValue,
                          })
                        }
                        className="w-full h-9 rounded-lg border border-slate-300 bg-white font-mono font-bold text-center text-xs"
                      >
                        <option value={1}>1 (경미)</option>
                        <option value={2}>2 (휴업)</option>
                        <option value={3}>3 (중대)</option>
                      </select>
                    </div>

                    <div>
                      <span className="block text-[11px] font-bold text-slate-600 mb-1">
                        현재 위험성
                      </span>
                      <div
                        className={`h-9 rounded-lg border flex items-center justify-center font-mono font-bold text-xs tabular-nums ${getGradeBadgeClass(
                          before.grade
                        )}`}
                      >
                        {before.score} ({before.grade})
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor={`ra-afreq-${row.id}`}
                        className="block text-[11px] font-bold text-slate-600 mb-1"
                      >
                        개선후 빈도
                      </label>
                      <select
                        id={`ra-afreq-${row.id}`}
                        value={row.afterFrequency}
                        onChange={(e) =>
                          updateRow(row.id, {
                            afterFrequency: Number(
                              e.target.value
                            ) as RiskScoreValue,
                          })
                        }
                        className="w-full h-9 rounded-lg border border-slate-300 bg-white font-mono font-bold text-center text-xs"
                      >
                        <option value={1}>1</option>
                        <option value={2}>2</option>
                        <option value={3}>3</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor={`ra-asev-${row.id}`}
                        className="block text-[11px] font-bold text-slate-600 mb-1"
                      >
                        개선후 강도
                      </label>
                      <select
                        id={`ra-asev-${row.id}`}
                        value={row.afterSeverity}
                        onChange={(e) =>
                          updateRow(row.id, {
                            afterSeverity: Number(
                              e.target.value
                            ) as RiskScoreValue,
                          })
                        }
                        className="w-full h-9 rounded-lg border border-slate-300 bg-white font-mono font-bold text-center text-xs"
                      >
                        <option value={1}>1</option>
                        <option value={2}>2</option>
                        <option value={3}>3</option>
                      </select>
                    </div>

                    <div>
                      <span className="block text-[11px] font-bold text-slate-600 mb-1">
                        개선후 위험성
                      </span>
                      <div
                        className={`h-9 rounded-lg border flex items-center justify-center font-mono font-bold text-xs tabular-nums ${getGradeBadgeClass(
                          after.grade
                        )}`}
                      >
                        {after.score} ({after.grade})
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor={`ra-planned-${row.id}`}
                        className="block text-[11px] font-bold text-slate-600 mb-1"
                      >
                        개선예정일
                      </label>
                      <input
                        id={`ra-planned-${row.id}`}
                        type="date"
                        value={row.plannedDate ?? ''}
                        onChange={(e) =>
                          updateRow(row.id, { plannedDate: e.target.value })
                        }
                        className="w-full h-9 px-1.5 font-mono text-[11px] rounded-lg border border-slate-300 bg-white"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`ra-completed-${row.id}`}
                        className="block text-[11px] font-bold text-slate-600 mb-1"
                      >
                        완료일
                      </label>
                      <input
                        id={`ra-completed-${row.id}`}
                        type="date"
                        value={row.completedDate ?? ''}
                        onChange={(e) =>
                          updateRow(row.id, { completedDate: e.target.value })
                        }
                        className="w-full h-9 px-1.5 font-mono text-[11px] rounded-lg border border-slate-300 bg-white"
                      />
                    </div>

                    <div className="col-span-2 sm:col-span-4 lg:col-span-1">
                      <label
                        htmlFor={`ra-manager-${row.id}`}
                        className="block text-[11px] font-bold text-slate-600 mb-1"
                      >
                        담당자
                      </label>
                      <input
                        id={`ra-manager-${row.id}`}
                        type="text"
                        value={row.manager ?? ''}
                        onChange={(e) =>
                          updateRow(row.id, { manager: e.target.value })
                        }
                        placeholder="담당자"
                        className="w-full h-9 px-2 text-xs rounded-lg border border-slate-300 bg-white"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ==================== TAB 3: 붙임 3 감소대책 실행 보고서 (위험성 4 이상) ==================== */}
      {activeTab === 'form3' && (
        <section
          aria-label="붙임 3 위험성평가 감소대책 실행 보고서 편집"
          className="space-y-4"
        >
          <div className="rounded-xl border border-red-200 bg-red-50/50 px-3.5 py-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-red-900">
                붙임 3. 위험성평가 감소대책 실행 보고서 (위험성 4 이상 작성)
              </h3>
              <p className="text-xs text-red-800/80 mt-0.5">
                붙임 2에서 위험성(가능성×중대성)이 4 이상인{' '}
                <strong>{highRiskRows.length}건</strong>이 자동 추출되었습니다.
                개선 전·후 현장 사진은 인쇄 및 PDF 출력에 바로 포함됩니다.
              </p>
            </div>
          </div>

          {photoUploadError && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 border border-red-300 px-3.5 py-2.5 text-xs text-red-800 font-semibold"
            >
              {photoUploadError}
            </div>
          )}

          {highRiskRows.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center space-y-2">
              <p className="text-sm font-bold text-slate-800">
                현재 위험성 4 이상 항목이 없습니다.
              </p>
              <p className="text-xs text-slate-600">
                붙임 2 실시 보고서에서 가능성(빈도)×중대성(강도)이 4 이상인
                항목이 발생하면 이곳에 자동으로 생성됩니다.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('form2')}
                className="mt-2 min-h-[38px] px-4 rounded-lg bg-[#1E3A8A] text-white text-xs font-bold"
              >
                붙임 2 실시 보고서로 돌아가기
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {highRiskRows.map((row, hIdx) => {
                const before = calculateRiskLevel(row.frequency, row.severity);
                const after = calculateRiskLevel(
                  row.afterFrequency,
                  row.afterSeverity
                );
                const fallbackBeforePhoto =
                  doc.attachedPhotos?.[hIdx]?.dataUrl ??
                  doc.attachedPhotos?.[0]?.dataUrl;
                const displayBeforePhoto =
                  row.beforePhotoDataUrl || fallbackBeforePhoto;

                return (
                  <div
                    key={row.id}
                    className="rounded-xl border-2 border-slate-300 bg-white overflow-hidden"
                  >
                    <div className="bg-slate-900 text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="font-bold">
                        실행 보고서 #{hIdx + 1} · 분류번호{' '}
                        <span className="font-mono text-amber-300">
                          {row.code || `1-${hIdx + 1}`}
                        </span>{' '}
                        · {row.subTask || doc.meta.taskName}
                      </div>
                      <span className="font-mono font-bold text-red-300">
                        개선 전 위험성 {before.score} → 개선 후 {after.score}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-300">
                      {/* LEFT: 개선 전 */}
                      <div className="p-4 space-y-3 bg-slate-50/40">
                        <h4 className="text-center text-sm font-extrabold text-slate-900 bg-slate-200/80 py-1.5 rounded-lg">
                          개선 전
                        </h4>

                        {/* 개선 전 사진 */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-700">
                              개선 전 사진
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                aria-label={`실행보고서 ${hIdx + 1} 개선 전 ${displayBeforePhoto ? '사진 변경' : '사진 첨부'}`}
                                onClick={() =>
                                  triggerRowPhotoUpload(
                                    row.id,
                                    'beforePhotoDataUrl'
                                  )
                                }
                                className="min-h-[30px] px-2.5 rounded-md bg-[#EFF6FF] hover:bg-blue-100 border border-blue-200 text-[11px] font-bold text-[#1E3A8A] inline-flex items-center gap-1"
                              >
                                <ImagePlus className="w-3.5 h-3.5" />
                                <span>
                                  {displayBeforePhoto ? '사진 변경' : '사진 첨부'}
                                </span>
                              </button>
                              {row.beforePhotoDataUrl && (
                                <button
                                  type="button"
                                  aria-label={`실행보고서 ${hIdx + 1} 개선 전 사진 삭제`}
                                  onClick={() =>
                                    updateRow(row.id, {
                                      beforePhotoDataUrl: undefined,
                                    })
                                  }
                                  className="min-h-[30px] px-2 rounded-md bg-slate-100 hover:bg-red-50 text-slate-600 hover:text-red-600 text-[11px] font-bold inline-flex items-center"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="h-44 rounded-lg border border-slate-300 bg-white overflow-hidden flex items-center justify-center">
                            {displayBeforePhoto ? (
                              <img
                                src={displayBeforePhoto}
                                alt={`분류번호 ${row.code || hIdx + 1} 개선 전 사진`}
                                className="w-full h-full object-contain bg-slate-100"
                              />
                            ) : (
                              <p className="text-xs text-slate-400">
                                개선 전 현장 사진을 첨부하세요
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-xs">
                          <div className="rounded-lg border border-slate-200 bg-white p-2">
                            <p className="text-[10px] font-bold text-slate-500">
                              분류
                            </p>
                            <p className="font-semibold text-slate-900 mt-0.5">
                              {row.hazardCategory || '작업특성 요인'}
                            </p>
                          </div>
                          <div className="rounded-lg border border-slate-200 bg-white p-2">
                            <p className="text-[10px] font-bold text-slate-500">
                              세부요인
                            </p>
                            <p className="font-semibold text-slate-900 mt-0.5">
                              {row.hazardSubFactor || row.hazardFactor}
                            </p>
                          </div>
                          <div className="rounded-lg border border-slate-200 bg-white p-2">
                            <p className="text-[10px] font-bold text-slate-500">
                              관련근거
                            </p>
                            <p className="font-semibold text-slate-900 mt-0.5">
                              {row.legalBasis || '안전보건규칙'}
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-center">
                          <div className="rounded-lg border border-slate-300 bg-white py-2">
                            <p className="text-[10px] font-bold text-slate-500">
                              현재 가능성
                            </p>
                            <p className="font-mono font-extrabold text-sm text-slate-900 mt-0.5">
                              {row.frequency}
                            </p>
                          </div>
                          <div className="rounded-lg border border-slate-300 bg-white py-2">
                            <p className="text-[10px] font-bold text-slate-500">
                              현재 중대성
                            </p>
                            <p className="font-mono font-extrabold text-sm text-slate-900 mt-0.5">
                              {row.severity}
                            </p>
                          </div>
                          <div className="rounded-lg border-2 border-red-600 bg-red-50 py-2">
                            <p className="text-[10px] font-extrabold text-red-700">
                              현재 위험성
                            </p>
                            <p className="font-mono font-extrabold text-sm text-red-700 mt-0.5">
                              {before.score} ({before.grade})
                            </p>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label
                            htmlFor={`ra-f3-current-${row.id}`}
                            className="block text-[11px] font-bold text-slate-600"
                          >
                            현재 안전보건조치
                          </label>
                          <textarea
                            id={`ra-f3-current-${row.id}`}
                            rows={2}
                            value={row.currentMeasure}
                            onChange={(e) =>
                              updateRow(row.id, {
                                currentMeasure: e.target.value,
                              })
                            }
                            className="w-full p-2 text-xs rounded-lg border border-slate-300 bg-white"
                          />
                        </div>
                      </div>

                      {/* RIGHT: 개선 후 */}
                      <div className="p-4 space-y-3 bg-emerald-50/20">
                        <h4 className="text-center text-sm font-extrabold text-slate-900 bg-slate-200/80 py-1.5 rounded-lg">
                          개선 후
                        </h4>

                        {/* 개선 후 사진 */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-700">
                              개선 후 사진
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                aria-label={`실행보고서 ${hIdx + 1} 개선 후 ${row.afterPhotoDataUrl ? '사진 변경' : '사진 첨부'}`}
                                onClick={() =>
                                  triggerRowPhotoUpload(
                                    row.id,
                                    'afterPhotoDataUrl'
                                  )
                                }
                                className="min-h-[30px] px-2.5 rounded-md bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-[11px] font-bold text-emerald-900 inline-flex items-center gap-1"
                              >
                                <ImagePlus className="w-3.5 h-3.5" />
                                <span>
                                  {row.afterPhotoDataUrl
                                    ? '사진 변경'
                                    : '사진 첨부'}
                                </span>
                              </button>
                              {row.afterPhotoDataUrl && (
                                <button
                                  type="button"
                                  aria-label={`실행보고서 ${hIdx + 1} 개선 후 사진 삭제`}
                                  onClick={() =>
                                    updateRow(row.id, {
                                      afterPhotoDataUrl: undefined,
                                    })
                                  }
                                  className="min-h-[30px] px-2 rounded-md bg-slate-100 hover:bg-red-50 text-slate-600 hover:text-red-600 text-[11px] font-bold inline-flex items-center"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="h-44 rounded-lg border border-slate-300 bg-white overflow-hidden flex items-center justify-center">
                            {row.afterPhotoDataUrl ? (
                              <img
                                src={row.afterPhotoDataUrl}
                                alt={`분류번호 ${row.code || hIdx + 1} 개선 후 사진`}
                                className="w-full h-full object-contain bg-slate-100"
                              />
                            ) : (
                              <p className="text-xs text-slate-400">
                                개선 조치 완료 후 현장 사진을 첨부하세요
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label
                            htmlFor={`ra-f3-reduction-${row.id}`}
                            className="block text-[11px] font-bold text-slate-600"
                          >
                            감소대책
                          </label>
                          <textarea
                            id={`ra-f3-reduction-${row.id}`}
                            rows={2}
                            value={row.reductionMeasure}
                            onChange={(e) =>
                              updateRow(row.id, {
                                reductionMeasure: e.target.value,
                              })
                            }
                            className="w-full p-2 text-xs rounded-lg border border-slate-300 bg-white"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div className="space-y-1">
                            <label
                              htmlFor={`ra-f3-date-${row.id}`}
                              className="block text-[11px] font-bold text-slate-600"
                            >
                              개선날짜 (완료일)
                            </label>
                            <input
                              id={`ra-f3-date-${row.id}`}
                              type="date"
                              value={row.completedDate || row.plannedDate || ''}
                              onChange={(e) =>
                                updateRow(row.id, {
                                  completedDate: e.target.value,
                                })
                              }
                              className="w-full h-9 px-2 font-mono text-xs rounded-lg border border-slate-300 bg-white"
                            />
                          </div>
                          <div className="space-y-1">
                            <label
                              htmlFor={`ra-f3-manager-${row.id}`}
                              className="block text-[11px] font-bold text-slate-600"
                            >
                              담당자
                            </label>
                            <input
                              id={`ra-f3-manager-${row.id}`}
                              type="text"
                              value={row.manager ?? ''}
                              onChange={(e) =>
                                updateRow(row.id, { manager: e.target.value })
                              }
                              placeholder="담당자 성명"
                              className="w-full h-9 px-2.5 text-xs rounded-lg border border-slate-300 bg-white"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-center">
                          <div>
                            <label
                              htmlFor={`ra-f3-afreq-${row.id}`}
                              className="block text-[10px] font-bold text-slate-600 mb-1"
                            >
                              개선 후 가능성
                            </label>
                            <select
                              id={`ra-f3-afreq-${row.id}`}
                              value={row.afterFrequency}
                              onChange={(e) =>
                                updateRow(row.id, {
                                  afterFrequency: Number(
                                    e.target.value
                                  ) as RiskScoreValue,
                                })
                              }
                              className="w-full h-9 rounded-lg border border-slate-300 bg-white font-mono font-bold text-center text-xs"
                            >
                              <option value={1}>1</option>
                              <option value={2}>2</option>
                              <option value={3}>3</option>
                            </select>
                          </div>
                          <div>
                            <label
                              htmlFor={`ra-f3-asev-${row.id}`}
                              className="block text-[10px] font-bold text-slate-600 mb-1"
                            >
                              개선 후 중대성
                            </label>
                            <select
                              id={`ra-f3-asev-${row.id}`}
                              value={row.afterSeverity}
                              onChange={(e) =>
                                updateRow(row.id, {
                                  afterSeverity: Number(
                                    e.target.value
                                  ) as RiskScoreValue,
                                })
                              }
                              className="w-full h-9 rounded-lg border border-slate-300 bg-white font-mono font-bold text-center text-xs"
                            >
                              <option value={1}>1</option>
                              <option value={2}>2</option>
                              <option value={3}>3</option>
                            </select>
                          </div>
                          <div>
                            <span className="block text-[10px] font-extrabold text-red-700 mb-1">
                              개선 후 위험성
                            </span>
                            <div className="h-9 rounded-lg border-2 border-red-600 bg-white flex items-center justify-center font-mono font-extrabold text-xs text-slate-900 tabular-nums">
                              {after.score} ({after.grade})
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
