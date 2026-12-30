import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AI_DRAFT_DISCLAIMER,
  buildGeneratedDocPdfFileName,
  calculateRiskLevel,
  clampRiskScore,
  createDefaultAttendeeRows,
  normalizeGeneratedSafetyDocument,
  validateSafetyDocInput,
} from './safetyDocGenHelpers';
import type { SafetyDocInput } from '../types/safetyDocGen';
import {
  attachmentsToPhotoPayloads,
  extractBase64FromDataUrl,
  isAllowedHazardImageMime,
} from './hazardPhotoUtils';

test('calculateRiskLevel classifies 3x3 risk scores accurately', () => {
  assert.deepEqual(calculateRiskLevel(1, 1), {
    score: 1,
    grade: '하',
    actionRequired: false,
  });
  assert.deepEqual(calculateRiskLevel(1, 2), {
    score: 2,
    grade: '하',
    actionRequired: false,
  });
  assert.deepEqual(calculateRiskLevel(1, 3), {
    score: 3,
    grade: '중',
    actionRequired: true,
  });
  assert.deepEqual(calculateRiskLevel(2, 2), {
    score: 4,
    grade: '중',
    actionRequired: true,
  });
  assert.deepEqual(calculateRiskLevel(2, 3), {
    score: 6,
    grade: '상',
    actionRequired: true,
  });
  assert.deepEqual(calculateRiskLevel(3, 3), {
    score: 9,
    grade: '상',
    actionRequired: true,
  });
});

test('clampRiskScore clamps out-of-range and invalid values', () => {
  assert.equal(clampRiskScore(0), 1);
  assert.equal(clampRiskScore(-2), 1);
  assert.equal(clampRiskScore(2), 2);
  assert.equal(clampRiskScore(9), 3);
  assert.equal(clampRiskScore('invalid', 1), 1);
});

test('validateSafetyDocInput rejects incomplete required fields', () => {
  const missingDoc = validateSafetyDocInput({});
  assert.equal(missingDoc.ok, false);

  const missingIndustry = validateSafetyDocInput({
    docType: 'risk_assessment',
    industry: '   ',
    taskName: '옥상 방수',
    location: '국제관',
  });
  assert.equal(missingIndustry.ok, false);

  const missingTask = validateSafetyDocInput({
    docType: 'tbm_log',
    industry: '전기설비',
    taskName: '',
    location: '전기실',
  });
  assert.equal(missingTask.ok, false);

  const missingLocation = validateSafetyDocInput({
    docType: 'safety_checklist',
    industry: '시설관리',
    taskName: '펌프 점검',
    location: '',
  });
  assert.equal(missingLocation.ok, false);
});

test('validateSafetyDocInput sanitizes values, clamps workerCount, and defaults date/equipment', () => {
  const res = validateSafetyDocInput({
    docType: 'risk_assessment',
    industry: '  건설·방수·도장공사  ',
    taskName: '  국제관 옥상 우레탄 방수  ',
    location: '  국제관 A동 옥상  ',
    equipmentAndMaterials: '',
    workerCount: 120,
    date: 'not-a-date',
  });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.sanitized.industry, '건설·방수·도장공사');
    assert.equal(res.sanitized.taskName, '국제관 옥상 우레탄 방수');
    assert.equal(res.sanitized.location, '국제관 A동 옥상');
    assert.equal(res.sanitized.workerCount, 50);
    assert.match(res.sanitized.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(res.sanitized.equipmentAndMaterials.length > 0);
  }
});

test('normalizeGeneratedSafetyDocument normalizes risk_assessment with clamped scores and disclaimer', () => {
  const input: SafetyDocInput = {
    docType: 'risk_assessment',
    industry: '건설·방수·도장공사',
    taskName: '옥상 우레탄 방수',
    location: '국제관 A동 옥상',
    equipmentAndMaterials: '우레탄, 희석제, 핸드 그라인더',
    workerCount: 5,
    date: '2026-06-15',
  };
  const doc = normalizeGeneratedSafetyDocument(
    {
      title: '국제관 옥상 우레탄 방수 위험성평가표',
      rows: [
        {
          hazardFactor: '옥상 단부 안전난간 미설치 구간 추락',
          currentMeasure: '안전대 착용 권고',
          frequency: 9,
          severity: 3,
          reductionMeasure: '가설 안전난간(상부 1.1m) 및 수직구명줄 설치',
          afterFrequency: 0,
          afterSeverity: 2,
        },
      ],
    },
    input
  );

  assert.equal(doc.docType, 'risk_assessment');
  assert.equal(doc.disclaimer, AI_DRAFT_DISCLAIMER);
  assert.equal(doc.disclaimer, 'AI 작성 초안입니다. 현장 확인 후 사용하세요.');
  if (doc.docType === 'risk_assessment') {
    assert.equal(doc.rows.length, 1);
    assert.equal(doc.rows[0].code, '1-1');
    assert.equal(doc.rows[0].accidentType, '사고 ① 떨어짐');
    assert.equal(doc.rows[0].frequency, 3);
    assert.equal(doc.rows[0].severity, 3);
    assert.equal(doc.rows[0].afterFrequency, 1);
    assert.equal(doc.rows[0].afterSeverity, 2);
    assert.equal(doc.rows[0].plannedDate, '2026-06-15');
    assert.ok(doc.inspectionTarget && doc.inspectionTarget.includes('국제관 A동 옥상'));
  }
});

