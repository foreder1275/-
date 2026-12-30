import {
  APPROVAL_LINE_OPTIONS,
  type ApprovalLineType,
} from '../utils/approvalLine';

interface ApprovalLineSelectorProps {
  value: ApprovalLineType;
  onChange: (next: ApprovalLineType) => void;
  compact?: boolean;
  label?: string;
}

export function ApprovalLineSelector({
  value,
  onChange,
  compact = false,
  label = '결재란',
}: ApprovalLineSelectorProps) {
  return (
    <div
      className={`inline-flex flex-wrap items-center gap-2 ${
        compact ? '' : 'w-full sm:w-auto'
      }`}
    >
      <span className="text-xs font-bold text-slate-600 whitespace-nowrap">
        {label}
      </span>
      <div
        role="radiogroup"
        aria-label={`${label} 구성 선택`}
        className="inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200 gap-1"
      >
        {APPROVAL_LINE_OPTIONS.map((opt) => {
          const isSelected = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => onChange(opt.id)}
              className={`${
                compact ? 'min-h-[36px] px-2.5 text-xs' : 'min-h-[40px] px-3 text-xs sm:text-[13px]'
              } rounded-lg font-bold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] ${
                isSelected
                  ? 'bg-[#1E3A8A] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
              }`}
            >
              {opt.shortLabel}
            </button>
          );
        })}
      </div>
    </div>
  );
}
