import React from 'react';
import { FileText, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import type {
  PtwPermitData,
  PtwPermitDoc,
  PtwPermitType,
} from '../types/safetyDocGen';
import {
  CONFINED_PROPER_AIR_STANDARD,
  createDefaultPtwPermitData,
  getPtwPermitMeta,
  PTW_ATTACHMENT_OPTIONS,
  PTW_PERMIT_OPTIONS,
  PTW_SUPPLEMENTARY_DETAIL_HINTS,
} from '../utils/ptwTemplates';

interface PtwPermitEditorProps {
  doc: PtwPermitDoc;
  onChange: (updater: (prev: PtwPermitDoc) => PtwPermitDoc) => void;
  onOpenOfficialPdf?: () => void;
}

export const PtwPermitEditor: React.FC<PtwPermitEditorProps> = ({
  doc,
  onChange,
  onOpenOfficialPdf,
}) => {
  const ptw = doc.ptw;
  const meta = getPtwPermitMeta(ptw.permitType);

  const patchPtw = (patch: Partial<PtwPermitData>) => {
    onChange((prev) => ({
      ...prev,
      ptw: { ...prev.ptw, ...patch },
    }));
  };

  const handleSwitchPermitType = (nextType: PtwPermitType) => {
    if (nextType === ptw.permitType) return;
    const fresh = createDefaultPtwPermitData({
      ptwType: nextType,
      department: ptw.applicantDept,
      taskName: ptw.workOverview || doc.meta.taskName,
      location: ptw.workArea || doc.meta.location,
      equipmentAndMaterials: ptw.deviceName || doc.meta.equipmentAndMaterials,
      date: doc.meta.date,
    });
    const nextMeta = getPtwPermitMeta(nextType);
    onChange((prev) => ({
      ...prev,
      title: `${nextMeta.formTitle} — ${prev.meta.taskName}`,
      ptw: {
        ...fresh,
        applicantDept: prev.ptw.applicantDept,
        applicantPosition: prev.ptw.applicantPosition,
        applicantName: prev.ptw.applicantName,
        workOverview: prev.ptw.workOverview,
        workArea: prev.ptw.workArea,
        specialNotes:
          nextType === 'electrical' ? fresh.specialNotes : prev.ptw.specialNotes,
        safetyDeptManager: prev.ptw.safetyDeptManager,
        safetyWitness: prev.ptw.safetyWitness,
        approverDept: prev.ptw.approverDept,
        approverPosition: prev.ptw.approverPosition,
        approverName: prev.ptw.approverName,
        cooperatorDept: prev.ptw.cooperatorDept,
        cooperatorPosition: prev.ptw.cooperatorPosition,
        cooperatorName: prev.ptw.cooperatorName,
      },
    }));
  };

  const toggleAttachment = (label: string) => {
    const exists = ptw.attachments.includes(label);
    const next = exists
      ? ptw.attachments.filter((item) => item !== label)
      : [...ptw.attachments, label];
    patchPtw({ attachments: next });
  };

  return (
    <div className="space-y-6">
      {/* Official Form Header & 6-Type Switcher */}
      <div className="rounded-xl bg-rose-50/70 border border-rose-200 p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <p className="text-xs font-extrabold text-rose-900">
              {meta.attachmentNo} {meta.formTitle} — 회사 공식 안전작업허가서 양식
            </p>
            <p className="text-[11px] text-rose-800/80 mt-0.5">{meta.subtitle}</p>
          </div>
          {onOpenOfficialPdf && (
            <button
              type="button"
              onClick={onOpenOfficialPdf}
              className="min-h-[38px] px-3 rounded-lg bg-white hover:bg-rose-50 border border-rose-300 text-rose-900 text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>공식 6종 양식(PDF) 보기</span>
            </button>
          )}
        </div>

        {/* Permit Type Tabs */}
        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-rose-200/70">
          {PTW_PERMIT_OPTIONS.map((opt) => {
            const active = opt.id === ptw.permitType;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSwitchPermitType(opt.id)}
                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-rose-800 text-white border-rose-800'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-rose-300 hover:text-rose-900'
                }`}
              >
                {opt.attachmentNo} {opt.shortLabel}
              </button>
            );
          })}
        </div>

        {meta.validityNote && (
          <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 flex items-start gap-2 text-xs text-amber-900 font-semibold">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>{meta.validityNote}</span>
          </div>
        )}
      </div>

      {/* Section 1: Permit Basic Header Info */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-slate-900">1. 허가 기본 정보 및 신청자</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          {ptw.permitType !== 'confined' && (
            <>
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-slate-600">
                  허가번호
                </label>
                <input
                  type="text"
                  value={ptw.permitNumber}
                  onChange={(e) => patchPtw({ permitNumber: e.target.value })}
                  className="w-full min-h-[38px] px-2.5 text-xs font-mono rounded-lg border border-slate-300 bg-white"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-slate-600">
                  허가일시
                </label>
                <input
                  type="text"
                  value={ptw.permitDateTime}
                  placeholder="예: 2026-06-15 08:30"
                  onChange={(e) => patchPtw({ permitDateTime: e.target.value })}
                  className="w-full min-h-[38px] px-2.5 text-xs font-mono rounded-lg border border-slate-300 bg-white"
                />
              </div>
            </>
          )}

          <div className="space-y-1">
            <label className="block text-[11px] font-bold text-slate-600">
              {ptw.permitType === 'confined' ? '작업수행시간 (당일 최대 8시간)' : '작업허가기간'}
            </label>
            <input
              type="text"
              value={ptw.workPeriod}
              placeholder="예: 2026-06-15 09:00 ~ 17:00"
              onChange={(e) => patchPtw({ workPeriod: e.target.value })}
              className="w-full min-h-[38px] px-2.5 text-xs font-mono rounded-lg border border-slate-300 bg-white"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-bold text-slate-600">
              신청자 부서
            </label>
            <input
              type="text"
              value={ptw.applicantDept}
              placeholder="예: 시설안전부"
              onChange={(e) => patchPtw({ applicantDept: e.target.value })}
              className="w-full min-h-[38px] px-2.5 text-xs rounded-lg border border-slate-300 bg-white"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-bold text-slate-600">
              신청자 직책
            </label>
            <input
              type="text"
              value={ptw.applicantPosition}
              placeholder="예: 파트장 / 담당"
              onChange={(e) => patchPtw({ applicantPosition: e.target.value })}
              className="w-full min-h-[38px] px-2.5 text-xs rounded-lg border border-slate-300 bg-white"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-bold text-slate-600">
              신청자 성명
            </label>
            <input
              type="text"
              value={ptw.applicantName}
              placeholder="성명 입력"
              onChange={(e) => patchPtw({ applicantName: e.target.value })}
              className="w-full min-h-[38px] px-2.5 text-xs rounded-lg border border-slate-300 bg-white"
            />
          </div>
        </div>
      </div>

      {/* Section 2: Permit-Type Specific Work Scope / Equipment / Diving Plan */}
      {(ptw.permitType === 'general' || ptw.permitType === 'hotwork') && (
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-slate-900">
            2. 작업장소 · 설비(기기) · 첨부서류 및 위험성평가 필요 여부
          </h3>
          <div className="rounded-xl border border-slate-200 p-3.5 space-y-3 bg-white">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-slate-600">
                  정비작업 신청번호
                </label>
                <input
                  type="text"
                  value={ptw.maintenanceReqNo}
                  placeholder="신청번호 (선택)"
                  onChange={(e) => patchPtw({ maintenanceReqNo: e.target.value })}
                  className="w-full min-h-[38px] px-2.5 text-xs rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-slate-600">
                  장치번호
                </label>
                <input
                  type="text"
                  value={ptw.deviceNo}
                  placeholder="장치번호 (선택)"
                  onChange={(e) => patchPtw({ deviceNo: e.target.value })}
                  className="w-full min-h-[38px] px-2.5 text-xs rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-slate-600">
                  작업지역(장소)
                </label>
                <input
                  type="text"
                  value={ptw.workArea}
                  onChange={(e) => patchPtw({ workArea: e.target.value })}
                  className="w-full min-h-[38px] px-2.5 text-xs rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-slate-600">
                  장치명
                </label>
                <input
                  type="text"
                  value={ptw.deviceName}
                  onChange={(e) => patchPtw({ deviceName: e.target.value })}
                  className="w-full min-h-[38px] px-2.5 text-xs rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-600">
                작업 개요
              </label>
              <textarea
                rows={2}
                value={ptw.workOverview}
                onChange={(e) => patchPtw({ workOverview: e.target.value })}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white"
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-slate-700">첨부 서류</p>
                <div className="flex flex-wrap gap-2">
                  {PTW_ATTACHMENT_OPTIONS.map((opt) => {
                    const checked = ptw.attachments.includes(opt);
                    return (
                      <label
                        key={opt}
                        className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer select-none ${
                          checked
                            ? 'bg-[#EFF6FF] border-[#1E3A8A] text-[#1E3A8A]'
                            : 'bg-slate-50 border-slate-200 text-slate-600'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleAttachment(opt)}
                          className="accent-[#1E3A8A]"
                        />
                        <span>{opt}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-slate-700">
                  작업 전 위험성평가 필요 여부
                </p>
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-600">작업절차서:</span>
                    {(['유', '무'] as const).map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => patchPtw({ hasWorkProcedure: v })}
                        className={`min-h-[32px] px-3 rounded-lg border font-bold ${
                          ptw.hasWorkProcedure === v
                            ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-600">변화·작업상이:</span>
                    {(['유', '무'] as const).map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => patchPtw({ hasChangeOrDiff: v })}
                        className={`min-h-[32px] px-3 rounded-lg border font-bold ${
                          ptw.hasChangeOrDiff === v
                            ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {ptw.permitType === 'electrical' && (
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-slate-900">
            2. 전기차단 대상 기기 · 제어실 차단기 번호 · 관련 작업허가
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 rounded-xl border border-slate-200 p-3.5 bg-white">
            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-600">
                전기차단이 요구되는 기기
              </label>
              <textarea
                rows={2}
                value={ptw.deviceName}
                onChange={(e) => patchPtw({ deviceName: e.target.value })}
                className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-600">
                제어실 차단기 번호
              </label>
              <textarea
                rows={2}
                value={ptw.deviceNo}
                placeholder="예: VCB #1, MCC-2B"
                onChange={(e) => patchPtw({ deviceNo: e.target.value })}
                className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white"
              />
            </div>
            <div className="space-y-2">
              <p className="text-[11px] font-bold text-slate-600">관련 작업허가</p>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={ptw.relatedHotwork}
                  onChange={(e) => patchPtw({ relatedHotwork: e.target.checked })}
                  className="w-4 h-4 accent-[#1E3A8A]"
                />
                <span>화기작업허가</span>
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={ptw.relatedGeneral}
                  onChange={(e) => patchPtw({ relatedGeneral: e.target.checked })}
                  className="w-4 h-4 accent-[#1E3A8A]"
                />
                <span>일반위험작업허가</span>
              </label>
            </div>
          </div>
        </div>
      )}

      {ptw.permitType === 'confined' && (
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-slate-900">
            2. 밀폐공간 작업정보 및 화기작업허가 필요유무
          </h3>
          <div className="rounded-xl border border-slate-200 p-3.5 bg-white space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-slate-600">
                  작업장소
                </label>
                <input
                  type="text"
                  value={ptw.workArea}
                  onChange={(e) => patchPtw({ workArea: e.target.value })}
                  className="w-full min-h-[38px] px-2.5 text-xs rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-slate-600">
                  내부 연락방법 (필요시 번호 기재)
                </label>
                <input
                  type="text"
                  value={ptw.confinedContactMethod}
                  onChange={(e) =>
                    patchPtw({ confinedContactMethod: e.target.value })
                  }
                  className="w-full min-h-[38px] px-2.5 text-xs rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-600">
                작업내용
              </label>
              <textarea
                rows={2}
                value={ptw.workOverview}
                onChange={(e) => patchPtw({ workOverview: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white"
              />
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <span className="text-xs font-bold text-slate-800">
                1. 화기작업허가 필요유무:
              </span>
              <button
                type="button"
                onClick={() => patchPtw({ relatedHotwork: true })}
                className={`min-h-[34px] px-3 rounded-lg border text-xs font-bold ${
                  ptw.relatedHotwork
                    ? 'bg-rose-700 text-white border-rose-700'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                필요
              </button>
              <button
                type="button"
                onClick={() => patchPtw({ relatedHotwork: false })}
                className={`min-h-[34px] px-3 rounded-lg border text-xs font-bold ${
                  !ptw.relatedHotwork
                    ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                불필요
              </button>
            </div>
          </div>
        </div>
      )}

      {ptw.permitType === 'height' && (
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-slate-900">
            2. 고소작업 대상 · 장소 · 관련 작업허가
          </h3>
          <div className="rounded-xl border border-slate-200 p-3.5 bg-white space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-slate-600">
                  고소작업 신청번호
                </label>
                <input
                  type="text"
                  value={ptw.maintenanceReqNo}
                  placeholder="신청번호 (선택)"
                  onChange={(e) => patchPtw({ maintenanceReqNo: e.target.value })}
                  className="w-full min-h-[38px] px-2.5 text-xs rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-slate-600">
                  작업지역 / 작업장소
                </label>
                <input
                  type="text"
                  value={ptw.workArea}
                  onChange={(e) => patchPtw({ workArea: e.target.value })}
                  className="w-full min-h-[38px] px-2.5 text-xs rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white"
                />
              </div>
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-slate-600">관련 작업허가</p>
                <div className="flex items-center gap-4 pt-1">
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ptw.relatedHotwork}
                      onChange={(e) => patchPtw({ relatedHotwork: e.target.checked })}
                      className="w-4 h-4 accent-[#1E3A8A]"
                    />
                    <span>화기작업허가</span>
                  </label>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ptw.relatedGeneral}
                      onChange={(e) => patchPtw({ relatedGeneral: e.target.checked })}
                      className="w-4 h-4 accent-[#1E3A8A]"
                    />
                    <span>일반위험작업허가</span>
                  </label>
                </div>
              </div>
            </div>
            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-600">
                작업내용
              </label>
              <textarea
                rows={2}
                value={ptw.workOverview}
                onChange={(e) => patchPtw({ workOverview: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white"
              />
            </div>
          </div>
        </div>
      )}

      {ptw.permitType === 'diving' && (
        <div className="space-y-4">
          <div className="space-y-2.5">
            <h3 className="text-sm font-bold text-slate-900">
              2. 잠수계획 개요
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 rounded-xl border border-slate-200 p-3.5 bg-white">
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-slate-600">항명</label>
                <input
                  type="text"
                  value={ptw.divingPort}
                  onChange={(e) => patchPtw({ divingPort: e.target.value })}
                  className="w-full min-h-[36px] px-2.5 text-xs rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-slate-600">대상시설</label>
                <input
                  type="text"
                  value={ptw.divingFacility}
                  onChange={(e) => patchPtw({ divingFacility: e.target.value })}
                  className="w-full min-h-[36px] px-2.5 text-xs rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-slate-600">수심</label>
                <input
                  type="text"
                  value={ptw.divingDepth}
                  placeholder="예: 6~8m"
                  onChange={(e) => patchPtw({ divingDepth: e.target.value })}
                  className="w-full min-h-[36px] px-2.5 text-xs rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-slate-600">잠수방법</label>
                <div className="flex gap-1.5">
                  {(['표면공급', '스쿠버'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => patchPtw({ divingMethod: m })}
                      className={`flex-1 min-h-[36px] rounded-lg border text-xs font-bold ${
                        ptw.divingMethod === m
                          ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-slate-600">입수지/출수지</label>
                <input
                  type="text"
                  value={ptw.divingEntryExit}
                  placeholder="입수지 / 출수지"
                  onChange={(e) => patchPtw({ divingEntryExit: e.target.value })}
                  className="w-full min-h-[36px] px-2.5 text-xs rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white"
                />
              </div>
              <div className="space-y-1 sm:col-span-2 lg:col-span-3">
                <label className="block text-[11px] font-bold text-slate-600">잠수장비</label>
                <input
                  type="text"
                  value={ptw.divingEquipment}
                  onChange={(e) => patchPtw({ divingEquipment: e.target.value })}
                  className="w-full min-h-[36px] px-2.5 text-xs rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-slate-600">시작시간</label>
                <input
                  type="text"
                  value={ptw.divingStartTime}
                  onChange={(e) => patchPtw({ divingStartTime: e.target.value })}
                  className="w-full min-h-[36px] px-2.5 text-xs font-mono rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-slate-600">종료시간</label>
                <input
                  type="text"
                  value={ptw.divingEndTime}
                  onChange={(e) => patchPtw({ divingEndTime: e.target.value })}
                  className="w-full min-h-[36px] px-2.5 text-xs font-mono rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-slate-600">기상상태</label>
                <input
                  type="text"
                  value={ptw.divingWeather}
                  onChange={(e) => patchPtw({ divingWeather: e.target.value })}
                  className="w-full min-h-[36px] px-2.5 text-xs rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-slate-600">해상상태</label>
                <input
                  type="text"
                  value={ptw.divingSeaState}
                  onChange={(e) => patchPtw({ divingSeaState: e.target.value })}
                  className="w-full min-h-[36px] px-2.5 text-xs rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white"
                />
              </div>
            </div>
          </div>

          {/* Diving Crew Table */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">작업 인원 (잠수사 · 안전요원)</h3>
              <button
                type="button"
                onClick={() =>
                  patchPtw({
                    divingCrew: [
                      ...ptw.divingCrew,
                      {
                        id: `crew-${Date.now()}`,
                        role: '잠수사',
                        name: '',
                        position: '',
                        educated: '완료',
                        ppeProvided: '지급',
                        qualified: '유자격',
                      },
                    ],
                  })
                }
                className="min-h-[34px] px-2.5 rounded-lg bg-[#EFF6FF] border border-blue-200 text-[#1E3A8A] text-xs font-bold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> 인원 추가
              </button>
            </div>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[620px] border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-800 border-b border-slate-200">
                    <th className="py-2 px-2 text-center font-bold">직책</th>
                    <th className="py-2 px-2 text-center font-bold">성명</th>
                    <th className="py-2 px-2 text-center font-bold">위치</th>
                    <th className="py-2 px-2 text-center font-bold">교육 여부</th>
                    <th className="py-2 px-2 text-center font-bold">보호구 지급</th>
                    <th className="py-2 px-2 text-center font-bold">자격여부</th>
                    <th className="py-2 px-2 text-center w-10 font-bold">삭제</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {ptw.divingCrew.map((row) => (
                    <tr key={row.id}>
                      {(['role', 'name', 'position', 'educated', 'ppeProvided', 'qualified'] as const).map(
                        (field) => (
                          <td key={field} className="p-1.5">
                            <input
                              type="text"
                              value={row[field]}
                              onChange={(e) => {
                                const val = e.target.value;
                                patchPtw({
                                  divingCrew: ptw.divingCrew.map((c) =>
                                    c.id === row.id ? { ...c, [field]: val } : c
                                  ),
                                });
                              }}
                              className="w-full min-h-[34px] px-2 text-xs text-center rounded border border-slate-200 bg-[#F8FAFC] focus:bg-white"
                            />
                          </td>
                        )
                      )}
                      <td className="p-1.5 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            patchPtw({
                              divingCrew: ptw.divingCrew.filter((c) => c.id !== row.id),
                            })
                          }
                          className="text-slate-400 hover:text-red-600 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Section 3: Official Safety Checklist (필요 □ / 확인 ○) */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {ptw.permitType === 'diving'
                ? '3. 현장 안전점검 (작업 전 안전조치 사항)'
                : '3. 안전조치 요구사항'}
            </h3>
            <p className="text-[11px] text-slate-500">
              {ptw.permitType === 'confined'
                ? '공식 12개 필수 확인항목별 해당여부 및 현장 확인결과를 체크하세요.'
                : ptw.permitType === 'diving'
                ? '공식 12개 현장 안전점검 항목과 스쿠버 산소통 성분측정 결과를 입력하세요.'
                : '필요한 항목에 [필요 □] 체크 후, 현장 조치 완료 시 [확인 ○]을 체크하세요.'}
            </p>
          </div>
          <span className="text-xs font-bold text-[#1E3A8A] bg-[#EFF6FF] border border-blue-200 px-2.5 py-1 rounded-lg font-mono">
            필요 {ptw.safetyChecks.filter((c) => c.required).length} / 확인{' '}
            {ptw.safetyChecks.filter((c) => c.checked).length}
          </span>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[560px] border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-800 border-b border-slate-200">
                {ptw.safetyChecks.some((c) => c.group) && (
                  <th className="py-2.5 px-2.5 text-center w-28 font-bold">구분</th>
                )}
                <th className="py-2.5 px-3 text-left font-bold">
                  안전조치 요구사항 (공식 항목)
                </th>
                <th className="py-2.5 px-2.5 text-center w-20 font-bold">
                  {ptw.permitType === 'confined'
                    ? '해당여부'
                    : ptw.permitType === 'diving'
                    ? '대상'
                    : '필요 (□)'}
                </th>
                <th className="py-2.5 px-2.5 text-center w-20 font-bold">
                  {ptw.permitType === 'confined'
                    ? '확인결과'
                    : ptw.permitType === 'diving'
                    ? '확인 (□)'
                    : '확인 (○)'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {ptw.safetyChecks.map((item) => (
                <tr
                  key={item.id}
                  className={item.required ? 'bg-blue-50/30' : 'bg-white'}
                >
                  {ptw.safetyChecks.some((c) => c.group) && (
                    <td className="py-2 px-2.5 text-center text-[11px] font-bold text-slate-500">
                      {item.group || '-'}
                    </td>
                  )}
                  <td className="py-2.5 px-3 text-slate-900 font-medium">
                    {item.label}
                  </td>
                  <td className="py-2 px-2.5 text-center">
                    <input
                      type="checkbox"
                      aria-label={`${item.label} 필요`}
                      checked={item.required}
                      onChange={(e) => {
                        const required = e.target.checked;
                        patchPtw({
                          safetyChecks: ptw.safetyChecks.map((c) =>
                            c.id === item.id ? { ...c, required } : c
                          ),
                        });
                      }}
                      className="w-4 h-4 accent-[#1E3A8A] cursor-pointer"
                    />
                  </td>
                  <td className="py-2 px-2.5 text-center">
                    <input
                      type="checkbox"
                      aria-label={`${item.label} 확인`}
                      checked={item.checked}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        patchPtw({
                          safetyChecks: ptw.safetyChecks.map((c) =>
                            c.id === item.id ? { ...c, checked } : c
                          ),
                        });
                      }}
                      className="w-4 h-4 accent-emerald-700 cursor-pointer"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Scuba Tank Air Check (Diving only) */}
        {ptw.permitType === 'diving' && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex flex-wrap items-center gap-3 text-xs">
            <span className="font-bold text-slate-800">
              (스쿠버 방식) 산소통 내 성분측정:
            </span>
            <label className="inline-flex items-center gap-1.5">
              <span className="text-slate-600">CO (20ppm이하):</span>
              <input
                type="text"
                value={ptw.divingScubaCo}
                placeholder="ppm"
                onChange={(e) => patchPtw({ divingScubaCo: e.target.value })}
                className="w-20 min-h-[32px] px-2 rounded border border-slate-300 bg-white font-mono text-center"
              />
            </label>
            <label className="inline-flex items-center gap-1.5">
              <span className="text-slate-600">O₂ (18~23.5%vol):</span>
              <input
                type="text"
                value={ptw.divingScubaO2}
                placeholder="%vol"
                onChange={(e) => patchPtw({ divingScubaO2: e.target.value })}
                className="w-20 min-h-[32px] px-2 rounded border border-slate-300 bg-white font-mono text-center"
              />
            </label>
          </div>
        )}
      </div>

      {/* Section 4: Supplementary Permits (General 6 / Hotwork 4) */}
      {meta.hasSupplementary && ptw.supplementaryPermits.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="text-sm font-bold text-slate-900">
            4. 보충작업허가 (병행 작업 시 체크)
          </h3>
          <div className="space-y-2">
            {ptw.supplementaryPermits.map((sup) => (
              <div
                key={sup.id}
                className={`rounded-xl border p-3 transition-colors ${
                  sup.enabled
                    ? 'border-[#1E3A8A] bg-[#EFF6FF]/60'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sup.enabled}
                      onChange={(e) => {
                        const enabled = e.target.checked;
                        patchPtw({
                          supplementaryPermits: ptw.supplementaryPermits.map((s) =>
                            s.id === sup.id ? { ...s, enabled } : s
                          ),
                        });
                      }}
                      className="w-4 h-4 accent-[#1E3A8A]"
                    />
                    <span>{sup.label} 보충허가</span>
                  </label>
                  <span className="text-[11px] text-slate-500">
                    {PTW_SUPPLEMENTARY_DETAIL_HINTS[sup.id]}
                  </span>
                </div>
                {sup.enabled && (
                  <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={sup.period}
                      placeholder="허가기간 (예: 09:00 ~ 12:00)"
                      onChange={(e) => {
                        const period = e.target.value;
                        patchPtw({
                          supplementaryPermits: ptw.supplementaryPermits.map((s) =>
                            s.id === sup.id ? { ...s, period } : s
                          ),
                        });
                      }}
                      className="min-h-[36px] px-2.5 text-xs rounded-lg border border-slate-300 bg-white"
                    />
                    <input
                      type="text"
                      value={sup.confirmer}
                      placeholder="확인자 성명"
                      onChange={(e) => {
                        const confirmer = e.target.value;
                        patchPtw({
                          supplementaryPermits: ptw.supplementaryPermits.map((s) =>
                            s.id === sup.id ? { ...s, confirmer } : s
                          ),
                        });
                      }}
                      className="min-h-[36px] px-2.5 text-xs rounded-lg border border-slate-300 bg-white"
                    />
                    <input
                      type="text"
                      value={sup.note}
                      placeholder="세부 확인 메모"
                      onChange={(e) => {
                        const note = e.target.value;
                        patchPtw({
                          supplementaryPermits: ptw.supplementaryPermits.map((s) =>
                            s.id === sup.id ? { ...s, note } : s
                          ),
                        });
                      }}
                      className="min-h-[36px] px-2.5 text-xs rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Section 5: Gas Concentration Measurement Table (General / Hotwork / Confined) */}
      {meta.hasGasTable && ptw.gasMeasurements.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="text-sm font-bold text-slate-900">
            {ptw.permitType === 'confined'
              ? '4. 산소 및 유해가스 농도 측정결과'
              : '5. 가스농도 측정 기록'}
          </h3>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[540px] border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-800 border-b border-slate-200">
                  <th className="py-2 px-2.5 text-left font-bold">측정물질명</th>
                  <th className="py-2 px-2.5 text-center font-bold">측정농도(결과)</th>
                  <th className="py-2 px-2.5 text-center font-bold">측정시간</th>
                  <th className="py-2 px-2.5 text-center font-bold">측정자/확인자</th>
                  {ptw.permitType === 'confined' && (
                    <th className="py-2 px-2.5 text-center font-bold">감시인 확인</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {ptw.gasMeasurements.map((row) => (
                  <tr key={row.id}>
                    <td className="p-1.5 font-semibold text-slate-800 px-2.5">
                      {row.substance}
                    </td>
                    <td className="p-1.5">
                      <input
                        type="text"
                        value={row.result}
                        placeholder="예: 20.9% / 0ppm"
                        onChange={(e) => {
                          const result = e.target.value;
                          patchPtw({
                            gasMeasurements: ptw.gasMeasurements.map((g) =>
                              g.id === row.id ? { ...g, result } : g
                            ),
                          });
                        }}
                        className="w-full min-h-[34px] px-2 text-xs text-center font-mono rounded border border-slate-200 bg-[#F8FAFC] focus:bg-white"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="text"
                        value={row.measuredAt}
                        placeholder="예: 08:50"
                        onChange={(e) => {
                          const measuredAt = e.target.value;
                          patchPtw({
                            gasMeasurements: ptw.gasMeasurements.map((g) =>
                              g.id === row.id ? { ...g, measuredAt } : g
                            ),
                          });
                        }}
                        className="w-full min-h-[34px] px-2 text-xs text-center font-mono rounded border border-slate-200 bg-[#F8FAFC] focus:bg-white"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="text"
                        value={row.measurer}
                        placeholder="측정자 성명"
                        onChange={(e) => {
                          const measurer = e.target.value;
                          patchPtw({
                            gasMeasurements: ptw.gasMeasurements.map((g) =>
                              g.id === row.id ? { ...g, measurer } : g
                            ),
                          });
                        }}
                        className="w-full min-h-[34px] px-2 text-xs text-center rounded border border-slate-200 bg-[#F8FAFC] focus:bg-white"
                      />
                    </td>
                    {ptw.permitType === 'confined' && (
                      <td className="p-1.5">
                        <input
                          type="text"
                          value={row.watcher ?? ''}
                          placeholder="감시인"
                          onChange={(e) => {
                            const watcher = e.target.value;
                            patchPtw({
                              gasMeasurements: ptw.gasMeasurements.map((g) =>
                                g.id === row.id ? { ...g, watcher } : g
                              ),
                            });
                          }}
                          className="w-full min-h-[34px] px-2 text-xs text-center rounded border border-slate-200 bg-[#F8FAFC] focus:bg-white"
                        />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {ptw.permitType === 'confined' && (
            <p className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
              {CONFINED_PROPER_AIR_STANDARD}
            </p>
          )}
        </div>
      )}

      {/* Confined Space Workers Section */}
      {ptw.permitType === 'confined' && (
        <div className="space-y-2.5">
          <h3 className="text-sm font-bold text-slate-900">5. 작업자 정보</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 rounded-xl border border-slate-200 p-3.5 bg-white">
            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-600">관리감독자</label>
              <input
                type="text"
                value={ptw.confinedSupervisor}
                placeholder="성명"
                onChange={(e) => patchPtw({ confinedSupervisor: e.target.value })}
                className="w-full min-h-[36px] px-2.5 text-xs rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-600">감시인</label>
              <input
                type="text"
                value={ptw.confinedWatcher}
                placeholder="성명"
                onChange={(e) => patchPtw({ confinedWatcher: e.target.value })}
                className="w-full min-h-[36px] px-2.5 text-xs rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-600">작업자 명단</label>
              <input
                type="text"
                value={ptw.confinedWorkers}
                placeholder="예: 홍길동, 김철수"
                onChange={(e) => patchPtw({ confinedWorkers: e.target.value })}
                className="w-full min-h-[36px] px-2.5 text-xs rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white"
              />
            </div>
          </div>
        </div>
      )}

      {/* Diving Hazards & Measures Table */}
      {ptw.permitType === 'diving' && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              4. 잠수작업 전 특이사항 (재해예방대책 등)
            </h3>
            <button
              type="button"
              onClick={() =>
                patchPtw({
                  divingHazards: [
                    ...ptw.divingHazards,
                    { id: `dh-${Date.now()}`, hazard: '', measure: '' },
                  ],
                })
              }
              className="min-h-[34px] px-2.5 rounded-lg bg-[#EFF6FF] border border-blue-200 text-[#1E3A8A] text-xs font-bold inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> 항목 추가
            </button>
          </div>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[540px] border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-800 border-b border-slate-200">
                  <th className="py-2 px-3 text-left font-bold">특이사항 (유해·위험요인 등)</th>
                  <th className="py-2 px-3 text-left font-bold">대책</th>
                  <th className="py-2 px-2 text-center w-10 font-bold">삭제</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {ptw.divingHazards.map((row) => (
                  <tr key={row.id}>
                    <td className="p-2">
                      <textarea
                        rows={2}
                        value={row.hazard}
                        onChange={(e) => {
                          const hazard = e.target.value;
                          patchPtw({
                            divingHazards: ptw.divingHazards.map((h) =>
                              h.id === row.id ? { ...h, hazard } : h
                            ),
                          });
                        }}
                        className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 bg-[#F8FAFC] focus:bg-white"
                      />
                    </td>
                    <td className="p-2">
                      <textarea
                        rows={2}
                        value={row.measure}
                        onChange={(e) => {
                          const measure = e.target.value;
                          patchPtw({
                            divingHazards: ptw.divingHazards.map((h) =>
                              h.id === row.id ? { ...h, measure } : h
                            ),
                          });
                        }}
                        className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 bg-[#F8FAFC] focus:bg-white"
                      />
                    </td>
                    <td className="p-2 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          patchPtw({
                            divingHazards: ptw.divingHazards.filter((h) => h.id !== row.id),
                          })
                        }
                        className="text-slate-400 hover:text-red-600 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Special Notes */}
      {ptw.permitType !== 'diving' && (
        <div className="space-y-1.5">
          <label className="block text-sm font-bold text-slate-900">
            기타 특별사항 / 특별조치 필요사항
          </label>
          <textarea
            rows={3}
            value={ptw.specialNotes}
            placeholder="현장 특별 주의사항 및 통제 조건 입력"
            onChange={(e) => patchPtw({ specialNotes: e.target.value })}
            className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#1E3A8A] focus:outline-none"
          />
        </div>
      )}

      {/* Safety Confirmation, Power Restore / Completion, Approver & Cooperator */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
        <h3 className="text-sm font-bold text-slate-900">
          안전조치 확인 · 승인 및 관련부서 협조
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="block text-[11px] font-bold text-slate-600">
              작업(공무)부서 책임자
            </label>
            <input
              type="text"
              value={ptw.safetyDeptManager}
              placeholder="성명"
              onChange={(e) => patchPtw({ safetyDeptManager: e.target.value })}
              className="w-full min-h-[36px] px-2.5 text-xs rounded-lg border border-slate-300 bg-white"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-[11px] font-bold text-slate-600">
              입회자
            </label>
            <input
              type="text"
              value={ptw.safetyWitness}
              placeholder="성명"
              onChange={(e) => patchPtw({ safetyWitness: e.target.value })}
              className="w-full min-h-[36px] px-2.5 text-xs rounded-lg border border-slate-300 bg-white"
            />
          </div>
          <div className="space-y-1">
            <p className="text-[11px] font-bold text-slate-600">안전조치 확인 시점</p>
            <div className="flex items-center gap-3 pt-1.5">
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={ptw.confirmBefore}
                  onChange={(e) => patchPtw({ confirmBefore: e.target.checked })}
                  className="w-4 h-4 accent-[#1E3A8A]"
                />
                작업 전
              </label>
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={ptw.confirmDuring}
                  onChange={(e) => patchPtw({ confirmDuring: e.target.checked })}
                  className="w-4 h-4 accent-[#1E3A8A]"
                />
                작업 중
              </label>
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={ptw.confirmAfter}
                  onChange={(e) => patchPtw({ confirmAfter: e.target.checked })}
                  className="w-4 h-4 accent-[#1E3A8A]"
                />
                작업 후
              </label>
            </div>
          </div>
        </div>

        {ptw.permitType === 'electrical' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200">
            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-600">
                전원복구 요청자 (운전부서 입회자 요청 시에만 복구)
              </label>
              <input
                type="text"
                value={ptw.powerRestoreRequester}
                placeholder="요청자 성명"
                onChange={(e) => patchPtw({ powerRestoreRequester: e.target.value })}
                className="w-full min-h-[36px] px-2.5 text-xs rounded-lg border border-slate-300 bg-white"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-600">
                전원복구 시간
              </label>
              <input
                type="text"
                value={ptw.powerRestoreTime}
                placeholder="예: 17:10"
                onChange={(e) => patchPtw({ powerRestoreTime: e.target.value })}
                className="w-full min-h-[36px] px-2.5 text-xs font-mono rounded-lg border border-slate-300 bg-white"
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-200">
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold text-slate-700">승인자 (최종허가자)</p>
            <div className="grid grid-cols-3 gap-1.5">
              <input
                type="text"
                value={ptw.approverDept}
                placeholder="부서"
                onChange={(e) => patchPtw({ approverDept: e.target.value })}
                className="min-h-[36px] px-2 text-xs rounded-lg border border-slate-300 bg-white"
              />
              <input
                type="text"
                value={ptw.approverPosition}
                placeholder="직책"
                onChange={(e) => patchPtw({ approverPosition: e.target.value })}
                className="min-h-[36px] px-2 text-xs rounded-lg border border-slate-300 bg-white"
              />
              <input
                type="text"
                value={ptw.approverName}
                placeholder="성명"
                onChange={(e) => patchPtw({ approverName: e.target.value })}
                className="min-h-[36px] px-2 text-xs rounded-lg border border-slate-300 bg-white"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-[11px] font-bold text-slate-700">관련부서 협조자</p>
            <div className="grid grid-cols-3 gap-1.5">
              <input
                type="text"
                value={ptw.cooperatorDept}
                placeholder="부서"
                onChange={(e) => patchPtw({ cooperatorDept: e.target.value })}
                className="min-h-[36px] px-2 text-xs rounded-lg border border-slate-300 bg-white"
              />
              <input
                type="text"
                value={ptw.cooperatorPosition}
                placeholder="직책"
                onChange={(e) => patchPtw({ cooperatorPosition: e.target.value })}
                className="min-h-[36px] px-2 text-xs rounded-lg border border-slate-300 bg-white"
              />
              <input
                type="text"
                value={ptw.cooperatorName}
                placeholder="성명"
                onChange={(e) => patchPtw({ cooperatorName: e.target.value })}
                className="min-h-[36px] px-2 text-xs rounded-lg border border-slate-300 bg-white"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
