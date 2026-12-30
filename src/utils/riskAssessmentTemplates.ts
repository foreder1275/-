import type {
  RiskAssessmentDoc,
  RiskAssessmentRow,
  SafetyDocInput,
} from '../types/safetyDocGen.ts';
import type { ApprovalLineType } from './approvalLine.ts';

export const OFFICIAL_RISK_ASSESSMENT_PDF_URL =
  '/assets/aistudio/_________b3d39668.pdf';

/**
 * Exact 15 Accident Types from <붙임 1> 유해·위험요인 파악 조사표
 */
export const OFFICIAL_ACCIDENT_TYPES = [
  '① 떨어짐',
  '② 넘어짐',
  '③ 깔림',
  '④ 부딪힘',
  '⑤ 맞음',
  '⑥ 무너짐',
  '⑦ 끼임',
  '⑧ 절단·베임·찔림',
  '⑨ 감전',
  '⑩ 폭발·파열',
  '⑪ 화재',
  '⑫ 불균형 및 무리한 동작',
  '⑬ 이상온도·물체접촉',
  '⑭ 화학물질 누출·접촉',
  '⑮ 기타',
] as const;

/**
 * Exact 5 Disease Types from <붙임 1> 유해·위험요인 파악 조사표
 */
export const OFFICIAL_DISEASE_TYPES = [
  '① 진폐',
  '② 중독',
  '③ 난청',
  '④ 요통',
  '⑤ 기타',
] as const;

export const OFFICIAL_ACCIDENT_AND_DISEASE_OPTIONS: string[] = [
  ...OFFICIAL_ACCIDENT_TYPES.map((t) => `사고 ${t}`),
  ...OFFICIAL_DISEASE_TYPES.map((t) => `질병 ${t}`),
];

export const OFFICIAL_HAZARD_CATEGORIES = [
  '기계적 요인',
  '전기적 요인',
  '화학(물질)적 요인',
  '생물학적 요인',
  '작업특성 요인',
  '작업환경 요인',
] as const;

export const HIGH_RISK_ACTION_THRESHOLD = 4;

/**
 * Returns rows requiring <붙임 3> 감소대책 실행 보고서 (위험성 = 가능성 × 중대성 >= 4)
 */
export function getHighRiskActionRows(
  rows: RiskAssessmentRow[]
): RiskAssessmentRow[] {
  return rows.filter((row) => row.frequency * row.severity >= HIGH_RISK_ACTION_THRESHOLD);
}

/**
 * Infers the most likely <붙임 1> accident/disease type from Korean hazard text
 * when older saved records or minimal AI output omit `accidentType`.
 */
export function inferAccidentOrDiseaseType(text: string): string {
  const s = text || '';
  if (/소음|난청/.test(s)) return '질병 ③ 난청';
  if (/분진|진폐/.test(s)) return '질병 ① 진폐';
  if (/화재|불티|용접|착화|인화/.test(s)) return '사고 ⑪ 화재';
  if (/폭발|파열|압력|가스\s*폭발/.test(s)) return '사고 ⑩ 폭발·파열';
  if (/감전|누전|충전부|전기|활선|아크/.test(s)) return '사고 ⑨ 감전';
  if (/화학|유기용제|신나|질식|황화수소|유해가스|산소결핍|누출/.test(s)) {
    return '사고 ⑭ 화학물질 누출·접촉';
  }
  if (/추락|떨어|고소작업|고소차|개구부|사다리|비계|난간/.test(s)) return '사고 ① 떨어짐';
  if (/전도|넘어|미끄|걸려/.test(s)) return '사고 ② 넘어짐';
  if (/깔림|전복|무너지|낙반/.test(s)) return '사고 ③ 깔림';
  if (/부딪|충돌/.test(s)) return '사고 ④ 부딪힘';
  if (/낙하|비래|맞음|비산/.test(s)) return '사고 ⑤ 맞음';
  if (/붕괴|무너짐|도괴/.test(s)) return '사고 ⑥ 무너짐';
  if (/끼임|협착|말림|회전체/.test(s)) return '사고 ⑦ 끼임';
  if (/절단|베임|찔림|그라인더|칼날|날카/.test(s)) return '사고 ⑧ 절단·베임·찔림';
  if (/근골격|무리한|요통|중량물/.test(s)) return '사고 ⑫ 불균형 및 무리한 동작';
  if (/화상|고온|저온|열사|온열/.test(s)) return '사고 ⑬ 이상온도·물체접촉';
  return '사고 ⑮ 기타';
}

/**
 * Infers a clean <붙임 2> 유해위험분류 from hazard text if missing.
 */
export function inferHazardCategory(text: string): string {
  const s = text || '';
  if (/감전|누전|전기|차단기|분전반|활선/.test(s)) return '전기적 요인';
  if (/화학|유기용제|신나|가스|황화수소|산소결핍|화재|불티|폭발|분진/.test(s)) {
    return '화학(물질)적 요인';
  }
  if (/기계|그라인더|회전|끼임|협착|크레인|고소작업대|펌프|밸브/.test(s)) {
    return '기계적 요인';
  }
  if (/추락|고소작업|조명|소음|온열|기상|파도|밀폐|미끄/.test(s)) {
    return '작업환경 요인';
  }
  return '작업특성 요인';
}

