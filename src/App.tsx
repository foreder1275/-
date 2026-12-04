import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AllDocumentsView } from './components/AllDocumentsView';
import { BottomNav } from './components/BottomNav';
import { DiagnosisView } from './components/DiagnosisView';
import { DocumentDetailModal } from './components/DocumentDetailModal';
import { EmergencyFaqView } from './components/EmergencyFaqView';
import { FormsDownloadView } from './components/FormsDownloadView';
import { Iso45001View } from './components/Iso45001View';
import { MyChecklistsView } from './components/MyChecklistsView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { SaveProjectModal } from './components/SaveProjectModal';
import { TopBar } from './components/TopBar';
import { APP_UPDATED_DATE, APP_VERSION } from './constants/version';
import type {
  ContractType,
  HazardType,
  MatchedDocument,
  OrderChecklist,
  RequirementLevel,
  SafetyDocument,
  TabId,
} from './types/safety';
import {
  hasRegisteredBackModalHandler,
  invokeTopBackModalHandler,
  pushNavHistory,
  resolveBackAction,
  shouldConfirmAppExit,
  type NavSnapshot,
} from './utils/backNavigation';
import {
  calculateChecklistProgress,
  createOrderChecklist,
  filterRequiredDocuments,
  toggleHazardSelection,
} from './utils/safetyLogic';
import {
  loadDraftDiagnosis,
  loadSavedChecklists,
  saveChecklists,
  saveDraftDiagnosis,
} from './utils/storage';

interface ActiveDetailState {
  document: SafetyDocument;
  requirementLevel?: RequirementLevel;
  matchedReason?: string;
  /** 'draft' for diagnosis view, checklist ID for saved project, or null for read-only catalog */
  context: 'draft' | string | null;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('diagnosis');

  // Draft diagnosis wizard state (persisted in LocalStorage)
  const initialDraft = useMemo(() => loadDraftDiagnosis(), []);
  const [contractType, setContractType] = useState<ContractType>(
    initialDraft.contractType
  );
  const [workTitle, setWorkTitle] = useState<string>(initialDraft.workTitle);
  const [hazards, setHazards] = useState<HazardType[]>(initialDraft.hazards);
  const [draftCheckedIds, setDraftCheckedIds] = useState<string[]>(
    initialDraft.checkedDocIds
  );

  // Saved order checklists (persisted in LocalStorage)
  const [savedChecklists, setSavedChecklists] = useState<OrderChecklist[]>(() =>
    loadSavedChecklists()
  );
  const [selectedChecklistId, setSelectedChecklistId] = useState<string | null>(
    null
  );

  // Modals & transient feedback
  const [activeDetail, setActiveDetail] = useState<ActiveDetailState | null>(
    null
  );
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // In-app navigation history stack for mobile hardware/gesture & browser Back button
  const navHistoryRef = useRef<NavSnapshot[]>([]);
  const lastExitAttemptRef = useRef<number | null>(null);
  const navStateRef = useRef({
    activeTab,
    selectedChecklistId,
    isSaveModalOpen,
    hasDetailModal: activeDetail !== null,
  });

  navStateRef.current = {
    activeTab,
    selectedChecklistId,
    isSaveModalOpen,
    hasDetailModal: activeDetail !== null,
  };

