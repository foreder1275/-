export type MobileAuthFlow = 'popup' | 'redirect' | 'in-app-blocked';

export interface MobileAuthEnvironment {
  isMobile: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  isStandalone: boolean;
  isInIframe: boolean;
  isInAppBrowser: boolean;
  inAppBrowserName: string | null;
}

const IN_APP_PATTERNS: { pattern: RegExp; label: string }[] = [
  { pattern: /kakaotalk/i, label: '카카오톡 인앱 브라우저' },
  { pattern: /naver\(/i, label: '네이버 인앱 브라우저' },
  { pattern: /\bline\//i, label: '라인 인앱 브라우저' },
  { pattern: /\bband\//i, label: '밴드 인앱 브라우저' },
  { pattern: /daumapps/i, label: '다음 인앱 브라우저' },
  { pattern: /instagram/i, label: '인스타그램 인앱 브라우저' },
  { pattern: /fban|fbav/i, label: '페이스북 인앱 브라우저' },
  { pattern: /; wv\)/i, label: '앱 내 브라우저(WebView)' },
];

export function detectMobileAuthEnvironment(params: {
  userAgent: string;
  maxTouchPoints?: number;
  isStandalone?: boolean;
  isInIframe?: boolean;
}): MobileAuthEnvironment {
  const ua = params.userAgent || '';
  const lower = ua.toLowerCase();
  const isIPadOS = /macintosh/.test(lower) && (params.maxTouchPoints ?? 0) > 1;
  const isIOS = /iphone|ipad|ipod/.test(lower) || isIPadOS;
  const isAndroid = /android/.test(lower);
  const isMobile = isIOS || isAndroid || /mobi|tablet/.test(lower);

  let inAppBrowserName: string | null = null;
  for (const item of IN_APP_PATTERNS) {
    if (item.pattern.test(ua)) {
      inAppBrowserName = item.label;
      break;
    }
  }

  return {
    isMobile,
    isIOS,
    isAndroid,
    isStandalone: Boolean(params.isStandalone),
    isInIframe: Boolean(params.isInIframe),
    isInAppBrowser: inAppBrowserName !== null,
    inAppBrowserName,
  };
}

/**
 * Selects the safest Firebase Google Sign-In flow for the current runtime:
 * - Iframe previews must stay on popup because Google blocks cross-origin iframe redirects.
 * - In-app WebViews (KakaoTalk, Naver, etc.) block Google OAuth and trigger
 *   "The requested action is invalid." / disallowed_useragent; prompt external browser.
 * - Standalone mobile PWAs lose window.opener across SFSafariViewController/Custom Tabs,
 *   so redirect avoids "The requested action is invalid." on __/auth/handler.
 * - Standard desktop & mobile browser tabs use popup first with explicit resolver,
 *   with automatic redirect fallback if popup is blocked or unsupported.
 */
export function selectMobileAuthFlow(env: MobileAuthEnvironment): MobileAuthFlow {
  if (env.isInIframe) {
    return 'popup';
  }
  if (env.isInAppBrowser) {
    return 'in-app-blocked';
  }
  if (env.isStandalone && env.isMobile) {
    return 'redirect';
  }
  return 'popup';
}

export function shouldFallbackToRedirect(
  errorCode: string,
  env: Pick<MobileAuthEnvironment, 'isInIframe' | 'isInAppBrowser'>
): boolean {
  if (env.isInIframe || env.isInAppBrowser) {
    return false;
  }
  return (
    errorCode === 'auth/popup-blocked' ||
    errorCode === 'auth/operation-not-supported-in-this-environment' ||
    errorCode === 'auth/web-storage-unsupported'
  );
}

export function buildAndroidChromeIntentUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    const scheme = parsed.protocol.replace(':', '');
    const hostAndPath = `${parsed.host}${parsed.pathname}${parsed.search}${parsed.hash}`;
    return `intent://${hostAndPath}#Intent;scheme=${scheme};package=com.android.chrome;end`;
  } catch {
    return null;
  }
}

export function formatFirebaseAuthError(
  code: string,
  currentHost?: string
): string {
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return '이메일 또는 비밀번호가 올바르지 않습니다. 계정이 없다면 회원가입 탭에서 먼저 계정을 만들어 주세요.';
    case 'auth/invalid-email':
      return '올바른 이메일 주소 형식을 입력해 주세요.';
    case 'auth/email-already-in-use':
      return '이미 가입된 이메일 주소입니다. 로그인 탭에서 로그인하거나 비밀번호 재설정을 이용해 주세요.';
    case 'auth/weak-password':
      return '비밀번호는 영문·숫자 등을 포함해 6자 이상으로 입력해 주세요.';
    case 'auth/operation-not-allowed':
    case 'auth/admin-restricted-operation':
      return 'Firebase 콘솔에서 이메일/비밀번호 로그인이 아직 활성화되지 않았습니다. Firebase Console > Authentication > Sign-in method에서 "이메일/비밀번호"를 사용 설정해 주세요.';
    case 'auth/too-many-requests':
      return '로그인 또는 인증 요청이 잠시 제한되었습니다. 잠시 후 다시 시도해 주세요.';
    case 'auth/user-disabled':
      return '비활성화된 계정입니다. 시설안전부 관리자에게 문의해 주세요.';
    case 'auth/popup-closed-by-user':
      return '로그인 창이 닫혔습니다. 다시 시도해 주세요.';
    case 'auth/cancelled-popup-request':
      return '이전 로그인 요청이 취소되었습니다. 다시 로그인 버튼을 눌러 주세요.';
    case 'auth/popup-blocked':
      return '모바일/브라우저에서 팝업이 차단되었습니다. 이메일 계정 로그인을 이용하거나 팝업을 허용해 주세요.';
    case 'auth/unauthorized-domain':
      return currentHost
        ? `현재 접속 도메인(${currentHost})이 Firebase 승인 도메인에 등록되지 않았습니다. 관리자에게 도메인 등록을 요청하거나 공식 앱 주소로 접속해 주세요.`
        : '현재 접속 도메인이 Firebase 승인 도메인에 등록되지 않았습니다.';
    case 'auth/operation-not-supported-in-this-environment':
      return '현재 앱 환경에서는 외부 팝업 로그인이 제한됩니다. 상단의 이메일·비밀번호 계정으로 바로 로그인해 주세요.';
    case 'auth/invalid-action-code':
    case 'auth/missing-or-invalid-nonce':
      return '인증 세션이 만료되었거나 유효하지 않습니다. 다시 시도하거나 Chrome/Safari에서 새로고침해 주세요.';
    case 'auth/network-request-failed':
      return '네트워크 연결이 불안정합니다. Wi-Fi 또는 모바일 데이터 상태를 확인한 뒤 다시 시도해 주세요.';
    default:
      return '로그인 처리 중 오류가 발생했습니다. 입력 정보를 확인한 뒤 다시 시도해 주세요.';
  }
}