/**
 * Hydrates a RiskAssessmentRow with sensible defaults for <붙임 1~3> fields
 * while preserving backward compatibility with legacy rows.
 */
export function hydrateOfficialRiskRow(
  row: RiskAssessmentRow,
  index: number,
  defaultTaskName: string,
  defaultDate: string
): RiskAssessmentRow {
  const combinedText = `${row.subTask ?? ''} ${row.hazardSubFactor ?? ''} ${row.hazardFactor}`;
  return {
    ...row,
    code: row.code?.trim() || `1-${index + 1}`,
    subTask: row.subTask?.trim() || defaultTaskName || `세부작업 ${index + 1}`,
    hazardCategory: row.hazardCategory?.trim() || inferHazardCategory(combinedText),
    hazardSubFactor:
      row.hazardSubFactor?.trim() ||
      row.hazardFactor.slice(0, 28).trim() ||
      '현장 위험요인',
    accidentType: row.accidentType?.trim() || inferAccidentOrDiseaseType(combinedText),
    legalBasis: row.legalBasis?.trim() || '산업안전보건기준에 관한 규칙',
    plannedDate: row.plannedDate?.trim() || defaultDate,
    completedDate: row.completedDate?.trim() || '',
    manager: row.manager?.trim() || '현장담당자',
  };
}

/**
 * Creates a ready-to-edit blank official <붙임 1~3> risk assessment document
 * without calling AI.
 */
export function createBlankRiskAssessmentDoc(
  input: SafetyDocInput,
  options: {
    assessorName?: string;
    approvalLine?: ApprovalLineType;
    disclaimer: string;
  }
): RiskAssessmentDoc {
  const taskName = input.taskName.trim() || '현장 작업 공정';
  const location = input.location.trim() || '여수세계박람회장';
  const industry = input.industry.trim() || '시설유지보수·관리';
  const equipment = input.equipmentAndMaterials.trim() || '일반 공구 및 보호구';
  const department = input.department?.trim() || '시설안전부';

  const starterRows: RiskAssessmentRow[] = [
    {
      id: 'ra-1',
      code: '1-1',
      subTask: `${taskName} 사전 준비 및 구역 통제`,
      hazardCategory: '작업환경 요인',
      hazardSubFactor: '작업구역 출입통제 및 안전표지 미비',
      hazardFactor: '',
      accidentType: '사고 ④ 부딪힘',
      legalBasis: '안전보건규칙 제38조',
      currentMeasure: '',
      frequency: 2,
      severity: 2,
      reductionMeasure: '',
      afterFrequency: 1,
      afterSeverity: 2,
      plannedDate: input.date,
      completedDate: '',
      manager: options.assessorName || '현장담당자',
    },
    {
      id: 'ra-2',
      code: '1-2',
      subTask: `${taskName} 본 작업 수행`,
      hazardCategory: '기계적 요인',
      hazardSubFactor: '장비·공구 취급 및 작업자 안전조치',
      hazardFactor: '',
      accidentType: '사고 ① 떨어짐',
      legalBasis: '안전보건규칙 제42조',
      currentMeasure: '',
      frequency: 2,
      severity: 3,
      reductionMeasure: '',
      afterFrequency: 1,
      afterSeverity: 2,
      plannedDate: input.date,
      completedDate: '',
      manager: options.assessorName || '현장담당자',
    },
    {
      id: 'ra-3',
      code: '1-3',
      subTask: `${taskName} 정리 및 복구`,
      hazardCategory: '작업특성 요인',
      hazardSubFactor: '작업 완료 후 잔여 위험물 정리 미흡',
      hazardFactor: '',
      accidentType: '사고 ② 넘어짐',
      legalBasis: '안전보건규칙 제3조',
      currentMeasure: '',
      frequency: 1,
      severity: 2,
      reductionMeasure: '',
      afterFrequency: 1,
      afterSeverity: 1,
      plannedDate: input.date,
      completedDate: '',
      manager: options.assessorName || '현장담당자',
    },
  ];

  return {
    docType: 'risk_assessment',
    assessmentMode: 'manual',
    title: `${taskName} 위험성평가 실시 보고서`,
    guidelineReference:
      '고용노동부 고시 「사업장 위험성평가에 관한 지침」 (<붙임 1~3> 공식 양식)',
    assessorName: options.assessorName?.trim() || '',
    inspectionTarget: `${location} — ${taskName}`,
    meta: {
      department,
      industry,
      taskName,
      location,
      equipmentAndMaterials: equipment,
      workerCount: input.workerCount,
      date: input.date,
    },
    overview: `${location}에서 수행하는 ${taskName} 공정에 대해 순회점검(<붙임 1>), 위험성평가 실시 보고서(<붙임 2>), 위험성 4 이상 감소대책 실행 보고서(<붙임 3>)를 작성합니다.`,
    rows: starterRows,
    approvalLine: options.approvalLine ?? 'three_step',
    disclaimer: options.disclaimer,
  };
}
