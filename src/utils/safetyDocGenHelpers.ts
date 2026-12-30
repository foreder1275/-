import type {
  AllowedHazardImageMime,
  ChecklistResultStatus,
  GeneratedDocType,
  GeneratedSafetyDocument,
  HazardPhotoPayload,
  PtwPermitDoc,
  PtwPermitType,
  RiskAssessmentDoc,
  RiskAssessmentMode,
  RiskAssessmentRow,
  RiskGrade,
  RiskScoreValue,
  SafetyChecklistDoc,
  SafetyChecklistRow,
  SafetyDocInput,
  TbmAttendeeRow,
  TbmEducationRow,
  TbmHazardRow,
  TbmLogDoc,
  TbmQaRow,
} from '../types/safetyDocGen.ts';
import {
  getPtwPermitMeta,
  isValidPtwPermitType,
  mergePtwDraftWithOfficialTemplate,
} from './ptwTemplates.ts';
import {
  inferAccidentOrDiseaseType,
  inferHazardCategory,
} from './riskAssessmentTemplates.ts';

export const AI_DRAFT_DISCLAIMER =
  'AI 작성 초안입니다. 현장 확인 후 사용하세요.';

const ALLOWED_PHOTO_MIMES: ReadonlySet<string> = new Set<AllowedHazardImageMime>([
  'image/jpeg',
  'image/png',
  'image/webp',
]);
const MAX_SERVER_HAZARD_PHOTOS = 4;
const MAX_SERVER_PHOTO_BASE64_CHARS = 4_800_000;
const BASE64_PATTERN = /^[A-Za-z0-9+/=]+$/;

export const DOC_TYPE_OPTIONS: {
  id: GeneratedDocType;
  label: string;
  shortLabel: string;
  badge: string;
  description: string;
  structureHint: string;
}[] = [
  {
    id: 'risk_assessment',
    label: '위험성평가표',
    shortLabel: '위험성평가표',
    badge: '<붙임 1~3> 공식 양식 · 현장 사진 분석',
    description:
      '「<붙임 1~3> 위험성평가 공식 양식」에 맞춰 순회점검 유해·위험요인 조사표, 15항목 위험성평가 실시 보고서, 위험성 4이상 감소대책 실행 보고서를 자동 구성합니다.',
    structureHint:
      '붙임1(유해·위험요인 파악 조사표) · 붙임2(위험성평가 실시 보고서 15항목) · 붙임3(위험성 4이상 감소대책 실행 보고서)',
  },
  {
    id: 'tbm_log',
    label: 'TBM 활동일지',
    shortLabel: 'TBM 일지',
    badge: '<첨부1> 개정 공식 양식',
    description:
      '「<첨부1> 작업 전 안전점검회의(TBM) 일지」 공식 양식에 맞춰 1. 작업개요, 2. 위험요인 및 안전활동(확인담당), 3. 안전교육 사항을 자동 구성합니다.',
    structureHint:
      '결재(작성/승인) · 1. 작업개요(담당부서·일자·위치·작업명·인원) · 2. 위험요인 및 안전활동 · 3. 안전교육 사항',
  },
  {
    id: 'ptw_permit',
    label: '안전작업허가서 (PTW)',
    shortLabel: '안전작업허가서',
    badge: '<첨부 2~7> 6종 공식 양식',
    description:
      '일반위험·화기·전기(정전)·밀폐공간·고소·잠수작업 6종 공식 허가서 양식에 맞춰 안전조치 요구사항(필요/확인), 보충허가, 가스농도 측정표를 작성합니다.',
    structureHint:
      '일반위험(<첨부2>) · 화기(<첨부3>) · 전기정전(<첨부4>) · 밀폐공간(<첨부5>) · 고소(<첨부6>) · 잠수(<첨부7>)',
  },
  {
    id: 'safety_checklist',
    label: '안전점검표',
    shortLabel: '안전점검표',
    badge: '현장 사전·수시 점검',
    description:
      '업종과 사용 장비·물질 특성에 맞춘 구체적 현장 점검 항목, 적정 기준, 적정/부적정 체크란 및 보완 조치 기록표를 생성합니다.',
    structureHint:
      '점검 영역 · 구체적 점검 항목 · 적정 기준 · 점검 결과(적정/부적정/해당없음) · 조치사항',
  },
];

