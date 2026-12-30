import { useState } from 'react';
import type { RiskAssessmentDoc, RiskAssessmentRow } from '../types/safetyDocGen';
import {
  getHighRiskActionRows,
  HIGH_RISK_ACTION_THRESHOLD,
  hydrateOfficialRiskRow,
  OFFICIAL_ACCIDENT_TYPES,
  OFFICIAL_DISEASE_TYPES,
} from '../utils/riskAssessmentTemplates';
import { calculateRiskLevel } from '../utils/safetyDocGenHelpers';

interface RiskAssessmentPrintPreviewProps {
  doc: RiskAssessmentDoc;
}

type PreviewSectionFilter = 'all' | 'form1' | 'form2' | 'form3';

function OfficialAttachmentBar({
  badge,
  title,
  blueSuffix,
}: {
  badge: string;
  title: string;
  blueSuffix?: string;
}) {
  return (
    <div className="pb-1 border-b border-slate-900">
      <div className="flex items-stretch gap-2">
        <div className="bg-[#23398B] text-white font-extrabold text-sm sm:text-base px-4 py-1.5 flex items-center justify-center shrink-0 min-w-[84px]">
          {badge}
        </div>
        <div className="flex-1 border border-slate-900 bg-white px-3.5 py-1.5 flex items-center font-extrabold text-sm sm:text-base text-slate-950 tracking-tight">
          <span>{title}</span>
          {blueSuffix && (
            <span className="text-[#1D4ED8] ml-0.5">{blueSuffix}</span>
          )}
        </div>
      </div>
    </div>
  );
}

