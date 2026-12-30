import type {
  CriterionCheckItem,
  DocumentInputStyle,
  DocumentVerificationResult,
  OcrConfidence,
  OcrPageSummary,
  VerificationVerdict,
} from '../types/verification';

export const MAX_VERIFY_FILE_BYTES = 15 * 1024 * 1024; // 15MB
export const MAX_VERIFY_PAGES = 6;
const VERIFICATION_STORAGE_KEY = 'yeosu_expo_doc_verifications_v1';
const MAX_STORED_VERIFICATIONS = 60;

const ALLOWED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png', '.webp'];
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

export function validateUploadFile(file: {
  name: string;
  type: string;
  size: number;
}): { ok: true; kind: 'pdf' | 'image' } | { ok: false; error: string } {
  const nameLower = (file.name || '').trim().toLowerCase();
  const mimeLower = (file.type || '').trim().toLowerCase();

  if (file.size <= 0) {
    return { ok: false, error: '빈 파일은 검증할 수 없습니다.' };
  }
  if (file.size > MAX_VERIFY_FILE_BYTES) {
    return {
      ok: false,
      error: '파일 크기는 최대 15MB까지 첨부할 수 있습니다.',
    };
  }

  const hasAllowedExt = ALLOWED_EXTENSIONS.some((ext) =>
    nameLower.endsWith(ext)
  );
  const hasAllowedMime = ALLOWED_MIME_TYPES.has(mimeLower);

  if (!hasAllowedExt && !hasAllowedMime) {
    return {
      ok: false,
      error: 'PDF 또는 이미지(JPG, PNG, WEBP) 파일만 첨부할 수 있습니다.',
    };
  }

  const isPdf = mimeLower === 'application/pdf' || nameLower.endsWith('.pdf');
  return { ok: true, kind: isPdf ? 'pdf' : 'image' };
}

/**
 * Pure pixel-level OCR pre-processing filter for handwritten/scanned documents.
 * Estimates background paper tone and dark ink floor, stretches contrast,
 * brightens yellowed/shadowed paper toward clean white, and deepens faint
 * pencil/ballpoint strokes so handwritten Korean characters stand out clearly.
 */
export function enhanceHandwritingImageData(data: Uint8ClampedArray): void {
  const pixelCount = Math.floor(data.length / 4);
  if (pixelCount === 0) return;

  const histogram = new Uint32Array(256);
  const sampleStep = pixelCount > 250000 ? 4 : 1;
  let sampledCount = 0;

  for (let p = 0; p < pixelCount; p += sampleStep) {
    const i = p * 4;
    const lum = Math.round(
      0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
    );
    histogram[lum]++;
    sampledCount++;
  }

  const lowTarget = Math.max(1, Math.floor(sampledCount * 0.03));
  const highTarget = Math.max(1, Math.floor(sampledCount * 0.88));

  let acc = 0;
  let blackPoint = 20;
  let whitePoint = 235;

  for (let v = 0; v < 256; v++) {
    acc += histogram[v];
    if (acc >= lowTarget) {
      blackPoint = v;
      break;
    }
  }

  acc = 0;
  for (let v = 0; v < 256; v++) {
    acc += histogram[v];
    if (acc >= highTarget) {
      whitePoint = v;
      break;
    }
  }

  const effectiveBlack = Math.min(blackPoint, 110);
  const effectiveWhite = Math.max(whitePoint, effectiveBlack + 45);
  const range = Math.max(1, effectiveWhite - effectiveBlack);

  // Build LUT for fast per-pixel adaptive contrast + handwriting ink deepening
  const lut = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++) {
    if (v >= effectiveWhite) {
      lut[v] = 255;
    } else if (v <= effectiveBlack) {
      lut[v] = 0;
    } else {
      const normalized = (v - effectiveBlack) / range;
      // Gentle S-curve: deepens faint handwriting strokes (<0.7) while whitening light paper (>0.85)
      const curved =
        normalized > 0.84
          ? 0.84 + ((normalized - 0.84) / 0.16) * 0.16
          : Math.pow(normalized, 1.28) * 0.96;
      lut[v] = Math.max(0, Math.min(255, Math.round(curved * 255)));
    }
  }

  for (let i = 0; i < data.length; i += 4) {
    // Preserve subtle red/blue stamp & signature cues while normalizing background
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const lum = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    const enhancedLum = lut[lum];
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);

    if (chroma > 38 && enhancedLum < 235) {
      // Retain red stamp / blue ink hue even when stamp luminance sits near blackPoint
      const targetLum = Math.max(55, enhancedLum);
      const scale = lum > 0 ? Math.min(1.15, targetLum / lum) : 1;
      data[i] = Math.max(0, Math.min(255, Math.round(r * scale)));
      data[i + 1] = Math.max(0, Math.min(255, Math.round(g * scale)));
      data[i + 2] = Math.max(0, Math.min(255, Math.round(b * scale)));
    } else {
      data[i] = enhancedLum;
      data[i + 1] = enhancedLum;
      data[i + 2] = enhancedLum;
    }
  }
}

