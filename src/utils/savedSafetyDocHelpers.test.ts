import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFirestoreSafetyDocPayload,
  filterSavedSafetyDocs,
  getSafetyDocSummaryMetric,
  parseSavedSafetyDocFromFirestore,
  SAFETY_DOC_LIMITS,
} from './savedSafetyDocHelpers';
import type {
  PtwPermitDoc,
  RiskAssessmentDoc,
  SafetyChecklistDoc,
  TbmLogDoc,
} from '../types/safetyDocGen';
import { createDefaultPtwPermitData } from './ptwTemplates';

const SAMPLE_RISK_DOC: RiskAssessmentDoc = {
  docType: 'risk_assessment',
  assessmentMode: 'photo',
  title: '박람회장 옥상 냉각탑 배관 용접 위험성평가표',
  guidelineReference: '고용노동부 고시 사업장 위험성평가에 관한 지침',
  meta: {
    industry: '시설관리·기계설비',
    taskName: '냉각탑 배관 용접 보수',
    location: '여수엑스포 국제관 옥상',
    equipmentAndMaterials: '아크용접기, 그라인더, 불티비산방지포',
    workerCount: 4,
    date: '2026-04-15',
  },
  overview: '옥상 냉각탑 노후 배관 교체 및 용접 작업에 따른 위험요인 평가',
  rows: [
    {
      id: 'ra-1',
      hazardFactor: '용접 불티 비산으로 인근 보온재 착화 및 화재 발생',
      currentMeasure: '소화기 1대 비치',
      frequency: 2,
      severity: 3,
      reductionMeasure: '불티비산방지포 설치 및 화기감시자 전담 배치',
      afterFrequency: 1,
      afterSeverity: 2,
    },
  ],
  photoFindings: ['배관 하부 가연성 보온재 노출 및 방화포 미설치'],
  attachedPhotos: [
    {
      id: 'photo-1',
      dataUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/',
      mimeType: 'image/jpeg',
      caption: '현장 사진 1',
      finding: '가연물 근접',
    },
  ],
  approvalLine: 'two_step',
  disclaimer: 'AI 작성 초안입니다. 현장 확인 후 사용하세요.',
};

const SAMPLE_TBM_DOC: TbmLogDoc = {
  docType: 'tbm_log',
  title: '전시관 고소작업대 조명 교체 TBM 일지',
  department: '시설안전부',
  meta: {
    industry: '전기·조명설비',
    taskName: '천장 LED 투광등 교체',
    location: '국제관 2층 로비',
    equipmentAndMaterials: '시저형 고소작업대, 절연장갑, 검전기',
    workerCount: 3,
    date: '2026-04-16',
  },
  workSummary: '로비 상부 6m 높이 LED 투광등 교체 작업 전 안전점검회의',
  hazards: [
    {
      id: 'h-1',
      hazard: '고소작업대 과상승·협착 위험',
      countermeasure: '과상승방지장치 작동 확인 및 신호수 배치',
      checker: '작업반장',
    },
  ],
  educationItems: [
    {
      id: 'edu-1',
      category: '작업 전 안전수칙',
      content: '안전모 턱끈 체결 및 안전대 고리 상시 체결',
      remark: '전원 교육 완료',
    },
  ],
  safetyRules: ['안전모 턱끈 체결 및 안전대 고리 상시 체결'],
  ppeItems: ['안전모(ABE)', '안전대', '절연장갑'],
  qaItems: [
    {
      id: 'qa-1',
      question: '하부 통제 구역은 어디까지 설정하나요?',
      answer: '작업 반경 3m 이내 라바콘 및 안전띠로 전면 통제합니다.',
    },
  ],
  attendees: [
    { id: 'a-1', name: '김현장', role: '작업반장', healthStatus: '양호' },
    { id: 'a-2', name: '이전기', role: '전공', healthStatus: '양호' },
  ],
  approvalLine: 'two_step',
  disclaimer: 'AI 작성 초안입니다. 현장 확인 후 사용하세요.',
};

