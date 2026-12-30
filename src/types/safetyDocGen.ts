import type { ApprovalLineType } from '../utils/approvalLine';

export type GeneratedDocType =
  | 'risk_assessment'
  | 'tbm_log'
  | 'safety_checklist'
  | 'ptw_permit';

export type PtwPermitType =
  | 'general'
  | 'hotwork'
  | 'electrical'
  | 'confined'
  | 'height'
  | 'diving';

export type RiskScoreValue = 1 | 2 | 3;

export type RiskGrade = '상' | '중' | '하';

export type ChecklistResultStatus = '적정' | '부적정' | '해당없음';

export type RiskAssessmentMode = 'manual' | 'photo';

export type AllowedHazardImageMime =
  | 'image/jpeg'
  | 'image/png'
  | 'image/webp';

export interface HazardPhotoPayload {
  id: string;
  mimeType: AllowedHazardImageMime;
  base64: string;
  caption?: string;
}

export interface HazardPhotoAttachment {
  id: string;
  dataUrl: string;
  mimeType: AllowedHazardImageMime;
  caption: string;
  finding?: string;
}

export interface SafetyDocInput {
  docType: GeneratedDocType;
  assessmentMode?: RiskAssessmentMode;
  ptwType?: PtwPermitType;
  department?: string; // 담당부서 (TBM / PTW)
  industry: string;
  taskName: string;
  location: string;
  equipmentAndMaterials: string;
  workerCount: number;
  date: string; // YYYY-MM-DD
  photoNote?: string;
  hazardPhotos?: HazardPhotoPayload[];
}

export interface RiskAssessmentRow {
  id: string;
  code?: string; // 분류번호 (예: 1-1, 1-2)
  subTask?: string; // 세부작업내용
  hazardCategory?: string; // 유해위험분류 (예: 기계적 요인, 전기적 요인, 작업환경 등)
  hazardSubFactor?: string; // 세부요인
  hazardFactor: string; // 위험발생 상황 및 결과 (유해·위험요인)
  accidentType?: string; // 붙임1 사고·질병의 유형 (예: ① 떨어짐, ⑨ 감전, ⑪ 화재 등)
  legalBasis?: string; // 관련근거(법적기준)
  currentMeasure: string; // 현재의 안전보건조치
  frequency: RiskScoreValue; // 가능성(빈도) (1~3)
  severity: RiskScoreValue; // 중대성(강도) (1~3)
  reductionMeasure: string; // 위험성 감소대책
  afterFrequency: RiskScoreValue; // 개선 후 가능성(빈도) (1~3)
  afterSeverity: RiskScoreValue; // 개선 후 중대성(강도) (1~3)
  plannedDate?: string; // 개선예정일
  completedDate?: string; // 완료일 (붙임3 개선날짜)
  manager?: string; // 담당자
  beforePhotoDataUrl?: string; // 붙임3 개선 전 사진 (클라이언트 전용, Firestore 저장 제외)
  afterPhotoDataUrl?: string; // 붙임3 개선 후 사진 (클라이언트 전용, Firestore 저장 제외)
}

export interface RiskAssessmentDoc {
  docType: 'risk_assessment';
  assessmentMode?: RiskAssessmentMode;
  title: string;
  guidelineReference: string;
  assessorName?: string; // 붙임1 수행자 성명
  inspectionTarget?: string; // 붙임1 유해·위험작업(대상)
  meta: Omit<
    SafetyDocInput,
    'docType' | 'assessmentMode' | 'photoNote' | 'hazardPhotos' | 'ptwType'
  >;
  overview: string;
  rows: RiskAssessmentRow[];
  photoFindings?: string[];
  attachedPhotos?: HazardPhotoAttachment[];
  approvalLine?: ApprovalLineType;
  disclaimer: string;
}

export interface TbmHazardRow {
  id: string;
  hazard: string; // 위험요인
  countermeasure: string; // 안전활동
  checker?: string; // 확인(담당)
}

export interface TbmEducationRow {
  id: string;
  category: string; // 구분 (안전수칙, 보호구, 비상대응, 특별교육 등)
  content: string; // 내용
  remark: string; // 비고
}

export interface TbmQaRow {
  id: string;
  question: string;
  answer: string;
}

export interface TbmAttendeeRow {
  id: string;
  name: string;
  role: string;
  healthStatus: string;
}

export interface TbmLogDoc {
  docType: 'tbm_log';
  title: string;
  department?: string; // 담당부서 (<첨부1> 1. 작업개요)
  meta: Omit<
    SafetyDocInput,
    'docType' | 'assessmentMode' | 'photoNote' | 'hazardPhotos' | 'ptwType'
  >;
  workSummary: string; // 작업 개요 요약
  hazards: TbmHazardRow[]; // 2. 위험요인 및 안전활동 (확인(담당) 포함)
  educationItems: TbmEducationRow[]; // 3. 안전교육 사항 (구분 / 내용 / 비고)
  safetyRules: string[]; // 현장 참고: 필수 안전수칙
  ppeItems: string[]; // 현장 참고: 착용 보호구
  qaItems: TbmQaRow[]; // 현장 참고: 질의응답
  attendees: TbmAttendeeRow[]; // 현장 참고: 참석자 서명란
  approvalLine?: ApprovalLineType;
  disclaimer: string;
}

