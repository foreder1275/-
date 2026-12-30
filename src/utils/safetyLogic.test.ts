import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COMPANY_DEPARTMENTS,
  HAZARD_OPTIONS,
  SAFETY_DOCUMENTS,
} from '../data/documents';
import {
  ACCIDENT_CHART_PAGE_COUNT,
  ACCIDENT_CHART_PDF_URL,
  AGENCY_CONTACTS,
  COMMAND_CONTACTS,
  CONTRACTOR_CONTACTS,
  EMERGENCY_CONTACTS,
  EMERGENCY_ROLE_DUTIES,
  FAQ_ITEMS,
  INCIDENT_PROCEDURE_MATRIX,
  INCIDENT_RESPONSE_STEPS,
  INITIAL_REPORT_CHECKLIST,
  INITIAL_SEED_CHECKLISTS,
  TENANT_FACILITY_CONTACTS,
} from '../data/faqAndContacts';
import {
  filterFormTemplates,
  FORM_TEMPLATES,
  getFormsForDocument,
} from '../data/forms';
import {
  filterIso45001Documents,
  ISO45001_DOCUMENTS,
} from '../data/iso45001';
import {
  buildChecklistPdfFileName,
  buildChecklistReportData,
  wrapCanvasText,
} from './checklistExport';
import {
  detectDevicePlatform,
  isStandaloneDisplayMode,
} from './pwaHelpers';
import {
  detectDownloadEnvironment,
  sanitizeDownloadFileName,
  selectDownloadStrategy,
  uint8ArrayToBase64,
} from './fileDownload';
import {
  popNavHistory,
  pushNavHistory,
  resolveBackAction,
  shouldConfirmAppExit,
  type NavSnapshot,
} from './backNavigation';
import {
  calculateChecklistProgress,
  createOrderChecklist,
  filterRequiredDocuments,
  searchAndFilterDocuments,
  toggleHazardSelection,
} from './safetyLogic';
import { DEFAULT_DRAFT } from './storage';

test('HAZARD_OPTIONS contains exactly 6 hazard choices including diving', () => {
  assert.equal(HAZARD_OPTIONS.length, 6);
  assert.deepEqual(
    HAZARD_OPTIONS.map((h) => h.id),
    ['none', 'hotwork', 'electrical', 'confined', 'height', 'diving']
  );
});

test('toggleHazardSelection enforces mutual exclusivity with none and allows returning to empty unselected state', () => {
  assert.deepEqual(toggleHazardSelection([], 'none'), ['none']);
  assert.deepEqual(toggleHazardSelection(['none'], 'none'), []);
  assert.deepEqual(toggleHazardSelection(['none'], 'height'), ['height']);
  assert.deepEqual(toggleHazardSelection(['height'], 'hotwork'), [
    'height',
    'hotwork',
  ]);
  assert.deepEqual(toggleHazardSelection(['height', 'hotwork'], 'none'), [
    'none',
  ]);
  assert.deepEqual(toggleHazardSelection(['height'], 'height'), []);
});

test('Initial diagnosis state defaults to unselected and filterRequiredDocuments returns empty when contractType is null', () => {
  assert.equal(DEFAULT_DRAFT.contractType, null);
  assert.deepEqual(DEFAULT_DRAFT.hazards, []);
  assert.equal(DEFAULT_DRAFT.workTitle, '');
  assert.deepEqual(DEFAULT_DRAFT.checkedDocIds, []);
  assert.deepEqual(filterRequiredDocuments(null, []), []);
  assert.deepEqual(filterRequiredDocuments(null, ['height', 'hotwork']), []);
});

test('filterRequiredDocuments for simple service with no hazards excludes construction and hazard-only docs', () => {
  const matched = filterRequiredDocuments('service', ['none']);
  const ids = new Set(matched.map((m) => m.document.id));

  assert.equal(ids.has('doc-qualified-contractor'), true);
  assert.equal(ids.has('doc-safety-plan'), true);
  assert.equal(ids.has('doc-service-safety-cost'), true);
  const serviceCostDoc = matched.find((m) => m.document.id === 'doc-service-safety-cost');
  assert.equal(serviceCostDoc?.level, 'conditional');
  assert.equal(serviceCostDoc?.matchedReason, '용역 조건부');
  assert.equal(ids.has('doc-risk-assessment'), true);
  assert.equal(ids.has('doc-tbm-log'), true);
  assert.equal(ids.has('doc-ppe-check'), true);

  // Construction-only and hazard-only should be excluded
  assert.equal(ids.has('doc-safety-budget'), false);
  assert.equal(ids.has('doc-ptw'), false);
  assert.equal(ids.has('doc-work-plan'), false);
  assert.equal(ids.has('doc-confined-program'), false);
  assert.equal(ids.has('doc-diving-plan'), false);

  // Duplicate doc-safety-level-eval is merged into doc-qualified-contractor
  assert.equal(ids.has('doc-safety-level-eval'), false);
  const evalDoc = matched.find(
    (m) => m.document.id === 'doc-qualified-contractor'
  );
  assert.equal(evalDoc?.level, 'mandatory');
  assert.equal(
    evalDoc?.document.title,
    '수급업체 안전보건 관리 평가표 (적격업체 선정)'
  );
  const evalText = JSON.stringify(evalDoc?.document);
  for (const requiredPhrase of [
    '안전보건관리체계 20점',
    '실행수준 35점',
    '운영관리 25점',
    '재해발생 수준 20점',
    '방폭',
    'S등급',
    '화재·폭발·질식',
    'A등급',
    '재해발생 위험',
    'B등급',
    '일반작업',
    'C등급',
  ]) {
    assert.equal(
      evalText.includes(requiredPhrase),
      true,
      `Missing evaluation criteria phrase: ${requiredPhrase}`
    );
  }
});

