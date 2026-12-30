import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CloudRain,
  CloudSun,
  Info,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Thermometer,
  Wind,
} from 'lucide-react';
import type {
  SafetyAlertSeverity,
  YeosuWeatherSnapshot,
} from '../types/safetyIntel';

function getSeverityStyles(severity: SafetyAlertSeverity): {
  bannerClass: string;
  badgeClass: string;
  badgeLabel: string;
} {
  switch (severity) {
    case 'danger':
      return {
        bannerClass: 'bg-red-50 border-red-200 text-red-950',
        badgeClass: 'bg-red-600 text-white',
        badgeLabel: '위험 · 중지 검토',
      };
    case 'warning':
      return {
        bannerClass: 'bg-orange-50 border-orange-200 text-orange-950',
        badgeClass: 'bg-orange-600 text-white',
        badgeLabel: '경고 · 조치 필요',
      };
    case 'caution':
      return {
        bannerClass: 'bg-amber-50 border-amber-200 text-amber-950',
        badgeClass: 'bg-amber-500 text-slate-950',
        badgeLabel: '주의',
      };
    default:
      return {
        bannerClass: 'bg-emerald-50 border-emerald-200 text-emerald-950',
        badgeClass: 'bg-emerald-700 text-white',
        badgeLabel: '양호',
      };
  }
}