export const INDUSTRY_PRESETS: string[] = [
  '시설유지보수·관리',
  '건설·방수·도장공사',
  '전기·통신·소방설비',
  '기계·배관·용접작업',
  '청소·환경·조경관리',
  '항만·해양·잠수작업',
];

export interface QuickSamplePreset {
  id: string;
  label: string;
  industry: string;
  department: string;
  ptwType: PtwPermitType;
  taskName: string;
  location: string;
  equipmentAndMaterials: string;
  workerCount: number;
}

export const QUICK_SAMPLE_PRESETS: QuickSamplePreset[] = [
  {
    id: 'roof-waterproof',
    label: '옥상 방수·고소',
    industry: '건설·방수·도장공사',
    department: '시설안전부',
    ptwType: 'height',
    taskName: '국제관 옥상 우레탄 방수 도장 및 균열 보수',
    location: '여수세계박람회장 국제관 A동 옥상(높이 18m)',
    equipmentAndMaterials:
      '우레탄 중도·상도재, 에폭시 프라이머, 희석제(신나), 전동 교반기, 핸드 그라인더, 이동식 가설 난간',
    workerCount: 5,
  },
  {
    id: 'electrical-panel',
    label: '수변전실 정전',
    industry: '전기·통신·소방설비',
    department: '사업운영부 시설관리파트',
    ptwType: 'electrical',
    taskName: '특고압 수변전실 VCB 차단기 및 변압기 정기점검',
    location: '박람회장 지하 1층 중앙 전기실',
    equipmentAndMaterials:
      '검전기(특고압용), 절연저항계, 접지용구, 잠금장치(LOTO), 절연장갑·절연화, 방염 작업복',
    workerCount: 4,
  },
  {
    id: 'confined-pump',
    label: '지하 집수정 밀폐',
    industry: '시설유지보수·관리',
    department: '사업운영부 시설관리파트',
    ptwType: 'confined',
    taskName: '지하 우수 집수정 수중펌프 인양 및 배관 보수',
    location: '지하 2층 기계실 우수 집수정(깊이 3.5m)',
    equipmentAndMaterials:
      '복합가스측정기(O₂·H₂S·CO·LEL), 이동식 송풍기, 삼각대·구명줄, 체인블록, 방수 랜턴, 송기마스크',
    workerCount: 4,
  },
  {
    id: 'hotwork-welding',
    label: '배관 용접·화기',
    industry: '기계·배관·용접작업',
    department: '시설안전부',
    ptwType: 'hotwork',
    taskName: '냉각탑 노후 스틸 배관 절단 및 아크 용접 보수',
    location: '국제관 B동 옥상 냉각탑 기계구역',
    equipmentAndMaterials:
      '아크용접기, 산소·LPG 절단기, 불티비산방지포, 분말소화기(3.3kg 2대), 용접보안면, 방진마스크',
    workerCount: 4,
  },
];

