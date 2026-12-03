export type DownloadStrategy =
  | 'android-native'
  | 'web-share'
  | 'blob-anchor'
  | 'direct-link';

export interface DownloadEnvironment {
  hasAndroidNativeBridge: boolean;
  isIos: boolean;
  isAndroid: boolean;
  isInAppBrowser: boolean;
  canShareFiles: boolean;
}

export interface DownloadResult {
  ok: boolean;
  cancelled?: boolean;
  method: DownloadStrategy;
  fileName: string;
  errorMessage?: string;
}

declare global {
  interface Window {
    AndroidNativeDownload?: {
      saveBase64File: (
        base64Data: string,
        fileName: string,
        mimeType: string
      ) => string;
    };
  }
}

/**
 * Sanitizes a download filename by removing filesystem-unsafe characters
 * and guaranteeing a .pdf extension when none is provided.
 */
export function sanitizeDownloadFileName(
  fileName: string,
  defaultExt = '.pdf'
): string {
  const cleaned = fileName
    .trim()
    .replace(/[\\/:*?"<>|\u0000-\u001F]/g, '_')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+/, '');
  if (!cleaned) {
    return `document${defaultExt}`;
  }
  if (defaultExt && !cleaned.toLowerCase().endsWith(defaultExt.toLowerCase())) {
    return `${cleaned}${defaultExt}`;
  }
  return cleaned;
}

/**
 * Pure detection of platform & browser capabilities for file downloads.
 */
export function detectDownloadEnvironment(params: {
  userAgent: string;
  maxTouchPoints?: number;
  hasAndroidNativeBridge?: boolean;
  canShareFiles?: boolean;
}): DownloadEnvironment {
  const ua = params.userAgent || '';
  const maxTouchPoints = params.maxTouchPoints ?? 0;

  const isIos =
    /iPad|iPhone|iPod/i.test(ua) ||
    (/Macintosh/i.test(ua) && maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isInAppBrowser =
    /KAKAOTALK|NAVER\(|Line\/|FBAN|FBAV|Instagram|; wv\)/i.test(ua);

  return {
    hasAndroidNativeBridge: Boolean(params.hasAndroidNativeBridge),
    isIos,
    isAndroid,
    isInAppBrowser,
    canShareFiles: Boolean(params.canShareFiles),
  };
}

/**
 * Selects the most reliable download mechanism for the current environment:
 * 1. Installed Android APK (Capacitor WebView) -> native Android MediaStore bridge
 * 2. iOS Safari / iPadOS / iOS PWA / Android in-app WebView with Web Share Level 2 -> native Share/Save sheet
 * 3. Android in-app WebView without Web Share -> direct URL handoff
 * 4. Android Chrome, Samsung Internet, and Desktop browsers -> fetched Blob + <a download>
 */
export function selectDownloadStrategy(
  env: DownloadEnvironment
): DownloadStrategy {
  if (env.hasAndroidNativeBridge) {
    return 'android-native';
  }
  if (env.isIos && env.canShareFiles) {
    return 'web-share';
  }
  if (env.isAndroid && env.isInAppBrowser) {
    return env.canShareFiles ? 'web-share' : 'direct-link';
  }
  return 'blob-anchor';
}

/**
 * Converts a Uint8Array to a base64 string safely in chunks without exceeding
 * JS call stack limits on multi-megabyte PDFs.
 */
export function uint8ArrayToBase64(bytes: Uint8Array): string {
  const CHUNK_SIZE = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += CHUNK_SIZE) {
    const chunk = bytes.subarray(i, Math.min(i + CHUNK_SIZE, bytes.length));
    let chunkStr = '';
    for (let j = 0; j < chunk.length; j++) {
      chunkStr += String.fromCharCode(chunk[j]);
    }
    binary += chunkStr;
  }
  return btoa(binary);
}

function getRuntimeEnvironment(sampleFile?: File): DownloadEnvironment {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      hasAndroidNativeBridge: false,
      isIos: false,
      isAndroid: false,
      isInAppBrowser: false,
      canShareFiles: false,
    };
  }

  let canShareFiles = false;
  if (
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function'
  ) {
    try {
      const probeFile =
        sampleFile ??
        new File([new Uint8Array([0x25, 0x50, 0x44, 0x46])], 'probe.pdf', {
          type: 'application/pdf',
        });
      canShareFiles = navigator.canShare({ files: [probeFile] });
    } catch {
      canShareFiles = false;
    }
  }

  return detectDownloadEnvironment({
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints,
    hasAndroidNativeBridge:
      typeof window.AndroidNativeDownload?.saveBase64File === 'function',
    canShareFiles,
  });
}

function triggerBlobAnchorDownload(blob: Blob, fileName: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = fileName;
  link.rel = 'noopener noreferrer';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();

  // Keep link cleanup and ObjectURL alive long enough for mobile browsers
  // (Android Chrome / Samsung Internet / iOS Safari) to finish reading the blob.
  window.setTimeout(() => {
    if (link.parentNode) {
      link.parentNode.removeChild(link);
    }
  }, 1000);

  window.setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 60_000);
}

function triggerDirectUrlFallback(fileUrl: string, fileName: string): void {
  const link = document.createElement('a');
  link.href = fileUrl;
  link.download = fileName;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  window.setTimeout(() => {
    if (link.parentNode) {
      link.parentNode.removeChild(link);
    }
  }, 1000);
}

