import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { ContractType, HazardType, OrderChecklist } from '../types/safety';
import {
  CHECKLIST_FIELD_LIMITS,
  isOfficialDepartment,
  sanitizeChecklistForFirestore,
  VALID_CONTRACTS,
  VALID_HAZARDS,
} from '../utils/authLogic';

function timestampToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }
  return new Date().toISOString();
}

function mapChecklistDoc(
  id: string,
  data: Record<string, unknown>
): OrderChecklist {
  const deptRaw = typeof data.department === 'string' ? data.department : '';
  const contractRaw =
    typeof data.contractType === 'string' ? data.contractType : '';
  const hazardsRaw = Array.isArray(data.hazards) ? data.hazards : [];
  const validHazards = hazardsRaw.filter(
    (h): h is HazardType =>
      typeof h === 'string' && (VALID_HAZARDS as readonly string[]).includes(h)
  );
  const checkedRaw = Array.isArray(data.checkedDocIds) ? data.checkedDocIds : [];
  const checkedDocIds = checkedRaw.filter(
    (item): item is string => typeof item === 'string'
  );

  return {
    id: typeof data.id === 'string' ? data.id : id,
    title: typeof data.title === 'string' ? data.title : '미지정 발주 건',
    vendorName: typeof data.vendorName === 'string' ? data.vendorName : '',
    department: isOfficialDepartment(deptRaw) ? deptRaw : '사업운영부',
    contractType: (VALID_CONTRACTS as readonly string[]).includes(contractRaw)
      ? (contractRaw as ContractType)
      : 'maintenance',
    hazards: validHazards.length > 0 ? validHazards : ['none'],
    checkedDocIds,
    memo: typeof data.memo === 'string' ? data.memo : '',
    createdAt: timestampToIso(data.createdAt),
    updatedAt: timestampToIso(data.updatedAt),
  };
}

export function subscribeUserChecklists(
  ownerUid: string,
  onUpdate: (checklists: OrderChecklist[]) => void,
  onFatalError: (err: Error) => void
): Unsubscribe {
  const checklistsQuery = query(
    collection(db, 'checklists'),
    where('ownerUid', '==', ownerUid),
    limit(100)
  );

  return onSnapshot(
    checklistsQuery,
    (snapshot) => {
      const list = snapshot.docs
        .map((docSnap) =>
          mapChecklistDoc(docSnap.id, docSnap.data() as Record<string, unknown>)
        )
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      onUpdate(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, 'checklists');
      } catch (wrapped) {
        onFatalError(
          wrapped instanceof Error ? wrapped : new Error(String(wrapped))
        );
      }
    }
  );
}

export async function createFirestoreChecklist(
  checklist: OrderChecklist,
  ownerUid: string
): Promise<string> {
  const sanitized = sanitizeChecklistForFirestore(checklist, ownerUid);
  const path = `checklists/${sanitized.id}`;
  try {
    await setDoc(doc(db, 'checklists', sanitized.id), {
      ...sanitized,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return sanitized.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateFirestoreChecklistChecks(
  checklistId: string,
  checkedDocIds: string[]
): Promise<void> {
  const path = `checklists/${checklistId}`;
  const sanitizedChecked = Array.from(
    new Set(
      checkedDocIds
        .map((id) => id.trim())
        .filter((id) => id.length > 0 && id.length <= CHECKLIST_FIELD_LIMITS.docIdMax)
    )
  ).slice(0, CHECKLIST_FIELD_LIMITS.checkedDocIdsMax);

  try {
    await updateDoc(doc(db, 'checklists', checklistId), {
      checkedDocIds: sanitizedChecked,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateFirestoreChecklistMemo(
  checklistId: string,
  memo: string
): Promise<void> {
  const path = `checklists/${checklistId}`;
  const sanitizedMemo = memo.slice(0, CHECKLIST_FIELD_LIMITS.memoMax);
  try {
    await updateDoc(doc(db, 'checklists', checklistId), {
      memo: sanitizedMemo,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteFirestoreChecklist(
  checklistId: string
): Promise<void> {
  const path = `checklists/${checklistId}`;
  try {
    await deleteDoc(doc(db, 'checklists', checklistId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function importLocalChecklistsToFirestore(
  localChecklists: OrderChecklist[],
  ownerUid: string
): Promise<number> {
  let imported = 0;
  for (const item of localChecklists.slice(0, 50)) {
    const sanitized = sanitizeChecklistForFirestore(item, ownerUid);
    const path = `checklists/${sanitized.id}`;
    try {
      await setDoc(doc(db, 'checklists', sanitized.id), {
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      imported += 1;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }
  return imported;
}
