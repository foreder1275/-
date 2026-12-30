import { useEffect, useState } from 'react';
import { AlertTriangle, CloudSun } from 'lucide-react';
import type {
  SafetyAlertSeverity,
  YeosuWeatherSnapshot,
} from '../types/safetyIntel';
import { formatHeaderWeatherSummary } from '../utils/globalSearch';

interface HeaderWeatherSummaryProps {
  onOpenWeatherTab: () => void;
}

const REFRESH_INTERVAL_MS = 10 * 60 * 1000;

function getWeatherButtonClasses(severity: SafetyAlertSeverity): {
  button: string;
  statusText: string;
  icon: string;
} {
  switch (severity) {
    case 'danger':
      return {
        button:
          'bg-red-50 hover:bg-red-100/80 border-red-200 text-red-950',
        statusText: 'text-red-700 font-bold',
        icon: 'text-red-600',
      };
    case 'warning':
      return {
        button:
          'bg-orange-50 hover:bg-orange-100/80 border-orange-200 text-orange-950',
        statusText: 'text-orange-700 font-bold',
        icon: 'text-orange-600',
      };
    case 'caution':
      return {
        button:
          'bg-amber-50 hover:bg-amber-100/80 border-amber-200 text-amber-950',
        statusText: 'text-amber-800 font-bold',
        icon: 'text-amber-600',
      };
    default:
      return {
        button:
          'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700',
        statusText: 'text-emerald-700 font-semibold',
        icon: 'text-[#1E3A8A]',
      };
  }
}

export function HeaderWeatherSummary({
  onOpenWeatherTab,
}: HeaderWeatherSummaryProps) {
  const [snapshot, setSnapshot] = useState<YeosuWeatherSnapshot | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const fetchWeather = async () => {
      try {
        const res = await fetch('/api/safety-intel/weather');
        if (!res.ok) return;
        const data = (await res.json()) as YeosuWeatherSnapshot;
        if (active && data && typeof data === 'object') {
          setSnapshot(data);
        }
      } catch {
        // Silent fallback: header button still navigates cleanly to 안전정보·기상
      } finally {
        if (active) setLoading(false);
      }
    };

    void fetchWeather();
    const timer = window.setInterval(() => void fetchWeather(), REFRESH_INTERVAL_MS);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const summary = formatHeaderWeatherSummary(snapshot);

  if (loading && !summary) {
    return (
      <button
        type="button"
        onClick={onOpenWeatherTab}
        aria-label="여수 현장 기상 확인 중 · 클릭하여 안전정보·기상 이동"
        className="inline-flex items-center gap-1.5 h-8 lg:h-9 px-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-500 whitespace-nowrap shrink-0 hover:bg-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A]"
      >
        <CloudSun className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">여수 기상</span>
      </button>
    );
  }

  if (!summary) {
    return (
      <button
        type="button"
        onClick={onOpenWeatherTab}
        aria-label="여수박람회장 실시간 기상 보기"
        className="inline-flex items-center gap-1.5 h-8 lg:h-9 px-2.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A]"
      >
        <CloudSun className="w-3.5 h-3.5 text-[#1E3A8A] shrink-0" aria-hidden="true" />
        <span>여수 기상</span>
      </button>
    );
  }

  const tone = getWeatherButtonClasses(summary.severity);
  const Icon = summary.severity === 'normal' ? CloudSun : AlertTriangle;

  return (
    <button
      type="button"
      onClick={onOpenWeatherTab}
      aria-label={summary.accessibleLabel}
      title={`${summary.oneLineDesktop} — 클릭하여 안전정보·기상 상세 보기`}
      className={`inline-flex items-center gap-1.5 h-8 lg:h-9 px-2 sm:px-2.5 rounded-lg border text-[11.5px] lg:text-xs transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] ${tone.button}`}
    >
      <Icon className={`w-3.5 h-3.5 shrink-0 ${tone.icon}`} aria-hidden="true" />

      {/* Mobile compact (< sm): 여수 14.2℃ */}
      <span className="sm:hidden font-semibold tabular-nums">
        {summary.oneLineCompact}
      </span>

      {/* Tablet / Medium (sm to xl): 여수 14.2℃ · 작업 양호 */}
      <span className="hidden sm:inline-flex xl:hidden items-center gap-1.5 tabular-nums">
        <span className="font-semibold text-slate-900">
          {summary.locationShort}
          {summary.tempText ? ` ${summary.tempText}` : ''}
        </span>
        <span aria-hidden="true" className="text-slate-300">
          ·
        </span>
        <span className={tone.statusText}>{summary.statusLabel}</span>
      </span>

      {/* Desktop wide (xl+): 여수 14.2℃ · 풍속 3.4m/s · 작업 양호 */}
      <span className="hidden xl:inline-flex items-center gap-1.5 tabular-nums">
        <span className="font-semibold text-slate-900">
          {summary.locationShort}
          {summary.tempText ? ` ${summary.tempText}` : ''}
        </span>
        {summary.windText && (
          <>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="text-slate-600">풍속 {summary.windText}</span>
          </>
        )}
        <span aria-hidden="true" className="text-slate-300">
          ·
        </span>
        <span className={tone.statusText}>{summary.statusLabel}</span>
      </span>
    </button>
  );
}