test('filterRequiredDocuments for construction with height and hotwork adds PTW, work plan, hotwork plan, special edu, and budget', () => {
  const matched = filterRequiredDocuments('construction', ['height', 'hotwork']);
  const ids = new Set(matched.map((m) => m.document.id));

  assert.equal(ids.has('doc-safety-budget'), true);
  assert.equal(ids.has('doc-service-safety-cost'), false);
  assert.equal(ids.has('doc-ptw'), true);
  assert.equal(ids.has('doc-work-plan'), true);
  assert.equal(ids.has('doc-hotwork-plan'), true);
  assert.equal(ids.has('doc-special-edu-health'), true);
  assert.equal(ids.has('doc-hotwork-aftercheck'), true);

  // Confined space, electrical & diving docs should NOT be included
  assert.equal(ids.has('doc-confined-program'), false);
  assert.equal(ids.has('doc-electrical-loto'), false);
  assert.equal(ids.has('doc-diving-plan'), false);
});

test('filterRequiredDocuments for diving returns diving plan, diving log, PTW, and special edu', () => {
  const maintenanceMatched = filterRequiredDocuments('maintenance', ['diving']);
  const divingDocs = new Set(maintenanceMatched.map((m) => m.document.id));
  const maintenanceCostDoc = maintenanceMatched.find(
    (m) => m.document.id === 'doc-service-safety-cost'
  );
  assert.equal(divingDocs.has('doc-service-safety-cost'), true);
  assert.equal(maintenanceCostDoc?.level, 'conditional');
  assert.equal(maintenanceCostDoc?.matchedReason, '도급 조건부');
  assert.equal(divingDocs.has('doc-safety-budget'), false);
  assert.equal(divingDocs.has('doc-diving-plan'), true);
  assert.equal(divingDocs.has('doc-diving-log'), true);
  assert.equal(divingDocs.has('doc-ptw'), true);
  assert.equal(divingDocs.has('doc-special-edu-health'), true);
  assert.equal(divingDocs.has('doc-confined-program'), false);
});

test('calculateChecklistProgress computes accurate totals and ignores irrelevant checked IDs', () => {
  const matched = filterRequiredDocuments('service', ['none']);
  const firstTwoIds = matched.slice(0, 2).map((m) => m.document.id);
  const progress = calculateChecklistProgress(matched, [
    ...firstTwoIds,
    'doc-non-existent-or-filtered-out',
  ]);

  assert.equal(progress.totalCount, matched.length);
  assert.equal(progress.checkedCount, 2);
  assert.equal(
    progress.percentage,
    Math.round((2 / matched.length) * 100)
  );
  assert.equal(
    progress.byStage.pre_contract.total +
      progress.byStage.pre_work.total +
      progress.byStage.during_work.total,
    matched.length
  );
});

test('searchAndFilterDocuments filters by Korean keyword, stage, and owner', () => {
  const confinedResults = searchAndFilterDocuments(SAFETY_DOCUMENTS, {
    query: '밀폐',
    stage: 'all',
    owner: 'all',
  });
  assert.equal(confinedResults.length >= 2, true);
  assert.equal(
    confinedResults.some((d) => d.id === 'doc-confined-program'),
    true
  );

  const divingResults = searchAndFilterDocuments(SAFETY_DOCUMENTS, {
    query: '잠수',
    stage: 'all',
    owner: 'all',
  });
  assert.equal(divingResults.length >= 2, true);
  assert.equal(
    divingResults.some((d) => d.id === 'doc-diving-plan'),
    true
  );
  assert.equal(
    divingResults.some((d) => d.id === 'doc-diving-log'),
    true
  );

  const preContractOwner = searchAndFilterDocuments(SAFETY_DOCUMENTS, {
    query: '',
    stage: 'pre_contract',
    owner: '발주부서',
  });
  assert.equal(
    preContractOwner.every(
      (d) => d.stage === 'pre_contract' && d.owner === '발주부서'
    ),
    true
  );
});

test('createOrderChecklist validates non-empty title and filters stale checked IDs', () => {
  assert.throws(
    () =>
      createOrderChecklist({
        title: '   ',
        vendorName: '테스트업체',
        department: '사업운영부',
        contractType: 'service',
        hazards: ['none'],
        checkedDocIds: [],
      }),
    /발주 건명/
  );

  const project = createOrderChecklist({
    title: '국제관 옥상 방수공사',
    vendorName: '(주)여수건설',
    department: '시설안전부',
    contractType: 'construction',
    hazards: ['height'],
    checkedDocIds: ['doc-qualified-contractor', 'doc-confined-program'],
  });

  assert.equal(project.title, '국제관 옥상 방수공사');
  assert.equal(project.department, '시설안전부');
  assert.deepEqual(project.checkedDocIds, ['doc-qualified-contractor']);
});

