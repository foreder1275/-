import type {
  AccessGateState,
  ApprovalStatus,
  OfficialDepartment,
  SignupRequestInput,
  UserProfile,
} from '../types/auth';
import type { ContractType, HazardType, OrderChecklist } from '../types/safety';

export const BOOTSTRAP_ADMIN_EMAIL = 'foreder127@gmail.com';

export const OFFICIAL_DEPARTMENTS: readonly OfficialDepartment[] = [
  '경영지원부',
  '사업운영부',
  '시설안전부',
  '기획마케팅부',
] as const;

export const VALID_CONTRACTS: readonly ContractType[] = [
  'service',
  'maintenance',
  'construction',
] as const;

export const VALID_HAZARDS: readonly HazardType[] = [
  'none',
  'hotwork',
  'electrical',
  'confined',
  'height',
  'diving',
] as const;

export const USER_FIELD_LIMITS = {
  uidMin: 1,
  uidMax: 128,
  emailMin: 3,
  emailMax: 120,
  nameMin: 1,
  nameMax: 50,
  departmentMax: 30,
  positionMax: 40,
  requestNoteMax: 300,
  rejectionReasonMax: 300,
  reviewedByMax: 120,
} as const;

export const CHECKLIST_FIELD_LIMITS = {
  idMin: 1,
  idMax: 128,
  titleMin: 1,
  titleMax: 150,
  vendorNameMax: 100,
  memoMax: 1000,
  hazardsMin: 1,
  hazardsMax: 6,
  checkedDocIdsMax: 50,
  docIdMax: 80,
} as const;

const SAFE_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const PASSWORD_MIN_LENGTH = 6;
export const PASSWORD_MAX_LENGTH = 128;

export function validateEmailAddress(
  rawEmail: string
): { ok: true; email: string } | { ok: false; error: string } {
  const email = rawEmail.trim().toLowerCase();
  if (!email) {
    return { ok: false, error: '이메일 주소를 입력해 주세요.' };
  }
  if (email.length > USER_FIELD_LIMITS.emailMax || !EMAIL_PATTERN.test(email)) {
    return { ok: false, error: '올바른 이메일 주소 형식을 입력해 주세요.' };
  }
  return { ok: true, email };
}

export function validateEmailPasswordLogin(input: {
  email: string;
  password: string;
}): { ok: true; email: string; password: string } | { ok: false; error: string } {
  const emailCheck = validateEmailAddress(input.email);
  if (!emailCheck.ok) return emailCheck;

  if (!input.password) {
    return { ok: false, error: '비밀번호를 입력해 주세요.' };
  }
  if (input.password.length > PASSWORD_MAX_LENGTH) {
    return {
      ok: false,
      error: `비밀번호는 ${PASSWORD_MAX_LENGTH}자 이하로 입력해 주세요.`,
    };
  }
  return { ok: true, email: emailCheck.email, password: input.password };
}

export function validateEmailPasswordSignup(input: {
  email: string;
  password: string;
  confirmPassword: string;
}): { ok: true; email: string; password: string } | { ok: false; error: string } {
  const emailCheck = validateEmailAddress(input.email);
  if (!emailCheck.ok) return emailCheck;

  if (input.password.length < PASSWORD_MIN_LENGTH) {
    return {
      ok: false,
      error: `비밀번호는 ${PASSWORD_MIN_LENGTH}자 이상으로 입력해 주세요.`,
    };
  }
  if (input.password.length > PASSWORD_MAX_LENGTH) {
    return {
      ok: false,
      error: `비밀번호는 ${PASSWORD_MAX_LENGTH}자 이하로 입력해 주세요.`,
    };
  }
  if (input.password !== input.confirmPassword) {
    return { ok: false, error: '비밀번호와 비밀번호 확인이 일치하지 않습니다.' };
  }
  return { ok: true, email: emailCheck.email, password: input.password };
}

export function isOfficialDepartment(value: string): value is OfficialDepartment {
  return (OFFICIAL_DEPARTMENTS as readonly string[]).includes(value);
}

export function isBootstrapAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === BOOTSTRAP_ADMIN_EMAIL;
}

