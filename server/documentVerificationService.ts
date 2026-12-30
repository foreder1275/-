import { GoogleGenAI } from '@google/genai';
import { CONTRACT_OPTIONS, HAZARD_OPTIONS, SAFETY_DOCUMENTS, STAGES } from '../src/data/documents.ts';
import type {
  DocumentVerificationResult,
  VerifyDocumentRequestPayload,
} from '../src/types/verification.ts';
import {
  MAX_VERIFY_PAGES,
  normalizeVerificationResponse,
} from '../src/utils/verificationHelpers.ts';

const GEMINI_VERIFY_MODEL = 'gemini-helium';

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

let cachedAiClient: GoogleGenAI | null = null;
let cachedApiKey = '';

function getGeminiClient(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error(
      'AI 검증 서버의 Gemini API 키가 설정되지 않았습니다. Settings > Secrets에서 API 키를 확인해 주세요.'
    );
  }
  if (!cachedAiClient || cachedApiKey !== apiKey) {
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    cachedApiKey = apiKey;
  }
  return cachedAiClient;
}

const VERIFICATION_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    verdict: {
      type: 'string',
      enum: ['appropriate', 'needs_revision', 'inappropriate'],
      description:
        '적정(appropriate): 핵심 법정 항목 및 서명·날인·작성 내용이 실질적으로 충족됨. 보완 필요(needs_revision): 문서 유형은 맞으나 일부 필수 기재사항·서명·구체적 안전대책이 누락·미흡함. 부적정(inappropriate): 요청된 서류와 다른 문서이거나 백지·형식적 기재·법정 요건 중대 결함.',
    },
    score: {
      type: 'integer',
      description: '0에서 100 사이의 서류 적정성 종합 점수',
    },
    documentTypeMatch: {
      type: 'boolean',
      description: '첨부된 문서가 요청된 안전보건 점검 서류 항목과 일치하는지 여부',
    },
    detectedDocumentTitle: {
      type: 'string',
      description: '첨부 문서 상단에서 OCR로 판독한 실제 문서 제목',
    },
    inputStyle: {
      type: 'string',
      enum: ['handwritten', 'printed', 'mixed'],
      description:
        '수기 작성(handwritten), 일반 전산 문서(printed), 전산 양식에 수기 기입 혼합(mixed)',
    },
    ocrConfidence: {
      type: 'string',
      enum: ['high', 'medium', 'low'],
      description: '수기 필체 및 인쇄 텍스트 OCR 판독 신뢰도',
    },
    summary: {
      type: 'string',
      description:
        '담당자가 즉시 판단할 수 있는 2~3문장 핵심 검증 총평 (한국어)',
    },
    ocrFullText: {
      type: 'string',
      description:
        '문서의 수기 글씨와 인쇄 텍스트를 빠짐없이 정확히 OCR로 변환한 전체 한국어 텍스트. 표 항목과 수기 기입 내용을 읽기 쉽게 줄바꿈하여 정리.',
    },
    pageSummaries: {
      type: 'array',
      description: '페이지별 OCR 판독 텍스트 및 가독성 메모',
      items: {
        type: 'object',
        properties: {
          pageNumber: { type: 'integer' },
          extractedText: {
            type: 'string',
            description: '해당 페이지의 수기·인쇄 OCR 추출 텍스트',
          },
          readabilityNote: {
            type: 'string',
            description: '필체 선명도, 흐림, 서명·날인 유무 등 판독 메모',
          },
        },
        required: ['pageNumber', 'extractedText', 'readabilityNote'],
      },
    },
    criteriaChecks: {
      type: 'array',
      description: '핵심 검토 포인트 및 법정 기재사항별 세부 검증 결과',
      items: {
        type: 'object',
        properties: {
          criterion: { type: 'string', description: '검토 기준 항목명' },
          status: {
            type: 'string',
            enum: ['pass', 'warning', 'fail'],
            description: 'pass(충족), warning(일부 미흡·확인 필요), fail(누락·부적합)',
          },
          evidence: {
            type: 'string',
            description: 'OCR로 문서에서 확인된 실제 문구·수치·서명 여부',
          },
          recommendation: {
            type: 'string',
            description: '미흡/누락 시 구체적 보완 권고 (충족 시 빈 문자열 또는 확인 코멘트)',
          },
        },
        required: ['criterion', 'status', 'evidence', 'recommendation'],
      },
    },
    missingItems: {
      type: 'array',
      items: { type: 'string' },
      description: '누락된 필수 기재 항목, 날짜, 서명·직인, 위험대책 등 목록',
    },
    improvementActions: {
      type: 'array',
      items: { type: 'string' },
      description: '수급사 또는 작성 담당자에게 즉시 요청할 구체적 보완 조치 목록',
    },
  },
  required: [
    'verdict',
    'score',
    'documentTypeMatch',
    'detectedDocumentTitle',
    'inputStyle',
    'ocrConfidence',
    'summary',
    'ocrFullText',
    'pageSummaries',
    'criteriaChecks',
    'missingItems',
    'improvementActions',
  ],
};

