import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Loader2,
  Search,
  X,
} from 'lucide-react';
import { STAGES } from '../data/documents';
import { filterFormTemplates, FORM_TEMPLATES } from '../data/forms';
import type { FormTemplate, StageId } from '../types/safety';
import { downloadFileFromUrl } from '../utils/fileDownload';
import { PdfPreviewModal } from './PdfPreviewModal';

const STAGE_THEME: Record<
  StageId,
  {
    card: string;
    dot: string;
    labelText: string;
    metaText: string;
    iconText: string;
    listBox: string;
    divider: string;
    previewBtn: string;
    filterIdle: string;
    filterActive: string;
  }
> = {
  pre_contract: {
    card: 'bg-blue-50/90 border-blue-200',
    dot: 'bg-[#1E3A8A]',
    labelText: 'text-[#1E3A8A]',
    metaText: 'text-[#1E3A8A]/80',
    iconText: 'text-[#1E3A8A]',
    listBox: 'bg-white/85 border-blue-200/70',
    divider: 'border-blue-200/60',
    previewBtn:
      'text-slate-700 bg-white border border-blue-200/90 hover:bg-blue-100/60',
    filterIdle:
      'bg-blue-50 text-[#1E3A8A] border border-blue-200 hover:bg-blue-100',
    filterActive: 'bg-[#1E3A8A] text-white border border-[#1E3A8A]',
  },
  pre_work: {
    card: 'bg-amber-50/90 border-amber-200',
    dot: 'bg-amber-600',
    labelText: 'text-amber-900',
    metaText: 'text-amber-800/80',
    iconText: 'text-amber-700',
    listBox: 'bg-white/85 border-amber-200/70',
    divider: 'border-amber-200/60',
    previewBtn:
      'text-slate-700 bg-white border border-amber-200/90 hover:bg-amber-100/60',
    filterIdle:
      'bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100',
    filterActive: 'bg-amber-600 text-white border border-amber-600',
  },
  during_work: {
    card: 'bg-emerald-50/90 border-emerald-200',
    dot: 'bg-emerald-600',
    labelText: 'text-emerald-900',
    metaText: 'text-emerald-800/80',
    iconText: 'text-emerald-700',
    listBox: 'bg-white/85 border-emerald-200/70',
    divider: 'border-emerald-200/60',
    previewBtn:
      'text-slate-700 bg-white border border-emerald-200/90 hover:bg-emerald-100/60',
    filterIdle:
      'bg-emerald-50 text-emerald-900 border border-emerald-200 hover:bg-emerald-100',
    filterActive: 'bg-emerald-700 text-white border border-emerald-700',
  },
};