export function validateSignupRequest(
  input: SignupRequestInput
):
  | {
      ok: true;
      sanitized: {
        name: string;
        department: OfficialDepartment;
        position: string;
        requestNote: string;
      };
    }
  | { ok: false; error: string } {
  const name = input.name.trim();
  const department = input.department.trim();
  const position = input.position.trim();
  const requestNote = input.requestNote.trim();

  if (name.length < USER_FIELD_LIMITS.nameMin) {
    return { ok: false, error: '성명을 입력해 주세요.' };
  }
  if (name.length > USER_FIELD_LIMITS.nameMax) {
    return {
      ok: false,
      error: `성명은 ${USER_FIELD_LIMITS.nameMax}자 이하로 입력해 주세요.`,
    };
  }

  if (!isOfficialDepartment(department)) {
    return { ok: false, error: '소속 부서를 선택해 주세요.' };
  }

  if (position.length > USER_FIELD_LIMITS.positionMax) {
    return {
      ok: false,
      error: `직급/직책은 ${USER_FIELD_LIMITS.positionMax}자 이하로 입력해 주세요.`,
    };
  }

  if (requestNote.length > USER_FIELD_LIMITS.requestNoteMax) {
    return {
      ok: false,
      error: `요청 메모는 ${USER_FIELD_LIMITS.requestNoteMax}자 이하로 입력해 주세요.`,
    };
  }

  return {
    ok: true,
    sanitized: {
      name,
      department,
      position,
      requestNote,
    },
  };
}

export function validateRejectionReason(
  reason: string
): { ok: true; value: string } | { ok: false; error: string } {
  const trimmed = reason.trim();
  if (trimmed.length === 0) {
    return { ok: false, error: '반려 또는 접근 정지 사유를 입력해 주세요.' };
  }
  if (trimmed.length > USER_FIELD_LIMITS.rejectionReasonMax) {
    return {
      ok: false,
      error: `사유는 ${USER_FIELD_LIMITS.rejectionReasonMax}자 이하로 입력해 주세요.`,
    };
  }
  return { ok: true, value: trimmed };
}

export function resolveAccessGateState(params: {
  authReady: boolean;
  isAuthenticated: boolean;
  emailVerified?: boolean;
  profileLoaded: boolean;
  profile: Pick<UserProfile, 'status'> | null;
}): AccessGateState {
  if (!params.authReady) {
    return 'loading';
  }
  if (!params.isAuthenticated) {
    return 'unauthenticated';
  }
  if (params.emailVerified === false) {
    return 'needs_email_verification';
  }
  if (!params.profileLoaded) {
    return 'loading';
  }
  if (!params.profile) {
    return 'needs_signup';
  }
  if (params.profile.status === 'approved') {
    return 'approved';
  }
  if (params.profile.status === 'rejected') {
    return 'rejected';
  }
  return 'pending';
}

export interface ManageTargetPermissions {
  canApprove: boolean;
  canReject: boolean;
  canToggleRole: boolean;
  canDelete: boolean;
  protectedLabel?: string;
}

export function canManageTargetUser(
  actor: Pick<UserProfile, 'uid' | 'email' | 'role' | 'status'> | null,
  target: Pick<UserProfile, 'uid' | 'email' | 'role' | 'status'>
): ManageTargetPermissions {
  const actorIsActiveAdmin =
    actor !== null && actor.role === 'admin' && actor.status === 'approved';
  if (!actorIsActiveAdmin) {
    return {
      canApprove: false,
      canReject: false,
      canToggleRole: false,
      canDelete: false,
    };
  }

  const targetIsBootstrapAdmin = isBootstrapAdminEmail(target.email);
  const targetIsSelf = actor.uid === target.uid;

  if (targetIsBootstrapAdmin) {
    return {
      canApprove: false,
      canReject: false,
      canToggleRole: false,
      canDelete: false,
      protectedLabel: '기본 최고관리자',
    };
  }

  if (targetIsSelf) {
    return {
      canApprove: false,
      canReject: false,
      canToggleRole: false,
      canDelete: false,
      protectedLabel: '현재 로그인 계정',
    };
  }

  return {
    canApprove: target.status !== 'approved',
    canReject: target.status !== 'rejected',
    canToggleRole: target.status === 'approved',
    canDelete: true,
  };
}

export interface UserSummaryCounts {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  admins: number;
}