test('FORM_TEMPLATES registers all 15 official forms and filters cleanly', () => {
  assert.equal(FORM_TEMPLATES.length, 15);

  const preContractForms = filterFormTemplates(FORM_TEMPLATES, {
    query: '',
    stage: 'pre_contract',
  });
  assert.equal(preContractForms.length, 6);

  const preWorkForms = filterFormTemplates(FORM_TEMPLATES, {
    query: '',
    stage: 'pre_work',
  });
  assert.equal(preWorkForms.length, 6);
  assert.equal(
    preWorkForms.some((f) => f.id === 'form-confined-suffocation-checklist'),
    true
  );

  const suffocationSearch = filterFormTemplates(FORM_TEMPLATES, {
    query: '질식사고',
    stage: 'pre_work',
  });
  assert.equal(
    suffocationSearch.some((f) => f.id === 'form-confined-suffocation-checklist'),
    true
  );

  const confinedProgramForms = getFormsForDocument('doc-confined-program');
  assert.equal(
    confinedProgramForms.some(
      (f) => f.id === 'form-confined-suffocation-checklist'
    ),
    true
  );

  const confinedGasLogForms = getFormsForDocument('doc-confined-gas-log');
  assert.equal(
    confinedGasLogForms.some(
      (f) => f.id === 'form-confined-suffocation-checklist'
    ),
    true
  );

  const duringWorkForms = filterFormTemplates(FORM_TEMPLATES, {
    query: '',
    stage: 'during_work',
  });
  assert.equal(duringWorkForms.length, 3);
  assert.deepEqual(
    duringWorkForms.map((f) => f.id),
    [
      'form-tbm-log',
      'form-emergency-contact-network',
      'form-worker-work-stop-notice',
    ]
  );

  const emergencySearch = filterFormTemplates(FORM_TEMPLATES, {
    query: '비상연락망',
    stage: 'during_work',
  });
  assert.equal(
    emergencySearch.some((f) => f.id === 'form-emergency-contact-network'),
    true
  );

  const workStopSearch = filterFormTemplates(FORM_TEMPLATES, {
    query: '작업중지권',
    stage: 'during_work',
  });
  assert.equal(
    workStopSearch.some((f) => f.id === 'form-worker-work-stop-notice'),
    true
  );

  const emergencyDocForms = getFormsForDocument('doc-emergency-stop-notice');
  assert.equal(
    emergencyDocForms.some((f) => f.id === 'form-emergency-contact-network'),
    true
  );
  assert.equal(
    emergencyDocForms.some((f) => f.id === 'form-worker-work-stop-notice'),
    true
  );

  const divingForms = filterFormTemplates(FORM_TEMPLATES, {
    query: '잠수',
    stage: 'all',
  });
  assert.equal(divingForms.length, 1);
  assert.equal(divingForms[0].id, 'form-ptw-bundle');

  const specialTermsForms = filterFormTemplates(FORM_TEMPLATES, {
    query: '계약특수조건',
    stage: 'all',
  });
  assert.equal(specialTermsForms.length, 1);
  assert.equal(specialTermsForms[0].id, 'form-safety-special-terms');

  const pledgeSearchForms = filterFormTemplates(FORM_TEMPLATES, {
    query: '이행서약서',
    stage: 'all',
  });
  assert.equal(
    pledgeSearchForms.some((f) => f.id === 'form-safety-pledge'),
    true
  );

  const councilSearchForms = filterFormTemplates(FORM_TEMPLATES, {
    query: '안전보건협의체',
    stage: 'pre_work',
  });
  assert.equal(
    councilSearchForms.some((f) => f.id === 'form-safety-council-plan-minutes'),
    true
  );

  const infoConfirmForms = filterFormTemplates(FORM_TEMPLATES, {
    query: '정보 제공 확인서',
    stage: 'pre_work',
  });
  assert.equal(
    infoConfirmForms.some((f) => f.id === 'form-safety-info-confirmation'),
    true
  );

  const councilRelatedForms = getFormsForDocument('doc-safety-council');
  assert.equal(
    councilRelatedForms.some((f) => f.id === 'form-safety-council-plan-minutes'),
    true
  );
  assert.equal(
    councilRelatedForms.some((f) => f.id === 'form-safety-info-confirmation'),
    true
  );

  const riskForms = getFormsForDocument('doc-risk-assessment');
  assert.equal(riskForms.length, 1);
  assert.equal(riskForms[0].id, 'form-risk-assessment-bundle');

  const pledgeForms = getFormsForDocument('doc-safety-pledge');
  assert.equal(pledgeForms[0]?.id, 'form-safety-pledge');
  assert.equal(
    pledgeForms.some((f) => f.id === 'form-safety-special-terms'),
    true
  );

  const planForms = getFormsForDocument('doc-safety-plan');
  assert.equal(planForms.some((f) => f.id === 'form-safety-management-plan'), true);

  const evalForms = getFormsForDocument('doc-qualified-contractor');
  assert.equal(
    evalForms.some((f) => f.id === 'form-contractor-safety-eval'),
    true
  );
  assert.equal(
    evalForms.some((f) => f.id === 'form-safety-level-eval-guide'),
    true
  );
});

