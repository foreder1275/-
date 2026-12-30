import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  FileText,
  Plus,
  Trash2,
} from 'lucide-react';
import type { TbmLogDoc } from '../types/safetyDocGen';

interface TbmOfficialEditorProps {
  doc: TbmLogDoc;
  onChange: (updater: (prev: TbmLogDoc) => TbmLogDoc) => void;
  onOpenOfficialPdf?: () => void;
}

export const TbmOfficialEditor: React.FC<TbmOfficialEditorProps> = ({
  doc,
  onChange,
  onOpenOfficialPdf,
}) => {
  const [showSupplemental, setShowSupplemental] = useState(false);

  const educationItems = doc.educationItems ?? [];
  const departmentValue = doc.department ?? doc.meta.department ?? '';

  return (
    <div className="space-y-6">
      {/* Official Form Header Bar */}
      <div className="rounded-xl bg-[#EFF6FF] border border-blue-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <p className="text-xs font-extrabold text-[#1E3A8A]">
            &lt;첨부1&gt; 작업 전 안전점검회의(TBM) 일지 — 개정 공식 양식
          </p>
          <p className="text-[11px] text-slate-600 mt-0.5">
            1. 작업개요 → 2. 위험요인 및 안전활동(확인담당) → 3. 안전교육 사항 순으로 입력·수정하면 공식 양식 그대로 인쇄 및 PDF 출력됩니다.
          </p>
        </div>
        {onOpenOfficialPdf && (
          <button
            type="button"
            onClick={onOpenOfficialPdf}
            className="min-h-[38px] px-3 rounded-lg bg-white hover:bg-blue-50 border border-blue-300 text-[#1E3A8A] text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>공식 원본 양식(PDF) 보기</span>
          </button>
        )}
      </div>

      {/* 1. 작업개요 (5-Column Official Grid) */}
      <div className="space-y-2.5">
        <h3 className="text-sm font-bold text-slate-900">1. 작업개요</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
          <div className="space-y-1">
            <label
              htmlFor="tbm-dept"
              className="block text-[11px] font-bold text-slate-600"
            >
              담당부서
            </label>
            <input
              id="tbm-dept"
              type="text"
              value={departmentValue}
              placeholder="예: 시설안전부"
              onChange={(e) => {
                const value = e.target.value;
                onChange((prev) => ({
                  ...prev,
                  department: value,
                  meta: { ...prev.meta, department: value },
                }));
              }}
              className="w-full min-h-[40px] px-2.5 py-1.5 text-xs sm:text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="tbm-date"
              className="block text-[11px] font-bold text-slate-600"
            >
              작업일자
            </label>
            <input
              id="tbm-date"
              type="date"
              value={doc.meta.date}
              onChange={(e) => {
                const date = e.target.value;
                onChange((prev) => ({
                  ...prev,
                  meta: { ...prev.meta, date },
                }));
              }}
              className="w-full min-h-[40px] px-2.5 py-1.5 text-xs sm:text-sm font-mono tabular-nums rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="tbm-loc"
              className="block text-[11px] font-bold text-slate-600"
            >
              작업위치
            </label>
            <input
              id="tbm-loc"
              type="text"
              value={doc.meta.location}
              placeholder="작업 위치"
              onChange={(e) => {
                const location = e.target.value;
                onChange((prev) => ({
                  ...prev,
                  meta: { ...prev.meta, location },
                }));
              }}
              className="w-full min-h-[40px] px-2.5 py-1.5 text-xs sm:text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="tbm-task"
              className="block text-[11px] font-bold text-slate-600"
            >
              작업명
            </label>
            <input
              id="tbm-task"
              type="text"
              value={doc.meta.taskName}
              placeholder="작업명"
              onChange={(e) => {
                const taskName = e.target.value;
                onChange((prev) => ({
                  ...prev,
                  meta: { ...prev.meta, taskName },
                }));
              }}
              className="w-full min-h-[40px] px-2.5 py-1.5 text-xs sm:text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="tbm-workers"
              className="block text-[11px] font-bold text-slate-600"
            >
              작업인원 (명)
            </label>
            <input
              id="tbm-workers"
              type="number"
              min={1}
              max={500}
              value={doc.meta.workerCount}
              onChange={(e) => {
                const n = Number(e.target.value);
                onChange((prev) => ({
                  ...prev,
                  meta: {
                    ...prev.meta,
                    workerCount: Number.isFinite(n)
                      ? Math.max(1, Math.min(500, Math.round(n)))
                      : 1,
                  },
                }));
              }}
              className="w-full min-h-[40px] px-2.5 py-1.5 text-xs sm:text-sm font-mono tabular-nums rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>
        </div>
      </div>

      {/* 2. 위험요인 및 안전활동 (3-Column Official Table) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900">
            2. 위험요인 및 안전활동 ({doc.hazards.length}건)
          </h3>
          <button
            type="button"
            onClick={() =>
              onChange((prev) => ({
                ...prev,
                hazards: [
                  ...prev.hazards,
                  {
                    id: `tbm-h-${Date.now()}`,
                    hazard: '',
                    countermeasure: '',
                    checker: '작업책임자',
                  },
                ],
              }))
            }
            className="min-h-[38px] px-3 rounded-lg bg-[#EFF6FF] hover:bg-blue-100 border border-blue-200 text-[#1E3A8A] text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>항목 추가</span>
          </button>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[680px] border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-800 border-b border-slate-200">
                <th className="py-2.5 px-2.5 text-center w-10 font-bold">#</th>
                <th className="py-2.5 px-3 text-left font-bold">위험요인</th>
                <th className="py-2.5 px-3 text-left font-bold">안전활동</th>
                <th className="py-2.5 px-3 text-center w-36 font-bold">
                  확인(담당)
                </th>
                <th className="py-2.5 px-2 text-center w-12 font-bold">삭제</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {doc.hazards.map((row, idx) => (
                <tr key={row.id} className="align-top hover:bg-slate-50/60">
                  <td className="py-2.5 px-2.5 text-center font-mono font-bold text-slate-500">
                    {idx + 1}
                  </td>
                  <td className="p-2">
                    <textarea
                      rows={2}
                      aria-label={`위험요인 ${idx + 1}`}
                      value={row.hazard}
                      placeholder="현장 유해·위험요인 입력"
                      onChange={(e) => {
                        const val = e.target.value;
                        onChange((prev) => ({
                          ...prev,
                          hazards: prev.hazards.map((h) =>
                            h.id === row.id ? { ...h, hazard: val } : h
                          ),
                        }));
                      }}
                      className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#1E3A8A] focus:outline-none"
                    />
                  </td>
                  <td className="p-2">
                    <textarea
                      rows={2}
                      aria-label={`안전활동 ${idx + 1}`}
                      value={row.countermeasure}
                      placeholder="구체적 안전활동(예방조치) 입력"
                      onChange={(e) => {
                        const val = e.target.value;
                        onChange((prev) => ({
                          ...prev,
                          hazards: prev.hazards.map((h) =>
                            h.id === row.id ? { ...h, countermeasure: val } : h
                          ),
                        }));
                      }}
                      className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#1E3A8A] focus:outline-none"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="text"
                      aria-label={`확인 담당자 ${idx + 1}`}
                      value={row.checker ?? ''}
                      placeholder="예: 작업책임자"
                      onChange={(e) => {
                        const val = e.target.value;
                        onChange((prev) => ({
                          ...prev,
                          hazards: prev.hazards.map((h) =>
                            h.id === row.id ? { ...h, checker: val } : h
                          ),
                        }));
                      }}
                      className="w-full min-h-[38px] px-2.5 py-1.5 text-xs text-center rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#1E3A8A] focus:outline-none"
                    />
                  </td>
                  <td className="py-2.5 px-2 text-center">
                    <button
                      type="button"
                      aria-label={`위험요인 ${idx + 1} 삭제`}
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          hazards: prev.hazards.filter((h) => h.id !== row.id),
                        }))
                      }
                      className="min-w-[34px] min-h-[34px] rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 inline-flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. 안전교육 사항 (3-Column Official Table: 구분 | 내용 | 비고) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900">
            3. 안전교육 사항 ({educationItems.length}건)
          </h3>
          <button
            type="button"
            onClick={() =>
              onChange((prev) => ({
                ...prev,
                educationItems: [
                  ...(prev.educationItems ?? []),
                  {
                    id: `tbm-edu-${Date.now()}`,
                    category: '안전교육',
                    content: '',
                    remark: '전원 확인',
                  },
                ],
              }))
            }
            className="min-h-[38px] px-3 rounded-lg bg-[#EFF6FF] hover:bg-blue-100 border border-blue-200 text-[#1E3A8A] text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>교육 항목 추가</span>
          </button>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[680px] border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-800 border-b border-slate-200">
                <th className="py-2.5 px-3 text-center w-40 font-bold">구분</th>
                <th className="py-2.5 px-3 text-left font-bold">내용</th>
                <th className="py-2.5 px-3 text-center w-36 font-bold">비고</th>
                <th className="py-2.5 px-2 text-center w-12 font-bold">삭제</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {educationItems.map((edu, idx) => (
                <tr key={edu.id} className="align-top hover:bg-slate-50/60">
                  <td className="p-2">
                    <input
                      type="text"
                      aria-label={`교육 구분 ${idx + 1}`}
                      value={edu.category}
                      placeholder="예: 필수 안전수칙"
                      onChange={(e) => {
                        const val = e.target.value;
                        onChange((prev) => ({
                          ...prev,
                          educationItems: (prev.educationItems ?? []).map((row) =>
                            row.id === edu.id ? { ...row, category: val } : row
                          ),
                        }));
                      }}
                      className="w-full min-h-[38px] px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#1E3A8A] focus:outline-none"
                    />
                  </td>
                  <td className="p-2">
                    <textarea
                      rows={2}
                      aria-label={`교육 내용 ${idx + 1}`}
                      value={edu.content}
                      placeholder="구체적인 안전교육 및 전달사항 입력"
                      onChange={(e) => {
                        const val = e.target.value;
                        onChange((prev) => ({
                          ...prev,
                          educationItems: (prev.educationItems ?? []).map((row) =>
                            row.id === edu.id ? { ...row, content: val } : row
                          ),
                        }));
                      }}
                      className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#1E3A8A] focus:outline-none"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="text"
                      aria-label={`교육 비고 ${idx + 1}`}
                      value={edu.remark}
                      placeholder="예: 전원 복창"
                      onChange={(e) => {
                        const val = e.target.value;
                        onChange((prev) => ({
                          ...prev,
                          educationItems: (prev.educationItems ?? []).map((row) =>
                            row.id === edu.id ? { ...row, remark: val } : row
                          ),
                        }));
                      }}
                      className="w-full min-h-[38px] px-2.5 py-1.5 text-xs text-center rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#1E3A8A] focus:outline-none"
                    />
                  </td>
                  <td className="py-2.5 px-2 text-center">
                    <button
                      type="button"
                      aria-label={`교육 항목 ${idx + 1} 삭제`}
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          educationItems: (prev.educationItems ?? []).filter(
                            (row) => row.id !== edu.id
                          ),
                        }))
                      }
                      className="min-w-[34px] min-h-[34px] rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 inline-flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Collapsible Supplemental Field Notes & Attendee Sign-in Sheet */}
      <div className="rounded-xl border border-slate-200 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowSupplemental((prev) => !prev)}
          className="w-full px-4 py-3 bg-slate-50 hover:bg-slate-100 flex items-center justify-between gap-2 text-left transition-colors"
        >
          <div>
            <p className="text-xs sm:text-sm font-bold text-slate-800">
              현장 참고자료 및 참석자 서명란 (선택 작성 · {doc.attendees.length}명)
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              작업 개요 요약, 필수 안전수칙, 착용 보호구, 현장 질의응답 및 참석자 서명부를 추가로 관리할 수 있습니다.
            </p>
          </div>
          {showSupplemental ? (
            <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
          )}
        </button>

        {showSupplemental && (
          <div className="p-4 space-y-5 bg-white border-t border-slate-200">
            {/* Work summary */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">
                작업 개요 요약
              </label>
              <textarea
                rows={2}
                value={doc.workSummary}
                onChange={(e) => {
                  const workSummary = e.target.value;
                  onChange((prev) => ({ ...prev, workSummary }));
                }}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>

            {/* PPE & Safety Rules */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-800">
                    필수 안전수칙
                  </h4>
                  <button
                    type="button"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        safetyRules: [...prev.safetyRules, ''],
                      }))
                    }
                    className="min-h-[32px] px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    추가
                  </button>
                </div>
                <div className="space-y-1.5">
                  {doc.safetyRules.map((rule, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <span className="w-5 text-center font-mono text-[11px] font-bold text-slate-400">
                        {idx + 1}
                      </span>
                      <input
                        type="text"
                        value={rule}
                        onChange={(e) => {
                          const val = e.target.value;
                          onChange((prev) => ({
                            ...prev,
                            safetyRules: prev.safetyRules.map((r, i) =>
                              i === idx ? val : r
                            ),
                          }));
                        }}
                        className="flex-1 min-h-[36px] px-2.5 text-xs rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none"
                      />
                      <button
                        type="button"
                        aria-label="수칙 삭제"
                        onClick={() =>
                          onChange((prev) => ({
                            ...prev,
                            safetyRules: prev.safetyRules.filter((_, i) => i !== idx),
                          }))
                        }
                        className="min-w-[32px] min-h-[32px] rounded-lg text-slate-400 hover:text-red-600 inline-flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-800">
                    필수 착용 보호구
                  </h4>
                  <button
                    type="button"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        ppeItems: [...prev.ppeItems, ''],
                      }))
                    }
                    className="min-h-[32px] px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    추가
                  </button>
                </div>
                <div className="space-y-1.5">
                  {doc.ppeItems.map((ppe, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <span className="w-5 text-center font-mono text-[11px] font-bold text-slate-400">
                        {idx + 1}
                      </span>
                      <input
                        type="text"
                        value={ppe}
                        onChange={(e) => {
                          const val = e.target.value;
                          onChange((prev) => ({
                            ...prev,
                            ppeItems: prev.ppeItems.map((p, i) =>
                              i === idx ? val : p
                            ),
                          }));
                        }}
                        className="flex-1 min-h-[36px] px-2.5 text-xs rounded-lg border border-slate-200 bg-[#F8FAFC] focus:bg-white focus:outline-none"
                      />
                      <button
                        type="button"
                        aria-label="보호구 삭제"
                        onClick={() =>
                          onChange((prev) => ({
                            ...prev,
                            ppeItems: prev.ppeItems.filter((_, i) => i !== idx),
                          }))
                        }
                        className="min-w-[32px] min-h-[32px] rounded-lg text-slate-400 hover:text-red-600 inline-flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Attendees */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-800">
                  참석자 서명란 ({doc.attendees.length}명)
                </h4>
                <button
                  type="button"
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      attendees: [
                        ...prev.attendees,
                        {
                          id: `att-${Date.now()}`,
                          name: '',
                          role: '작업원',
                          healthStatus: '양호',
                        },
                      ],
                    }))
                  }
                  className="min-h-[32px] px-2.5 rounded-lg bg-[#EFF6FF] hover:bg-blue-100 text-[#1E3A8A] text-[11px] font-bold inline-flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  참석자 추가
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {doc.attendees.map((att, idx) => (
                  <div
                    key={att.id}
                    className="flex items-center gap-1.5 rounded-lg border border-slate-200 p-2 bg-[#F8FAFC]"
                  >
                    <span className="w-5 text-center font-mono text-[11px] font-bold text-slate-400">
                      {idx + 1}
                    </span>
                    <input
                      type="text"
                      value={att.role}
                      placeholder="역할"
                      onChange={(e) => {
                        const role = e.target.value;
                        onChange((prev) => ({
                          ...prev,
                          attendees: prev.attendees.map((a) =>
                            a.id === att.id ? { ...a, role } : a
                          ),
                        }));
                      }}
                      className="w-24 min-h-[34px] px-2 text-xs rounded border border-slate-200 bg-white"
                    />
                    <input
                      type="text"
                      value={att.name}
                      placeholder="성명"
                      onChange={(e) => {
                        const name = e.target.value;
                        onChange((prev) => ({
                          ...prev,
                          attendees: prev.attendees.map((a) =>
                            a.id === att.id ? { ...a, name } : a
                          ),
                        }));
                      }}
                      className="flex-1 min-w-0 min-h-[34px] px-2 text-xs rounded border border-slate-200 bg-white"
                    />
                    <input
                      type="text"
                      value={att.healthStatus}
                      placeholder="건강상태"
                      onChange={(e) => {
                        const healthStatus = e.target.value;
                        onChange((prev) => ({
                          ...prev,
                          attendees: prev.attendees.map((a) =>
                            a.id === att.id ? { ...a, healthStatus } : a
                          ),
                        }));
                      }}
                      className="w-16 min-h-[34px] px-2 text-xs text-center rounded border border-slate-200 bg-white"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
