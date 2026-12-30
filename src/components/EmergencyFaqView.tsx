import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  ChevronDown,
  ClipboardList,
  Download,
  Eye,
  Loader2,
  Lock,
  Phone,
  Search,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import {
  ACCIDENT_CHART_PAGE_COUNT,
  ACCIDENT_CHART_PDF_FILENAME,
  ACCIDENT_CHART_PDF_URL,
  AGENCY_CONTACTS,
  COMMAND_CONTACTS,
  CONTRACTOR_CONTACTS,
  EMERGENCY_CONFIDENTIALITY_NOTICE,
  EMERGENCY_ROLE_DUTIES,
  FAQ_ITEMS,
  INCIDENT_PROCEDURE_MATRIX,
  INITIAL_REPORT_CHECKLIST,
  STATUTORY_SUPPORT_CONTACTS,
  TENANT_FACILITY_CONTACTS,
} from '../data/faqAndContacts';
import type { FaqItem } from '../types/safety';
import { downloadFileFromUrl } from '../utils/fileDownload';
import { AccidentPropagationChart } from './AccidentPropagationChart';
import { PdfPreviewModal } from './PdfPreviewModal';

type FaqCategory = FaqItem['category'] | '전체';
type DirectoryFilter =
  | '전체'
  | 'YEMC'
  | 'YGPA'
  | '수급사·관계사'
  | '유관기관'
  | '직영·입주시설';

const FAQ_CATEGORIES: FaqCategory[] = [
  '전체',
  '계약·적격평가',
  '현장작업·PTW',
  '안전보건관리비',
  '중대재해·법적책임',
];

const DIRECTORY_FILTERS: DirectoryFilter[] = [
  '전체',
  'YEMC',
  'YGPA',
  '수급사·관계사',
  '유관기관',
  '직영·입주시설',
];

function TelButton({
  number,
  label,
  ariaTarget,
  tone = 'office',
}: {
  number: string;
  label?: string;
  ariaTarget: string;
  tone?: 'office' | 'mobile' | 'urgent' | 'ygpa' | 'control';
}) {
  const toneClass = {
    office:
      'bg-[#EFF6FF] border border-blue-200 text-[#1E3A8A] hover:bg-blue-100',
    mobile:
      'bg-slate-50 border border-slate-200 text-slate-800 hover:bg-slate-100',
    urgent: 'bg-red-600 text-white hover:bg-red-700',
    ygpa: 'bg-sky-50 border border-sky-200 text-[#0C4A6E] hover:bg-sky-100',
    control: 'bg-amber-500 text-slate-950 hover:bg-amber-400',
  }[tone];

  return (
    <a
      href={`tel:${number.replace(/[^0-9]/g, '')}`}
      aria-label={`${ariaTarget} ${label ? `${label} ` : ''}${number} 전화 연결`}
      className={`min-h-[38px] px-2.5 py-1 rounded-lg font-mono text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap tabular-nums transition-colors ${toneClass}`}
    >
      <Phone className="w-3 h-3 shrink-0" aria-hidden="true" />
      {label && <span className="font-sans text-[11px] font-semibold opacity-80">{label}</span>}
      <span>{number}</span>
    </a>
  );
}