test('Official 4 departments are registered and no legacy department names remain', () => {
  const deptNames = COMPANY_DEPARTMENTS.map((d) => d.name).sort();
  assert.deepEqual(deptNames, ['감사팀', '경영기획부', '사업운영부', '시설안전부']);

  const allText = JSON.stringify({
    SAFETY_DOCUMENTS,
    FAQ_ITEMS,
    EMERGENCY_CONTACTS,
    INCIDENT_RESPONSE_STEPS,
    INITIAL_SEED_CHECKLISTS,
  });

  for (const legacy of [
    '안전보건관리팀',
    '안전보건총괄팀',
    '시설관리팀',
    '시설운영팀',
    '총무경영팀',
    '남해테크시스템',
    '여수클린',
  ]) {
    assert.equal(
      allText.includes(legacy),
      false,
      `Legacy name found: ${legacy}`
    );
  }

  for (const vendor of [
    '흥안실업(주)',
    '(주)동성엘레베이터',
    '(주)사람과기술',
    '(주)신성CNS',
  ]) {
    assert.equal(
      allText.includes(vendor),
      true,
      `Official vendor missing: ${vendor}`
    );
  }

  const safetyDept = EMERGENCY_CONTACTS.find((c) => c.id === 'contact-safety-dept');
  assert.equal(safetyDept?.role, '안전보건 총괄');
  assert.deepEqual(safetyDept?.phones, ['061-659-2041', '061-659-2042']);

  const yemcNames = EMERGENCY_CONTACTS.filter((c) => c.category === 'internal').map(
    (c) => c.name
  );
  assert.deepEqual(yemcNames, [
    '시설안전부',
    '사업운영부 (시설관리 파트)',
    '(야간·휴일) 당직',
    '박람회장 방재실',
  ]);

  const ygpaContacts = EMERGENCY_CONTACTS.filter((c) => c.category === 'ygpa');
  assert.equal(ygpaContacts.length, 3);
  assert.deepEqual(ygpaContacts[0].phones, [
    '061-797-4548',
    '061-797-4563',
    '010-2985-2134',
  ]);

  const coastGuard = EMERGENCY_CONTACTS.find(
    (c) => c.id === 'contact-yeosu-coastguard'
  );
  assert.deepEqual(coastGuard?.phones, [
    '119',
    '061-840-2442',
    '061-840-2000',
    '061-840-2600',
  ]);

  const moel = EMERGENCY_CONTACTS.find((c) => c.id === 'contact-moel');
  assert.equal(moel?.name, '고용노동부 여수지청 산재예방감독과');
  assert.equal(moel?.phone, '061-650-0136');

  const kosha = EMERGENCY_CONTACTS.find((c) => c.id === 'contact-kosha');
  assert.equal(kosha?.role, '위험성평가 기술지원 및 밀폐공간 장비 대여 등');
});

test('Revised YGPA-YEMC accident situation management chart, directory, procedures, duties, and 4-page PDF are complete and consistent', () => {
  assert.equal(
    ACCIDENT_CHART_PDF_URL,
    '/assets/aistudio/_______________________1bbc97b3.pdf'
  );
  assert.equal(ACCIDENT_CHART_PAGE_COUNT, 4);
  const chartDiskPath = `public${ACCIDENT_CHART_PDF_URL}`;
  assert.equal(fs.existsSync(chartDiskPath), true, 'Revised chart PDF must exist on disk');
  assert.equal(
    fs.readFileSync(chartDiskPath).subarray(0, 5).toString('ascii'),
    '%PDF-'
  );

  // 2-1. Command contacts: 4 YGPA 본사 + 3 YGPA 해양복합사업단 + 9 YEMC = 16
  assert.equal(COMMAND_CONTACTS.length, 16);
  assert.equal(
    COMMAND_CONTACTS.filter((c) => c.orgGroup === 'YGPA (본사)').length,
    4
  );
  assert.equal(
    COMMAND_CONTACTS.filter((c) => c.orgGroup === 'YGPA (해양복합사업단)').length,
    3
  );
  assert.equal(
    COMMAND_CONTACTS.filter((c) => c.orgGroup === 'YEMC').length,
    9
  );
  const yemcCeo = COMMAND_CONTACTS.find((c) => c.id === 'cmd-yemc-ceo');
  assert.equal(yemcCeo?.personName, '김우석');
  assert.equal(yemcCeo?.mobilePhone, '010-5622-6705');
  const ygpaPrimary = COMMAND_CONTACTS.find(
    (c) => c.id === 'cmd-ygpa-marine-safety'
  );
  assert.equal(ygpaPrimary?.personName, '손우현');
  assert.deepEqual(ygpaPrimary?.officePhones, ['061-797-4548', '061-797-4563']);

  // 2-2. Contractors (3 companies incl. 24h control center) + 1 partner (Kakao Mobility) = 5 entries
  assert.equal(CONTRACTOR_CONTACTS.length, 5);
  assert.equal(
    CONTRACTOR_CONTACTS.some(
      (c) => c.companyName === '카카오모빌리티' && c.managerName === '이광영 팀장'
    ),
    true
  );
  assert.equal(
    CONTRACTOR_CONTACTS.some(
      (c) =>
        c.isControlCenter &&
        c.officePhones.some((p) => p.number === '061-659-2054')
    ),
    true
  );

  // 2-3. 5 emergency/disaster response agencies
  assert.deepEqual(
    AGENCY_CONTACTS.map((a) => a.agencyName),
    ['여수소방서', '여수경찰서', '여수해양경찰서', '여수시청', '여수지방해양수산청']
  );

  // 3. 5-step normal vs major incident procedure matrix
  assert.equal(INCIDENT_PROCEDURE_MATRIX.length, 5);
  assert.equal(INCIDENT_RESPONSE_STEPS.length, 5);

  // 4. 8 role duties + 5 required initial report items (6W) + 9 tenant/direct facilities
  assert.equal(EMERGENCY_ROLE_DUTIES.length, 8);
  assert.equal(INITIAL_REPORT_CHECKLIST.length, 5);
  assert.equal(TENANT_FACILITY_CONTACTS.length, 9);
  assert.equal(
    TENANT_FACILITY_CONTACTS.some(
      (f) => f.name === '스카이타워' && f.phone === '061-659-2065'
    ),
    true
  );
  assert.equal(
    TENANT_FACILITY_CONTACTS.some(
      (f) => f.name === '여수청소년해양교육원' && f.phone === '061-651-1222'
    ),
    true
  );
});