export function getTodayDateString(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDocTypeLabel(docType: GeneratedDocType): string {
  return (
    DOC_TYPE_OPTIONS.find((opt) => opt.id === docType)?.label ?? '안전문서'
  );
}

export function clampRiskScore(
  value: unknown,
  fallback: RiskScoreValue = 2
): RiskScoreValue {
  const num = Number(value);
  if (num <= 1) return 1;
  if (num >= 3) return 3;
  if (Number.isFinite(num)) return Math.round(num) as RiskScoreValue;
  return fallback;
}

export function calculateRiskLevel(
  frequency: RiskScoreValue,
  severity: RiskScoreValue
): { score: number; grade: RiskGrade; actionRequired: boolean } {
  const score = frequency * severity;
  if (score >= 6) {
    return { score, grade: '상', actionRequired: true };
  }
  if (score >= 3) {
    return { score, grade: '중', actionRequired: true };
  }
  return { score, grade: '하', actionRequired: false };
}

export function validateSafetyDocInput(input: Partial<SafetyDocInput>):
  | {
      ok: true;
      sanitized: SafetyDocInput;
    }
  | {
      ok: false;
      error: string;
    } {
  const docType = input.docType;
  if (
    docType !== 'risk_assessment' &&
    docType !== 'tbm_log' &&
    docType !== 'safety_checklist' &&
    docType !== 'ptw_permit'
  ) {
    return { ok: false, error: '문서 종류를 선택해 주세요.' };
  }

  const assessmentMode: RiskAssessmentMode =
    docType === 'risk_assessment' && input.assessmentMode === 'photo'
      ? 'photo'
      : 'manual';

  const ptwType: PtwPermitType | undefined =
    docType === 'ptw_permit'
      ? isValidPtwPermitType(input.ptwType)
        ? input.ptwType
        : 'general'
      : undefined;

  const department = String(input.department ?? '').trim().slice(0, 60);
  const industry = String(input.industry ?? '').trim().slice(0, 80);
  const taskName = String(input.taskName ?? '').trim().slice(0, 120);
  const location = String(input.location ?? '').trim().slice(0, 120);
  const equipmentAndMaterials = String(input.equipmentAndMaterials ?? '')
    .trim()
    .slice(0, 300);
  const photoNote = String(input.photoNote ?? '').trim().slice(0, 300);

  // Validate hazard photos when provided (only used for risk_assessment)
  const sanitizedPhotos: HazardPhotoPayload[] = [];
  if (docType === 'risk_assessment' && Array.isArray(input.hazardPhotos)) {
    if (input.hazardPhotos.length > MAX_SERVER_HAZARD_PHOTOS) {
      return {
        ok: false,
        error: `위험 사진은 최대 ${MAX_SERVER_HAZARD_PHOTOS}장까지 첨부할 수 있습니다.`,
      };
    }

    for (let i = 0; i < input.hazardPhotos.length; i++) {
      const item = input.hazardPhotos[i];
      if (!item || typeof item !== 'object') {
        return {
          ok: false,
          error: '첨부된 사진 데이터 형식이 올바르지 않습니다.',
        };
      }
      const mimeType = String(item.mimeType ?? '').trim();
      if (!ALLOWED_PHOTO_MIMES.has(mimeType)) {
        return {
          ok: false,
          error: 'JPG, PNG, WEBP 형식의 사진 파일만 분석할 수 있습니다.',
        };
      }
      const base64 = String(item.base64 ?? '').trim();
      if (
        !base64 ||
        base64.length > MAX_SERVER_PHOTO_BASE64_CHARS ||
        !BASE64_PATTERN.test(base64)
      ) {
        return {
          ok: false,
          error: '사진 용량이 너무 크거나 올바른 이미지 데이터가 아닙니다.',
        };
      }
      sanitizedPhotos.push({
        id: String(item.id ?? `photo-${i + 1}`).slice(0, 48),
        mimeType: mimeType as AllowedHazardImageMime,
        base64,
        caption: String(item.caption ?? '').trim().slice(0, 120),
      });
    }
  }

  if (assessmentMode === 'photo') {
    if (sanitizedPhotos.length === 0) {
      return {
        ok: false,
        error: '현장 위험 사진을 1장 이상 촬영하거나 첨부해 주세요.',
      };
    }
  } else {
    if (!industry) {
      return { ok: false, error: '업종을 입력하거나 선택해 주세요.' };
    }
    if (!taskName) {
      return { ok: false, error: '작업명을 입력해 주세요.' };
    }
    if (!location) {
      return { ok: false, error: '작업 장소를 입력해 주세요.' };
    }
  }

  const parsedWorkers = Number(input.workerCount);
  const workerCount = Number.isFinite(parsedWorkers)
    ? Math.max(1, Math.min(50, Math.round(parsedWorkers)))
    : 3;

  const rawDate = String(input.date ?? '').trim();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
    ? rawDate
    : getTodayDateString();

  return {
    ok: true,
    sanitized: {
      docType,
      assessmentMode,
      ptwType,
      department: department || undefined,
      industry,
      taskName,
      location,
      equipmentAndMaterials:
        equipmentAndMaterials ||
        (assessmentMode === 'photo'
          ? ''
          : '일반 수공구 및 기본 개인보호구'),
      workerCount,
      date,
      photoNote: photoNote || undefined,
      hazardPhotos:
        sanitizedPhotos.length > 0 ? sanitizedPhotos : undefined,
    },
  };
}

export function buildGeneratedDocPdfFileName(
  doc: GeneratedSafetyDocument
): string {
  const typeLabel =
    doc.docType === 'ptw_permit'
      ? `안전작업허가서_${getPtwPermitMeta(doc.ptw.permitType).shortLabel}`
      : getDocTypeLabel(doc.docType);
  const safeTask = doc.meta.taskName
    .trim()
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, '_')
    .slice(0, 36);
  const stamp = doc.meta.date.replace(/-/g, '');
  return `여수엑스포관리_${typeLabel}_${safeTask || '현장안전문서'}_${stamp}.pdf`;
}

