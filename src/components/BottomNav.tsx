import {
  BookOpen,
  ClipboardCheck,
  ClipboardList,
  CloudSun,
  FileDown,
  FilePlus2,
  PhoneCall,
  ShieldCheck,
} from 'lucide-react';
import type { ComponentType } from 'react';
import type { TabId } from '../types/safety';

interface BottomNavProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  savedCount: number;
}

const MOBILE_TABS: {
  id: TabId;
  label: string;
  Icon: ComponentType<{ className?: string }>;
}[] = [
  { id: 'diagnosis', label: '진단', Icon: ClipboardCheck },
  { id: 'my_checklists', label: '체크', Icon: ClipboardList },
  { id: 'all_docs', label: '서류', Icon: BookOpen },
  { id: 'forms', label: '양식', Icon: FileDown },
  { id: 'iso45001', label: '법령', Icon: ShieldCheck },
  { id: 'safety_doc_gen', label: '문서생성', Icon: FilePlus2 },
  { id: 'safety_intel', label: '기상·정보', Icon: CloudSun },
  { id: 'emergency_faq', label: '비상', Icon: PhoneCall },
];

export function BottomNav({
  activeTab,
  onSelectTab,
  savedCount,
}: BottomNavProps) {
  return (
    <nav
      aria-label="하단 메뉴"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe print:hidden"
    >
      <div className="grid grid-cols-8 h-16 max-w-xl mx-auto">
        {MOBILE_TABS.map(({ id, label, Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center min-h-[44px] gap-1 px-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1E3A8A] ${
                isActive
                  ? 'text-[#1E3A8A]'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-1.5 right-1.5 h-0.5 bg-[#1E3A8A] rounded-b"
                />
              )}
              <span className="relative flex items-center justify-center">
                <Icon
                  className={`w-[19px] h-[19px] ${
                    isActive ? 'stroke-[2.3]' : 'stroke-[1.8]'
                  }`}
                />
                {id === 'my_checklists' && savedCount > 0 && (
                  <span
                    aria-label={`저장된 발주 ${savedCount}건`}
                    className="absolute -top-1.5 -right-2.5 min-w-[15px] h-4 px-1 rounded bg-[#F59E0B] text-slate-950 text-[10px] font-bold leading-4 text-center tabular-nums"
                  >
                    {savedCount}
                  </span>
                )}
              </span>
              <span
                className={`text-[9.5px] sm:text-[10px] leading-none tracking-tight whitespace-nowrap ${
                  isActive ? 'font-bold text-[#1E3A8A]' : 'font-medium'
                }`}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
