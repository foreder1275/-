import { GoogleGenAI } from '@google/genai';
import type {
  GeneratedDocType,
  GeneratedSafetyDocument,
  SafetyDocInput,
} from '../src/types/safetyDocGen.ts';
import {
  normalizeGeneratedSafetyDocument,
  validateSafetyDocInput,
} from '../src/utils/safetyDocGenHelpers.ts';

const GEMINI_GEN_MODEL = 'gemini-helium';

let cachedAiClient: GoogleGenAI | null = null;
let cachedApiKey = '';

function getGeminiClient(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error(
      'AI 문서 생성 서버의 Gemini API 키가 설정되지 않았습니다. Settings > Secrets에서 API 키를 확인해 주세요.'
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

const RISK_ASSESSMENT_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: '문서 제목 (예: 옥상 우레탄 방수 도장작업 위험성평가표)' },
    guidelineReference: {
      type: 'string',
      description: '적용 지침 (고용노동부 고시 사업장 위험성평가에 관한 지침 3×3 빈도·강도법)',
    },
    overview: {
      type: 'string',
      description: '평가 대상 작업 및 사전준비 요약 (2문장 이내)',
    },
    rows: {
      type: 'array',
      description: '5~8개의 구체적 현장 유해·위험요인 행',
      items: {
        type: 'object',
        properties: {
          hazardFactor: {
            type: 'string',
            description:
              '구체적 현장 용어로 작성한 유해·위험요인 (작업 공정·장비·물질과 재해형태 명시)',
          },
          currentMeasure: {
            type: 'string',
            description: '현재 현장에서 시행 중인 기본 안전조치',
          },
          frequency: {
            type: 'integer',
            description: '개선 전 발생 가능성(빈도): 1(낮음), 2(보통), 3(높음)',
          },
          severity: {
            type: 'integer',
            description: '개선 전 중대성(강도): 1(경미), 2(휴업재해), 3(중대재해·사망)',
          },
          reductionMeasure: {
            type: 'string',
            description:
              '공학적·관리적·보호구 순으로 구체화한 위험성 감소대책 (구체적 수치·장비·절차 명시)',
          },
          afterFrequency: {
            type: 'integer',
            description: '감소대책 적용 후 빈도 (1~3, 가급적 1~2)',
          },
          afterSeverity: {
            type: 'integer',
            description: '감소대책 적용 후 강도 (1~3)',
          },
        },
        required: [
          'hazardFactor',
          'currentMeasure',
          'frequency',
          'severity',
          'reductionMeasure',
          'afterFrequency',
          'afterSeverity',
        ],
      },
    },
  },
  required: ['title', 'guidelineReference', 'overview', 'rows'],
};

const PHOTO_RISK_ASSESSMENT_SCHEMA = {
  type: 'object',
  properties: {
    ...RISK_ASSESSMENT_SCHEMA.properties,
    detectedContext: {
      type: 'object',
      description: '사진에서 자동 판별한 작업 환경 정보 (사용자 미입력 항목 보완용)',
      properties: {
        industry: { type: 'string', description: '사진에서 추정되는 업종·공종' },
        taskName: { type: 'string', description: '사진 속 현장 작업명 또는 점검 대상' },
        location: { type: 'string', description: '사진에서 보이는 작업 장소·구역 특성' },
        equipmentAndMaterials: {
          type: 'string',
          description: '사진에서 식별되는 장비·공구·설비·유해물질',
        },
      },
      required: ['industry', 'taskName', 'location', 'equipmentAndMaterials'],
    },
    photoFindings: {
      type: 'array',
      items: { type: 'string' },
      description:
        '첨부된 각 사진 순서대로 식별된 핵심 위험 상태 요약 (사진 1장당 1문장, 현장 용어 사용)',
    },
  },
  required: [
    'title',
    'guidelineReference',
    'overview',
    'detectedContext',
    'photoFindings',
    'rows',
  ],
};

