import assert from 'node:assert/strict';
import test from 'node:test';
import type { UserProfile } from '../types/auth';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  canManageTargetUser,
  CHECKLIST_FIELD_LIMITS,
  filterAndSortUsers,
  isBootstrapAdminEmail,
  resolveAccessGateState,
  sanitizeChecklistForFirestore,
  summarizeUsersByStatus,
  USER_FIELD_LIMITS,
  validateEmailAddress,
  validateEmailPasswordLogin,
  validateEmailPasswordSignup,
  validateRejectionReason,
  validateSignupRequest,
} from './authLogic';

function makeUser(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    uid: 'user_1',
    email: 'staff@yemc.co.kr',
    name: '김안전',
    department: '시설안전부',
    position: '대리',
    requestNote: '현장 점검 담당입니다.',
    role: 'user',
    status: 'pending',
    rejectionReason: '',
    reviewedBy: '',
    createdAt: '2026-05-01T00:00:00.000Z',
    updatedAt: '2026-05-01T00:00:00.000Z',
    ...overrides,
  };
}

test('isBootstrapAdminEmail matches bootstrap admin case-insensitively', () => {
  assert.equal(isBootstrapAdminEmail(BOOTSTRAP_ADMIN_EMAIL), true);
  assert.equal(isBootstrapAdminEmail('  FOREDER127@GMAIL.COM '), true);
  assert.equal(isBootstrapAdminEmail('other@gmail.com'), false);
  assert.equal(isBootstrapAdminEmail(null), false);
});