const SAMPLE_CHECKLIST_DOC: SafetyChecklistDoc = {
  docType: 'safety_checklist',
  title: '지하 기계실 밀폐공간 안전점검표',
  meta: {
    industry: '시설관리·위생배관',
    taskName: '집수정 슬러지 청소',
    location: '컨벤션홀 지하 2층 기계실',
    equipmentAndMaterials: '복합가스측정기, 급배기 송풍기, 삼각대',
    workerCount: 2,
    date: '2026-04-17',
  },
  inspectionScope: '밀폐공간 작업 전 산소·유해가스 농도 및 환기설비 점검',
  rows: [
    {
      id: 'c-1',
      category: '가스농도 측정',
      item: '작업 전 산소(18~23.5%)·황화수소(10ppm 미만) 측정',
      standard: '복합가스측정기 측정 기록지 작성',
      status: '부적정',
      actionNote: '교정 만료 측정기 교체 필요',
    },
  ],
  overallNote: '측정기 교체 및 30분 사전 환기 후 작업 개시',
  approvalLine: 'three_step',
  disclaimer: 'AI 작성 초안입니다. 현장 확인 후 사용하세요.',
};

const SAMPLE_PTW_DOC: PtwPermitDoc = (() => {
  const ptw = createDefaultPtwPermitData({
    ptwType: 'hotwork',
    department: '시설안전부',
    taskName: '노후 냉수배관 용접 보수',
    location: '국제관 A동 기계실 배관실',
    equipmentAndMaterials: '아크용접기, 불티비산방지포, 소화기',
    date: '2026-04-18',
  });
  ptw.permitNumber = 'PTW-2026-0418';
  ptw.safetyChecks[0].required = true;
  ptw.safetyChecks[0].checked = true;
  ptw.safetyChecks[1].required = true;
  ptw.specialNotes = '불티비산방지포 설치 및 작업 종료 후 30분 잔불 감시';
  return {
    docType: 'ptw_permit',
    title: '화기작업 허가서 - 노후 냉수배관 용접 보수',
    meta: {
      department: '시설안전부',
      industry: '시설관리·기계설비',
      taskName: '노후 냉수배관 용접 보수',
      location: '국제관 A동 기계실 배관실',
      equipmentAndMaterials: '아크용접기, 불티비산방지포, 소화기',
      workerCount: 3,
      date: '2026-04-18',
    },
    ptw,
    approvalLine: 'two_step',
    disclaimer: 'AI 작성 초안입니다. 현장 확인 후 사용하세요.',
  };
})();

test('buildFirestoreSafetyDocPayload strips base64 attachedPhotos and row before/after photos while preserving <붙임 1~3> fields', () => {
  const richRiskDoc: RiskAssessmentDoc = {
    ...SAMPLE_RISK_DOC,
    assessorName: '홍길동',
    inspectionTarget: '여수엑스포 국제관 옥상 — 냉각탑 배관 용접',
    rows: [
      {
        ...SAMPLE_RISK_DOC.rows[0],
        code: '1-1',
        subTask: '냉각탑 배관 용접',
        hazardCategory: '화학(물질)적 요인',
        hazardSubFactor: '불티 비산 및 가연성 보온재',
        accidentType: '사고 ⑪ 화재',
        legalBasis: '안전보건규칙 제241조',
        plannedDate: '2026-04-15',
        completedDate: '2026-04-16',
        manager: '김안전',
        beforePhotoDataUrl: 'data:image/jpeg;base64,AAAA',
        afterPhotoDataUrl: 'data:image/jpeg;base64,BBBB',
      },
    ],
  };
  const payload = buildFirestoreSafetyDocPayload(richRiskDoc, 'uid_worker_1', 'sdoc_ra_123');

  assert.equal('attachedPhotos' in (payload as unknown as Record<string, unknown>), false);
  assert.equal(payload.docType, 'risk_assessment');
  assert.equal(payload.assessmentMode, 'photo');
  assert.equal(payload.approvalLine, 'two_step');
  assert.equal(payload.assessorName, '홍길동');
  assert.equal(payload.inspectionTarget, '여수엑스포 국제관 옥상 — 냉각탑 배관 용접');
  assert.deepEqual(payload.photoFindings, ['배관 하부 가연성 보온재 노출 및 방화포 미설치']);
  assert.equal(payload.riskRows.length, 1);
  assert.equal(payload.riskRows[0].code, '1-1');
  assert.equal(payload.riskRows[0].accidentType, '사고 ⑪ 화재');
  assert.equal(payload.riskRows[0].legalBasis, '안전보건규칙 제241조');
  assert.equal('beforePhotoDataUrl' in payload.riskRows[0], false);
  assert.equal('afterPhotoDataUrl' in payload.riskRows[0], false);
  assert.equal(payload.riskRows[0].frequency, 2);
  assert.equal(payload.riskRows[0].severity, 3);
  assert.deepEqual(payload.tbmHazards, []);
  assert.deepEqual(payload.checklistRows, []);
});