const TBM_LOG_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'TBM 일지 제목' },
    workSummary: {
      type: 'string',
      description: '당일 작업 공정, 위치, 투입 장비·물질을 반영한 작업 개요 (2~3문장)',
    },
    hazards: {
      type: 'array',
      description: '5~8개의 구체적 현장 주요 위험요인과 즉각 대응 대책',
      items: {
        type: 'object',
        properties: {
          hazard: {
            type: 'string',
            description: '구체적 현장 용어로 기술한 주요 위험요인',
          },
          countermeasure: {
            type: 'string',
            description: '작업 전·중 즉시 실행할 현장 예방 대책',
          },
        },
        required: ['hazard', 'countermeasure'],
      },
    },
    safetyRules: {
      type: 'array',
      items: { type: 'string' },
      description: '5~7개의 현장 필수 안전수칙 (뻔한 일반론 금지, 구체적 행동 기준)',
    },
    ppeItems: {
      type: 'array',
      items: { type: 'string' },
      description: '사용 장비·물질에 맞는 구체적 개인보호구 목록 (규격·종류 명시)',
    },
    qaItems: {
      type: 'array',
      description: 'TBM 현장에서 나올 법한 구체적 질의응답 3건',
      items: {
        type: 'object',
        properties: {
          question: { type: 'string', description: '근로자 현장 질의 내용' },
          answer: { type: 'string', description: '작업책임자/관리감독자 조치 답변' },
        },
        required: ['question', 'answer'],
      },
    },
    attendeeRoles: {
      type: 'array',
      items: { type: 'string' },
      description: '작업 인원 역할 예시 목록 (예: 작업책임자, 신호수, 작업원 등)',
    },
  },
  required: [
    'title',
    'workSummary',
    'hazards',
    'safetyRules',
    'ppeItems',
    'qaItems',
    'attendeeRoles',
  ],
};

const SAFETY_CHECKLIST_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: '현장 안전점검표 제목' },
    inspectionScope: {
      type: 'string',
      description: '점검 대상 공정, 장비, 유해물질 및 점검 시점 요약',
    },
    rows: {
      type: 'array',
      description: '6~8개의 구체적 현장 점검 항목',
      items: {
        type: 'object',
        properties: {
          category: {
            type: 'string',
            description: '점검 영역 (예: 추락방지, 장비·기계, 유해물질, 전기·화기, 보호구, 비상대응)',
          },
          item: {
            type: 'string',
            description: '현장 용어로 구체화한 점검 항목',
          },
          standard: {
            type: 'string',
            description: '적정 여부를 판정할 수 있는 구체적·측정 가능한 기준',
          },
          status: {
            type: 'string',
            enum: ['적정', '부적정', '해당없음'],
            description: '초안 기본값 (일반적으로 적정)',
          },
          actionNote: {
            type: 'string',
            description: '이상 발견 시 현장 즉시 조치 가이드 또는 확인 포인트',
          },
        },
        required: ['category', 'item', 'standard', 'status', 'actionNote'],
      },
    },
    overallNote: {
      type: 'string',
      description: '점검 종합 소견 및 부적정 발생 시 작업중지·조치 원칙',
    },
  },
  required: ['title', 'inspectionScope', 'rows', 'overallNote'],
};

function getSchemaForDocType(docType: GeneratedDocType, hasPhotos: boolean) {
  switch (docType) {
    case 'risk_assessment':
      return hasPhotos ? PHOTO_RISK_ASSESSMENT_SCHEMA : RISK_ASSESSMENT_SCHEMA;
    case 'tbm_log':
      return TBM_LOG_SCHEMA;
    case 'safety_checklist':
      return SAFETY_CHECKLIST_SCHEMA;
  }
}

