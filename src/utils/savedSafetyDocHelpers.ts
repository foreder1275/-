import { DEFAULT_APPROVAL_LINE, normalizeApprovalLine, type ApprovalLineType } from './approvalLine';
import type {
  ChecklistResultStatus,
  GeneratedDocType,
  GeneratedSafetyDocument,
  RiskAssessmentDoc,
  RiskAssessmentMode,
  RiskAssessmentRow,
  RiskScoreValue,
  SafetyChecklistDoc,
  SafetyChecklistRow,
  SavedSafetyDocumentRecord,
  TbmAttendeeRow,
  TbmHazardRow,
  TbmLogDoc,
  TbmQaRow,
} from '../types/safetyDocGen';

export const SAFETY_DOC_LIMITS = {
  title: 150,
  guidelineReference: 200,
  industry: 80,
  taskName: 120,
  location: 120,
  equipmentAndMaterials: 300,
  summaryText: 2000,
  overallNote: 1000,
  disclaimer: 200,
  maxPhotoFindings: 12,
  photoFindingLength: 300,
  maxRiskRows: 30,
  maxTbmHazards: 20,
  maxSafetyRules: 20,
  safetyRuleLength: 300,
  maxPpeItems: 20,
  ppeItemLength: 120,
  maxQaItems: 20,
  maxAttendees: 50,
  maxChecklistRows: 40,
  maxCellText: 500,
} as const;

export const DEFAULT_AI_DISCLAIMER =
  'AI 작성 초안입니다. 현장 확인 후 사용하세요.';

export interface FirestoreSafetyDocPayload {
  id: string;
  ownerUid: string;
  docType: GeneratedDocType;
  assessmentMode: RiskAssessmentMode;
  title: string;
  guidelineReference: string;
  industry: string;
  taskName: string;
  location: string;
  equipmentAndMaterials: string;
  workerCount: number;
  workDate: string;
  approvalLine: ApprovalLineType;
  summaryText: string;
  overallNote: string;
  disclaimer: string;
  photoFindings: string[];
  riskRows: RiskAssessmentRow[];
  tbmHazards: TbmHazardRow[];
  safetyRules: string[];
  ppeItems: string[];
  qaItems: TbmQaRow[];
  attendees: TbmAttendeeRow[];
  checklistRows: SafetyChecklistRow[];
}

export function createSafetyDocId(docType: GeneratedDocType): string {
  const prefix =
    docType === 'risk_assessment'
      ? 'ra'
      : docType === 'tbm_log'
      ? 'tbm'
      : 'chk';
  const rand = Math.random().toString(36).slice(2, 8);
  return `sdoc_${prefix}_${Date.now()}_${rand}`;
}

function clampText(value: unknown, maxLen: number, fallback = ''): string {
  const raw = typeof value === 'string' ? value.trim() : '';
  const chosen = raw || fallback;
  return chosen.slice(0, maxLen);
}

function clampScore(value: unknown, fallback: RiskScoreValue = 2): RiskScoreValue {
  const n = Number(value);
  if (n === 1 || n === 2 || n === 3) return n;
  return fallback;
}

function normalizeWorkDate(value: unknown): string {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return value.trim();
  }
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function normalizeWorkerCount(value: unknown): number {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n) || n < 1) return 1;
  if (n > 500) return 500;
  return n;
}

function normalizeChecklistStatus(value: unknown): ChecklistResultStatus {
  if (value === '적정' || value === '부적정' || value === '해당없음') {
    return value;
  }
  return '적정';
}

function sanitizeRiskRows(rows: unknown): RiskAssessmentRow[] {
  if (!Array.isArray(rows)) return [];
  return rows.slice(0, SAFETY_DOC_LIMITS.maxRiskRows).map((row, idx) => {
    const r = (row && typeof row === 'object' ? row : {}) as Record<string, unknown>;
    return {
      id: clampText(r.id, 64, `ra-${idx + 1}`),
      hazardFactor: clampText(r.hazardFactor, SAFETY_DOC_LIMITS.maxCellText),
      currentMeasure: clampText(r.currentMeasure, SAFETY_DOC_LIMITS.maxCellText),
      frequency: clampScore(r.frequency, 2),
      severity: clampScore(r.severity, 2),
      reductionMeasure: clampText(r.reductionMeasure, SAFETY_DOC_LIMITS.maxCellText),
      afterFrequency: clampScore(r.afterFrequency, 1),
      afterSeverity: clampScore(r.afterSeverity, 1),
    };
  });
}

