import type { GeneratedSafetyDocument } from '../types/safetyDocGen';
import { getApprovalLineSlots } from '../utils/approvalLine';
import { AI_DRAFT_DISCLAIMER } from '../utils/safetyDocGenHelpers';
import { PtwPermitPrintPreview } from './PtwPermitPrintPreview';
import { RiskAssessmentPrintPreview } from './RiskAssessmentPrintPreview';

interface SafetyDocPrintPreviewProps {
  doc: GeneratedSafetyDocument;
}

export function SafetyDocPrintPreview({ doc }: SafetyDocPrintPreviewProps) {
  const approvalSlots = getApprovalLineSlots(doc.approvalLine);

  // Dedicated official <붙임 1~3> Risk Assessment layout
  if (doc.docType === 'risk_assessment') {
    return (
      <article
        aria-label="인쇄용 문서 미리보기"
        className="mx-auto max-w-[1180px] space-y-5 text-slate-900"
      >
        <RiskAssessmentPrintPreview doc={doc} />

        <footer className="max-w-[1180px] mx-auto pt-3 border-t border-slate-200 space-y-2">
          <div className="rounded-lg bg-amber-50 border border-amber-300 px-3.5 py-2 text-center text-xs font-bold text-amber-900">
            {doc.disclaimer || AI_DRAFT_DISCLAIMER}
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>여수엑스포관리(주) 위험성평가 공식 양식 (&lt;붙임 1~3&gt;)</span>
            <span className="font-mono tabular-nums">{doc.meta.date}</span>
          </div>
        </footer>
      </article>
    );
  }

  // Dedicated official <첨부 2~7> PTW layout
  if (doc.docType === 'ptw_permit') {
    return (
      <article
        aria-label="인쇄용 문서 미리보기"
        className="bg-white border border-slate-300 shadow-sm rounded-xl mx-auto p-5 sm:p-7 print:shadow-none print:border-0 print:rounded-none print:p-0 text-slate-900 max-w-[820px]"
      >
        <PtwPermitPrintPreview doc={doc} />

        <footer className="mt-5 pt-3 border-t border-slate-200 space-y-2">
          <div className="rounded-lg bg-amber-50 border border-amber-300 px-3.5 py-2 text-center text-xs font-bold text-amber-900">
            {doc.disclaimer || AI_DRAFT_DISCLAIMER}
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>여수엑스포관리(주) 안전작업허가서 (PTW)</span>
            <span className="font-mono tabular-nums">{doc.meta.date}</span>
          </div>
        </footer>
      </article>
    );
  }

  // Dedicated official <첨부1> TBM layout
  if (doc.docType === 'tbm_log') {
    const educationItems = doc.educationItems ?? [];
    const departmentValue = doc.department || doc.meta.department || '시설안전부';
    const minHazardRows = Math.max(5, doc.hazards.length);
    const emptyHazardPadding = Math.max(0, minHazardRows - doc.hazards.length);
    const minEduRows = Math.max(3, educationItems.length);
    const emptyEduPadding = Math.max(0, minEduRows - educationItems.length);

    return (
      <article
        aria-label="인쇄용 문서 미리보기"
        className="bg-white border border-slate-300 shadow-sm rounded-xl mx-auto p-5 sm:p-8 print:shadow-none print:border-0 print:rounded-none print:p-0 text-slate-900 max-w-[820px] space-y-6"
      >
        {/* Top <첨부1> Label */}
        <p className="text-xs font-bold text-slate-800">
          &lt;첨부1&gt; 작업 전 안전점검회의(TBM) 일지
        </p>

        {/* Title + Approval Table (작성 / 승인) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex-1 text-center sm:text-left sm:pl-6">
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-950 tracking-tight">
              작업 전 안전점검회의(TBM) 일지
            </h2>
          </div>

          <table className="border-collapse border border-slate-800 text-xs shrink-0 self-end sm:self-center">
            <tbody>
              <tr>
                {approvalSlots.map((slot) => (
                  <th
                    key={slot}
                    className="w-20 bg-slate-50 border border-slate-800 font-bold text-slate-900 py-1.5 text-center tracking-widest"
                  >
                    {slot}
                  </th>
                ))}
              </tr>
              <tr>
                {approvalSlots.map((slot) => (
                  <td key={slot} className="h-14 border border-slate-800" />
                ))}
              </tr>
            </tbody>
          </table>
        </div>

        {/* 1. 작업개요 (Official 5-Column Table) */}
        <section className="space-y-1.5">
          <h3 className="text-sm font-bold text-slate-900">1. 작업개요</h3>
          <table className="w-full border-collapse border border-slate-800 text-xs sm:text-[13px]">
            <thead>
              <tr className="bg-slate-200/80 text-slate-950">
                <th className="border border-slate-800 px-2 py-2 text-center font-bold w-[17%]">
                  담당부서
                </th>
                <th className="border border-slate-800 px-2 py-2 text-center font-bold w-[16%]">
                  작업일자
                </th>
                <th className="border border-slate-800 px-2 py-2 text-center font-bold w-[22%]">
                  작업위치
                </th>
                <th className="border border-slate-800 px-2 py-2 text-center font-bold w-[31%]">
                  작업명
                </th>
                <th className="border border-slate-800 px-2 py-2 text-center font-bold w-[14%]">
                  작업인원
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-slate-800 px-2 py-3 text-center font-medium">
                  {departmentValue}
                </td>
                <td className="border border-slate-800 px-2 py-3 text-center font-mono tabular-nums">
                  {doc.meta.date}
                </td>
                <td className="border border-slate-800 px-2 py-3 text-center">
                  {doc.meta.location}
                </td>
                <td className="border border-slate-800 px-2 py-3 text-center font-semibold">
                  {doc.meta.taskName}
                </td>
                <td className="border border-slate-800 px-2 py-3 text-center font-mono tabular-nums">
                  {doc.meta.workerCount}명
                </td>
              </tr>
            </tbody>
          </table>
        </section>

        {/* 2. 위험요인 및 안전활동 (Official 3-Column Table) */}
        <section className="space-y-1.5">
          <h3 className="text-sm font-bold text-slate-900">
            2. 위험요인 및 안전활동
          </h3>
          <table className="w-full border-collapse border border-slate-800 text-xs sm:text-[13px]">
            <thead>
              <tr className="bg-slate-200/80 text-slate-950">
                <th className="border border-slate-800 px-3 py-2 text-center font-bold w-[42%] tracking-widest">
                  위 험 요 인
                </th>
                <th className="border border-slate-800 px-3 py-2 text-center font-bold w-[43%] tracking-widest">
                  안 전 활 동
                </th>
                <th className="border border-slate-800 px-2 py-2 text-center font-bold w-[15%]">
                  확인(담당)
                </th>
              </tr>
            </thead>
            <tbody>
              {doc.hazards.map((item) => (
                <tr key={item.id}>
                  <td className="border border-slate-800 px-3 py-2.5 leading-relaxed align-top">
                    {item.hazard}
                  </td>
                  <td className="border border-slate-800 px-3 py-2.5 leading-relaxed align-top">
                    {item.countermeasure}
                  </td>
                  <td className="border border-slate-800 px-2 py-2.5 text-center align-middle font-medium">
                    {item.checker || ''}
                  </td>
                </tr>
              ))}
              {Array.from({ length: emptyHazardPadding }).map((_, i) => (
                <tr key={`pad-h-${i}`}>
                  <td className="border border-slate-800 h-9" />
                  <td className="border border-slate-800 h-9" />
                  <td className="border border-slate-800 h-9" />
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* 3. 안전교육 사항 (Official 3-Column Table) */}
        <section className="space-y-1.5">
          <h3 className="text-sm font-bold text-slate-900">
            3. 안전교육 사항
          </h3>
          <table className="w-full border-collapse border border-slate-800 text-xs sm:text-[13px]">
            <thead>
              <tr className="bg-slate-200/80 text-slate-950">
                <th className="border border-slate-800 px-3 py-2 text-center font-bold w-[22%] tracking-widest">
                  구 분
                </th>
                <th className="border border-slate-800 px-3 py-2 text-center font-bold w-[60%] tracking-widest">
                  내 용
                </th>
                <th className="border border-slate-800 px-2 py-2 text-center font-bold w-[18%] tracking-widest">
                  비 고
                </th>
              </tr>
            </thead>
            <tbody>
              {educationItems.map((edu) => (
                <tr key={edu.id}>
                  <td className="border border-slate-800 px-2.5 py-2.5 text-center font-semibold align-middle">
                    {edu.category}
                  </td>
                  <td className="border border-slate-800 px-3 py-2.5 leading-relaxed align-top">
                    {edu.content}
                  </td>
                  <td className="border border-slate-800 px-2 py-2.5 text-center align-middle">
                    {edu.remark}
                  </td>
                </tr>
              ))}
              {Array.from({ length: emptyEduPadding }).map((_, i) => (
                <tr key={`pad-e-${i}`}>
                  <td className="border border-slate-800 h-9" />
                  <td className="border border-slate-800 h-9" />
                  <td className="border border-slate-800 h-9" />
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Optional Attendee Sign-in Strip when attendees exist */}
        {doc.attendees.length > 0 && (
          <section className="space-y-1.5 pt-1">
            <h3 className="text-xs font-bold text-slate-700">
              [참고] 참석자 확인 서명란
            </h3>
            <table className="w-full border-collapse border border-slate-400 text-[11px]">
              <thead>
                <tr className="bg-slate-100 text-slate-800">
                  <th className="border border-slate-400 px-2 py-1 text-center w-10">No</th>
                  <th className="border border-slate-400 px-2 py-1 text-center">역할(직책)</th>
                  <th className="border border-slate-400 px-2 py-1 text-center">성명</th>
                  <th className="border border-slate-400 px-2 py-1 text-center">건강상태</th>
                  <th className="border border-slate-400 px-2 py-1 text-center w-24">서명</th>
                </tr>
              </thead>
              <tbody>
                {doc.attendees.map((att, idx) => (
                  <tr key={att.id}>
                    <td className="border border-slate-400 px-2 py-1 text-center font-mono">
                      {idx + 1}
                    </td>
                    <td className="border border-slate-400 px-2 py-1 text-center">
                      {att.role}
                    </td>
                    <td className="border border-slate-400 px-2 py-1 text-center">
                      {att.name}
                    </td>
                    <td className="border border-slate-400 px-2 py-1 text-center">
                      {att.healthStatus}
                    </td>
                    <td className="border border-slate-400 px-2 py-1 text-center text-slate-400">
                      (서명)
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {/* Mandatory Bottom AI Draft Disclaimer */}
        <footer className="pt-3 border-t border-slate-200 space-y-2">
          <div className="rounded-lg bg-amber-50 border border-amber-300 px-3.5 py-2 text-center text-xs font-bold text-amber-900">
            {doc.disclaimer || AI_DRAFT_DISCLAIMER}
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>여수엑스포관리(주) 작업 전 안전점검회의(TBM) 일지</span>
            <span className="font-mono tabular-nums">{doc.meta.date}</span>
          </div>
        </footer>
      </article>
    );
  }

  return (
    <article
      aria-label="인쇄용 문서 미리보기"
      className="bg-white border border-slate-300 shadow-sm rounded-xl mx-auto p-5 sm:p-8 print:shadow-none print:border-0 print:rounded-none print:p-0 text-slate-900 max-w-[820px]"
    >
      {/* Top Accent Bar */}
      <div className="h-1.5 w-full bg-[#1E3A8A] mb-4" aria-hidden="true" />

      {/* Header + Approval Grid */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="min-w-0 space-y-1.5">
          <img
            src="/assets/aistudio/image_bcbec20c.png"
            alt="여수엑스포관리(주) 로고"
            referrerPolicy="no-referrer"
            className="h-6 w-auto object-contain"
          />
          <h2 className="text-lg sm:text-2xl font-bold text-slate-950 leading-snug">
            {doc.title}
          </h2>
          <p className="text-xs text-slate-600">
            현장 사전·수시 안전보건 점검 체크리스트
          </p>
        </div>

        {/* Dynamic Approval Table (결재: 작성·검토·승인 또는 작성·승인) */}
        <table className="border-collapse border border-slate-400 text-xs shrink-0 self-end sm:self-start">
          <tbody>
            <tr>
              <th
                rowSpan={2}
                className="w-7 bg-slate-50 border border-slate-400 font-bold text-slate-700 text-center py-1"
              >
                결<br />재
              </th>
              {approvalSlots.map((slot) => (
                <th
                  key={slot}
                  className="w-16 sm:w-[70px] bg-slate-50 border border-slate-400 font-semibold text-slate-700 py-1 text-center"
                >
                  {slot}
                </th>
              ))}
            </tr>
            <tr>
              {approvalSlots.map((slot) => (
                <td key={slot} className="h-12 border border-slate-400" />
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      {/* Metadata Table */}
      <div className="mt-4 overflow-x-auto">
        <table className="w-full border-collapse border border-slate-300 text-xs sm:text-[13px]">
          <tbody>
            <tr>
              <th className="w-24 sm:w-28 bg-slate-100 border border-slate-300 px-2.5 py-2 text-left font-bold text-slate-800 whitespace-nowrap">
                업종
              </th>
              <td className="border border-slate-300 px-2.5 py-2 text-slate-900">
                {doc.meta.industry}
              </td>
              <th className="w-24 sm:w-28 bg-slate-100 border border-slate-300 px-2.5 py-2 text-left font-bold text-slate-800 whitespace-nowrap">
                작성일
              </th>
              <td className="border border-slate-300 px-2.5 py-2 font-mono tabular-nums text-slate-900">
                {doc.meta.date}
              </td>
            </tr>
            <tr>
              <th className="bg-slate-100 border border-slate-300 px-2.5 py-2 text-left font-bold text-slate-800 whitespace-nowrap">
                작업명
              </th>
              <td className="border border-slate-300 px-2.5 py-2 font-semibold text-slate-900">
                {doc.meta.taskName}
              </td>
              <th className="bg-slate-100 border border-slate-300 px-2.5 py-2 text-left font-bold text-slate-800 whitespace-nowrap">
                작업 인원
              </th>
              <td className="border border-slate-300 px-2.5 py-2 font-mono tabular-nums text-slate-900">
                {doc.meta.workerCount}명
              </td>
            </tr>
            <tr>
              <th className="bg-slate-100 border border-slate-300 px-2.5 py-2 text-left font-bold text-slate-800 whitespace-nowrap">
                작업 장소
              </th>
              <td className="border border-slate-300 px-2.5 py-2 text-slate-900">
                {doc.meta.location}
              </td>
              <th className="bg-slate-100 border border-slate-300 px-2.5 py-2 text-left font-bold text-slate-800 whitespace-nowrap">
                사용 장비·물질
              </th>
              <td className="border border-slate-300 px-2.5 py-2 text-slate-900">
                {doc.meta.equipmentAndMaterials}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Document Body by Type */}
      {doc.docType === 'safety_checklist' && (
        <div className="mt-4 space-y-4">
          <div className="bg-[#EFF6FF] border border-blue-200 px-3.5 py-2.5 text-xs sm:text-[13px] text-[#1E3A8A]">
            <strong className="font-bold">점검 범위:</strong>{' '}
            {doc.inspectionScope}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-slate-300 text-xs">
              <thead>
                <tr className="bg-[#1E3A8A] text-white">
                  <th className="border border-blue-800 px-2 py-2 text-center w-9">
                    No
                  </th>
                  <th className="border border-blue-800 px-2 py-2 text-center w-24">
                    구분
                  </th>
                  <th className="border border-blue-800 px-2.5 py-2 text-left min-w-[180px]">
                    구체적 점검 항목
                  </th>
                  <th className="border border-blue-800 px-2.5 py-2 text-left min-w-[160px]">
                    적정 기준
                  </th>
                  <th className="border border-blue-800 px-2 py-2 text-center w-16 whitespace-nowrap">
                    결과
                  </th>
                  <th className="border border-blue-800 px-2.5 py-2 text-left min-w-[150px]">
                    조치사항·비고
                  </th>
                </tr>
              </thead>
              <tbody>
                {doc.rows.map((row, idx) => (
                  <tr
                    key={row.id}
                    className={idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}
                  >
                    <td className="border border-slate-300 px-2 py-2 text-center font-mono tabular-nums text-slate-600">
                      {idx + 1}
                    </td>
                    <td className="border border-slate-300 px-2 py-2 text-center font-bold text-[#1E3A8A]">
                      {row.category}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-2 font-semibold text-slate-900 leading-relaxed">
                      {row.item}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-2 text-slate-700 leading-relaxed">
                      {row.standard}
                    </td>
                    <td
                      className={`border border-slate-300 px-2 py-2 text-center font-bold whitespace-nowrap ${
                        row.status === '적정'
                          ? 'text-emerald-700'
                          : row.status === '부적정'
                            ? 'text-red-700'
                            : 'text-slate-500'
                      }`}
                    >
                      {row.status}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-2 text-slate-700 leading-relaxed">
                      {row.actionNote || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <section className="border border-slate-300 bg-slate-50/70 p-3 text-xs sm:text-[13px]">
            <p className="font-bold text-slate-800 mb-1">
              점검 종합 소견 및 특이사항
            </p>
            <p className="text-slate-700 leading-relaxed">{doc.overallNote}</p>
          </section>
        </div>
      )}

      {/* Mandatory Bottom AI Draft Disclaimer */}
      <footer className="mt-6 pt-3 border-t border-slate-200 space-y-2">
        <div className="rounded-lg bg-amber-50 border border-amber-300 px-3.5 py-2 text-center text-xs sm:text-[13px] font-bold text-amber-900">
          {doc.disclaimer || AI_DRAFT_DISCLAIMER}
        </div>
        <div className="flex items-center justify-between text-[11px] text-slate-500">
          <span>여수엑스포관리(주) 안전보건 통합관리시스템</span>
          <span className="font-mono tabular-nums">{doc.meta.date}</span>
        </div>
      </footer>
    </article>
  );
}