function buildVerificationPrompt(params: {
  docTitle: string;
  stageLabel: string;
  owner: string;
  deadline: string;
  legalBasis: string;
  legalSummary: string;
  reviewPoints: string[];
  nonComplianceRisk: string;
  fieldTip: string;
  contractLabel: string;
  hazardLabels: string;
  workTitle: string;
  fileName: string;
  extractedPdfText: string;
  totalPages: number;
  analyzedPages: number;
}): string {
  const reviewPointsFormatted = params.reviewPoints
    .map((pt, i) => `${i + 1}. ${pt}`)
    .join('\n');

  const textLayerBlock = params.extractedPdfText.trim()
    ? `\n[참고: PDF 내장 디지털 텍스트 추출분]\n${params.extractedPdfText.slice(0, 6000)}\n`
    : '\n[참고: PDF 내장 텍스트 없음 — 스캔/수기 문서 가능성이 높으므로 첨부 이미지에서 수기 필체와 도장·서명까지 정밀 OCR 판독하세요.]\n';

  return `당신은 여수엑스포관리(주) 시설안전부 소속 산업안전보건법·중대재해처벌법 전문 수석 안전보건 심사관이자 한국어 수기 문서 정밀 OCR 전문가입니다.

담당자가 첨부한 문서(수기 작성 PDF, 스캔 PDF 또는 일반 PDF)를 대상으로:
1) 먼저 모든 페이지의 인쇄 활자와 **수기(손글씨)로 적힌 한글·숫자·날짜·체크표시(✓/○)·서명·직인**을 누락 없이 정확하게 OCR 변환(전사)하세요.
2) 이어서 아래 여수엑스포관리(주) 발주 안전보건 서류 기준에 따라 이 문서가 실제로 적절하게 작성되었는지 엄격하고 객관적으로 검증하세요.

[검증 대상 서류 정보]
- 서류명: ${params.docTitle}
- 발주 단계: ${params.stageLabel}
- 작성 주체: ${params.owner}
- 제출·확인 기한: ${params.deadline}
- 계약 유형: ${params.contractLabel}
- 포함 위험 작업: ${params.hazardLabels}
- 발주 건명(작업명): ${params.workTitle || '미입력'}
- 첨부 파일명: ${params.fileName} (총 ${params.totalPages}페이지 중 ${params.analyzedPages}페이지 분석)

[관련 법적 근거]
- ${params.legalBasis}
- 법령 요약: ${params.legalSummary}

[필수 핵심 검토 포인트]
${reviewPointsFormatted}

[미비 시 법적 리스크]
- ${params.nonComplianceRisk}

[여수엑스포관리(주) 현장 실무 기준]
- ${params.fieldTip}
${textLayerBlock}
[검증 원칙]
1. 수기(손글씨)로 작성된 칸은 문맥과 안전보건 용어(예: 관리감독자, 작업책임자, TBM, 보호구, 밀폐공간, 화기, 감전, 추락, 여수엑스포관리 등)를 참고해 최대한 정확히 OCR 판독하되, 도저히 판독 불가한 글자는 "[판독불가]"로 정직하게 표기하고 절대 내용을 지어내지 마세요.
2. 첨부된 파일이 "${params.docTitle}"와 전혀 무관한 다른 서류이거나 빈 양식(기입 내용 없음)이면 반드시 documentTypeMatch=false, verdict="inappropriate"로 판정하세요.
3. 필수 핵심 검토 포인트 3가지 + 문서 작성일자·수급업체/작성자 서명(날인) 여부 + 현장 적용 구체성(단순 복붙·공란 여부)을 criteriaChecks 항목으로 각각 평가하세요.
4. 모든 출력은 한국어로 명확하고 실무적으로 작성하세요.`;
}