  const navigateWithHistory = useCallback(
    (nextTab: TabId, nextChecklistId: string | null) => {
      const current: NavSnapshot = {
        tab: navStateRef.current.activeTab,
        selectedChecklistId: navStateRef.current.selectedChecklistId,
      };
      const next: NavSnapshot = {
        tab: nextTab,
        selectedChecklistId: nextChecklistId,
      };
      navHistoryRef.current = pushNavHistory(
        navHistoryRef.current,
        current,
        next
      );
      lastExitAttemptRef.current = null;
      setActiveTab(nextTab);
      setSelectedChecklistId(nextChecklistId);
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    []
  );

  const handleBackNavigation = useCallback((): 'handled' | 'exit' => {
    const state = navStateRef.current;
    const action = resolveBackAction({
      hasRegisteredModal: hasRegisteredBackModalHandler(),
      isSaveModalOpen: state.isSaveModalOpen,
      hasDetailModal: state.hasDetailModal,
      current: {
        tab: state.activeTab,
        selectedChecklistId: state.selectedChecklistId,
      },
      historyStack: navHistoryRef.current,
    });

    switch (action.type) {
      case 'close-registered-modal':
        invokeTopBackModalHandler();
        lastExitAttemptRef.current = null;
        return 'handled';
      case 'close-save-modal':
        setIsSaveModalOpen(false);
        lastExitAttemptRef.current = null;
        return 'handled';
      case 'close-detail-modal':
        setActiveDetail(null);
        lastExitAttemptRef.current = null;
        return 'handled';
      case 'navigate':
        navHistoryRef.current = action.remainingStack;
        setActiveTab(action.target.tab);
        setSelectedChecklistId(action.target.selectedChecklistId);
        lastExitAttemptRef.current = null;
        window.scrollTo({ top: 0, behavior: 'auto' });
        return 'handled';
      case 'go-checklist-list':
        setSelectedChecklistId(null);
        lastExitAttemptRef.current = null;
        window.scrollTo({ top: 0, behavior: 'auto' });
        return 'handled';
      case 'go-home':
        setActiveTab('diagnosis');
        setSelectedChecklistId(null);
        lastExitAttemptRef.current = null;
        window.scrollTo({ top: 0, behavior: 'auto' });
        return 'handled';
      case 'at-root': {
        const now = Date.now();
        if (shouldConfirmAppExit(lastExitAttemptRef.current, now)) {
          lastExitAttemptRef.current = null;
          return 'exit';
        }
        lastExitAttemptRef.current = now;
        setToastMessage('뒤로가기 버튼을 한 번 더 누르면 앱이 종료됩니다.');
        return 'handled';
      }
    }
  }, []);

  // Wire both Android APK native hardware back (window.__yemcHandleBack)
  // and mobile web/PWA browser back button (single-sentinel history guard)
  useEffect(() => {
    window.__yemcHandleBack = handleBackNavigation;

    const currentHistoryState = window.history.state as
      | { yemcGuard?: boolean; yemcRoot?: boolean }
      | null;
    if (!currentHistoryState?.yemcGuard) {
      window.history.replaceState({ yemcRoot: true }, '');
      window.history.pushState({ yemcGuard: true }, '');
    }

    const handlePopState = () => {
      const outcome = handleBackNavigation();
      if (outcome === 'handled') {
        window.history.pushState({ yemcGuard: true }, '');
      } else {
        window.history.back();
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      if (window.__yemcHandleBack === handleBackNavigation) {
        delete window.__yemcHandleBack;
      }
    };
  }, [handleBackNavigation]);

  // Sync draft diagnosis to LocalStorage
  useEffect(() => {
    saveDraftDiagnosis({
      contractType,
      workTitle,
      hazards,
      checkedDocIds: draftCheckedIds,
    });
  }, [contractType, workTitle, hazards, draftCheckedIds]);

  // Sync saved checklists to LocalStorage
  useEffect(() => {
    saveChecklists(savedChecklists);
  }, [savedChecklists]);

  // Auto-dismiss feedback toast
  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const draftMatchedDocs = useMemo(
    () => filterRequiredDocuments(contractType, hazards),
    [contractType, hazards]
  );

  const draftProgress = useMemo(
    () => calculateChecklistProgress(draftMatchedDocs, draftCheckedIds),
    [draftMatchedDocs, draftCheckedIds]
  );

  const handleToggleHazard = (hazard: HazardType) => {
    setHazards((prev) => toggleHazardSelection(prev, hazard));
  };

  const handleToggleDraftCheck = (docId: string) => {
    setDraftCheckedIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  const handleResetDiagnosis = () => {
    setContractType('maintenance');
    setWorkTitle('');
    setHazards(['none']);
    setDraftCheckedIds([]);
    setToastMessage('진단 조건과 체크 내역을 초기화했습니다.');
  };

  const handleSaveProject = (payload: {
    title: string;
    vendorName: string;
    department: string;
    memo: string;
  }) => {
    const newOrder = createOrderChecklist({
      title: payload.title,
      vendorName: payload.vendorName,
      department: payload.department,
      contractType,
      hazards,
      checkedDocIds: draftCheckedIds,
      memo: payload.memo,
    });

    setSavedChecklists((prev) => [newOrder, ...prev]);
    setWorkTitle('');
    setIsSaveModalOpen(false);
    navigateWithHistory('my_checklists', newOrder.id);
    setToastMessage(`"${newOrder.title}" 체크리스트가 저장되었습니다.`);
  };

  const handleToggleSavedDocCheck = (checklistId: string, docId: string) => {
    setSavedChecklists((prev) =>
      prev.map((item) => {
        if (item.id !== checklistId) return item;
        const exists = item.checkedDocIds.includes(docId);
        const nextChecked = exists
          ? item.checkedDocIds.filter((id) => id !== docId)
          : [...item.checkedDocIds, docId];
        return {
          ...item,
          checkedDocIds: nextChecked,
          updatedAt: new Date().toISOString(),
        };
      })
    );
  };

  const handleResetSavedChecks = (checklistId: string) => {
    setSavedChecklists((prev) =>
      prev.map((item) =>
        item.id === checklistId
          ? { ...item, checkedDocIds: [], updatedAt: new Date().toISOString() }
          : item
      )
    );
  };

  const handleUpdateSavedMemo = (checklistId: string, memo: string) => {
    setSavedChecklists((prev) =>
      prev.map((item) =>
        item.id === checklistId
          ? { ...item, memo, updatedAt: new Date().toISOString() }
          : item
      )
    );
  };

  const handleDeleteChecklist = (checklistId: string) => {
    setSavedChecklists((prev) => prev.filter((item) => item.id !== checklistId));
    navHistoryRef.current = navHistoryRef.current.filter(
      (entry) => entry.selectedChecklistId !== checklistId
    );
    setSelectedChecklistId(null);
    setToastMessage('발주 체크리스트를 삭제했습니다.');
  };

  const handleSelectTab = (tab: TabId) => {
    navigateWithHistory(tab, null);
  };

  const handleSelectChecklist = (checklistId: string | null) => {
    navigateWithHistory('my_checklists', checklistId);
  };

  // Resolve current checked status & toggle handler for DocumentDetailModal
  const modalIsChecked = useMemo(() => {
    if (!activeDetail || !activeDetail.context) return undefined;
    if (activeDetail.context === 'draft') {
      return draftCheckedIds.includes(activeDetail.document.id);
    }
    const target = savedChecklists.find((c) => c.id === activeDetail.context);
    return target
      ? target.checkedDocIds.includes(activeDetail.document.id)
      : undefined;
  }, [activeDetail, draftCheckedIds, savedChecklists]);

  const modalToggleCheck = useMemo(() => {
    if (!activeDetail || !activeDetail.context) return undefined;
    if (activeDetail.context === 'draft') {
      return (docId: string) => handleToggleDraftCheck(docId);
    }
    const checklistId = activeDetail.context;
    return (docId: string) => handleToggleSavedDocCheck(checklistId, docId);
  }, [activeDetail]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] print:bg-white text-slate-900 flex flex-col">
      <TopBar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        savedCount={savedChecklists.length}
        onQuickCreate={() => setIsSaveModalOpen(true)}
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 lg:px-6 pt-5 pb-10 lg:pb-12 print:max-w-none print:px-0 print:pt-0 print:pb-0">
        {activeTab === 'diagnosis' && (
          <DiagnosisView
            contractType={contractType}
            workTitle={workTitle}
            hazards={hazards}
            matchedDocs={draftMatchedDocs}
            checkedDocIds={draftCheckedIds}
            progress={draftProgress}
            onSelectContract={setContractType}
            onChangeWorkTitle={setWorkTitle}
            onToggleHazard={handleToggleHazard}
            onToggleCheck={handleToggleDraftCheck}
            onResetChecks={() => setDraftCheckedIds([])}
            onResetDiagnosis={handleResetDiagnosis}
            onOpenDetail={(item: MatchedDocument) =>
              setActiveDetail({
                document: item.document,
                requirementLevel: item.level,
                matchedReason: item.matchedReason,
                context: 'draft',
              })
            }
            onOpenSaveModal={() => setIsSaveModalOpen(true)}
          />
        )}

        {activeTab === 'all_docs' && (
          <AllDocumentsView
            onOpenDocument={(doc) =>
              setActiveDetail({
                document: doc,
                context: null,
              })
            }
          />
        )}

        {activeTab === 'my_checklists' && (
          <MyChecklistsView
            checklists={savedChecklists}
            selectedId={selectedChecklistId}
            onSelectChecklist={handleSelectChecklist}
            onToggleDocCheck={handleToggleSavedDocCheck}
            onResetChecks={handleResetSavedChecks}
            onUpdateMemo={handleUpdateSavedMemo}
            onDeleteChecklist={handleDeleteChecklist}
            onOpenDetail={(item: MatchedDocument, checklistId: string) =>
              setActiveDetail({
                document: item.document,
                requirementLevel: item.level,
                matchedReason: item.matchedReason,
                context: checklistId,
              })
            }
            onGoToDiagnosis={() => handleSelectTab('diagnosis')}
            onNotify={setToastMessage}
          />
        )}

        {activeTab === 'emergency_faq' && <EmergencyFaqView />}

        {activeTab === 'forms' && <FormsDownloadView />}

        {activeTab === 'iso45001' && <Iso45001View />}
      </main>

      <footer className="border-t border-slate-200 bg-white pb-20 lg:pb-0 print:hidden">
        <div className="max-w-6xl mx-auto px-4 lg:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-slate-700">
              여수엑스포관리(주) 안전보건 서류 진단 매뉴얼
            </span>
            <span
              data-testid="app-version"
              className="inline-flex items-center px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[11px] font-semibold text-slate-700 tabular-nums"
            >
              {APP_VERSION}
            </span>
            <span className="text-[11px] text-slate-400 tabular-nums">
              업데이트 {APP_UPDATED_DATE}
            </span>
          </div>
          <span>산업안전보건법 · 중대재해처벌법 기준 실무 체크리스트</span>
        </div>
      </footer>

      <BottomNav
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        savedCount={savedChecklists.length}
      />

      {/* Document Detail Bottom Sheet / Modal */}
      <DocumentDetailModal
        document={activeDetail?.document ?? null}
        requirementLevel={activeDetail?.requirementLevel}
        matchedReason={activeDetail?.matchedReason}
        isChecked={modalIsChecked}
        onToggleCheck={modalToggleCheck}
        onClose={() => setActiveDetail(null)}
      />

      {/* Save Project Modal */}
      <SaveProjectModal
        isOpen={isSaveModalOpen}
        initialTitle={workTitle}
        contractType={contractType}
        hazards={hazards}
        checkedCount={draftProgress.checkedCount}
        totalCount={draftProgress.totalCount}
        onClose={() => setIsSaveModalOpen(false)}
        onSave={handleSaveProject}
      />

      {/* Subtle Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 -translate-x-1/2 bottom-20 lg:bottom-6 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-medium shadow-lg whitespace-nowrap max-w-[90vw] truncate print:hidden"
        >
          {toastMessage}
        </div>
      )}
      {/* Offline Connectivity Indicator (hidden while online) */}
      <OfflineIndicator />
    </div>
  );
}