export function summarizeUsersByStatus(users: UserProfile[]): UserSummaryCounts {
  let pending = 0;
  let approved = 0;
  let rejected = 0;
  let admins = 0;

  for (const user of users) {
    if (user.status === 'pending') pending += 1;
    else if (user.status === 'approved') approved += 1;
    else if (user.status === 'rejected') rejected += 1;

    if (user.role === 'admin' && user.status === 'approved') {
      admins += 1;
    }
  }

  return {
    total: users.length,
    pending,
    approved,
    rejected,
    admins,
  };
}

const STATUS_SORT_PRIORITY: Record<ApprovalStatus, number> = {
  pending: 0,
  approved: 1,
  rejected: 2,
};

export function filterAndSortUsers(
  users: UserProfile[],
  options: {
    statusFilter: ApprovalStatus | 'all';
    query: string;
  }
): UserProfile[] {
  const normalizedQuery = options.query.trim().toLowerCase();

  return users
    .filter((user) => {
      if (
        options.statusFilter !== 'all' &&
        user.status !== options.statusFilter
      ) {
        return false;
      }
      if (!normalizedQuery) return true;
      const haystack = [
        user.name,
        user.email,
        user.department,
        user.position,
        user.requestNote,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    })
    .sort((a, b) => {
      const statusDiff =
        STATUS_SORT_PRIORITY[a.status] - STATUS_SORT_PRIORITY[b.status];
      if (statusDiff !== 0) return statusDiff;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
}

export interface SanitizedChecklistPayload {
  id: string;
  ownerUid: string;
  title: string;
  vendorName: string;
  department: OfficialDepartment;
  contractType: ContractType;
  hazards: HazardType[];
  checkedDocIds: string[];
  memo: string;
}

export function sanitizeChecklistId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, CHECKLIST_FIELD_LIMITS.idMax);
  if (cleaned.length >= CHECKLIST_FIELD_LIMITS.idMin && SAFE_ID_PATTERN.test(cleaned)) {
    return cleaned;
  }
  return `ord_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function sanitizeChecklistForFirestore(
  checklist: Pick<
    OrderChecklist,
    'id' | 'title' | 'vendorName' | 'department' | 'contractType' | 'hazards' | 'checkedDocIds' | 'memo'
  >,
  ownerUid: string
): SanitizedChecklistPayload {
  const safeId = sanitizeChecklistId(checklist.id);
  const safeTitle =
    checklist.title.trim().slice(0, CHECKLIST_FIELD_LIMITS.titleMax) ||
    '미지정 발주 건';
  const safeVendor = checklist.vendorName
    .trim()
    .slice(0, CHECKLIST_FIELD_LIMITS.vendorNameMax);
  const safeDepartment: OfficialDepartment = isOfficialDepartment(
    checklist.department
  )
    ? checklist.department
    : '사업운영부';
  const safeContractType: ContractType = (
    VALID_CONTRACTS as readonly string[]
  ).includes(checklist.contractType)
    ? checklist.contractType
    : 'maintenance';

  const uniqueValidHazards = Array.from(
    new Set(
      checklist.hazards.filter((h): h is HazardType =>
        (VALID_HAZARDS as readonly string[]).includes(h)
      )
    )
  ).slice(0, CHECKLIST_FIELD_LIMITS.hazardsMax);

  const safeHazards: HazardType[] =
    uniqueValidHazards.length > 0 ? uniqueValidHazards : ['none'];

  const safeCheckedDocIds = Array.from(
    new Set(
      checklist.checkedDocIds
        .map((id) => id.trim())
        .filter((id) => id.length > 0 && id.length <= CHECKLIST_FIELD_LIMITS.docIdMax)
    )
  ).slice(0, CHECKLIST_FIELD_LIMITS.checkedDocIdsMax);

  const safeMemo = checklist.memo
    .trim()
    .slice(0, CHECKLIST_FIELD_LIMITS.memoMax);

  return {
    id: safeId,
    ownerUid,
    title: safeTitle,
    vendorName: safeVendor,
    department: safeDepartment,
    contractType: safeContractType,
    hazards: safeHazards,
    checkedDocIds: safeCheckedDocIds,
    memo: safeMemo,
  };
}