test('Verified current Korean OSH Act and SAPA citations have no outdated or misnumbered articles', () => {
  const byId = new Map(SAFETY_DOCUMENTS.map((d) => [d.id, d]));

  // Art. 64(2) joint inspection + Art. 172 fine (5M KRW), Art. 65(1) -> Art. 170 fine
  const joint = byId.get('doc-joint-inspection');
  assert.equal(joint?.legalBasis.includes('제64조 제1항 제2호'), true);
  assert.equal(joint?.legalBasis.includes('제2항 (합동점검)'), true);
  assert.equal(joint?.nonComplianceRisk.includes('제172조'), true);

  const council = byId.get('doc-safety-council');
  assert.equal(council?.nonComplianceRisk.includes('제172조'), true);
  assert.equal(council?.nonComplianceRisk.includes('제170조'), true);

  // Special education fine cap: 30M KRW (Art. 175(2))
  const specialEdu = byId.get('doc-special-edu-health');
  assert.equal(specialEdu?.nonComplianceRisk.includes('3천만 원 이하'), true);

  // Diving uses diving rules (533, 536의2, 544~548), NOT high-pressure chamber rules (549/551)
  const divingPlan = byId.get('doc-diving-plan');
  const divingLog = byId.get('doc-diving-log');
  assert.equal(divingPlan?.legalBasis.includes('제544조~제548조'), true);
  assert.equal(divingLog?.legalBasis.includes('제536조의2'), true);
  assert.equal(divingLog?.legalBasis.includes('제549조'), false);
  assert.equal(divingLog?.legalBasis.includes('제551조'), false);

  // Confined space uses updated statutory name & Art. 621 headcount
  const confinedProgram = byId.get('doc-confined-program');
  const confinedLog = byId.get('doc-confined-gas-log');
  assert.equal(confinedProgram?.title, '밀폐공간 작업 프로그램 및 가스측정 계획');
  assert.equal(confinedLog?.legalBasis.includes('제621조'), true);

  // Serious accident immediate reporting uses OSH Act 3-month threshold
  const faq8 = FAQ_ITEMS.find((f) => f.id === 'faq-8');
  assert.equal(faq8?.answer.includes('3개월 이상 요양'), true);
  assert.equal(faq8?.answer.includes('6개월 이상 치료'), true);
});

test('checklistExport builds accurate report data, sanitized PDF filename, and wrapped text', () => {
  const seed = INITIAL_SEED_CHECKLISTS[0];
  const fixedDate = new Date('2026-11-30T09:00:00+09:00');
  const report = buildChecklistReportData(seed, fixedDate);

  assert.equal(report.title, seed.title);
  assert.equal(report.department, '사업운영부');
  assert.equal(report.vendorName, '흥안실업(주)');
  assert.equal(report.stages.length, 3);
  const totalFromStages = report.stages.reduce((sum, s) => sum + s.totalCount, 0);
  const checkedFromStages = report.stages.reduce(
    (sum, s) => sum + s.checkedCount,
    0
  );
  assert.equal(totalFromStages, report.totalCount);
  assert.equal(checkedFromStages, report.checkedCount);

  const fileName = buildChecklistPdfFileName('빅오/해상:점검*공사?', fixedDate);
  assert.equal(fileName, '여수엑스포관리_체크리스트_빅오해상점검공사_20261130.pdf');

  const wrapped = wrapCanvasText('가나다라마바사아자차', 40, (s) => s.length * 10);
  assert.deepEqual(wrapped, ['가나다라', '마바사아', '자차']);
});

