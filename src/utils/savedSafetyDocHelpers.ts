import { DEFAULT_APPROVAL_LINE, normalizeApprovalLine, type ApprovalLineType } from './approvalLine';
import type {
  ChecklistResultStatus,
  GeneratedDocType,
  GeneratedSafetyDocument,
  PtwChecklistItem,
  PtwDivingCrewRow,
  PtwDivingHazardRow,
  PtwGasMeasurementRow,
  PtwPermitData,
  PtwPermitDoc,
  PtwPermitType,
  PtwSupplementaryPermit,
  PtwSupplementaryType,
  RiskAssessmentDoc,
  RiskAssessmentMode,
  RiskAssessmentRow,
  RiskScoreValue,
  SafetyChecklistDoc,
  SafetyChecklistRow,
  SavedSafetyDocumentRecord,
  TbmAttendeeRow,
  TbmEducationRow,
  TbmHazardRow,
  TbmLogDoc,
  TbmQaRow,
} from '../types/safetyDocGen';
import {
  createDefaultPtwPermitData,
  getPtwPermitMeta,
  isValidPtwPermitType,
  PTW_ATTACHMENT_OPTIONS,
} from './ptwTemplates';
import { deriveTbmEducationItems } from './safetyDocGenHelpers';

export const SAFETY_DOC_LIMITS = {
  title: 150,
  guidelineReference: 200,
  department: 60,
  assessorName: 60,
  inspectionTarget: 120,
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
  maxTbmEducationItems: 20,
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
  department: string;
  assessorName: string;
  inspectionTarget: string;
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
  tbmEducationItems: TbmEducationRow[];
  safetyRules: string[];
  ppeItems: string[];
  qaItems: TbmQaRow[];
  attendees: TbmAttendeeRow[];
  checklistRows: SafetyChecklistRow[];
  ptwData: PtwPermitData | null;
}

export function createSafetyDocId(docType: GeneratedDocType): string {
  const prefix =
    docType === 'risk_assessment'
      ? 'ra'
      : docType === 'tbm_log'
      ? 'tbm'
      : docType === 'ptw_permit'
      ? 'ptw'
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
    // Note: beforePhotoDataUrl / afterPhotoDataUrl are intentionally omitted (client-only)
    return {
      id: clampText(r.id, 64, `ra-${idx + 1}`),
      code: clampText(r.code, 20, `1-${idx + 1}`),
      subTask: clampText(r.subTask, 120),
      hazardCategory: clampText(r.hazardCategory, 40),
      hazardSubFactor: clampText(r.hazardSubFactor, 120),
      hazardFactor: clampText(r.hazardFactor, SAFETY_DOC_LIMITS.maxCellText),
      accidentType: clampText(r.accidentType, 40),
      legalBasis: clampText(r.legalBasis, 120),
      currentMeasure: clampText(r.currentMeasure, SAFETY_DOC_LIMITS.maxCellText),
      frequency: clampScore(r.frequency, 2),
      severity: clampScore(r.severity, 2),
      reductionMeasure: clampText(r.reductionMeasure, SAFETY_DOC_LIMITS.maxCellText),
      afterFrequency: clampScore(r.afterFrequency, 1),
      afterSeverity: clampScore(r.afterSeverity, 1),
      plannedDate: clampText(r.plannedDate, 24),
      completedDate: clampText(r.completedDate, 24),
      manager: clampText(r.manager, 40),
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
      checker: clampText(r.checker, 60),
    };
  });
}