export function FormsDownloadView() {
  const [query, setQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<StageId | 'all'>('all');
  const [previewForm, setPreviewForm] = useState<FormTemplate | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadFeedback, setDownloadFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const handleDownloadForm = async (form: FormTemplate) => {
    if (downloadingId) return;
    setDownloadingId(form.id);
    setDownloadFeedback(null);
    const result = await downloadFileFromUrl(
      form.fileUrl,
      form.downloadFileName
    );
    setDownloadingId(null);

    if (result.ok) {
      if (!result.cancelled) {
        setDownloadFeedback({
          type: 'success',
          message:
            result.method === 'android-native'
              ? `기기 다운로드 폴더에 저장되었습니다: ${result.fileName}`
              : `다운로드를 시작했습니다: ${result.fileName}`,
        });
        window.setTimeout(() => {
          setDownloadFeedback((prev) =>
            prev?.message.includes(result.fileName) ? null : prev
          );
        }, 4000);
      }
    } else {
      setDownloadFeedback({
        type: 'error',
        message:
          result.errorMessage ||
          '양식 다운로드에 실패했습니다. 잠시 후 다시 시도해 주세요.',
      });
    }
  };

  const filteredForms = useMemo(
    () =>
      filterFormTemplates(FORM_TEMPLATES, {
        query,
        stage: stageFilter,
      }),
    [query, stageFilter]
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

  const hasFilters = query.trim() !== '' || stageFilter !== 'all';

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          안전보건 양식 다운로드
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          여수엑스포관리(주) 도급·용역·공사 현장 실무에 바로 사용하는 표준 서식을
          미리보기하거나 기기에 내려받을 수 있습니다.
        </p>
      </div>

      {/* Search & Stage Filter */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
        <div className="relative">
          <label htmlFor="forms-search-input" className="sr-only">
            양식명 또는 키워드 검색
          </label>
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="forms-search-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="양식명 검색 (예: 평가표, 계획서, 서약서, 계약특수조건, 작업허가서, TBM)"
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
            전체 양식 ({FORM_TEMPLATES.length})
          </button>
          {STAGES.map((stage) => {
            const count = FORM_TEMPLATES.filter(
              (f) => f.stage === stage.id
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
      </section>

      {/* Result Count */}
      <div className="flex items-center justify-between text-xs text-slate-500 px-1">
        <span className="tabular-nums">
          등록된 표준 양식{' '}
          <strong className="text-slate-900">{filteredForms.length}</strong>건
        </span>
        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setStageFilter('all');
            }}
            className="font-semibold text-[#1E3A8A] hover:underline"
          >
            필터 해제
          </button>
        )}
      </div>

      {/* Form Cards */}
      {filteredForms.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-2">
          <p className="text-sm font-bold text-slate-900">
            해당 조건에 등록된 양식이 없습니다.
          </p>
          <p className="text-xs text-slate-500">
            다른 단계나 검색어로 확인해 보세요. 추가 서식은 순차적으로 등록됩니다.
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setStageFilter('all');
              }}
              className="mt-2 min-h-[44px] px-4 rounded-xl text-xs font-bold bg-[#1E3A8A] text-white hover:bg-[#1E40AF]"
            >
              전체 양식 보기
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredForms.map((form) => {
            const theme = STAGE_THEME[form.stage];
            return (
              <article
                key={form.id}
                data-stage={form.stage}
                className={`rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-4 transition-colors ${theme.card}`}
              >
                <div className="space-y-3">
                  {/* Quiet Metadata Header */}
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span
                      className={`font-bold inline-flex items-center gap-1.5 ${theme.labelText}`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${theme.dot}`}
                        aria-hidden="true"
                      />
                      <span>{stageLabelMap[form.stage]}</span>
                    </span>
                    <span
                      className={`font-mono font-semibold tabular-nums whitespace-nowrap shrink-0 ${theme.metaText}`}
                    >
                      {form.fileType}
                      {form.pageCount ? ` · ${form.pageCount}p` : ''}
                    </span>
                  </div>

                  {/* Title & Description */}
                  <div>
                    <h2 className="text-base font-bold text-slate-900 leading-snug flex items-start gap-2">
                      <FileText
                        className={`w-5 h-5 shrink-0 mt-0.5 ${theme.iconText}`}
                        aria-hidden="true"
                      />
                      <span>{form.title}</span>
                    </h2>
                    <p className="text-xs sm:text-[13px] text-slate-700 mt-2 leading-relaxed">
                      {form.description}
                    </p>
                  </div>

                  {/* Included Sheets List */}
                  <div className={`rounded-xl border p-3 ${theme.listBox}`}>
                    <p className="text-[11px] font-bold text-slate-500 mb-1.5">
                      수록 양식 ({form.includedForms.length}종)
                    </p>
                    <ul className="space-y-1 text-xs text-slate-700">
                      {form.includedForms.map((sheet, idx) => (
                        <li key={idx} className="leading-snug">
                          · {sheet}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Action Buttons */}
                <div
                  className={`pt-2.5 border-t flex items-center gap-2 ${theme.divider}`}
                >
                  <button
                    type="button"
                    onClick={() => setPreviewForm(form)}
                    aria-label={`${form.title} 미리보기`}
                    className={`min-h-[44px] px-3.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] ${theme.previewBtn}`}
                  >
                    <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>미리보기</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDownloadForm(form)}
                    disabled={downloadingId === form.id}
                    aria-label={`${form.title} 다운로드`}
                    className="flex-1 min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-bold text-white bg-[#1E3A8A] hover:bg-[#1E40AF] active:scale-[0.99] disabled:opacity-70 transition-all inline-flex items-center justify-center gap-1.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-[#1E3A8A]"
                  >
                    {downloadingId === form.id ? (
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
                        <span>양식 다운로드</span>
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Download Feedback Toast */}
      {downloadFeedback && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-40 max-w-[92vw] sm:max-w-md px-4 py-3 rounded-xl shadow-lg border text-xs sm:text-sm font-semibold flex items-center gap-2 ${
            downloadFeedback.type === 'success'
              ? 'bg-slate-900 text-white border-slate-700'
              : 'bg-red-950 text-white border-red-800'
          }`}
        >
          <CheckCircle2
            className={`w-4 h-4 shrink-0 ${
              downloadFeedback.type === 'success'
                ? 'text-emerald-400'
                : 'text-amber-300'
            }`}
            aria-hidden="true"
          />
          <span className="truncate">{downloadFeedback.message}</span>
          <button
            type="button"
            onClick={() => setDownloadFeedback(null)}
            aria-label="알림 닫기"
            className="ml-1 p-1 text-slate-300 hover:text-white shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Guidance Note */}
      <p className="text-xs text-slate-500 px-1">
        안내: 본 양식함의 모든 서식은 여수엑스포관리(주) 표준 양식이며, 미리보기에서 전체 페이지를 확인하거나 기기로 내려받아 활용할 수 있습니다.
      </p>

      {/* In-App Canvas PDF Preview Modal */}
      {previewForm && (
        <PdfPreviewModal
          form={previewForm}
          stageLabel={stageLabelMap[previewForm.stage]}
          onClose={() => setPreviewForm(null)}
        />
      )}
    </div>
  );
}
