import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Monitor,
  Smartphone,
  Tablet,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { DeviceCategory } from '../utils/pwaHelpers';

const DEVICE_TABS: {
  id: DeviceCategory;
  label: string;
  Icon: typeof Smartphone;
}[] = [
  { id: 'mobile', label: '모바일', Icon: Smartphone },
  { id: 'tablet', label: '태블릿', Icon: Tablet },
  { id: 'desktop', label: '컴퓨터', Icon: Monitor },
];

export function PWAInstallButton() {
  const { isInstallable, isInstalled, device, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [selectedDevice, setSelectedDevice] = useState<DeviceCategory>('mobile');

  useEffect(() => {
    setSelectedDevice(device);
  }, [device]);

  useEffect(() => {
    if (!showGuideModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowGuideModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showGuideModal]);

  // Hide install button automatically when already running as an installed app
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setSelectedDevice(device);
    setShowGuideModal(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label="모바일·태블릿·컴퓨터 앱 설치"
        className="inline-flex items-center gap-1 sm:gap-1.5 min-h-[36px] lg:min-h-[40px] px-2.5 sm:px-3 py-1.5 text-xs lg:text-sm font-medium rounded-lg bg-white/10 text-white border border-white/25 hover:bg-white/20 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
      >
        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span className="xl:hidden">설치</span>
        <span className="hidden xl:inline">앱 설치</span>
      </button>

      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-[1px] p-0 sm:p-4"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-guide-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl bg-white text-slate-900 shadow-2xl border border-slate-200 overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 px-5 py-4 bg-[#1E3A8A] text-white">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src="/pwa-192x192.png"
                  alt=""
                  className="w-10 h-10 rounded-xl shadow-sm shrink-0 bg-white/10"
                />
                <div className="min-w-0">
                  <h2
                    id="pwa-install-guide-title"
                    className="text-base font-bold leading-snug"
                  >
                    기기별 앱 설치 안내
                  </h2>
                  <p className="text-xs text-blue-100 mt-0.5">
                    모바일·태블릿·컴퓨터에 설치해 일반 앱처럼 사용하세요.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="설치 안내 닫기"
                className="p-1.5 rounded-lg text-blue-100 hover:text-white hover:bg-white/15 transition-colors shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {/* Device Switcher Tabs */}
            <div className="px-5 pt-4">
              <div
                role="tablist"
                aria-label="기기 선택"
                className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200"
              >
                {DEVICE_TABS.map(({ id, label, Icon }) => {
                  const isActive = selectedDevice === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setSelectedDevice(id)}
                      className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
                        isActive
                          ? 'bg-white text-[#1E3A8A] shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Platform Instructions */}
            <div className="px-5 py-4 space-y-3 text-sm text-slate-700">
              {selectedDevice === 'mobile' && (
                <>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
                    <p className="text-xs font-bold text-[#1E3A8A]">
                      Android (Chrome · 삼성 인터넷)
                    </p>
                    <ol className="list-decimal list-inside space-y-1 text-xs sm:text-sm text-slate-700">
                      <li>
                        브라우저 오른쪽 상단 <strong>메뉴(⋮)</strong> 또는 하단{' '}
                        <strong>메뉴(≡)</strong>를 누릅니다.
                      </li>
                      <li>
                        <strong>앱 설치</strong> 또는{' '}
                        <strong>홈 화면에 추가</strong>를 선택합니다.
                      </li>
                      <li>
                        설치 확인을 누르면 홈 화면에 매뉴얼 앱 아이콘이 생성됩니다.
                      </li>
                    </ol>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
                    <p className="text-xs font-bold text-[#1E3A8A]">
                      iPhone (Safari)
                    </p>
                    <ol className="list-decimal list-inside space-y-1 text-xs sm:text-sm text-slate-700">
                      <li>
                        Safari 하단 <strong>공유 버튼(□↑)</strong>을 누릅니다.
                      </li>
                      <li>
                        목록을 아래로 내려 <strong>홈 화면에 추가</strong>를
                        선택합니다.
                      </li>
                      <li>
                        오른쪽 상단 <strong>추가</strong>를 누르면 홈 화면에 앱으로
                        설치됩니다.
                      </li>
                    </ol>
                  </div>
                </>
              )}

              {selectedDevice === 'tablet' && (
                <>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
                    <p className="text-xs font-bold text-[#1E3A8A]">
                      iPad (Safari)
                    </p>
                    <ol className="list-decimal list-inside space-y-1 text-xs sm:text-sm text-slate-700">
                      <li>
                        Safari 상단 주소창 옆 <strong>공유 버튼(□↑)</strong>을
                        누릅니다.
                      </li>
                      <li>
                        <strong>홈 화면에 추가</strong>를 선택한 뒤{' '}
                        <strong>추가</strong>를 누릅니다.
                      </li>
                      <li>
                        가로·세로 화면 모두 독립 앱 화면으로 편리하게 열람할 수
                        있습니다.
                      </li>
                    </ol>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
                    <p className="text-xs font-bold text-[#1E3A8A]">
                      갤럭시 탭 · Android 태블릿 (Chrome · 삼성 인터넷)
                    </p>
                    <ol className="list-decimal list-inside space-y-1 text-xs sm:text-sm text-slate-700">
                      <li>
                        주소창 오른쪽 <strong>설치 아이콘(⊕)</strong> 또는{' '}
                        <strong>메뉴(⋮)</strong>를 누릅니다.
                      </li>
                      <li>
                        <strong>앱 설치</strong>를 누르면 태블릿 홈 화면과 앱 목록에
                        고정됩니다.
                      </li>
                    </ol>
                  </div>
                </>
              )}

              {selectedDevice === 'desktop' && (
                <>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
                    <p className="text-xs font-bold text-[#1E3A8A]">
                      Windows · Mac (Chrome · Microsoft Edge)
                    </p>
                    <ol className="list-decimal list-inside space-y-1 text-xs sm:text-sm text-slate-700">
                      <li>
                        브라우저 주소창 오른쪽 끝 <strong>앱 설치 아이콘</strong>
                        을 클릭하거나 <strong>메뉴(⋮ / ⋯) → 앱 설치</strong>를
                        선택합니다.
                      </li>
                      <li>
                        <strong>설치</strong>를 클릭하면 바탕화면·작업표시줄(또는
                        Dock)에 전용 창으로 실행되는 앱이 추가됩니다.
                      </li>
                    </ol>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
                    <p className="text-xs font-bold text-[#1E3A8A]">
                      Mac (Safari)
                    </p>
                    <ol className="list-decimal list-inside space-y-1 text-xs sm:text-sm text-slate-700">
                      <li>
                        상단 메뉴 막대에서{' '}
                        <strong>파일 → Dock에 추가</strong>를 선택합니다.
                      </li>
                      <li>
                        Dock 아이콘을 클릭해 일반 데스크톱 프로그램처럼 바로 실행할
                        수 있습니다.
                      </li>
                    </ol>
                  </div>
                </>
              )}

              <div className="flex items-start gap-2 rounded-xl bg-blue-50/80 border border-blue-200/80 px-3.5 py-2.5 text-xs text-blue-950">
                <CheckCircle2
                  className="w-4 h-4 text-[#1E3A8A] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>
                  설치 후에는 인터넷 연결이 불안정한 현장에서도 저장된 체크리스트와
                  최근 열람한 양식·사규 문서를 오프라인으로 확인할 수 있습니다.
                </span>
              </div>
            </div>

            {/* Footer */}
            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
              {isInstallable && (
                <button
                  type="button"
                  onClick={async () => {
                    const accepted = await install();
                    if (accepted) setShowGuideModal(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-[#1E3A8A] text-white hover:bg-blue-900 transition-colors"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>지금 바로 설치</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 transition-colors"
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
