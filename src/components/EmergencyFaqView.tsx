import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ChevronDown,
  Download,
  Loader2,
  Phone,
  ShieldAlert,
} from 'lucide-react';
import {
  ACCIDENT_CHART_PDF_URL,
  EMERGENCY_CONTACTS,
  FAQ_ITEMS,
  INCIDENT_RESPONSE_STEPS,
} from '../data/faqAndContacts';
import type { EmergencyContact, FaqItem } from '../types/safety';
import { downloadFileFromUrl } from '../utils/fileDownload';

type FaqCategory = FaqItem['category'] | '전체';

const FAQ_CATEGORIES: FaqCategory[] = [
  '전체',
  '계약·적격평가',
  '현장작업·PTW',
  '안전보건관리비',
  '중대재해·법적책임',
];

function ContactRow({
  contact,
  variant,
}: {
  contact: EmergencyContact;
  variant: 'internal' | 'ygpa' | 'external';
}) {
  const numbers =
    contact.phones && contact.phones.length > 0
      ? contact.phones
      : [contact.phone];
  const isStackBelow = numbers.length > 2;
  const isSidePair = numbers.length === 2;

  const getButtonClass = (num: string) => {
    if (variant === 'external') {
      if (num === '119') {
        return 'bg-[#F59E0B] text-slate-950 hover:bg-amber-400';
      }
      return 'bg-slate-100 text-slate-800 hover:bg-slate-200';
    }
    if (variant === 'ygpa') {
      return 'bg-sky-50 border border-sky-200 text-sky-900 hover:bg-sky-100';
    }
    return 'bg-[#EFF6FF] border border-blue-200 text-[#1E3A8A] hover:bg-blue-100';
  };

  return (
    <li
      className={
        isStackBelow
          ? 'p-4 flex flex-col gap-3'
          : 'p-4 flex items-center justify-between gap-3'
      }
    >
      <div className="min-w-0">
        <p className="text-sm font-bold text-slate-900">{contact.name}</p>
        <p className="text-xs text-slate-600 mt-0.5">{contact.role}</p>
        <p className="text-[11px] text-slate-500 mt-1">
          {contact.hours} · {contact.note}
        </p>
      </div>
      <div
        className={
          isStackBelow
            ? 'flex flex-wrap items-center gap-2'
            : isSidePair
            ? 'flex flex-col items-stretch gap-1.5 shrink-0'
            : 'shrink-0'
        }
      >
        {numbers.map((num) => (
          <a
            key={num}
            href={`tel:${num.replace(/-/g, '')}`}
            aria-label={`${contact.name} ${num} 전화 연결`}
            className={`min-h-[44px] px-3.5 rounded-xl font-mono text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 tabular-nums transition-colors ${getButtonClass(
              num
            )}`}
          >
            <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{num}</span>
          </a>
        ))}
      </div>
    </li>
  );
}

