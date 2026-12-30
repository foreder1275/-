import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MailCheck,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { APP_VERSION } from '../constants/version';
import { useAuth } from '../context/AuthContext';
import {
  OFFICIAL_DEPARTMENTS,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  USER_FIELD_LIMITS,
} from '../utils/authLogic';

function formatKoreanDateTime(iso: string): string {
  try {
    const d = new Date(iso);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${yyyy}.${mm}.${dd} ${hh}:${min}`;
  } catch {
    return '';
  }
}

function GoogleMark() {
  return (
    <svg
      className="w-5 h-5 shrink-0"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.14-4.06 1.14-3.12 0-5.77-2.11-6.72-4.95H1.29v3.1A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.28A7.21 7.21 0 0 1 4.9 12c0-.79.14-1.56.38-2.28v-3.1H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.99-3.1z"
      />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.62l3.99 3.1C6.23 6.88 8.88 4.77 12 4.77z"
      />
    </svg>
  );
}

export function AuthGate() {
  const {
    gateState,
    firebaseUser,
    profile,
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
  } = useAuth();

  const [authMode, setAuthMode] = useState<'login' | 'signup' | 'reset'>('login');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [resendCooldownSec, setResendCooldownSec] = useState(0);

  const [name, setName] = useState('');
  const [department, setDepartment] = useState<string>('사업운영부');
  const [position, setPosition] = useState('');
  const [requestNote, setRequestNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [showResubmitForm, setShowResubmitForm] = useState(false);

  useEffect(() => {
    if (resendCooldownSec <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldownSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldownSec]);

  const switchAuthMode = (nextMode: 'login' | 'signup' | 'reset') => {
    setAuthMode(nextMode);
    setConfirmPasswordInput('');
    setInfoMessage(null);
    clearAuthError();
  };

  const handleEmailAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setInfoMessage(null);

    if (authMode === 'login') {
      const result = await signInWithEmail(emailInput, passwordInput);
      if (result.ok) {
        setPasswordInput('');
      }
      return;
    }

    if (authMode === 'signup') {
      const result = await signUpWithEmail(
        emailInput,
        passwordInput,
        confirmPasswordInput
      );
      if (result.ok) {
        setPasswordInput('');
        setConfirmPasswordInput('');
        setInfoMessage(
          result.verificationEmailSent
            ? '인증 메일을 발송했습니다. 메일함에서 인증 링크를 눌러 주세요.'
            : '계정이 생성되었습니다. 아래 버튼으로 인증 메일을 다시 보내실 수 있습니다.'
        );
      }
      return;
    }

    const result = await sendPasswordReset(emailInput);
    if (result.ok) {
      setInfoMessage(
        '비밀번호 재설정 메일을 발송했습니다. 메일함(스팸함 포함)에서 비밀번호를 설정한 뒤 앱에서 바로 로그인해 주세요.'
      );
    }
  };

  const handleCheckEmailVerified = async () => {
    setInfoMessage(null);
    const result = await refreshEmailVerificationStatus();
    if (result.ok && !result.verified) {
      setInfoMessage(
        '아직 이메일 인증이 완료되지 않았습니다. 메일함(스팸함 포함)에서 인증 링크를 먼저 누른 뒤 다시 확인해 주세요.'
      );
    }
  };

  const handleResendVerification = async () => {
    if (resendCooldownSec > 0) return;
    setInfoMessage(null);
    const result = await resendVerificationEmail();
    if (result.ok) {
      setResendCooldownSec(30);
      setInfoMessage('인증 메일을 다시 보냈습니다. 메일함을 확인해 주세요.');
    }
  };

  // Sync sensible defaults when entering needs_signup or rejected states
  useEffect(() => {
    if (gateState === 'needs_signup' && firebaseUser) {
      setName(firebaseUser.displayName ?? '');
      setDepartment('사업운영부');
      setPosition('');
      setRequestNote('');
      setFormError(null);
    } else if (gateState === 'rejected' && profile) {
      setName(profile.name);
      setDepartment(profile.department);
      setPosition(profile.position);
      setRequestNote(profile.requestNote);
      setFormError(null);
    }
  }, [gateState, firebaseUser, profile]);

  const handleSignupSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const result =
      gateState === 'rejected'
        ? await resubmitSignupRequest({
            name,
            department,
            position,
            requestNote,
          })
        : await submitSignupRequest({
            name,
            department,
            position,
            requestNote,
          });
    if (!result.ok) {
      setFormError(result.error);
    } else {
      setShowResubmitForm(false);
    }
  };

  if (gateState === 'loading') {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-6">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="bg-white rounded-xl border border-slate-200 px-4 py-2.5 shadow-xs">
            <img
              src="/assets/aistudio/image_bcbec20c.png"
              alt="여수엑스포관리(주) 로고"
              referrerPolicy="no-referrer"
              className="h-8 w-auto object-contain block"
            />
          </div>
          <div className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700">
            <Loader2
              className="w-4 h-4 text-[#1E3A8A] animate-spin"
              aria-hidden="true"
            />
            <span>계정 및 승인 상태를 확인하는 중입니다...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {/* Institutional Navy Top Strip */}
      <header className="bg-[#1E3A8A] text-white border-b border-blue-950/30 pt-safe">
        <div className="max-w-5xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <span className="bg-white rounded-md px-1.5 py-0.5 sm:px-2 sm:py-1 flex items-center justify-center shrink-0">
              <img
                src="/assets/aistudio/image_bcbec20c.png"
                alt="여수엑스포관리(주) 로고"
                referrerPolicy="no-referrer"
                className="h-5 sm:h-6 w-auto object-contain block"
              />
            </span>
            <span className="font-bold tracking-tight text-[13px] sm:text-base text-white whitespace-nowrap truncate">
              안전보건 서류 진단 매뉴얼
            </span>
          </div>
          <span className="text-[11px] font-mono font-semibold text-blue-100 bg-blue-900/60 border border-blue-700/60 px-2 py-0.5 rounded shrink-0">
            <span className="hidden sm:inline">YEMC Safety </span>
            {APP_VERSION}
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-lg">
          {/* STATE 1: UNAUTHENTICATED */}
          {gateState === 'unauthenticated' && (
            <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
              <div className="bg-gradient-to-br from-[#1E3A8A] to-[#172554] px-6 py-6 text-white">
                <p className="text-xs font-semibold text-amber-300 tracking-wide mb-1">
                  여수엑스포관리(주) 임직원 전용 플랫폼
                </p>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight leading-snug">
                  안전보건 서류 진단 매뉴얼
                </h1>
                <p className="text-xs sm:text-sm text-blue-100/90 mt-1.5 leading-relaxed">
                  도급·용역·공사 발주 서류 진단, 안전문서 생성, 발주 체크리스트 관리를 앱 내에서 바로 로그인해 이용하세요.
                </p>
              </div>

              <div className="p-5 sm:p-7 space-y-5">
                {authMode !== 'reset' ? (
                  <div
                    role="tablist"
                    aria-label="로그인 및 회원가입 전환"
                    className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 border border-slate-200/80"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={authMode === 'login'}
                      onClick={() => switchAuthMode('login')}
                      className={`min-h-[40px] rounded-lg text-sm font-bold transition-all ${
                        authMode === 'login'
                          ? 'bg-white text-[#1E3A8A] shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      로그인
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={authMode === 'signup'}
                      onClick={() => switchAuthMode('signup')}
                      className={`min-h-[40px] rounded-lg text-sm font-bold transition-all ${
                        authMode === 'signup'
                          ? 'bg-white text-[#1E3A8A] shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      회원가입
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2 pb-1 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <KeyRound
                        className="w-4 h-4 text-[#1E3A8A]"
                        aria-hidden="true"
                      />
                      <h2 className="text-sm font-bold text-slate-900">
                        비밀번호 재설정 · 앱 비밀번호 설정
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => switchAuthMode('login')}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-[#1E3A8A]"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>로그인</span>
                    </button>
                  </div>
                )}

                <form
                  onSubmit={(e) => void handleEmailAuthSubmit(e)}
                  noValidate
                  className="space-y-3.5"
                >
                  <div>
                    <label
                      htmlFor="auth-email"
                      className="block text-xs font-bold text-slate-700 mb-1.5"
                    >
                      이메일 주소
                    </label>
                    <div className="relative">
                      <Mail
                        className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="auth-email"
                        type="email"
                        inputMode="email"
                        autoComplete="email"
                        required
                        maxLength={USER_FIELD_LIMITS.emailMax}
                        value={emailInput}
                        onChange={(e) => setEmailInput(e.target.value)}
                        placeholder="name@company.com"
                        className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A] focus:border-[#1E3A8A]"
                      />
                    </div>
                  </div>

                  {authMode !== 'reset' && (
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label
                          htmlFor="auth-password"
                          className="block text-xs font-bold text-slate-700"
                        >
                          비밀번호
                        </label>
                        {authMode === 'signup' && (
                          <span className="text-[11px] text-slate-500">
                            {PASSWORD_MIN_LENGTH}자 이상
                          </span>
                        )}
                      </div>
                      <div className="relative">
                        <Lock
                          className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                          aria-hidden="true"
                        />
                        <input
                          id="auth-password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete={
                            authMode === 'login'
                              ? 'current-password'
                              : 'new-password'
                          }
                          required
                          minLength={
                            authMode === 'signup' ? PASSWORD_MIN_LENGTH : 1
                          }
                          maxLength={PASSWORD_MAX_LENGTH}
                          value={passwordInput}
                          onChange={(e) => setPasswordInput(e.target.value)}
                          placeholder={
                            authMode === 'signup'
                              ? '비밀번호 입력 (6자 이상)'
                              : '비밀번호 입력'
                          }
                          className="w-full min-h-[46px] pl-10 pr-11 rounded-xl border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A] focus:border-[#1E3A8A]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={
                            showPassword ? '비밀번호 숨기기' : '비밀번호 보기'
                          }
                          className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100"
                        >
                          {showPassword ? (
                            <EyeOff className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <Eye className="w-4 h-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {authMode === 'signup' && (
                    <div>
                      <label
                        htmlFor="auth-password-confirm"
                        className="block text-xs font-bold text-slate-700 mb-1.5"
                      >
                        비밀번호 확인
                      </label>
                      <div className="relative">
                        <Lock
                          className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                          aria-hidden="true"
                        />
                        <input
                          id="auth-password-confirm"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          required
                          minLength={PASSWORD_MIN_LENGTH}
                          maxLength={PASSWORD_MAX_LENGTH}
                          value={confirmPasswordInput}
                          onChange={(e) =>
                            setConfirmPasswordInput(e.target.value)
                          }
                          placeholder="비밀번호를 한 번 더 입력해 주세요"
                          className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A] focus:border-[#1E3A8A]"
                        />
                      </div>
                    </div>
                  )}

                  {authMode === 'reset' && (
                    <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 border border-slate-200/80 rounded-xl p-3">
                      가입하신 이메일 주소를 입력하면 비밀번호 설정 링크를 보내드립니다. 기존에 Google로 로그인하던 계정도 이메일을 입력해 앱 전용 비밀번호를 설정할 수 있습니다.
                    </p>
                  )}

                  {authError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800"
                    >
                      <AlertCircle
                        className="w-4 h-4 text-red-600 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{authError}</span>
                    </div>
                  )}

                  {infoMessage && (
                    <div
                      role="status"
                      className="flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs sm:text-sm text-emerald-900"
                    >
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{infoMessage}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={authActionLoading}
                    className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-xl bg-[#1E3A8A] hover:bg-[#1E40AF] text-white text-sm sm:text-base font-bold shadow-xs active:scale-[0.99] disabled:opacity-60 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] focus-visible:ring-offset-2"
                  >
                    {authActionLoading && (
                      <Loader2
                        className="w-4 h-4 animate-spin"
                        aria-hidden="true"
                      />
                    )}
                    <span>
                      {authMode === 'login'
                        ? authActionLoading
                          ? '로그인 중...'
                          : '앱 계정으로 로그인'
                        : authMode === 'signup'
                          ? authActionLoading
                            ? '계정 생성 중...'
                            : '계정 만들기'
                          : authActionLoading
                            ? '메일 발송 중...'
                            : '비밀번호 재설정 메일 보내기'}
                    </span>
                  </button>

                  {authMode === 'login' && (
                    <div className="flex items-center justify-between pt-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => switchAuthMode('reset')}
                        className="font-semibold text-slate-600 hover:text-[#1E3A8A] underline-offset-2 hover:underline"
                      >
                        비밀번호 찾기 / 앱 비밀번호 설정
                      </button>
                      <button
                        type="button"
                        onClick={() => switchAuthMode('signup')}
                        className="font-bold text-[#1E3A8A] hover:underline underline-offset-2"
                      >
                        처음 이용하시나요? 회원가입
                      </button>
                    </div>
                  )}
                </form>

                {/* Standard browsers (non-WebView) keep optional Google sign-in */}
                {!mobileAuthEnv.isInAppBrowser && authMode !== 'reset' && (
                  <div className="space-y-2.5 pt-1">
                    <div className="relative flex items-center">
                      <div className="flex-1 border-t border-slate-200" />
                      <span className="px-3 text-[11px] font-semibold text-slate-400">
                        또는 브라우저에서 간편 로그인
                      </span>
                      <div className="flex-1 border-t border-slate-200" />
                    </div>

                    <button
                      type="button"
                      onClick={() => void signInWithGoogle()}
                      disabled={authActionLoading}
                      className="w-full inline-flex items-center justify-center gap-2.5 min-h-[46px] px-4 rounded-xl bg-white border border-slate-300 hover:border-[#1E3A8A] hover:bg-blue-50/40 text-slate-800 text-sm font-bold shadow-xs active:scale-[0.99] disabled:opacity-60 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A]"
                    >
                      <GoogleMark />
                      <span>Google 계정으로 계속하기</span>
                    </button>

                    {mobileAuthEnv.isMobile && !mobileAuthEnv.isInIframe && (
                      <button
                        type="button"
                        onClick={() => void signInWithGoogleRedirect()}
                        disabled={authActionLoading}
                        className="w-full min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-500 hover:text-[#1E3A8A] hover:bg-slate-50 transition-colors"
                      >
                        Google 팝업이 열리지 않으면 리다이렉트 방식으로 로그인
                      </button>
                    )}
                  </div>
                )}

                {/* Compact 3-Step Onboarding Strip */}
                <div className="pt-3 border-t border-slate-100">
                  <p className="text-[11px] font-bold text-slate-500 mb-2">
                    이용 절차
                  </p>
                  <ol className="grid grid-cols-3 gap-2 text-center">
                    <li className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="inline-flex w-5 h-5 rounded-md bg-[#1E3A8A] text-white text-[11px] font-bold items-center justify-center mb-1">
                        1
                      </span>
                      <p className="text-[11px] font-bold text-slate-800 leading-tight">
                        이메일 로그인·가입
                      </p>
                    </li>
                    <li className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="inline-flex w-5 h-5 rounded-md bg-[#1E3A8A] text-white text-[11px] font-bold items-center justify-center mb-1">
                        2
                      </span>
                      <p className="text-[11px] font-bold text-slate-800 leading-tight">
                        소속 정보 제출
                      </p>
                    </li>
                    <li className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="inline-flex w-5 h-5 rounded-md bg-[#F59E0B] text-slate-950 text-[11px] font-bold items-center justify-center mb-1">
                        3
                      </span>
                      <p className="text-[11px] font-bold text-slate-800 leading-tight">
                        관리자 승인 후 이용
                      </p>
                    </li>
                  </ol>
                </div>
              </div>
            </section>
          )}

          {/* STATE 1.5: NEEDS EMAIL VERIFICATION */}
          {gateState === 'needs_email_verification' && firebaseUser && (
            <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-6 sm:p-7 text-center space-y-5">
                <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-200 text-[#1E3A8A] flex items-center justify-center mx-auto">
                  <MailCheck className="w-7 h-7" aria-hidden="true" />
                </div>

                <div className="space-y-1.5">
                  <h1 className="text-lg sm:text-xl font-bold text-slate-900">
                    이메일 인증을 완료해 주세요
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    계정 보안을 위해 아래 이메일로 인증 링크를 보냈습니다. 메일함에서 인증 링크를 누른 뒤, 아래 <strong>이메일 인증 완료 확인</strong> 버튼을 눌러 주세요.
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-sm font-bold text-slate-900 truncate">
                  {firebaseUser.email}
                </div>

                {authError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-left text-xs sm:text-sm text-red-800"
                  >
                    <AlertCircle
                      className="w-4 h-4 text-red-600 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{authError}</span>
                  </div>
                )}

                {infoMessage && (
                  <div
                    role="status"
                    className="flex items-start gap-2.5 p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-left text-xs sm:text-sm text-blue-900"
                  >
                    <CheckCircle2
                      className="w-4 h-4 text-[#1E3A8A] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{infoMessage}</span>
                  </div>
                )}

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => void handleCheckEmailVerified()}
                    disabled={authActionLoading}
                    className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-4 rounded-xl bg-[#1E3A8A] hover:bg-[#1E40AF] text-white text-sm font-bold active:scale-[0.99] disabled:opacity-60 transition-all"
                  >
                    {authActionLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>이메일 인증 완료 확인</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleResendVerification()}
                    disabled={authActionLoading || resendCooldownSec > 0}
                    className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-semibold disabled:opacity-60 transition-colors"
                  >
                    <RefreshCw className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {resendCooldownSec > 0
                        ? `인증 메일 다시 보내기 (${resendCooldownSec}초 후 가능)`
                        : '인증 메일 다시 보내기'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void signOutUser()}
                    disabled={authActionLoading}
                    className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold transition-colors"
                  >
                    <LogOut className="w-4 h-4" aria-hidden="true" />
                    <span>다른 계정으로 로그인 (로그아웃)</span>
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* STATE 2: NEEDS SIGNUP REQUEST */}
          {gateState === 'needs_signup' && firebaseUser && (
            <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-6 py-5 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-[#1E3A8A] text-white flex items-center justify-center shrink-0">
                    <UserPlus className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h1 className="text-base sm:text-lg font-bold text-slate-900">
                      회원가입 승인 요청
                    </h1>
                    <p className="text-xs text-slate-500 truncate">
                      {firebaseUser.email}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  disabled={authActionLoading}
                  className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200/70 shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>로그아웃</span>
                </button>
              </div>

              <form
                onSubmit={(e) => void handleSignupSubmit(e)}
                className="p-6 space-y-4"
              >
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  관리자 확인을 위해 아래 소속 정보를 입력해 주세요. 승인 완료 시 바로 플랫폼을 이용할 수 있습니다.
                </p>

                <div>
                  <label
                    htmlFor="signup-name"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    성명 <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="signup-name"
                    type="text"
                    required
                    maxLength={USER_FIELD_LIMITS.nameMax}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="홍길동"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label
                      htmlFor="signup-dept"
                      className="block text-xs font-bold text-slate-700 mb-1.5"
                    >
                      소속 부서 <span className="text-red-600">*</span>
                    </label>
                    <select
                      id="signup-dept"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                    >
                      {OFFICIAL_DEPARTMENTS.map((dept) => (
                        <option key={dept} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="signup-position"
                      className="block text-xs font-bold text-slate-700 mb-1.5"
                    >
                      직급 / 직책 (선택)
                    </label>
                    <input
                      id="signup-position"
                      type="text"
                      maxLength={USER_FIELD_LIMITS.positionMax}
                      value={position}
                      onChange={(e) => setPosition(e.target.value)}
                      placeholder="예: 대리, 과장, 담당자"
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="signup-note"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    담당 업무 / 요청 메모 (선택)
                  </label>
                  <textarea
                    id="signup-note"
                    rows={3}
                    maxLength={USER_FIELD_LIMITS.requestNoteMax}
                    value={requestNote}
                    onChange={(e) => setRequestNote(e.target.value)}
                    placeholder="예: 시설 유지보수 발주 담당입니다. 승인 부탁드립니다."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                  />
                </div>

                {formError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{formError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authActionLoading}
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-4 rounded-xl bg-[#1E3A8A] text-white text-sm font-bold hover:bg-[#1E40AF] active:scale-[0.99] disabled:opacity-60 transition-all"
                >
                  {authActionLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <UserCheck className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>
                    {authActionLoading ? '요청 제출 중...' : '회원가입 승인 요청하기'}
                  </span>
                </button>
              </form>
            </section>
          )}

          {/* STATE 3: PENDING APPROVAL */}
          {gateState === 'pending' && profile && (
            <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-6 sm:p-7 text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center mx-auto">
                  <Clock className="w-7 h-7" aria-hidden="true" />
                </div>
                <div className="space-y-1.5">
                  <h1 className="text-lg sm:text-xl font-bold text-slate-900">
                    관리자 승인 대기 중입니다
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    회원가입 요청이 정상적으로 접수되었습니다. 관리자가 승인하면 새로고침 없이 자동으로 플랫폼이 열립니다.
                  </p>
                </div>

                <dl className="text-left rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-xs sm:text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500 font-medium">신청자</dt>
                    <dd className="font-bold text-slate-900">
                      {profile.name}
                      {profile.position ? ` (${profile.position})` : ''}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500 font-medium">소속 부서</dt>
                    <dd className="font-semibold text-slate-800">
                      {profile.department}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500 font-medium">계정 이메일</dt>
                    <dd className="text-slate-700 truncate">{profile.email}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500 font-medium">요청 일시</dt>
                    <dd className="text-slate-600 tabular-nums">
                      {formatKoreanDateTime(profile.updatedAt)}
                    </dd>
                  </div>
                </dl>

                <div className="flex items-center justify-center gap-1.5 text-xs text-emerald-700 font-medium">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>실시간 승인 감지 활성화됨</span>
                </div>

                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  disabled={authActionLoading}
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold transition-colors"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  <span>다른 계정으로 로그인 (로그아웃)</span>
                </button>
              </div>
            </section>
          )}

          {/* STATE 4: REJECTED */}
          {gateState === 'rejected' && profile && (
            <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-6 sm:p-7 space-y-5">
                <div className="text-center space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-red-50 border border-red-200 text-red-700 flex items-center justify-center mx-auto">
                    <AlertCircle className="w-7 h-7" aria-hidden="true" />
                  </div>
                  <div className="space-y-1">
                    <h1 className="text-lg sm:text-xl font-bold text-slate-900">
                      가입 요청이 반려되었습니다
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-600">
                      아래 사유를 확인하신 뒤 소속 정보를 수정하여 다시 승인을 요청할 수 있습니다.
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-red-50/70 border border-red-200 p-4 space-y-1.5">
                  <p className="text-xs font-bold text-red-800">반려 / 정지 사유</p>
                  <p className="text-sm text-red-950 leading-relaxed">
                    {profile.rejectionReason || '관리자에게 문의해 주세요.'}
                  </p>
                  {profile.reviewedBy && (
                    <p className="text-[11px] text-red-700/80 pt-1">
                      검토자: {profile.reviewedBy}
                    </p>
                  )}
                </div>

                {!showResubmitForm ? (
                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={() => setShowResubmitForm(true)}
                      className="w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-4 rounded-xl bg-[#1E3A8A] text-white text-sm font-bold hover:bg-[#1E40AF] transition-colors"
                    >
                      <RefreshCw className="w-4 h-4" aria-hidden="true" />
                      <span>정보 수정 후 승인 재요청</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void signOutUser()}
                      disabled={authActionLoading}
                      className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold transition-colors"
                    >
                      <LogOut className="w-4 h-4" aria-hidden="true" />
                      <span>로그아웃</span>
                    </button>
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => void handleSignupSubmit(e)}
                    className="space-y-3.5 pt-2 border-t border-slate-100"
                  >
                    <div>
                      <label
                        htmlFor="resubmit-name"
                        className="block text-xs font-bold text-slate-700 mb-1"
                      >
                        성명 <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="resubmit-name"
                        type="text"
                        required
                        maxLength={USER_FIELD_LIMITS.nameMax}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="resubmit-dept"
                          className="block text-xs font-bold text-slate-700 mb-1"
                        >
                          소속 부서 <span className="text-red-600">*</span>
                        </label>
                        <select
                          id="resubmit-dept"
                          value={department}
                          onChange={(e) => setDepartment(e.target.value)}
                          className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                        >
                          {OFFICIAL_DEPARTMENTS.map((dept) => (
                            <option key={dept} value={dept}>
                              {dept}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label
                          htmlFor="resubmit-position"
                          className="block text-xs font-bold text-slate-700 mb-1"
                        >
                          직급 / 직책
                        </label>
                        <input
                          id="resubmit-position"
                          type="text"
                          maxLength={USER_FIELD_LIMITS.positionMax}
                          value={position}
                          onChange={(e) => setPosition(e.target.value)}
                          className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="resubmit-note"
                        className="block text-xs font-bold text-slate-700 mb-1"
                      >
                        보완 설명 / 요청 메모
                      </label>
                      <textarea
                        id="resubmit-note"
                        rows={2}
                        maxLength={USER_FIELD_LIMITS.requestNoteMax}
                        value={requestNote}
                        onChange={(e) => setRequestNote(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                      />
                    </div>

                    {formError && (
                      <p role="alert" className="text-xs text-red-600 font-semibold">
                        {formError}
                      </p>
                    )}

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setShowResubmitForm(false)}
                        className="flex-1 min-h-[44px] rounded-xl bg-slate-100 text-slate-700 text-sm font-semibold hover:bg-slate-200"
                      >
                        취소
                      </button>
                      <button
                        type="submit"
                        disabled={authActionLoading}
                        className="flex-1 min-h-[44px] rounded-xl bg-[#1E3A8A] text-white text-sm font-bold hover:bg-[#1E40AF] disabled:opacity-60"
                      >
                        {authActionLoading ? '제출 중...' : '재신청 제출'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </section>
          )}
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white pt-3.5 pb-6 sm:py-3.5 px-4 pb-safe">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-1 text-xs text-slate-500">
          <div className="inline-flex items-center gap-1.5 font-medium text-slate-700">
            <ShieldCheck className="w-4 h-4 text-[#1E3A8A]" aria-hidden="true" />
            <span>여수엑스포관리(주) 안전보건관리체계</span>
          </div>
          <span>승인 관련 문의: 시설안전부 관리자</span>
        </div>
      </footer>
    </div>
  );
}