function sanitizeTbmHazards(rows: unknown): TbmHazardRow[] {
  if (!Array.isArray(rows)) return [];
  return rows.slice(0, SAFETY_DOC_LIMITS.maxTbmHazards).map((row, idx) => {
    const r = (row && typeof row === 'object' ? row : {}) as Record<string, unknown>;
    return {
      id: clampText(r.id, 64, `tbm-h-${idx + 1}`),
      hazard: clampText(r.hazard, SAFETY_DOC_LIMITS.maxCellText),
      countermeasure: clampText(r.countermeasure, SAFETY_DOC_LIMITS.maxCellText),
    };
  });
}

function sanitizeQaItems(rows: unknown): TbmQaRow[] {
  if (!Array.isArray(rows)) return [];
  return rows.slice(0, SAFETY_DOC_LIMITS.maxQaItems).map((row, idx) => {
    const r = (row && typeof row === 'object' ? row : {}) as Record<string, unknown>;
    return {
      id: clampText(r.id, 64, `tbm-qa-${idx + 1}`),
      question: clampText(r.question, SAFETY_DOC_LIMITS.maxCellText),
      answer: clampText(r.answer, SAFETY_DOC_LIMITS.maxCellText),
    };
  });
}

function sanitizeAttendees(rows: unknown): TbmAttendeeRow[] {
  if (!Array.isArray(rows)) return [];
  return rows.slice(0, SAFETY_DOC_LIMITS.maxAttendees).map((row, idx) => {
    const r = (row && typeof row === 'object' ? row : {}) as Record<string, unknown>;
    return {
      id: clampText(r.id, 64, `att-${idx + 1}`),
      name: clampText(r.name, 60),
      role: clampText(r.role, 60),
      healthStatus: clampText(r.healthStatus, 40, '양호'),
    };
  });
}

function sanitizeChecklistRows(rows: unknown): SafetyChecklistRow[] {
  if (!Array.isArray(rows)) return [];
  return rows.slice(0, SAFETY_DOC_LIMITS.maxChecklistRows).map((row, idx) => {
    const r = (row && typeof row === 'object' ? row : {}) as Record<string, unknown>;
    return {
      id: clampText(r.id, 64, `chk-${idx + 1}`),
      category: clampText(r.category, 80),
      item: clampText(r.item, SAFETY_DOC_LIMITS.maxCellText),
      standard: clampText(r.standard, SAFETY_DOC_LIMITS.maxCellText),
      status: normalizeChecklistStatus(r.status),
      actionNote: clampText(r.actionNote, SAFETY_DOC_LIMITS.maxCellText),
    };
  });
}

function sanitizeStringList(list: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(list)) return [];
  return list
    .slice(0, maxItems)
    .map((item) => clampText(item, maxLen))
    .filter((item) => item.length > 0);
}

/**
 * Converts any GeneratedSafetyDocument into a strictly bounded native-Maps/Lists
 * Firestore payload. Base64 image blobs (`attachedPhotos`) are intentionally
 * omitted to comply with Firestore 1MB limits and storage rules.
 */