export function detectLikelyScannedOrHandwritten(
  embeddedText: string,
  pageCount: number
): boolean {
  const cleanChars = embeddedText.replace(/\s+/g, '').length;
  const pages = Math.max(1, pageCount);
  return cleanChars / pages < 45;
}

export function normalizeVerificationResponse(
  raw: unknown,
  meta: {
    docId: string;
    docTitle: string;
    fileName: string;
    totalPages: number;
    analyzedPages: number;
    ocrEnhanced: boolean;
    verifiedAt?: string;
  }
): DocumentVerificationResult {
  const obj =
    typeof raw === 'object' && raw !== null
      ? (raw as Record<string, unknown>)
      : {};

  const verdictRaw = String(obj.verdict ?? '');
  const verdict: VerificationVerdict =
    verdictRaw === 'appropriate' ||
    verdictRaw === 'needs_revision' ||
    verdictRaw === 'inappropriate'
      ? verdictRaw
      : 'needs_revision';

  const rawScore = Number(obj.score);
  const score = Number.isFinite(rawScore)
    ? Math.max(0, Math.min(100, Math.round(rawScore)))
    : verdict === 'appropriate'
      ? 85
      : verdict === 'needs_revision'
        ? 60
        : 30;

  const styleRaw = String(obj.inputStyle ?? '');
  const inputStyle: DocumentInputStyle =
    styleRaw === 'handwritten' || styleRaw === 'printed' || styleRaw === 'mixed'
      ? styleRaw
      : 'mixed';

  const confRaw = String(obj.ocrConfidence ?? '');
  const ocrConfidence: OcrConfidence =
    confRaw === 'high' || confRaw === 'medium' || confRaw === 'low'
      ? confRaw
      : 'medium';

  const criteriaChecks: CriterionCheckItem[] = Array.isArray(obj.criteriaChecks)
    ? obj.criteriaChecks.slice(0, 12).map((item) => {
        const rec =
          typeof item === 'object' && item !== null
            ? (item as Record<string, unknown>)
            : {};
        const statusRaw = String(rec.status ?? '');
        const status: CriterionCheckItem['status'] =
          statusRaw === 'pass' || statusRaw === 'warning' || statusRaw === 'fail'
            ? statusRaw
            : 'warning';
        return {
          criterion: String(rec.criterion ?? '').trim() || '핵심 검토 항목',
          status,
          evidence:
            String(rec.evidence ?? '').trim() || '문서 내 근거 확인 필요',
          recommendation: String(rec.recommendation ?? '').trim(),
        };
      })
    : [];

  const pageSummaries: OcrPageSummary[] = Array.isArray(obj.pageSummaries)
    ? obj.pageSummaries.slice(0, MAX_VERIFY_PAGES).map((item, idx) => {
        const rec =
          typeof item === 'object' && item !== null
            ? (item as Record<string, unknown>)
            : {};
        const pageNum = Number(rec.pageNumber);
        return {
          pageNumber:
            Number.isFinite(pageNum) && pageNum > 0 ? Math.round(pageNum) : idx + 1,
          extractedText: String(rec.extractedText ?? '').trim(),
          readabilityNote: String(rec.readabilityNote ?? '').trim(),
        };
      })
    : [];

  const missingItems = Array.isArray(obj.missingItems)
    ? obj.missingItems
        .map((v) => String(v ?? '').trim())
        .filter(Boolean)
        .slice(0, 12)
    : [];

  const improvementActions = Array.isArray(obj.improvementActions)
    ? obj.improvementActions
        .map((v) => String(v ?? '').trim())
        .filter(Boolean)
        .slice(0, 12)
    : [];

  const ocrFullText =
    String(obj.ocrFullText ?? '').trim() ||
    pageSummaries
      .map((p) => `[${p.pageNumber}페이지]\n${p.extractedText}`)
      .filter((t) => t.trim().length > 0)
      .join('\n\n');

  return {
    docId: meta.docId,
    docTitle: meta.docTitle,
    fileName: meta.fileName,
    verifiedAt: meta.verifiedAt ?? new Date().toISOString(),
    totalPages: Math.max(1, meta.totalPages),
    analyzedPages: Math.max(1, meta.analyzedPages),
    ocrEnhanced: meta.ocrEnhanced,
    verdict,
    score,
    documentTypeMatch: obj.documentTypeMatch !== false,
    detectedDocumentTitle:
      String(obj.detectedDocumentTitle ?? '').trim() || meta.docTitle,
    inputStyle,
    ocrConfidence,
    summary:
      String(obj.summary ?? '').trim() ||
      '첨부된 서류의 법정 필수 기재사항과 검토 포인트를 분석했습니다.',
    ocrFullText,
    pageSummaries,
    criteriaChecks,
    missingItems,
    improvementActions,
  };
}

