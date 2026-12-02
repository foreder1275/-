import { Plus } from 'lucide-react';
import type { TabId } from '../types/safety';
import { PWAInstallButton } from './PWAInstallButton';

interface TopBarProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  savedCount: number;
  onQuickCreate: () => void;
}

const NAV_ITEMS: { id: TabId; label: string }[] = [
  { id: 'diagnosis', label: '맞춤 진단' },
  { id: 'my_checklists', label: '내 체크리스트' },
  { id: 'all_docs', label: '전체 서류' },
  { id: 'forms', label: '양식 다운로드' },
  { id: 'iso45001', label: '사규·안전보건경영시스템(ISO45001)' },
  { id: 'emergency_faq', label: '비상·FAQ' },
];

export function TopBar({
  activeTab,
  onSelectTab,
  savedCount,
  onQuickCreate,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-[#1E3A8A] text-white border-b border-blue-950/30 pt-safe print:hidden">
      <div className="max-w-7xl mx-auto px-3 sm:px-4 xl:px-6 h-13 lg:h-16 flex items-center justify-between gap-2 sm:gap-3 xl:gap-5">
        {/* Zone 1: Company Logo + Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('diagnosis')}
          className="flex items-center gap-2 sm:gap-2.5 text-left min-w-0 shrink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-md py-1"
        >
          <span className="bg-white rounded-md px-1.5 py-0.5 sm:px-2 sm:py-1 flex items-center justify-center shrink-0">
            <img
              src="/assets/aistudio/image_bcbec20c.png"
              alt="여수엑스포관리(주) 로고"
              referrerPolicy="no-referrer"
              className="h-5 sm:h-6 xl:h-7 w-auto object-contain block"
            />
          </span>
          <span className="font-bold tracking-tight text-[13.5px] sm:text-[14px] xl:text-base text-white whitespace-nowrap truncate">
            안전보건 서류 진단 매뉴얼
          </span>
        </button>

        {/* Zone 2: Desktop single-line nav links */}
        <nav
          aria-label="주요 메뉴"
          className="hidden lg:flex items-center gap-2.5 xl:gap-5 text-[12px] xl:text-sm font-medium shrink-0"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-2 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded ${
                  isActive
                    ? 'text-white font-semibold'
                    : 'text-blue-100/85 hover:text-white'
                }`}
              >
                <span>
                  {item.label}
                  {item.id === 'my_checklists' && savedCount > 0
                    ? ` (${savedCount})`
                    : ''}
                </span>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 right-0 -bottom-[13px] h-0.5 bg-[#F59E0B]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Cross-device PWA Install + Primary Save Action */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onQuickCreate}
            aria-label="발주 체크리스트 저장"
            className="inline-flex items-center gap-1 sm:gap-1.5 min-h-[36px] lg:min-h-[40px] px-2.5 sm:px-3 lg:px-4 py-1.5 text-xs lg:text-sm font-semibold rounded-lg bg-[#F59E0B] text-slate-950 hover:bg-amber-400 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">저장</span>
            <span className="hidden sm:inline">발주 저장</span>
          </button>
        </div>
      </div>
    </header>
  );
}
