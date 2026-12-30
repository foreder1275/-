import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdminUsersView } from './components/AdminUsersView';
import { AllDocumentsView } from './components/AllDocumentsView';
import { AuthGate } from './components/AuthGate';
import { BottomNav } from './components/BottomNav';
import { DiagnosisView } from './components/DiagnosisView';
import { DocumentDetailModal } from './components/DocumentDetailModal';
import { DocumentVerifyModal } from './components/DocumentVerifyModal';
import { EmergencyFaqView } from './components/EmergencyFaqView';
import { FormsDownloadView } from './components/FormsDownloadView';
import { Iso45001View } from './components/Iso45001View';
import { MyChecklistsView } from './components/MyChecklistsView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PdfPreviewModal } from './components/PdfPreviewModal';
import { SafetyDocGeneratorView } from './components/SafetyDocGeneratorView';
import { SafetyIntelView } from './components/SafetyIntelView';
import { SaveProjectModal } from './components/SaveProjectModal';
import { TopBar } from './components/TopBar';
import { APP_UPDATED_DATE, APP_VERSION } from './constants/version';
import { useAuth } from './context/AuthContext';
import {
  createFirestoreChecklist,
  deleteFirestoreChecklist,
  importLocalChecklistsToFirestore,
  subscribeUserChecklists,
  updateFirestoreChecklistChecks,
  updateFirestoreChecklistMemo,
} from './services/checklistsFirestore';
import {
  createFirestoreSafetyDoc,
  deleteFirestoreSafetyDoc,
  subscribeUserSafetyDocs,
  updateFirestoreSafetyDoc,
} from './services/safetyDocsFirestore';
import { subscribeAllUsersForAdmin } from './services/usersAdminFirestore';
import type { UserProfile } from './types/auth';
import type {
  ContractType,
  HazardType,
  MatchedDocument,
  OrderChecklist,
  RequirementLevel,
  SafetyDocument,
  TabId,
} from './types/safety';
import type {
  GeneratedSafetyDocument,
  SavedSafetyDocumentRecord,
} from './types/safetyDocGen';
import type { DocumentVerificationResult } from './types/verification';
import { summarizeUsersByStatus } from './utils/authLogic';
import {
  hasRegisteredBackModalHandler,
  invokeTopBackModalHandler,
  pushNavHistory,
  resolveBackAction,
  shouldConfirmAppExit,
  type NavSnapshot,
} from './utils/backNavigation';
import type {
  GlobalSearchResult,
  QuickPdfTarget,
} from './utils/globalSearch';
import {
  calculateChecklistProgress,
  createOrderChecklist,
  filterRequiredDocuments,
  toggleHazardSelection,
} from './utils/safetyLogic';
import {
  loadSavedChecklists,
  saveChecklists,
} from './utils/storage';
import {
  loadVerificationRecords,
  makeVerificationKey,
  saveVerificationRecords,
} from './utils/verificationHelpers';

interface ActiveDetailState {
  document: SafetyDocument;
  requirementLevel?: RequirementLevel;
  matchedReason?: string;
  /** 'draft' for diagnosis view, checklist ID for saved project, or null for read-only catalog */
  context: 'draft' | string | null;
}

interface ActiveVerifyTarget {
  document: SafetyDocument;
  scopeId: 'draft' | 'catalog' | string;
  contractType: ContractType | null;
  hazards: HazardType[];
  workTitle: string;
}