export function buildFirestoreSafetyDocPayload(
  doc: GeneratedSafetyDocument,
  ownerUid: string,
  docId: string
): FirestoreSafetyDocPayload {
  const defaultTitle =
    doc.docType === 'risk_assessment'
      ? '위험성평가표'
      : doc.docType === 'tbm_log'
      ? 'TBM 일지'
      : '안전점검표';

  const base: FirestoreSafetyDocPayload = {
    id: clampText(docId, 128, createSafetyDocId(doc.docType)),
    ownerUid: clampText(ownerUid, 128),
    docType: doc.docType,
    assessmentMode:
      doc.docType === 'risk_assessment' && doc.assessmentMode === 'photo'
        ? 'photo'
        : 'manual',
    title: clampText(doc.title, SAFETY_DOC_LIMITS.title, defaultTitle),
    guidelineReference:
      doc.docType === 'risk_assessment'
        ? clampText(doc.guidelineReference, SAFETY_DOC_LIMITS.guidelineReference)
        : '',
    industry: clampText(doc.meta.industry, SAFETY_DOC_LIMITS.industry),
    taskName: clampText(doc.meta.taskName, SAFETY_DOC_LIMITS.taskName, defaultTitle),
    location: clampText(doc.meta.location, SAFETY_DOC_LIMITS.location),
    equipmentAndMaterials: clampText(
      doc.meta.equipmentAndMaterials,
      SAFETY_DOC_LIMITS.equipmentAndMaterials
    ),
    workerCount: normalizeWorkerCount(doc.meta.workerCount),
    workDate: normalizeWorkDate(doc.meta.date),
    approvalLine: normalizeApprovalLine(doc.approvalLine ?? DEFAULT_APPROVAL_LINE),
    summaryText: '',
    overallNote: '',
    disclaimer: clampText(
      doc.disclaimer,
      SAFETY_DOC_LIMITS.disclaimer,
      DEFAULT_AI_DISCLAIMER
    ),
    photoFindings: [],
    riskRows: [],
    tbmHazards: [],
    safetyRules: [],
    ppeItems: [],
    qaItems: [],
    attendees: [],
    checklistRows: [],
  };

  if (doc.docType === 'risk_assessment') {
    base.summaryText = clampText(doc.overview, SAFETY_DOC_LIMITS.summaryText);
    base.photoFindings = sanitizeStringList(
      doc.photoFindings,
      SAFETY_DOC_LIMITS.maxPhotoFindings,
      SAFETY_DOC_LIMITS.photoFindingLength
    );
    base.riskRows = sanitizeRiskRows(doc.rows);
  } else if (doc.docType === 'tbm_log') {
    base.summaryText = clampText(doc.workSummary, SAFETY_DOC_LIMITS.summaryText);
    base.tbmHazards = sanitizeTbmHazards(doc.hazards);
    base.safetyRules = sanitizeStringList(
      doc.safetyRules,
      SAFETY_DOC_LIMITS.maxSafetyRules,
      SAFETY_DOC_LIMITS.safetyRuleLength
    );
    base.ppeItems = sanitizeStringList(
      doc.ppeItems,
      SAFETY_DOC_LIMITS.maxPpeItems,
      SAFETY_DOC_LIMITS.ppeItemLength
    );
    base.qaItems = sanitizeQaItems(doc.qaItems);
    base.attendees = sanitizeAttendees(doc.attendees);
  } else {
    base.summaryText = clampText(doc.inspectionScope, SAFETY_DOC_LIMITS.summaryText);
    base.overallNote = clampText(doc.overallNote, SAFETY_DOC_LIMITS.overallNote);
    base.checklistRows = sanitizeChecklistRows(doc.rows);
  }

  return base;
}

function toIsoDate(value: unknown): string {
  if (
    value &&
    typeof value === 'object' &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof value === 'string' && value.length > 0) return value;
  return new Date().toISOString();
}