export function EmergencyFaqView() {
  const [directoryFilter, setDirectoryFilter] = useState<DirectoryFilter>('전체');
  const [contactQuery, setContactQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<FaqCategory>('전체');
  const [openFaqId, setOpenFaqId] = useState<string | null>(FAQ_ITEMS[0].id);
  const [downloadingChart, setDownloadingChart] = useState(false);
  const [showChartPreview, setShowChartPreview] = useState(false);

  const handleDownloadChart = async () => {
    if (downloadingChart) return;
    setDownloadingChart(true);
    await downloadFileFromUrl(ACCIDENT_CHART_PDF_URL, ACCIDENT_CHART_PDF_FILENAME);
    setDownloadingChart(false);
  };

  const normalizedQuery = contactQuery.trim().toLowerCase();
  const matchesQuery = (...fields: (string | undefined)[]) => {
    if (!normalizedQuery) return true;
    const digitsQuery = normalizedQuery.replace(/[^0-9]/g, '');
    return fields.some((field) => {
      if (!field) return false;
      const lower = field.toLowerCase();
      if (lower.includes(normalizedQuery)) return true;
      if (digitsQuery.length >= 3) {
        return field.replace(/[^0-9]/g, '').includes(digitsQuery);
      }
      return false;
    });
  };

  const filteredYemcCommand = useMemo(
    () =>
      COMMAND_CONTACTS.filter(
        (c) =>
          c.orgGroup === 'YEMC' &&
          matchesQuery(
            c.orgGroup,
            c.title,
            c.personName,
            c.role,
            c.mobilePhone,
            ...c.officePhones
          )
      ),
    [normalizedQuery]
  );

  const filteredYgpaCommand = useMemo(
    () =>
      COMMAND_CONTACTS.filter(
        (c) =>
          c.orgGroup !== 'YEMC' &&
          matchesQuery(
            c.orgGroup,
            c.title,
            c.personName,
            c.role,
            c.mobilePhone,
            ...c.officePhones
          )
      ),
    [normalizedQuery]
  );

  const filteredContractors = useMemo(
    () =>
      CONTRACTOR_CONTACTS.filter((c) =>
        matchesQuery(
          c.type,
          c.field,
          c.companyName,
          c.managerName,
          c.duty,
          c.mobilePhone,
          ...c.officePhones.map((p) => `${p.label ?? ''} ${p.number}`)
        )
      ),
    [normalizedQuery]
  );

  const filteredAgencies = useMemo(
    () =>
      AGENCY_CONTACTS.filter((a) =>
        matchesQuery(
          a.agencyName,
          a.emergencyNumber,
          a.jurisdiction,
          ...a.situationPhones.map((p) => `${p.label} ${p.number}`),
          ...a.localPhones.map((p) => `${p.label} ${p.number}`)
        )
      ),
    [normalizedQuery]
  );

  const filteredStatutorySupport = useMemo(
    () =>
      STATUTORY_SUPPORT_CONTACTS.filter((s) =>
        matchesQuery(s.name, s.role, s.phone, s.note)
      ),
    [normalizedQuery]
  );

  const filteredTenants = useMemo(
    () =>
      TENANT_FACILITY_CONTACTS.filter((t) =>
        matchesQuery(t.name, t.phone, t.kind)
      ),
    [normalizedQuery]
  );

  const showYemc = directoryFilter === '전체' || directoryFilter === 'YEMC';
  const showYgpa = directoryFilter === '전체' || directoryFilter === 'YGPA';
  const showContractors =
    directoryFilter === '전체' || directoryFilter === '수급사·관계사';
  const showAgencies =
    directoryFilter === '전체' || directoryFilter === '유관기관';
  const showTenants =
    directoryFilter === '전체' || directoryFilter === '직영·입주시설';

  const hasAnyVisibleContact =
    (showYemc && filteredYemcCommand.length > 0) ||
    (showYgpa && filteredYgpaCommand.length > 0) ||
    (showContractors && filteredContractors.length > 0) ||
    (showAgencies &&
      (filteredAgencies.length > 0 || filteredStatutorySupport.length > 0)) ||
    (showTenants && filteredTenants.length > 0);

  const filteredFaqs = useMemo(() => {
    if (selectedCategory === '전체') return FAQ_ITEMS;
    return FAQ_ITEMS.filter((item) => item.category === selectedCategory);
  }, [selectedCategory]);

  return (
    <div className="space-y-7">
      {/* Page Header & Quick PDF Actions */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            비상연락망 및 사고 상황관리 체계
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            개정된 YGPA · YEMC 사고 상황관리 체계도(전파체계·통합 비상연락망·단계별 대응·임무 분장·조감도)와 안전 FAQ를 확인하세요.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowChartPreview(true)}
            className="min-h-[42px] px-3.5 rounded-xl bg-[#1E3A8A] hover:bg-[#1E40AF] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>체계도·조감도 PDF 미리보기</span>
          </button>
          <button
            type="button"
            disabled={downloadingChart}
            onClick={() => void handleDownloadChart()}
            className="min-h-[42px] px-3.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 disabled:opacity-70 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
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
      </div>

      {/* Urgent Quick-Dial Strip */}
      <section
        aria-label="긴급 즉시 연결"
        className="rounded-2xl bg-slate-900 text-white p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2.5">
          <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-xs sm:text-sm font-bold">
              긴급 상황 즉시 연결 (터치 시 바로 발신)
            </p>
            <p className="text-[11px] text-slate-300">
              중대사고는 119·112 우선 신고 후 방재실·YEMC·YGPA 동시 직보
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="tel:119"
            aria-label="119 화재 구조 해경 긴급신고 전화 연결"
            className="min-h-[40px] px-3 rounded-lg bg-red-600 hover:bg-red-500 text-white font-mono text-xs font-bold inline-flex items-center gap-1.5 tabular-nums transition-colors"
          >
            <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>119 소방·해경</span>
          </a>
          <a
            href="tel:112"
            aria-label="112 경찰 긴급신고 전화 연결"
            className="min-h-[40px] px-3 rounded-lg bg-red-600/90 hover:bg-red-500 text-white font-mono text-xs font-bold inline-flex items-center gap-1.5 tabular-nums transition-colors"
          >
            <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>112 경찰</span>
          </a>
          <a
            href="tel:0616592054"
            aria-label="박람회장 방재실 061-659-2054 전화 연결"
            className="min-h-[40px] px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-mono text-xs font-bold inline-flex items-center gap-1.5 tabular-nums transition-colors"
          >
            <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>방재실 659-2054</span>
          </a>
          <a
            href="tel:0616592020"
            aria-label="YEMC 야간 휴일 당직 061-659-2020 전화 연결"
            className="min-h-[40px] px-3 rounded-lg bg-slate-700 hover:bg-slate-600 text-white font-mono text-xs font-bold inline-flex items-center gap-1.5 tabular-nums transition-colors"
          >
            <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>YEMC 당직 659-2020</span>
          </a>
        </div>
      </section>

      {/* 1. YGPA - YEMC 사고발생 시 전파 체계도 */}
      <section
        aria-labelledby="propagation-system-heading"
        className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <h2
              id="propagation-system-heading"
              className="text-base font-bold text-slate-900"
            >
              1. YGPA - YEMC 사고발생 시 전파 체계도
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              평시(방재실 → 사업운영부 → 시설안전부 → 해양복합운영부)와 중대사고(사업·시설·당직 동시 직보) 체계를 구분해 운영합니다.
            </p>
          </div>
          <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap">
            개정 체계도 반영 (총 4페이지)
          </span>
        </div>

        <AccidentPropagationChart
          onOpenPdfPreview={() => setShowChartPreview(true)}
        />
      </section>

      {/* 2. 통합 비상연락망 */}
      <section
        aria-labelledby="emergency-contacts-heading"
        className="space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2
              id="emergency-contacts-heading"
              className="text-base font-bold text-slate-900"
            >
              2. 통합 비상연락망 (YGPA · YEMC · 수급사 · 관계사 · 유관기관)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              전화번호 버튼을 터치하면 사무실·상황실 또는 담당자 휴대전화로 즉시 연결됩니다.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={contactQuery}
              onChange={(e) => setContactQuery(e.target.value)}
              placeholder="성명·부서·업체·전화번호 검색"
              aria-label="비상연락망 검색"
              className="w-full min-h-[40px] pl-9 pr-8 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/30 focus:border-[#1E3A8A]"
            />
            {contactQuery && (
              <button
                type="button"
                onClick={() => setContactQuery('')}
                aria-label="검색어 지우기"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div
          role="tablist"
          aria-label="비상연락망 구분 필터"
          className="flex items-center gap-1.5 overflow-x-auto pb-1"
        >
          {DIRECTORY_FILTERS.map((filter) => {
            const isActive = directoryFilter === filter;
            return (
              <button
                key={filter}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setDirectoryFilter(filter)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  isActive
                    ? 'bg-[#1E3A8A] text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {filter}
              </button>
            );
          })}
        </div>

        {!hasAnyVisibleContact && (
          <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-500">
            검색 조건과 일치하는 비상연락처가 없습니다.
          </div>
        )}

        {/* 2-1. YEMC (여수엑스포관리(주)) */}
        {showYemc && filteredYemcCommand.length > 0 && (
          <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 bg-[#1E3A8A] text-white flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold">
                2-1. 지휘부 및 상황 총괄 — 여수엑스포관리(주) (YEMC)
              </h3>
              <span className="text-[11px] text-blue-200 font-medium whitespace-nowrap">
                {filteredYemcCommand.length}개 직위
              </span>
            </div>
            <ul className="divide-y divide-slate-100">
              {filteredYemcCommand.map((item) => (
                <li
                  key={item.id}
                  className={`p-3.5 sm:px-4 flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                    item.isPrimaryWindow ? 'bg-blue-50/40' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">
                        {item.title}
                      </span>
                      <span className="text-xs font-semibold text-slate-700">
                        {item.personName}
                      </span>
                      {item.isPrimaryWindow && (
                        <span className="px-1.5 py-0.5 rounded bg-[#1E3A8A] text-white text-[10px] font-bold">
                          총괄 창구
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">{item.role}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {item.officePhones.map((phone) => (
                      <TelButton
                        key={phone}
                        number={phone}
                        label="사무실"
                        ariaTarget={`YEMC ${item.title} ${item.personName}`}
                        tone="office"
                      />
                    ))}
                    {item.mobilePhone && (
                      <TelButton
                        number={item.mobilePhone}
                        label="휴대폰"
                        ariaTarget={`YEMC ${item.title} ${item.personName}`}
                        tone="mobile"
                      />
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* 2-1. YGPA (본사 · 해양복합사업단) */}
        {showYgpa && filteredYgpaCommand.length > 0 && (
          <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 bg-[#0C4A6E] text-white flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold">
                2-1. 지휘부 및 상황 총괄 — 여수광양항만공사 (YGPA 본사 · 해양복합사업단)
              </h3>
              <span className="text-[11px] text-sky-200 font-medium whitespace-nowrap">
                {filteredYgpaCommand.length}개 직위
              </span>
            </div>
            <ul className="divide-y divide-slate-100">
              {filteredYgpaCommand.map((item) => (
                <li
                  key={item.id}
                  className={`p-3.5 sm:px-4 flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                    item.isPrimaryWindow ? 'bg-sky-50/60' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold">
                        {item.orgGroup === 'YGPA (본사)' ? '본사' : '해양복합사업단'}
                      </span>
                      <span className="text-sm font-bold text-slate-900">
                        {item.title}
                      </span>
                      <span className="text-xs font-semibold text-slate-700">
                        {item.personName}
                      </span>
                      {item.isPrimaryWindow && (
                        <span className="px-1.5 py-0.5 rounded bg-[#0C4A6E] text-white text-[10px] font-bold">
                          1차 전파 창구
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">{item.role}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {item.officePhones.map((phone) => (
                      <TelButton
                        key={phone}
                        number={phone}
                        label="사무실"
                        ariaTarget={`${item.orgGroup} ${item.title} ${item.personName}`}
                        tone="ygpa"
                      />
                    ))}
                    {item.mobilePhone && (
                      <TelButton
                        number={item.mobilePhone}
                        label="휴대폰"
                        ariaTarget={`${item.orgGroup} ${item.title} ${item.personName}`}
                        tone="mobile"
                      />
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* 2-2. 현장 수급사(3개사) 및 주차운영 관계사(1개사) */}
        {showContractors && filteredContractors.length > 0 && (
          <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 bg-slate-800 text-white flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold">
                2-2. 현장 수급사(3개사) 및 주차운영 관계사(1개사)
              </h3>
              <span className="text-[11px] text-slate-300 font-medium whitespace-nowrap">
                흥안실업 · 사람과기술 · 신성CNS · 카카오모빌리티
              </span>
            </div>
            <ul className="divide-y divide-slate-100">
              {filteredContractors.map((item) => (
                <li
                  key={item.id}
                  className={`p-3.5 sm:px-4 flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                    item.isControlCenter ? 'bg-amber-50/70' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          item.type === '관계사'
                            ? 'bg-purple-100 text-purple-800'
                            : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        {item.type}
                      </span>
                      <span className="text-sm font-bold text-slate-900">
                        {item.companyName}
                      </span>
                      <span className="text-xs font-semibold text-slate-600">
                        {item.field} · {item.managerName}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">{item.duty}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {item.officePhones.map((phone) => (
                      <TelButton
                        key={phone.number}
                        number={phone.number}
                        label={phone.label}
                        ariaTarget={`${item.companyName} ${item.field}`}
                        tone={item.isControlCenter ? 'control' : 'office'}
                      />
                    ))}
                    {item.mobilePhone && (
                      <TelButton
                        number={item.mobilePhone}
                        label="휴대폰"
                        ariaTarget={`${item.companyName} ${item.managerName}`}
                        tone="mobile"
                      />
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* 2-3. 긴급출동 및 재난 대응 유관기관 (5개 기관) + 법정·기술지원 참고 */}
        {showAgencies &&
          (filteredAgencies.length > 0 || filteredStatutorySupport.length > 0) && (
            <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
              <div className="px-4 py-3 bg-red-800 text-white flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold">
                  2-3. 긴급출동 및 재난 대응 유관기관 (5개 기관)
                </h3>
                <span className="text-[11px] text-red-100 font-medium whitespace-nowrap">
                  소방 · 경찰 · 해경 · 여수시청 · 해수청
                </span>
              </div>
              <ul className="divide-y divide-slate-100">
                {filteredAgencies.map((agency) => (
                  <li
                    key={agency.id}
                    className="p-3.5 sm:px-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900">
                        {agency.agencyName}
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {agency.jurisdiction}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {agency.emergencyNumber && (
                        <TelButton
                          number={agency.emergencyNumber}
                          label="긴급"
                          ariaTarget={agency.agencyName}
                          tone="urgent"
                        />
                      )}
                      {agency.situationPhones.map((p) => (
                        <TelButton
                          key={`${agency.id}-${p.number}`}
                          number={p.number}
                          label={p.label}
                          ariaTarget={agency.agencyName}
                          tone="office"
                        />
                      ))}
                      {agency.localPhones.map((p) => (
                        <TelButton
                          key={`${agency.id}-local-${p.number}`}
                          number={p.number}
                          label={p.label}
                          ariaTarget={agency.agencyName}
                          tone="mobile"
                        />
                      ))}
                    </div>
                  </li>
                ))}
              </ul>

              {filteredStatutorySupport.length > 0 && (
                <div className="border-t border-slate-200 bg-slate-50/70">
                  <div className="px-4 py-2 border-b border-slate-200/80 text-[11px] font-bold text-slate-600">
                    참고 · 산업재해 법정 보고 및 안전기술지원 기관
                  </div>
                  <ul className="divide-y divide-slate-100">
                    {filteredStatutorySupport.map((item) => (
                      <li
                        key={item.id}
                        className="p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900">
                            {item.name}
                          </p>
                          <p className="text-xs text-slate-600 mt-0.5">
                            {item.role} · {item.note}
                          </p>
                        </div>
                        <TelButton
                          number={item.phone}
                          ariaTarget={item.name}
                          tone="mobile"
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

        {/* 주요 직영·입주시설 비상 연락 참고 (9개소) */}
        {showTenants && filteredTenants.length > 0 && (
          <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 bg-slate-100 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-slate-700 shrink-0" aria-hidden="true" />
                <h3 className="text-sm font-bold text-slate-900">
                  주요 직영·입주시설 비상 연락 참고 ({filteredTenants.length}개소)
                </h3>
              </div>
              <span className="text-[11px] font-medium text-slate-500">
                터치하여 바로 연결
              </span>
            </div>
            <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {filteredTenants.map((facility) => (
                <div
                  key={facility.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <span
                      className={`text-[10px] font-bold ${
                        facility.kind === '직영'
                          ? 'text-[#1E3A8A]'
                          : 'text-slate-500'
                      }`}
                    >
                      {facility.kind}
                    </span>
                    <p className="text-xs font-bold text-slate-900 truncate">
                      {facility.name}
                    </p>
                  </div>
                  <TelButton
                    number={facility.phone}
                    ariaTarget={facility.name}
                    tone="mobile"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Confidentiality Notice */}
        <div className="rounded-xl bg-amber-50/80 border border-amber-200 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-950 leading-relaxed">
          <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
          <p>{EMERGENCY_CONFIDENTIALITY_NOTICE}</p>
        </div>
      </section>

      {/* 3. 사고 유형별 단계별 대응 절차 (평시 vs 중대사고) */}
      <section
        aria-labelledby="incident-steps-heading"
        className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <AlertTriangle
              className="w-5 h-5 text-[#D97706] shrink-0"
              aria-hidden="true"
            />
            <h2
              id="incident-steps-heading"
              className="text-base font-bold text-slate-900"
            >
              3. 사고 유형별 단계별 대응 절차 (평시 vs 중대사고)
            </h2>
          </div>
          <span className="text-xs font-medium text-slate-500">
            5단계 표준 대응 기준
          </span>
        </div>

        {/* Column Header Legend (Desktop) */}
        <div className="hidden md:grid md:grid-cols-12 gap-3 text-xs font-bold">
          <div className="md:col-span-2 rounded-lg bg-slate-100 text-slate-800 px-3 py-2 text-center">
            대응 단계
          </div>
          <div className="md:col-span-5 rounded-lg bg-blue-50 border border-blue-200 text-[#1E3A8A] px-3 py-2">
            평시 · 일반 사고 (방재실 경유형)
            <span className="block text-[11px] font-medium text-slate-600 mt-0.5">
              [단순 시설고장 · 경미한 부상 · 주차/질서 민원 등]
            </span>
          </div>
          <div className="md:col-span-5 rounded-lg bg-red-50 border border-red-200 text-red-800 px-3 py-2">
            중대 사고 (직보 · 긴급신고)
            <span className="block text-[11px] font-medium text-red-700/80 mt-0.5">
              [사망/중상 · 화재/폭발 · 해상추락 · 정전/붕괴 등]
            </span>
          </div>
        </div>

        <ol className="space-y-3">
          {INCIDENT_PROCEDURE_MATRIX.map((stage) => (
            <li
              key={stage.step}
              className="rounded-xl border border-slate-200 overflow-hidden grid grid-cols-1 md:grid-cols-12"
            >
              <div className="md:col-span-2 bg-slate-50 border-b md:border-b-0 md:border-r border-slate-200 p-3 flex md:flex-col items-center md:justify-center gap-2 md:gap-1 md:text-center">
                <span className="font-mono text-xs font-bold text-[#1E3A8A] bg-blue-100/80 px-2 py-0.5 rounded">
                  {stage.step}
                </span>
                <h3 className="text-sm font-bold text-slate-900">
                  {stage.stageName}
                </h3>
              </div>

              <div className="md:col-span-5 p-3.5 bg-white border-b md:border-b-0 md:border-r border-slate-200">
                <p className="md:hidden text-[11px] font-bold text-[#1E3A8A] mb-1.5">
                  평시 · 일반 사고 (방재실 경유형)
                </p>
                <ul className="space-y-1.5 text-xs text-slate-700 leading-relaxed list-disc pl-4">
                  {stage.normalActions.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>

              <div className="md:col-span-5 p-3.5 bg-red-50/30">
                <p className="md:hidden text-[11px] font-bold text-red-800 mb-1.5">
                  중대 사고 (직보 · 긴급신고)
                </p>
                <ul className="space-y-1.5 text-xs text-slate-800 leading-relaxed list-disc pl-4">
                  {stage.majorActions.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* 4. 주체별 비상 임무 분장 및 현장 보고 기준 */}
      <section
        aria-labelledby="role-duties-heading"
        className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-5"
      >
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
          <Users className="w-5 h-5 text-[#1E3A8A] shrink-0" aria-hidden="true" />
          <h2
            id="role-duties-heading"
            className="text-base font-bold text-slate-900"
          >
            4. 주체별 비상 임무 분장 및 현장 보고 기준
          </h2>
        </div>

        {/* 8-Entity Duties Table / Cards */}
        <div className="overflow-hidden rounded-xl border border-slate-200">
          <div className="hidden md:grid md:grid-cols-12 bg-slate-100 border-b border-slate-200 text-xs font-bold text-slate-700">
            <div className="md:col-span-3 px-3.5 py-2.5">담당 주체</div>
            <div className="md:col-span-4 px-3.5 py-2.5 border-l border-slate-200">
              평시 · 예방 활동
            </div>
            <div className="md:col-span-5 px-3.5 py-2.5 border-l border-slate-200">
              사고 발생 시 핵심 초동 임무
            </div>
          </div>
          <ul className="divide-y divide-slate-100">
            {EMERGENCY_ROLE_DUTIES.map((duty) => (
              <li
                key={duty.id}
                className="grid grid-cols-1 md:grid-cols-12 text-xs"
              >
                <div className="md:col-span-3 px-3.5 py-3 bg-slate-50/60 md:bg-white font-bold text-slate-900">
                  <p>{duty.entity}</p>
                  {duty.subLabel && (
                    <p className="text-[11px] font-medium text-slate-500 mt-0.5">
                      ({duty.subLabel})
                    </p>
                  )}
                </div>
                <div className="md:col-span-4 px-3.5 py-2.5 md:py-3 md:border-l border-slate-100 text-slate-600 leading-relaxed">
                  <span className="md:hidden block text-[11px] font-bold text-slate-500 mb-0.5">
                    평시 · 예방 활동
                  </span>
                  {duty.preventionActivity}
                </div>
                <div className="md:col-span-5 px-3.5 py-2.5 md:py-3 md:border-l border-slate-100 text-slate-800 font-medium leading-relaxed">
                  <span className="md:hidden block text-[11px] font-bold text-[#1E3A8A] mb-0.5">
                    사고 발생 시 핵심 초동 임무
                  </span>
                  {duty.initialAction}
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* 최초 구두·서면 보고 필수 항목 (6하 원칙) */}
        <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 space-y-3">
          <div className="flex items-center gap-2">
            <ClipboardList
              className="w-4 h-4 text-[#1E3A8A] shrink-0"
              aria-hidden="true"
            />
            <h3 className="text-sm font-bold text-slate-900">
              최초 구두·서면 보고 필수 항목 (6하 원칙)
            </h3>
          </div>
          <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {INITIAL_REPORT_CHECKLIST.map((item, idx) => (
              <li
                key={item.id}
                className="rounded-lg bg-white border border-slate-200 p-3 space-y-1"
              >
                <span className="font-mono text-[11px] font-bold text-[#1E3A8A]">
                  0{idx + 1}
                </span>
                <p className="text-xs font-bold text-slate-900">{item.label}</p>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  {item.detail}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 5. FAQ Section */}
      <section aria-labelledby="faq-heading" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <h2 id="faq-heading" className="text-base font-bold text-slate-900">
            5. 자주 묻는 도급 안전보건 질문 (FAQ)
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

      {/* Revised 4-Page PDF Preview Modal (includes 조감도 on Page 4) */}
      {showChartPreview && (
        <PdfPreviewModal
          form={{
            title: 'YGPA - YEMC 사고 상황관리 체계도 (조감도 포함)',
            fileType: 'PDF',
            pageCount: ACCIDENT_CHART_PAGE_COUNT,
            fileUrl: ACCIDENT_CHART_PDF_URL,
            downloadFileName: ACCIDENT_CHART_PDF_FILENAME,
          }}
          stageLabel="개정 전파체계도"
          loadingLabel="사고 상황관리 체계도 PDF를 불러오는 중입니다..."
          onClose={() => setShowChartPreview(false)}
        />
      )}
    </div>
  );
}