test('validateSignupRequest enforces required name, official department, and length caps', () => {
  const emptyName = validateSignupRequest({
    name: '   ',
    department: '시설안전부',
    position: '과장',
    requestNote: '',
  });
  assert.equal(emptyName.ok, false);

  const badDept = validateSignupRequest({
    name: '홍길동',
    department: '외부부서',
    position: '',
    requestNote: '',
  });
  assert.equal(badDept.ok, false);

  const tooLongNote = validateSignupRequest({
    name: '홍길동',
    department: '사업운영부',
    position: '대리',
    requestNote: '가'.repeat(USER_FIELD_LIMITS.requestNoteMax + 1),
  });
  assert.equal(tooLongNote.ok, false);

  const valid = validateSignupRequest({
    name: '  홍길동 ',
    department: '사업운영부',
    position: '  주임 ',
    requestNote: '  승강기 유지보수 담당 ',
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.deepEqual(valid.sanitized, {
      name: '홍길동',
      department: '사업운영부',
      position: '주임',
      requestNote: '승강기 유지보수 담당',
    });
  }
});

test('validateRejectionReason requires non-empty text within 300 chars', () => {
  assert.equal(validateRejectionReason('   ').ok, false);
  assert.equal(
    validateRejectionReason('a'.repeat(USER_FIELD_LIMITS.rejectionReasonMax + 1)).ok,
    false
  );
  const ok = validateRejectionReason('  소속 부서 확인 불가  ');
  assert.equal(ok.ok, true);
  if (ok.ok) assert.equal(ok.value, '소속 부서 확인 불가');
});

test('resolveAccessGateState transitions cleanly across all auth and approval states', () => {
  assert.equal(
    resolveAccessGateState({
      authReady: false,
      isAuthenticated: false,
      profileLoaded: false,
      profile: null,
    }),
    'loading'
  );
  assert.equal(
    resolveAccessGateState({
      authReady: true,
      isAuthenticated: false,
      profileLoaded: true,
      profile: null,
    }),
    'unauthenticated'
  );
  assert.equal(
    resolveAccessGateState({
      authReady: true,
      isAuthenticated: true,
      profileLoaded: false,
      profile: null,
    }),
    'loading'
  );
  assert.equal(
    resolveAccessGateState({
      authReady: true,
      isAuthenticated: true,
      profileLoaded: true,
      profile: null,
    }),
    'needs_signup'
  );
  assert.equal(
    resolveAccessGateState({
      authReady: true,
      isAuthenticated: true,
      profileLoaded: true,
      profile: { status: 'pending' },
    }),
    'pending'
  );
  assert.equal(
    resolveAccessGateState({
      authReady: true,
      isAuthenticated: true,
      profileLoaded: true,
      profile: { status: 'rejected' },
    }),
    'rejected'
  );
  assert.equal(
    resolveAccessGateState({
      authReady: true,
      isAuthenticated: true,
      emailVerified: false,
      profileLoaded: true,
      profile: null,
    }),
    'needs_email_verification'
  );
  assert.equal(
    resolveAccessGateState({
      authReady: true,
      isAuthenticated: true,
      emailVerified: true,
      profileLoaded: true,
      profile: { status: 'approved' },
    }),
    'approved'
  );
});

test('validateEmailAddress, validateEmailPasswordLogin, and validateEmailPasswordSignup enforce rules', () => {
  assert.equal(validateEmailAddress('').ok, false);
  assert.equal(validateEmailAddress('not-an-email').ok, false);
  const validEmail = validateEmailAddress('  Staff@YEMC.co.kr ');
  assert.equal(validEmail.ok, true);
  if (validEmail.ok) {
    assert.equal(validEmail.email, 'staff@yemc.co.kr');
  }

  assert.equal(
    validateEmailPasswordLogin({ email: 'user@yemc.co.kr', password: '' }).ok,
    false
  );
  assert.equal(
    validateEmailPasswordLogin({ email: 'user@yemc.co.kr', password: 'secret' }).ok,
    true
  );

  assert.equal(
    validateEmailPasswordSignup({
      email: 'user@yemc.co.kr',
      password: '123',
      confirmPassword: '123',
    }).ok,
    false
  );
  assert.equal(
    validateEmailPasswordSignup({
      email: 'user@yemc.co.kr',
      password: 'password123',
      confirmPassword: 'password456',
    }).ok,
    false
  );
  assert.equal(
    validateEmailPasswordSignup({
      email: 'user@yemc.co.kr',
      password: 'password123',
      confirmPassword: 'password123',
    }).ok,
    true
  );
});

test('canManageTargetUser protects self and bootstrap admin while allowing admin moderation of others', () => {
  const bootstrapAdmin = makeUser({
    uid: 'admin_root',
    email: BOOTSTRAP_ADMIN_EMAIL,
    role: 'admin',
    status: 'approved',
  });
  const secondAdmin = makeUser({
    uid: 'admin_2',
    email: 'admin2@yemc.co.kr',
    role: 'admin',
    status: 'approved',
  });
  const pendingUser = makeUser({
    uid: 'u_pending',
    email: 'new@yemc.co.kr',
    role: 'user',
    status: 'pending',
  });
  const approvedUser = makeUser({
    uid: 'u_approved',
    email: 'ok@yemc.co.kr',
    role: 'user',
    status: 'approved',
  });
  const regularUser = makeUser({
    uid: 'u_regular',
    email: 'reg@yemc.co.kr',
    role: 'user',
    status: 'approved',
  });

  // Non-admin cannot manage anyone
  assert.deepEqual(canManageTargetUser(regularUser, pendingUser), {
    canApprove: false,
    canReject: false,
    canToggleRole: false,
    canDelete: false,
  });

  // Second admin cannot modify bootstrap admin
  const onBootstrap = canManageTargetUser(secondAdmin, bootstrapAdmin);
  assert.equal(onBootstrap.canReject, false);
  assert.equal(onBootstrap.canToggleRole, false);
  assert.equal(onBootstrap.canDelete, false);
  assert.equal(onBootstrap.protectedLabel, '기본 최고관리자');

  // Admin cannot self-demote or self-delete
  const onSelf = canManageTargetUser(secondAdmin, secondAdmin);
  assert.equal(onSelf.canToggleRole, false);
  assert.equal(onSelf.canDelete, false);
  assert.equal(onSelf.protectedLabel, '현재 로그인 계정');

  // Admin can approve/reject/delete pending user, cannot promote before approval
  const onPending = canManageTargetUser(bootstrapAdmin, pendingUser);
  assert.equal(onPending.canApprove, true);
  assert.equal(onPending.canReject, true);
  assert.equal(onPending.canToggleRole, false);
  assert.equal(onPending.canDelete, true);

  // Admin can toggle role, reject, or delete approved user
  const onApproved = canManageTargetUser(bootstrapAdmin, approvedUser);
  assert.equal(onApproved.canApprove, false);
  assert.equal(onApproved.canReject, true);
  assert.equal(onApproved.canToggleRole, true);
  assert.equal(onApproved.canDelete, true);
});

test('summarizeUsersByStatus and filterAndSortUsers prioritize pending requests and search fields', () => {
  const users: UserProfile[] = [
    makeUser({
      uid: 'a1',
      name: '박관리',
      email: 'admin@yemc.co.kr',
      role: 'admin',
      status: 'approved',
      updatedAt: '2026-05-03T00:00:00.000Z',
    }),
    makeUser({
      uid: 'u1',
      name: '이대기',
      email: 'pending@yemc.co.kr',
      department: '사업운영부',
      status: 'pending',
      updatedAt: '2026-05-02T00:00:00.000Z',
    }),
    makeUser({
      uid: 'u2',
      name: '최반려',
      email: 'rej@yemc.co.kr',
      department: '경영지원부',
      status: 'rejected',
      updatedAt: '2026-05-04T00:00:00.000Z',
    }),
  ];

  assert.deepEqual(summarizeUsersByStatus(users), {
    total: 3,
    pending: 1,
    approved: 1,
    rejected: 1,
    admins: 1,
  });

  const sortedAll = filterAndSortUsers(users, {
    statusFilter: 'all',
    query: '',
  });
  assert.deepEqual(
    sortedAll.map((u) => u.uid),
    ['u1', 'a1', 'u2']
  );

  const byDept = filterAndSortUsers(users, {
    statusFilter: 'all',
    query: '사업운영부',
  });
  assert.deepEqual(
    byDept.map((u) => u.uid),
    ['u1']
  );
});

test('sanitizeChecklistForFirestore clamps fields to exact firebase-blueprint.json invariants', () => {
  const payload = sanitizeChecklistForFirestore(
    {
      id: 'bad id / .. / test!',
      title: '  ' + '가'.repeat(200),
      vendorName: '수급업체'.repeat(40),
      department: '발주부서', // legacy fallback not in official enum
      contractType: 'construction',
      hazards: [],
      checkedDocIds: ['doc-1', 'doc-1', '  ', 'doc-2'],
      memo: '메모'.repeat(600),
    },
    'uid_123'
  );

  assert.match(payload.id, /^[a-zA-Z0-9_-]+$/);
  assert.equal(payload.ownerUid, 'uid_123');
  assert.equal(payload.title.length, CHECKLIST_FIELD_LIMITS.titleMax);
  assert.equal(payload.vendorName.length, CHECKLIST_FIELD_LIMITS.vendorNameMax);
  assert.equal(payload.department, '사업운영부');
  assert.deepEqual(payload.hazards, ['none']);
  assert.deepEqual(payload.checkedDocIds, ['doc-1', 'doc-2']);
  assert.equal(payload.memo.length, CHECKLIST_FIELD_LIMITS.memoMax);
});
