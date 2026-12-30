import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  FileText,
  HelpCircle,
  Phone,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  QUICK_SEARCH_SUGGESTIONS,
  searchGlobalCatalog,
  type GlobalSearchCategory,
  type GlobalSearchResult,
} from '../utils/globalSearch';

interface HeaderQuickSearchProps {
  onSelectResult: (result: GlobalSearchResult) => void;
}

function getCategoryIcon(category: GlobalSearchCategory) {
  switch (category) {
    case 'shortcut':
      return Sparkles;
    case 'safety_doc':
      return FileText;
    case 'form':
      return FileText;
    case 'iso45001':
      return BookOpen;
    case 'contact':
      return Phone;
    case 'faq':
      return HelpCircle;
  }
}

function getActionLabel(result: GlobalSearchResult): string {
  if (result.safetyDoc) return '상세 보기';
  if (result.pdfPreview) return 'PDF 열기';
  return '이동';
}

export function HeaderQuickSearch({ onSelectResult }: HeaderQuickSearchProps) {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [isMobileExpanded, setIsMobileExpanded] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const desktopInputRef = useRef<HTMLInputElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();

  const results = useMemo(() => searchGlobalCatalog(query, 10), [query]);
  const hasQuery = query.trim().length > 0;

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  // Global keyboard shortcut: Ctrl+K / Cmd+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (window.innerWidth >= 768) {
          desktopInputRef.current?.focus();
          setIsOpen(true);
        } else {
          setIsMobileExpanded(true);
          setIsOpen(true);
          window.setTimeout(() => mobileInputRef.current?.focus(), 20);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Outside click dismiss
  useEffect(() => {
    if (!isOpen && !isMobileExpanded) return;
    const handleMouseDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
        setIsMobileExpanded(false);
      }
    };
    document.addEventListener('mousedown', handleMouseDown);
    return () => document.removeEventListener('mousedown', handleMouseDown);
  }, [isOpen, isMobileExpanded]);

  const handleChoose = (item: GlobalSearchResult) => {
    setIsOpen(false);
    setIsMobileExpanded(false);
    setQuery('');
    desktopInputRef.current?.blur();
    mobileInputRef.current?.blur();
    onSelectResult(item);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setIsOpen(false);
      setIsMobileExpanded(false);
      (e.target as HTMLInputElement).blur();
      return;
    }
    if (!hasQuery || results.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = results[activeIndex] ?? results[0];
      if (target) handleChoose(target);
    }
  };

  const renderResultsPanel = () => (
    <div
      id={listboxId}
      role="listbox"
      aria-label="통합 검색 결과"
      className="bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden max-h-[68vh] overflow-y-auto"
    >
      {!hasQuery ? (
        <div className="p-3.5 space-y-2.5">
          <p className="text-[11px] font-semibold text-slate-500">
            자주 찾는 키워드
          </p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_SEARCH_SUGGESTIONS.map((keyword) => (
              <button
                key={keyword}
                type="button"
                onClick={() => {
                  setQuery(keyword);
                  setIsOpen(true);
                  desktopInputRef.current?.focus();
                  mobileInputRef.current?.focus();
                }}
                className="px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-[#EFF6FF] border border-slate-200 hover:border-blue-200 text-xs font-medium text-slate-700 hover:text-[#1E3A8A] transition-colors whitespace-nowrap"
              >
                {keyword}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-slate-400 pt-1 border-t border-slate-100">
            발주 서류 · 표준 양식 · 법령/사규/ISO 45001 · 비상연락망 · 실무 FAQ를
            한 번에 검색합니다.
          </p>
        </div>
      ) : results.length === 0 ? (
        <div className="px-4 py-7 text-center space-y-1">
          <p className="text-sm font-semibold text-slate-800">
            &ldquo;{query.trim()}&rdquo;에 해당하는 항목이 없습니다.
          </p>
          <p className="text-xs text-slate-500">
            다른 키워드(예: 위험성평가, 방재실, P-05, 고소작업)로 검색해 보세요.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {results.map((item, idx) => {
            const Icon = getCategoryIcon(item.category);
            const isHighlighted = idx === activeIndex;
            return (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={isHighlighted}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => handleChoose(item)}
                className={`w-full text-left px-3.5 py-2.5 flex items-start gap-2.5 transition-colors ${
                  isHighlighted ? 'bg-[#EFF6FF]/90' : 'hover:bg-slate-50'
                }`}
              >
                <Icon
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    isHighlighted ? 'text-[#1E3A8A]' : 'text-slate-400'
                  }`}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-xs sm:text-[13px] font-semibold text-slate-900 truncate">
                    {item.title}
                  </p>
                  <p className="text-[11px] text-slate-600 truncate">
                    {item.subtitle}
                  </p>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500 truncate">
                    <span className="font-semibold text-[#1E3A8A] shrink-0">
                      {item.categoryLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate tabular-nums">
                      {item.metaText}
                    </span>
                  </div>
                </div>
                <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-slate-500 shrink-0 mt-0.5 whitespace-nowrap">
                  <span>{getActionLabel(item)}</span>
                  <ArrowRight className="w-3 h-3" aria-hidden="true" />
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div ref={containerRef} className="relative flex-1 min-w-0 max-w-md">
      {/* Desktop & Tablet Inline Search Input (md+) */}
      <div className="hidden md:block relative">
        <div
          className={`flex items-center gap-2 h-8 lg:h-9 px-2.5 rounded-lg border transition-colors ${
            isOpen
              ? 'bg-white border-[#1E3A8A] ring-2 ring-[#1E3A8A]/15'
              : 'bg-slate-50 border-slate-200 hover:border-slate-300'
          }`}
        >
          <Search
            className="w-3.5 h-3.5 text-slate-400 shrink-0"
            aria-hidden="true"
          />
          <input
            ref={desktopInputRef}
            type="search"
            role="combobox"
            aria-label="통합 빠른 검색"
            aria-expanded={isOpen}
            aria-controls={listboxId}
            aria-autocomplete="list"
            value={query}
            onFocus={() => setIsOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setIsOpen(true);
            }}
            onKeyDown={handleInputKeyDown}
            placeholder="서류·양식·법령·비상연락망 통합 검색"
            className="flex-1 min-w-0 bg-transparent text-xs lg:text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {hasQuery ? (
            <button
              type="button"
              aria-label="검색어 지우기"
              onClick={() => {
                setQuery('');
                desktopInputRef.current?.focus();
              }}
              className="p-0.5 rounded text-slate-400 hover:text-slate-700"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          ) : (
            <kbd className="hidden xl:inline-block text-[10px] font-mono text-slate-400 shrink-0 select-none">
              Ctrl K
            </kbd>
          )}
        </div>

        {isOpen && (
          <div className="absolute left-0 right-0 top-full mt-1.5 z-50">
            {renderResultsPanel()}
          </div>
        )}
      </div>

      {/* Mobile Compact Search Trigger (< md) */}
      <div className="md:hidden flex justify-end">
        <button
          type="button"
          aria-label="통합 빠른 검색 열기"
          aria-expanded={isMobileExpanded}
          onClick={() => {
            const next = !isMobileExpanded;
            setIsMobileExpanded(next);
            setIsOpen(next);
            if (next) {
              window.setTimeout(() => mobileInputRef.current?.focus(), 20);
            }
          }}
          className={`inline-flex items-center justify-center min-w-[34px] min-h-[34px] px-2 rounded-lg border transition-colors ${
            isMobileExpanded
              ? 'bg-[#1E3A8A] border-[#1E3A8A] text-white'
              : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Search className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Mobile Expanded Search Overlay Drawer */}
      {isMobileExpanded && (
        <div className="md:hidden fixed left-0 right-0 top-11 sm:top-12 z-50 px-3 pt-2 pb-3 bg-white/98 backdrop-blur-md border-b border-slate-200 shadow-lg space-y-2">
          <div className="flex items-center gap-2 h-10 px-3 rounded-lg bg-slate-50 border border-[#1E3A8A] ring-2 ring-[#1E3A8A]/15">
            <Search
              className="w-4 h-4 text-[#1E3A8A] shrink-0"
              aria-hidden="true"
            />
            <input
              ref={mobileInputRef}
              type="search"
              role="combobox"
              aria-label="통합 빠른 검색 (모바일)"
              aria-expanded={true}
              aria-controls={listboxId}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder="서류·양식·법령·방재실 통합 검색"
              className="flex-1 min-w-0 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            {hasQuery && (
              <button
                type="button"
                aria-label="검색어 지우기"
                onClick={() => {
                  setQuery('');
                  mobileInputRef.current?.focus();
                }}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              aria-label="통합 검색 닫기"
              onClick={() => {
                setIsMobileExpanded(false);
                setIsOpen(false);
              }}
              className="text-xs font-semibold text-slate-600 pl-1.5 border-l border-slate-200 whitespace-nowrap"
            >
              닫기
            </button>
          </div>
          {renderResultsPanel()}
        </div>
      )}
    </div>
  );
}