test('round-trips risk_assessment, tbm_log, safety_checklist, and ptw_permit through Firestore native payload cleanly', () => {
  const richRiskDoc: RiskAssessmentDoc = {
    ...SAMPLE_RISK_DOC,
    assessorName: '홍길동',
    inspectionTarget: '여수엑스포 국제관 옥상',
    rows: [
      {
        ...SAMPLE_RISK_DOC.rows[0],
        code: '1-1',
        subTask: '냉각탑 배관 용접',
        hazardCategory: '화학(물질)적 요인',
        hazardSubFactor: '불티 비산',
        accidentType: '사고 ⑪ 화재',
        legalBasis: '안전보건규칙 제241조',
        plannedDate: '2026-04-15',
        completedDate: '2026-04-16',
        manager: '김안전',
      },
    ],
  };
  const docs = [richRiskDoc, SAMPLE_TBM_DOC, SAMPLE_CHECKLIST_DOC, SAMPLE_PTW_DOC];
  for (const doc of docs) {
    const payload = buildFirestoreSafetyDocPayload(doc, 'uid_worker_1', `sdoc_${doc.docType}_1`);
    const parsed = parseSavedSafetyDocFromFirestore(payload.id, {
      ...payload,
      createdAt: '2026-04-15T01:00:00.000Z',
      updatedAt: '2026-04-15T02:00:00.000Z',
    });

    assert.ok(parsed);
    assert.equal(parsed.docType, doc.docType);
    assert.equal(parsed.title, doc.title);
    assert.equal(parsed.approvalLine, doc.approvalLine);
    assert.equal(parsed.document.docType, doc.docType);
    if (parsed.document.docType === 'risk_assessment') {
      assert.equal(parsed.document.assessorName, '홍길동');
      assert.equal(parsed.document.inspectionTarget, '여수엑스포 국제관 옥상');
      assert.equal(parsed.document.rows[0].code, '1-1');
      assert.equal(parsed.document.rows[0].accidentType, '사고 ⑪ 화재');
      assert.equal(parsed.document.rows[0].manager, '김안전');
    }
    if (parsed.document.docType === 'tbm_log') {
      assert.equal(parsed.document.department, '시설안전부');
      assert.equal(parsed.document.hazards[0].checker, '작업반장');
      assert.equal(parsed.document.educationItems.length, 1);
      assert.equal(parsed.document.educationItems[0].remark, '전원 교육 완료');
      assert.equal(parsed.document.attendees.length, 2);
      assert.equal(parsed.document.qaItems.length, 1);
    }
    if (parsed.document.docType === 'safety_checklist') {
      assert.equal(parsed.document.rows[0].status, '부적정');
      assert.equal(parsed.document.overallNote, SAMPLE_CHECKLIST_DOC.overallNote);
    }
    if (parsed.document.docType === 'ptw_permit') {
      assert.equal(parsed.document.ptw.permitType, 'hotwork');
      assert.equal(parsed.document.ptw.permitNumber, 'PTW-2026-0418');
      assert.equal(parsed.document.ptw.safetyChecks.length, 18);
      assert.equal(parsed.document.ptw.safetyChecks[0].required, true);
      assert.equal(parsed.document.ptw.safetyChecks[0].checked, true);
      assert.equal(parsed.document.ptw.safetyChecks[1].required, true);
      assert.equal(parsed.document.ptw.specialNotes, SAMPLE_PTW_DOC.ptw.specialNotes);
    }
  }
});