export function parseSavedSafetyDocFromFirestore(
  id: string,
  raw: Record<string, unknown>
): SavedSafetyDocumentRecord | null {
  const docType = raw.docType;
  if (
    docType !== 'risk_assessment' &&
    docType !== 'tbm_log' &&
    docType !== 'safety_checklist'
  ) {
    return null;
  }

  const assessmentMode: RiskAssessmentMode =
    raw.assessmentMode === 'photo' ? 'photo' : 'manual';
  const approvalLine = normalizeApprovalLine(raw.approvalLine);
  const meta = {
    industry: clampText(raw.industry, SAFETY_DOC_LIMITS.industry),
    taskName: clampText(raw.taskName, SAFETY_DOC_LIMITS.taskName, '작업명 미입력'),
    location: clampText(raw.location, SAFETY_DOC_LIMITS.location),
    equipmentAndMaterials: clampText(
      raw.equipmentAndMaterials,
      SAFETY_DOC_LIMITS.equipmentAndMaterials
    ),
    workerCount: normalizeWorkerCount(raw.workerCount),
    date: normalizeWorkDate(raw.workDate),
  };
  const title = clampText(raw.title, SAFETY_DOC_LIMITS.title, meta.taskName);
  const disclaimer = clampText(
    raw.disclaimer,
    SAFETY_DOC_LIMITS.disclaimer,
    DEFAULT_AI_DISCLAIMER
  );

  let document: GeneratedSafetyDocument;

  if (docType === 'risk_assessment') {
    const riskDoc: RiskAssessmentDoc = {
      docType: 'risk_assessment',
      assessmentMode,
      title,
      guidelineReference: clampText(
        raw.guidelineReference,
        SAFETY_DOC_LIMITS.guidelineReference,
        '고용노동부 고시 「사업장 위험성평가에 관한 지침」 (3×3 빈도·강도법)'
      ),
      meta,
      overview: clampText(raw.summaryText, SAFETY_DOC_LIMITS.summaryText),
      rows: sanitizeRiskRows(raw.riskRows),
      photoFindings: sanitizeStringList(
        raw.photoFindings,
        SAFETY_DOC_LIMITS.maxPhotoFindings,
        SAFETY_DOC_LIMITS.photoFindingLength
      ),
      approvalLine,
      disclaimer,
    };
    document = riskDoc;
  } else if (docType === 'tbm_log') {
    const tbmDoc: TbmLogDoc = {
      docType: 'tbm_log',
      title,
      meta,
      workSummary: clampText(raw.summaryText, SAFETY_DOC_LIMITS.summaryText),
      hazards: sanitizeTbmHazards(raw.tbmHazards),
      safetyRules: sanitizeStringList(
        raw.safetyRules,
        SAFETY_DOC_LIMITS.maxSafetyRules,
        SAFETY_DOC_LIMITS.safetyRuleLength
      ),
      ppeItems: sanitizeStringList(
        raw.ppeItems,
        SAFETY_DOC_LIMITS.maxPpeItems,
        SAFETY_DOC_LIMITS.ppeItemLength
      ),
      qaItems: sanitizeQaItems(raw.qaItems),
      attendees: sanitizeAttendees(raw.attendees),
      approvalLine,
      disclaimer,
    };
    document = tbmDoc;
  } else {
    const checklistDoc: SafetyChecklistDoc = {
      docType: 'safety_checklist',
      title,
      meta,
      inspectionScope: clampText(raw.summaryText, SAFETY_DOC_LIMITS.summaryText),
      rows: sanitizeChecklistRows(raw.checklistRows),
      overallNote: clampText(raw.overallNote, SAFETY_DOC_LIMITS.overallNote),
      approvalLine,
      disclaimer,
    };
    document = checklistDoc;
  }

  return {
    id: typeof raw.id === 'string' && raw.id.length > 0 ? raw.id : id,
    ownerUid: typeof raw.ownerUid === 'string' ? raw.ownerUid : '',
    docType,
    assessmentMode,
    title,
    industry: meta.industry,
    taskName: meta.taskName,
    location: meta.location,
    workDate: meta.date,
    workerCount: meta.workerCount,
    approvalLine,
    document,
    createdAt: toIsoDate(raw.createdAt),
    updatedAt: toIsoDate(raw.updatedAt),
  };
}

export type SavedSafetyDocFilter = 'all' | GeneratedDocType;

export function filterSavedSafetyDocs(
  docs: SavedSafetyDocumentRecord[],
  filterType: SavedSafetyDocFilter,
  keyword = ''
): SavedSafetyDocumentRecord[] {
  const normalizedKeyword = keyword.trim().toLowerCase();
  return docs
    .filter((item) => {
      if (filterType !== 'all' && item.docType !== filterType) {
        return false;
      }
      if (!normalizedKeyword) return true;
      const haystack = [
        item.title,
        item.taskName,
        item.location,
        item.industry,
        item.workDate,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedKeyword);
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getSafetyDocTypeBadge(docType: GeneratedDocType): {
  label: string;
  shortLabel: string;
  badgeClass: string;
} {
  if (docType === 'risk_assessment') {
    return {
      label: '위험성평가표',
      shortLabel: '위험성평가',
      badgeClass: 'bg-blue-50 text-[#1D4ED8] border border-blue-200',
    };
  }
  if (docType === 'tbm_log') {
    return {
      label: 'TBM 일지',
      shortLabel: 'TBM',
      badgeClass: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
    };
  }
  return {
    label: '안전점검표',
    shortLabel: '안전점검표',
    badgeClass: 'bg-amber-50 text-amber-800 border border-amber-200',
  };
}

export function getSafetyDocSummaryMetric(record: SavedSafetyDocumentRecord): string {
  const doc = record.document;
  if (doc.docType === 'risk_assessment') {
    const modeLabel = doc.assessmentMode === 'photo' ? '사진 기반 · ' : '';
    return `${modeLabel}위험요인 ${doc.rows.length}건`;
  }
  if (doc.docType === 'tbm_log') {
    return `위험요인 ${doc.hazards.length}건 · 참석자 ${doc.attendees.length}명`;
  }
  const failCount = doc.rows.filter((r) => r.status === '부적정').length;
  return failCount > 0
    ? `점검항목 ${doc.rows.length}건 (부적정 ${failCount}건)`
    : `점검항목 ${doc.rows.length}건`;
}
