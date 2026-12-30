import { GoogleGenAI } from '@google/genai';
import type {
  GeneratedDocType,
  GeneratedSafetyDocument,
  PtwPermitType,
  SafetyDocInput,
} from '../src/types/safetyDocGen.ts';
import {
  normalizeGeneratedSafetyDocument,
  validateSafetyDocInput,
} from '../src/utils/safetyDocGenHelpers.ts';
import {
  getOfficialPtwChecklistTemplate,
  getPtwPermitMeta,
  PTW_ATTACHMENT_OPTIONS,
} from '../src/utils/ptwTemplates.ts';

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
    title: { type: 'string', description: '문서 제목 (예: 옥상 우레탄 방수 도장작업 위험성평가 실시 보고서)' },
    guidelineReference: {
      type: 'string',
      description: '적용 지침 (고용노동부 고시 사업장 위험성평가에 관한 지침 <붙임 1~3> 공식 양식)',
    },
    inspectionTarget: {
      type: 'string',
      description: '<붙임 1> 유해·위험작업(대상) 요약 (예: 국제관 옥상 우레탄 방수 및 균열 보수)',
    },
    overview: {
      type: 'string',
      description: '평가 대상 작업 및 사전준비 요약 (2문장 이내)',
    },
    rows: {
      type: 'array',
      description: '5~8개의 구체적 현장 유해·위험요인 행 (<붙임 1~3> 연동)',
      items: {
        type: 'object',
        properties: {
          code: {
            type: 'string',
            description: '분류번호 (예: 1-1, 1-2, 1-3)',
          },
          subTask: {
            type: 'string',
            description: '세부작업내용 (예: 옥상 방수재 운반 및 교반, 고소작업대 승강)',
          },
          hazardCategory: {
            type: 'string',
            description:
              '유해위험분류 (기계적 요인, 전기적 요인, 화학(물질)적 요인, 생물학적 요인, 작업특성 요인, 작업환경 요인 중 택1)',
          },
          hazardSubFactor: {
            type: 'string',
            description: '세부요인 (핵심 원인 1구절, 예: 옥상 단부 안전난간 미설치, 전선 피복 손상)',
          },
          hazardFactor: {
            type: 'string',
            description:
              '위험발생 상황 및 결과: 구체적 현장 용어로 작성한 재해 시나리오 및 결과',
          },
          accidentType: {
            type: 'string',
            description:
              '<붙임 1> 사고·질병의 유형 중 하나 (예: 사고 ① 떨어짐, 사고 ② 넘어짐, 사고 ⑦ 끼임, 사고 ⑨ 감전, 사고 ⑪ 화재, 사고 ⑭ 화학물질 누출·접촉, 질병 ② 중독 등)',
          },
          legalBasis: {
            type: 'string',
            description: '관련근거(법적기준) (예: 안전보건규칙 제42조(추락의 방지), 제301조(전기 기계·기구 등의 충전부 방호))',
          },
          currentMeasure: {
            type: 'string',
            description: '현재의 안전보건조치 (현장에서 시행 중인 기본 조치)',
          },
          frequency: {
            type: 'integer',
            description: '개선 전 가능성(빈도): 1(낮음), 2(보통), 3(높음)',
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
            description: '감소대책 적용 후 가능성(빈도) (1~3, 가급적 1~2)',
          },
          afterSeverity: {
            type: 'integer',
            description: '감소대책 적용 후 중대성(강도) (1~3)',
          },
          plannedDate: {
            type: 'string',
            description: '개선예정일 (예: 작업 착수 전 또는 YYYY-MM-DD)',
          },
          manager: {
            type: 'string',
            description: '담당자 역할 (예: 현장소장, 관리감독자, 전기안전관리자, 시설안전부 담당)',
          },
        },
        required: [
          'code',
          'subTask',
          'hazardCategory',
          'hazardSubFactor',
          'hazardFactor',
          'accidentType',
          'legalBasis',
          'currentMeasure',
          'frequency',
          'severity',
          'reductionMeasure',
          'afterFrequency',
          'afterSeverity',
          'plannedDate',
          'manager',
        ],
      },
    },
  },
  required: ['title', 'guidelineReference', 'inspectionTarget', 'overview', 'rows'],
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
    title: {
      type: 'string',
      description: 'TBM 일지 제목 (예: 작업 전 안전점검회의(TBM) 일지)',
    },
    department: {
      type: 'string',
      description: '담당부서명 (예: 시설안전부, 사업운영부 시설관리파트)',
    },
    workSummary: {
      type: 'string',
      description: '당일 작업 공정, 위치, 투입 장비·물질을 반영한 작업 개요 (2~3문장)',
    },
    hazards: {
      type: 'array',
      description: '<첨부1> 2. 위험요인 및 안전활동 5~8개 행',
      items: {
        type: 'object',
        properties: {
          hazard: {
            type: 'string',
            description: '구체적 현장 용어로 기술한 위험요인',
          },
          countermeasure: {
            type: 'string',
            description: '작업 전·중 즉시 실행할 안전활동(예방조치)',
          },
          checker: {
            type: 'string',
            description: '확인(담당) 역할 (예: 작업책임자, 관리감독자, 안전담당자, 화기감시자)',
          },
        },
        required: ['hazard', 'countermeasure', 'checker'],
      },
    },
    educationItems: {
      type: 'array',
      description: '<첨부1> 3. 안전교육 사항 3~5개 행 (구분 / 내용 / 비고)',
      items: {
        type: 'object',
        properties: {
          category: {
            type: 'string',
            description: '교육 구분 (예: 필수 안전수칙, 보호구 착용, 특별안전교육, 비상대응·연락)',
          },
          content: {
            type: 'string',
            description: '현장 근로자에게 전달할 구체적 안전교육 내용',
          },
          remark: {
            type: 'string',
            description: '확인 방법 또는 비고 (예: 전원 복창, 착용 확인, 2인 1조 준수)',
          },
        },
        required: ['category', 'content', 'remark'],
      },
    },
    safetyRules: {
      type: 'array',
      items: { type: 'string' },
      description: '5~7개의 현장 필수 안전수칙 (구체적 행동 기준)',
    },
    ppeItems: {
      type: 'array',
      items: { type: 'string' },
      description: '사용 장비·물질에 맞는 구체적 개인보호구 목록 (규격·종류 명시)',
    },
    qaItems: {
      type: 'array',
      description: 'TBM 현장에서 나올 법한 구체적 질의응답 2~3건',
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
    'department',
    'workSummary',
    'hazards',
    'educationItems',
    'safetyRules',
    'ppeItems',
    'qaItems',
    'attendeeRoles',
  ],
};