test('normalizeGeneratedSafetyDocument normalizes tbm_log sections and attendees', () => {
  const input: SafetyDocInput = {
    docType: 'tbm_log',
    industry: '전기·통신·소방설비',
    taskName: 'VCB 차단기 정기점검',
    location: '지하 1층 전기실',
    equipmentAndMaterials: '검전기, LOTO, 절연장갑',
    workerCount: 6,
    date: '2026-06-15',
  };
  const doc = normalizeGeneratedSafetyDocument(
    {
      workSummary: '정전 확인 후 특고압 VCB 차단기 절연저항 측정 및 단자 조임 점검',
      hazards: [{ hazard: '잔류전하 미방전 감전', countermeasure: '방전봉 접지 후 검전' }],
      safetyRules: ['LOTO 시건 및 꼬리표 부착'],
      ppeItems: ['특고압 절연장갑', '절연화'],
      qaItems: [{ question: '정전 승인 담당자는 누구인가요?', answer: '전기안전관리자 입회 후 개방합니다.' }],
      attendeeRoles: ['전기안전관리자', '작업반장', '점검원'],
    },
    input
  );

  assert.equal(doc.docType, 'tbm_log');
  assert.equal(doc.disclaimer, AI_DRAFT_DISCLAIMER);
  if (doc.docType === 'tbm_log') {
    assert.equal(doc.hazards.length, 1);
    assert.equal(doc.attendees.length, 6);
    assert.equal(doc.attendees[0].role, '전기안전관리자');
    assert.equal(doc.attendees[5].role, '작업원');
  }
});

test('normalizeGeneratedSafetyDocument normalizes safety_checklist status values', () => {
  const input: SafetyDocInput = {
    docType: 'safety_checklist',
    industry: '시설유지보수·관리',
    taskName: '지하 집수정 수중펌프 인양',
    location: '지하 2층 집수정',
    equipmentAndMaterials: '복합가스측정기, 송풍기, 체인블록',
    workerCount: 4,
    date: '2026-06-15',
  };
  const doc = normalizeGeneratedSafetyDocument(
    {
      rows: [
        {
          category: '밀폐공간 출입 전',
          item: '산소 및 황화수소 농도 측정',
          standard: 'O2 18~23.5%, H2S 10ppm 미만',
          status: '부적정',
          actionNote: '송풍기 15분 추가 가동',
        },
        {
          category: '양중작업',
          item: '체인블록 훅 해지장치 확인',
          standard: '변형·균열 없음',
          status: 'unknown-status',
          actionNote: '',
        },
      ],
    },
    input
  );

  assert.equal(doc.docType, 'safety_checklist');
  assert.equal(doc.disclaimer, AI_DRAFT_DISCLAIMER);
  if (doc.docType === 'safety_checklist') {
    assert.equal(doc.rows[0].status, '부적정');
    assert.equal(doc.rows[1].status, '적정');
  }
});

test('createDefaultAttendeeRows keeps at least 4 and at most 20 rows', () => {
  assert.equal(createDefaultAttendeeRows(2).length, 4);
  assert.equal(createDefaultAttendeeRows(7).length, 7);
  assert.equal(createDefaultAttendeeRows(45).length, 20);
});

test('buildGeneratedDocPdfFileName removes illegal characters and appends .pdf', () => {
  const input: SafetyDocInput = {
    docType: 'risk_assessment',
    industry: '건설',
    taskName: '옥상 방수/도장: A*동?',
    location: '국제관',
    equipmentAndMaterials: '우레탄',
    workerCount: 4,
    date: '2026-06-15',
  };
  const doc = normalizeGeneratedSafetyDocument({}, input);
  const fileName = buildGeneratedDocPdfFileName(doc);
  assert.equal(fileName, '여수엑스포관리_위험성평가표_옥상_방수도장_A동_20260615.pdf');
});