test('ISO45001_DOCUMENTS registers 21 법령, 3 사규, M-01, P-01~P-15, G-01~G-26 in order and filters by level and keyword', () => {
  assert.equal(ISO45001_DOCUMENTS.length, 66);

  const laws = filterIso45001Documents(ISO45001_DOCUMENTS, {
    query: '',
    level: 'law',
  });
  const regulations = filterIso45001Documents(ISO45001_DOCUMENTS, {
    query: '',
    level: 'regulation',
  });
  const manuals = filterIso45001Documents(ISO45001_DOCUMENTS, {
    query: '',
    level: 'manual',
  });
  const procedures = filterIso45001Documents(ISO45001_DOCUMENTS, {
    query: '',
    level: 'procedure',
  });
  const guides = filterIso45001Documents(ISO45001_DOCUMENTS, {
    query: '',
    level: 'guide',
  });

  assert.equal(laws.length, 21);
  assert.equal(regulations.length, 3);
  assert.equal(manuals.length, 1);
  assert.equal(procedures.length, 15);
  assert.equal(guides.length, 26);

  assert.deepEqual(
    laws.map((d) => d.title),
    [
      '중대재해 처벌 등에 관한 법률',
      '중대재해 처벌 등에 관한 법률 시행령',
      '산업안전보건법',
      '산업안전보건법 시행령',
      '산업안전보건법 시행규칙',
      '산업안전보건기준에 관한 규칙',
      '사업장 위험성평가에 관한 지침',
      '위험물안전관리법',
      '위험물안전관리법 시행령',
      '위험물안전관리법 시행규칙',
      '전남광주통합특별시 위험물 안전관리 조례',
      '건설기술 진흥법',
      '건설기술 진흥법 시행령',
      '건설기술 진흥법 시행규칙',
      '건설업 산업안전보건관리비 계상 및 사용기준',
      '건설공사 안전관리 업무수행 지침',
      '건설산업기본법',
      '시설물의 안전 및 유지관리에 관한 특별법',
      '건설기계관리법',
      '전기공사업법',
      '소방시설공사업법',
    ]
  );

  const ordinanceSearch = filterIso45001Documents(ISO45001_DOCUMENTS, {
    query: '조례',
    level: 'law',
  });
  assert.equal(ordinanceSearch.length, 1);
  assert.equal(ordinanceSearch[0].docCode, '조례 제229호');

  const hazmatLawSearch = filterIso45001Documents(ISO45001_DOCUMENTS, {
    query: '위험물',
    level: 'law',
  });
  assert.equal(hazmatLawSearch.length, 4);

  const constructionTechSearch = filterIso45001Documents(ISO45001_DOCUMENTS, {
    query: '건설기술 진흥법',
    level: 'law',
  });
  assert.equal(constructionTechSearch.length, 3);

  const oshBudgetNoticeSearch = filterIso45001Documents(ISO45001_DOCUMENTS, {
    query: '산안비',
    level: 'law',
  });
  assert.equal(oshBudgetNoticeSearch.some((d) => d.id === 'law-15'), true);

  const facilitySafetySearch = filterIso45001Documents(ISO45001_DOCUMENTS, {
    query: '시설물',
    level: 'law',
  });
  assert.equal(facilitySafetySearch.some((d) => d.id === 'law-18'), true);

  const electricalFireSearch = filterIso45001Documents(ISO45001_DOCUMENTS, {
    query: '전기공사업법',
    level: 'law',
  });
  assert.equal(electricalFireSearch.length, 1);
  assert.equal(electricalFireSearch[0].id, 'law-20');

  const fireFacilitySearch = filterIso45001Documents(ISO45001_DOCUMENTS, {
    query: '소방시설공사업법',
    level: 'law',
  });
  assert.equal(fireFacilitySearch.length, 1);
  assert.equal(fireFacilitySearch[0].id, 'law-21');

  assert.deepEqual(
    regulations.map((d) => d.docCode),
    ['규정 제30호', '규정 제31호', '규정 제69호']
  );

  assert.deepEqual(
    procedures.map((d) => d.docCode),
    Array.from({ length: 15 }, (_, idx) => `P-${String(idx + 1).padStart(2, '0')}`)
  );

  assert.deepEqual(
    guides.map((d) => d.docCode),
    Array.from({ length: 26 }, (_, idx) => `G-${String(idx + 1).padStart(2, '0')}`)
  );

  const regSearch = filterIso45001Documents(ISO45001_DOCUMENTS, {
    query: '산업안전보건 관리규정',
    level: 'regulation',
  });
  assert.equal(regSearch.length, 1);
  assert.equal(regSearch[0].docCode, '규정 제69호');

  const auditSearch = filterIso45001Documents(ISO45001_DOCUMENTS, {
    query: '내부심사',
    level: 'procedure',
  });
  assert.equal(auditSearch.some((d) => d.docCode === 'P-06'), true);

  const eduSearch = filterIso45001Documents(ISO45001_DOCUMENTS, {
    query: '교육훈련',
    level: 'procedure',
  });
  assert.equal(eduSearch.length, 1);
  assert.equal(eduSearch[0].docCode, 'P-11');

  const g01Search = filterIso45001Documents(ISO45001_DOCUMENTS, {
    query: '공연',
    level: 'guide',
  });
  assert.equal(g01Search.length, 1);
  assert.equal(g01Search[0].docCode, 'G-01');

  const confinedSearch = filterIso45001Documents(ISO45001_DOCUMENTS, {
    query: '밀폐공간',
    level: 'guide',
  });
  assert.equal(confinedSearch.some((d) => d.docCode === 'G-21'), true);

  const vdtSearch = filterIso45001Documents(ISO45001_DOCUMENTS, {
    query: 'VDT',
    level: 'guide',
  });
  assert.equal(vdtSearch.length, 1);
  assert.equal(vdtSearch[0].docCode, 'G-24');

  const contractorGuideSearch = filterIso45001Documents(ISO45001_DOCUMENTS, {
    query: '도급인',
    level: 'guide',
  });
  assert.equal(contractorGuideSearch.some((d) => d.docCode === 'G-26'), true);

  const ptwSearch = filterIso45001Documents(ISO45001_DOCUMENTS, {
    query: '안전작업허가',
    level: 'guide',
  });
  assert.equal(ptwSearch.length, 1);
  assert.equal(ptwSearch[0].docCode, 'G-16');
  assert.equal(ptwSearch[0].revisedDate, '2026.11.25.');
});

