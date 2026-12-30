import React from 'react';
import type { PtwPermitDoc } from '../types/safetyDocGen';
import {
  CONFINED_PROPER_AIR_STANDARD,
  getPtwPermitMeta,
  PTW_ATTACHMENT_OPTIONS,
} from '../utils/ptwTemplates';

interface PtwPermitPrintPreviewProps {
  doc: PtwPermitDoc;
}

const markBox = (checked: boolean) => (checked ? '☑' : '□');
const markCircle = (checked: boolean) => (checked ? '◉' : '○');

export const PtwPermitPrintPreview: React.FC<PtwPermitPrintPreviewProps> = ({
  doc,
}) => {
  const { ptw } = doc;
  const meta = getPtwPermitMeta(ptw.permitType);

  return (
    <div className="space-y-3 text-[11px] text-slate-900">
      {/* Official Attachment Label */}
      <p className="text-xs font-bold text-slate-800">
        {meta.attachmentNo}{' '}
        {ptw.permitType === 'general'
          ? '일반작업허가서(비일상·비정형 작업, 유지, 보수, 점검, 급유, 청소, 혼재작업 등)'
          : meta.formTitle}
      </p>

      {/* Outer Official Form Border Box */}
      <div className="border-2 border-slate-900">
        {/* Title & Header Block */}
        <div className="border-b border-slate-800 p-3 space-y-2">
          <h2 className="text-center text-lg font-extrabold tracking-wide underline underline-offset-4">
            {meta.formTitle}
          </h2>

          {ptw.permitType === 'confined' ? (
            <div className="space-y-1 text-[11px] pt-1">
              <p>
                ㅇ 신청인 : 부서 <span className="font-semibold underline px-2">{ptw.applicantDept || '　　　'}</span>
                직책 <span className="font-semibold underline px-2">{ptw.applicantPosition || '　　'}</span>
                성명 <span className="font-semibold underline px-2">{ptw.applicantName || '　　　'}</span> (서명)
              </p>
              <p>
                ㅇ 작업수행시간 : <span className="font-semibold">{ptw.workPeriod}</span>
              </p>
              <p>
                ㅇ 작업장소 : <span className="font-semibold">{ptw.workArea}</span>
              </p>
              <p>
                ㅇ 작업내용 : <span className="font-semibold">{ptw.workOverview}</span>
              </p>
              <p>
                ㅇ 내부 연락방법(필요시 번호 기재) :{' '}
                <span className="font-semibold">{ptw.confinedContactMethod}</span>
              </p>
              <p className="text-[10.5px] font-bold text-slate-800 pt-1">
                위 공간에서의 작업 허가는 당일 최대 8시간까지만 유효하며, 다음의 조건하에서만 허가함.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-1 gap-x-4 text-[11px] pt-1">
              <p>
                허가번호 : <span className="font-mono font-semibold">{ptw.permitNumber}</span>
              </p>
              <p>
                허가일시 : <span className="font-mono font-semibold">{ptw.permitDateTime}</span>
              </p>
              <p className="sm:col-span-2">
                신 청 자 : 부서 <span className="font-semibold px-1.5">{ptw.applicantDept || '　　'}</span>
                직책 <span className="font-semibold px-1.5">{ptw.applicantPosition || '　　'}</span>
                성명 <span className="font-semibold px-1.5">{ptw.applicantName || '　　　'}</span> (서명)
              </p>
              <p className="sm:col-span-2">
                작업허가기간 : <span className="font-mono font-semibold">{ptw.workPeriod}</span>
              </p>
            </div>
          )}
        </div>

        {/* === GENERAL / HOTWORK BODY === */}
        {(ptw.permitType === 'general' || ptw.permitType === 'hotwork') && (
          <>
            <table className="w-full border-collapse text-[11px]">
              <tbody>
                <tr>
                  <th className="w-24 border-b border-r border-slate-800 bg-slate-100 p-1.5 text-center font-bold">
                    작업장소 및<br />설비(기기)
                  </th>
                  <td className="border-b border-slate-800 p-1.5">
                    <div className="grid grid-cols-2 gap-1">
                      <span>정비작업 신청번호 : {ptw.maintenanceReqNo || '-'}</span>
                      <span>장치번호 : {ptw.deviceNo || '-'}</span>
                      <span>작업지역(장소) : {ptw.workArea}</span>
                      <span>장치명 : {ptw.deviceName || '-'}</span>
                    </div>
                  </td>
                </tr>
                <tr>
                  <th className="border-b border-r border-slate-800 bg-slate-100 p-1.5 text-center font-bold">
                    작업 개요
                  </th>
                  <td className="border-b border-slate-800 p-1.5 whitespace-pre-wrap">
                    {ptw.workOverview}
                  </td>
                </tr>
                <tr>
                  <th className="border-b border-r border-slate-800 bg-slate-100 p-1.5 text-center font-bold">
                    첨부서류
                  </th>
                  <td className="border-b border-slate-800 p-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-x-3 gap-y-1">
                        {PTW_ATTACHMENT_OPTIONS.map((opt) => (
                          <span key={opt}>
                            ㅇ {opt} {markBox(ptw.attachments.includes(opt))}
                          </span>
                        ))}
                      </div>
                      <div className="border-l border-slate-400 pl-2 text-[10.5px]">
                        <div>
                          작업절차서 {markBox(ptw.hasWorkProcedure === '유')}유{' '}
                          {markBox(ptw.hasWorkProcedure === '무')}무
                        </div>
                        <div>
                          변화·작업상이 {markBox(ptw.hasChangeOrDiff === '유')}유{' '}
                          {markBox(ptw.hasChangeOrDiff === '무')}무
                        </div>
                      </div>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Safety Requirements */}
            <div className="border-b border-slate-800">
              <div className="bg-slate-100 border-b border-slate-800 px-2.5 py-1 flex items-center justify-between">
                <span className="font-bold">안전조치 요구사항</span>
                <span className="text-[10px]">
                  * 필요한 부분에 ☑ 표시, 확인은 ◉ 표시
                </span>
              </div>
              <div
                className={`p-2 grid gap-x-4 gap-y-1 ${
                  ptw.permitType === 'hotwork' ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2'
                }`}
              >
                {ptw.safetyChecks.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-1 text-[10.5px]"
                  >
                    <span>ㅇ {item.label}</span>
                    <span className="font-mono shrink-0">
                      {markBox(item.required)} {markCircle(item.checked)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Supplementary Permits */}
            <div className="border-b border-slate-800">
              <div className="bg-slate-100 border-b border-slate-800 px-2.5 py-1 flex items-center justify-between">
                <span className="font-bold">보충작업허가</span>
                <span className="text-[10px]">* 필요한 보충작업 체크</span>
              </div>
              <table className="w-full border-collapse text-[10.5px]">
                <tbody>
                  {ptw.supplementaryPermits.map((sup) => (
                    <tr key={sup.id} className="border-b border-slate-300 last:border-b-0">
                      <td className="w-24 border-r border-slate-800 p-1.5 text-center font-bold bg-slate-50">
                        {sup.label} {markBox(sup.enabled)}
                      </td>
                      <td className="p-1.5">
                        <div>{sup.note}</div>
                        <div className="text-[10px] text-slate-600 mt-0.5">
                          허가기간: {sup.period || '　　 ~ 　　'} / 확인자: {sup.confirmer || '　　　'} (서명)
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Gas Concentration Table */}
            <table className="w-full border-collapse text-[10.5px] border-b border-slate-800">
              <tbody>
                <tr className="bg-slate-100 border-b border-slate-800">
                  <th
                    className="w-16 border-r border-slate-800 p-1 text-center font-bold align-middle"
                    rowSpan={ptw.gasMeasurements.length + 1}
                  >
                    가스<br />농도<br />측정
                  </th>
                  <th className="border-r border-slate-800 p-1 text-center font-bold">물질명</th>
                  <th className="border-r border-slate-800 p-1 text-center font-bold">결과</th>
                  <th className="border-r border-slate-800 p-1 text-center font-bold">측정시간</th>
                  <th className="p-1 text-center font-bold">측정자/확인자</th>
                </tr>
                {ptw.gasMeasurements.map((g) => (
                  <tr key={g.id} className="border-b border-slate-300 last:border-b-0">
                    <td className="border-r border-slate-800 p-1 text-center font-semibold">{g.substance}</td>
                    <td className="border-r border-slate-800 p-1 text-center font-mono">{g.result}</td>
                    <td className="border-r border-slate-800 p-1 text-center font-mono">{g.measuredAt}</td>
                    <td className="p-1 text-center">{g.measurer}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {/* === ELECTRICAL BODY (<첨부 4>) === */}
        {ptw.permitType === 'electrical' && (
          <>
            <table className="w-full border-collapse text-[11px] border-b border-slate-800">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-800">
                  <th className="border-r border-slate-800 p-1.5 text-center font-bold">
                    전기차단이 요구되는 기기
                  </th>
                  <th className="border-r border-slate-800 p-1.5 text-center font-bold">
                    제어실 차단기 번호
                  </th>
                  <th className="p-1.5 text-center font-bold">관련 작업허가</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border-r border-slate-800 p-2 align-top">
                    {ptw.deviceName}
                  </td>
                  <td className="border-r border-slate-800 p-2 align-top font-mono">
                    {ptw.deviceNo || '-'}
                  </td>
                  <td className="p-2 align-top space-y-1">
                    <div>· 화기작업허가: {markBox(ptw.relatedHotwork)}</div>
                    <div>· 일반위험작업허가: {markBox(ptw.relatedGeneral)}</div>
                  </td>
                </tr>
              </tbody>
            </table>

            <div className="border-b border-slate-800 p-2.5 space-y-2">
              <div className="flex items-center justify-between border-b border-slate-300 pb-1">
                <span className="font-bold">안전조치요구사항</span>
                <span className="text-[10px]">* 필요한 부분에 ☑ 표시, 확인은 ◉ 표시</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {(['제어반', '현장기기, 기타'] as const).map((groupName) => (
                  <div key={groupName} className="space-y-1">
                    <p className="font-bold underline text-center">{groupName}</p>
                    {ptw.safetyChecks
                      .filter((c) => c.group === groupName)
                      .map((item) => (
                        <div key={item.id} className="flex justify-between gap-2">
                          <span>ㅇ {item.label}</span>
                          <span className="font-mono">
                            {markBox(item.required)} {markCircle(item.checked)}
                          </span>
                        </div>
                      ))}
                  </div>
                ))}
              </div>
              {ptw.safetyChecks
                .filter((c) => c.group === '공통')
                .map((item) => (
                  <div
                    key={item.id}
                    className="flex justify-between gap-2 pt-1.5 border-t border-slate-300 font-semibold"
                  >
                    <span>ㅇ {item.label}</span>
                    <span className="font-mono">
                      {markBox(item.required)} {markCircle(item.checked)}
                    </span>
                  </div>
                ))}
            </div>
          </>
        )}

        {/* === CONFINED SPACE BODY (<첨부 5>) === */}
        {ptw.permitType === 'confined' && (
          <>
            <div className="border-b border-slate-800 px-2.5 py-1.5 font-bold">
              1. 화기작업허가 필요유무: {markBox(ptw.relatedHotwork)} 필요{' '}
              {markBox(!ptw.relatedHotwork)} 불필요
            </div>
            <div className="border-b border-slate-800">
              <div className="bg-slate-100 border-b border-slate-800 px-2.5 py-1 font-bold">
                2. 안전조치 요구사항
              </div>
              <table className="w-full border-collapse text-[10.5px]">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-800">
                    <th className="border-r border-slate-800 p-1 text-center font-bold">확인항목</th>
                    <th className="w-20 border-r border-slate-800 p-1 text-center font-bold">해당여부</th>
                    <th className="w-20 p-1 text-center font-bold">확인결과</th>
                  </tr>
                </thead>
                <tbody>
                  {ptw.safetyChecks.map((item) => (
                    <tr key={item.id} className="border-b border-slate-300 last:border-b-0">
                      <td className="border-r border-slate-800 px-2 py-1">{item.label}</td>
                      <td className="border-r border-slate-800 p-1 text-center font-semibold">
                        {item.required ? '해당' : '-'}
                      </td>
                      <td className="p-1 text-center font-semibold">
                        {item.checked ? '적정(확인)' : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="border-b border-slate-800">
              <div className="bg-slate-100 border-b border-slate-800 px-2.5 py-1 font-bold">
                3. 산소 및 유해가스 농도 측정결과
              </div>
              <table className="w-full border-collapse text-[10.5px]">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-800">
                    <th className="border-r border-slate-800 p-1 text-center font-bold">측정물질명</th>
                    <th className="border-r border-slate-800 p-1 text-center font-bold">측정농도</th>
                    <th className="border-r border-slate-800 p-1 text-center font-bold">측정시간</th>
                    <th className="border-r border-slate-800 p-1 text-center font-bold">측정자</th>
                    <th className="p-1 text-center font-bold">감시인 확인</th>
                  </tr>
                </thead>
                <tbody>
                  {ptw.gasMeasurements.map((g) => (
                    <tr key={g.id} className="border-b border-slate-300 last:border-b-0">
                      <td className="border-r border-slate-800 p-1 text-center font-semibold">
                        {g.substance}
                      </td>
                      <td className="border-r border-slate-800 p-1 text-center font-mono">
                        {g.result}
                      </td>
                      <td className="border-r border-slate-800 p-1 text-center font-mono">
                        {g.measuredAt}
                      </td>
                      <td className="border-r border-slate-800 p-1 text-center">{g.measurer}</td>
                      <td className="p-1 text-center">{g.watcher}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-[9.5px] text-slate-700 px-2 py-1 border-t border-slate-400">
                {CONFINED_PROPER_AIR_STANDARD}
              </p>
            </div>

            <div className="border-b border-slate-800 p-2">
              <p className="font-bold mb-1">4. 특별조치 필요사항 :</p>
              <p className="text-[10.5px] whitespace-pre-wrap pl-2">
                {ptw.specialNotes || '-'}
              </p>
            </div>

            <div className="border-b border-slate-800 p-2">
              <p className="font-bold mb-1">5. 작업자 정보</p>
              <div className="grid grid-cols-3 gap-2 text-[10.5px]">
                <div>관리감독자: {ptw.confinedSupervisor || '　　　'} (서명)</div>
                <div>감시인: {ptw.confinedWatcher || '　　　'} (서명)</div>
                <div>작업자: {ptw.confinedWorkers || '　　　'} (서명)</div>
              </div>
            </div>
          </>
        )}

        {/* === HEIGHT WORK BODY (<첨부 6>) === */}
        {ptw.permitType === 'height' && (
          <>
            <table className="w-full border-collapse text-[11px] border-b border-slate-800">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-800">
                  <th className="border-r border-slate-800 p-1.5 text-center font-bold">
                    고소작업 신청번호 / 장소
                  </th>
                  <th className="border-r border-slate-800 p-1.5 text-center font-bold">
                    작업내용
                  </th>
                  <th className="p-1.5 text-center font-bold">관련 작업허가</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border-r border-slate-800 p-2 space-y-1">
                    <div>신청번호: {ptw.maintenanceReqNo || '-'}</div>
                    <div>작업지역/장소: {ptw.workArea}</div>
                  </td>
                  <td className="border-r border-slate-800 p-2 whitespace-pre-wrap">
                    {ptw.workOverview}
                  </td>
                  <td className="p-2 space-y-1">
                    <div>ㅇ 화기작업허가: {markBox(ptw.relatedHotwork)}</div>
                    <div>ㅇ 일반위험작업허가: {markBox(ptw.relatedGeneral)}</div>
                  </td>
                </tr>
              </tbody>
            </table>

            <div className="border-b border-slate-800">
              <div className="bg-slate-100 border-b border-slate-800 px-2.5 py-1 flex justify-between">
                <span className="font-bold">안전조치 요구사항</span>
                <span className="text-[10px]">* 필요한 부분에 ☑ 표시, 확인은 ◉ 표시</span>
              </div>
              <table className="w-full border-collapse text-[10.5px]">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-800">
                    <th className="border-r border-slate-800 p-1 text-center font-bold">확인 사항</th>
                    <th className="w-16 border-r border-slate-800 p-1 text-center font-bold">필요</th>
                    <th className="w-16 p-1 text-center font-bold">확인</th>
                  </tr>
                </thead>
                <tbody>
                  {ptw.safetyChecks.map((item) => (
                    <tr key={item.id} className="border-b border-slate-300 last:border-b-0">
                      <td className="border-r border-slate-800 px-2 py-1">{item.label}</td>
                      <td className="border-r border-slate-800 p-1 text-center font-mono">
                        {markBox(item.required)}
                      </td>
                      <td className="p-1 text-center font-mono">{markCircle(item.checked)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* === DIVING WORK BODY (<첨부 7>) === */}
        {ptw.permitType === 'diving' && (
          <div className="p-2.5 space-y-3 border-b border-slate-800">
            <div>
              <p className="font-bold mb-1">□ 잠수계획 개요</p>
              <table className="w-full border-collapse border border-slate-800 text-[10.5px]">
                <tbody>
                  <tr className="border-b border-slate-800">
                    <th className="w-24 border-r border-slate-800 bg-slate-100 p-1">항명</th>
                    <td className="border-r border-slate-800 p-1">{ptw.divingPort}</td>
                    <th className="w-24 border-r border-slate-800 bg-slate-100 p-1">대상시설</th>
                    <td className="p-1">{ptw.divingFacility}</td>
                  </tr>
                  <tr className="border-b border-slate-800">
                    <th className="border-r border-slate-800 bg-slate-100 p-1">수심</th>
                    <td className="border-r border-slate-800 p-1">{ptw.divingDepth || '-'}</td>
                    <th className="border-r border-slate-800 bg-slate-100 p-1">잠수방법</th>
                    <td className="p-1 font-bold">{ptw.divingMethod}</td>
                  </tr>
                  <tr className="border-b border-slate-800">
                    <th className="border-r border-slate-800 bg-slate-100 p-1">잠수장비</th>
                    <td className="border-r border-slate-800 p-1">{ptw.divingEquipment}</td>
                    <th className="border-r border-slate-800 bg-slate-100 p-1">입수지/출수지</th>
                    <td className="p-1">{ptw.divingEntryExit || '-'}</td>
                  </tr>
                  <tr className="border-b border-slate-800">
                    <th className="border-r border-slate-800 bg-slate-100 p-1">시작~종료</th>
                    <td className="border-r border-slate-800 p-1 font-mono">
                      {ptw.divingStartTime} ~ {ptw.divingEndTime} ({ptw.divingDuration})
                    </td>
                    <th className="border-r border-slate-800 bg-slate-100 p-1">기상/해상</th>
                    <td className="p-1">
                      {ptw.divingWeather} / {ptw.divingSeaState}
                    </td>
                  </tr>
                </tbody>
              </table>
              <p className="text-[9.5px] text-slate-600 mt-1">
                * 잠수시간은 감압시간 포함이며 1일 6시간 이내 / 1주 34시간 이내로 작업(고기압 작업에 관한 기준 제6조)
              </p>
            </div>

            <div>
              <p className="font-bold mb-1">□ 작업 인원</p>
              <table className="w-full border-collapse border border-slate-800 text-[10.5px]">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-800">
                    <th className="border-r border-slate-800 p-1">직책</th>
                    <th className="border-r border-slate-800 p-1">성명</th>
                    <th className="border-r border-slate-800 p-1">위치</th>
                    <th className="border-r border-slate-800 p-1">교육 여부</th>
                    <th className="border-r border-slate-800 p-1">보호구 지급</th>
                    <th className="p-1">자격여부</th>
                  </tr>
                </thead>
                <tbody>
                  {ptw.divingCrew.map((c) => (
                    <tr key={c.id} className="border-b border-slate-300 last:border-b-0">
                      <td className="border-r border-slate-800 p-1 text-center font-semibold">{c.role}</td>
                      <td className="border-r border-slate-800 p-1 text-center">{c.name}</td>
                      <td className="border-r border-slate-800 p-1 text-center">{c.position}</td>
                      <td className="border-r border-slate-800 p-1 text-center">{c.educated}</td>
                      <td className="border-r border-slate-800 p-1 text-center">{c.ppeProvided}</td>
                      <td className="p-1 text-center">{c.qualified}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div>
              <p className="font-bold mb-1">□ 현장 안전점검</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 border border-slate-800 text-[10.5px]">
                {ptw.safetyChecks.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between px-2 py-1 border-b border-r border-slate-300"
                  >
                    <span>{item.label}</span>
                    <span className="font-mono">{markBox(item.checked)}</span>
                  </div>
                ))}
              </div>
              <div className="mt-1 text-[10px] text-slate-700">
                (스쿠버 방식) 산소통 내 성분측정 — CO: {ptw.divingScubaCo || '___'}ppm (승인기준 20ppm이하) / O₂:{' '}
                {ptw.divingScubaO2 || '___'}%vol (승인기준 18~23.5%vol)
              </div>
            </div>

            <div>
              <p className="font-bold mb-1">□ 잠수작업 전 특이사항(재해예방대책 등)</p>
              <table className="w-full border-collapse border border-slate-800 text-[10.5px]">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-800">
                    <th className="w-1/2 border-r border-slate-800 p-1">특이사항(유해·위험요인 등)</th>
                    <th className="w-1/2 p-1">대책</th>
                  </tr>
                </thead>
                <tbody>
                  {ptw.divingHazards.map((h) => (
                    <tr key={h.id} className="border-b border-slate-300 last:border-b-0">
                      <td className="border-r border-slate-800 p-1.5">{h.hazard}</td>
                      <td className="p-1.5">{h.measure}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Common Footer Sections: Special Notes, Completion, Power Restore, Safety Confirm, Approver */}
        {ptw.permitType !== 'diving' && ptw.permitType !== 'confined' && (
          <table className="w-full border-collapse text-[11px] border-b border-slate-800">
            <tbody>
              <tr>
                <th className="w-24 border-r border-slate-800 bg-slate-100 p-1.5 text-center font-bold">
                  {ptw.permitType === 'height' ? '특별요구사항' : '기타 특별사항'}
                </th>
                <td className="p-2 whitespace-pre-wrap">
                  {ptw.specialNotes || '-'}
                </td>
              </tr>
              {(ptw.permitType === 'general' || ptw.permitType === 'hotwork') && (
                <tr className="border-t border-slate-800">
                  <th className="w-24 border-r border-slate-800 bg-slate-100 p-1.5 text-center font-bold">
                    작업완료
                  </th>
                  <td className="p-1.5 text-[10.5px]">
                    시간 : <span className="font-mono px-1">{ptw.completionTime || '　　　'}</span>
                    &nbsp;|&nbsp; 입회자(확인자) : <span className="px-1">{ptw.completionWitness || '　　　'}</span>
                    &nbsp;|&nbsp; 작업자 : <span className="px-1">{ptw.completionWorker || '　　　'}</span>
                    &nbsp;|&nbsp; 복원(조치)상태 : <span className="px-1">{ptw.restorationState || '　　　'}</span>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}

        {ptw.permitType === 'electrical' && (
          <div className="border-b border-slate-800 p-2 text-[10.5px] space-y-1">
            <p className="font-bold">
              전원복구 : 모든 작업이 완료된 후 운전부서의 입회자의 요청에 의해서만 전원을 복구하여야 한다.
            </p>
            <p>
              전원복구 요청자 : {ptw.powerRestoreRequester || '　　　　'} / 전원복구 시간 :{' '}
              {ptw.powerRestoreTime || '　　　　'}
            </p>
          </div>
        )}

        {/* Safety Confirmation Row */}
        <table className="w-full border-collapse text-[11px] border-b border-slate-800">
          <tbody>
            <tr>
              <th className="w-24 border-r border-slate-800 bg-slate-100 p-1.5 text-center font-bold" rowSpan={2}>
                안전조치<br />확인자
              </th>
              <td className="border-b border-slate-800 p-1.5" colSpan={3}>
                작업(공무)부서 책임자 : {ptw.safetyDeptManager || '　　　'} (서명) &nbsp;&nbsp;|&nbsp;&nbsp; 입회자 :{' '}
                {ptw.safetyWitness || '　　　'} (서명)
              </td>
            </tr>
            <tr>
              <td className="border-r border-slate-800 p-1.5 text-center">
                작업 전 {markBox(ptw.confirmBefore)}
              </td>
              <td className="border-r border-slate-800 p-1.5 text-center">
                작업 중 {markBox(ptw.confirmDuring)}
              </td>
              <td className="p-1.5 text-center">
                작업 후 {markBox(ptw.confirmAfter)}
              </td>
            </tr>
          </tbody>
        </table>

        {/* Approver & Cooperator Row */}
        <table className="w-full border-collapse text-[11px]">
          <tbody>
            <tr>
              <td className="w-1/2 border-r border-slate-800 p-2">
                <span className="font-bold">
                  {ptw.permitType === 'confined' ? '최종허가자' : '승인자'}
                </span>{' '}
                부서 <span className="px-1 font-semibold">{ptw.approverDept || '　　'}</span>
                직책 <span className="px-1 font-semibold">{ptw.approverPosition || '　　'}</span>
                성명 <span className="px-1 font-semibold">{ptw.approverName || '　　'}</span> (서명)
              </td>
              <td className="w-1/2 p-2">
                <span className="font-bold">관련부서 협조자</span> 부서{' '}
                <span className="px-1 font-semibold">{ptw.cooperatorDept || '　　'}</span>
                직책 <span className="px-1 font-semibold">{ptw.cooperatorPosition || '　　'}</span>
                성명 <span className="px-1 font-semibold">{ptw.cooperatorName || '　　'}</span> (서명)
              </td>
            </tr>
            {(ptw.permitType === 'general' || ptw.permitType === 'hotwork') && (
              <tr className="border-t border-slate-800">
                <td colSpan={2} className="p-1.5 text-[10.5px]">
                  <span className="font-bold">작업허가 연장</span> :{' '}
                  <span className="font-mono px-1">
                    {ptw.extensionPeriod || '년　　월　　일　　시 부터　　시 까지'}
                  </span>
                  <span className="float-right font-bold">승인자 　　　　 (서명)</span>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
