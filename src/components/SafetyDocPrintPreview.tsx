import type {
  GeneratedSafetyDocument,
  RiskGrade,
} from '../types/safetyDocGen';
import { getApprovalLineSlots } from '../utils/approvalLine';
import {
  AI_DRAFT_DISCLAIMER,
  calculateRiskLevel,
} from '../utils/safetyDocGenHelpers';

interface SafetyDocPrintPreviewProps {
  doc: GeneratedSafetyDocument;
}

function getRiskGradeTextClass(grade: RiskGrade): string {
  switch (grade) {
    case '상':
      return 'text-red-700 font-bold';
    case '중':
      return 'text-amber-800 font-bold';
    case '하':
      return 'text-emerald-700 font-bold';
  }
}

export function SafetyDocPrintPreview({ doc }: SafetyDocPrintPreviewProps) {
  const isLandscape = doc.docType === 'risk_assessment';
  const approvalSlots = getApprovalLineSlots(doc.approvalLine);

  return (
    <article
      aria-label="인쇄용 문서 미리보기"
      className={`bg-white border border-slate-300 shadow-sm rounded-xl mx-auto p-5 sm:p-8 print:shadow-none print:border-0 print:rounded-none print:p-0 text-slate-900 ${
        isLandscape ? 'max-w-[1060px]' : 'max-w-[820px]'
      }`}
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
            {doc.docType === 'risk_assessment'
              ? doc.guidelineReference
              : doc.docType === 'tbm_log'
                ? '산업안전보건법 기준 작업 전 안전점검회의(TBM) 기록'
                : '현장 사전·수시 안전보건 점검 체크리스트'}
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
      {doc.docType === 'risk_assessment' && (
        <div className="mt-4 space-y-4">
          <div className="bg-[#EFF6FF] border border-blue-200 px-3.5 py-2.5 text-xs sm:text-[13px] text-[#1E3A8A]">
            <strong className="font-bold">평가 개요:</strong> {doc.overview}
          </div>

          {doc.attachedPhotos && doc.attachedPhotos.length > 0 && (
            <section className="break-inside-avoid">
              <h3 className="bg-[#1E3A8A] text-white font-bold px-3 py-1.5 text-xs">
                현장 위험요인 사진 대지 ({doc.attachedPhotos.length}장)
              </h3>
              <div
                className={`border border-t-0 border-slate-300 p-2.5 grid gap-2.5 ${
                  doc.attachedPhotos.length <= 2
                    ? 'grid-cols-1 sm:grid-cols-2'
                    : 'grid-cols-2 sm:grid-cols-4'
                }`}
              >
                {doc.attachedPhotos.map((photo, idx) => (
                  <figure
                    key={photo.id}
                    className="border border-slate-300 bg-white flex flex-col overflow-hidden"
                  >
                    <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
                      <img
                        src={photo.dataUrl}
                        alt={`현장 위험요인 사진 ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-1 left-1 px-1.5 py-0.5 bg-[#1E3A8A]/90 text-white text-[10px] font-bold">
                        사진 {idx + 1}
                      </span>
                    </div>
                    <figcaption className="px-2 py-1.5 text-[11px] text-slate-800 leading-snug border-t border-slate-200 bg-slate-50/70">
                      {photo.finding || photo.caption || `현장 촬영 사진 ${idx + 1}`}
                    </figcaption>
                  </figure>
                ))}
              </div>
            </section>
          )}

          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-slate-300 text-xs">
              <thead>
                <tr className="bg-[#1E3A8A] text-white">
                  <th className="border border-blue-800 px-2 py-2 text-center w-9">
                    No
                  </th>
                  <th className="border border-blue-800 px-2.5 py-2 text-left min-w-[170px]">
                    유해·위험요인
                  </th>
                  <th className="border border-blue-800 px-2.5 py-2 text-left min-w-[140px]">
                    현재 안전조치
                  </th>
                  <th className="border border-blue-800 px-1.5 py-2 text-center w-11 whitespace-nowrap">
                    빈도
                  </th>
                  <th className="border border-blue-800 px-1.5 py-2 text-center w-11 whitespace-nowrap">
                    강도
                  </th>
                  <th className="border border-blue-800 px-1.5 py-2 text-center w-20 whitespace-nowrap">
                    위험성(3×3)
                  </th>
                  <th className="border border-blue-800 px-2.5 py-2 text-left min-w-[200px]">
                    감소대책
                  </th>
                  <th className="border border-blue-800 px-1.5 py-2 text-center w-24 whitespace-nowrap">
                    개선 후 위험성
                  </th>
                </tr>
              </thead>
              <tbody>
                {doc.rows.map((row, idx) => {
                  const before = calculateRiskLevel(row.frequency, row.severity);
                  const after = calculateRiskLevel(
                    row.afterFrequency,
                    row.afterSeverity
                  );
                  return (
                    <tr
                      key={row.id}
                      className={idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}
                    >
                      <td className="border border-slate-300 px-2 py-2 text-center font-mono tabular-nums text-slate-600">
                        {idx + 1}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-2 font-semibold text-slate-900 leading-relaxed">
                        {row.hazardFactor}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-2 text-slate-700 leading-relaxed">
                        {row.currentMeasure}
                      </td>
                      <td className="border border-slate-300 px-1.5 py-2 text-center font-mono tabular-nums font-bold">
                        {row.frequency}
                      </td>
                      <td className="border border-slate-300 px-1.5 py-2 text-center font-mono tabular-nums font-bold">
                        {row.severity}
                      </td>
                      <td
                        className={`border border-slate-300 px-1.5 py-2 text-center font-mono tabular-nums whitespace-nowrap ${getRiskGradeTextClass(
                          before.grade
                        )}`}
                      >
                        {before.score} ({before.grade})
                      </td>
                      <td className="border border-slate-300 px-2.5 py-2 text-slate-900 leading-relaxed">
                        {row.reductionMeasure}
                      </td>
                      <td
                        className={`border border-slate-300 px-1.5 py-2 text-center font-mono tabular-nums whitespace-nowrap ${getRiskGradeTextClass(
                          after.grade
                        )}`}
                      >
                        {after.score} ({after.grade})
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-slate-500">
            ※ 3×3 위험성 판정 기준: 빈도(1:낮음·2:보통·3:높음) × 강도(1:경미·2:휴업·3:중대재해) = 6~9(상·즉시개선), 3~4(중·개선필요), 1~2(하·허용가능)
          </p>
        </div>
      )}

      {doc.docType === 'tbm_log' && (
        <div className="mt-4 space-y-4 text-xs sm:text-[13px]">
          <section>
            <h3 className="bg-[#1E3A8A] text-white font-bold px-3 py-1.5 text-xs sm:text-sm">
              1. 작업 개요
            </h3>
            <div className="border border-t-0 border-slate-300 px-3 py-2.5 leading-relaxed">
              {doc.workSummary}
            </div>
          </section>

          <section>
            <h3 className="bg-[#1E3A8A] text-white font-bold px-3 py-1.5 text-xs sm:text-sm">
              2. 주요 위험요인 및 현장 대책
            </h3>
            <table className="w-full border-collapse border border-t-0 border-slate-300 text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-800">
                  <th className="border border-slate-300 px-2 py-1.5 text-center w-10">
                    No
                  </th>
                  <th className="border border-slate-300 px-2.5 py-1.5 text-left w-[45%]">
                    주요 위험요인
                  </th>
                  <th className="border border-slate-300 px-2.5 py-1.5 text-left">
                    현장 예방 대책
                  </th>
                </tr>
              </thead>
              <tbody>
                {doc.hazards.map((item, idx) => (
                  <tr
                    key={item.id}
                    className={idx % 2 === 1 ? 'bg-slate-50/60' : 'bg-white'}
                  >
                    <td className="border border-slate-300 px-2 py-2 text-center font-mono tabular-nums text-slate-600">
                      {idx + 1}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-2 font-semibold text-slate-900 leading-relaxed">
                      {item.hazard}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-2 text-slate-700 leading-relaxed">
                      {item.countermeasure}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <section className="sm:col-span-7">
              <h3 className="bg-[#1E3A8A] text-white font-bold px-3 py-1.5 text-xs sm:text-sm">
                3. 필수 안전수칙
              </h3>
              <ol className="border border-t-0 border-slate-300 px-3 py-2.5 space-y-1.5 list-decimal list-inside leading-relaxed">
                {doc.safetyRules.map((rule, i) => (
                  <li key={i}>{rule}</li>
                ))}
              </ol>
            </section>
            <section className="sm:col-span-5">
              <h3 className="bg-[#1E3A8A] text-white font-bold px-3 py-1.5 text-xs sm:text-sm">
                4. 필수 착용 보호구
              </h3>
              <ul className="border border-t-0 border-slate-300 px-3 py-2.5 space-y-1.5 leading-relaxed">
                {doc.ppeItems.map((ppe, i) => (
                  <li key={i}>□ {ppe}</li>
                ))}
              </ul>
            </section>
          </div>

          <section>
            <h3 className="bg-[#1E3A8A] text-white font-bold px-3 py-1.5 text-xs sm:text-sm">
              5. 현장 질의응답 (Q&amp;A)
            </h3>
            <div className="border border-t-0 border-slate-300 divide-y divide-slate-200">
              {doc.qaItems.map((qa, idx) => (
                <div key={qa.id} className="px-3 py-2 space-y-1">
                  <p className="font-bold text-slate-900">
                    Q{idx + 1}. {qa.question}
                  </p>
                  <p className="text-slate-700">
                    A{idx + 1}. {qa.answer}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h3 className="bg-[#1E3A8A] text-white font-bold px-3 py-1.5 text-xs sm:text-sm">
              6. 참석자 서명란
            </h3>
            <table className="w-full border-collapse border border-t-0 border-slate-300 text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-800">
                  <th className="border border-slate-300 px-2 py-1.5 text-center w-10">
                    No
                  </th>
                  <th className="border border-slate-300 px-2 py-1.5 text-center w-28">
                    성명
                  </th>
                  <th className="border border-slate-300 px-2 py-1.5 text-center w-32">
                    역할(직책)
                  </th>
                  <th className="border border-slate-300 px-2 py-1.5 text-center">
                    건강·보호구 상태
                  </th>
                  <th className="border border-slate-300 px-2 py-1.5 text-center w-28">
                    서명
                  </th>
                </tr>
              </thead>
              <tbody>
                {doc.attendees.map((att, idx) => (
                  <tr key={att.id}>
                    <td className="border border-slate-300 px-2 py-2 text-center font-mono tabular-nums text-slate-600">
                      {idx + 1}
                    </td>
                    <td className="border border-slate-300 px-2 py-2 text-center font-medium text-slate-900">
                      {att.name}
                    </td>
                    <td className="border border-slate-300 px-2 py-2 text-center text-slate-700">
                      {att.role}
                    </td>
                    <td className="border border-slate-300 px-2 py-2 text-center text-slate-700">
                      {att.healthStatus}
                    </td>
                    <td className="border border-slate-300 px-2 py-2 text-center text-slate-400">
                      (서명)
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      )}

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
          <span>여수엑스포관리(주) 안전보건 서류 진단 매뉴얼</span>
          <span className="font-mono tabular-nums">{doc.meta.date}</span>
        </div>
      </footer>
    </article>
  );
}