export interface SafetyChecklistRow {
  id: string;
  category: string; // 점검 영역
  item: string; // 점검 항목
  standard: string; // 적정 기준
  status: ChecklistResultStatus; // 점검 결과
  actionNote: string; // 조치사항·비고
}

export interface SafetyChecklistDoc {
  docType: 'safety_checklist';
  title: string;
  meta: Omit<
    SafetyDocInput,
    'docType' | 'assessmentMode' | 'photoNote' | 'hazardPhotos' | 'ptwType'
  >;
  inspectionScope: string;
  rows: SafetyChecklistRow[];
  overallNote: string;
  approvalLine?: ApprovalLineType;
  disclaimer: string;
}

export type PtwSupplementaryType =
  | 'confined'
  | 'electrical'
  | 'excavation'
  | 'radiation'
  | 'height'
  | 'heavy_equipment';

export interface PtwChecklistItem {
  id: string;
  group?: string;
  label: string;
  required: boolean; // 필요 □ (또는 해당여부)
  checked: boolean; // 확인 ○ (또는 확인결과)
}

export interface PtwSupplementaryPermit {
  id: PtwSupplementaryType;
  label: string;
  enabled: boolean;
  period: string;
  confirmer: string;
  note: string;
}

export interface PtwGasMeasurementRow {
  id: string;
  substance: string;
  result: string;
  measuredAt: string;
  measurer: string;
  watcher?: string;
}

export interface PtwDivingCrewRow {
  id: string;
  role: string;
  name: string;
  position: string;
  educated: string;
  ppeProvided: string;
  qualified: string;
}

export interface PtwDivingHazardRow {
  id: string;
  hazard: string;
  measure: string;
}

export interface PtwPermitData {
  permitType: PtwPermitType;
  permitNumber: string;
  permitDateTime: string;
  applicantDept: string;
  applicantPosition: string;
  applicantName: string;
  workPeriod: string;

  maintenanceReqNo: string;
  deviceNo: string;
  deviceName: string;
  workArea: string;
  workOverview: string;

  attachments: string[];
  hasWorkProcedure: '유' | '무';
  hasChangeOrDiff: '유' | '무';

  relatedHotwork: boolean;
  relatedGeneral: boolean;
  confinedContactMethod: string;
  confinedSupervisor: string;
  confinedWatcher: string;
  confinedWorkers: string;

  safetyChecks: PtwChecklistItem[];
  supplementaryPermits: PtwSupplementaryPermit[];
  gasMeasurements: PtwGasMeasurementRow[];

  divingPort: string;
  divingFacility: string;
  divingDepth: string;
  divingMethod: '표면공급' | '스쿠버';
  divingEntryExit: string;
  divingEquipment: string;
  divingStartTime: string;
  divingEndTime: string;
  divingDuration: string;
  divingWeather: string;
  divingSeaState: string;
  divingScubaCo: string;
  divingScubaO2: string;
  divingCrew: PtwDivingCrewRow[];
  divingHazards: PtwDivingHazardRow[];
  divingCrewNote: string;

  specialNotes: string;
  completionTime: string;
  completionWitness: string;
  completionWorker: string;
  restorationState: string;
  powerRestoreRequester: string;
  powerRestoreTime: string;

  safetyDeptManager: string;
  safetyWitness: string;
  confirmBefore: boolean;
  confirmDuring: boolean;
  confirmAfter: boolean;

  approverDept: string;
  approverPosition: string;
  approverName: string;
  cooperatorDept: string;
  cooperatorPosition: string;
  cooperatorName: string;
  extensionPeriod: string;
}

export interface PtwPermitDoc {
  docType: 'ptw_permit';
  title: string;
  meta: Omit<
    SafetyDocInput,
    'docType' | 'assessmentMode' | 'photoNote' | 'hazardPhotos' | 'ptwType'
  >;
  ptw: PtwPermitData;
  approvalLine?: ApprovalLineType;
  disclaimer: string;
}

export type GeneratedSafetyDocument =
  | RiskAssessmentDoc
  | TbmLogDoc
  | SafetyChecklistDoc
  | PtwPermitDoc;

export interface SavedSafetyDocumentRecord {
  id: string;
  ownerUid: string;
  docType: GeneratedDocType;
  assessmentMode: RiskAssessmentMode;
  title: string;
  industry: string;
  taskName: string;
  location: string;
  workDate: string;
  workerCount: number;
  approvalLine: ApprovalLineType;
  document: GeneratedSafetyDocument;
  createdAt: string;
  updatedAt: string;
}
