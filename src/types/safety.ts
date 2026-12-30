export type ContractType = 'service' | 'maintenance' | 'construction';

export type HazardType =
  | 'none'
  | 'hotwork'
  | 'electrical'
  | 'confined'
  | 'height'
  | 'diving';

export type StageId = 'pre_contract' | 'pre_work' | 'during_work';

export type DocumentOwner = '발주부서' | '수급업체' | '발주부서·수급업체 합동';

export type RequirementLevel = 'mandatory' | 'conditional';

export type TabId =
  | 'diagnosis'
  | 'all_docs'
  | 'my_checklists'
  | 'emergency_faq'
  | 'forms'
  | 'iso45001'
  | 'safety_doc_gen'
  | 'safety_intel'
  | 'admin_users';

export type Iso45001Level = 'law' | 'regulation' | 'manual' | 'procedure' | 'guide';

export interface Iso45001Document {
  id: string;
  docCode: string;
  title: string;
  level: Iso45001Level;
  revision: string;
  revisedDate: string;
  fileType: 'PDF' | 'LAW_API';
  pageCount?: number;
  fileUrl?: string;
  downloadFileName?: string;
  description: string;
  highlights: string[];
  keywords: string[];
}

export interface FormTemplate {
  id: string;
  title: string;
  stage: StageId;
  fileType: 'PDF' | 'HWP' | 'DOCX' | 'XLSX';
  pageCount?: number;
  fileUrl: string;
  downloadFileName: string;
  description: string;
  includedForms: string[];
  relatedDocIds: string[];
  updatedDate: string;
  keywords: string[];
}

export interface SafetyDocument {
  id: string;
  title: string;
  shortTitle: string;
  stage: StageId;
  owner: DocumentOwner;
  deadline: string;
  legalBasis: string;
  legalSummary: string;
  /** Contract types where this document is always required regardless of hazards */
  mandatoryForContracts: ContractType[];
  /** Contract types where this document is recommended/conditional (e.g. depends on threshold) */
  conditionalForContracts?: ContractType[];
  /** Hazard types that trigger this document as required */
  requiredForHazards: Exclude<HazardType, 'none'>[];
  /** Reason shown when matched via specific hazard or contract */
  triggerNote: string;
  /** 3 concise review points for the Yeosu Expo contract manager */
  reviewPoints: [string, string, string];
  /** Legal and operational risks if missing or incomplete */
  nonComplianceRisk: string;
  /** Practical tip for Yeosu Expo staff */
  fieldTip: string;
  /** Search keywords */
  keywords: string[];
}

export interface MatchedDocument {
  document: SafetyDocument;
  level: RequirementLevel;
  matchedReason: string;
}

export interface OrderChecklist {
  id: string;
  title: string;
  vendorName: string;
  department: string;
  contractType: ContractType;
  hazards: HazardType[];
  checkedDocIds: string[];
  memo: string;
  createdAt: string;
  updatedAt: string;
}

export interface StageProgress {
  stage: StageId;
  checked: number;
  total: number;
  percentage: number;
}

export interface ChecklistProgress {
  checkedCount: number;
  totalCount: number;
  percentage: number;
  byStage: Record<StageId, StageProgress>;
}

export interface FaqItem {
  id: string;
  category: '계약·적격평가' | '현장작업·PTW' | '중대재해·법적책임' | '안전보건관리비';
  question: string;
  answer: string;
  relatedLaw: string;
}

export interface EmergencyContact {
  id: string;
  name: string;
  role: string;
  phone: string;
  phones?: string[];
  category: 'internal' | 'ygpa' | 'external';
  hours: string;
  note: string;
}