function buildGenerationPrompt(input: SafetyDocInput): string {
  const photos = input.hazardPhotos ?? [];
  const hasPhotos = input.docType === 'risk_assessment' && photos.length > 0;

  if (hasPhotos) {
    const captionLines = photos
      .map(
        (p, idx) =>
          `- 사진 ${idx + 1}: ${p.caption ? p.caption : '현장 촬영 사진 (별도 메모 없음)'}`
      )
      .join('\n');

    return `[첨부 현장 위험 사진 정보: 총 ${photos.length}장]
${captionLines}

[사용자 추가 입력 정보 (미입력 항목은 사진에서 직접 판별하여 detectedContext에 작성)]
- 업종: ${input.industry || '(사진에서 자동 판별)'}
- 작업명: ${input.taskName || '(사진에서 자동 판별)'}
- 작업 장소: ${input.location || '(사진에서 자동 판별)'}
- 사용 장비·물질: ${input.equipmentAndMaterials || '(사진에서 자동 판별)'}
- 작업 인원: ${input.workerCount}명
- 작성일: ${input.date}${input.photoNote ? `\n- 현장 담당자 메모: ${input.photoNote}` : ''}

[현장 사진 기반 위험성평가 작성 원칙 — 고용노동부 고시 「사업장 위험성평가에 관한 지침」 준수]
1. 첨부된 현장 사진 ${photos.length}장을 정밀하게 관찰하여, 사진 속에서 **실제로 확인되는 물리적·전기적·화학적·작업환경·보호구 미흡 등 유해·위험요인**을 최우선으로 도출한다.
2. 유해·위험요인(rows)은 반드시 **5~8개 (권장 6~7개)**로 작성한다. 사진에서 직접 관찰된 위험요인은 문장 앞에 \`[사진 1]\`, \`[사진 2]\` 등 해당 사진 번호를 명시하고, 사진 속 구체적 사물·상태(예: 난간 미설치 단부, 바닥 물고임·전선 혼재, 피복 손상 케이블, 가연물 인접 용접 불티, 사다리 아웃트리거 미설치, 개구부 덮개 미고정 등)를 현장 실무 용어로 정확히 기술한다.
3. photoFindings 배열에는 첨부된 사진 순서대로 각 사진에서 확인된 핵심 위험요인 관찰 소견을 1문장씩 작성한다(총 ${photos.length}개).
4. detectedContext에는 사진과 입력 정보를 종합해 업종, 작업명, 작업 장소, 사용 장비·물질을 구체적으로 채워 넣는다. (사용자가 이미 입력한 항목은 그대로 존중한다.)
5. 3×3 빈도·강도 기준:
   · 빈도(가능성): 1(거의 없음), 2(가끔 발생), 3(빈번·높음)
   · 강도(중대성): 1(경미·아차사고), 2(휴업재해), 3(사망·중대재해)
   · 위험성 = 빈도 × 강도 (6~9: 상 / 3~4: 중 / 1~2: 하)
6. "주의해서 작업한다", "안전수칙을 준수한다", "보호구를 철저히 착용한다" 같은 뻔한 일반론은 절대 금지한다. 사진 속 위험을 실제로 제거·저감할 수 있는 구체적 공학적·관리적 조치(장비명·규격·설치 위치·절차)를 감소대책에 작성하고, 개선 후 위험성(afterFrequency, afterSeverity)을 허용 가능 수준(1~3)으로 산정한다.
7. 모든 내용은 한국어 실무 문체로 간결하고 명확하게 작성한다.`;
  }

  const baseContext = `[현장 입력 정보]
- 업종: ${input.industry}
- 작업명: ${input.taskName}
- 작업 장소: ${input.location}
- 사용 장비·물질: ${input.equipmentAndMaterials}
- 작업 인원: ${input.workerCount}명
- 작성일: ${input.date}

[공통 작성 원칙 — 반드시 준수]
1. 유해·위험요인 및 점검 항목은 반드시 **6~7개 (최소 5개, 최대 8개)**로 작성한다.
2. 입력된 업종·작업명·작업 장소·사용 장비·물질에서 실제로 발생하는 재해 시나리오를 **구체적인 현장 실무 용어**로 작성한다.
   (예: 안전대 2중 걸이, 아웃트리거 지반 침하 방지 받침목, 누전차단기(ELB) 30mA 동작시험, LOTO 잠금·표지, 복합가스농도(O₂·H₂S·CO·LEL) 측정, 유기용제 방독마스크 정화통, 용접 불티 비산방지포, 분전반 활선접근경보 등)
3. "안전수칙을 준수한다", "주의해서 작업한다", "보호구를 철저히 착용한다", "안전교육을 실시한다" 같은 뻔하고 추상적인 일반론은 절대 금지한다. 반드시 어떤 장비·부위·수치·절차를 어떻게 조치하는지 구체적으로 명시한다.
4. 모든 내용은 한국어 실무 문체로 간결하고 명확하게 작성한다.`;

  if (input.docType === 'risk_assessment') {
    return `${baseContext}

[문서 종류: 위험성평가표 — 고용노동부 고시 「사업장 위험성평가에 관한 지침」 준수]
- 절차 기준: 사전준비 → 유해·위험요인 파악 → 위험성 추정·결정(빈도×강도 3×3법) → 위험성 감소대책 수립·실행 → 기록·공유
- 3×3 빈도·강도 기준:
  · 빈도(가능성): 1(거의 없음), 2(가끔 발생), 3(빈번·높음)
  · 강도(중대성): 1(경미·아차사고), 2(휴업재해), 3(사망·중대재해)
  · 위험성 = 빈도 × 강도 (6~9: 상 / 3~4: 중 / 1~2: 하)
- 각 행마다 개선 전 위험성(빈도·강도)을 현실적으로 부여하되, 추락·감전·질식·화재·협착 등 중대재해 위험요인은 강도 3을 적극 반영한다.
- 감소대책은 위험요인 제거·대체 → 공학적 대책 → 관리적 대책 → 개인보호구 순으로 구체적으로 제시하고, 개선 후 빈도·강도(afterFrequency, afterSeverity)는 개선 전 위험성보다 낮아져 허용 가능 수준(1~3)이 되도록 설정한다.`;
  }

  if (input.docType === 'tbm_log') {
    return `${baseContext}

[문서 종류: TBM(작업 전 안전점검회의) 일지]
- 필수 구성 6개 항목을 모두 알차게 작성한다:
  1) 작업 개요 (workSummary): 당일 작업 순서, 장소 특성, 투입 장비·물질과 핵심 주의사항 요약
  2) 주요 위험요인 (hazards): 6~7개의 구체적 현장 위험요인 + 즉각 실행 대책
  3) 안전수칙 (safetyRules): 작업 투입 전·중 근로자가 복창할 구체적 행동 수칙 5~7개
  4) 보호구 (ppeItems): 이 작업의 장비·물질에 꼭 맞는 구체적 개인보호구 4~7종 (종류·규격 명시)
  5) 질의응답 (qaItems): 현장 근로자가 작업 전 실제로 물어볼 만한 구체적 질문과 관리감독자의 명확한 답변 3건
  6) 참석자 역할 예시 (attendeeRoles): 작업 인원 ${input.workerCount}명에 맞춘 현장 역할 목록 (예: 작업책임자, 안전담당자, 신호수/화기감시자, 작업원 등)`;
  }

  return `${baseContext}

[문서 종류: 현장 안전점검표]
- 입력된 작업과 사용 장비·물질에 특화된 **6~8개**의 구체적 점검 항목을 작성한다.
- 각 항목은 점검 영역(category), 구체적 점검 항목(item), 현장에서 눈·계측기로 즉시 적정 여부를 확인할 수 있는 점검 기준(standard), 기본 점검 결과(status: "적정"), 부적정 시 즉시 조치 가이드(actionNote)를 포함한다.
- 형식적 문구 대신 실제 현장에서 바로 체크할 수 있는 측정값·장비 상태·방호조치 기준으로 작성한다.`;
}

