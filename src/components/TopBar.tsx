import { LogOut, ShieldCheck } from 'lucide-react';
import type { UserRole } from '../types/auth';
import type { TabId } from '../types/safety';
import type { GlobalSearchResult } from '../utils/globalSearch';
import { HeaderQuickSearch } from './HeaderQuickSearch';
import { HeaderWeatherSummary } from './HeaderWeatherSummary';

interface TopBarProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  onSelectSearchResult: (result: GlobalSearchResult) => void;
  savedCount: number;
  isAdmin: boolean;
  pendingUsersCount: number;
  userName: string;
  userRole: UserRole;
  onSignOut: () => void;
}

const BASE_NAV_ITEMS: { id: TabId; label: string; compactLabel?: string }[] = [
  { id: 'diagnosis', label: '서류 진단' },
  { id: 'my_checklists', label: '내 체크리스트' },
  { id: 'all_docs', label: '발주 관련 서류' },
  { id: 'forms', label: '양식 다운로드' },
  {
    id: 'iso45001',
    label: '법령·사규·안전보건경영시스템',
    compactLabel: '법령·사규·경영시스템',
  },
  { id: 'safety_doc_gen', label: '안전문서 생성' },
  { id: 'safety_intel', label: '안전정보·기상' },
  { id: 'emergency_faq', label: '비상·FAQ' },
];

export function TopBar({
  activeTab,
  onSelectTab,
  onSelectSearchResult,
  savedCount,
  isAdmin,
  pendingUsersCount,
  userName,
  userRole,
  onSignOut,
}: TopBarProps) {
  const navItems = isAdmin
    ? [...BASE_NAV_ITEMS, { id: 'admin_users' as TabId, label: '관리자' }]
    : BASE_NAV_ITEMS;

  return (
    <header className="sticky top-0 z-30 shadow-xs pt-safe bg-white print:hidden">
      {/* Row 1 (Top): Company Logo + Global Quick Search + Live Yeosu Weather + Account / Sign Out */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-3 sm:px-4 lg:px-6 h-12 flex items-center justify-between gap-2 sm:gap-3 lg:gap-4">
          <button
            type="button"
            onClick={() => onSelectTab('diagnosis')}
            aria-label="여수엑스포관리(주) 홈으로 이동"
            className="flex items-center text-left shrink-0 rounded-md py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A]"
          >
            <img
              src="/assets/aistudio/image_bcbec20c.png"
              alt="여수엑스포관리(주) 로고"
              referrerPolicy="no-referrer"
              className="h-6 sm:h-7 w-auto object-contain block"
            />
          </button>

          <div className="flex-1 flex items-center justify-end md:justify-center gap-1.5 sm:gap-2.5 lg:gap-3 min-w-0">
            <HeaderQuickSearch onSelectResult={onSelectSearchResult} />
            <HeaderWeatherSummary
              onOpenWeatherTab={() => onSelectTab('safety_intel')}
            />
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {isAdmin && (
              <button
                type="button"
                onClick={() => onSelectTab('admin_users')}
                aria-label={
                  pendingUsersCount > 0
                    ? `관리자 페이지 (승인 대기 ${pendingUsersCount}명)`
                    : '관리자 페이지'
                }
                className={`lg:hidden relative inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] ${
                  activeTab === 'admin_users'
                    ? 'bg-[#1E3A8A] text-white'
                    : 'bg-slate-100 text-slate-800 border border-slate-200 hover:bg-slate-200'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>관리</span>
                {pendingUsersCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded bg-[#F59E0B] text-slate-950 text-[10px] font-bold leading-none tabular-nums">
                    {pendingUsersCount}
                  </span>
                )}
              </button>
            )}

            <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-600">
              <span className="font-semibold text-slate-900 max-w-[96px] truncate">
                {userName}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-[#EFF6FF] border border-blue-200 text-[10px] font-bold text-[#1E3A8A] whitespace-nowrap">
                {userRole === 'admin' ? '관리자' : '사용자'}
              </span>
            </div>

            <button
              type="button"
              onClick={onSignOut}
              aria-label="로그아웃"
              title="로그아웃"
              className="inline-flex items-center justify-center gap-1 min-w-[34px] min-h-[34px] px-2 sm:px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 text-xs font-semibold transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A]"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">로그아웃</span>
            </button>
          </div>
        </div>
      </div>

      {/* Row 2 (Bottom): Manual Title + Evenly Spaced Primary Navigation Links */}
      <div className="bg-[#1E3A8A] text-white border-b border-blue-950/30">
        <div className="max-w-6xl mx-auto px-4 lg:px-6 h-10 lg:h-11 flex items-center gap-4 xl:gap-6">
          <button
            type="button"
            onClick={() => onSelectTab('diagnosis')}
            className="font-bold tracking-tight text-[13px] sm:text-[14px] lg:text-[14px] xl:text-[15px] text-white whitespace-nowrap shrink-0 rounded py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            안전보건 통합관리시스템
          </button>

          <span
            aria-hidden="true"
            className="hidden lg:block h-4 w-px bg-blue-300/35 shrink-0"
          />

          <nav
            aria-label="주요 메뉴"
            className="hidden lg:flex flex-1 items-center justify-between gap-1.5 xl:gap-2.5 h-full text-[11.5px] xl:text-[12.5px] font-medium min-w-0"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              const isAdminTab = item.id === 'admin_users';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative h-full px-0.5 inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-sm ${
                    isActive
                      ? 'text-white font-semibold'
                      : 'text-blue-100/85 hover:text-white'
                  }`}
                >
                  {isAdminTab && (
                    <ShieldCheck
                      className="w-3.5 h-3.5 text-amber-300 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {item.compactLabel ? (
                      <>
                        <span className="xl:hidden">{item.compactLabel}</span>
                        <span className="hidden xl:inline">{item.label}</span>
                      </>
                    ) : (
                      item.label
                    )}
                    {item.id === 'my_checklists' && savedCount > 0
                      ? ` (${savedCount})`
                      : ''}
                  </span>
                  {isAdminTab && pendingUsersCount > 0 && (
                    <span
                      aria-label={`승인 대기 ${pendingUsersCount}명`}
                      className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded bg-[#F59E0B] text-slate-950 text-[10px] font-bold leading-none tabular-nums"
                    >
                      {pendingUsersCount}
                    </span>
                  )}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 right-0 bottom-0 h-[3px] bg-[#F59E0B]"
                    />
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </header>
  );
}