export async function verifySafetyDocument(
  payload: VerifyDocumentRequestPayload
): Promise<DocumentVerificationResult> {
  const docId = typeof payload.docId === 'string' ? payload.docId.trim() : '';
  const safetyDoc = SAFETY_DOCUMENTS.find((d) => d.id === docId);
  if (!safetyDoc) {
    throw new Error('등록되지 않은 안전보건 서류 항목입니다.');
  }

  const fileName =
    typeof payload.fileName === 'string' && payload.fileName.trim()
      ? payload.fileName.trim().slice(0, 180)
      : '첨부문서.pdf';

  const pageImages = Array.isArray(payload.pageImages)
    ? payload.pageImages
        .filter(
          (img) =>
            img &&
            ALLOWED_IMAGE_MIMES.has(img.mimeType) &&
            typeof img.base64Data === 'string' &&
            img.base64Data.length > 0 &&
            img.base64Data.length <= 6 * 1024 * 1024
        )
        .slice(0, MAX_VERIFY_PAGES)
    : [];

  const rawPdfBase64 =
    typeof payload.rawPdfBase64 === 'string' &&
    payload.rawPdfBase64.length > 0 &&
    payload.rawPdfBase64.length <= 13 * 1024 * 1024
      ? payload.rawPdfBase64
      : undefined;

  if (pageImages.length === 0 && !rawPdfBase64) {
    throw new Error('분석할 PDF 또는 페이지 이미지 데이터가 비어 있습니다.');
  }

  const stageMeta = STAGES.find((s) => s.id === safetyDoc.stage);
  const contractLabel =
    CONTRACT_OPTIONS.find((c) => c.id === payload.contractType)?.label ??
    '미지정';
  const hazardLabels =
    Array.isArray(payload.hazards) && payload.hazards.length > 0
      ? payload.hazards
          .map((h) => HAZARD_OPTIONS.find((o) => o.id === h)?.shortLabel ?? h)
          .join(', ')
      : '해당 없음';

  const totalPages = Math.max(
    1,
    Number.isFinite(payload.totalPages)
      ? Math.round(payload.totalPages)
      : pageImages.length || 1
  );
  const analyzedPages = pageImages.length > 0 ? pageImages.length : totalPages;

  const promptText = buildVerificationPrompt({
    docTitle: safetyDoc.title,
    stageLabel: stageMeta?.label ?? safetyDoc.stage,
    owner: safetyDoc.owner,
    deadline: safetyDoc.deadline,
    legalBasis: safetyDoc.legalBasis,
    legalSummary: safetyDoc.legalSummary,
    reviewPoints: safetyDoc.reviewPoints,
    nonComplianceRisk: safetyDoc.nonComplianceRisk,
    fieldTip: safetyDoc.fieldTip,
    contractLabel,
    hazardLabels,
    workTitle: typeof payload.workTitle === 'string' ? payload.workTitle.trim().slice(0, 120) : '',
    fileName,
    extractedPdfText:
      typeof payload.extractedPdfText === 'string'
        ? payload.extractedPdfText.slice(0, 12000)
        : '',
    totalPages,
    analyzedPages,
  });

  const inputBlocks: Array<
    | { type: 'image'; mime_type: string; data: string }
    | { type: 'document'; mime_type: string; data: string }
    | { type: 'text'; text: string }
  > = [];

  if (pageImages.length > 0) {
    for (const img of pageImages) {
      inputBlocks.push({
        type: 'image',
        mime_type: img.mimeType,
        data: img.base64Data,
      });
    }
  } else if (rawPdfBase64) {
    inputBlocks.push({
      type: 'document',
      mime_type: 'application/pdf',
      data: rawPdfBase64,
    });
  }

  inputBlocks.push({
    type: 'text',
    text: promptText,
  });

  const ai = getGeminiClient();

  const requestParams = {
    model: GEMINI_VERIFY_MODEL,
    input: inputBlocks as never,
    system_instruction:
      '당신은 한국 산업안전보건법 및 중대재해처벌법 기준에 따라 도급·용역·건설공사 안전보건 서류의 수기·전산 내용을 정밀 OCR로 판독하고 적정성을 검증하는 감사 전문가입니다. 반드시 지정된 JSON 스키마에 맞춰 사실 기반으로만 응답하세요.',
    generation_config: {
      thinking_level: 'low' as const,
    },
    response_format: {
      type: 'text' as const,
      mime_type: 'application/json' as const,
      schema: VERIFICATION_RESPONSE_SCHEMA,
    },
    store: false,
  };

  let interaction;
  let lastErr: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      interaction = await ai.interactions.create(requestParams);
      lastErr = null;
      break;
    } catch (err) {
      lastErr = err;
      const rawMsg = err instanceof Error ? err.message : String(err);
      if (
        rawMsg.includes('API_KEY_INVALID') ||
        rawMsg.includes('PERMISSION_DENIED') ||
        rawMsg.includes('403') ||
        rawMsg.includes('RESOURCE_EXHAUSTED') ||
        rawMsg.includes('429')
      ) {
        break;
      }
      if (attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 600));
      }
    }
  }

  if (lastErr || !interaction) {
    const rawMsg = lastErr instanceof Error ? lastErr.message : String(lastErr);
    if (
      rawMsg.includes('API_KEY_INVALID') ||
      rawMsg.includes('PERMISSION_DENIED') ||
      rawMsg.includes('403')
    ) {
      throw new Error(
        'Gemini API 인증에 실패했습니다. Settings > Secrets에서 API 키 상태를 확인해 주세요.'
      );
    }
    if (rawMsg.includes('RESOURCE_EXHAUSTED') || rawMsg.includes('429')) {
      throw new Error(
        'AI 검증 요청 한도가 일시적으로 초과되었습니다. 잠시 후 다시 시도해 주세요.'
      );
    }
    throw new Error(
      'AI 서류 검증 서버 호출 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.'
    );
  }

  const outputText = interaction.output_text?.trim();
  if (!outputText) {
    throw new Error(
      'AI 검증 결과를 수신하지 못했습니다. 파일 상태를 확인 후 다시 시도해 주세요.'
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(outputText);
  } catch {
    throw new Error('AI 검증 응답 형식을 해석하지 못했습니다. 다시 시도해 주세요.');
  }

  return normalizeVerificationResponse(parsedJson, {
    docId: safetyDoc.id,
    docTitle: safetyDoc.title,
    fileName,
    totalPages,
    analyzedPages,
    ocrEnhanced: Boolean(payload.ocrEnhanced),
  });
}