test('PWA helpers detect mobile, tablet, and desktop accurately and required PWA icon files exist with exact PNG dimensions', () => {
  assert.deepEqual(
    detectDevicePlatform(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
      5
    ),
    { device: 'mobile', isIOS: true, isAndroid: false }
  );
  assert.deepEqual(
    detectDevicePlatform(
      'Mozilla/5.0 (Linux; Android 14; SM-S928N) AppleWebKit/537.36 Chrome/126.0.0.0 Mobile Safari/537.36',
      5
    ),
    { device: 'mobile', isIOS: false, isAndroid: true }
  );
  assert.deepEqual(
    detectDevicePlatform(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15',
      5
    ),
    { device: 'tablet', isIOS: true, isAndroid: false }
  );
  assert.deepEqual(
    detectDevicePlatform(
      'Mozilla/5.0 (Linux; Android 14; SM-X910) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
      5
    ),
    { device: 'tablet', isIOS: false, isAndroid: true }
  );
  assert.deepEqual(
    detectDevicePlatform(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
      0
    ),
    { device: 'desktop', isIOS: false, isAndroid: false }
  );

  assert.equal(isStandaloneDisplayMode(true, false), true);
  assert.equal(isStandaloneDisplayMode(false, true), true);
  assert.equal(isStandaloneDisplayMode(false, false), false);

  assert.equal(fs.existsSync('public/icon.svg'), true);
  assert.equal(fs.existsSync('public/yemc-logo-vector.svg'), true);
  const vectorSvg = fs.readFileSync('public/yemc-logo-vector.svg', 'utf8');
  assert.equal(vectorSvg.includes('<path id="Orange_Wave"'), true);
  assert.equal(vectorSvg.includes('<path id="Green_Wave"'), true);
  assert.equal(vectorSvg.includes('<path id="Blue_Wave"'), true);
  assert.equal(vectorSvg.includes('<image'), false);

  const capConfig = JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8'));
  assert.equal(capConfig.appName, 'YEMC Safety');
  const indexHtml = fs.readFileSync('index.html', 'utf8');
  assert.equal(
    indexHtml.includes('name="apple-mobile-web-app-title" content="YEMC Safety"'),
    true
  );

  const expectedPngs: [string, number, number][] = [
    ['public/pwa-192x192.png', 192, 192],
    ['public/pwa-512x512.png', 512, 512],
    ['public/pwa-maskable-512x512.png', 512, 512],
    ['public/apple-touch-icon.png', 180, 180],
  ];
  for (const [filePath, width, height] of expectedPngs) {
    const buf = fs.readFileSync(filePath);
    assert.equal(
      buf.slice(0, 8).toString('hex'),
      '89504e470d0a1a0a',
      `${filePath} must be a valid PNG`
    );
    assert.equal(buf.readUInt32BE(16), width, `${filePath} width mismatch`);
    assert.equal(buf.readUInt32BE(20), height, `${filePath} height mismatch`);
  }
});

test('fileDownload selects mobile-safe download strategies, encodes base64 cleanly, and all registered PDFs exist', () => {
  assert.equal(
    sanitizeDownloadFileName('여수엑스포관리/양식:평가표*.pdf'),
    '여수엑스포관리_양식_평가표_.pdf'
  );
  assert.equal(sanitizeDownloadFileName('표준양식'), '표준양식.pdf');
  assert.equal(sanitizeDownloadFileName('   '), 'document.pdf');

  // 1. Installed Android APK (Capacitor WebView) -> native Android MediaStore bridge
  assert.equal(
    selectDownloadStrategy(
      detectDownloadEnvironment({
        userAgent:
          'Mozilla/5.0 (Linux; Android 14; SM-S928N; wv) AppleWebKit/537.36 Chrome/126.0.0.0 Mobile Safari/537.36',
        hasAndroidNativeBridge: true,
        canShareFiles: false,
      })
    ),
    'android-native'
  );

  // 2. iOS Safari / PWA with Web Share Level 2 -> native Share/Save sheet
  assert.equal(
    selectDownloadStrategy(
      detectDownloadEnvironment({
        userAgent:
          'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
        maxTouchPoints: 5,
        hasAndroidNativeBridge: false,
        canShareFiles: true,
      })
    ),
    'web-share'
  );

  // 3. Android Chrome -> blob-anchor download
  assert.equal(
    selectDownloadStrategy(
      detectDownloadEnvironment({
        userAgent:
          'Mozilla/5.0 (Linux; Android 14; SM-S928N) AppleWebKit/537.36 Chrome/126.0.0.0 Mobile Safari/537.36',
        hasAndroidNativeBridge: false,
        canShareFiles: true,
      })
    ),
    'blob-anchor'
  );

  // 4. Android KakaoTalk in-app WebView without Web Share -> direct-link fallback
  assert.equal(
    selectDownloadStrategy(
      detectDownloadEnvironment({
        userAgent:
          'Mozilla/5.0 (Linux; Android 14; SM-S928N; wv) AppleWebKit/537.36 Mobile Safari/537.36 KAKAOTALK 10.6.0',
        hasAndroidNativeBridge: false,
        canShareFiles: false,
      })
    ),
    'direct-link'
  );

  // Base64 helper round-trips accurately
  const sampleBytes = new TextEncoder().encode('%PDF-1.7 여수엑스포관리');
  const encoded = uint8ArrayToBase64(sampleBytes);
  assert.equal(Buffer.from(encoded, 'base64').toString('utf8'), '%PDF-1.7 여수엑스포관리');

  // Every form, law, regulation & ISO 45001 local PDF must exist in public/ and start with %PDF-
  const allPdfs = [
    ...FORM_TEMPLATES.map((f) => ({ id: f.id, url: f.fileUrl })),
    ...ISO45001_DOCUMENTS.filter(
      (d): d is typeof d & { fileUrl: string } => Boolean(d.fileUrl)
    ).map((d) => ({ id: d.id, url: d.fileUrl })),
  ];
  assert.equal(allPdfs.length, 60);
  for (const item of allPdfs) {
    const diskPath = `public${item.url}`;
    assert.equal(fs.existsSync(diskPath), true, `Missing PDF on disk: ${diskPath}`);
    const head = fs.readFileSync(diskPath).subarray(0, 5).toString('ascii');
    assert.equal(head, '%PDF-', `Invalid PDF header for ${item.id}: ${head}`);
  }

  // Ensure all 11 retired law & ordinance PDFs were removed from disk
  const retiredLawPdfs = [
    '______________________17907___20220127__8ed1f642.pdf',
    '____________________________35805___20251001__8a3341ab.pdf',
    '_____________21534___20261208__f7550e0b.pdf',
    '___________________36905___20261208__46c95374.pdf',
    '______________________00490___20261208__195b2cbb.pdf',
    '_________________________00450___20260302__fc112104.pdf',
    '___________________________2026-73___20261104__be50993f.pdf',
    '______________20231___20250807__cfa4e0b9.pdf',
    '____________________36432___20260701__c15f1eea.pdf',
    '_______________________00628___20260701__3d08c049.pdf',
    '____________________________________229___20260701___1__604867a2.pdf',
  ];
  for (const filename of retiredLawPdfs) {
    const retiredPath = `public/assets/aistudio/${filename}`;
    assert.equal(
      fs.existsSync(retiredPath),
      false,
      `Retired law PDF should have been deleted: ${retiredPath}`
    );
  }
});