test('buildFirestoreSafetyDocPayload clamps oversized strings, workerCount, and array lengths to blueprint limits', () => {
  const oversizedDoc: RiskAssessmentDoc = {
    ...SAMPLE_RISK_DOC,
    title: '가'.repeat(300),
    overview: '나'.repeat(3500),
    meta: {
      ...SAMPLE_RISK_DOC.meta,
      workerCount: 9999,
      date: 'invalid-date',
    },
    rows: Array.from({ length: 45 }, (_, i) => ({
      ...SAMPLE_RISK_DOC.rows[0],
      id: `row-${i}`,
    })),
  };

  const payload = buildFirestoreSafetyDocPayload(oversizedDoc, 'uid_worker_1', 'sdoc_ra_cap');
  assert.equal(payload.title.length, SAFETY_DOC_LIMITS.title);
  assert.equal(payload.summaryText.length, SAFETY_DOC_LIMITS.summaryText);
  assert.equal(payload.workerCount, 500);
  assert.match(payload.workDate, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(payload.riskRows.length, SAFETY_DOC_LIMITS.maxRiskRows);
});

test('filterSavedSafetyDocs filters by docType and keyword and sorts newest updatedAt first', () => {
  const r1 = parseSavedSafetyDocFromFirestore('id1', {
    ...buildFirestoreSafetyDocPayload(SAMPLE_RISK_DOC, 'u1', 'id1'),
    createdAt: '2026-04-15T01:00:00.000Z',
    updatedAt: '2026-04-15T03:00:00.000Z',
  })!;
  const r2 = parseSavedSafetyDocFromFirestore('id2', {
    ...buildFirestoreSafetyDocPayload(SAMPLE_TBM_DOC, 'u1', 'id2'),
    createdAt: '2026-04-16T01:00:00.000Z',
    updatedAt: '2026-04-16T05:00:00.000Z',
  })!;
  const r3 = parseSavedSafetyDocFromFirestore('id3', {
    ...buildFirestoreSafetyDocPayload(SAMPLE_CHECKLIST_DOC, 'u1', 'id3'),
    createdAt: '2026-04-17T01:00:00.000Z',
    updatedAt: '2026-04-17T02:00:00.000Z',
  })!;
  const r4 = parseSavedSafetyDocFromFirestore('id4', {
    ...buildFirestoreSafetyDocPayload(SAMPLE_PTW_DOC, 'u1', 'id4'),
    createdAt: '2026-04-18T01:00:00.000Z',
    updatedAt: '2026-04-18T06:00:00.000Z',
  })!;

  const allSorted = filterSavedSafetyDocs([r1, r2, r3, r4], 'all');
  assert.deepEqual(
    allSorted.map((x) => x.id),
    ['id4', 'id3', 'id2', 'id1']
  );

  const onlyTbm = filterSavedSafetyDocs([r1, r2, r3, r4], 'tbm_log');
  assert.equal(onlyTbm.length, 1);
  assert.equal(onlyTbm[0].id, 'id2');

  const onlyPtw = filterSavedSafetyDocs([r1, r2, r3, r4], 'ptw_permit');
  assert.equal(onlyPtw.length, 1);
  assert.equal(onlyPtw[0].id, 'id4');

  const keywordMatch = filterSavedSafetyDocs([r1, r2, r3, r4], 'all', '냉각탑');
  assert.equal(keywordMatch.length, 1);
  assert.equal(keywordMatch[0].id, 'id1');

  assert.match(getSafetyDocSummaryMetric(r1), /사진 기반 · 위험요인 1건/);
  assert.match(getSafetyDocSummaryMetric(r2), /위험요인 1건 · 안전교육 1건/);
  assert.match(getSafetyDocSummaryMetric(r3), /부적정 1건/);
  assert.match(getSafetyDocSummaryMetric(r4), /화기작업 · 필수조치 \d+건 \(확인 1건\)/);
});