export function RiskAssessmentPrintPreview({
  doc,
}: RiskAssessmentPrintPreviewProps) {
  const [filter, setFilter] = useState<PreviewSectionFilter>('all');

  const hydratedRows: RiskAssessmentRow[] = doc.rows.map((row, idx) =>
    hydrateOfficialRiskRow(row, idx, doc.meta.taskName, doc.meta.date)
  );
  const highRiskRows = getHighRiskActionRows(hydratedRows);
  const form1MinCount = Math.max(6, hydratedRows.length);
  const form2PadCount = Math.max(0, 6 - hydratedRows.length);
  const targetLabel =
    doc.inspectionTarget?.trim() ||
    `${doc.meta.location} — ${doc.meta.taskName}`;

  const showForm1 = filter === 'all' || filter === 'form1';
  const showForm2 = filter === 'all' || filter === 'form2';
  const showForm3 = filter === 'all' || filter === 'form3';

  return (
    <div className="space-y-6">
      {/* Screen-only Form Filter Strip (hidden during printing so full selected document prints cleanly) */}
      <div
        role="tablist"
        aria-label="위험성평가 공식 양식 미리보기 선택"
        className="print:hidden flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-100 border border-slate-200 p-1.5"
      >
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              { id: 'all', label: '전체 3종 모두 보기' },
              { id: 'form1', label: '붙임 1 · 순회점검 조사표' },
              { id: 'form2', label: '붙임 2 · 실시 보고서' },
              {
                id: 'form3',
                label: `붙임 3 · 감소대책 실행 (${highRiskRows.length}건)`,
              },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={filter === item.id}
              onClick={() => setFilter(item.id)}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-bold transition-colors ${
                filter === item.id
                  ? 'bg-[#1E3A8A] text-white'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <span className="text-[11px] font-medium text-slate-600 px-2">
          PDF 저장 시 붙임 1(세로)·붙임 2(가로)·붙임 3(가로)이 모두 A4 규격으로
          출력됩니다.
        </span>
      </div>

      {/* ==================== 붙임 1: 유해·위험요인 파악 조사표(순회점검) ==================== */}
      {showForm1 && (
        <section
          aria-label="붙임 1 유해·위험요인 파악 조사표"
          className="bg-white border border-slate-300 shadow-sm rounded-xl mx-auto p-5 sm:p-8 print:shadow-none print:border-0 print:rounded-none print:p-0 max-w-[820px] space-y-5 text-slate-950"
        >
          <OfficialAttachmentBar
            badge="붙임 1"
            title="위험성평가 유해·위험요인 파악 조사표(순회점검)"
          />

          <h2 className="text-center text-xl sm:text-2xl font-extrabold underline underline-offset-4 tracking-wide pt-1">
            유해·위험요인 파악 조사표
          </h2>

          <div className="border-2 border-slate-950">
            {/* Title Header Strip */}
            <div className="bg-slate-200/80 border-b border-slate-900 py-2.5 text-center font-extrabold text-sm sm:text-base">
              사업장 순회점검에 의한 유해·위험요인 조사표
            </div>

            {/* 실시방법 */}
            <div className="grid grid-cols-12 border-b border-slate-900 text-xs sm:text-[13px]">
              <div className="col-span-3 border-r border-slate-900 py-3 px-2 text-center font-bold flex items-center justify-center">
                실시방법
              </div>
              <div className="col-span-9 py-3 px-3.5 font-medium flex items-center">
                사업장 순회점검을 통한 유해·위험요인 도출
              </div>
            </div>

            {/* 수행자 성명 / 수행일시 */}
            <div className="px-4 pt-4 pb-3 space-y-1.5 text-xs sm:text-[13px]">
              <p>
                <span className="font-bold">수행자 성명 :</span>{' '}
                <span className="ml-1 font-medium">
                  {doc.assessorName?.trim() || '____________________'}
                </span>
              </p>
              <p>
                <span className="font-bold tracking-[0.2em]">수행일시</span>
                <span className="font-bold"> :</span>{' '}
                <span className="ml-1 font-mono tabular-nums font-medium">
                  {doc.meta.date}
                </span>
              </p>
            </div>

            {/* Main 2-Column Body: 유해·위험작업(대상) | 사고, 질병의 유형 */}
            <div className="px-4 pb-4 text-xs sm:text-[13px]">
              {/* Column Headings */}
              <div className="grid grid-cols-12">
                <div className="col-span-8 pr-3 border-r border-slate-900 pb-2.5">
                  <p className="font-bold underline underline-offset-4">
                    유해·위험작업(대상: {targetLabel})
                  </p>
                </div>
                <div className="col-span-4 pl-3 pb-2.5">
                  <p className="font-bold underline underline-offset-4">
                    사고, 질병의 유형
                  </p>
                </div>
              </div>

              {/* Paired Rows so (1)~(6+) align 1:1 horizontally with 사고, 질병의 유형 */}
              <ol className="divide-y divide-transparent">
                {Array.from({ length: form1MinCount }).map((_, idx) => {
                  const row = hydratedRows[idx];
                  return (
                    <li
                      key={row?.id ?? `f1-pad-${idx}`}
                      className="grid grid-cols-12"
                    >
                      <div className="col-span-8 pr-3 py-1 border-r border-slate-900 min-h-[28px] leading-snug flex gap-1.5">
                        <span className="font-mono shrink-0">({idx + 1})</span>
                        <span>
                          {row ? (
                            <>
                              <strong className="font-semibold">
                                {row.subTask}
                              </strong>
                              {row.hazardFactor ? ` — ${row.hazardFactor}` : ''}
                            </>
                          ) : (
                            ''
                          )}
                        </span>
                      </div>
                      <div className="col-span-4 pl-3 py-1 min-h-[28px] leading-snug font-medium text-slate-900">
                        {row ? row.accidentType : ''}
                      </div>
                    </li>
                  );
                })}
              </ol>

              {/* Footnote row preserving continuous vertical divider */}
              <div className="grid grid-cols-12">
                <div className="col-span-8 pr-3 border-r border-slate-900 min-h-[32px]" />
                <div className="col-span-4 pl-3 pt-3">
                  <p className="text-[11px] leading-relaxed text-slate-700">
                    ※ 파악한 작업의 결과, 발생시의 사고 또는 질병형태를 표시함
                  </p>
                </div>
              </div>
            </div>

            {/* Bottom Legend: 사고의 유형 (15종) + 질병의 유형 (5종) */}
            <div className="px-4 py-4 border-t border-slate-300 grid grid-cols-1 sm:grid-cols-3 gap-3 text-[11px] sm:text-xs">
              <div className="space-y-0.5">
                <p className="font-bold underline underline-offset-2 mb-1.5">
                  사고의 유형
                </p>
                {OFFICIAL_ACCIDENT_TYPES.slice(0, 8).map((item) => (
                  <p key={item}>{item}</p>
                ))}
              </div>
              <div className="space-y-0.5 sm:pt-5">
                {OFFICIAL_ACCIDENT_TYPES.slice(8).map((item) => (
                  <p key={item}>{item}</p>
                ))}
              </div>
              <div className="space-y-0.5">
                <p className="font-bold underline underline-offset-2 mb-1.5">
                  질병의 유형
                </p>
                {OFFICIAL_DISEASE_TYPES.map((item) => (
                  <p key={item}>{item}</p>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ==================== 붙임 2: 위험성평가 실시 보고서 양식 (15열) ==================== */}
      {showForm2 && (
        <section
          aria-label="붙임 2 위험성평가 실시 보고서 양식"
          className="bg-white border border-slate-300 shadow-sm rounded-xl mx-auto p-4 sm:p-6 print:shadow-none print:border-0 print:rounded-none print:p-0 print:break-before-page max-w-[1180px] space-y-4 text-slate-950"
        >
          <OfficialAttachmentBar
            badge="붙임 2"
            title="위험성평가 실시 보고서 양식"
          />

          <div className="overflow-x-auto">
            <table className="w-full border-collapse border-2 border-slate-950 text-[11px]">
              <thead>
                {/* Top Header Row: 작업공정명 | 위 험 성 평 가 | 평가일시 */}
                <tr className="bg-slate-200/80 text-slate-950">
                  <th
                    colSpan={5}
                    className="border border-slate-900 px-2.5 py-2.5 text-left font-bold"
                  >
                    작업공정명 :{' '}
                    <span className="font-extrabold">{doc.meta.taskName}</span>
                  </th>
                  <th
                    colSpan={7}
                    className="border border-slate-900 px-2 py-2.5 text-center text-base sm:text-lg font-extrabold tracking-[0.35em]"
                  >
                    위 험 성 평 가
                  </th>
                  <th
                    colSpan={3}
                    className="border border-slate-900 px-2.5 py-2.5 text-left font-bold whitespace-nowrap"
                  >
                    평가일시 :{' '}
                    <span className="font-mono tabular-nums">
                      {doc.meta.date}
                    </span>
                  </th>
                </tr>

                {/* Grouped Column Headers (Row 1) */}
                <tr className="bg-slate-200/70 text-slate-950">
                  <th
                    rowSpan={2}
                    className="border border-slate-900 px-1.5 py-1.5 text-center font-bold w-11"
                  >
                    분류
                    <br />
                    번호
                  </th>
                  <th
                    rowSpan={2}
                    className="border border-slate-900 px-1.5 py-1.5 text-center font-bold min-w-[78px]"
                  >
                    세부작업
                    <br />
                    내용
                  </th>
                  <th
                    colSpan={3}
                    className="border border-slate-900 px-1.5 py-1 text-center font-bold"
                  >
                    유해 위험요인 파악
                  </th>
                  <th
                    rowSpan={2}
                    className="border border-slate-900 px-1.5 py-1.5 text-center font-bold min-w-[78px]"
                  >
                    관련근거
                    <br />
                    (법적기준)
                  </th>
                  <th
                    rowSpan={2}
                    className="border border-slate-900 px-1.5 py-1.5 text-center font-bold min-w-[96px]"
                  >
                    현재의
                    <br />
                    안전보건조치
                  </th>
                  <th
                    colSpan={3}
                    className="border border-slate-900 px-1.5 py-1 text-center font-bold"
                  >
                    위 험 성
                  </th>
                  <th
                    rowSpan={2}
                    className="border border-slate-900 px-1.5 py-1.5 text-center font-bold min-w-[118px]"
                  >
                    위험성 감소대책
                  </th>
                  <th
                    rowSpan={2}
                    className="border border-slate-900 px-1 py-1.5 text-center font-bold w-12"
                  >
                    개선후
                    <br />
                    위험성
                  </th>
                  <th
                    rowSpan={2}
                    className="border border-slate-900 px-1 py-1.5 text-center font-bold w-16"
                  >
                    개선
                    <br />
                    예정일
                  </th>
                  <th
                    rowSpan={2}
                    className="border border-slate-900 px-1 py-1.5 text-center font-bold w-16"
                  >
                    완료일
                  </th>
                  <th
                    rowSpan={2}
                    className="border border-slate-900 px-1 py-1.5 text-center font-bold w-14"
                  >
                    담당자
                  </th>
                </tr>

                {/* Sub-Column Headers (Row 2) */}
                <tr className="bg-slate-200/70 text-slate-950">
                  <th className="border border-slate-900 px-1 py-1 text-center font-bold w-16">
                    유해위험
                    <br />
                    분류
                  </th>
                  <th className="border border-slate-900 px-1.5 py-1 text-center font-bold min-w-[72px]">
                    세부요인
                  </th>
                  <th className="border border-slate-900 px-1.5 py-1 text-center font-bold min-w-[118px]">
                    위험발생
                    <br />
                    상황 및 결과
                  </th>
                  <th className="border border-slate-900 px-1 py-1 text-center font-bold w-11">
                    가능성
                    <br />
                    (빈도)
                  </th>
                  <th className="border border-slate-900 px-1 py-1 text-center font-bold w-11">
                    중대성
                    <br />
                    (강도)
                  </th>
                  <th className="border border-slate-900 px-1 py-1 text-center font-bold w-11">
                    위험성
                  </th>
                </tr>
              </thead>

              <tbody>
                {hydratedRows.map((row) => {
                  const before = calculateRiskLevel(row.frequency, row.severity);
                  const after = calculateRiskLevel(
                    row.afterFrequency,
                    row.afterSeverity
                  );
                  const isHigh = before.score >= HIGH_RISK_ACTION_THRESHOLD;
                  return (
                    <tr key={row.id} className="align-top bg-white">
                      <td className="border border-slate-800 px-1 py-2 text-center font-mono font-bold">
                        {row.code}
                      </td>
                      <td className="border border-slate-800 px-1.5 py-2 leading-snug font-medium">
                        {row.subTask}
                      </td>
                      <td className="border border-slate-800 px-1 py-2 text-center leading-snug">
                        {row.hazardCategory}
                      </td>
                      <td className="border border-slate-800 px-1.5 py-2 leading-snug">
                        {row.hazardSubFactor}
                      </td>
                      <td className="border border-slate-800 px-1.5 py-2 leading-snug font-medium">
                        {row.hazardFactor}
                      </td>
                      <td className="border border-slate-800 px-1.5 py-2 leading-snug text-slate-700">
                        {row.legalBasis}
                      </td>
                      <td className="border border-slate-800 px-1.5 py-2 leading-snug">
                        {row.currentMeasure}
                      </td>
                      <td className="border border-slate-800 px-1 py-2 text-center font-mono font-bold align-middle">
                        {row.frequency}
                      </td>
                      <td className="border border-slate-800 px-1 py-2 text-center font-mono font-bold align-middle">
                        {row.severity}
                      </td>
                      <td
                        className={`border border-slate-800 px-1 py-2 text-center font-mono font-extrabold align-middle ${
                          isHigh
                            ? 'bg-red-50 text-red-700'
                            : 'text-slate-900'
                        }`}
                      >
                        {before.score}
                      </td>
                      <td className="border border-slate-800 px-1.5 py-2 leading-snug">
                        {row.reductionMeasure}
                      </td>
                      <td className="border border-slate-800 px-1 py-2 text-center font-mono font-bold text-emerald-800 align-middle">
                        {after.score}
                      </td>
                      <td className="border border-slate-800 px-1 py-2 text-center font-mono text-[10px] align-middle whitespace-nowrap">
                        {row.plannedDate || ''}
                      </td>
                      <td className="border border-slate-800 px-1 py-2 text-center font-mono text-[10px] align-middle whitespace-nowrap">
                        {row.completedDate || ''}
                      </td>
                      <td className="border border-slate-800 px-1 py-2 text-center align-middle">
                        {row.manager || ''}
                      </td>
                    </tr>
                  );
                })}
                {Array.from({ length: form2PadCount }).map((_, idx) => (
                  <tr key={`f2-pad-${idx}`} className="h-9 bg-white">
                    {Array.from({ length: 15 }).map((__, colIdx) => (
                      <td
                        key={colIdx}
                        className="border border-slate-800 px-1 py-1"
                      />
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="text-[11px] text-slate-600">
            ※ 3×3 위험성 판정 기준: 가능성(빈도 1~3) × 중대성(강도 1~3) —
            위험성 4 이상 항목은 &lt;붙임 3&gt; 위험성평가 감소대책 실행 보고서
            필수 작성
          </p>
        </section>
      )}

      {/* ==================== 붙임 3: 위험성평가 감소대책 실행 보고서 양식(위험성 4이상 작성) ==================== */}
      {showForm3 && (
        <div className="space-y-6">
          {(highRiskRows.length > 0 ? highRiskRows : [null]).map((row, idx) => {
            const before = row
              ? calculateRiskLevel(row.frequency, row.severity)
              : null;
            const after = row
              ? calculateRiskLevel(row.afterFrequency, row.afterSeverity)
              : null;
            const beforePhoto =
              row?.beforePhotoDataUrl ||
              (row
                ? doc.attachedPhotos?.[idx]?.dataUrl ??
                  doc.attachedPhotos?.[0]?.dataUrl
                : undefined);
            const afterPhoto = row?.afterPhotoDataUrl;

            return (
              <section
                key={row?.id ?? 'f3-blank'}
                aria-label={`붙임 3 위험성평가 감소대책 실행 보고서 ${idx + 1}`}
                className="bg-white border border-slate-300 shadow-sm rounded-xl mx-auto p-4 sm:p-6 print:shadow-none print:border-0 print:rounded-none print:p-0 print:break-before-page max-w-[1180px] space-y-4 text-slate-950"
              >
                <OfficialAttachmentBar
                  badge="붙임 3"
                  title="위험성평가 감소대책 실행 보고서 양식"
                  blueSuffix="(위험성 4이상 작성)"
                />

                <div className="grid grid-cols-1 lg:grid-cols-2 items-stretch gap-3 border-2 border-slate-950 p-1.5 bg-white">
                  {/* LEFT SIDE: 개선 전 */}
                  <table className="w-full h-full border-collapse border border-slate-900 text-xs">
                    <thead>
                      <tr className="bg-slate-200/80">
                        <th
                          colSpan={6}
                          className="border border-slate-900 py-2 text-center text-sm font-extrabold"
                        >
                          개선 전
                        </th>
                      </tr>
                      <tr className="bg-slate-100">
                        <th className="border border-slate-900 px-1.5 py-1.5 text-center font-bold w-[17%]">
                          공정명
                        </th>
                        <th className="border border-slate-900 px-1.5 py-1.5 text-center font-bold w-[13%]">
                          분류번호
                        </th>
                        <th
                          colSpan={4}
                          className="border border-slate-900 px-2 py-1.5 text-center font-bold"
                        >
                          개선 전 사진
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {/* Process / Code / Before Photo */}
                      <tr>
                        <td className="border border-slate-900 px-1.5 py-2 text-center align-middle font-semibold">
                          {row ? doc.meta.taskName : ''}
                        </td>
                        <td className="border border-slate-900 px-1.5 py-2 text-center align-middle font-mono font-bold">
                          {row?.code || ''}
                        </td>
                        <td
                          colSpan={4}
                          className="border border-slate-900 p-2 h-52 align-middle text-center bg-slate-50/40"
                        >
                          {beforePhoto ? (
                            <img
                              src={beforePhoto}
                              alt={`분류번호 ${row?.code} 개선 전 사진`}
                              className="max-h-48 w-full object-contain mx-auto"
                            />
                          ) : (
                            <span className="text-[11px] text-slate-400">
                              (개선 전 현장 사진)
                            </span>
                          )}
                        </td>
                      </tr>

                      {/* 유해위험요인 header */}
                      <tr className="bg-slate-100">
                        <th
                          colSpan={2}
                          className="border border-slate-900 px-2 py-1.5 text-center font-bold"
                        >
                          유해위험요인
                        </th>
                        <td
                          colSpan={4}
                          className="border border-slate-900 px-2 py-1.5 text-left text-[11px] font-medium bg-white"
                        >
                          {row?.hazardFactor || ''}
                        </td>
                      </tr>

                      {/* 분류 / 세부요인 / 관련근거 */}
                      <tr className="bg-slate-100">
                        <th
                          colSpan={2}
                          className="border border-slate-900 px-2 py-1 text-center font-bold"
                        >
                          분류
                        </th>
                        <th
                          colSpan={3}
                          className="border border-slate-900 px-2 py-1 text-center font-bold"
                        >
                          세부요인
                        </th>
                        <th className="border border-slate-900 px-2 py-1 text-center font-bold w-[31%]">
                          관련근거
                        </th>
                      </tr>
                      <tr>
                        <td
                          colSpan={2}
                          className="border border-slate-900 px-2 py-2 text-center"
                        >
                          {row?.hazardCategory || ''}
                        </td>
                        <td
                          colSpan={3}
                          className="border border-slate-900 px-2 py-2 text-center"
                        >
                          {row?.hazardSubFactor || ''}
                        </td>
                        <td className="border border-slate-900 px-2 py-2 text-center">
                          {row?.legalBasis || ''}
                        </td>
                      </tr>

                      {/* 현재 위험성평가 */}
                      <tr>
                        <th
                          rowSpan={3}
                          colSpan={2}
                          className="border border-slate-900 bg-slate-100 px-2 py-2 text-center font-bold align-middle"
                        >
                          현재
                          <br />
                          위험성평가
                        </th>
                        <th
                          colSpan={3}
                          className="border border-slate-900 bg-slate-100 px-1 py-1 text-center font-bold"
                        >
                          현재 위험성
                        </th>
                        <th
                          rowSpan={2}
                          className="border border-slate-900 bg-slate-100 px-2 py-1 text-center font-bold align-middle"
                        >
                          현재 안전보건조치
                        </th>
                      </tr>
                      <tr className="bg-slate-50">
                        <th className="border border-slate-900 px-1 py-1 text-center font-semibold w-[13%]">
                          가능성
                        </th>
                        <th className="border border-slate-900 px-1 py-1 text-center font-semibold w-[13%]">
                          중대성
                        </th>
                        <th className="border-2 border-red-600 px-1 py-1 text-center font-extrabold text-red-700 bg-red-50 w-[13%]">
                          위험성
                        </th>
                      </tr>
                      <tr>
                        <td className="border border-slate-900 px-1 py-3 text-center font-mono font-bold align-middle">
                          {row ? row.frequency : ''}
                        </td>
                        <td className="border border-slate-900 px-1 py-3 text-center font-mono font-bold align-middle">
                          {row ? row.severity : ''}
                        </td>
                        <td className="border-2 border-red-600 px-1 py-3 text-center font-mono text-sm font-extrabold text-red-700 bg-red-50/40 align-middle">
                          {before ? `${before.score}` : ''}
                        </td>
                        <td className="border border-slate-900 px-2 py-2 text-left text-[11px] leading-snug align-top">
                          {row?.currentMeasure || ''}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  {/* RIGHT SIDE: 개선 후 */}
                  <table className="w-full h-full border-collapse border border-slate-900 text-xs">
                    <thead>
                      <tr className="bg-slate-200/80">
                        <th
                          colSpan={4}
                          className="border border-slate-900 py-2 text-center text-sm font-extrabold"
                        >
                          개선 후
                        </th>
                      </tr>
                      <tr className="bg-slate-100">
                        <th
                          colSpan={2}
                          className="border border-slate-900 px-2 py-1.5 text-center font-bold w-[46%]"
                        >
                          감소대책
                        </th>
                        <th
                          colSpan={2}
                          className="border border-slate-900 px-2 py-1.5 text-center font-bold w-[54%]"
                        >
                          개선 후 사진
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {/* 감소대책 / 개선 후 사진 */}
                      <tr>
                        <td
                          colSpan={2}
                          className="border border-slate-900 p-2.5 align-top leading-relaxed h-52"
                        >
                          {row?.reductionMeasure || ''}
                        </td>
                        <td
                          colSpan={2}
                          className="border border-slate-900 p-2 h-52 align-middle text-center bg-slate-50/40"
                        >
                          {afterPhoto ? (
                            <img
                              src={afterPhoto}
                              alt={`분류번호 ${row?.code} 개선 후 사진`}
                              className="max-h-48 w-full object-contain mx-auto"
                            />
                          ) : (
                            <span className="text-[11px] text-slate-400">
                              (개선 후 현장 사진)
                            </span>
                          )}
                        </td>
                      </tr>

                      {/* 개선날짜 / 담당자 */}
                      <tr className="bg-slate-100">
                        <th
                          colSpan={2}
                          className="border border-slate-900 px-2 py-1.5 text-center font-bold"
                        >
                          개선날짜
                        </th>
                        <th
                          colSpan={2}
                          className="border border-slate-900 px-2 py-1.5 text-center font-bold"
                        >
                          담당자
                        </th>
                      </tr>
                      <tr>
                        <td
                          colSpan={2}
                          className="border border-slate-900 px-2 py-2.5 text-center font-mono tabular-nums"
                        >
                          {row ? row.completedDate || row.plannedDate || '' : ''}
                        </td>
                        <td
                          colSpan={2}
                          className="border border-slate-900 px-2 py-2.5 text-center font-semibold"
                        >
                          {row?.manager || ''}
                        </td>
                      </tr>

                      {/* 개선 후 위험성평가 */}
                      <tr>
                        <th
                          rowSpan={3}
                          className="border border-slate-900 bg-slate-100 px-2 py-2 text-center font-bold align-middle w-[28%]"
                        >
                          개선 후
                          <br />
                          위험성평가
                        </th>
                        <th
                          colSpan={3}
                          className="border border-slate-900 bg-slate-100 px-2 py-1 text-center font-bold"
                        >
                          개선 후 위험성
                        </th>
                      </tr>
                      <tr className="bg-slate-50">
                        <th className="border border-slate-900 px-1 py-1 text-center font-semibold w-[24%]">
                          가능성
                        </th>
                        <th className="border border-slate-900 px-1 py-1 text-center font-semibold w-[24%]">
                          중대성
                        </th>
                        <th className="border-2 border-red-600 px-1 py-1 text-center font-extrabold text-red-700 bg-red-50 w-[24%]">
                          위험성
                        </th>
                      </tr>
                      <tr>
                        <td className="border border-slate-900 px-1 py-3 text-center font-mono font-bold align-middle">
                          {row ? row.afterFrequency : ''}
                        </td>
                        <td className="border border-slate-900 px-1 py-3 text-center font-mono font-bold align-middle">
                          {row ? row.afterSeverity : ''}
                        </td>
                        <td className="border-2 border-red-600 px-1 py-3 text-center font-mono text-sm font-extrabold text-emerald-800 bg-white align-middle">
                          {after ? `${after.score}` : ''}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
