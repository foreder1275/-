import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  RefreshCw,
  Scale,
  WifiOff,
} from 'lucide-react';
import {
  MONITORED_LAWS,
  type LawSyncStatusResponse,
} from '../utils/lawSyncLogic';

interface LawSyncPanelProps {
  syncStatus: LawSyncStatusResponse | null;
  loading: boolean;
  refreshing: boolean;
  offline: boolean;
  onlyChangedFilter: boolean;
  onToggleOnlyChanged: () => void;
  onRefresh: () => void;
}

function formatSyncTime(iso: string | undefined): string {
  if (!iso) return '-';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('ko-KR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function LawSyncPanel({
  syncStatus,
  loading,
  refreshing,
  offline,
  onlyChangedFilter,
  onToggleOnlyChanged,
  onRefresh,
}: LawSyncPanelProps) {
  const configured = Boolean(syncStatus?.configured);
  const summary = syncStatus?.summary ?? {
    total: MONITORED_LAWS.length,
    upToDate: 0,
    amended: 0,
    upcoming: 0,
    unconfigured: MONITORED_LAWS.length,
    error: 0,
  };
  const changedCount = summary.amended + summary.upcoming;

  return (
    <section
      aria-label="법제처 국가법령정보센터 개정 감지 현황"
      className="rounded-2xl bg-white border border-indigo-200/90 shadow-xs overflow-hidden"
    >
      {/* Header Row */}
      <div className="px-4 sm:px-5 py-3.5 bg-gradient-to-r from-[#1E3A8A]/5 via-indigo-50/70 to-slate-50 border-b border-indigo-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-indigo-700 text-white flex items-center justify-center shrink-0 mt-0.5">
            <Scale className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                법제처 국가법령정보센터 개정 감지
              </h2>
              {loading ? (
                <span className="text-[11px] font-semibold text-slate-500">
                  확인 중...
                </span>
              ) : offline ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded-md">
                  <WifiOff className="w-3 h-3" aria-hidden="true" />
                  오프라인 기준 모드
                </span>
              ) : configured ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 bg-emerald-100/80 px-2 py-0.5 rounded-md">
                  <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                  법제처 서버 연동 활성
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-900 bg-indigo-100/90 px-2 py-0.5 rounded-md">
                  <Clock className="w-3 h-3" aria-hidden="true" />
                  연동 준비 완료 (인증키 대기)
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
              도급·용역·건설공사·위험물 관계 법령 {summary.total}종의 공포번호·시행일을 매뉴얼 기준과 실시간 비교합니다.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing || loading}
          className="min-h-[42px] px-3.5 rounded-xl bg-white border border-indigo-200 hover:bg-indigo-50 text-indigo-950 text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A]"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 shrink-0 ${refreshing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{refreshing ? '조회 중...' : '최신 개정 확인'}</span>
        </button>
      </div>

      {/* Metrics Strip */}
      <div className="px-4 sm:px-5 py-3.5 space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2.5">
            <p className="text-[11px] font-medium text-slate-500">
              감지 대상 법령
            </p>
            <p className="text-base sm:text-lg font-bold text-slate-900 tabular-nums mt-0.5">
              {summary.total}
              <span className="text-xs font-semibold text-slate-500 ml-0.5">
                종
              </span>
            </p>
          </div>

          <div
            className={`rounded-xl border px-3 py-2.5 ${
              summary.amended > 0
                ? 'bg-rose-50 border-rose-200'
                : 'bg-slate-50 border-slate-200/80'
            }`}
          >
            <p
              className={`text-[11px] font-medium ${
                summary.amended > 0 ? 'text-rose-700' : 'text-slate-500'
              }`}
            >
              개정 감지
            </p>
            <p
              className={`text-base sm:text-lg font-bold tabular-nums mt-0.5 ${
                summary.amended > 0 ? 'text-rose-700' : 'text-slate-900'
              }`}
            >
              {configured ? (
                <>
                  {summary.amended}
                  <span className="text-xs font-semibold opacity-75 ml-0.5">
                    건
                  </span>
                </>
              ) : (
                <span className="text-xs font-semibold text-slate-400">
                  대기
                </span>
              )}
            </p>
          </div>

          <div
            className={`rounded-xl border px-3 py-2.5 ${
              summary.upcoming > 0
                ? 'bg-amber-50 border-amber-200'
                : 'bg-slate-50 border-slate-200/80'
            }`}
          >
            <p
              className={`text-[11px] font-medium ${
                summary.upcoming > 0 ? 'text-amber-800' : 'text-slate-500'
              }`}
            >
              시행 예정
            </p>
            <p
              className={`text-base sm:text-lg font-bold tabular-nums mt-0.5 ${
                summary.upcoming > 0 ? 'text-amber-800' : 'text-slate-900'
              }`}
            >
              {configured ? (
                <>
                  {summary.upcoming}
                  <span className="text-xs font-semibold opacity-75 ml-0.5">
                    건
                  </span>
                </>
              ) : (
                <span className="text-xs font-semibold text-slate-400">
                  대기
                </span>
              )}
            </p>
          </div>

          <div
            className={`rounded-xl border px-3 py-2.5 ${
              configured && summary.upToDate > 0
                ? 'bg-emerald-50 border-emerald-200'
                : 'bg-slate-50 border-slate-200/80'
            }`}
          >
            <p
              className={`text-[11px] font-medium ${
                configured && summary.upToDate > 0
                  ? 'text-emerald-800'
                  : 'text-slate-500'
              }`}
            >
              현행 일치
            </p>
            <p
              className={`text-base sm:text-lg font-bold tabular-nums mt-0.5 ${
                configured && summary.upToDate > 0
                  ? 'text-emerald-800'
                  : 'text-slate-900'
              }`}
            >
              {configured ? (
                <>
                  {summary.upToDate}
                  <span className="text-xs font-semibold opacity-75 ml-0.5">
                    건
                  </span>
                </>
              ) : (
                <span className="text-xs font-semibold text-slate-400">
                  대기
                </span>
              )}
            </p>
          </div>
        </div>

        {/* Status Note / Action Filter */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-1 text-xs">
          {!configured ? (
            <p className="text-slate-600 leading-relaxed">
              {syncStatus?.setupMessage ??
                '법제처 Open API 인증키(OC)를 서버에 설정하면 개정 공포 및 시행예정 법령이 자동 감지됩니다. 각 법령 카드의 [개정·조문] 또는 [법제처 원문] 버튼에서 국가법령정보센터 현행 원문을 바로 확인할 수 있습니다.'}
            </p>
          ) : changedCount > 0 ? (
            <div className="flex items-center gap-1.5 text-rose-800 font-semibold">
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                앱 등록 기준과 다른 개정·시행예정 법령 {changedCount}건이 감지되었습니다.
              </span>
            </div>
          ) : (
            <p className="text-slate-600">
              최종 확인:{' '}
              <span className="font-semibold text-slate-800 tabular-nums">
                {formatSyncTime(syncStatus?.syncedAt)}
              </span>
              {syncStatus?.cached ? ' (서버 캐시 기준)' : ''}
            </p>
          )}

          {configured && changedCount > 0 && (
            <button
              type="button"
              onClick={onToggleOnlyChanged}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 border transition-colors ${
                onlyChangedFilter
                  ? 'bg-rose-700 text-white border-rose-700'
                  : 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
              }`}
            >
              {onlyChangedFilter
                ? `개정·시행예정만 보는 중 (${changedCount}건)`
                : `개정·시행예정만 보기 (${changedCount}건)`}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