export async function generateSafetyDocumentDraft(
  rawInput: Partial<SafetyDocInput>
): Promise<GeneratedSafetyDocument> {
  const validated = validateSafetyDocInput(rawInput);
  if (!validated.ok) {
    throw new Error(validated.error);
  }
  const input = validated.sanitized;

  const ai = getGeminiClient();
  const photos = input.hazardPhotos ?? [];
  const hasPhotos = input.docType === 'risk_assessment' && photos.length > 0;
  const prompt = buildGenerationPrompt(input);
  const schema = getSchemaForDocType(input.docType, hasPhotos);

  const interactionInput = hasPhotos
    ? [
        ...photos.map((photo) => ({
          type: 'image' as const,
          mime_type: photo.mimeType,
          data: photo.base64,
        })),
        {
          type: 'text' as const,
          text: prompt,
        },
      ]
    : prompt;

  const requestParams = {
    model: GEMINI_GEN_MODEL,
    input: interactionInput,
    system_instruction: hasPhotos
      ? '당신은 대한민국 산업안전보건법 및 고용노동부 「사업장 위험성평가에 관한 지침」에 정통한 현장 안전관리 기술사입니다. 첨부된 현장 사진을 세밀히 판독하여 사진에서 실제로 확인되는 유해·위험요인을 구체적인 현장 용어로 진단하고, 3×3 위험성평가표 초안을 지정된 JSON 스키마에 맞춰 작성합니다.'
      : '당신은 대한민국 산업안전보건법 및 고용노동부 「사업장 위험성평가에 관한 지침」에 정통한 현장 안전관리 기술사입니다. 추상적인 일반론을 배제하고, 입력된 업종·작업·장소·장비·물질에 딱 맞는 구체적인 현장 용어로 안전문서 초안을 지정된 JSON 스키마에 맞춰 작성합니다.',
    generation_config: {
      thinking_level: 'low' as const,
    },
    response_format: {
      type: 'text' as const,
      mime_type: 'application/json' as const,
      schema,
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
        'AI 문서 생성 요청 한도가 일시적으로 초과되었습니다. 잠시 후 다시 시도해 주세요.'
      );
    }
    throw new Error(
      'AI 안전문서 초안 생성 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.'
    );
  }

  const outputText = interaction.output_text?.trim();
  if (!outputText) {
    throw new Error(
      'AI 문서 생성 결과를 수신하지 못했습니다. 다시 시도해 주세요.'
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(outputText);
  } catch {
    throw new Error(
      '생성된 문서 형식을 해석하지 못했습니다. 다시 생성해 주세요.'
    );
  }

  return normalizeGeneratedSafetyDocument(parsed, input);
}
