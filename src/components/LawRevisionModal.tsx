import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  FileText,
  Loader2,
  Scale,
  X,
} from 'lucide-react';
import { fetchLawRevisionDetail } from '../services/lawSyncApi';
import type { Iso45001Document } from '../types/safety';
import { registerBackModalHandler } from '../utils/backNavigation';
import {
  buildOfficialLawWebUrl,
  formatYmdDisplay,
  getMonitoredLawById,
  sanitizeLawGoKrUrl,
  type LawRevisionDetailResponse,
  type LawRevisionStatus,
} from '../utils/lawSyncLogic';

interface LawRevisionModalProps {
  doc: Iso45001Document;
  onClose: () => void;
  onOpenPdfPreview: (doc: Iso45001Document) => void;
}

function getStatusPresentation(status: LawRevisionStatus): {
  label: string;
  badgeClass: string;
} {
  switch (status) {
    case 'amended':
      return {
        label: '개정 감지',
        badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
      };
    case 'upcoming':
      return {
        label: '시행 예정',
        badgeClass: 'bg-amber-100 text-amber-900 border-amber-200',
      };
    case 'up_to_date':
      return {
        label: '현행 일치',
        badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      };
    case 'error':
      return {
        label: '조회 지연',
        badgeClass: 'bg-slate-200 text-slate-700 border-slate-300',
      };
    case 'unconfigured':
    default:
      return {
        label: '연동 대기',
        badgeClass: 'bg-indigo-100 text-indigo-900 border-indigo-200',
      };
  }
}