export function getVerdictLabel(verdict: VerificationVerdict): string {
  switch (verdict) {
    case 'appropriate':
      return '적정';
    case 'needs_revision':
      return '보완 필요';
    case 'inappropriate':
      return '부적정';
  }
}

export function getInputStyleLabel(style: DocumentInputStyle): string {
  switch (style) {
    case 'handwritten':
      return '수기 작성 문서';
    case 'printed':
      return '일반(전산) 문서';
    case 'mixed':
      return '수기·전산 혼합 문서';
  }
}

export function getOcrConfidenceLabel(confidence: OcrConfidence): string {
  switch (confidence) {
    case 'high':
      return 'OCR 인식률 높음';
    case 'medium':
      return 'OCR 인식률 보통';
    case 'low':
      return 'OCR 인식률 낮음 (원본 대조 권장)';
  }
}

export function buildRevisionRequestMessage(
  result: DocumentVerificationResult,
  workTitle?: string
): string {
  const lines: string[] = [];
  lines.push('[여수엑스포관리(주) 안전보건 서류 검토 결과 및 보완 요청]');
  if (workTitle?.trim()) {
    lines.push(`- 발주 건명: ${workTitle.trim()}`);
  }
  lines.push(`- 검토 서류: ${result.docTitle}`);
  lines.push(`- 첨부 파일: ${result.fileName}`);
  lines.push(
    `- 검토 판정: ${getVerdictLabel(result.verdict)} (${result.score}점)`
  );
  lines.push(`- 종합 소견: ${result.summary}`);

  if (result.missingItems.length > 0) {
    lines.push('');
    lines.push('■ 누락·미흡 사항');
    result.missingItems.forEach((item, idx) => {
      lines.push(`${idx + 1}. ${item}`);
    });
  }

  if (result.improvementActions.length > 0) {
    lines.push('');
    lines.push('■ 보완 요청 사항');
    result.improvementActions.forEach((action, idx) => {
      lines.push(`${idx + 1}. ${action}`);
    });
  }

  lines.push('');
  lines.push('위 보완 사항을 반영하여 재제출해 주시기 바랍니다.');
  return lines.join('\n');
}

export function makeVerificationKey(scopeId: string, docId: string): string {
  return `${scopeId}::${docId}`;
}

export function loadVerificationRecords(): Record<
  string,
  DocumentVerificationResult
> {
  try {
    const raw = window.localStorage.getItem(VERIFICATION_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return {};
    }
    return parsed as Record<string, DocumentVerificationResult>;
  } catch {
    return {};
  }
}

export function saveVerificationRecords(
  records: Record<string, DocumentVerificationResult>
): void {
  try {
    const entries = Object.entries(records).sort(([, a], [, b]) =>
      b.verifiedAt.localeCompare(a.verifiedAt)
    );
    const trimmed = Object.fromEntries(entries.slice(0, MAX_STORED_VERIFICATIONS));
    window.localStorage.setItem(
      VERIFICATION_STORAGE_KEY,
      JSON.stringify(trimmed)
    );
  } catch {
    // Ignore quota errors
  }
}