export function createDefaultAttendeeRows(
  workerCount: number,
  seedRoles?: string[]
): TbmAttendeeRow[] {
  const count = Math.max(4, Math.min(20, workerCount));
  const roles =
    seedRoles && seedRoles.length > 0
      ? seedRoles
      : ['작업책임자', '안전담당자', '작업원'];
  return Array.from({ length: count }, (_, idx) => ({
    id: `att-${idx + 1}`,
    name: '',
    role: roles[idx] ?? '작업원',
    healthStatus: '양호',
  }));
}

export function deriveTbmEducationItems(
  rawEducation: unknown,
  safetyRules: string[],
  ppeItems: string[]
): TbmEducationRow[] {
  if (Array.isArray(rawEducation) && rawEducation.length > 0) {
    const parsed = rawEducation
      .slice(0, 12)
      .map((item, idx) => {
        const rec =
          typeof item === 'object' && item !== null
            ? (item as Record<string, unknown>)
            : {};
        return {
          id: `tbm-edu-${idx + 1}`,
          category: String(rec.category ?? '').trim() || '안전교육',
          content: String(rec.content ?? '').trim(),
          remark: String(rec.remark ?? '').trim(),
        };
      })
      .filter((row) => row.content.length > 0);
    if (parsed.length > 0) return parsed;
  }

  // Fallback synthesis from safetyRules / ppeItems for older saved docs or minimal AI output
  const fallback: TbmEducationRow[] = [];
  if (safetyRules.length > 0) {
    fallback.push({
      id: 'tbm-edu-1',
      category: '작업 전 안전수칙',
      content: safetyRules.slice(0, 3).join(' / '),
      remark: '전원 복창 확인',
    });
  }
  if (ppeItems.length > 0) {
    fallback.push({
      id: 'tbm-edu-2',
      category: '개인보호구 착용',
      content: `필수 착용 보호구 점검: ${ppeItems.join(', ')}`,
      remark: '착용 상태 확인',
    });
  }
  fallback.push({
    id: `tbm-edu-${fallback.length + 1}`,
    category: '비상대응·연락',
    content:
      '작업 중 이상징후·위험발견 시 즉시 작업중지 후 박람회장 방재실(061-659-2054) 및 시설안전부 통보',
    remark: '2인 1조 준수',
  });
  return fallback;
}