test('backNavigation tracks screen history, prioritizes open modals, and requires double-back at root', () => {
  let stack: NavSnapshot[] = [];
  stack = pushNavHistory(
    stack,
    { tab: 'diagnosis', selectedChecklistId: null },
    { tab: 'forms', selectedChecklistId: null }
  );
  // Pushing identical screen is a no-op
  stack = pushNavHistory(
    stack,
    { tab: 'forms', selectedChecklistId: null },
    { tab: 'forms', selectedChecklistId: null }
  );
  stack = pushNavHistory(
    stack,
    { tab: 'forms', selectedChecklistId: null },
    { tab: 'my_checklists', selectedChecklistId: 'order-1' }
  );
  assert.equal(stack.length, 2);

  // Priority 1: registered modal (e.g. PdfPreviewModal) closes before anything else
  assert.deepEqual(
    resolveBackAction({
      hasRegisteredModal: true,
      isSaveModalOpen: true,
      hasDetailModal: true,
      current: { tab: 'my_checklists', selectedChecklistId: 'order-1' },
      historyStack: stack,
    }),
    { type: 'close-registered-modal' }
  );

  // Priority 2: save modal closes next
  assert.deepEqual(
    resolveBackAction({
      hasRegisteredModal: false,
      isSaveModalOpen: true,
      hasDetailModal: true,
      current: { tab: 'my_checklists', selectedChecklistId: 'order-1' },
      historyStack: stack,
    }),
    { type: 'close-save-modal' }
  );

  // Priority 3: document detail modal closes next
  assert.deepEqual(
    resolveBackAction({
      hasRegisteredModal: false,
      isSaveModalOpen: false,
      hasDetailModal: true,
      current: { tab: 'my_checklists', selectedChecklistId: 'order-1' },
      historyStack: stack,
    }),
    { type: 'close-detail-modal' }
  );

  // Priority 4: step back through navigation history stack
  const step1 = resolveBackAction({
    hasRegisteredModal: false,
    isSaveModalOpen: false,
    hasDetailModal: false,
    current: { tab: 'my_checklists', selectedChecklistId: 'order-1' },
    historyStack: stack,
  });
  assert.equal(step1.type, 'navigate');
  if (step1.type === 'navigate') {
    assert.deepEqual(step1.target, { tab: 'forms', selectedChecklistId: null });
    assert.equal(step1.remainingStack.length, 1);

    const step2 = resolveBackAction({
      hasRegisteredModal: false,
      isSaveModalOpen: false,
      hasDetailModal: false,
      current: step1.target,
      historyStack: step1.remainingStack,
    });
    assert.equal(step2.type, 'navigate');
    if (step2.type === 'navigate') {
      assert.deepEqual(step2.target, {
        tab: 'diagnosis',
        selectedChecklistId: null,
      });
      assert.equal(step2.remainingStack.length, 0);
    }
  }

  // Empty stack at root returns at-root
  assert.deepEqual(
    resolveBackAction({
      hasRegisteredModal: false,
      isSaveModalOpen: false,
      hasDetailModal: false,
      current: { tab: 'diagnosis', selectedChecklistId: null },
      historyStack: [],
    }),
    { type: 'at-root' }
  );

  // Pop empty stack safely returns null
  assert.deepEqual(popNavHistory([]), { previous: null, remaining: [] });

  // Double-back exit confirmation window (2s)
  assert.equal(shouldConfirmAppExit(null, 10000), false);
  assert.equal(shouldConfirmAppExit(10000, 11500), true);
  assert.equal(shouldConfirmAppExit(10000, 12500), false);
});