/**
 * Saves an in-memory PDF Blob across Android APK, iOS Safari/PWA, Android Chrome,
 * and Desktop browsers.
 */
export async function downloadPdfBlob(
  blob: Blob,
  rawFileName: string,
  fallbackUrl?: string
): Promise<DownloadResult> {
  const fileName = sanitizeDownloadFileName(rawFileName, '.pdf');
  const mimeType = blob.type || 'application/pdf';
  const pdfBlob =
    blob.type === 'application/pdf'
      ? blob
      : new Blob([blob], { type: mimeType });

  let shareFile: File | undefined;
  try {
    shareFile = new File([pdfBlob], fileName, { type: mimeType });
  } catch {
    shareFile = undefined;
  }

  const env = getRuntimeEnvironment(shareFile);
  const strategy = selectDownloadStrategy(env);

  // 1. Installed Android APK native download via MediaStore / FileProvider
  if (
    strategy === 'android-native' &&
    typeof window !== 'undefined' &&
    window.AndroidNativeDownload?.saveBase64File
  ) {
    try {
      const buffer = await pdfBlob.arrayBuffer();
      const base64 = uint8ArrayToBase64(new Uint8Array(buffer));
      const nativeResult = window.AndroidNativeDownload.saveBase64File(
        base64,
        fileName,
        mimeType
      );
      if (nativeResult === 'ok') {
        return { ok: true, method: 'android-native', fileName };
      }
      return {
        ok: false,
        method: 'android-native',
        fileName,
        errorMessage: nativeResult || '기기 저장에 실패했습니다.',
      };
    } catch (err) {
      return {
        ok: false,
        method: 'android-native',
        fileName,
        errorMessage:
          err instanceof Error ? err.message : '기기 저장 중 오류가 발생했습니다.',
      };
    }
  }

  // 2. iOS Safari / iOS PWA / Android in-app browser via native Share/Save Sheet
  if (strategy === 'web-share' && shareFile && navigator.share) {
    try {
      await navigator.share({
        files: [shareFile],
        title: fileName,
      });
      return { ok: true, method: 'web-share', fileName };
    } catch (err) {
      const errName = err instanceof Error ? err.name : '';
      if (errName === 'AbortError') {
        return { ok: true, cancelled: true, method: 'web-share', fileName };
      }
      // If user activation expired or share failed, fall through to blob/direct download
    }
  }

  // 3. Android in-app WebView without Web Share -> direct HTTP URL download/open
  if (strategy === 'direct-link' && fallbackUrl) {
    triggerDirectUrlFallback(fallbackUrl, fileName);
    return { ok: true, method: 'direct-link', fileName };
  }

  // 4. Android Chrome, Samsung Internet, and Desktop browsers -> Blob URL anchor
  try {
    triggerBlobAnchorDownload(pdfBlob, fileName);
    return { ok: true, method: 'blob-anchor', fileName };
  } catch {
    if (fallbackUrl) {
      triggerDirectUrlFallback(fallbackUrl, fileName);
      return { ok: true, method: 'direct-link', fileName };
    }
    return {
      ok: false,
      method: 'blob-anchor',
      fileName,
      errorMessage: '파일 다운로드를 시작하지 못했습니다.',
    };
  }
}

/**
 * Fetches a bundled/hosted PDF document and triggers a mobile- and desktop-safe
 * download with the exact Korean filename.
 */
export async function downloadFileFromUrl(
  fileUrl: string,
  rawFileName: string
): Promise<DownloadResult> {
  const fileName = sanitizeDownloadFileName(rawFileName, '.pdf');
  const initialEnv = getRuntimeEnvironment();

  // For restricted Android in-app browsers without Web Share, open the URL directly
  // inside the click gesture so the OS/in-app download manager handles it immediately.
  if (selectDownloadStrategy(initialEnv) === 'direct-link') {
    triggerDirectUrlFallback(fileUrl, fileName);
    return { ok: true, method: 'direct-link', fileName };
  }

  try {
    const response = await fetch(fileUrl, { cache: 'default' });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const contentType = response.headers.get('content-type') || '';
    const arrayBuffer = await response.arrayBuffer();

    // Guard against HTML fallback responses (e.g. stale SW navigateFallback)
    const headerBytes = new Uint8Array(arrayBuffer.slice(0, 5));
    const headerText = String.fromCharCode(...headerBytes);
    if (contentType.includes('text/html') && headerText !== '%PDF-') {
      throw new Error('PDF 파일 데이터를 불러오지 못했습니다.');
    }

    const blob = new Blob([arrayBuffer], { type: 'application/pdf' });
    return await downloadPdfBlob(blob, fileName, fileUrl);
  } catch (err) {
    // Fallback to direct anchor if fetch fails in a restricted WebView
    try {
      triggerDirectUrlFallback(fileUrl, fileName);
      return { ok: true, method: 'direct-link', fileName };
    } catch {
      return {
        ok: false,
        method: 'direct-link',
        fileName,
        errorMessage:
          err instanceof Error
            ? err.message
            : '파일을 불러오지 못했습니다. 네트워크 상태를 확인해 주세요.',
      };
    }
  }
}
