import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultPtwPermitData,
  getOfficialPtwChecklistTemplate,
  getOfficialSupplementaryPermits,
  mergePtwDraftWithOfficialTemplate,
  PTW_PERMIT_OPTIONS,
} from './ptwTemplates';
import type { SafetyDocInput } from '../types/safetyDocGen';

function makeInput(ptwType: SafetyDocInput['ptwType'], overrides: Partial<SafetyDocInput> = {}): SafetyDocInput {
  return {
    docType: 'ptw_permit',
    ptwType,
    department: '시설안전부',
    industry: '시설관리',
    taskName: '현장 정비작업',
    location: '여수박람회장',
    equipmentAndMaterials: '표준 공구 및 안전장구',
    workerCount: 3,
    date: '2026-06-15',
    ...overrides,
  };
}

test('all 6 official PTW permit templates match official checklist and supplementary counts', () => {
  assert.equal(PTW_PERMIT_OPTIONS.length, 6);

  assert.equal(getOfficialPtwChecklistTemplate('general').length, 9);
  assert.equal(getOfficialPtwChecklistTemplate('hotwork').length, 18);
  assert.equal(getOfficialPtwChecklistTemplate('electrical').length, 11);
  assert.equal(getOfficialPtwChecklistTemplate('confined').length, 12);
  assert.equal(getOfficialPtwChecklistTemplate('height').length, 9);
  assert.equal(getOfficialPtwChecklistTemplate('diving').length, 12);

  assert.equal(getOfficialSupplementaryPermits('general').length, 6);
  assert.equal(getOfficialSupplementaryPermits('hotwork').length, 4);
  assert.equal(getOfficialSupplementaryPermits('electrical').length, 0);
  assert.equal(getOfficialSupplementaryPermits('confined').length, 0);
  assert.equal(getOfficialSupplementaryPermits('height').length, 0);
  assert.equal(getOfficialSupplementaryPermits('diving').length, 0);
});

test('createDefaultPtwPermitData initializes type-specific sections cleanly', () => {
  const confined = createDefaultPtwPermitData(
    makeInput('confined', {
      location: '지하 집수정',
      taskName: '슬러지 청소',
    })
  );
  assert.equal(confined.gasMeasurements.length, 4);
  assert.match(confined.gasMeasurements[0].substance, /산소/);
  assert.equal(confined.applicantDept, '시설안전부');

  const electrical = createDefaultPtwPermitData(
    makeInput('electrical', {
      location: '지하 전기실',
      taskName: '차단기 점검',
    })
  );
  assert.match(electrical.specialNotes, /잠금장치/);

  const diving = createDefaultPtwPermitData(
    makeInput('diving', {
      location: '빅오 해상무대',
      taskName: '수중 구조물 점검',
    })
  );
  assert.equal(diving.divingMethod, '표면공급');
  assert.equal(diving.divingCrew.length, 2);
  assert.equal(diving.divingHazards.length, 2);
});

test('mergePtwDraftWithOfficialTemplate applies requiredCheckIds, diving fields, and hazards safely', () => {
  const merged = mergePtwDraftWithOfficialTemplate(
    {
      requiredCheckIds: ['div-1', 'div-6', 'div-12'],
      specialNotes: '조류 속도 및 시야 수시 확인',
      divingPort: '여수신항(박람회장)',
      divingFacility: '빅오 해상분수대 하부',
      divingDepth: '6m',
      divingMethod: '스쿠버',
      divingEquipment: '스쿠버 호흡기, 통화장치',
      divingHazards: [
        { hazard: '수중 시야 불량 및 부유물 충돌', measure: '유도 로프 설치 및 안전요원 상시 통화' },
      ],
    },
    makeInput('diving', {
      department: '사업운영부',
      location: '빅오 해상분수대',
      taskName: '수중 노즐 점검',
    })
  );

  assert.equal(merged.permitType, 'diving');
  assert.equal(merged.safetyChecks.find((item) => item.id === 'div-1')?.required, true);
  assert.equal(merged.safetyChecks.find((item) => item.id === 'div-6')?.required, true);
  assert.equal(merged.divingMethod, '스쿠버');
  assert.equal(merged.divingFacility, '빅오 해상분수대 하부');
  assert.equal(merged.divingHazards.length, 1);
  assert.match(merged.divingHazards[0].hazard, /시야 불량/);
});
