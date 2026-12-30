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
  browserPopupRedirectResolver,
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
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
  validateEmailAddress,
  validateEmailPasswordLogin,
  validateEmailPasswordSignup,
  validateSignupRequest,
} from '../utils/authLogic';
import {
  detectMobileAuthEnvironment,
  formatFirebaseAuthError,
  selectMobileAuthFlow,
  shouldFallbackToRedirect,
  type MobileAuthEnvironment,
} from '../utils/mobileAuth';
import { isStandaloneDisplayMode } from '../utils/pwaHelpers';

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  emailVerified: boolean;
  profile: UserProfile | null;
  profileLoaded: boolean;
  gateState: AccessGateState;
  isAdmin: boolean;
  isApproved: boolean;
  authActionLoading: boolean;
  authError: string | null;
  mobileAuthEnv: MobileAuthEnvironment;
  clearAuthError: () => void;
  signInWithEmail: (
    email: string,
    password: string
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  signUpWithEmail: (
    email: string,
    password: string,
    confirmPassword: string
  ) => Promise<
    { ok: true; verificationEmailSent: boolean } | { ok: false; error: string }
  >;
  sendPasswordReset: (
    email: string
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  resendVerificationEmail: () => Promise<
    { ok: true } | { ok: false; error: string }
  >;
  refreshEmailVerificationStatus: () => Promise<
    { ok: true; verified: boolean } | { ok: false; error: string }
  >;
  signInWithGoogle: () => Promise<void>;
  signInWithGoogleRedirect: () => Promise<void>;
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
  const [emailVerified, setEmailVerified] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [authActionLoading, setAuthActionLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const bootstrapAttemptedUidsRef = useRef<Set<string>>(new Set());

  if (fatalError) {
    throw fatalError;
  }

  const mobileAuthEnv = useMemo<MobileAuthEnvironment>(() => {
    if (typeof window === 'undefined') {
      return detectMobileAuthEnvironment({ userAgent: '' });
    }
    const standalone = isStandaloneDisplayMode(
      window.matchMedia?.('(display-mode: standalone)').matches ?? false,
      (window.navigator as Navigator & { standalone?: boolean }).standalone
    );
    let inIframe = false;
    try {
      inIframe = window.self !== window.top;
    } catch {
      inIframe = true;
    }
    return detectMobileAuthEnvironment({
      userAgent: window.navigator.userAgent || '',
      maxTouchPoints: window.navigator.maxTouchPoints ?? 0,
      isStandalone: standalone,
      isInIframe: inIframe,
    });
  }, []);

  // 1. Subscribe to Firebase Auth state and process any pending mobile redirect result
  useEffect(() => {
    let active = true;
    void getRedirectResult(auth, browserPopupRedirectResolver).catch((err) => {
      if (!active) return;
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code && code !== 'auth/no-auth-event') {
        setAuthError(formatFirebaseAuthError(code, window.location.host));
      }
    });

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setEmailVerified(Boolean(user?.emailVerified));
      setAuthReady(true);
      if (!user || !user.emailVerified) {
        setProfile(null);
        setProfileLoaded(true);
      } else {
        setProfileLoaded(false);
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // 2. Subscribe to /users/{uid} profile doc for real-time approval updates
  useEffect(() => {
    if (!firebaseUser || !emailVerified) return;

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
  }, [firebaseUser, emailVerified]);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const signInWithEmail = useCallback(
    async (
      email: string,
      password: string
    ): Promise<{ ok: true } | { ok: false; error: string }> => {
      setAuthError(null);
      const validated = validateEmailPasswordLogin({ email, password });
      if (!validated.ok) {
        setAuthError(validated.error);
        return validated;
      }
      setAuthActionLoading(true);
      try {
        auth.languageCode = 'ko';
        const cred = await signInWithEmailAndPassword(
          auth,
          validated.email,
          validated.password
        );
        setEmailVerified(Boolean(cred.user.emailVerified));
        return { ok: true };
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        const message = formatFirebaseAuthError(code, window.location.host);
        setAuthError(message);
        return { ok: false, error: message };
      } finally {
        setAuthActionLoading(false);
      }
    },
    []
  );

  const signUpWithEmail = useCallback(
    async (
      email: string,
      password: string,
      confirmPassword: string
    ): Promise<
      { ok: true; verificationEmailSent: boolean } | { ok: false; error: string }
    > => {
      setAuthError(null);
      const validated = validateEmailPasswordSignup({
        email,
        password,
        confirmPassword,
      });
      if (!validated.ok) {
        setAuthError(validated.error);
        return validated;
      }
      setAuthActionLoading(true);
      try {
        auth.languageCode = 'ko';
        const cred = await createUserWithEmailAndPassword(
          auth,
          validated.email,
          validated.password
        );
        let verificationEmailSent = false;
        try {
          await sendEmailVerification(cred.user);
          verificationEmailSent = true;
        } catch {
          verificationEmailSent = false;
        }
        setEmailVerified(Boolean(cred.user.emailVerified));
        return { ok: true, verificationEmailSent };
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        const message = formatFirebaseAuthError(code, window.location.host);
        setAuthError(message);
        return { ok: false, error: message };
      } finally {
        setAuthActionLoading(false);
      }
    },
    []
  );

  const sendPasswordReset = useCallback(
    async (email: string): Promise<{ ok: true } | { ok: false; error: string }> => {
      setAuthError(null);
      const validated = validateEmailAddress(email);
      if (!validated.ok) {
        setAuthError(validated.error);
        return validated;
      }
      setAuthActionLoading(true);
      try {
        auth.languageCode = 'ko';
        await sendPasswordResetEmail(auth, validated.email);
        return { ok: true };
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        const message = formatFirebaseAuthError(code, window.location.host);
        setAuthError(message);
        return { ok: false, error: message };
      } finally {
        setAuthActionLoading(false);
      }
    },
    []
  );

  const resendVerificationEmail = useCallback(async (): Promise<
    { ok: true } | { ok: false; error: string }
  > => {
    const user = auth.currentUser;
    if (!user) {
      return { ok: false, error: '로그인 상태를 확인할 수 없습니다.' };
    }
    setAuthError(null);
    setAuthActionLoading(true);
    try {
      auth.languageCode = 'ko';
      await sendEmailVerification(user);
      return { ok: true };
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      const message = formatFirebaseAuthError(code, window.location.host);
      setAuthError(message);
      return { ok: false, error: message };
    } finally {
      setAuthActionLoading(false);
    }
  }, []);

  const refreshEmailVerificationStatus = useCallback(async (): Promise<
    { ok: true; verified: boolean } | { ok: false; error: string }
  > => {
    const user = auth.currentUser;
    if (!user) {
      return { ok: false, error: '로그인 상태를 확인할 수 없습니다.' };
    }
    setAuthError(null);
    setAuthActionLoading(true);
    try {
      await user.reload();
      if (user.emailVerified) {
        await user.getIdToken(true);
        setProfileLoaded(false);
        setEmailVerified(true);
        return { ok: true, verified: true };
      }
      return { ok: true, verified: false };
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      const message = formatFirebaseAuthError(code, window.location.host);
      setAuthError(message);
      return { ok: false, error: message };
    } finally {
      setAuthActionLoading(false);
    }
  }, []);

  const signInWithGoogleRedirect = useCallback(async () => {
    setAuthError(null);
    if (mobileAuthEnv.isInIframe) {
      setAuthError(
        '미리보기 창에서는 리다이렉트 로그인이 지원되지 않습니다. 기본 Google 로그인 버튼을 이용해 주세요.'
      );
      return;
    }
    setAuthActionLoading(true);
    try {
      await signInWithRedirect(
        auth,
        googleProvider,
        browserPopupRedirectResolver
      );
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      setAuthError(formatFirebaseAuthError(code, window.location.host));
      setAuthActionLoading(false);
    }
  }, [mobileAuthEnv.isInIframe]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    const flow = selectMobileAuthFlow(mobileAuthEnv);

    if (flow === 'in-app-blocked') {
      setAuthError(
        '앱 내 화면에서는 Google 외부 팝업이 제한됩니다. 상단의 이메일·비밀번호 계정으로 바로 로그인해 주세요.'
      );
      return;
    }

    setAuthActionLoading(true);

    if (flow === 'redirect') {
      try {
        await signInWithRedirect(
          auth,
          googleProvider,
          browserPopupRedirectResolver
        );
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        setAuthError(formatFirebaseAuthError(code, window.location.host));
        setAuthActionLoading(false);
      }
      return;
    }

    try {
      await signInWithPopup(auth, googleProvider, browserPopupRedirectResolver);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (shouldFallbackToRedirect(code, mobileAuthEnv)) {
        try {
          await signInWithRedirect(
            auth,
            googleProvider,
            browserPopupRedirectResolver
          );
          return;
        } catch (redirectErr) {
          const redirectCode =
            typeof redirectErr === 'object' &&
            redirectErr !== null &&
            'code' in redirectErr
              ? String((redirectErr as { code?: unknown }).code)
              : '';
          setAuthError(
            formatFirebaseAuthError(redirectCode || code, window.location.host)
          );
        }
      } else {
        setAuthError(formatFirebaseAuthError(code, window.location.host));
      }
    } finally {
      setAuthActionLoading(false);
    }
  }, [mobileAuthEnv]);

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
        emailVerified,
        profileLoaded,
        profile,
      }),
    [authReady, firebaseUser, emailVerified, profileLoaded, profile]
  );

  const isApproved = gateState === 'approved';
  const isAdmin =
    isApproved && profile !== null && profile.role === 'admin';

  const value = useMemo<AuthContextValue>(
    () => ({
      authReady,
      firebaseUser,
      emailVerified,
      profile,
      profileLoaded,
      gateState,
      isAdmin,
      isApproved,
      authActionLoading,
      authError,
      mobileAuthEnv,
      clearAuthError,
      signInWithEmail,
      signUpWithEmail,
      sendPasswordReset,
      resendVerificationEmail,
      refreshEmailVerificationStatus,
      signInWithGoogle,
      signInWithGoogleRedirect,
      signOutUser,
      submitSignupRequest,
      resubmitSignupRequest,
    }),
    [
      authReady,
      firebaseUser,
      emailVerified,
      profile,
      profileLoaded,
      gateState,
      isAdmin,
      isApproved,
      authActionLoading,
      authError,
      mobileAuthEnv,
      clearAuthError,
      signInWithEmail,
      signUpWithEmail,
      sendPasswordReset,
      resendVerificationEmail,
      refreshEmailVerificationStatus,
      signInWithGoogle,
      signInWithGoogleRedirect,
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
