import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { COMPANY_DEPARTMENTS } from '../data/documents';
import type { ContractType, HazardType } from '../types/safety';
import { getContractLabel, getHazardLabel } from '../utils/safetyLogic';

interface SaveProjectModalProps {
  isOpen: boolean;
  initialTitle?: string;
  contractType: ContractType;
  hazards: HazardType[];
  checkedCount: number;
  totalCount: number;
  onClose: () => void;
  onSave: (payload: {
    title: string;
    vendorName: string;
    department: string;
    memo: string;
  }) => void;
}

export function SaveProjectModal({
  isOpen,
  initialTitle = '',
  contractType,
  hazards,
  checkedCount,
  totalCount,
  onClose,
  onSave,
}: SaveProjectModalProps) {
  const [title, setTitle] = useState(initialTitle);
  const [vendorName, setVendorName] = useState('');
  const [department, setDepartment] = useState<string>('사업운영부');
  const [memo, setMemo] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setTitle(initialTitle.trim());
    setError(null);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, initialTitle, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('발주·공사 건명을 입력해 주세요.');
      return;
    }
    onSave({
      title: title.trim(),
      vendorName: vendorName.trim(),
      department: department.trim(),
      memo: memo.trim(),
    });
    setTitle('');
    setVendorName('');
    setMemo('');
    setError(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-project-title"
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-lg bg-white rounded-t-3xl md:rounded-2xl shadow-2xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="md:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-slate-300" aria-hidden="true" />
        </div>

        <div className="px-5 pt-3 md:pt-5 pb-3.5 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2
              id="save-project-title"
              className="text-lg font-bold text-slate-900"
            >
              내 체크리스트에 발주 건 저장
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              현재 진단 조건과 체크 현황을 기기에 저장해 지속적으로 관리합니다.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="저장 창 닫기"
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-5 py-4 space-y-4">
          {/* Diagnosis Summary */}
          <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5 text-xs text-slate-600 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-900">
                {getContractLabel(contractType)}
              </span>
              <span className="font-mono font-semibold text-[#1E3A8A] tabular-nums">
                체크 {checkedCount} / {totalCount}건
              </span>
            </div>
            <div>
              위험 작업: {hazards.map(getHazardLabel).join(' · ')}
            </div>
          </div>

          <div>
            <label
              htmlFor="order-title-input"
              className="block text-sm font-semibold text-slate-800 mb-1.5"
            >
              발주·공사 건명 <span className="text-red-600">*</span>
            </label>
            <input
              id="order-title-input"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              placeholder="예: 국제관 옥상 방수 및 외벽 보수공사"
              className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A] focus:border-[#1E3A8A]"
            />
            {error && (
              <p role="alert" className="mt-1.5 text-xs font-medium text-red-600">
                {error}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="order-vendor-input"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                수급업체명
              </label>
              <input
                id="order-vendor-input"
                type="text"
                value={vendorName}
                onChange={(e) => setVendorName(e.target.value)}
                placeholder="예: 흥안실업(주), (주)동성엘레베이터, (주)사람과기술, (주)신성CNS"
                className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A] focus:border-[#1E3A8A]"
              />
            </div>

            <div>
              <label
                htmlFor="order-dept-input"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                발주 부서
              </label>
              <select
                id="order-dept-input"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A] focus:border-[#1E3A8A]"
              >
                {COMPANY_DEPARTMENTS.map((dept) => (
                  <option key={dept.id} value={dept.name}>
                    {dept.managedServices
                      ? `${dept.name} (${dept.managedServices})`
                      : dept.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="order-memo-input"
              className="block text-sm font-semibold text-slate-800 mb-1.5"
            >
              현장 특이사항 메모 (선택)
            </label>
            <textarea
              id="order-memo-input"
              rows={2}
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              placeholder="착공 예정일, 작업 시간대, 방재센터 협의 사항 등"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A] focus:border-[#1E3A8A] resize-none"
            />
          </div>

          <div className="pt-2 pb-safe flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] px-4 rounded-xl text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
            >
              취소
            </button>
            <button
              type="submit"
              className="flex-1 min-h-[48px] px-4 rounded-xl text-sm font-bold text-white bg-[#1E3A8A] hover:bg-[#1E40AF] active:scale-[0.99] transition-all"
            >
              발주 체크리스트 저장
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