export function YeosuWeatherSafetyPanel() {
  const [snapshot, setSnapshot] = useState<YeosuWeatherSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadWeather = useCallback(async (forceRefresh = false) => {
    if (forceRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const res = await fetch(
        forceRefresh
          ? '/api/safety-intel/weather?refresh=1'
          : '/api/safety-intel/weather'
      );
      if (!res.ok) {
        throw new Error('여수 현장 기상 정보를 불러오지 못했습니다.');
      }
      const data = (await res.json()) as YeosuWeatherSnapshot;
      setSnapshot(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : '여수 현장 기상 정보를 불러오는 중 오류가 발생했습니다.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadWeather(false);
  }, [loadWeather]);

  if (loading && !snapshot) {
    return (
      <div className="rounded-2xl bg-white border border-slate-200 p-10 flex flex-col items-center justify-center gap-3 text-slate-600">
        <Loader2 className="w-6 h-6 text-[#1E3A8A] animate-spin" aria-hidden="true" />
        <p className="text-sm font-semibold">
          여수 박람회장 실시간 기상·대기 환경을 조회하는 중입니다...
        </p>
      </div>
    );
  }

  if (error && !snapshot) {
    return (
      <div
        role="alert"
        className="rounded-2xl bg-red-50 border border-red-200 p-6 space-y-3"
      >
        <p className="text-sm font-bold text-red-900">{error}</p>
        <button
          type="button"
          onClick={() => void loadWeather(true)}
          className="min-h-[42px] px-4 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-bold inline-flex items-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>다시 시도</span>
        </button>
      </div>
    );
  }

  if (!snapshot) return null;

  const overallStyle = getSeverityStyles(snapshot.overallSeverity);

  return (
    <div className="space-y-4">
      {/* Header Summary Card */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`px-2 py-0.5 rounded text-[11px] font-bold ${overallStyle.badgeClass}`}
              >
                현장 경보: {overallStyle.badgeLabel}
              </span>
              <span className="text-xs font-semibold text-slate-500">
                {snapshot.sourceLabel}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 mt-1.5">
              {snapshot.locationName} 실시간 기상 · 작업환경
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
              관측 시각: {snapshot.observedAt.replace('T', ' ')} · 측정 기준:{' '}
              {snapshot.airStationName}
            </p>
          </div>

          <button
            type="button"
            disabled={refreshing}
            onClick={() => void loadWeather(true)}
            className="self-start sm:self-auto min-h-[44px] px-4 rounded-xl bg-[#EFF6FF] hover:bg-blue-100 border border-blue-200 text-[#1E3A8A] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 disabled:opacity-60 whitespace-nowrap transition-colors"
          >
            <RefreshCw
              className={`w-4 h-4 shrink-0 ${refreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{refreshing ? '갱신 중...' : '실시간 새로고침'}</span>
          </button>
        </div>

        {/* 4 Key Telemetry Tiles */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5 space-y-1">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>기온 · 체감온도</span>
              <Thermometer className="w-4 h-4 text-[#1E3A8A]" aria-hidden="true" />
            </div>
            <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {snapshot.temperatureC !== null ? `${snapshot.temperatureC}°C` : '-'}
            </p>
            <p className="text-xs text-slate-600 tabular-nums">
              체감{' '}
              <strong className="font-bold text-slate-800">
                {snapshot.apparentTemperatureC !== null
                  ? `${snapshot.apparentTemperatureC}°C`
                  : '-'}
              </strong>{' '}
              · {snapshot.weatherLabel}
            </p>
          </div>

          <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5 space-y-1">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>풍속 · 돌풍</span>
              <Wind className="w-4 h-4 text-[#1E3A8A]" aria-hidden="true" />
            </div>
            <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {snapshot.windSpeedMs !== null ? `${snapshot.windSpeedMs} m/s` : '-'}
            </p>
            <p className="text-xs text-slate-600 tabular-nums">
              {snapshot.windGustMs !== null
                ? `최대 돌풍 ${snapshot.windGustMs} m/s`
                : '고소·크레인 중지 기준 10m/s'}
            </p>
          </div>

          <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5 space-y-1">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>강수 · 습도</span>
              <CloudRain className="w-4 h-4 text-[#1E3A8A]" aria-hidden="true" />
            </div>
            <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {snapshot.precipitationMm !== null
                ? `${snapshot.precipitationMm} mm`
                : '0 mm'}
            </p>
            <p className="text-xs text-slate-600 tabular-nums">
              습도{' '}
              <strong className="font-bold text-slate-800">
                {snapshot.humidityPct !== null ? `${snapshot.humidityPct}%` : '-'}
              </strong>
              {snapshot.uvIndex !== null ? ` · 자외선 ${snapshot.uvIndex}` : ''}
            </p>
          </div>

          <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5 space-y-1">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>미세먼지 · 초미세</span>
              <CloudSun className="w-4 h-4 text-[#1E3A8A]" aria-hidden="true" />
            </div>
            <p className="text-2xl font-bold text-slate-900">
              {snapshot.airGradeLabel}
            </p>
            <p className="text-xs text-slate-600 font-mono tabular-nums">
              PM10 {snapshot.pm10 ?? '-'} / PM2.5 {snapshot.pm25 ?? '-'} ㎍/㎥
            </p>
          </div>
        </div>
      </section>

      {/* Active Field Safety Alerts */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-5 h-5 text-[#1E3A8A] shrink-0" aria-hidden="true" />
          <h3 className="text-base font-bold text-slate-900">
            여수 현장 작업안전 경보 · 행동요령
          </h3>
        </div>

        <div className="space-y-2.5">
          {snapshot.alerts.map((alert) => {
            const style = getSeverityStyles(alert.severity);
            return (
              <div
                key={alert.id}
                className={`rounded-xl border p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 ${style.bannerClass}`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  {alert.severity === 'normal' ? (
                    <CheckCircle2
                      className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  ) : (
                    <AlertTriangle
                      className="w-5 h-5 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  )}
                  <div className="space-y-1 min-w-0">
                    <p className="text-sm font-bold leading-snug">
                      {alert.title}
                    </p>
                    <p className="text-xs sm:text-[13px] opacity-90 leading-relaxed">
                      {alert.actionGuide}
                    </p>
                  </div>
                </div>
                <span className="self-start shrink-0 px-2.5 py-1 rounded-lg bg-white/80 border border-current/15 text-xs font-bold font-mono tabular-nums whitespace-nowrap">
                  {alert.metricLabel}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Statutory Threshold Reference Table */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-3">
        <h3 className="text-sm sm:text-base font-bold text-slate-900">
          현장 기상·대기 작업중지 및 보호조치 기준표
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-[13px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                <th className="py-2.5 px-3 font-bold whitespace-nowrap">구분</th>
                <th className="py-2.5 px-3 font-bold whitespace-nowrap">발령 기준</th>
                <th className="py-2.5 px-3 font-bold">현장 필수 조치사항</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              <tr>
                <td className="py-2.5 px-3 font-bold text-slate-900 whitespace-nowrap">
                  폭염 (체감온도)
                </td>
                <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                  31℃ / 33℃ / 35℃+
                </td>
                <td className="py-2.5 px-3">
                  물·그늘·휴식(매시간 10~15분) 부여, 35℃ 이상 14~17시 옥외작업 중지
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-bold text-slate-900 whitespace-nowrap">
                  강풍 (풍속)
                </td>
                <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                  순간풍속 10 m/s+
                </td>
                <td className="py-2.5 px-3">
                  고소작업대·비계·타워크레인·외벽·잠수작업 즉시 중지 (안전보건규칙 제37조·제383조)
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-bold text-slate-900 whitespace-nowrap">
                  강우 (호우)
                </td>
                <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                  시간당 10 mm+
                </td>
                <td className="py-2.5 px-3">
                  옥외 전기·용접·고소작업 및 집수정·배수로 침수 위험 작업 중지
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-bold text-slate-900 whitespace-nowrap">
                  미세먼지
                </td>
                <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                  PM10 81+ / PM2.5 36+
                </td>
                <td className="py-2.5 px-3">
                  옥외 작업자 KF80·KF94 방진·보건용 마스크 지급 및 민감군 작업 조정
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {!snapshot.officialKeyConfigured && (
          <div className="rounded-xl bg-[#EFF6FF] border border-blue-200 px-3.5 py-2.5 flex items-start gap-2 text-xs text-slate-700">
            <Info className="w-4 h-4 text-[#1E3A8A] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              현재 여수 박람회장 좌표의 실시간 기상·미세먼지를 관측 중입니다. 서버 환경변수에
              공공데이터포털 인증키(<code>DATA_GO_KR_API_KEY</code>)를 등록하면 기상청 기상특보 및
              에어코리아 여수 공식 측정소로 자동 전환됩니다.
            </span>
          </div>
        )}
      </section>
    </div>
  );
}