test('validateSafetyDocInput enforces photo requirements and blocks unsafe MIME types in photo mode', () => {
  const noPhoto = validateSafetyDocInput({
    docType: 'risk_assessment',
    assessmentMode: 'photo',
    hazardPhotos: [],
  });
  assert.equal(noPhoto.ok, false);

  const svgRejected = validateSafetyDocInput({
    docType: 'risk_assessment',
    assessmentMode: 'photo',
    hazardPhotos: [
      {
        id: 'p1',
        mimeType: 'image/svg+xml' as unknown as 'image/jpeg',
        base64: 'PHN2Zz48L3N2Zz4=',
      },
    ],
  });
  assert.equal(svgRejected.ok, false);

  const tooMany = validateSafetyDocInput({
    docType: 'risk_assessment',
    assessmentMode: 'photo',
    hazardPhotos: Array.from({ length: 5 }, (_, i) => ({
      id: `p${i}`,
      mimeType: 'image/jpeg' as const,
      base64: '/9j/4AAQSkZJRg==',
    })),
  });
  assert.equal(tooMany.ok, false);

  const validPhotoOnly = validateSafetyDocInput({
    docType: 'risk_assessment',
    assessmentMode: 'photo',
    industry: '',
    taskName: '',
    location: '',
    photoNote: '옥상 단부 작업 전 촬영',
    hazardPhotos: [
      {
        id: 'p1',
        mimeType: 'image/jpeg',
        base64: '/9j/4AAQSkZJRg==',
        caption: '난간 미설치 구간',
      },
    ],
  });
  assert.equal(validPhotoOnly.ok, true);
  if (validPhotoOnly.ok) {
    assert.equal(validPhotoOnly.sanitized.assessmentMode, 'photo');
    assert.equal(validPhotoOnly.sanitized.hazardPhotos?.length, 1);
    assert.equal(validPhotoOnly.sanitized.photoNote, '옥상 단부 작업 전 촬영');
  }
});

test('normalizeGeneratedSafetyDocument fills blank metadata from detectedContext and keeps photoFindings', () => {
  const input: SafetyDocInput = {
    docType: 'risk_assessment',
    assessmentMode: 'photo',
    industry: '',
    taskName: '',
    location: '',
    equipmentAndMaterials: '',
    workerCount: 3,
    date: '2026-06-15',
    hazardPhotos: [
      { id: 'p1', mimeType: 'image/jpeg', base64: '/9j/4AAQSkZJRg==' },
    ],
  };

  const doc = normalizeGeneratedSafetyDocument(
    {
      title: '임시 분전반 노출 배선 위험성평가표',
      detectedContext: {
        industry: '전기·통신·소방설비',
        taskName: '가설 분전반 전원 인출 및 점검',
        location: '실외 작업장 임시 분전반 구역',
        equipmentAndMaterials: '이동식 분전반, 누전차단기(ELB), 연장 케이블',
      },
      photoFindings: ['[사진 1] 가설 분전반 외함 문 개방 및 충전부 방호판 미설치'],
      rows: [
        {
          hazardFactor: '[사진 1] 개방된 분전반 충전부 접촉 감전',
          currentMeasure: '고무장갑 미착용 상태 접근',
          frequency: 2,
          severity: 3,
          reductionMeasure: '분전반 충전부 절연 방호판 설치 및 외함 시건장치 부착',
          afterFrequency: 1,
          afterSeverity: 2,
        },
      ],
    },
    input
  );

  assert.equal(doc.docType, 'risk_assessment');
  assert.equal(doc.disclaimer, AI_DRAFT_DISCLAIMER);
  if (doc.docType === 'risk_assessment') {
    assert.equal(doc.assessmentMode, 'photo');
    assert.equal(doc.meta.industry, '전기·통신·소방설비');
    assert.equal(doc.meta.taskName, '가설 분전반 전원 인출 및 점검');
    assert.equal(doc.photoFindings?.length, 1);
  }
});

test('hazardPhotoUtils extracts valid base64 data URLs and blocks invalid schemes', () => {
  assert.equal(isAllowedHazardImageMime('image/jpeg'), true);
  assert.equal(isAllowedHazardImageMime('image/svg+xml'), false);

  const parsed = extractBase64FromDataUrl('data:image/jpeg;base64,/9j/4AAQSkZJRg==');
  assert.deepEqual(parsed, {
    mimeType: 'image/jpeg',
    base64: '/9j/4AAQSkZJRg==',
  });
  assert.equal(extractBase64FromDataUrl('data:image/svg+xml;base64,PHN2Zz4='), null);
  assert.equal(extractBase64FromDataUrl('javascript:alert(1)'), null);

  const payloads = attachmentsToPhotoPayloads([
    {
      id: 'photo-1',
      dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
      mimeType: 'image/png',
      caption: '현장 배관 누수 구간',
    },
  ]);
  assert.equal(payloads.length, 1);
  assert.equal(payloads[0].mimeType, 'image/png');
  assert.equal(payloads[0].caption, '현장 배관 누수 구간');
});

