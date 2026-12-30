import type { ApprovalLineType } from '../utils/approvalLine';

export type GeneratedDocType =
  | 'risk_assessment'
  | 'tbm_log'
  | 'safety_checklist';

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
  hazardFactor: string; // 유해·위험요인
  currentMeasure: string; // 현재 안전조치
  frequency: RiskScoreValue; // 빈도 (1~3)
  severity: RiskScoreValue; // 강도 (1~3)
  reductionMeasure: string; // 감소대책
  afterFrequency: RiskScoreValue; // 개선 후 빈도 (1~3)
  afterSeverity: RiskScoreValue; // 개선 후 강도 (1~3)
}

export interface RiskAssessmentDoc {
  docType: 'risk_assessment';
  assessmentMode?: RiskAssessmentMode;
  title: string;
  guidelineReference: string;
  meta: Omit<
    SafetyDocInput,
    'docType' | 'assessmentMode' | 'photoNote' | 'hazardPhotos'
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
  hazard: string;
  countermeasure: string;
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
  meta: Omit<
    SafetyDocInput,
    'docType' | 'assessmentMode' | 'photoNote' | 'hazardPhotos'
  >;
  workSummary: string; // 작업 개요
  hazards: TbmHazardRow[]; // 주요 위험요인 (5~8개)
  safetyRules: string[]; // 안전수칙
  ppeItems: string[]; // 보호구
  qaItems: TbmQaRow[]; // 질의응답
  attendees: TbmAttendeeRow[]; // 참석자 서명란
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
    'docType' | 'assessmentMode' | 'photoNote' | 'hazardPhotos'
  >;
  inspectionScope: string;
  rows: SafetyChecklistRow[];
  overallNote: string;
  approvalLine?: ApprovalLineType;
  disclaimer: string;
}

export type GeneratedSafetyDocument =
  | RiskAssessmentDoc
  | TbmLogDoc
  | SafetyChecklistDoc;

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
