import { ArrowDown, ArrowLeftRight, Map, Phone } from 'lucide-react';

interface AccidentPropagationChartProps {
  onOpenPdfPreview: () => void;
}

export function AccidentPropagationChart({
  onOpenPdfPreview,
}: AccidentPropagationChartProps) {
  return (
    <div className="space-y-4">
      {/* Tier 1: 최고 지휘부 */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-slate-900 text-white text-[11px] font-bold tracking-wide">
            최고 지휘부
          </span>
          <span className="text-[11px] font-medium text-slate-500">
            중대사고 즉각 보고 · 최종 의사결정
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {/* YGPA 최고 지휘부 */}
          <div className="rounded-xl bg-white border border-sky-200 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#0C4A6E]">
                YGPA (여수광양항만공사)
              </span>
              <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                대표 061-797-4300
              </span>
            </div>
            <div className="rounded-lg bg-[#0C4A6E] text-white px-3 py-2 text-center">
              <p className="text-xs font-bold">사장 (최관호)</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-center">
                <p className="text-xs font-bold text-slate-900">재난안전실장</p>
                <p className="text-[11px] text-slate-600 mt-0.5 font-mono tabular-nums">
                  권석록 · 061-797-4480
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-center">
                <p className="text-xs font-bold text-slate-900">
                  여수엑스포해양복합사업단장
                </p>
                <p className="text-[11px] text-slate-600 mt-0.5 font-mono tabular-nums">
                  이병홍 · 061-797-4570
                </p>
              </div>
            </div>
          </div>

          {/* YEMC 최고 지휘부 */}
          <div className="rounded-xl bg-white border border-emerald-200 p-3 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-emerald-900">
                YEMC (여수엑스포관리(주))
              </span>
              <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                대표 061-659-2000
              </span>
            </div>
            <div className="flex-1 rounded-lg bg-emerald-800 text-white px-3 py-4 flex flex-col items-center justify-center text-center">
              <p className="text-sm font-bold">대표이사</p>
              <p className="text-xs text-emerald-100 mt-1 font-mono tabular-nums">
                김우석 · 061-659-2000
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Connector between Tier 1 & Tier 2 */}
      <div className="flex items-center justify-center gap-6 text-[11px] font-semibold text-red-700">
        <span className="inline-flex items-center gap-1">
          <ArrowDown className="w-3.5 h-3.5 rotate-180" aria-hidden="true" />
          <span>YGPA 지휘부 보고</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <ArrowDown className="w-3.5 h-3.5 rotate-180" aria-hidden="true" />
          <span>YEMC 대표이사 보고</span>
        </span>
      </div>

      {/* Tier 2: 상황 총괄 (컨트롤타워 · 당직) */}
      <div className="rounded-xl border border-teal-200/90 bg-teal-50/40 p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-teal-800 text-white text-[11px] font-bold tracking-wide">
            상황 총괄 (컨트롤타워 · 당직)
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-50 border border-red-200 text-[11px] font-bold text-red-700">
            <ArrowLeftRight className="w-3 h-3" aria-hidden="true" />
            <span>YEMC ↔ YGPA 상호 즉시 전파</span>
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-stretch">
          {/* YGPA 해양복합운영부 */}
          <div className="rounded-xl bg-white border-2 border-[#0C4A6E]/80 p-3.5 flex flex-col justify-center gap-3">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <p className="text-sm font-bold text-[#0C4A6E]">
                YGPA 해양복합운영부
              </p>
              <span className="text-[11px] font-bold text-[#0C4A6E] bg-sky-50 border border-sky-200 px-2 py-0.5 rounded">
                YGPA 1차 상황전파 창구
              </span>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">
              부장 윤승재 · 안전담당 손우현 — 박람회장 운영 총괄 및 YGPA 지휘부(사업단장·재난안전실장·사장)·유관기관 협조 전파
            </p>
            <div className="space-y-1.5 text-xs font-mono text-slate-700 tabular-nums border-t border-slate-100 pt-2.5">
              <p>주간 061-797-4540 (010-7374-6163)</p>
              <p className="font-bold text-[#0C4A6E]">
                1차 창구 061-797-4548, 4563 (010-2985-2134)
              </p>
              <p className="text-slate-600">당직실(야간·휴일) 061-797-4300</p>
            </div>
          </div>

          {/* YEMC 시설안전부 + 사업운영부/당직 */}
          <div className="space-y-2">
            <div className="rounded-xl bg-white border-2 border-teal-700 p-3">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <p className="text-sm font-bold text-teal-900">YEMC 시설안전부</p>
                <span className="text-[11px] font-bold text-sky-800 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded">
                  평시 2차 보고 · 주간 총괄
                </span>
              </div>
              <p className="text-xs text-slate-700 mt-1">
                부장 김태영 · 안전보건관리 파트장 명준영 · 안전보건담당 이정현
              </p>
              <p className="text-xs font-mono text-slate-700 mt-1 tabular-nums">
                주간 061-659-2041(010-9717-7896), 2042(010-8775-7474)
              </p>
            </div>

            <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold text-sky-800">
              <ArrowDown className="w-3.5 h-3.5 rotate-180" aria-hidden="true" />
              <span>평시 2차 보고 (사업운영부 → 시설안전부 공유)</span>
            </div>

            <div className="rounded-xl bg-white border-2 border-blue-700 p-3">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <p className="text-sm font-bold text-[#1E3A8A]">
                  YEMC 사업운영부 / (야간·휴일) 당직
                </p>
                <span className="text-[11px] font-bold text-blue-800 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                  평시 1차 보고 · 야간 컨트롤타워
                </span>
              </div>
              <p className="text-xs text-slate-700 mt-1">
                부장 유양규 · 시설관리 파트장 고준석 · 담당 박준태·박동휘
              </p>
              <p className="text-xs font-mono text-slate-700 mt-1 tabular-nums">
                주간 061-659-2081(010-8260-2840), 2082(010-4756-3156), 2083(010-7285-1324) | 당직 2020
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Dual Route Callout between Tier 2 & Tier 3 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-lg border border-sky-200 bg-sky-50/70 px-3 py-2 flex items-center gap-2 text-sky-950">
          <ArrowDown className="w-4 h-4 rotate-180 text-sky-700 shrink-0" aria-hidden="true" />
          <span>
            <strong className="font-bold">평시 1차 보고:</strong> 방재실 → 사업운영부 → 시설안전부 → 해양복합운영부 (및 방재실 → 해양복합운영부)
          </span>
        </div>
        <div className="rounded-lg border border-dashed border-red-400 bg-red-50/80 px-3 py-2 flex items-center gap-2 text-red-950">
          <ArrowDown className="w-4 h-4 rotate-180 text-red-600 shrink-0" aria-hidden="true" />
          <span>
            <strong className="font-bold">중대사고 시 직보:</strong> 사업운영부 · 시설안전부 · 당직 동시 직보 (119·112 우선 신고 병행)
          </span>
        </div>
      </div>

      {/* Tier 3: 현장 인지 · 초동 대응 · 24시간 통합 관제 */}
      <div className="rounded-xl border-2 border-amber-400 bg-[#FFFBEB] p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <span className="inline-flex items-center px-2 py-0.5 rounded bg-amber-700 text-white text-[11px] font-bold">
            현장 인지 · 초동 대응 · 24시간 통합 관제
          </span>
          <p className="text-sm sm:text-base font-bold text-slate-900">
            박람회장 방재실 (24시간 상주)
          </p>
          <p className="text-xs text-slate-700">
            CCTV 관제 · 경보 확인 · 현장 출동 지령 · 평시 일괄 보고
          </p>
        </div>
        <a
          href="tel:0616592054"
          aria-label="박람회장 방재실 061-659-2054 전화 연결"
          className="min-h-[44px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-mono text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 tabular-nums transition-colors"
        >
          <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>061-659-2054</span>
        </a>
      </div>

      {/* Tier 4: 현장 수급사 3개사 / 관계사 / 최초 발견자·입주사 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* 수급사 3개사 */}
        <div className="lg:col-span-6 rounded-xl border border-blue-200 bg-blue-50/40 overflow-hidden">
          <div className="px-3.5 py-2 bg-[#2563EB] text-white text-xs font-bold">
            수급사 3개사
          </div>
          <div className="p-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-center">
            <div className="rounded-lg bg-white border border-blue-100 p-2.5">
              <p className="text-[11px] font-semibold text-blue-700">시설관리</p>
              <p className="text-xs font-bold text-slate-900 mt-0.5">흥안실업(주)</p>
              <p className="text-[11px] text-slate-600 mt-1">임병수 소장</p>
              <p className="text-[11px] font-mono text-slate-600 tabular-nums">
                061-659-2051
              </p>
              <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                010-9750-8741
              </p>
            </div>
            <div className="rounded-lg bg-white border border-blue-100 p-2.5">
              <p className="text-[11px] font-semibold text-blue-700">환경관리</p>
              <p className="text-xs font-bold text-slate-900 mt-0.5">(주)사람과기술</p>
              <p className="text-[11px] text-slate-600 mt-1">고영암 소장</p>
              <p className="text-[11px] font-mono text-slate-600 tabular-nums">
                061-659-2079
              </p>
              <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                010-2624-7213
              </p>
            </div>
            <div className="rounded-lg bg-white border border-blue-100 p-2.5">
              <p className="text-[11px] font-semibold text-blue-700">안전순찰</p>
              <p className="text-xs font-bold text-slate-900 mt-0.5">(주)신성CNS</p>
              <p className="text-[11px] text-slate-600 mt-1">유환국 팀장</p>
              <p className="text-[11px] font-mono text-slate-600 tabular-nums">
                061-659-2099
              </p>
              <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                010-4900-8323
              </p>
            </div>
          </div>
        </div>

        {/* 관계사 */}
        <div className="lg:col-span-3 rounded-xl border border-purple-200 bg-purple-50/40 overflow-hidden flex flex-col">
          <div className="px-3.5 py-2 bg-purple-700 text-white text-xs font-bold">
            관계사
          </div>
          <div className="p-3 flex-1 flex flex-col justify-center text-center">
            <p className="text-[11px] font-semibold text-purple-700">주차운영관리</p>
            <p className="text-xs font-bold text-slate-900 mt-0.5">카카오모빌리티</p>
            <p className="text-[11px] text-slate-600 mt-1">이광영 팀장 · 010-4177-6255</p>
            <p className="text-[11px] font-mono text-slate-600 mt-0.5 tabular-nums">
              상황실 659-2098 · 야간 659-2078
            </p>
          </div>
        </div>

        {/* 최초 발견자·입주사 */}
        <div className="lg:col-span-3 rounded-xl border border-slate-300 bg-slate-50 overflow-hidden flex flex-col">
          <div className="px-3.5 py-2 bg-slate-700 text-white text-xs font-bold">
            최초 발견자 · 입주사
          </div>
          <div className="p-3 flex-1 flex flex-col justify-center text-center">
            <p className="text-xs font-bold text-slate-900">
              사고 목격자 (YGPA·YEMC 직원 등)
            </p>
            <p className="text-[11px] text-slate-600 mt-1">
              입주사 · 직영시설
            </p>
            <p className="text-[11px] font-semibold text-red-700 mt-1">
              인명·화재 시 119 우선 신고 · 방재실(659-2054) 즉시 통보
            </p>
          </div>
        </div>
      </div>

      {/* Tier 5: 긴급출동 및 유관기관 (5개 기관) */}
      <div className="rounded-xl border border-red-200 bg-red-50/40 overflow-hidden">
        <div className="px-3.5 py-2 bg-red-700 text-white flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold">긴급출동 및 유관기관 (5개 기관)</span>
          <span className="text-[11px] text-red-100">
            인명·화재·해상사고 긴급 신고 (119 · 112) 및 상황별 기관 전파
          </span>
        </div>
        <div className="p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-center">
          <div className="rounded-lg bg-white border border-red-200 p-2.5">
            <p className="text-xs font-bold text-red-800">여수소방서 (119)</p>
            <p className="text-[11px] font-mono text-slate-700 mt-1 tabular-nums">
              상황실 061-680-0900
            </p>
            <p className="text-[11px] font-mono text-slate-500 tabular-nums">
              만덕 061-680-0931, 0932
            </p>
          </div>
          <div className="rounded-lg bg-white border border-red-200 p-2.5">
            <p className="text-xs font-bold text-red-800">여수경찰서 (112)</p>
            <p className="text-[11px] font-mono text-slate-700 mt-1 tabular-nums">
              상황실 061-660-8329
            </p>
            <p className="text-[11px] font-mono text-slate-500 tabular-nums">
              중앙파출소 061-663-0112
            </p>
          </div>
          <div className="rounded-lg bg-white border border-red-200 p-2.5">
            <p className="text-xs font-bold text-red-800">여수해양경찰서 (119)</p>
            <p className="text-[11px] font-mono text-slate-700 mt-1 tabular-nums">
              종합 061-840-2442
            </p>
            <p className="text-[11px] font-mono text-slate-500 tabular-nums">
              당직 061-840-2000, 2600
            </p>
          </div>
          <div className="rounded-lg bg-white border border-slate-200 p-2.5">
            <p className="text-xs font-bold text-slate-900">여수시청</p>
            <p className="text-[11px] font-mono text-slate-700 mt-1 tabular-nums">
              대표 1899-2012
            </p>
            <p className="text-[11px] font-mono text-slate-500 tabular-nums">
              재난안전 061-659-4949
            </p>
          </div>
          <div className="rounded-lg bg-white border border-slate-200 p-2.5">
            <p className="text-xs font-bold text-slate-900">여수지방해양수산청</p>
            <p className="text-[11px] font-mono text-slate-700 mt-1 tabular-nums">
              당직실 061-650-6026
            </p>
            <p className="text-[11px] text-slate-500">항만·해양시설 협조</p>
          </div>
        </div>
      </div>

      {/* 범례 + 조감도 바로가기 */}
      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-slate-700">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-0.5 bg-red-600 inline-block shrink-0" aria-hidden="true" />
            <span>
              <strong>평시 신고·전파:</strong> ①방재실 → 사업운영부 → 시설안전부 → 해양복합운영부 및 ②방재실 → 해양복합운영부
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-4 border-t-2 border-dashed border-red-600 inline-block shrink-0"
              aria-hidden="true"
            />
            <span>
              <strong>중대사고 시 직보:</strong> 사업·시설·당직 동시 보고
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-0.5 bg-sky-600 inline-block shrink-0" aria-hidden="true" />
            <span>
              <strong>상황별 유관기관 전파:</strong> 사고 규모·유형별 협조·지원 전파
            </span>
          </span>
        </div>
        <button
          type="button"
          onClick={onOpenPdfPreview}
          className="self-start md:self-auto min-h-[38px] px-3 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-xs font-bold text-[#1E3A8A] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <Map className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>여수박람회장 조감도·원본 보기</span>
        </button>
      </div>
    </div>
  );
}
