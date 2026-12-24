import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { UserProfile, UserRole } from '../types/auth';
import {
  isOfficialDepartment,
  USER_FIELD_LIMITS,
  validateRejectionReason,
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

function mapUserDoc(uid: string, data: Record<string, unknown>): UserProfile {
  const deptRaw = typeof data.department === 'string' ? data.department : '';
  return {
    uid: typeof data.uid === 'string' ? data.uid : uid,
    email: typeof data.email === 'string' ? data.email : '',
    name: typeof data.name === 'string' ? data.name : '',
    department: isOfficialDepartment(deptRaw) ? deptRaw : '사업운영부',
    position: typeof data.position === 'string' ? data.position : '',
    requestNote: typeof data.requestNote === 'string' ? data.requestNote : '',
    role: data.role === 'admin' ? 'admin' : 'user',
    status:
      data.status === 'approved' || data.status === 'rejected'
        ? data.status
        : 'pending',
    rejectionReason:
      typeof data.rejectionReason === 'string' ? data.rejectionReason : '',
    reviewedBy: typeof data.reviewedBy === 'string' ? data.reviewedBy : '',
    createdAt: timestampToIso(data.createdAt),
    updatedAt: timestampToIso(data.updatedAt),
  };
}

export function subscribeAllUsersForAdmin(
  onUpdate: (users: UserProfile[]) => void,
  onFatalError: (err: Error) => void
): Unsubscribe {
  const usersQuery = query(collection(db, 'users'), limit(200));
  return onSnapshot(
    usersQuery,
    (snapshot) => {
      const list = snapshot.docs.map((docSnap) =>
        mapUserDoc(docSnap.id, docSnap.data() as Record<string, unknown>)
      );
      onUpdate(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, 'users');
      } catch (wrapped) {
        onFatalError(
          wrapped instanceof Error ? wrapped : new Error(String(wrapped))
        );
      }
    }
  );
}

export async function approveUserAccount(
  targetUid: string,
  reviewerEmail: string
): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      status: 'approved',
      rejectionReason: '',
      reviewedBy: reviewerEmail.trim().slice(0, USER_FIELD_LIMITS.reviewedByMax),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function rejectUserAccount(
  targetUid: string,
  reason: string,
  reviewerEmail: string
): Promise<void> {
  const validated = validateRejectionReason(reason);
  if (!validated.ok) {
    throw new Error(validated.error);
  }
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      status: 'rejected',
      rejectionReason: validated.value,
      reviewedBy: reviewerEmail.trim().slice(0, USER_FIELD_LIMITS.reviewedByMax),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateUserRole(
  targetUid: string,
  nextRole: UserRole,
  reviewerEmail: string
): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      role: nextRole,
      reviewedBy: reviewerEmail.trim().slice(0, USER_FIELD_LIMITS.reviewedByMax),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteUserAccount(targetUid: string): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await deleteDoc(doc(db, 'users', targetUid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