export function LawRevisionModal({
  doc,
  onClose,
  onOpenPdfPreview,
}: LawRevisionModalProps) {
  const [detail, setDetail] = useState<LawRevisionDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    const unregisterBack = registerBackModalHandler(onClose);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      unregisterBack();
    };
  }, [onClose]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadDetail() {
      setLoading(true);
      try {
        const result = await fetchLawRevisionDetail(doc.id, controller.signal);
        if (active) {
          setDetail(result.data);
          setLoading(false);
        }
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadDetail();
    return () => {
      active = false;
      controller.abort();
    };
  }, [doc.id]);

  const monitored = getMonitoredLawById(doc.id);
  const fallbackWebUrl =
    monitored?.officialWebUrl ?? buildOfficialLawWebUrl('law', doc.title);
  const safeOfficialUrl = sanitizeLawGoKrUrl(
    detail?.officialWebUrl,
    fallbackWebUrl
  );
  const status = detail?.status ?? 'unconfigured';
  const statusInfo = getStatusPresentation(status);
  const scopes = detail?.contractScopes ?? monitored?.contractScopes ?? [];
  const relevanceNote =
    detail?.contractRelevanceNote ?? monitored?.contractRelevanceNote ?? '';
  const hasLocalPdf = Boolean(doc.fileUrl && doc.downloadFileName);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="law-revision-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-2xl max-h-[90vh] bg-white rounded-t-3xl md:rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-bold text-indigo-800">
                <Scale className="w-3.5 h-3.5" aria-hidden="true" />
                <span>법제처 개정 비교 · {doc.revision}</span>
              </span>
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${statusInfo.badgeClass}`}
              >
                {statusInfo.label}
              </span>
            </div>
            <h2
              id="law-revision-modal-title"
              className="text-base sm:text-lg font-bold text-slate-900 leading-snug"
            >
              {doc.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="개정 비교 창 닫기"
            className="min-w-[44px] min-h-[44px] -mr-2 -mt-1 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2.5 text-slate-600">
              <Loader2
                className="w-6 h-6 text-[#1E3A8A] animate-spin"
                aria-hidden="true"
              />
              <p className="text-xs sm:text-sm font-semibold">
                법제처 최신 개정 현황을 확인하고 있습니다...
              </p>
            </div>
          ) : (
            <>
              {/* Contract Scope Summary */}
              {relevanceNote && (
                <div className="rounded-xl bg-indigo-50/70 border border-indigo-200/80 p-3.5 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-bold text-indigo-950">
                      매뉴얼 적용 범위
                    </span>
                    {scopes.map((scope) => (
                      <span
                        key={scope}
                        className="text-[11px] font-semibold text-indigo-900 bg-white border border-indigo-200 px-2 py-0.5 rounded-md"
                      >
                        {scope}
                      </span>
                    ))}
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {relevanceNote}
                  </p>
                </div>
              )}

              {/* Baseline vs Remote Comparison */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* App Registered Baseline */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2">
                  <p className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <FileText
                      className="w-3.5 h-3.5 text-slate-500"
                      aria-hidden="true"
                    />
                    <span>{hasLocalPdf ? '앱 등록 PDF 기준' : '매뉴얼 등록 기준'}</span>
                  </p>
                  <dl className="space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-slate-500">공포·고시번호</dt>
                      <dd className="font-semibold text-slate-900 tabular-nums">
                        {doc.docCode}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-slate-500">시행일자</dt>
                      <dd className="font-semibold text-slate-900 tabular-nums">
                        {doc.revisedDate}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-slate-500">
                        {hasLocalPdf ? '등록 분량' : '원문 연동'}
                      </dt>
                      <dd className="font-semibold text-slate-900 tabular-nums">
                        {hasLocalPdf
                          ? `PDF ${doc.pageCount}페이지`
                          : '법제처 Open API 실시간'}
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* Law.go.kr Live Status */}
                <div
                  className={`rounded-xl border p-3.5 space-y-2 ${
                    status === 'amended'
                      ? 'bg-rose-50/70 border-rose-200'
                      : status === 'upcoming'
                        ? 'bg-amber-50/70 border-amber-200'
                        : status === 'up_to_date'
                          ? 'bg-emerald-50/70 border-emerald-200'
                          : 'bg-white border-indigo-200'
                  }`}
                >
                  <p className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    {status === 'up_to_date' ? (
                      <CheckCircle2
                        className="w-3.5 h-3.5 text-emerald-700"
                        aria-hidden="true"
                      />
                    ) : status === 'amended' || status === 'upcoming' ? (
                      <AlertTriangle
                        className="w-3.5 h-3.5 text-rose-700"
                        aria-hidden="true"
                      />
                    ) : (
                      <Clock
                        className="w-3.5 h-3.5 text-indigo-700"
                        aria-hidden="true"
                      />
                    )}
                    <span>법제처 최신 현황</span>
                  </p>

                  {detail?.configured && detail.remote ? (
                    <dl className="space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-slate-500">최신 공포번호</dt>
                        <dd className="font-semibold text-slate-900 tabular-nums">
                          {detail.remote.promulgationNo
                            ? `제${detail.remote.promulgationNo}호`
                            : '-'}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-slate-500">시행일자</dt>
                        <dd className="font-semibold text-slate-900 tabular-nums">
                          {formatYmdDisplay(detail.remote.effectiveDate)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-slate-500">제·개정 구분</dt>
                        <dd className="font-semibold text-slate-900">
                          {detail.remote.revisionType ?? '-'}
                          {detail.remote.enforcementState
                            ? ` · ${detail.remote.enforcementState}`
                            : ''}
                        </dd>
                      </div>
                      {detail.remote.department && (
                        <div className="flex items-center justify-between gap-2">
                          <dt className="text-slate-500">소관 기관</dt>
                          <dd className="font-semibold text-slate-900 truncate">
                            {detail.remote.department}
                          </dd>
                        </div>
                      )}
                    </dl>
                  ) : (
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {detail?.configured
                        ? detail.errorMessage ||
                          '법제처 응답을 확인하지 못했습니다. 아래 국가법령정보센터 원문에서 직접 확인해 주세요.'
                        : '법제처 Open API 인증키(OC)를 서버에 설정하면 최신 공포번호·시행일·개정 이유 및 신·구법 비교가 이 영역에 자동 표시됩니다.'}
                    </p>
                  )}
                </div>
              </div>

              {/* Impact Alert when Amended or Upcoming */}
              {(status === 'amended' || status === 'upcoming') && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-xs text-rose-900 space-y-1">
                  <p className="font-bold">
                    안전보건 통합관리시스템 기준 검토 권장
                  </p>
                  <p className="leading-relaxed">
                    {detail?.statusMessage} — 도급·용역·건설공사 필수 서류 기준,
                    표준 양식 또는 사규 반영이 필요한지 확인하고,{' '}
                    {hasLocalPdf
                      ? '시행일에 맞춰 등록 PDF를 갱신해 주세요.'
                      : '시행일에 맞춰 매뉴얼 기준과 서류 양식을 갱신해 주세요.'}
                  </p>
                </div>
              )}

              {/* Revision Reason / Summary / Old & New */}
              {detail?.revisionReason && (
                <div className="rounded-xl border border-slate-200 p-3.5 space-y-1.5">
                  <h3 className="text-xs font-bold text-slate-900">
                    제·개정 이유
                  </h3>
                  <p className="text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                    {detail.revisionReason}
                  </p>
                </div>
              )}

              {detail?.revisionSummary && (
                <div className="rounded-xl border border-slate-200 p-3.5 space-y-1.5">
                  <h3 className="text-xs font-bold text-slate-900">
                    개정문 요약
                  </h3>
                  <p className="text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                    {detail.revisionSummary}
                  </p>
                </div>
              )}

              {detail?.oldAndNewSummary && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 space-y-1.5">
                  <h3 className="text-xs font-bold text-amber-950">
                    신·구법 주요 변경 발췌
                  </h3>
                  <p className="text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                    {detail.oldAndNewSummary}
                  </p>
                </div>
              )}

              {detail?.keyArticles && detail.keyArticles.length > 0 && (
                <div className="rounded-xl border border-slate-200 p-3.5 space-y-2">
                  <h3 className="text-xs font-bold text-slate-900">
                    도급·안전보건 관련 주요 조문 발췌
                  </h3>
                  <ul className="space-y-2">
                    {detail.keyArticles.map((art, index) => (
                      <li
                        key={`${art.articleNo}-${index}`}
                        className="rounded-lg bg-slate-50 border border-slate-200/80 p-2.5 text-xs space-y-0.5"
                      >
                        <p className="font-bold text-slate-900">
                          {art.articleNo} ({art.articleTitle})
                        </p>
                        <p className="text-slate-700 leading-relaxed">
                          {art.excerpt}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Registered Key Highlights */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-1.5">
                <h3 className="text-xs font-bold text-slate-800">
                  등록 문서 주요 수록 내용
                </h3>
                <ul className="space-y-1 text-xs text-slate-700">
                  {doc.highlights.map((item, idx) => (
                    <li key={idx} className="leading-relaxed">
                      · {item}
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2 pb-safe shrink-0">
          {hasLocalPdf && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenPdfPreview(doc);
              }}
              className="min-h-[42px] px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>등록 PDF 보기</span>
            </button>
          )}

          <div className="flex items-center gap-2 ml-auto">
            <a
              href={safeOfficialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[42px] px-4 rounded-xl bg-[#1E3A8A] hover:bg-[#1E40AF] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>국가법령정보센터 원문</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-3.5 rounded-xl bg-slate-100 text-slate-700 text-xs sm:text-sm font-semibold hover:bg-slate-200 whitespace-nowrap"
            >
              닫기
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