test('validateSafetyDocInput accepts ptw_permit with ptwType and department', () => {
  const res = validateSafetyDocInput({
    docType: 'ptw_permit',
    ptwType: 'confined',
    department: '  시설안전부  ',
    industry: '시설유지보수·관리',
    taskName: '지하 집수정 슬러지 청소',
    location: '국제관 지하 2층 집수정',
    equipmentAndMaterials: '복합가스측정기, 송풍기',
    workerCount: 3,
    date: '2026-06-15',
  });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.sanitized.docType, 'ptw_permit');
    assert.equal(res.sanitized.ptwType, 'confined');
    assert.equal(res.sanitized.department, '시설안전부');
  }
});

test('normalizeGeneratedSafetyDocument normalizes revised tbm_log department, checker, and educationItems', () => {
  const input: SafetyDocInput = {
    docType: 'tbm_log',
    department: '사업운영부',
    industry: '전기·통신·소방설비',
    taskName: '분전반 점검',
    location: '국제관 전기실',
    equipmentAndMaterials: '검전기, 절연장갑',
    workerCount: 4,
    date: '2026-06-15',
  };
  const doc = normalizeGeneratedSafetyDocument(
    {
      department: '시설안전부',
      hazards: [
        {
          hazard: '충전부 접촉 감전',
          countermeasure: '정전 확인 및 LOTO 시건',
          checker: '전기안전관리자',
        },
      ],
      educationItems: [
        {
          category: '감전예방',
          content: '절연장갑 착용 및 검전 절차 준수',
          note: '전원 교육',
        },
      ],
    },
    input
  );
  assert.equal(doc.docType, 'tbm_log');
  if (doc.docType === 'tbm_log') {
    assert.equal(doc.department, '사업운영부');
    assert.equal(doc.hazards[0].checker, '전기안전관리자');
    assert.equal(doc.educationItems.length, 1);
    assert.equal(doc.educationItems[0].category, '감전예방');
  }
});

test('normalizeGeneratedSafetyDocument merges AI ptw_permit draft onto official checklist and formats PDF filename', () => {
  const input: SafetyDocInput = {
    docType: 'ptw_permit',
    ptwType: 'hotwork',
    department: '시설안전부',
    industry: '시설관리·기계설비',
    taskName: '냉각탑 배관 용접',
    location: '국제관 옥상',
    equipmentAndMaterials: '용접기, 불티비산방지포',
    workerCount: 3,
    date: '2026-06-15',
  };
  const doc = normalizeGeneratedSafetyDocument(
    {
      title: '화기작업 허가서 - 냉각탑 배관 용접',
      ptwType: 'hotwork',
      workOverview: '옥상 냉각탑 노후 배관 교체 용접 작업',
      requiredCheckIds: ['hot-1', 'hot-3', 'hot-10', 'hot-14', 'hot-18'],
      attachments: ['작업계획서', '소화기목록'],
      specialNotes: '작업 종료 후 30분 이상 잔불 감시',
      supplementaryTypes: ['height'],
    },
    input
  );

  assert.equal(doc.docType, 'ptw_permit');
  assert.equal(doc.disclaimer, AI_DRAFT_DISCLAIMER);
  if (doc.docType === 'ptw_permit') {
    assert.equal(doc.ptw.permitType, 'hotwork');
    assert.equal(doc.ptw.safetyChecks.length, 18);
    assert.equal(doc.ptw.safetyChecks.find((c) => c.id === 'hot-1')?.required, true);
    assert.equal(doc.ptw.safetyChecks.find((c) => c.id === 'hot-3')?.required, true);
    assert.equal(doc.ptw.safetyChecks.find((c) => c.id === 'hot-4')?.required, false);
    assert.equal(doc.ptw.attachments.includes('작업계획서'), true);
    assert.equal(doc.ptw.supplementaryPermits.find((s) => s.id === 'height')?.enabled, true);
    assert.equal(doc.ptw.supplementaryPermits.find((s) => s.id === 'confined')?.enabled, false);
    const fileName = buildGeneratedDocPdfFileName(doc);
    assert.equal(fileName, '여수엑스포관리_안전작업허가서_화기작업_냉각탑_배관_용접_20260615.pdf');
  }
});