export function normalizeGeneratedSafetyDocument(
  raw: unknown,
  input: SafetyDocInput
): GeneratedSafetyDocument {
  const obj =
    typeof raw === 'object' && raw !== null
      ? (raw as Record<string, unknown>)
      : {};

  const meta = {
    department: input.department,
    industry: input.industry,
    taskName: input.taskName,
    location: input.location,
    equipmentAndMaterials: input.equipmentAndMaterials,
    workerCount: input.workerCount,
    date: input.date,
  };

  if (input.docType === 'risk_assessment') {
    const detected =
      typeof obj.detectedContext === 'object' && obj.detectedContext !== null
        ? (obj.detectedContext as Record<string, unknown>)
        : {};

    const resolvedMeta = {
      department: meta.department,
      industry:
        meta.industry ||
        String(detected.industry ?? '').trim().slice(0, 80) ||
        '현장 안전점검',
      taskName:
        meta.taskName ||
        String(detected.taskName ?? '').trim().slice(0, 120) ||
        '현장 사진 기반 위험성평가',
      location:
        meta.location ||
        String(detected.location ?? '').trim().slice(0, 120) ||
        '현장 촬영 구역',
      equipmentAndMaterials:
        meta.equipmentAndMaterials ||
        String(detected.equipmentAndMaterials ?? '').trim().slice(0, 300) ||
        '현장 사진 식별 장비·시설',
      workerCount: meta.workerCount,
      date: meta.date,
    };

    const rawRows = Array.isArray(obj.rows) ? obj.rows : [];
    const rows: RiskAssessmentRow[] = rawRows
      .slice(0, 12)
      .map((item, idx) => {
        const rec =
          typeof item === 'object' && item !== null
            ? (item as Record<string, unknown>)
            : {};
        const frequency = clampRiskScore(rec.frequency, 2);
        const severity = clampRiskScore(rec.severity, 2);
        const afterFrequency = clampRiskScore(
          rec.afterFrequency,
          Math.max(1, frequency - 1) as RiskScoreValue
        );
        const afterSeverity = clampRiskScore(
          rec.afterSeverity,
          Math.min(severity, 2) as RiskScoreValue
        );
        const hazardFactor =
          String(rec.hazardFactor ?? '').trim() ||
          `현장 유해·위험요인 ${idx + 1}`;
        const subTask =
          String(rec.subTask ?? '').trim().slice(0, 100) ||
          `${resolvedMeta.taskName} (${idx + 1}단계)`;
        const hazardSubFactor =
          String(rec.hazardSubFactor ?? '').trim().slice(0, 100) ||
          hazardFactor.slice(0, 32);
        const combinedText = `${subTask} ${hazardSubFactor} ${hazardFactor}`;
        const hazardCategory =
          String(rec.hazardCategory ?? '').trim().slice(0, 40) ||
          inferHazardCategory(combinedText);
        const accidentType =
          String(rec.accidentType ?? '').trim().slice(0, 40) ||
          inferAccidentOrDiseaseType(combinedText);
        const legalBasis =
          String(rec.legalBasis ?? '').trim().slice(0, 100) ||
          '산업안전보건기준에 관한 규칙';
        const plannedDate =
          String(rec.plannedDate ?? '').trim().slice(0, 20) ||
          resolvedMeta.date;
        const completedDate = String(rec.completedDate ?? '').trim().slice(0, 20);
        const manager =
          String(rec.manager ?? '').trim().slice(0, 40) ||
          resolvedMeta.department ||
          '현장담당자';
        const code =
          String(rec.code ?? '').trim().slice(0, 20) || `1-${idx + 1}`;

        return {
          id: `ra-${idx + 1}`,
          code,
          subTask,
          hazardCategory,
          hazardSubFactor,
          hazardFactor,
          accidentType,
          legalBasis,
          currentMeasure:
            String(rec.currentMeasure ?? '').trim() || '현재 안전조치 확인 필요',
          frequency,
          severity,
          reductionMeasure:
            String(rec.reductionMeasure ?? '').trim() ||
            '공학적·관리적 위험성 감소대책 보완 필요',
          afterFrequency,
          afterSeverity,
          plannedDate,
          completedDate,
          manager,
        };
      });

    const photoFindings = Array.isArray(obj.photoFindings)
      ? obj.photoFindings
          .map((v) => String(v ?? '').trim().slice(0, 220))
          .filter(Boolean)
          .slice(0, MAX_SERVER_HAZARD_PHOTOS)
      : undefined;

    const doc: RiskAssessmentDoc = {
      docType: 'risk_assessment',
      assessmentMode:
        input.assessmentMode === 'photo' ||
        (input.hazardPhotos && input.hazardPhotos.length > 0)
          ? 'photo'
          : 'manual',
      title:
        String(obj.title ?? '').trim() ||
        `${resolvedMeta.taskName} 위험성평가 실시 보고서`,
      guidelineReference:
        String(obj.guidelineReference ?? '').trim() ||
        '고용노동부 고시 「사업장 위험성평가에 관한 지침」 (<붙임 1~3> 공식 양식)',
      assessorName: String(obj.assessorName ?? '').trim().slice(0, 60),
      inspectionTarget:
        String(obj.inspectionTarget ?? '').trim().slice(0, 120) ||
        `${resolvedMeta.location} — ${resolvedMeta.taskName}`,
      meta: resolvedMeta,
      overview:
        String(obj.overview ?? '').trim() ||
        `${resolvedMeta.location}에서 수행하는 ${resolvedMeta.taskName} 작업의 유해·위험요인을 사전 파악하고 3×3 위험성 추정 및 감소대책을 수립함.`,
      rows,
      photoFindings:
        photoFindings && photoFindings.length > 0 ? photoFindings : undefined,
      disclaimer: AI_DRAFT_DISCLAIMER,
    };
    return doc;
  }

  if (input.docType === 'tbm_log') {
    const rawHazards = Array.isArray(obj.hazards) ? obj.hazards : [];
    const hazards: TbmHazardRow[] = rawHazards.slice(0, 10).map((item, idx) => {
      const rec =
        typeof item === 'object' && item !== null
          ? (item as Record<string, unknown>)
          : {};
      return {
        id: `tbm-h-${idx + 1}`,
        hazard:
          String(rec.hazard ?? '').trim() || `주요 위험요인 ${idx + 1}`,
        countermeasure:
          String(rec.countermeasure ?? '').trim() || '현장 안전대책 확인',
        checker: String(rec.checker ?? '').trim() || '작업책임자',
      };
    });

    const safetyRules = Array.isArray(obj.safetyRules)
      ? obj.safetyRules
          .map((v) => String(v ?? '').trim())
          .filter(Boolean)
          .slice(0, 10)
      : [];

    const ppeItems = Array.isArray(obj.ppeItems)
      ? obj.ppeItems
          .map((v) => String(v ?? '').trim())
          .filter(Boolean)
          .slice(0, 10)
      : [];

    const educationItems = deriveTbmEducationItems(
      obj.educationItems,
      safetyRules,
      ppeItems
    );

    const rawQa = Array.isArray(obj.qaItems) ? obj.qaItems : [];
    const qaItems: TbmQaRow[] = rawQa.slice(0, 6).map((item, idx) => {
      const rec =
        typeof item === 'object' && item !== null
          ? (item as Record<string, unknown>)
          : {};
      return {
        id: `tbm-qa-${idx + 1}`,
        question: String(rec.question ?? '').trim() || '현장 작업 관련 질의',
        answer: String(rec.answer ?? '').trim() || '관리감독자 확인 후 조치',
      };
    });

    const suggestedRoles = Array.isArray(obj.attendeeRoles)
      ? obj.attendeeRoles
          .map((v) => String(v ?? '').trim())
          .filter(Boolean)
      : undefined;

    const department =
      input.department?.trim() ||
      String(obj.department ?? '').trim().slice(0, 60) ||
      '시설안전부';

    const doc: TbmLogDoc = {
      docType: 'tbm_log',
      title:
        String(obj.title ?? '').trim() ||
        '작업 전 안전점검회의(TBM) 일지',
      department,
      meta: { ...meta, department },
      workSummary:
        String(obj.workSummary ?? '').trim() ||
        `${input.location}에서 ${input.workerCount}명이 ${input.equipmentAndMaterials}을(를) 사용하여 ${input.taskName}을(를) 실시함.`,
      hazards,
      educationItems,
      safetyRules,
      ppeItems,
      qaItems,
      attendees: createDefaultAttendeeRows(input.workerCount, suggestedRoles),
      approvalLine: 'two_step',
      disclaimer: AI_DRAFT_DISCLAIMER,
    };
    return doc;
  }

  if (input.docType === 'ptw_permit') {
    const ptw = mergePtwDraftWithOfficialTemplate(obj, input);
    const ptwMeta = getPtwPermitMeta(ptw.permitType);
    const doc: PtwPermitDoc = {
      docType: 'ptw_permit',
      title:
        String(obj.title ?? '').trim() ||
        `${ptwMeta.formTitle} — ${input.taskName}`,
      meta: { ...meta, department: ptw.applicantDept },
      ptw,
      approvalLine: 'two_step',
      disclaimer: AI_DRAFT_DISCLAIMER,
    };
    return doc;
  }

  // safety_checklist
  const rawRows = Array.isArray(obj.rows) ? obj.rows : [];
  const rows: SafetyChecklistRow[] = rawRows.slice(0, 12).map((item, idx) => {
    const rec =
      typeof item === 'object' && item !== null
        ? (item as Record<string, unknown>)
        : {};
    const statusRaw = String(rec.status ?? '');
    const status: ChecklistResultStatus =
      statusRaw === '적정' || statusRaw === '부적정' || statusRaw === '해당없음'
        ? statusRaw
        : '적정';
    return {
      id: `sc-${idx + 1}`,
      category: String(rec.category ?? '').trim() || '현장 안전점검',
      item: String(rec.item ?? '').trim() || `점검 항목 ${idx + 1}`,
      standard:
        String(rec.standard ?? '').trim() || '이상 없음 및 안전조치 확보',
      status,
      actionNote: String(rec.actionNote ?? '').trim(),
    };
  });

  const doc: SafetyChecklistDoc = {
    docType: 'safety_checklist',
    title:
      String(obj.title ?? '').trim() || `${input.taskName} 현장 안전점검표`,
    meta,
    inspectionScope:
      String(obj.inspectionScope ?? '').trim() ||
      `${input.location} ${input.taskName} 착수 전·작업 중 핵심 유해위험요인 및 장비·보호구 상태 점검`,
    rows,
    overallNote:
      String(obj.overallNote ?? '').trim() ||
      '부적정 항목 발견 시 즉시 작업 중지 및 보완 완료 후 재개한다.',
    disclaimer: AI_DRAFT_DISCLAIMER,
  };
  return doc;
}