const PTW_PERMIT_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: '안전작업허가서 문서 제목' },
    deviceNo: {
      type: 'string',
      description: '장치번호 또는 제어실 차단기 번호 (해당 시 추정 기재, 없으면 빈 문자열)',
    },
    deviceName: {
      type: 'string',
      description: '대상 장치명 또는 전기차단이 요구되는 기기명',
    },
    workArea: {
      type: 'string',
      description: '구체적 작업지역(장소)',
    },
    workOverview: {
      type: 'string',
      description: '허가 대상 작업의 공정, 범위, 핵심 작업내용 요약 (2~3문장)',
    },
    attachments: {
      type: 'array',
      items: { type: 'string' },
      description:
        '필요한 첨부서류 목록 (작업계획서, 소화기목록, 특수작업절차서, 기술자료(도면), 안전장구 목록, 굴착도면 중 선택)',
    },
    hasWorkProcedure: {
      type: 'string',
      enum: ['유', '무'],
      description: '작업절차서 보유 여부',
    },
    hasChangeOrDiff: {
      type: 'string',
      enum: ['유', '무'],
      description: '변화 또는 작업상이 발생 여부',
    },
    relatedHotwork: {
      type: 'boolean',
      description: '화기작업허가 병행 필요 여부',
    },
    relatedGeneral: {
      type: 'boolean',
      description: '일반위험작업허가 병행 필요 여부',
    },
    confinedContactMethod: {
      type: 'string',
      description: '밀폐공간 내부 연락방법 (예: 무전기 채널 1 및 방재실 061-659-2054)',
    },
    requiredCheckIds: {
      type: 'array',
      items: { type: 'string' },
      description: '해당 작업에 반드시 필요한 공식 안전조치 항목의 ID 목록',
    },
    supplementaryTypes: {
      type: 'array',
      items: { type: 'string' },
      description:
        '보충작업허가가 필요한 유형 ID (confined, electrical, excavation, radiation, height, heavy_equipment 중 선택)',
    },
    divingPort: { type: 'string', description: '잠수작업 항명 (잠수작업 시)' },
    divingFacility: { type: 'string', description: '잠수작업 대상시설 (잠수작업 시)' },
    divingDepth: { type: 'string', description: '예상 수심 (예: 5~8m, 잠수작업 시)' },
    divingMethod: {
      type: 'string',
      enum: ['표면공급', '스쿠버'],
      description: '잠수방법 (잠수작업 시)',
    },
    divingEquipment: { type: 'string', description: '투입 잠수장비 목록 (잠수작업 시)' },
    divingHazards: {
      type: 'array',
      description: '잠수작업 전 특이사항(유해·위험요인) 및 재해예방대책 3~5건 (잠수작업 시)',
      items: {
        type: 'object',
        properties: {
          hazard: { type: 'string', description: '특이사항(유해·위험요인)' },
          measure: { type: 'string', description: '구체적 재해예방대책' },
        },
        required: ['hazard', 'measure'],
      },
    },
    specialNotes: {
      type: 'string',
      description:
        '기타 특별사항 / 특별조치 필요사항 (현장 맞춤형 주의·통제사항 2~4가지, 번호 목록 형태)',
    },
  },
  required: [
    'title',
    'workArea',
    'workOverview',
    'requiredCheckIds',
    'specialNotes',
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
    case 'ptw_permit':
      return PTW_PERMIT_SCHEMA;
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

[현장 사진 기반 위험성평가 작성 원칙 — 회사 공식 <붙임 1~3> 양식 준수]
1. 첨부된 현장 사진 ${photos.length}장을 정밀하게 관찰하여, 사진 속에서 **실제로 확인되는 물리적·전기적·화학적·작업환경·보호구 미흡 등 유해·위험요인**을 최우선으로 도출한다.
2. 유해·위험요인(rows)은 반드시 **5~8개 (권장 6~7개)**로 작성한다. 각 행마다 <붙임 2> 공식 14열 항목(분류번호 code 1-1~, 세부작업내용 subTask, 유해위험분류 hazardCategory, 세부요인 hazardSubFactor, 위험발생 상황 및 결과 hazardFactor, 관련근거 legalBasis, 현재 안전보건조치 currentMeasure, 가능성·중대성, 감소대책, 개선후 가능성·중대성, 개선예정일, 담당자)과 <붙임 1> 사고·질병의 유형(accidentType)을 모두 채운다. 사진에서 직접 관찰된 위험요인은 hazardFactor 앞에 \`[사진 1]\`, \`[사진 2]\` 등을 명시한다.
3. photoFindings 배열에는 첨부된 사진 순서대로 각 사진에서 확인된 핵심 위험요인 관찰 소견을 1문장씩 작성한다(총 ${photos.length}개).
4. detectedContext에는 사진과 입력 정보를 종합해 업종, 작업명, 작업 장소, 사용 장비·물질을 구체적으로 채워 넣는다.
5. 3×3 가능성(빈도)·중대성(강도) 기준:
   · 가능성(빈도): 1(거의 없음), 2(가끔 발생), 3(빈번·높음)
   · 중대성(강도): 1(경미·아차사고), 2(휴업재해), 3(사망·중대재해)
   · 위험성 = 가능성 × 중대성 (위험성 4 이상 항목은 <붙임 3> 감소대책 실행 보고서 자동 작성 대상)
6. "주의해서 작업한다", "안전수칙을 준수한다" 같은 뻔한 일반론은 절대 금지한다. 구체적 공학적·관리적 조치(장비명·규격·설치 위치·절차)를 감소대책에 작성한다.
7. 모든 내용은 한국어 실무 문체로 간결하고 명확하게 작성한다.`;
  }

  const baseContext = `[현장 입력 정보]
- 담당부서: ${input.department || '시설안전부'}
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

[문서 종류: 회사 공식 <붙임 1~3> 위험성평가 양식 (고용노동부 「사업장 위험성평가에 관한 지침」 준수)]
- <붙임 1> 유해·위험요인 파악 조사표(순회점검), <붙임 2> 위험성평가 실시 보고서 양식(14항목), <붙임 3> 감소대책 실행 보고서(위험성 4이상 작성)에 연동되도록 모든 필드를 빠짐없이 작성한다.
- 각 행 필수 항목:
  · code: '1-1', '1-2', ... 순번
  · subTask: 세부작업내용 (공정 단계별 구분)
  · hazardCategory: '기계적 요인', '전기적 요인', '화학(물질)적 요인', '생물학적 요인', '작업특성 요인', '작업환경 요인' 중 선택
  · hazardSubFactor: 핵심 세부요인 1구절
  · hazardFactor: 위험발생 상황 및 결과 (구체적 재해 시나리오)
  · accidentType: <붙임 1> 공식 사고·질병 유형 중 정확히 1개 선택 (사고 ① 떨어짐, ② 넘어짐, ③ 깔림, ④ 부딪힘, ⑤ 맞음, ⑥ 무너짐, ⑦ 끼임, ⑧ 절단·베임·찔림, ⑨ 감전, ⑩ 폭발·파열, ⑪ 화재, ⑫ 불균형 및 무리한 동작, ⑬ 이상온도·물체접촉, ⑭ 화학물질 누출·접촉, ⑮ 기타 / 질병 ① 진폐, ② 중독, ③ 난청, ④ 요통, ⑤ 기타)
  · legalBasis: 관련근거(법적기준) (예: 안전보건규칙 제42조(추락의 방지), 제301조 등 실제 조문)
  · plannedDate: '작업 착수 전' 또는 '${input.date}'
  · manager: 현장 실행 담당자 역할 (예: 관리감독자, 작업책임자, 시설안전부 담당)
- 3×3 가능성(빈도)·중대성(강도) 기준:
  · 가능성(빈도): 1(거의 없음), 2(가끔 발생), 3(빈번·높음)
  · 중대성(강도): 1(경미·아차사고), 2(휴업재해), 3(사망·중대재해)
  · 위험성 = 가능성 × 중대성 (위험성 4 이상 항목은 <붙임 3> 감소대책 실행 보고서 작성 대상이므로 핵심 고위험 항목 2~4건은 4~9점으로 현실적으로 추정한다)
- 감소대책은 제거·대체 → 공학적 대책 → 관리적 대책 → 개인보호구 순으로 구체화하고, 개선 후 위험성(afterFrequency × afterSeverity)은 허용 가능 수준(1~3)으로 낮춘다.`;
  }

  if (input.docType === 'tbm_log') {
    return `${baseContext}

[문서 종류: <첨부1> 작업 전 안전점검회의(TBM) 일지 — 회사 개정 공식 양식]
공식 양식 구성에 정확히 맞춰 아래 항목을 모두 충실히 작성한다:
1) 담당부서(department) 및 작업 개요(workSummary): 당일 작업 순서, 장소 특성, 투입 장비·물질 요약
2) 2. 위험요인 및 안전활동 (hazards): 5~8개의 구체적 현장 위험요인(hazard), 즉각 실행할 안전활동(countermeasure), 그리고 각 항목의 현장 확인 담당자 역할(checker: 예: 작업책임자, 관리감독자, 안전담당자, 화기감시자)
3) 3. 안전교육 사항 (educationItems): 공식 표 [구분 | 내용 | 비고]에 들어갈 3~5건의 교육 항목
   - 구분 예시: '필수 안전수칙', '개인보호구 착용', '위험작업 특별교육', '비상대응·연락(방재실 061-659-2054)'
   - 내용은 입력된 작업·장비·물질에 특화된 구체적 지시사항으로 작성하고, 비고에는 확인 방법(예: 전원 복창, 착용 확인, 2인 1조 준수) 기재
4) 현장 참고자료: safetyRules(5~7개), ppeItems(4~7종), qaItems(2~3건), attendeeRoles(${input.workerCount}명 기준 역할 목록)`;
  }

  if (input.docType === 'ptw_permit') {
    const ptwType: PtwPermitType = input.ptwType ?? 'general';
    const meta = getPtwPermitMeta(ptwType);
    const checklistLines = getOfficialPtwChecklistTemplate(ptwType)
      .map((item) => `  - ${item.id}: ${item.label}`)
      .join('\n');

    return `${baseContext}

[문서 종류: ${meta.attachmentNo} ${meta.formTitle} — 회사 공식 안전작업허가서(PTW)]
- 적용 대상: ${meta.subtitle}
- 이 공식 양식의 안전조치 요구사항 목록(ID와 항목명):
${checklistLines}

[작성 지침]
1. requiredCheckIds: 위 공식 안전조치 목록 중 입력된 작업에 **반드시 필요한 항목의 ID**만 정확히 골라 배열로 반환한다. (특히 '2인 이상 배치, 6개월 미만 근속자 단독 작업 금지' 및 작업 핵심 조치 ID는 반드시 포함)
2. workOverview: 허가 대상 작업의 구체적 공정·작업범위·투입 장비를 2~3문장으로 명료하게 작성한다.
3. deviceName / deviceNo: 대상 설비명·기기명(전기작업의 경우 차단기/분전반명)을 구체화한다.
4. attachments: 일반위험·화기작업의 경우 다음 중 필요한 첨부서류를 선택한다: ${PTW_ATTACHMENT_OPTIONS.join(', ')}
5. supplementaryTypes: 일반위험·화기작업에서 병행이 필요한 보충작업허가가 있으면 confined, electrical, excavation, radiation, height, heavy_equipment 중 선택한다.
6. specialNotes: 해당 작업 현장에서 반드시 지켜야 할 특별 통제·주의사항 2~4가지를 번호 목록(1. ..., 2. ...)으로 구체적으로 작성한다. (전기작업은 잠금장치 열쇠관리·통신수단 확보 외 추가 현장사항 기재)
7. 잠수작업(diving)인 경우 divingPort, divingFacility, divingDepth, divingMethod('표면공급'|'스쿠버'), divingEquipment, divingHazards(특이사항·대책 3~5건)를 반드시 채운다.`;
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
      : '당신은 대한민국 산업안전보건법, KOSHA GUIDE 안전작업허가(PTW) 기준 및 고용노동부 「사업장 위험성평가에 관한 지침」에 정통한 현장 안전관리 기술사입니다. 추상적인 일반론을 배제하고, 입력된 업종·작업·장소·장비·물질에 딱 맞는 구체적인 현장 용어로 안전문서 초안을 지정된 JSON 스키마에 맞춰 작성합니다.',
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