export function EmergencyFaqView() {
  const [selectedCategory, setSelectedCategory] = useState<FaqCategory>('전체');
  const [openFaqId, setOpenFaqId] = useState<string | null>(FAQ_ITEMS[0].id);
  const [downloadingChart, setDownloadingChart] = useState(false);

  const handleDownloadChart = async () => {
    if (downloadingChart) return;
    setDownloadingChart(true);
    await downloadFileFromUrl(
      ACCIDENT_CHART_PDF_URL,
      '여수광양항만공사_여수엑스포관리_사고상황관리체계도.pdf'
    );
    setDownloadingChart(false);
  };

  const yemcContacts = useMemo(
    () => EMERGENCY_CONTACTS.filter((c) => c.category === 'internal'),
    []
  );
  const ygpaContacts = useMemo(
    () => EMERGENCY_CONTACTS.filter((c) => c.category === 'ygpa'),
    []
  );
  const externalContacts = useMemo(
    () => EMERGENCY_CONTACTS.filter((c) => c.category === 'external'),
    []
  );

  const filteredFaqs = useMemo(() => {
    if (selectedCategory === '전체') return FAQ_ITEMS;
    return FAQ_ITEMS.filter((item) => item.category === selectedCategory);
  }, [selectedCategory]);

  return (
    <div className="space-y-7">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          비상연락망 및 안전 FAQ
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          여수광양항만공사(YGPA) · 여수엑스포관리(주)(YEMC) 사고 상황관리 체계와 비상연락망, 도급·공사 실무 Q&A를 확인하세요.
        </p>
      </div>

      {/* Emergency Contacts Grid */}
      <section aria-labelledby="emergency-contacts-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="emergency-contacts-heading"
            className="text-base font-bold text-slate-900"
          >
            YGPA · YEMC 비상연락망 (터치하여 바로 전화)
          </h2>
          <span className="text-xs font-semibold text-amber-800 whitespace-nowrap">
            24시간 긴급 대응
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {/* Left Column: YEMC + YGPA */}
          <div className="space-y-4">
            {/* YEMC (여수엑스포관리(주)) */}
            <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
              <div className="px-4 py-3 bg-[#1E3A8A] text-white flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold">여수엑스포관리(주) (YEMC)</h3>
                <span className="text-[11px] text-blue-200 font-medium">
                  박람회장 운영·시설안전
                </span>
              </div>
              <ul className="divide-y divide-slate-100">
                {yemcContacts.map((contact) => (
                  <ContactRow
                    key={contact.id}
                    contact={contact}
                    variant="internal"
                  />
                ))}
              </ul>
            </div>

            {/* YGPA (여수광양항만공사) */}
            <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
              <div className="px-4 py-3 bg-[#0C4A6E] text-white flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold">여수광양항만공사 (YGPA)</h3>
                <span className="text-[11px] text-sky-200 font-medium">
                  재난·사고 상황관리
                </span>
              </div>
              <ul className="divide-y divide-slate-100">
                {ygpaContacts.map((contact) => (
                  <ContactRow
                    key={contact.id}
                    contact={contact}
                    variant="ygpa"
                  />
                ))}
              </ul>
            </div>
          </div>

          {/* Right Column: External Authorities */}
          <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 bg-slate-800 text-white flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold">유관기관 및 긴급 구조 신고</h3>
              <span className="text-[11px] text-slate-300 font-medium">
                소방 · 해경 · 경찰 · 노동부
              </span>
            </div>
            <ul className="divide-y divide-slate-100">
              {externalContacts.map((contact) => (
                <ContactRow
                  key={contact.id}
                  contact={contact}
                  variant="external"
                />
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* YGPA - YEMC Accident Propagation System Diagram */}
      <section
        aria-labelledby="propagation-system-heading"
        className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h2
              id="propagation-system-heading"
              className="text-base font-bold text-slate-900"
            >
              여수광양항만공사(YGPA) - 여수엑스포관리(주)(YEMC) 재난·사고 전파 체계
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              최초 상황전파는 유·무선을 활용하고, 사건·사고 상황보고서(서식)를 활용하여 세부사항을 전파합니다.
            </p>
          </div>
          <button
            type="button"
            disabled={downloadingChart}
            onClick={() => void handleDownloadChart()}
            className="self-start sm:self-auto min-h-[40px] px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-70 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            {downloadingChart ? (
              <>
                <Loader2
                  className="w-3.5 h-3.5 shrink-0 animate-spin"
                  aria-hidden="true"
                />
                <span>저장 중...</span>
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>체계도 PDF 저장</span>
              </>
            )}
          </button>
        </div>

        {/* Structured Propagation Flow */}
        <div className="space-y-3">
          {/* Top Reporting Branches: YEMC & YGPA */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            {/* YEMC Branch */}
            <div className="rounded-xl bg-[#F8FAFC] border border-blue-200/80 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#1E3A8A]">
                  여수엑스포관리(주) (YEMC) 보고선
                </span>
                <span className="text-[11px] font-semibold text-red-700">
                  신고 및 전파
                </span>
              </div>
              <div className="flex flex-col items-center gap-1.5 text-center">
                <div className="w-full rounded-lg bg-[#1E3A8A] text-white px-3 py-2 text-xs font-bold">
                  대표이사
                </div>
                <ArrowDown
                  className="w-4 h-4 text-red-600 rotate-180"
                  aria-hidden="true"
                />
                <div className="w-full rounded-lg bg-white border-2 border-emerald-600 px-3 py-2">
                  <p className="text-xs font-bold text-slate-900">
                    시설안전부 · (야간 및 휴일) 당직실
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
                    061-659-2041, 2042 / 당직 061-659-2020
                  </p>
                </div>
              </div>
            </div>

            {/* YGPA Branch */}
            <div className="rounded-xl bg-[#F8FAFC] border border-sky-200/90 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#0C4A6E]">
                  여수광양항만공사 (YGPA) 보고선
                </span>
                <span className="text-[11px] font-semibold text-red-700">
                  연계 전파 (YEMC → YGPA)
                </span>
              </div>
              <div className="flex flex-col items-center gap-1.5 text-center">
                <div className="w-full rounded-lg bg-[#0C4A6E] text-white px-3 py-2 text-xs font-bold">
                  사장
                </div>
                <ArrowDown
                  className="w-4 h-4 text-red-600 rotate-180"
                  aria-hidden="true"
                />
                <div className="w-full grid grid-cols-2 gap-2">
                  <div className="rounded-lg bg-white border border-slate-300 px-2.5 py-1.5 text-xs font-bold text-slate-800 flex items-center justify-center">
                    재난안전실
                  </div>
                  <div className="rounded-lg bg-white border border-slate-300 px-2.5 py-1.5 text-xs font-bold text-slate-800 flex items-center justify-center">
                    여수엑스포단장
                  </div>
                </div>
                <ArrowDown
                  className="w-4 h-4 text-red-600 rotate-180"
                  aria-hidden="true"
                />
                <div className="w-full rounded-lg bg-white border-2 border-emerald-600 px-3 py-2">
                  <p className="text-xs font-bold text-slate-900">
                    해양복합운영부 · (야간 및 휴일) 당직실
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
                    061-797-4548, 4563 / 010-2985-2134 / 당직 061-797-4300
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Initial Trigger & External Agencies */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#FFFBEB] border border-amber-300 px-4 py-3 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold text-amber-800">
                  최초 인지 · 즉시 전파 출발점
                </p>
                <p className="text-sm font-bold text-slate-900 mt-0.5">
                  사고 목격자, 박람회장 방재실 등
                </p>
              </div>
              <ArrowRight
                className="w-4 h-4 text-amber-700 shrink-0 hidden md:block"
                aria-hidden="true"
              />
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3">
              <p className="text-[11px] font-bold text-slate-600">
                유관기관 신고 및 상황별 연계 전파
              </p>
              <p className="text-sm font-bold text-slate-900 mt-0.5">
                여수소방서 · 여수경찰서 · 여수해양경찰서
              </p>
            </div>
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-1 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-0.5 bg-red-600 inline-block" aria-hidden="true" />
              <span>필수 신고 및 전파: 목격자·방재실 → YEMC 시설안전부 → YGPA 해양복합운영부 및 각 기관장 보고</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-0.5 bg-sky-600 inline-block" aria-hidden="true" />
              <span>상황별 전파: 필요·상황에 따라 YGPA·YEMC ↔ 소방·경찰·해경 상호 전파</span>
            </span>
          </div>
        </div>
      </section>

      {/* 5-Step Serious Accident Initial Response */}
      <section
        aria-labelledby="incident-steps-heading"
        className="rounded-2xl bg-[#FFFBEB] border border-amber-300/90 p-4 sm:p-5 space-y-3.5"
      >
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-5 h-5 text-[#D97706] shrink-0" aria-hidden="true" />
          <h2
            id="incident-steps-heading"
            className="text-base font-bold text-amber-950"
          >
            현장 산업재해·중대재해 발생 시 5단계 초동조치
          </h2>
        </div>

        <ol className="grid grid-cols-1 md:grid-cols-5 gap-3">
          {INCIDENT_RESPONSE_STEPS.map((item) => (
            <li
              key={item.step}
              className="rounded-xl bg-white border border-amber-200 p-3.5"
            >
              <span className="inline-block font-mono text-xs font-bold text-[#D97706] tabular-nums">
                STEP {item.step}
              </span>
              <h3 className="text-sm font-bold text-slate-900 mt-1">
                {item.title}
              </h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                {item.description}
              </p>
            </li>
          ))}
        </ol>
      </section>

      {/* FAQ Section */}
      <section aria-labelledby="faq-heading" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <h2 id="faq-heading" className="text-base font-bold text-slate-900">
            자주 묻는 도급 안전보건 질문 (FAQ)
          </h2>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {FAQ_CATEGORIES.map((category) => {
              const isActive = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    isActive
                      ? 'bg-[#1E3A8A] text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 divide-y divide-slate-100 overflow-hidden">
          {filteredFaqs.map((item) => {
            const isOpen = openFaqId === item.id;
            return (
              <div key={item.id}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`faq-panel-${item.id}`}
                  onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                  className="w-full min-h-[56px] px-4 sm:px-5 py-4 text-left flex items-start justify-between gap-3 hover:bg-slate-50/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1E3A8A]"
                >
                  <div className="min-w-0">
                    <span className="text-xs font-semibold text-[#1E3A8A]">
                      {item.category}
                    </span>
                    <p className="text-sm sm:text-[15px] font-bold text-slate-900 mt-0.5 leading-snug">
                      Q. {item.question}
                    </p>
                  </div>
                  <ChevronDown
                    className={`w-5 h-5 text-slate-400 shrink-0 mt-1 transition-transform duration-150 ${
                      isOpen ? 'rotate-180 text-[#1E3A8A]' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <div
                    id={`faq-panel-${item.id}`}
                    className="px-4 sm:px-5 pb-4 pt-0 text-sm text-slate-700 leading-relaxed space-y-2"
                  >
                    <p className="rounded-xl bg-[#F8FAFC] border border-slate-200/80 p-3.5">
                      {item.answer}
                    </p>
                    <p className="text-xs font-medium text-slate-500">
                      관련 근거: {item.relatedLaw}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
