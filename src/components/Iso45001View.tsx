import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Loader2,
  Scale,
  Search,
  X,
} from 'lucide-react';
import {
  filterIso45001Documents,
  ISO45001_DOCUMENTS,
  ISO45001_LEVELS,
} from '../data/iso45001';
import { fetchLawSyncStatus } from '../services/lawSyncApi';
import type { Iso45001Document, Iso45001Level } from '../types/safety';
import { downloadFileFromUrl } from '../utils/fileDownload';
import {
  buildOfficialLawWebUrl,
  getMonitoredLawById,
  sanitizeLawGoKrUrl,
  type LawRevisionStatus,
  type LawSyncItem,
  type LawSyncStatusResponse,
} from '../utils/lawSyncLogic';
import { LawRevisionModal } from './LawRevisionModal';
import { LawSyncPanel } from './LawSyncPanel';
import { PdfPreviewModal } from './PdfPreviewModal';

const LEVEL_THEME: Record<
  Iso45001Level,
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
  law: {
    card: 'bg-indigo-50/90 border-indigo-200',
    dot: 'bg-indigo-700',
    labelText: 'text-indigo-950',
    metaText: 'text-indigo-800/80',
    iconText: 'text-indigo-700',
    listBox: 'bg-white/85 border-indigo-200/70',
    divider: 'border-indigo-200/60',
    previewBtn:
      'text-slate-700 bg-white border border-indigo-200/90 hover:bg-indigo-100/60',
    filterIdle:
      'bg-indigo-50 text-indigo-900 border border-indigo-200 hover:bg-indigo-100',
    filterActive: 'bg-indigo-700 text-white border border-indigo-700',
  },
  regulation: {
    card: 'bg-rose-50/90 border-rose-200',
    dot: 'bg-rose-700',
    labelText: 'text-rose-950',
    metaText: 'text-rose-800/80',
    iconText: 'text-rose-700',
    listBox: 'bg-white/85 border-rose-200/70',
    divider: 'border-rose-200/60',
    previewBtn:
      'text-slate-700 bg-white border border-rose-200/90 hover:bg-rose-100/60',
    filterIdle:
      'bg-rose-50 text-rose-900 border border-rose-200 hover:bg-rose-100',
    filterActive: 'bg-rose-700 text-white border border-rose-700',
  },
  manual: {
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
  procedure: {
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
  guide: {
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

function getLawCardStatusMeta(status: LawRevisionStatus): {
  label: string;
  className: string;
} {
  switch (status) {
    case 'amended':
      return {
        label: '개정 감지',
        className: 'bg-rose-100 text-rose-800 border-rose-200',
      };
    case 'upcoming':
      return {
        label: '시행 예정',
        className: 'bg-amber-100 text-amber-900 border-amber-200',
      };
    case 'up_to_date':
      return {
        label: '현행 일치',
        className: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      };
    case 'error':
      return {
        label: '조회 지연',
        className: 'bg-slate-200 text-slate-700 border-slate-300',
      };
    case 'unconfigured':
    default:
      return {
        label: '연동 대기',
        className: 'bg-white/90 text-indigo-800 border-indigo-200',
      };
  }
}

export function Iso45001View() {
  const [query, setQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<Iso45001Level | 'all'>('all');
  const [onlyChangedLaws, setOnlyChangedLaws] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<Iso45001Document | null>(null);
  const [revisionDoc, setRevisionDoc] = useState<Iso45001Document | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadFeedback, setDownloadFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [lawSyncStatus, setLawSyncStatus] =
    useState<LawSyncStatusResponse | null>(null);
  const [lawSyncLoading, setLawSyncLoading] = useState(true);
  const [lawSyncRefreshing, setLawSyncRefreshing] = useState(false);
  const [lawSyncOffline, setLawSyncOffline] = useState(false);

  const loadLawSyncStatus = useCallback(
    async (forceRefresh: boolean, signal?: AbortSignal) => {
      if (forceRefresh) {
        setLawSyncRefreshing(true);
      } else {
        setLawSyncLoading(true);
      }

      try {
        const result = await fetchLawSyncStatus(forceRefresh, signal);
        setLawSyncStatus(result.data);
        setLawSyncOffline(result.offline);
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      } finally {
        if (!signal?.aborted) {
          setLawSyncLoading(false);
          setLawSyncRefreshing(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadLawSyncStatus(false, controller.signal);
    return () => controller.abort();
  }, [loadLawSyncStatus]);

  const lawSyncById = useMemo(() => {
    const map: Record<string, LawSyncItem> = {};
    if (lawSyncStatus?.items) {
      for (const item of lawSyncStatus.items) {
        map[item.lawId] = item;
      }
    }
    return map;
  }, [lawSyncStatus]);

  const handleDownloadDoc = async (doc: Iso45001Document) => {
    if (downloadingId || !doc.fileUrl || !doc.downloadFileName) return;
    setDownloadingId(doc.id);
    setDownloadFeedback(null);
    const result = await downloadFileFromUrl(doc.fileUrl, doc.downloadFileName);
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
          '문서 다운로드에 실패했습니다. 잠시 후 다시 시도해 주세요.',
      });
    }
  };

  const filteredDocs = useMemo(() => {
    const base = filterIso45001Documents(ISO45001_DOCUMENTS, {
      query,
      level: levelFilter,
    });
    if (!onlyChangedLaws) return base;
    return base.filter((doc) => {
      if (doc.level !== 'law') return false;
      const syncItem = lawSyncById[doc.id];
      return syncItem?.status === 'amended' || syncItem?.status === 'upcoming';
    });
  }, [query, levelFilter, onlyChangedLaws, lawSyncById]);

  const levelMetaMap = useMemo(
    () =>
      ISO45001_LEVELS.reduce(
        (acc, level) => {
          acc[level.id] = level;
          return acc;
        },
        {} as Record<Iso45001Level, (typeof ISO45001_LEVELS)[number]>
      ),
    []
  );

  const lawDocsCount = useMemo(
    () => ISO45001_DOCUMENTS.filter((d) => d.level === 'law').length,
    []
  );

  const hasFilters =
    query.trim() !== '' || levelFilter !== 'all' || onlyChangedLaws;
  const showLawSyncPanel = levelFilter === 'all' || levelFilter === 'law';

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          법령·사규·안전보건경영시스템
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          안전·보건 관계 법령·고시·자치조례는 법제처 원문과 최신 개정 현황으로 바로 확인하고, 여수엑스포관리(주) 안전보건 사규 및 KS Q ISO 45001:2018 매뉴얼(M)·절차서(P)·지침서(G)는 미리보기하거나 기기에 내려받을 수 있습니다.
        </p>
      </div>

      {/* Search & Level Filter */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
        <div className="relative">
          <label htmlFor="iso45001-search-input" className="sr-only">
            법령명, 문서번호 또는 문서명 검색
          </label>
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="iso45001-search-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="법령명·문서번호·문서명 검색 (예: 중대재해처벌법, 산안법, 건설기술 진흥법, 산안비, 시설물, 위험물, 사규, M-01)"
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
            onClick={() => {
              setLevelFilter('all');
            }}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors border ${
              levelFilter === 'all'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
            }`}
          >
            전체 문서 ({ISO45001_DOCUMENTS.length})
          </button>
          {ISO45001_LEVELS.map((level) => {
            const count = ISO45001_DOCUMENTS.filter(
              (d) => d.level === level.id
            ).length;
            const isActive = levelFilter === level.id;
            const theme = LEVEL_THEME[level.id];
            return (
              <button
                key={level.id}
                type="button"
                onClick={() => {
                  setLevelFilter(level.id);
                  if (level.id !== 'law') {
                    setOnlyChangedLaws(false);
                  }
                }}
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
                  {level.codePrefix
                    ? `${level.shortLabel} (${level.codePrefix}) · ${count}`
                    : `${level.shortLabel} · ${count}`}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 법제처 국가법령정보센터 개정 감지 패널 */}
      {showLawSyncPanel && (
        <LawSyncPanel
          syncStatus={lawSyncStatus}
          loading={lawSyncLoading}
          refreshing={lawSyncRefreshing}
          offline={lawSyncOffline}
          onlyChangedFilter={onlyChangedLaws}
          onToggleOnlyChanged={() => {
            setOnlyChangedLaws((prev) => {
              const next = !prev;
              if (next) setLevelFilter('law');
              return next;
            });
          }}
          onRefresh={() => void loadLawSyncStatus(true)}
        />
      )}

      {/* Result Count */}
      <div className="flex items-center justify-between text-xs text-slate-500 px-1">
        <span className="tabular-nums">
          등록된 법령·사규·안전보건경영시스템 문서{' '}
          <strong className="text-slate-900">{filteredDocs.length}</strong>건
        </span>
        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setLevelFilter('all');
              setOnlyChangedLaws(false);
            }}
            className="font-semibold text-[#1E3A8A] hover:underline"
          >
            필터 해제
          </button>
        )}
      </div>

      {/* Document Cards */}
      {filteredDocs.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-2">
          <p className="text-sm font-bold text-slate-900">
            해당 조건에 등록된 문서가 없습니다.
          </p>
          <p className="text-xs text-slate-500">
            다른 문서 구분(법령·사규·매뉴얼·절차서·지침서)이나 검색어로 다시 확인해 보세요.
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setLevelFilter('all');
                setOnlyChangedLaws(false);
              }}
              className="mt-2 min-h-[44px] px-4 rounded-xl text-xs font-bold bg-[#1E3A8A] text-white hover:bg-[#1E40AF]"
            >
              전체 문서 보기
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredDocs.map((doc) => {
            const theme = LEVEL_THEME[doc.level];
            const meta = levelMetaMap[doc.level];
            const syncItem = doc.level === 'law' ? lawSyncById[doc.id] : undefined;
            const monitored = doc.level === 'law' ? getMonitoredLawById(doc.id) : null;
            const lawStatusMeta =
              doc.level === 'law'
                ? getLawCardStatusMeta(syncItem?.status ?? 'unconfigured')
                : null;
            const contractScopes =
              syncItem?.contractScopes ?? monitored?.contractScopes ?? [];
            const hasLocalPdf = Boolean(doc.fileUrl && doc.downloadFileName);
            const safeOfficialUrl =
              doc.level === 'law'
                ? sanitizeLawGoKrUrl(
                    syncItem?.officialWebUrl,
                    monitored?.officialWebUrl ??
                      buildOfficialLawWebUrl('law', doc.title)
                  )
                : '';

            return (
              <article
                key={doc.id}
                data-iso-level={doc.level}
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
                      <span>
                        {doc.level === 'law'
                          ? `법령 · ${doc.revision}`
                          : doc.level === 'regulation'
                            ? '사규 · 안전보건 규정'
                            : `${meta.levelNumber} · ${meta.shortLabel}`}
                      </span>
                    </span>
                    <span
                      className={`font-mono font-semibold tabular-nums whitespace-nowrap shrink-0 ${theme.metaText}`}
                    >
                      {doc.level === 'law'
                        ? hasLocalPdf
                          ? `${doc.docCode} · ${doc.pageCount}p`
                          : `${doc.docCode} · 법제처 연동`
                        : `${doc.revision} · ${doc.pageCount}p`}
                    </span>
                  </div>

                  {/* Law Revision Status & Contract Scope Strip */}
                  {doc.level === 'law' && lawStatusMeta && (
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${lawStatusMeta.className}`}
                        >
                          {lawStatusMeta.label}
                        </span>
                        {contractScopes.length > 0 && (
                          <span className="text-[11px] font-medium text-indigo-900/80">
                            적용: {contractScopes.join('·')}
                          </span>
                        )}
                      </div>
                      {syncItem &&
                        (syncItem.status === 'amended' ||
                          syncItem.status === 'upcoming') && (
                          <p
                            className={`text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border leading-snug ${
                              syncItem.status === 'amended'
                                ? 'bg-rose-50 text-rose-800 border-rose-200'
                                : 'bg-amber-50 text-amber-900 border-amber-200'
                            }`}
                          >
                            {syncItem.statusMessage}
                          </p>
                        )}
                    </div>
                  )}

                  {/* Title & Revision Info */}
                  <div>
                    <h2 className="text-base font-bold text-slate-900 leading-snug flex items-start gap-2">
                      <FileText
                        className={`w-5 h-5 shrink-0 mt-0.5 ${theme.iconText}`}
                        aria-hidden="true"
                      />
                      <span>
                        {doc.level === 'law'
                          ? doc.title
                          : doc.level === 'regulation'
                            ? `${doc.docCode} · ${doc.title}`
                            : `${doc.docCode}. ${doc.title}`}
                      </span>
                    </h2>
                    <p className="text-[11px] font-medium text-slate-500 mt-1 tabular-nums">
                      {doc.level === 'law'
                        ? `시행일자 ${doc.revisedDate}`
                        : `개정일자 ${doc.revisedDate}`}
                    </p>
                    <p className="text-xs sm:text-[13px] text-slate-700 mt-2 leading-relaxed">
                      {doc.description}
                    </p>
                  </div>

                  {/* Highlights Box */}
                  <div className={`rounded-xl border p-3 ${theme.listBox}`}>
                    <p className="text-[11px] font-bold text-slate-500 mb-1.5">
                      주요 수록 내용
                    </p>
                    <ul className="space-y-1 text-xs text-slate-700">
                      {doc.highlights.map((item, idx) => (
                        <li key={idx} className="leading-snug">
                          · {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Action Buttons */}
                <div
                  className={`pt-2.5 border-t ${theme.divider} ${
                    doc.level === 'law'
                      ? hasLocalPdf
                        ? 'grid grid-cols-3 gap-1.5'
                        : 'grid grid-cols-2 gap-2'
                      : 'flex items-center gap-2'
                  }`}
                >
                  {doc.level === 'law' && (
                    <button
                      type="button"
                      onClick={() => setRevisionDoc(doc)}
                      aria-label={
                        hasLocalPdf
                          ? `${doc.title} 법제처 개정 비교 및 원문 확인`
                          : `${doc.title} 법제처 개정 비교 및 조문 확인`
                      }
                      className="min-h-[44px] px-2.5 rounded-xl text-xs font-bold text-indigo-950 bg-white border border-indigo-300 hover:bg-indigo-100/70 transition-colors inline-flex items-center justify-center gap-1 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A]"
                    >
                      <Scale className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{hasLocalPdf ? '개정·원문' : '개정·조문'}</span>
                    </button>
                  )}

                  {doc.level === 'law' && !hasLocalPdf ? (
                    <a
                      href={safeOfficialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${doc.title} 국가법령정보센터 원문 열기`}
                      className="min-h-[44px] px-2.5 rounded-xl text-xs font-bold text-white bg-[#1E3A8A] hover:bg-[#1E40AF] active:scale-[0.99] transition-all inline-flex items-center justify-center gap-1 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-[#1E3A8A]"
                    >
                      <span>법제처 원문</span>
                      <ExternalLink
                        className="w-3.5 h-3.5 shrink-0"
                        aria-hidden="true"
                      />
                    </a>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setPreviewDoc(doc)}
                        aria-label={`${doc.docCode} ${doc.title} 미리보기`}
                        className={`min-h-[44px] rounded-xl font-semibold transition-colors inline-flex items-center justify-center whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] ${
                          doc.level === 'law'
                            ? 'px-2 text-xs gap-1'
                            : 'px-3.5 text-xs sm:text-sm gap-1.5 shrink-0'
                        } ${theme.previewBtn}`}
                      >
                        <Eye
                          className={
                            doc.level === 'law'
                              ? 'w-3.5 h-3.5 shrink-0'
                              : 'w-4 h-4 shrink-0'
                          }
                          aria-hidden="true"
                        />
                        <span>미리보기</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDownloadDoc(doc)}
                        disabled={downloadingId === doc.id}
                        aria-label={`${doc.docCode} ${doc.title} 다운로드`}
                        className={`min-h-[44px] rounded-xl font-bold text-white bg-[#1E3A8A] hover:bg-[#1E40AF] active:scale-[0.99] disabled:opacity-70 transition-all inline-flex items-center justify-center whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-[#1E3A8A] ${
                          doc.level === 'law'
                            ? 'px-2 text-xs gap-1'
                            : 'flex-1 px-3.5 text-xs sm:text-sm gap-1.5'
                        }`}
                      >
                        {downloadingId === doc.id ? (
                          <>
                            <Loader2
                              className={
                                doc.level === 'law'
                                  ? 'w-3.5 h-3.5 shrink-0 animate-spin'
                                  : 'w-4 h-4 shrink-0 animate-spin'
                              }
                              aria-hidden="true"
                            />
                            <span>저장 중...</span>
                          </>
                        ) : (
                          <>
                            <Download
                              className={
                                doc.level === 'law'
                                  ? 'w-3.5 h-3.5 shrink-0'
                                  : 'w-4 h-4 shrink-0'
                              }
                              aria-hidden="true"
                            />
                            <span>다운로드</span>
                          </>
                        )}
                      </button>
                    </>
                  )}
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
        안내: 본 메뉴에는 안전·보건 관계 법령 {lawDocsCount}종(법률·시행령·시행규칙·고시·자치조례 전체 법제처 원문 실시간 연동), 여수엑스포관리(주) 안전보건 사규(규정 제30·31·69호) 및 안전보건경영시스템(KS Q ISO 45001:2018) 매뉴얼(M-01), 절차서(P-01~P-15), 지침서(G-01~G-26) 전체 {ISO45001_DOCUMENTS.length}종이 게시되어 있습니다.
      </p>

      {/* Law Revision Comparison Modal */}
      {revisionDoc && (
        <LawRevisionModal
          doc={revisionDoc}
          onClose={() => setRevisionDoc(null)}
          onOpenPdfPreview={(doc) => setPreviewDoc(doc)}
        />
      )}

      {/* In-App Canvas PDF Preview Modal */}
      {previewDoc && previewDoc.fileUrl && previewDoc.downloadFileName && (
        <PdfPreviewModal
          form={{
            title:
              previewDoc.level === 'law'
                ? previewDoc.title
                : previewDoc.level === 'regulation'
                  ? `${previewDoc.docCode} · ${previewDoc.title}`
                  : `${previewDoc.docCode}. ${previewDoc.title}`,
            fileType: 'PDF',
            pageCount: previewDoc.pageCount ?? 1,
            fileUrl: previewDoc.fileUrl,
            downloadFileName: previewDoc.downloadFileName,
          }}
          stageLabel={
            previewDoc.level === 'law'
              ? `법령 · ${previewDoc.docCode}`
              : previewDoc.level === 'regulation'
                ? `사규 · ${previewDoc.revision}`
                : `${levelMetaMap[previewDoc.level].levelNumber} ${levelMetaMap[previewDoc.level].shortLabel} · ${previewDoc.revision}`
          }
          onClose={() => setPreviewDoc(null)}
        />
      )}
    </div>
  );
}