export default function App() {
  const {
    gateState,
    firebaseUser,
    profile,
    isAdmin,
    isApproved,
    signOutUser,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<TabId>('diagnosis');
  const [fatalError, setFatalError] = useState<Error | null>(null);

  // Draft diagnosis wizard state (starts cleanly unselected on initial home screen)
  const [contractType, setContractType] = useState<ContractType | null>(null);
  const [workTitle, setWorkTitle] = useState<string>('');
  const [hazards, setHazards] = useState<HazardType[]>([]);
  const [draftCheckedIds, setDraftCheckedIds] = useState<string[]>([]);

  // Cloud-synced order checklists & safety documents for the signed-in approved user
  const [savedChecklists, setSavedChecklists] = useState<OrderChecklist[]>([]);
  const [savedSafetyDocs, setSavedSafetyDocs] = useState<
    SavedSafetyDocumentRecord[]
  >([]);
  const [selectedChecklistId, setSelectedChecklistId] = useState<string | null>(
    null
  );
  const [legacyLocalChecklists, setLegacyLocalChecklists] = useState<
    OrderChecklist[]
  >(() => loadSavedChecklists());
  const [isImportingLocal, setIsImportingLocal] = useState(false);

  // Admin member management state (subscribed only when isAdmin is true)
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [adminUsersLoading, setAdminUsersLoading] = useState(false);

  // Modals & transient feedback
  const [activeDetail, setActiveDetail] = useState<ActiveDetailState | null>(
    null
  );
  const [activeVerifyTarget, setActiveVerifyTarget] =
    useState<ActiveVerifyTarget | null>(null);
  const [verificationRecords, setVerificationRecords] = useState<
    Record<string, DocumentVerificationResult>
  >(() => loadVerificationRecords());
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [quickPdfPreview, setQuickPdfPreview] =
    useState<QuickPdfTarget | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Debounce timers for Firestore memo updates
  const memoTimersRef = useRef<Record<string, number>>({});
  const savedChecklistsRef = useRef<OrderChecklist[]>(savedChecklists);
  savedChecklistsRef.current = savedChecklists;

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

  if (fatalError) {
    throw fatalError;
  }

  // Subscribe to approved user's personal checklists & saved safety docs in Firestore
  useEffect(() => {
    if (!isApproved || !firebaseUser) {
      setSavedChecklists([]);
      setSavedSafetyDocs([]);
      setSelectedChecklistId(null);
      return;
    }

    const unsubscribeChecklists = subscribeUserChecklists(
      firebaseUser.uid,
      (list) => {
        setSavedChecklists(list);
      },
      (err) => {
        setFatalError(err);
      }
    );

    const unsubscribeSafetyDocs = subscribeUserSafetyDocs(
      firebaseUser.uid,
      (list) => {
        setSavedSafetyDocs(list);
      },
      (err) => {
        setFatalError(err);
      }
    );

    return () => {
      unsubscribeChecklists();
      unsubscribeSafetyDocs();
      Object.values(memoTimersRef.current).forEach((timerId) =>
        window.clearTimeout(timerId)
      );
      memoTimersRef.current = {};
    };
  }, [isApproved, firebaseUser]);

  // Subscribe to all users list for admins (powers both AdminUsersView and TopBar pending badge)
  useEffect(() => {
    if (!isAdmin) {
      setAdminUsers([]);
      setAdminUsersLoading(false);
      return;
    }

    setAdminUsersLoading(true);
    const unsubscribe = subscribeAllUsersForAdmin(
      (list) => {
        setAdminUsers(list);
        setAdminUsersLoading(false);
      },
      (err) => {
        setAdminUsersLoading(false);
        setFatalError(err);
      }
    );

    return () => unsubscribe();
  }, [isAdmin]);

  // Redirect away from admin tab if role is revoked or non-admin
  useEffect(() => {
    if (!isAdmin && activeTab === 'admin_users') {
      setActiveTab('diagnosis');
    }
  }, [isAdmin, activeTab]);

  const pendingUsersCount = useMemo(
    () => summarizeUsersByStatus(adminUsers).pending,
    [adminUsers]
  );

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
    if (!isApproved) return;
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
  }, [handleBackNavigation, isApproved]);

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
    setContractType(null);
    setWorkTitle('');
    setHazards([]);
    setDraftCheckedIds([]);
    persistVerificationUpdate((prev) => {
      const next: Record<string, DocumentVerificationResult> = {};
      for (const [k, v] of Object.entries(prev)) {
        if (!k.startsWith('draft::')) next[k] = v;
      }
      return next;
    });
    setToastMessage('진단 조건과 체크 내역을 초기화했습니다.');
  };

  const handleOpenSaveModal = () => {
    if (!contractType) {
      if (activeTab !== 'diagnosis') {
        navigateWithHistory('diagnosis', null);
      }
      setToastMessage('먼저 서류 진단에서 계약 유형을 선택해 주세요.');
      return;
    }
    setIsSaveModalOpen(true);
  };

  const persistVerificationUpdate = useCallback(
    (
      updater: (
        prev: Record<string, DocumentVerificationResult>
      ) => Record<string, DocumentVerificationResult>
    ) => {
      setVerificationRecords((prev) => {
        const next = updater(prev);
        saveVerificationRecords(next);
        return next;
      });
    },
    []
  );

  const getScopedVerificationMap = useCallback(
    (scopeId: string): Record<string, DocumentVerificationResult> => {
      const prefix = `${scopeId}::`;
      const result: Record<string, DocumentVerificationResult> = {};
      for (const [key, value] of Object.entries(verificationRecords)) {
        if (key.startsWith(prefix)) {
          result[key.slice(prefix.length)] = value;
        }
      }
      return result;
    },
    [verificationRecords]
  );

  const draftVerificationMap = useMemo(
    () => getScopedVerificationMap('draft'),
    [getScopedVerificationMap]
  );

  const handleSaveProject = (payload: {
    title: string;
    vendorName: string;
    department: string;
    memo: string;
  }) => {
    if (!firebaseUser || !contractType) return;
    const newOrder = createOrderChecklist({
      title: payload.title,
      vendorName: payload.vendorName,
      department: payload.department,
      contractType,
      hazards,
      checkedDocIds: draftCheckedIds,
      memo: payload.memo,
    });

    // Carry over any AI verification results completed during diagnosis to the saved project scope
    persistVerificationUpdate((prev) => {
      const next = { ...prev };
      for (const [key, val] of Object.entries(prev)) {
        if (key.startsWith('draft::')) {
          const docId = key.slice('draft::'.length);
          next[makeVerificationKey(newOrder.id, docId)] = val;
        }
      }
      return next;
    });

    setSavedChecklists((prev) => [newOrder, ...prev]);
    setWorkTitle('');
    setIsSaveModalOpen(false);
    navigateWithHistory('my_checklists', newOrder.id);
    setToastMessage(`"${newOrder.title}" 체크리스트가 저장되었습니다.`);

    void createFirestoreChecklist(newOrder, firebaseUser.uid).catch((err) => {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    });
  };

  const handleToggleSavedDocCheck = useCallback(
    (checklistId: string, docId: string) => {
      const target = savedChecklistsRef.current.find(
        (item) => item.id === checklistId
      );
      if (!target) return;

      const exists = target.checkedDocIds.includes(docId);
      const nextChecked = exists
        ? target.checkedDocIds.filter((id) => id !== docId)
        : [...target.checkedDocIds, docId];

      setSavedChecklists((prev) =>
        prev.map((item) =>
          item.id === checklistId
            ? {
                ...item,
                checkedDocIds: nextChecked,
                updatedAt: new Date().toISOString(),
              }
            : item
        )
      );

      void updateFirestoreChecklistChecks(checklistId, nextChecked).catch(
        (err) => {
          setFatalError(err instanceof Error ? err : new Error(String(err)));
        }
      );
    },
    []
  );

  const handleResetSavedChecks = useCallback((checklistId: string) => {
    setSavedChecklists((prev) =>
      prev.map((item) =>
        item.id === checklistId
          ? { ...item, checkedDocIds: [], updatedAt: new Date().toISOString() }
          : item
      )
    );
    void updateFirestoreChecklistChecks(checklistId, []).catch((err) => {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    });
  }, []);

  const handleUpdateSavedMemo = useCallback(
    (checklistId: string, memo: string) => {
      setSavedChecklists((prev) =>
        prev.map((item) =>
          item.id === checklistId
            ? { ...item, memo, updatedAt: new Date().toISOString() }
            : item
        )
      );

      if (memoTimersRef.current[checklistId]) {
        window.clearTimeout(memoTimersRef.current[checklistId]);
      }
      memoTimersRef.current[checklistId] = window.setTimeout(() => {
        delete memoTimersRef.current[checklistId];
        void updateFirestoreChecklistMemo(checklistId, memo).catch((err) => {
          setFatalError(err instanceof Error ? err : new Error(String(err)));
        });
      }, 1000);
    },
    []
  );

  const handleDeleteChecklist = useCallback(
    (checklistId: string) => {
      if (memoTimersRef.current[checklistId]) {
        window.clearTimeout(memoTimersRef.current[checklistId]);
        delete memoTimersRef.current[checklistId];
      }
      setSavedChecklists((prev) =>
        prev.filter((item) => item.id !== checklistId)
      );
      persistVerificationUpdate((prev) => {
        const prefix = `${checklistId}::`;
        const next: Record<string, DocumentVerificationResult> = {};
        for (const [k, v] of Object.entries(prev)) {
          if (!k.startsWith(prefix)) next[k] = v;
        }
        return next;
      });
      navHistoryRef.current = navHistoryRef.current.filter(
        (entry) => entry.selectedChecklistId !== checklistId
      );
      setSelectedChecklistId(null);
      setToastMessage('발주 체크리스트를 삭제했습니다.');

      void deleteFirestoreChecklist(checklistId).catch((err) => {
        setFatalError(err instanceof Error ? err : new Error(String(err)));
      });
    },
    [persistVerificationUpdate]
  );

  const handleImportLocalChecklists = useCallback(async () => {
    if (!firebaseUser || legacyLocalChecklists.length === 0 || isImportingLocal) {
      return;
    }
    setIsImportingLocal(true);
    try {
      const count = await importLocalChecklistsToFirestore(
        legacyLocalChecklists,
        firebaseUser.uid
      );
      saveChecklists([]);
      setLegacyLocalChecklists([]);
      setToastMessage(
        `기존 체크리스트 ${count}건을 내 계정으로 불러왔습니다.`
      );
    } catch (err) {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      setIsImportingLocal(false);
    }
  }, [firebaseUser, legacyLocalChecklists, isImportingLocal]);

  const handleSaveSafetyDoc = useCallback(
    async (
      doc: GeneratedSafetyDocument,
      existingDocId: string | null
    ): Promise<string | null> => {
      if (!firebaseUser) return null;
      if (existingDocId) {
        await updateFirestoreSafetyDoc(firebaseUser.uid, existingDocId, doc);
        setToastMessage(`"${doc.title}" 변경사항이 내 문서함에 저장되었습니다.`);
        return existingDocId;
      }
      const createdId = await createFirestoreSafetyDoc(firebaseUser.uid, doc);
      setToastMessage(`"${doc.title}" 문서가 내 문서함에 저장되었습니다.`);
      return createdId;
    },
    [firebaseUser]
  );

  const handleDeleteSafetyDoc = useCallback((docId: string) => {
    setSavedSafetyDocs((prev) => prev.filter((item) => item.id !== docId));
    setToastMessage('저장된 안전문서를 삭제했습니다.');
    void deleteFirestoreSafetyDoc(docId).catch((err) => {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    });
  }, []);

  const handleSelectTab = (tab: TabId) => {
    if (tab === 'admin_users' && !isAdmin) return;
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
  }, [activeDetail, handleToggleSavedDocCheck]);

  const activeDetailVerification = useMemo(() => {
    if (!activeDetail) return null;
    const scopeId = activeDetail.context ?? 'catalog';
    return (
      verificationRecords[
        makeVerificationKey(scopeId, activeDetail.document.id)
      ] ?? null
    );
  }, [activeDetail, verificationRecords]);

  const handleOpenVerifyFromDetail = useCallback(() => {
    if (!activeDetail) return;
    const scopeId = activeDetail.context ?? 'catalog';
    let targetContract: ContractType | null = contractType;
    let targetHazards: HazardType[] = hazards;
    let targetTitle = workTitle;

    if (scopeId !== 'draft' && scopeId !== 'catalog') {
      const checklist = savedChecklistsRef.current.find((c) => c.id === scopeId);
      if (checklist) {
        targetContract = checklist.contractType;
        targetHazards = checklist.hazards;
        targetTitle = checklist.title;
      }
    } else if (scopeId === 'catalog') {
      targetContract = null;
      targetHazards = [];
      targetTitle = '';
    }

    setActiveVerifyTarget({
      document: activeDetail.document,
      scopeId,
      contractType: targetContract,
      hazards: targetHazards,
      workTitle: targetTitle,
    });
    setActiveDetail(null);
  }, [activeDetail, contractType, hazards, workTitle]);

  const verifyTargetResult = useMemo(() => {
    if (!activeVerifyTarget) return null;
    return (
      verificationRecords[
        makeVerificationKey(
          activeVerifyTarget.scopeId,
          activeVerifyTarget.document.id
        )
      ] ?? null
    );
  }, [activeVerifyTarget, verificationRecords]);

  const verifyTargetIsChecked = useMemo(() => {
    if (!activeVerifyTarget || activeVerifyTarget.scopeId === 'catalog') {
      return undefined;
    }
    if (activeVerifyTarget.scopeId === 'draft') {
      return draftCheckedIds.includes(activeVerifyTarget.document.id);
    }
    const checklist = savedChecklists.find(
      (c) => c.id === activeVerifyTarget.scopeId
    );
    return checklist
      ? checklist.checkedDocIds.includes(activeVerifyTarget.document.id)
      : undefined;
  }, [activeVerifyTarget, draftCheckedIds, savedChecklists]);

  const verifyTargetToggleCheck = useMemo(() => {
    if (!activeVerifyTarget || activeVerifyTarget.scopeId === 'catalog') {
      return undefined;
    }
    if (activeVerifyTarget.scopeId === 'draft') {
      return (docId: string) => handleToggleDraftCheck(docId);
    }
    const checklistId = activeVerifyTarget.scopeId;
    return (docId: string) => handleToggleSavedDocCheck(checklistId, docId);
  }, [activeVerifyTarget, handleToggleSavedDocCheck]);

  const handleSelectSearchResult = useCallback(
    (result: GlobalSearchResult) => {
      if (result.safetyDoc) {
        setActiveDetail({
          document: result.safetyDoc,
          context: null,
        });
        return;
      }
      if (result.pdfPreview) {
        setQuickPdfPreview(result.pdfPreview);
        return;
      }
      handleSelectTab(result.tabId);
    },
    [handleSelectTab]
  );

  // Gate entire application until signed in AND approved by an administrator
  if (gateState !== 'approved' || !profile) {
    return <AuthGate />;
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] print:bg-white text-slate-900 flex flex-col">
      <TopBar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onSelectSearchResult={handleSelectSearchResult}
        savedCount={savedChecklists.length}
        isAdmin={isAdmin}
        pendingUsersCount={pendingUsersCount}
        userName={profile.name}
        userRole={profile.role}
        onSignOut={() => void signOutUser()}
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
            onOpenSaveModal={handleOpenSaveModal}
            verificationMap={draftVerificationMap}
            onOpenVerify={(item: MatchedDocument) =>
              setActiveVerifyTarget({
                document: item.document,
                scopeId: 'draft',
                contractType,
                hazards,
                workTitle,
              })
            }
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
            getVerificationMap={getScopedVerificationMap}
            onOpenVerify={(
              item: MatchedDocument,
              checklist: OrderChecklist
            ) =>
              setActiveVerifyTarget({
                document: item.document,
                scopeId: checklist.id,
                contractType: checklist.contractType,
                hazards: checklist.hazards,
                workTitle: checklist.title,
              })
            }
            onGoToDiagnosis={() => handleSelectTab('diagnosis')}
            onNotify={setToastMessage}
            legacyLocalCount={legacyLocalChecklists.length}
            onImportLocalChecklists={() => void handleImportLocalChecklists()}
            isImportingLocal={isImportingLocal}
          />
        )}

        {activeTab === 'emergency_faq' && <EmergencyFaqView />}

        {activeTab === 'forms' && <FormsDownloadView />}

        {activeTab === 'iso45001' && <Iso45001View />}

        {activeTab === 'safety_doc_gen' && (
          <SafetyDocGeneratorView
            savedDocs={savedSafetyDocs}
            onSaveDoc={handleSaveSafetyDoc}
            onDeleteDoc={handleDeleteSafetyDoc}
            onNotify={setToastMessage}
          />
        )}

        {activeTab === 'safety_intel' && <SafetyIntelView />}

        {activeTab === 'admin_users' && isAdmin && (
          <AdminUsersView
            users={adminUsers}
            loading={adminUsersLoading}
            onNotify={setToastMessage}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white pb-20 lg:pb-0 print:hidden">
        <div className="max-w-6xl mx-auto px-4 lg:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-slate-700">
              여수엑스포관리(주) 안전보건 통합관리시스템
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
        verificationResult={activeDetailVerification}
        onOpenVerify={handleOpenVerifyFromDetail}
        onClose={() => setActiveDetail(null)}
      />

      {/* AI Document Verification & Handwriting OCR Modal */}
      <DocumentVerifyModal
        document={activeVerifyTarget?.document ?? null}
        contractType={activeVerifyTarget?.contractType}
        hazards={activeVerifyTarget?.hazards}
        workTitle={activeVerifyTarget?.workTitle}
        existingResult={verifyTargetResult}
        isChecked={verifyTargetIsChecked}
        onToggleCheck={verifyTargetToggleCheck}
        onVerified={(result) => {
          if (!activeVerifyTarget) return;
          const key = makeVerificationKey(
            activeVerifyTarget.scopeId,
            activeVerifyTarget.document.id
          );
          persistVerificationUpdate((prev) => ({
            ...prev,
            [key]: result,
          }));
        }}
        onClearResult={() => {
          if (!activeVerifyTarget) return;
          const key = makeVerificationKey(
            activeVerifyTarget.scopeId,
            activeVerifyTarget.document.id
          );
          persistVerificationUpdate((prev) => {
            const next = { ...prev };
            delete next[key];
            return next;
          });
          setToastMessage('저장된 AI 검증 기록을 삭제했습니다.');
        }}
        onNotify={setToastMessage}
        onClose={() => setActiveVerifyTarget(null)}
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

      {/* Quick PDF Preview Modal opened from Header Unified Search */}
      {quickPdfPreview && (
        <PdfPreviewModal
          form={{
            title: quickPdfPreview.title,
            fileType: 'PDF',
            pageCount: quickPdfPreview.pageCount,
            fileUrl: quickPdfPreview.fileUrl,
            downloadFileName: quickPdfPreview.downloadFileName,
          }}
          stageLabel={quickPdfPreview.subtitle || '통합 검색 미리보기'}
          onClose={() => setQuickPdfPreview(null)}
        />
      )}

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
