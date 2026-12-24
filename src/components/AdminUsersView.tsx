import { useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Loader2,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  approveUserAccount,
  deleteUserAccount,
  rejectUserAccount,
  updateUserRole,
} from '../services/usersAdminFirestore';
import type { ApprovalStatus, UserProfile } from '../types/auth';
import {
  canManageTargetUser,
  filterAndSortUsers,
  summarizeUsersByStatus,
  USER_FIELD_LIMITS,
  validateRejectionReason,
} from '../utils/authLogic';

interface AdminUsersViewProps {
  users: UserProfile[];
  loading: boolean;
  onNotify: (message: string) => void;
}

type FilterOption = ApprovalStatus | 'all';

function formatKoreanDateTime(iso: string): string {
  try {
    const d = new Date(iso);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${yyyy}.${mm}.${dd} ${hh}:${min}`;
  } catch {
    return '';
  }
}

export function AdminUsersView({
  users,
  loading,
  onNotify,
}: AdminUsersViewProps) {
  const { profile: currentAdmin, isAdmin } = useAuth();
  const [statusFilter, setStatusFilter] = useState<FilterOption>('pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyUid, setBusyUid] = useState<string | null>(null);

  // Inline rejection form state (avoids browser prompt/alert)
  const [rejectingUid, setRejectingUid] = useState<string | null>(null);
  const [rejectionInput, setRejectionInput] = useState('');
  const [rejectionError, setRejectionError] = useState<string | null>(null);

  // Inline delete confirmation state (avoids window.confirm)
  const [confirmDeleteUid, setConfirmDeleteUid] = useState<string | null>(null);

  const summary = useMemo(() => summarizeUsersByStatus(users), [users]);

  const filteredUsers = useMemo(
    () =>
      filterAndSortUsers(users, {
        statusFilter,
        query: searchQuery,
      }),
    [users, statusFilter, searchQuery]
  );

  if (!isAdmin || !currentAdmin) {
    return (
      <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center">
        <p className="text-sm font-semibold text-slate-700">
          관리자 권한이 필요한 화면입니다.
        </p>
      </div>
    );
  }

  const handleApprove = async (target: UserProfile) => {
    setBusyUid(target.uid);
    try {
      await approveUserAccount(target.uid, currentAdmin.email);
      setRejectingUid(null);
      setConfirmDeleteUid(null);
      onNotify(`${target.name} (${target.department}) 계정을 승인했습니다.`);
    } catch {
      onNotify('승인 처리 중 오류가 발생했습니다. 다시 시도해 주세요.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleOpenReject = (target: UserProfile) => {
    setConfirmDeleteUid(null);
    setRejectingUid(target.uid);
    setRejectionInput(
      target.rejectionReason ||
        '소속 부서 또는 임직원 여부를 확인할 수 없습니다. 담당자 확인 후 재신청해 주세요.'
    );
    setRejectionError(null);
  };

  const handleConfirmReject = async (target: UserProfile) => {
    const validated = validateRejectionReason(rejectionInput);
    if (!validated.ok) {
      setRejectionError(validated.error);
      return;
    }
    setRejectionError(null);
    setBusyUid(target.uid);
    try {
      await rejectUserAccount(target.uid, validated.value, currentAdmin.email);
      setRejectingUid(null);
      setRejectionInput('');
      onNotify(`${target.name} 계정을 반려(접근 제한) 처리했습니다.`);
    } catch {
      onNotify('반려 처리 중 오류가 발생했습니다. 다시 시도해 주세요.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleToggleRole = async (target: UserProfile) => {
    const nextRole = target.role === 'admin' ? 'user' : 'admin';
    setBusyUid(target.uid);
    try {
      await updateUserRole(target.uid, nextRole, currentAdmin.email);
      onNotify(
        nextRole === 'admin'
          ? `${target.name} 계정에 관리자 권한을 부여했습니다.`
          : `${target.name} 계정을 일반 사용자로 변경했습니다.`
      );
    } catch {
      onNotify('권한 변경 중 오류가 발생했습니다. 다시 시도해 주세요.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleDelete = async (target: UserProfile) => {
    setBusyUid(target.uid);
    try {
      await deleteUserAccount(target.uid);
      setConfirmDeleteUid(null);
      onNotify(`${target.name} 회원 정보를 삭제했습니다.`);
    } catch {
      onNotify('회원 삭제 중 오류가 발생했습니다. 다시 시도해 주세요.');
    } finally {
      setBusyUid(null);
    }
  };

  const filterTabs: { id: FilterOption; label: string; count: number }[] = [
    { id: 'pending', label: '승인 대기', count: summary.pending },
    { id: 'approved', label: '승인 완료', count: summary.approved },
    { id: 'rejected', label: '반려됨', count: summary.rejected },
    { id: 'all', label: '전체', count: summary.total },
  ];

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1E3A8A] mb-1">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>관리자 전용</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            회원 승인 및 권한 관리
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            신규 회원가입 요청을 검토하여 승인·반려하고, 임직원 계정의 관리자 권한을 관리합니다.
          </p>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setStatusFilter('pending')}
          className={`text-left rounded-2xl p-4 border transition-colors ${
            summary.pending > 0
              ? 'bg-amber-50/80 border-amber-300 hover:border-amber-400'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>승인 대기</span>
            <Clock
              className={`w-4 h-4 ${
                summary.pending > 0 ? 'text-amber-600' : 'text-slate-400'
              }`}
              aria-hidden="true"
            />
          </div>
          <p
            className={`text-2xl font-bold mt-2 tabular-nums ${
              summary.pending > 0 ? 'text-amber-800' : 'text-slate-900'
            }`}
          >
            {summary.pending}
            <span className="text-sm font-medium ml-1">명</span>
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('approved')}
          className="text-left rounded-2xl bg-white border border-slate-200 hover:border-slate-300 p-4 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>승인 완료 (활성)</span>
            <UserCheck className="w-4 h-4 text-emerald-600" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
            {summary.approved}
            <span className="text-sm font-medium ml-1">명</span>
          </p>
        </button>

        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>관리자</span>
            <Shield className="w-4 h-4 text-[#1E3A8A]" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold text-[#1E3A8A] mt-2 tabular-nums">
            {summary.admins}
            <span className="text-sm font-medium text-slate-600 ml-1">명</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className="text-left rounded-2xl bg-white border border-slate-200 hover:border-slate-300 p-4 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>전체 등록 회원</span>
            <Users className="w-4 h-4 text-slate-500" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
            {summary.total}
            <span className="text-sm font-medium ml-1">명</span>
          </p>
        </button>
      </div>

      {/* Filter Tabs + Search Input */}
      <div className="rounded-2xl bg-white border border-slate-200 p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="회원 승인 상태 필터"
            className="flex flex-wrap items-center gap-1.5"
          >
            {filterTabs.map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`min-h-[38px] px-3 rounded-lg text-xs sm:text-sm font-bold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#1E3A8A] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {tab.label} ({tab.count})
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="성명, 이메일, 부서 검색..."
              aria-label="회원 검색"
              className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>
        </div>
      </div>

      {/* Member List */}
      {loading ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center">
          <div className="inline-flex items-center gap-2 text-sm text-slate-600 font-medium">
            <Loader2 className="w-4 h-4 animate-spin text-[#1E3A8A]" aria-hidden="true" />
            <span>회원 목록을 불러오는 중입니다...</span>
          </div>
        </div>
      ) : filteredUsers.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-2">
          <p className="text-base font-bold text-slate-900">
            {statusFilter === 'pending' && !searchQuery
              ? '현재 승인 대기 중인 요청이 없습니다.'
              : '조건에 일치하는 회원이 없습니다.'}
          </p>
          <p className="text-xs sm:text-sm text-slate-500">
            {statusFilter === 'pending' && !searchQuery
              ? '신규 사용자가 회원가입을 신청하면 이 목록에 실시간으로 표시됩니다.'
              : '다른 상태 탭을 선택하거나 검색어를 초기화해 보세요.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredUsers.map((member) => {
            const perms = canManageTargetUser(currentAdmin, member);
            const isBusy = busyUid === member.uid;
            const isRejectOpen = rejectingUid === member.uid;
            const isConfirmingDelete = confirmDeleteUid === member.uid;

            const statusBadge =
              member.status === 'pending'
                ? {
                    label: '승인 대기',
                    cls: 'bg-amber-100 text-amber-900 border-amber-300',
                  }
                : member.status === 'approved'
                  ? {
                      label: '승인 완료',
                      cls: 'bg-emerald-50 text-emerald-800 border-emerald-200',
                    }
                  : {
                      label: '반려됨',
                      cls: 'bg-red-50 text-red-800 border-red-200',
                    };

            return (
              <article
                key={member.uid}
                className={`rounded-2xl bg-white border p-4 sm:p-5 space-y-3.5 ${
                  member.status === 'pending'
                    ? 'border-amber-300/90'
                    : 'border-slate-200'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  {/* Member Metadata */}
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold text-slate-900">
                        {member.name}
                      </h2>
                      {member.position && (
                        <span className="text-xs font-medium text-slate-600">
                          {member.position}
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-bold ${statusBadge.cls}`}
                      >
                        {statusBadge.label}
                      </span>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold ${
                          member.role === 'admin'
                            ? 'bg-[#1E3A8A] text-white'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {member.role === 'admin' ? '관리자' : '사용자'}
                      </span>
                      {perms.protectedLabel && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded bg-blue-50 text-[#1E3A8A] border border-blue-200 text-[11px] font-semibold">
                          {perms.protectedLabel}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                      <span className="font-semibold text-slate-800">
                        {member.department}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        |
                      </span>
                      <span className="break-all">{member.email}</span>
                      <span aria-hidden="true" className="text-slate-300">
                        |
                      </span>
                      <span className="tabular-nums text-slate-500">
                        최근 변경: {formatKoreanDateTime(member.updatedAt)}
                      </span>
                    </div>

                    {member.requestNote && (
                      <p className="text-xs text-slate-700 bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
                        <span className="font-semibold text-slate-500 mr-1.5">
                          요청 메모:
                        </span>
                        {member.requestNote}
                      </p>
                    )}

                    {member.status === 'rejected' && member.rejectionReason && (
                      <p className="text-xs text-red-800 bg-red-50/70 border border-red-200 rounded-lg px-3 py-2">
                        <span className="font-bold mr-1.5">반려 사유:</span>
                        {member.rejectionReason}
                      </p>
                    )}
                  </div>

                  {/* Moderation Actions */}
                  {!perms.protectedLabel && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {perms.canApprove && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleApprove(member)}
                          aria-label={`${member.name} 승인`}
                          className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-60 transition-colors"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>승인</span>
                        </button>
                      )}

                      {perms.canToggleRole && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleToggleRole(member)}
                          aria-label={
                            member.role === 'admin'
                              ? `${member.name} 일반 사용자로 전환`
                              : `${member.name} 관리자 권한 부여`
                          }
                          className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#1E3A8A] border border-blue-200 text-xs font-bold disabled:opacity-60 transition-colors"
                        >
                          <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {member.role === 'admin'
                              ? '일반 사용자로 전환'
                              : '관리자 지정'}
                          </span>
                        </button>
                      )}

                      {perms.canReject && !isRejectOpen && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleOpenReject(member)}
                          aria-label={
                            member.status === 'pending'
                              ? `${member.name} 반려`
                              : `${member.name} 접근 정지`
                          }
                          className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold disabled:opacity-60 transition-colors"
                        >
                          <UserMinus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {member.status === 'pending' ? '반려' : '접근 정지'}
                          </span>
                        </button>
                      )}

                      {perms.canDelete &&
                        (isConfirmingDelete ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteUid(null)}
                              className="min-h-[40px] px-3 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200"
                            >
                              취소
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDelete(member)}
                              aria-label={`${member.name} 삭제 확정`}
                              className="min-h-[40px] px-3 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 disabled:opacity-60"
                            >
                              삭제 확정
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setRejectingUid(null);
                              setConfirmDeleteUid(member.uid);
                            }}
                            aria-label={`${member.name} 계정 삭제`}
                            className="inline-flex items-center gap-1 min-h-[40px] px-3 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold disabled:opacity-60 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>삭제</span>
                          </button>
                        ))}
                    </div>
                  )}
                </div>

                {/* Inline Rejection Reason Panel */}
                {isRejectOpen && (
                  <div className="pt-3 border-t border-slate-100 space-y-2.5">
                    <label
                      htmlFor={`reject-reason-${member.uid}`}
                      className="block text-xs font-bold text-slate-700"
                    >
                      {member.status === 'pending'
                        ? '반려 사유 입력 (사용자에게 안내됩니다)'
                        : '접근 정지 사유 입력'}
                    </label>
                    <textarea
                      id={`reject-reason-${member.uid}`}
                      rows={2}
                      maxLength={USER_FIELD_LIMITS.rejectionReasonMax}
                      value={rejectionInput}
                      onChange={(e) => setRejectionInput(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                    />
                    {rejectionError && (
                      <p role="alert" className="text-xs text-red-600 font-semibold">
                        {rejectionError}
                      </p>
                    )}
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setRejectingUid(null);
                          setRejectionError(null);
                        }}
                        className="inline-flex items-center gap-1 min-h-[38px] px-3 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>취소</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleConfirmReject(member)}
                        className="inline-flex items-center gap-1 min-h-[38px] px-3.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold disabled:opacity-60"
                      >
                        <span>
                          {member.status === 'pending'
                            ? '반려 확정'
                            : '접근 정지 확정'}
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
