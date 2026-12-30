import { useState } from 'react';
import { BarChart3, BookMarked, CloudSun } from 'lucide-react';
import { AccidentStatsAndCasesPanel } from './AccidentStatsAndCasesPanel';
import { KoshaSmartLawSearchPanel } from './KoshaSmartLawSearchPanel';
import { YeosuWeatherSafetyPanel } from './YeosuWeatherSafetyPanel';

type IntelSubTab = 'weather' | 'stats_cases' | 'kosha_law';

export function SafetyIntelView() {
  const [subTab, setSubTab] = useState<IntelSubTab>('weather');

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="space-y-1">
        <p className="text-xs font-semibold text-[#1E3A8A]">
          실시간 공공데이터 API 연동 센터
        </p>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          안전정보 · 여수 기상 · 산재통계
        </h1>
        <p className="text-sm text-slate-600">
          여수 박람회장 실시간 기상·작업환경 경보, KOSIS·안전보건공단 산재통계 및 국내 재해사례,
          안전보건법령 및 코샤가이드(KOSHA GUIDE) 검색을 한 곳에서 조회합니다.
        </p>
      </div>

      {/* 3-Tab Switcher */}
      <div
        role="tablist"
        aria-label="안전보건 정보 카테고리"
        className="rounded-2xl bg-white border border-slate-200 p-1.5 grid grid-cols-1 sm:grid-cols-3 gap-1.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'weather'}
          onClick={() => setSubTab('weather')}
          className={`min-h-[46px] px-3.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors ${
            subTab === 'weather'
              ? 'bg-[#1E3A8A] text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <CloudSun className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>여수 현장 기상·경보</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'stats_cases'}
          onClick={() => setSubTab('stats_cases')}
          className={`min-h-[46px] px-3.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors ${
            subTab === 'stats_cases'
              ? 'bg-[#1E3A8A] text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>산재 통계 · 재해사례</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'kosha_law'}
          onClick={() => setSubTab('kosha_law')}
          className={`min-h-[46px] px-3.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors ${
            subTab === 'kosha_law'
              ? 'bg-[#1E3A8A] text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <BookMarked className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>안전보건법령 및 코샤가이드 검색</span>
        </button>
      </div>

      {/* Active Panel */}
      {subTab === 'weather' && <YeosuWeatherSafetyPanel />}
      {subTab === 'stats_cases' && <AccidentStatsAndCasesPanel />}
      {subTab === 'kosha_law' && <KoshaSmartLawSearchPanel />}
    </div>
  );
}