function sanitizeTbmEducationItems(rows: unknown): TbmEducationRow[] {
  if (!Array.isArray(rows)) return [];
  return rows.slice(0, SAFETY_DOC_LIMITS.maxTbmEducationItems).map((row, idx) => {
    const r = (row && typeof row === 'object' ? row : {}) as Record<string, unknown>;
    return {
      id: clampText(r.id, 64, `tbm-edu-${idx + 1}`),
      category: clampText(r.category, 60),
      content: clampText(r.content, SAFETY_DOC_LIMITS.maxCellText),
      remark: clampText(r.remark, 120),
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

const VALID_SUP_IDS: ReadonlySet<string> = new Set<PtwSupplementaryType>([
  'confined',
  'electrical',
  'excavation',
  'radiation',
  'height',
  'heavy_equipment',
]);

function sanitizePtwData(
  raw: unknown,
  fallbackMeta: {
    department?: string;
    taskName: string;
    location: string;
    equipmentAndMaterials: string;
    date: string;
  }
): PtwPermitData {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const permitType: PtwPermitType = isValidPtwPermitType(r.permitType)
    ? r.permitType
    : 'general';
  const defaults = createDefaultPtwPermitData({
    ptwType: permitType,
    department: fallbackMeta.department,
    taskName: fallbackMeta.taskName,
    location: fallbackMeta.location,
    equipmentAndMaterials: fallbackMeta.equipmentAndMaterials,
    date: fallbackMeta.date,
  });

  const safetyChecks: PtwChecklistItem[] = Array.isArray(r.safetyChecks)
    ? r.safetyChecks.slice(0, 25).map((item, idx) => {
        const c = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        return {
          id: clampText(c.id, 32, `chk-${idx + 1}`),
          group: clampText(c.group, 40),
          label: clampText(c.label, 200),
          required: Boolean(c.required),
          checked: Boolean(c.checked),
        };
      })
    : defaults.safetyChecks;

  const supplementaryPermits: PtwSupplementaryPermit[] = Array.isArray(r.supplementaryPermits)
    ? r.supplementaryPermits
        .slice(0, 8)
        .map((item) => {
          const s = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
          const idStr = String(s.id ?? '');
          const id: PtwSupplementaryType = VALID_SUP_IDS.has(idStr)
            ? (idStr as PtwSupplementaryType)
            : 'confined';
          return {
            id,
            label: clampText(s.label, 40, id),
            enabled: Boolean(s.enabled),
            period: clampText(s.period, 60),
            confirmer: clampText(s.confirmer, 40),
            note: clampText(s.note, 200),
          };
        })
    : defaults.supplementaryPermits;

  const gasMeasurements: PtwGasMeasurementRow[] = Array.isArray(r.gasMeasurements)
    ? r.gasMeasurements.slice(0, 8).map((item, idx) => {
        const g = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        return {
          id: clampText(g.id, 32, `gas-${idx + 1}`),
          substance: clampText(g.substance, 60),
          result: clampText(g.result, 60),
          measuredAt: clampText(g.measuredAt, 40),
          measurer: clampText(g.measurer, 40),
          watcher: clampText(g.watcher, 40),
        };
      })
    : defaults.gasMeasurements;

  const divingCrew: PtwDivingCrewRow[] = Array.isArray(r.divingCrew)
    ? r.divingCrew.slice(0, 12).map((item, idx) => {
        const d = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        return {
          id: clampText(d.id, 32, `crew-${idx + 1}`),
          role: clampText(d.role, 30, '잠수사'),
          name: clampText(d.name, 40),
          position: clampText(d.position, 60),
          educated: clampText(d.educated, 30),
          ppeProvided: clampText(d.ppeProvided, 30),
          qualified: clampText(d.qualified, 30),
        };
      })
    : defaults.divingCrew;

  const divingHazards: PtwDivingHazardRow[] = Array.isArray(r.divingHazards)
    ? r.divingHazards.slice(0, 10).map((item, idx) => {
        const h = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        return {
          id: clampText(h.id, 32, `dh-${idx + 1}`),
          hazard: clampText(h.hazard, 300),
          measure: clampText(h.measure, 300),
        };
      })
    : defaults.divingHazards;

  const attachments = Array.isArray(r.attachments)
    ? r.attachments
        .map((v) => clampText(v, 40))
        .filter((v) => PTW_ATTACHMENT_OPTIONS.includes(v))
        .slice(0, 10)
    : defaults.attachments;

  return {
    permitType,
    permitNumber: clampText(r.permitNumber, 60, defaults.permitNumber),
    permitDateTime: clampText(r.permitDateTime, 40, defaults.permitDateTime),
    applicantDept: clampText(r.applicantDept, 60, defaults.applicantDept),
    applicantPosition: clampText(r.applicantPosition, 40),
    applicantName: clampText(r.applicantName, 40),
    workPeriod: clampText(r.workPeriod, 80, defaults.workPeriod),

    maintenanceReqNo: clampText(r.maintenanceReqNo, 60),
    deviceNo: clampText(r.deviceNo, 80),
    deviceName: clampText(r.deviceName, 120),
    workArea: clampText(r.workArea, 140, defaults.workArea),
    workOverview: clampText(r.workOverview, 500, defaults.workOverview),

    attachments,
    hasWorkProcedure: r.hasWorkProcedure === '무' ? '무' : '유',
    hasChangeOrDiff: r.hasChangeOrDiff === '유' ? '유' : '무',

    relatedHotwork: Boolean(r.relatedHotwork),
    relatedGeneral: Boolean(r.relatedGeneral),
    confinedContactMethod: clampText(r.confinedContactMethod, 140),
    confinedSupervisor: clampText(r.confinedSupervisor, 40),
    confinedWatcher: clampText(r.confinedWatcher, 40),
    confinedWorkers: clampText(r.confinedWorkers, 200),

    safetyChecks,
    supplementaryPermits,
    gasMeasurements,

    divingPort: clampText(r.divingPort, 80),
    divingFacility: clampText(r.divingFacility, 120),
    divingDepth: clampText(r.divingDepth, 40),
    divingMethod: r.divingMethod === '스쿠버' ? '스쿠버' : '표면공급',
    divingEntryExit: clampText(r.divingEntryExit, 100),
    divingEquipment: clampText(r.divingEquipment, 200),
    divingStartTime: clampText(r.divingStartTime, 30),
    divingEndTime: clampText(r.divingEndTime, 30),
    divingDuration: clampText(r.divingDuration, 40),
    divingWeather: clampText(r.divingWeather, 140),
    divingSeaState: clampText(r.divingSeaState, 140),
    divingScubaCo: clampText(r.divingScubaCo, 30),
    divingScubaO2: clampText(r.divingScubaO2, 30),
    divingCrew,
    divingHazards,
    divingCrewNote: clampText(r.divingCrewNote, 200),

    specialNotes: clampText(r.specialNotes, 1000),
    completionTime: clampText(r.completionTime, 40),
    completionWitness: clampText(r.completionWitness, 40),
    completionWorker: clampText(r.completionWorker, 40),
    restorationState: clampText(r.restorationState, 120),
    powerRestoreRequester: clampText(r.powerRestoreRequester, 40),
    powerRestoreTime: clampText(r.powerRestoreTime, 40),

    safetyDeptManager: clampText(r.safetyDeptManager, 40),
    safetyWitness: clampText(r.safetyWitness, 40),
    confirmBefore: Boolean(r.confirmBefore),
    confirmDuring: Boolean(r.confirmDuring),
    confirmAfter: Boolean(r.confirmAfter),

    approverDept: clampText(r.approverDept, 60),
    approverPosition: clampText(r.approverPosition, 40),
    approverName: clampText(r.approverName, 40),
    cooperatorDept: clampText(r.cooperatorDept, 60),
    cooperatorPosition: clampText(r.cooperatorPosition, 40),
    cooperatorName: clampText(r.cooperatorName, 40),
    extensionPeriod: clampText(r.extensionPeriod, 80),
  };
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
      ? '작업 전 안전점검회의(TBM) 일지'
      : doc.docType === 'ptw_permit'
      ? getPtwPermitMeta(doc.ptw.permitType).formTitle
      : '안전점검표';

  const resolvedDepartment =
    doc.docType === 'tbm_log'
      ? clampText(doc.department ?? doc.meta.department, SAFETY_DOC_LIMITS.department)
      : doc.docType === 'ptw_permit'
      ? clampText(doc.ptw.applicantDept ?? doc.meta.department, SAFETY_DOC_LIMITS.department)
      : clampText(doc.meta.department, SAFETY_DOC_LIMITS.department);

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
    department: resolvedDepartment,
    assessorName:
      doc.docType === 'risk_assessment'
        ? clampText(doc.assessorName, SAFETY_DOC_LIMITS.assessorName)
        : '',
    inspectionTarget:
      doc.docType === 'risk_assessment'
        ? clampText(doc.inspectionTarget, SAFETY_DOC_LIMITS.inspectionTarget)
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
    tbmEducationItems: [],
    safetyRules: [],
    ppeItems: [],
    qaItems: [],
    attendees: [],
    checklistRows: [],
    ptwData: null,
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
    base.tbmEducationItems = sanitizeTbmEducationItems(doc.educationItems);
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
  } else if (doc.docType === 'ptw_permit') {
    base.summaryText = clampText(doc.ptw.workOverview, SAFETY_DOC_LIMITS.summaryText);
    base.overallNote = clampText(doc.ptw.specialNotes, SAFETY_DOC_LIMITS.overallNote);
    base.ptwData = sanitizePtwData(doc.ptw, {
      department: resolvedDepartment,
      taskName: base.taskName,
      location: base.location,
      equipmentAndMaterials: base.equipmentAndMaterials,
      date: base.workDate,
    });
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
    docType !== 'safety_checklist' &&
    docType !== 'ptw_permit'
  ) {
    return null;
  }

  const assessmentMode: RiskAssessmentMode =
    raw.assessmentMode === 'photo' ? 'photo' : 'manual';
  const approvalLine = normalizeApprovalLine(raw.approvalLine);
  const department = clampText(raw.department, SAFETY_DOC_LIMITS.department);
  const meta = {
    department: department || undefined,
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
        '고용노동부 고시 「사업장 위험성평가에 관한 지침」 (<붙임 1~3> 공식 양식)'
      ),
      assessorName: clampText(raw.assessorName, SAFETY_DOC_LIMITS.assessorName),
      inspectionTarget:
        clampText(raw.inspectionTarget, SAFETY_DOC_LIMITS.inspectionTarget) ||
        `${meta.location} — ${meta.taskName}`,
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
    const safetyRules = sanitizeStringList(
      raw.safetyRules,
      SAFETY_DOC_LIMITS.maxSafetyRules,
      SAFETY_DOC_LIMITS.safetyRuleLength
    );
    const ppeItems = sanitizeStringList(
      raw.ppeItems,
      SAFETY_DOC_LIMITS.maxPpeItems,
      SAFETY_DOC_LIMITS.ppeItemLength
    );
    const storedEdu = sanitizeTbmEducationItems(raw.tbmEducationItems);
    const tbmDoc: TbmLogDoc = {
      docType: 'tbm_log',
      title,
      department: department || '시설안전부',
      meta,
      workSummary: clampText(raw.summaryText, SAFETY_DOC_LIMITS.summaryText),
      hazards: sanitizeTbmHazards(raw.tbmHazards),
      educationItems:
        storedEdu.length > 0
          ? storedEdu
          : deriveTbmEducationItems([], safetyRules, ppeItems),
      safetyRules,
      ppeItems,
      qaItems: sanitizeQaItems(raw.qaItems),
      attendees: sanitizeAttendees(raw.attendees),
      approvalLine,
      disclaimer,
    };
    document = tbmDoc;
  } else if (docType === 'ptw_permit') {
    const ptw = sanitizePtwData(raw.ptwData, {
      department,
      taskName: meta.taskName,
      location: meta.location,
      equipmentAndMaterials: meta.equipmentAndMaterials,
      date: meta.date,
    });
    const ptwDoc: PtwPermitDoc = {
      docType: 'ptw_permit',
      title,
      meta,
      ptw,
      approvalLine,
      disclaimer,
    };
    document = ptwDoc;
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
      const ptwExtra =
        item.document.docType === 'ptw_permit'
          ? getPtwPermitMeta(item.document.ptw.permitType).formTitle
          : '';
      const haystack = [
        item.title,
        item.taskName,
        item.location,
        item.industry,
        item.workDate,
        ptwExtra,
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
      label: 'TBM 활동일지',
      shortLabel: 'TBM',
      badgeClass: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
    };
  }
  if (docType === 'ptw_permit') {
    return {
      label: '안전작업허가서',
      shortLabel: '작업허가서',
      badgeClass: 'bg-rose-50 text-rose-800 border border-rose-200',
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
    const highCount = doc.rows.filter((r) => r.frequency * r.severity >= 4).length;
    return highCount > 0
      ? `${modeLabel}위험요인 ${doc.rows.length}건 (위험성 4↑ ${highCount}건)`
      : `${modeLabel}위험요인 ${doc.rows.length}건`;
  }
  if (doc.docType === 'tbm_log') {
    const eduCount = doc.educationItems?.length ?? 0;
    return `위험요인 ${doc.hazards.length}건 · 안전교육 ${eduCount}건`;
  }
  if (doc.docType === 'ptw_permit') {
    const meta = getPtwPermitMeta(doc.ptw.permitType);
    const reqCount = doc.ptw.safetyChecks.filter((c) => c.required).length;
    const chkCount = doc.ptw.safetyChecks.filter((c) => c.checked).length;
    return `${meta.shortLabel} · 필수조치 ${reqCount}건 (확인 ${chkCount}건)`;
  }
  const failCount = doc.rows.filter((r) => r.status === '부적정').length;
  return failCount > 0
    ? `점검항목 ${doc.rows.length}건 (부적정 ${failCount}건)`
    : `점검항목 ${doc.rows.length}건`;
}
