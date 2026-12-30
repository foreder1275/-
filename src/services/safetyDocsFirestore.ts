import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  GeneratedSafetyDocument,
  SavedSafetyDocumentRecord,
} from '../types/safetyDocGen';
import {
  buildFirestoreSafetyDocPayload,
  createSafetyDocId,
  parseSavedSafetyDocFromFirestore,
} from '../utils/savedSafetyDocHelpers';

export const SAFETY_DOCS_COLLECTION = 'safetyDocs';

export function subscribeUserSafetyDocs(
  ownerUid: string,
  onUpdate: (docs: SavedSafetyDocumentRecord[]) => void,
  onFatalError?: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, SAFETY_DOCS_COLLECTION),
    where('ownerUid', '==', ownerUid),
    limit(100)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: SavedSafetyDocumentRecord[] = [];
      for (const docSnap of snapshot.docs) {
        const parsed = parseSavedSafetyDocFromFirestore(
          docSnap.id,
          docSnap.data() as Record<string, unknown>
        );
        if (parsed) items.push(parsed);
      }
      items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      onUpdate(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, SAFETY_DOCS_COLLECTION);
      } catch (wrapped) {
        if (onFatalError && wrapped instanceof Error) {
          onFatalError(wrapped);
        }
      }
    }
  );
}

export async function createFirestoreSafetyDoc(
  ownerUid: string,
  safetyDoc: GeneratedSafetyDocument
): Promise<string> {
  const docId = createSafetyDocId(safetyDoc.docType);
  const path = `${SAFETY_DOCS_COLLECTION}/${docId}`;
  const payload = buildFirestoreSafetyDocPayload(safetyDoc, ownerUid, docId);

  try {
    await setDoc(doc(db, SAFETY_DOCS_COLLECTION, docId), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateFirestoreSafetyDoc(
  ownerUid: string,
  docId: string,
  safetyDoc: GeneratedSafetyDocument
): Promise<void> {
  const path = `${SAFETY_DOCS_COLLECTION}/${docId}`;
  const payload = buildFirestoreSafetyDocPayload(safetyDoc, ownerUid, docId);

  try {
    await updateDoc(doc(db, SAFETY_DOCS_COLLECTION, docId), {
      assessmentMode: payload.assessmentMode,
      title: payload.title,
      guidelineReference: payload.guidelineReference,
      department: payload.department,
      assessorName: payload.assessorName,
      inspectionTarget: payload.inspectionTarget,
      industry: payload.industry,
      taskName: payload.taskName,
      location: payload.location,
      equipmentAndMaterials: payload.equipmentAndMaterials,
      workerCount: payload.workerCount,
      workDate: payload.workDate,
      approvalLine: payload.approvalLine,
      summaryText: payload.summaryText,
      overallNote: payload.overallNote,
      disclaimer: payload.disclaimer,
      photoFindings: payload.photoFindings,
      riskRows: payload.riskRows,
      tbmHazards: payload.tbmHazards,
      tbmEducationItems: payload.tbmEducationItems,
      safetyRules: payload.safetyRules,
      ppeItems: payload.ppeItems,
      qaItems: payload.qaItems,
      attendees: payload.attendees,
      checklistRows: payload.checklistRows,
      ptwData: payload.ptwData,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFirestoreSafetyDoc(docId: string): Promise<void> {
  const path = `${SAFETY_DOCS_COLLECTION}/${docId}`;
  try {
    await deleteDoc(doc(db, SAFETY_DOCS_COLLECTION, docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
