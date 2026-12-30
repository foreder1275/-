import type {
  AllowedHazardImageMime,
  HazardPhotoAttachment,
  HazardPhotoPayload,
} from '../types/safetyDocGen';

export const MAX_HAZARD_PHOTOS = 4;
export const MAX_RAW_PHOTO_FILE_BYTES = 15 * 1024 * 1024; // 15MB raw phone photo before compression
export const MAX_COMPRESSED_PHOTO_BASE64_CHARS = 4_800_000; // ~3.6MB binary cap per photo
const MAX_DIMENSION_PX = 1400;
const JPEG_QUALITY = 0.84;

const ALLOWED_MIMES: ReadonlySet<string> = new Set<AllowedHazardImageMime>([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export function isAllowedHazardImageMime(
  mime: string
): mime is AllowedHazardImageMime {
  return ALLOWED_MIMES.has(mime);
}

export function extractBase64FromDataUrl(dataUrl: string): {
  mimeType: AllowedHazardImageMime;
  base64: string;
} | null {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
    dataUrl.trim()
  );
  if (!match) return null;
  const mimeType = match[1] as AllowedHazardImageMime;
  const base64 = match[2];
  if (!base64 || base64.length > MAX_COMPRESSED_PHOTO_BASE64_CHARS) {
    return null;
  }
  return { mimeType, base64 };
}

export function attachmentsToPhotoPayloads(
  attachments: HazardPhotoAttachment[]
): HazardPhotoPayload[] {
  const payloads: HazardPhotoPayload[] = [];
  for (const att of attachments.slice(0, MAX_HAZARD_PHOTOS)) {
    const parsed = extractBase64FromDataUrl(att.dataUrl);
    if (!parsed) continue;
    payloads.push({
      id: att.id,
      mimeType: parsed.mimeType,
      base64: parsed.base64,
      caption: att.caption.trim().slice(0, 120),
    });
  }
  return payloads;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('이미지 파일을 읽을 수 없습니다.'));
      }
    };
    reader.onerror = () => reject(new Error('이미지 파일을 읽는 중 오류가 발생했습니다.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error('지원되지 않거나 손상된 이미지 파일입니다.'));
    img.src = src;
  });
}

/**
 * Compresses and normalizes a camera/gallery photo into a clean JPEG data URL
 * (max 1400px longest side) for fast multimodal Gemini analysis and crisp PDF embedding.
 */
export async function prepareHazardPhotoFile(
  file: File,
  indexHint: number
): Promise<HazardPhotoAttachment> {
  if (!file || !file.type.startsWith('image/')) {
    throw new Error('사진(JPG, PNG, WEBP 등 이미지) 파일만 첨부할 수 있습니다.');
  }
  if (file.size > MAX_RAW_PHOTO_FILE_BYTES) {
    throw new Error('사진 크기가 15MB를 초과합니다. 다른 사진을 선택해 주세요.');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);

  const origW = img.naturalWidth || img.width || 1;
  const origH = img.naturalHeight || img.height || 1;
  const scale = Math.min(1, MAX_DIMENSION_PX / Math.max(origW, origH));
  const targetW = Math.max(1, Math.round(origW * scale));
  const targetH = Math.max(1, Math.round(origH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('이미지를 변환할 수 없는 브라우저 환경입니다.');
  }

  // White background in case PNG has transparency
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const compressedDataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
  const parsed = extractBase64FromDataUrl(compressedDataUrl);
  if (!parsed) {
    throw new Error('사진 압축 처리에 실패했습니다. 다시 시도해 주세요.');
  }

  return {
    id: `photo-${Date.now()}-${indexHint}`,
    dataUrl: compressedDataUrl,
    mimeType: 'image/jpeg',
    caption: '',
  };
}
