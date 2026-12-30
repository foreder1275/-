import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildRevisionRequestMessage,
  detectLikelyScannedOrHandwritten,
  enhanceHandwritingImageData,
  MAX_VERIFY_FILE_BYTES,
  makeVerificationKey,
  normalizeVerificationResponse,
  validateUploadFile,
} from './verificationHelpers';

test('validateUploadFile accepts PDF and scan images and rejects invalid/oversized files', () => {
  assert.deepEqual(
    validateUploadFile({
      name: '안전보건관리계획서_수기스캔.pdf',
      type: 'application/pdf',
      size: 2048,
    }),
    { ok: true, kind: 'pdf' }
  );

  assert.deepEqual(
    validateUploadFile({
      name: 'handwritten_plan.JPG',
      type: 'image/jpeg',
      size: 512000,
    }),
    { ok: true, kind: 'image' }
  );

  const emptyRes = validateUploadFile({
    name: 'empty.pdf',
    type: 'application/pdf',
    size: 0,
  });
  assert.equal(emptyRes.ok, false);

  const bigRes = validateUploadFile({
    name: 'huge.pdf',
    type: 'application/pdf',
    size: MAX_VERIFY_FILE_BYTES + 1,
  });
  assert.equal(bigRes.ok, false);

  const badExt = validateUploadFile({
    name: 'plan.hwp',
    type: 'application/x-hwp',
    size: 1024,
  });
  assert.equal(badExt.ok, false);
});

test('enhanceHandwritingImageData whitens shadowed paper, deepens faint ink, and preserves red stamp chroma', () => {
  // Construct 100 pixels: 85 shadowed gray paper (205,205,205), 10 faint handwriting ink (115,115,115), 5 red stamp (195,45,45)
  const totalPixels = 100;
  const data = new Uint8ClampedArray(totalPixels * 4);

  for (let p = 0; p < totalPixels; p++) {
    const i = p * 4;
    if (p < 85) {
      data[i] = 205;
      data[i + 1] = 205;
      data[i + 2] = 205;
    } else if (p < 95) {
      data[i] = 115;
      data[i + 1] = 115;
      data[i + 2] = 115;
    } else {
      data[i] = 195;
      data[i + 1] = 45;
      data[i + 2] = 45;
    }
    data[i + 3] = 255;
  }

  enhanceHandwritingImageData(data);

  // Paper pixel should be whitened to 255
  assert.equal(data[0], 255);
  assert.equal(data[1], 255);
  assert.equal(data[2], 255);

  // Faint ink pixel should become significantly darker than original 115
  const inkIndex = 86 * 4;
  assert.ok(data[inkIndex] < 70, `Expected darkened ink < 70, got ${data[inkIndex]}`);

  // Red stamp pixel should retain strong red dominance over green/blue
  const stampIndex = 96 * 4;
  assert.ok(
    data[stampIndex] > data[stampIndex + 1] + 40,
    'Expected red stamp channel dominance to be preserved'
  );
});

test('detectLikelyScannedOrHandwritten flags sparse text PDFs as scanned/handwritten', () => {
  assert.equal(detectLikelyScannedOrHandwritten('', 2), true);
  assert.equal(detectLikelyScannedOrHandwritten('제목 서명', 1), true);
  assert.equal(
    detectLikelyScannedOrHandwritten(
      '여수엑스포관리주식회사 안전보건관리계획서 수급업체 대표이사 서명 현장소장 지정 위험성평가 비상연락망 포함',
      1
    ),
    false
  );
});

test('normalizeVerificationResponse clamps scores, validates enums, and synthesizes ocrFullText fallback', () => {
  const normalized = normalizeVerificationResponse(
    {
      verdict: 'appropriate',
      score: 120,
      documentTypeMatch: true,
      detectedDocumentTitle: '안전보건관리계획서',
      inputStyle: 'handwritten',
      ocrConfidence: 'high',
      summary: '법정 필수 항목이 적정하게 기재되었습니다.',
      ocrFullText: '',
      pageSummaries: [
        {
          pageNumber: 1,
          extractedText: '안전보건관리계획서 작성일 2026-04-01 대표 홍길동 (서명)',
          readabilityNote: '수기 글자 선명함',
        },
      ],
      criteriaChecks: [
        {
          criterion: '안전보건 목표 및 조직 체계',
          status: 'pass',
          evidence: '현장소장 및 안전담당자 지정 확인',
          recommendation: '',
        },
      ],
      missingItems: [''],
      improvementActions: ['비상연락망 번호 추가 권장'],
    },
    {
      docId: 'pre-safety-plan',
      docTitle: '안전보건관리계획서',
      fileName: 'plan_scan.pdf',
      totalPages: 2,
      analyzedPages: 2,
      ocrEnhanced: true,
      verifiedAt: '2026-04-01T09:00:00.000Z',
    }
  );

  assert.equal(normalized.score, 100);
  assert.equal(normalized.verdict, 'appropriate');
  assert.equal(normalized.inputStyle, 'handwritten');
  assert.ok(normalized.ocrFullText.includes('홍길동'));
  assert.equal(normalized.missingItems.length, 0);
  assert.equal(normalized.improvementActions.length, 1);

  const msg = buildRevisionRequestMessage(normalized, '국제관 옥상 방수공사');
  assert.ok(msg.includes('국제관 옥상 방수공사'));
  assert.ok(msg.includes('안전보건관리계획서'));
  assert.ok(msg.includes('비상연락망 번호 추가 권장'));

  assert.equal(makeVerificationKey('draft', 'pre-safety-plan'), 'draft::pre-safety-plan');
});
