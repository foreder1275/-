export type ApprovalLineType = 'three_step' | 'two_step';

export interface ApprovalLineOption {
  id: ApprovalLineType;
  label: string;
  shortLabel: string;
  slots: readonly string[];
}

export const DEFAULT_APPROVAL_LINE: ApprovalLineType = 'three_step';

export const APPROVAL_LINE_OPTIONS: readonly ApprovalLineOption[] = [
  {
    id: 'three_step',
    label: '작성 · 검토 · 승인',
    shortLabel: '작성·검토·승인',
    slots: ['작성', '검토', '승인'],
  },
  {
    id: 'two_step',
    label: '작성 · 승인',
    shortLabel: '작성·승인',
    slots: ['작성', '승인'],
  },
] as const;

const STORAGE_KEY = 'yemc_preferred_approval_line_v1';

export function normalizeApprovalLine(value: unknown): ApprovalLineType {
  return value === 'two_step' ? 'two_step' : 'three_step';
}

export function getApprovalLineSlots(
  type?: ApprovalLineType
): readonly string[] {
  const normalized = normalizeApprovalLine(type);
  return normalized === 'two_step'
    ? ['작성', '승인']
    : ['작성', '검토', '승인'];
}

export function getApprovalLineLabel(type?: ApprovalLineType): string {
  const normalized = normalizeApprovalLine(type);
  return normalized === 'two_step' ? '작성 · 승인' : '작성 · 검토 · 승인';
}

export function loadPreferredApprovalLine(): ApprovalLineType {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return DEFAULT_APPROVAL_LINE;
    }
    return normalizeApprovalLine(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return DEFAULT_APPROVAL_LINE;
  }
}

export function savePreferredApprovalLine(type: ApprovalLineType): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, normalizeApprovalLine(type));
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}
