import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import type {
  AccessGateState,
  SignupRequestInput,
  UserProfile,
} from '../types/auth';
import {
  isBootstrapAdminEmail,
  isOfficialDepartment,
  resolveAccessGateState,
  USER_FIELD_LIMITS,
  validateSignupRequest,
} from '../utils/authLogic';

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  profile: UserProfile | null;
  profileLoaded: boolean;
  gateState: AccessGateState;
  isAdmin: boolean;
  isApproved: boolean;
  authActionLoading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  submitSignupRequest: (
    input: SignupRequestInput
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  resubmitSignupRequest: (
    input: SignupRequestInput
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function timestampToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }
  return new Date().toISOString();
}

function parseUserProfileDoc(
  uid: string,
  data: Record<string, unknown>
): UserProfile {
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

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [authActionLoading, setAuthActionLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const bootstrapAttemptedUidsRef = useRef<Set<string>>(new Set());

  if (fatalError) {
    throw fatalError;
  }

  // 1. Subscribe to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setProfile(null);
        setProfileLoaded(true);
      } else {
        setProfileLoaded(false);
      }
    });
    return () => unsubscribe();
  }, []);

  // 2. Subscribe to /users/{uid} profile doc for real-time approval updates
  useEffect(() => {
    if (!firebaseUser) return;

    const userPath = `users/${firebaseUser.uid}`;
    const userDocRef = doc(db, 'users', firebaseUser.uid);

    const unsubscribe = onSnapshot(
      userDocRef,
      (snapshot) => {
        if (snapshot.exists()) {
          const parsed = parseUserProfileDoc(
            snapshot.id,
            snapshot.data() as Record<string, unknown>
          );
          setProfile(parsed);
          setProfileLoaded(true);
          return;
        }

        // Auto-provision bootstrap admin once on first sign-in
        if (
          isBootstrapAdminEmail(firebaseUser.email) &&
          firebaseUser.emailVerified &&
          !bootstrapAttemptedUidsRef.current.has(firebaseUser.uid)
        ) {
          bootstrapAttemptedUidsRef.current.add(firebaseUser.uid);
          const rawName = (firebaseUser.displayName || '최고관리자')
            .trim()
            .slice(0, USER_FIELD_LIMITS.nameMax);
          const email = (firebaseUser.email || '').trim();

          void setDoc(userDocRef, {
            uid: firebaseUser.uid,
            email,
            name: rawName || '최고관리자',
            department: '시설안전부',
            position: '최고관리자',
            requestNote: '기본 관리자 계정 자동 등록',
            role: 'admin',
            status: 'approved',
            rejectionReason: '',
            reviewedBy: email,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }).catch((err) => {
            try {
              handleFirestoreError(err, OperationType.CREATE, userPath);
            } catch (wrapped) {
              setFatalError(
                wrapped instanceof Error ? wrapped : new Error(String(wrapped))
              );
            }
          });
          return;
        }

        setProfile(null);
        setProfileLoaded(true);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.GET, userPath);
        } catch (wrapped) {
          setFatalError(
            wrapped instanceof Error ? wrapped : new Error(String(wrapped))
          );
        }
      }
    );

    return () => unsubscribe();
  }, [firebaseUser]);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    setAuthActionLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('로그인 창이 닫혔습니다. 다시 시도해 주세요.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError(
          '브라우저에서 팝업이 차단되었습니다. 팝업 허용 후 다시 시도해 주세요.'
        );
      } else {
        setAuthError(
          'Google 로그인 중 오류가 발생했습니다. 네트워크 상태를 확인하고 다시 시도해 주세요.'
        );
      }
    } finally {
      setAuthActionLoading(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    setAuthActionLoading(true);
    try {
      await signOut(auth);
    } catch {
      setAuthError('로그아웃 처리 중 오류가 발생했습니다. 다시 시도해 주세요.');
    } finally {
      setAuthActionLoading(false);
    }
  }, []);

  const submitSignupRequest = useCallback(
    async (
      input: SignupRequestInput
    ): Promise<{ ok: true } | { ok: false; error: string }> => {
      if (!firebaseUser || !firebaseUser.email) {
        return { ok: false, error: '로그인된 Google 계정을 확인할 수 없습니다.' };
      }
      const validated = validateSignupRequest(input);
      if (!validated.ok) {
        return validated;
      }

      const userPath = `users/${firebaseUser.uid}`;
      setAuthActionLoading(true);
      try {
        await setDoc(doc(db, 'users', firebaseUser.uid), {
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          name: validated.sanitized.name,
          department: validated.sanitized.department,
          position: validated.sanitized.position,
          requestNote: validated.sanitized.requestNote,
          role: 'user',
          status: 'pending',
          rejectionReason: '',
          reviewedBy: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return { ok: true };
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.CREATE, userPath);
        } catch (wrapped) {
          setFatalError(
            wrapped instanceof Error ? wrapped : new Error(String(wrapped))
          );
        }
        return { ok: false, error: '가입 요청 제출 중 오류가 발생했습니다.' };
      } finally {
        setAuthActionLoading(false);
      }
    },
    [firebaseUser]
  );

  const resubmitSignupRequest = useCallback(
    async (
      input: SignupRequestInput
    ): Promise<{ ok: true } | { ok: false; error: string }> => {
      if (!firebaseUser) {
        return { ok: false, error: '로그인 상태를 확인해 주세요.' };
      }
      const validated = validateSignupRequest(input);
      if (!validated.ok) {
        return validated;
      }

      const userPath = `users/${firebaseUser.uid}`;
      setAuthActionLoading(true);
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          name: validated.sanitized.name,
          department: validated.sanitized.department,
          position: validated.sanitized.position,
          requestNote: validated.sanitized.requestNote,
          status: 'pending',
          rejectionReason: '',
          reviewedBy: '',
          updatedAt: serverTimestamp(),
        });
        return { ok: true };
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.UPDATE, userPath);
        } catch (wrapped) {
          setFatalError(
            wrapped instanceof Error ? wrapped : new Error(String(wrapped))
          );
        }
        return { ok: false, error: '재신청 처리 중 오류가 발생했습니다.' };
      } finally {
        setAuthActionLoading(false);
      }
    },
    [firebaseUser]
  );

  const gateState = useMemo(
    () =>
      resolveAccessGateState({
        authReady,
        isAuthenticated: firebaseUser !== null,
        profileLoaded,
        profile,
      }),
    [authReady, firebaseUser, profileLoaded, profile]
  );

  const isApproved = gateState === 'approved';
  const isAdmin =
    isApproved && profile !== null && profile.role === 'admin';

  const value = useMemo<AuthContextValue>(
    () => ({
      authReady,
      firebaseUser,
      profile,
      profileLoaded,
      gateState,
      isAdmin,
      isApproved,
      authActionLoading,
      authError,
      clearAuthError,
      signInWithGoogle,
      signOutUser,
      submitSignupRequest,
      resubmitSignupRequest,
    }),
    [
      authReady,
      firebaseUser,
      profile,
      profileLoaded,
      gateState,
      isAdmin,
      isApproved,
      authActionLoading,
      authError,
      clearAuthError,
      signInWithGoogle,
      signOutUser,
      submitSignupRequest,
      resubmitSignupRequest,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
