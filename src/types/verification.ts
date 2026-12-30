import type { ContractType, HazardType } from './safety';

export type VerificationVerdict =
  | 'appropriate'
  | 'needs_revision'
  | 'inappropriate';

export type DocumentInputStyle = 'handwritten' | 'printed' | 'mixed';

export type OcrConfidence = 'high' | 'medium' | 'low';

export type CriterionStatus = 'pass' | 'warning' | 'fail';

export interface CriterionCheckItem {
  criterion: string;
  status: CriterionStatus;
  evidence: string;
  recommendation: string;
}

export interface OcrPageSummary {
  pageNumber: number;
  extractedText: string;
  readabilityNote: string;
}

export interface DocumentVerificationResult {
  docId: string;
  docTitle: string;
  fileName: string;
  verifiedAt: string;
  totalPages: number;
  analyzedPages: number;
  ocrEnhanced: boolean;
  verdict: VerificationVerdict;
  score: number;
  documentTypeMatch: boolean;
  detectedDocumentTitle: string;
  inputStyle: DocumentInputStyle;
  ocrConfidence: OcrConfidence;
  summary: string;
  ocrFullText: string;
  pageSummaries: OcrPageSummary[];
  criteriaChecks: CriterionCheckItem[];
  missingItems: string[];
  improvementActions: string[];
}

export interface PreparedPageImage {
  pageNumber: number;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  base64Data: string;
}

export interface VerifyDocumentRequestPayload {
  docId: string;
  fileName: string;
  contractType?: ContractType | null;
  hazards?: HazardType[];
  workTitle?: string;
  ocrEnhanced: boolean;
  totalPages: number;
  extractedPdfText?: string;
  pageImages?: PreparedPageImage[];
  rawPdfBase64?: string;
}
