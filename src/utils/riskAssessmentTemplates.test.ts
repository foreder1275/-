import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createBlankRiskAssessmentDoc,
  getHighRiskActionRows,
  HIGH_RISK_ACTION_THRESHOLD,
  hydrateOfficialRiskRow,
  inferAccidentOrDiseaseType,
  inferHazardCategory,
  OFFICIAL_ACCIDENT_AND_DISEASE_OPTIONS,
  OFFICIAL_ACCIDENT_TYPES,
  OFFICIAL_DISEASE_TYPES,
  OFFICIAL_HAZARD_CATEGORIES,
  OFFICIAL_RISK_ASSESSMENT_PDF_URL,
} from './riskAssessmentTemplates';
import type { RiskAssessmentRow, SafetyDocInput } from '../types/safetyDocGen';

test('official <붙임 1> accident & disease catalog matches exact attached PDF counts', () => {
  assert.equal(OFFICIAL_ACCIDENT_TYPES.length, 15);
  assert.equal(OFFICIAL_DISEASE_TYPES.length, 5);
  assert.equal(OFFICIAL_ACCIDENT_AND_DISEASE_OPTIONS.length, 20);
  assert.equal(OFFICIAL_ACCIDENT_TYPES[0], '① 떨어짐');
  assert.equal(OFFICIAL_ACCIDENT_TYPES[14], '⑮ 기타');
  assert.equal(OFFICIAL_DISEASE_TYPES[0], '① 진폐');
  assert.equal(OFFICIAL_DISEASE_TYPES[4], '⑤ 기타');
  assert.ok(OFFICIAL_HAZARD_CATEGORIES.includes('전기적 요인'));
  assert.equal(
    OFFICIAL_RISK_ASSESSMENT_PDF_URL,
    '/assets/aistudio/_________b3d39668.pdf'
  );
});

test('getHighRiskActionRows filters rows with score >= 4 for <붙임 3>', () => {
  const rows: RiskAssessmentRow[] = [
    {
      id: '1',
      hazardFactor: '경미 위험',
      currentMeasure: '기본 조치',
      frequency: 1,
      severity: 3, // score 3 (< 4)
      reductionMeasure: '교육',
      afterFrequency: 1,
      afterSeverity: 2,
    },
    {
      id: '2',
      hazardFactor: '추락 위험',
      currentMeasure: '안전모 착용',
      frequency: 2,
      severity: 2, // score 4 (>= 4)
      reductionMeasure: '안전난간 설치',
      afterFrequency: 1,
      afterSeverity: 2,
    },
    {
      id: '3',
      hazardFactor: '감전 위험',
      currentMeasure: '절연장갑 미착용',
      frequency: 3,
      severity: 3, // score 9 (>= 4)
      reductionMeasure: '전원 차단 및 LOTO',
      afterFrequency: 1,
      afterSeverity: 2,
    },
  ];

  assert.equal(HIGH_RISK_ACTION_THRESHOLD, 4);
  const filtered = getHighRiskActionRows(rows);
  assert.deepEqual(
    filtered.map((r) => r.id),
    ['2', '3']
  );
});

test('inferAccidentOrDiseaseType and inferHazardCategory classify Korean hazard descriptions', () => {
  assert.equal(
    inferAccidentOrDiseaseType('옥상 단부 고소작업 중 추락 위험'),
    '사고 ① 떨어짐'
  );
  assert.equal(
    inferAccidentOrDiseaseType('분전반 활선 접촉으로 인한 감전 사고'),
    '사고 ⑨ 감전'
  );
  assert.equal(
    inferAccidentOrDiseaseType('아크 용접 불티 비산으로 화재 발생'),
    '사고 ⑪ 화재'
  );
  assert.equal(
    inferAccidentOrDiseaseType('지하 펌프실 밀폐공간 황화수소 질식'),
    '사고 ⑭ 화학물질 누출·접촉'
  );
  assert.equal(
    inferAccidentOrDiseaseType('고소음 장비 가동으로 인한 난청 우려'),
    '질병 ③ 난청'
  );

  assert.equal(inferHazardCategory('분전반 누전 감전 위험'), '전기적 요인');
  assert.equal(inferHazardCategory('우레탄 신나 유증기 폭발'), '화학(물질)적 요인');
  assert.equal(inferHazardCategory('그라인더 회전체 끼임'), '기계적 요인');
});

test('hydrateOfficialRiskRow backfills legacy minimal rows with official <붙임 1~3> defaults', () => {
  const legacyRow: RiskAssessmentRow = {
    id: 'legacy-1',
    hazardFactor: '배전반 활선 작업 중 감전 위험',
    currentMeasure: '절연장갑 비치',
    frequency: 2,
    severity: 3,
    reductionMeasure: '전원 차단 및 검전기 확인',
    afterFrequency: 1,
    afterSeverity: 2,
  };

  const hydrated = hydrateOfficialRiskRow(
    legacyRow,
    0,
    '전기실 배전반 점검',
    '2026-05-01'
  );
  assert.equal(hydrated.code, '1-1');
  assert.equal(hydrated.subTask, '전기실 배전반 점검');
  assert.equal(hydrated.hazardCategory, '전기적 요인');
  assert.equal(hydrated.accidentType, '사고 ⑨ 감전');
  assert.equal(hydrated.plannedDate, '2026-05-01');
  assert.equal(hydrated.manager, '현장담당자');
});

test('createBlankRiskAssessmentDoc builds a ready-to-edit <붙임 1~3> document with high-risk starter rows', () => {
  const input: SafetyDocInput = {
    docType: 'risk_assessment',
    department: '시설안전부',
    industry: '시설유지보수',
    taskName: '국제관 옥상 방수 도장',
    location: '국제관 A동 옥상',
    equipmentAndMaterials: '고소작업대, 우레탄 도료',
    workerCount: 4,
    date: '2026-05-10',
  };

  const doc = createBlankRiskAssessmentDoc(input, {
    assessorName: '김안전',
    disclaimer: '※ 현장 확인 후 사용하세요.',
  });

  assert.equal(doc.docType, 'risk_assessment');
  assert.equal(doc.assessorName, '김안전');
  assert.match(doc.inspectionTarget ?? '', /국제관 A동 옥상/);
  assert.equal(doc.rows.length, 3);
  assert.equal(getHighRiskActionRows(doc.rows).length, 2);
  assert.equal(doc.rows[0].code, '1-1');
  assert.equal(doc.rows[1].code, '1-2');
});
