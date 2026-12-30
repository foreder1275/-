import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAndroidChromeIntentUrl,
  detectMobileAuthEnvironment,
  formatFirebaseAuthError,
  selectMobileAuthFlow,
  shouldFallbackToRedirect,
} from './mobileAuth';

test('detectMobileAuthEnvironment detects KakaoTalk Android in-app WebView', () => {
  const env = detectMobileAuthEnvironment({
    userAgent:
      'Mozilla/5.0 (Linux; Android 14; SM-S918N Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/124.0.0.0 Mobile Safari/537.36 KAKAOTALK 10.6.1',
    isStandalone: false,
    isInIframe: false,
  });

  assert.equal(env.isMobile, true);
  assert.equal(env.isAndroid, true);
  assert.equal(env.isIOS, false);
  assert.equal(env.isInAppBrowser, true);
  assert.equal(env.inAppBrowserName, '카카오톡 인앱 브라우저');
  assert.equal(selectMobileAuthFlow(env), 'in-app-blocked');
});

test('detectMobileAuthEnvironment detects Naver iOS in-app browser', () => {
  const env = detectMobileAuthEnvironment({
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 NAVER(inapp; search; 2000; 12.6.0)',
    isStandalone: false,
    isInIframe: false,
  });

  assert.equal(env.isMobile, true);
  assert.equal(env.isIOS, true);
  assert.equal(env.isInAppBrowser, true);
  assert.equal(env.inAppBrowserName, '네이버 인앱 브라우저');
  assert.equal(selectMobileAuthFlow(env), 'in-app-blocked');
});

test('selectMobileAuthFlow uses redirect for standalone mobile PWA outside iframe', () => {
  const env = detectMobileAuthEnvironment({
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
    isStandalone: true,
    isInIframe: false,
  });

  assert.equal(env.isMobile, true);
  assert.equal(env.isStandalone, true);
  assert.equal(env.isInAppBrowser, false);
  assert.equal(selectMobileAuthFlow(env), 'redirect');
});

test('selectMobileAuthFlow keeps popup inside iframe previews', () => {
  const env = detectMobileAuthEnvironment({
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 KAKAOTALK',
    isStandalone: true,
    isInIframe: true,
  });

  assert.equal(selectMobileAuthFlow(env), 'popup');
  assert.equal(shouldFallbackToRedirect('auth/popup-blocked', env), false);
});

test('shouldFallbackToRedirect triggers for blocked popup on standard mobile Chrome', () => {
  const env = detectMobileAuthEnvironment({
    userAgent:
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36',
    isStandalone: false,
    isInIframe: false,
  });

  assert.equal(selectMobileAuthFlow(env), 'popup');
  assert.equal(shouldFallbackToRedirect('auth/popup-blocked', env), true);
  assert.equal(
    shouldFallbackToRedirect('auth/operation-not-supported-in-this-environment', env),
    true
  );
  assert.equal(
    shouldFallbackToRedirect('auth/popup-closed-by-user', env),
    false
  );
});

test('buildAndroidChromeIntentUrl constructs valid Chrome intent link', () => {
  assert.equal(
    buildAndroidChromeIntentUrl('https://safety.yemc.co.kr/check?tab=1#top'),
    'intent://safety.yemc.co.kr/check?tab=1#top#Intent;scheme=https;package=com.android.chrome;end'
  );
  assert.equal(buildAndroidChromeIntentUrl('javascript:alert(1)'), null);
});

test('formatFirebaseAuthError includes host on unauthorized domain and helpful messages for email/password errors', () => {
  const domainMsg = formatFirebaseAuthError(
    'auth/unauthorized-domain',
    'example.run.app'
  );
  assert.ok(domainMsg.includes('example.run.app'));

  const invalidMsg = formatFirebaseAuthError('auth/invalid-action-code');
  assert.ok(invalidMsg.includes('Chrome/Safari'));

  const badCredMsg = formatFirebaseAuthError('auth/invalid-credential');
  assert.ok(badCredMsg.includes('이메일 또는 비밀번호'));

  const disabledProviderMsg = formatFirebaseAuthError('auth/operation-not-allowed');
  assert.ok(disabledProviderMsg.includes('이메일/비밀번호'));

  const duplicateMsg = formatFirebaseAuthError('auth/email-already-in-use');
  assert.ok(duplicateMsg.includes('이미 가입된'));
});
