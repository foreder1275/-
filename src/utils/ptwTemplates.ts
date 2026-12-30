import type {
  PtwChecklistItem,
  PtwDivingCrewRow,
  PtwDivingHazardRow,
  PtwGasMeasurementRow,
  PtwPermitData,
  PtwPermitType,
  PtwSupplementaryPermit,
  PtwSupplementaryType,
  SafetyDocInput,
} from '../types/safetyDocGen.ts';

/**
 * Official company blank form PDFs stored in public/assets/aistudio/
 */
export const OFFICIAL_TBM_FORM_PDF_URL =
  '/assets/aistudio/TBM_______25______025def13.pdf';
export const OFFICIAL_PTW_FORM_PDF_URL =
  '/assets/aistudio/___________cca0ac3f.pdf';

export interface PtwPermitMeta {
  id: PtwPermitType;
  attachmentNo: string; // 예: '<첨부 2>'
  formTitle: string; // 공식 양식 제목
  shortLabel: string; // 버튼·배지용 짧은 명칭
  subtitle: string; // 적용 대상 요약
  pageNumber: number; // 공식 PDF 내 페이지 번호
  hasSupplementary: boolean;
  hasGasTable: boolean;
  validityNote?: string;
}

export const PTW_PERMIT_OPTIONS: PtwPermitMeta[] = [
  {
    id: 'general',
    attachmentNo: '<첨부 2>',
    formTitle: '일반위험작업 허가서',
    shortLabel: '일반위험작업',
    subtitle: '비일상·비정형 작업, 유지, 보수, 점검, 급유, 청소, 혼재작업 등',
    pageNumber: 1,
    hasSupplementary: true,
    hasGasTable: true,
  },
  {
    id: 'hotwork',
    attachmentNo: '<첨부 3>',
    formTitle: '화기작업 허가서',
    shortLabel: '화기작업',
    subtitle: '용접, 용단, 그라인딩 등 불꽃·열원 발생 작업',
    pageNumber: 2,
    hasSupplementary: true,
    hasGasTable: true,
  },
  {
    id: 'electrical',
    attachmentNo: '<첨부 4>',
    formTitle: '전기(정전)작업 허가서',
    shortLabel: '전기(정전)작업',
    subtitle: '수변전실·분전반 정전, 차단기 점검 및 LOTO 시건 작업',
    pageNumber: 3,
    hasSupplementary: false,
    hasGasTable: false,
  },
  {
    id: 'confined',
    attachmentNo: '<첨부 5>',
    formTitle: '밀폐공간안전보건작업 허가서',
    shortLabel: '밀폐공간작업',
    subtitle: '집수정·맨홀·저수조·피트 등 산소결핍·유해가스 우려 공간 출입',
    pageNumber: 4,
    hasSupplementary: false,
    hasGasTable: true,
    validityNote:
      '위 공간에서의 작업 허가는 당일 최대 8시간까지만 유효하며, 다음의 조건하에서만 허가함.',
  },
  {
    id: 'height',
    attachmentNo: '<첨부 6>',
    formTitle: '고소작업 허가서',
    shortLabel: '고소작업',
    subtitle: '높이 2m 이상 추락 위험 구간, 옥상·비계·고소작업차 작업',
    pageNumber: 5,
    hasSupplementary: false,
    hasGasTable: false,
  },
  {
    id: 'diving',
    attachmentNo: '<첨부 7>',
    formTitle: '잠수작업 허가서',
    shortLabel: '잠수작업',
    subtitle: '항만·해양·수중 구조물 점검 및 잠수 작업 (1일 6시간 이내)',
    pageNumber: 6,
    hasSupplementary: false,
    hasGasTable: false,
    validityNote:
      '잠수시간은 감압시간 포함이며 1일 6시간 이내 / 1주 34시간 이내로 작업(고기압 작업에 관한 기준 제6조)',
  },
];

export const PTW_ATTACHMENT_OPTIONS: string[] = [
  '작업계획서',
  '소화기목록',
  '특수작업절차서',
  '기술자료(도면)',
  '안전장구 목록',
  '굴착도면',
];

export const CONFINED_PROPER_AIR_STANDARD =
  '“적정공기”란 산소(O₂) 18% 이상 23.5% 미만, 이산화탄소(CO₂) 1.5% 미만, 일산화탄소(CO) 30ppm 미만, 황화수소(H₂S) 10ppm 미만, 가연성물질(메탄 등) 농도 폭발하한치(LEL) 10% 미만인 수준의 공기';

export function getPtwPermitMeta(type: PtwPermitType): PtwPermitMeta {
  return (
    PTW_PERMIT_OPTIONS.find((item) => item.id === type) ?? PTW_PERMIT_OPTIONS[0]
  );
}

export function isValidPtwPermitType(value: unknown): value is PtwPermitType {
  return (
    value === 'general' ||
    value === 'hotwork' ||
    value === 'electrical' ||
    value === 'confined' ||
    value === 'height' ||
    value === 'diving'
  );
}

/**
 * Exact official safety checklist items from <첨부 2> ~ <첨부 7>
 */
export function getOfficialPtwChecklistTemplate(
  permitType: PtwPermitType
): PtwChecklistItem[] {
  switch (permitType) {
    case 'general':
      return [
        { id: 'gen-1', group: '좌측', label: '작업구역 설정(출입경고 표지)', required: true, checked: false },
        { id: 'gen-2', group: '좌측', label: '조명장비', required: false, checked: false },
        { id: 'gen-3', group: '좌측', label: '소화기', required: true, checked: false },
        { id: 'gen-4', group: '좌측', label: '위험물질(가연성분진 포함) 방출 및 처리', required: false, checked: false },
        { id: 'gen-5', group: '우측', label: '환기장비', required: false, checked: false },
        { id: 'gen-6', group: '우측', label: '안전장구 착용', required: true, checked: false },
        { id: 'gen-7', group: '우측', label: '안전교육 실시', required: true, checked: false },
        { id: 'gen-8', group: '우측', label: '안전관리자 작업현장 입회', required: true, checked: false },
        { id: 'gen-9', group: '공통', label: '2인 이상 배치, 6개월 미만 근속자 단독 작업 금지', required: true, checked: false },
      ];

    case 'hotwork':
      return [
        { id: 'hot-1', group: '1열', label: '작업구역 설정(출입경고 표지)', required: true, checked: false },
        { id: 'hot-2', group: '1열', label: '작업주위 가연성물질 제거', required: true, checked: false },
        { id: 'hot-3', group: '1열', label: '가스농도 측정', required: false, checked: false },
        { id: 'hot-4', group: '1열', label: '밸브차단 및 차단표지부착(도면 비교)', required: false, checked: false },
        { id: 'hot-5', group: '1열', label: '맹판설치 및 표지부착(도면 비교)', required: false, checked: false },
        { id: 'hot-6', group: '1열', label: '위험물질(가연성분진 포함) 방출 및 처리', required: false, checked: false },
        { id: 'hot-7', group: '2열', label: '용기개방 및 압력방출', required: false, checked: false },
        { id: 'hot-8', group: '2열', label: '용기내부 세정 및 처리', required: false, checked: false },
        { id: 'hot-9', group: '2열', label: '불활성가스 치환 및 환기', required: false, checked: false },
        { id: 'hot-10', group: '2열', label: '비산불티차단막 설치', required: true, checked: false },
        { id: 'hot-11', group: '2열', label: '환기장비', required: false, checked: false },
        { id: 'hot-12', group: '2열', label: '2인 이상 배치, 6개월 미만 근속자 단독작업 금지', required: true, checked: false },
        { id: 'hot-13', group: '3열', label: '조명장비', required: false, checked: false },
        { id: 'hot-14', group: '3열', label: '소화기', required: true, checked: false },
        { id: 'hot-15', group: '3열', label: '안전장구', required: true, checked: false },
        { id: 'hot-16', group: '3열', label: '안전교육', required: true, checked: false },
        { id: 'hot-17', group: '3열', label: '운전요원의 입회', required: false, checked: false },
        { id: 'hot-18', group: '3열', label: '화재감시자, 장비 지급(확성기, 조명기구 등)', required: true, checked: false },
      ];

    case 'electrical':
      return [
        { id: 'elec-1', group: '제어반', label: '주 차단 스위치 내림', required: true, checked: false },
        { id: 'elec-2', group: '제어반', label: '제어차단기 내림', required: true, checked: false },
        { id: 'elec-3', group: '제어반', label: '잠금장치', required: true, checked: false },
        { id: 'elec-4', group: '제어반', label: '시험전원 차단', required: true, checked: false },
        { id: 'elec-5', group: '제어반', label: '차단표지판 부착', required: true, checked: false },
        { id: 'elec-6', group: '현장기기, 기타', label: '현장스위치 내림', required: true, checked: false },
        { id: 'elec-7', group: '현장기기, 기타', label: '차단표지판 부착', required: true, checked: false },
        { id: 'elec-8', group: '현장기기, 기타', label: '접지 및 방전여부', required: true, checked: false },
        { id: 'elec-9', group: '현장기기, 기타', label: '작업자 전기자격 여부', required: true, checked: false },
        { id: 'elec-10', group: '현장기기, 기타', label: '작업자 특별교육 여부', required: true, checked: false },
        { id: 'elec-11', group: '공통', label: '2인 이상 배치, 6개월 미만 근속자 단독 작업 금지', required: true, checked: false },
      ];

    case 'confined':
      return [
        { id: 'conf-1', label: '관리감독자 지정 및 감시인 배치, 2인 이상 배치, 6개월 미만 근속자 단독 작업 금지', required: true, checked: false },
        { id: 'conf-2', label: '밀폐공간작업 관계자외 출입금지 표지판 게시', required: true, checked: false },
        { id: 'conf-3', label: '밸브차단, 맹판설치, 불활성가스 치환, 용기세정', required: false, checked: false },
        { id: 'conf-4', label: '전기회로, 기계장비 가동장치, 유압, 압축공기 잠금 및 시건조치', required: true, checked: false },
        { id: 'conf-5', label: '산소농도 및 유해가스농도 측정', required: true, checked: false },
        { id: 'conf-6', label: '환기시설 설치 및 환기 실시여부', required: true, checked: false },
        { id: 'conf-7', label: '전화 및 무선기기 구비', required: true, checked: false },
        { id: 'conf-8', label: '방폭형 전기기계기구의 사용', required: false, checked: false },
        { id: 'conf-9', label: '소화기 비치', required: true, checked: false },
        { id: 'conf-10', label: '공기공급식 호흡용보호구 비치', required: true, checked: false },
        { id: 'conf-11', label: '필요한 안전장비 구비', required: true, checked: false },
        { id: 'conf-12', label: '안전보건교육 실시 (특별교육 이수 여부)', required: true, checked: false },
      ];

    case 'height':
      return [
        { id: 'hgt-1', label: '1. 작업에 적합한 작업발판 및 안전난간설치 여부', required: true, checked: false },
        { id: 'hgt-2', label: '2. 안전대 착용 및 부착 여부', required: true, checked: false },
        { id: 'hgt-3', label: '3. 추락 방지용 방망 설치 여부', required: false, checked: false },
        { id: 'hgt-4', label: '4. 2인 이상 배치, 6개월 미만 근속자 단독 작업 금지', required: true, checked: false },
        { id: 'hgt-5', label: '5. 바람 세기 확인(7m/s)이하 및 주변 위험 확인', required: true, checked: false },
        { id: 'hgt-6', label: '6. 고소작업차 이상 유무 확인', required: false, checked: false },
        { id: 'hgt-7', label: '7. 보호구 착용 및 추가 작업에 필요한 보호구 준비', required: true, checked: false },
        { id: 'hgt-8', label: '8. 표식·표지판 준비 및 설치', required: true, checked: false },
        { id: 'hgt-9', label: '9. 일반 안전수칙, 비상상황 연락방법 숙지 및 교육', required: true, checked: false },
      ];

    case 'diving':
      return [
        { id: 'div-1', group: '좌측', label: '감독자 배치', required: true, checked: false },
        { id: 'div-2', group: '좌측', label: '작업자 안전교육 실시', required: true, checked: false },
        { id: 'div-3', group: '좌측', label: '작업 주위 위험요인(장애물 등) 제거', required: true, checked: false },
        { id: 'div-4', group: '좌측', label: '안전보호구 착용', required: true, checked: false },
        { id: 'div-5', group: '좌측', label: '현장 안전요원 역할 숙지 확인', required: true, checked: false },
        { id: 'div-6', group: '좌측', label: '기상 및 해양 상태 확인', required: true, checked: false },
        { id: 'div-7', group: '우측', label: '2인 이상 배치 등 단독작업 금지', required: true, checked: false },
        { id: 'div-8', group: '우측', label: '잠수 지역 알림 표시(깃발, 현수막, 메가폰 등)', required: true, checked: false },
        { id: 'div-9', group: '우측', label: '잠수 장비 정상 작동 확인', required: true, checked: false },
        { id: 'div-10', group: '우측', label: '근로자 비상 상황 매뉴얼 숙지', required: true, checked: false },
        { id: 'div-11', group: '우측', label: '비상 연락망 구축 및 작동', required: true, checked: false },
        { id: 'div-12', group: '우측', label: '작업자 간 통신방법 확인', required: true, checked: false },
      ];
  }
}

export function getOfficialSupplementaryPermits(
  permitType: PtwPermitType
): PtwSupplementaryPermit[] {
  const commonFour: PtwSupplementaryPermit[] = [
    {
      id: 'confined',
      label: '밀폐공간',
      enabled: false,
      period: '',
      confirmer: '',
      note: '통신수단 / 구명장구(줄, 송기마스크) / 가스농도 적정공기 확인',
    },
    {
      id: 'electrical',
      label: '정전',
      enabled: false,
      period: '',
      confirmer: '',
      note: '제어실·현장 스위치/차단기 내림, 잠금장치 시건, 표지부착',
    },
    {
      id: 'excavation',
      label: '굴착',
      enabled: false,
      period: '',
      confirmer: '',
      note: '가스·기계·소방배관 및 전기·계장·통신 지하매설물 사전 점검',
    },
    {
      id: 'height',
      label: '고소',
      enabled: false,
      period: '',
      confirmer: '',
      note: '작업발판·안전난간 / 안전대 착용·부착 / 추락방지망 확인',
    },
  ];

  if (permitType === 'general') {
    return [
      commonFour[0],
      commonFour[1],
      commonFour[2],
      {
        id: 'radiation',
        label: '방사선',
        enabled: false,
        period: '',
        confirmer: '',
        note: '비인가자 출입제한 / 위험경고 표지 / 자격증 / 방사점 도면 첨부',
      },
      commonFour[3],
      {
        id: 'heavy_equipment',
        label: '중장비',
        enabled: false,
        period: '',
        confirmer: '',
        note: '투입장비 자격증·현장책임자 감독·기상/노면·전선간섭·신호수·매트',
      },
    ];
  }

  if (permitType === 'hotwork') {
    return commonFour;
  }

  return [];
}

export function getDefaultGasMeasurementRows(
  permitType: PtwPermitType
): PtwGasMeasurementRow[] {
  if (permitType === 'confined') {
    return [
      { id: 'gas-o2', substance: '산소(O₂)', result: '', measuredAt: '', measurer: '', watcher: '' },
      { id: 'gas-co2', substance: '이산화탄소(CO₂)', result: '', measuredAt: '', measurer: '', watcher: '' },
      { id: 'gas-co', substance: '일산화탄소(CO)', result: '', measuredAt: '', measurer: '', watcher: '' },
      { id: 'gas-h2s', substance: '황화수소(H₂S)', result: '', measuredAt: '', measurer: '', watcher: '' },
    ];
  }
  if (permitType === 'general' || permitType === 'hotwork') {
    return [
      { id: 'gas-1', substance: '산소(O₂)', result: '', measuredAt: '', measurer: '' },
      { id: 'gas-2', substance: '가연성가스(HC/LEL)', result: '', measuredAt: '', measurer: '' },
      { id: 'gas-3', substance: '일산화탄소(CO)', result: '', measuredAt: '', measurer: '' },
      { id: 'gas-4', substance: '황화수소(H₂S)', result: '', measuredAt: '', measurer: '' },
    ];
  }
  return [];
}

export function getDefaultDivingCrewRows(): PtwDivingCrewRow[] {
  return [
    { id: 'crew-1', role: '잠수사', name: '', position: '수중 작업', educated: '완료', ppeProvided: '지급', qualified: '유자격' },
    { id: 'crew-2', role: '안전요원', name: '', position: '육상/선상 감시', educated: '완료', ppeProvided: '지급', qualified: '적정' },
  ];
}

export function getDefaultDivingHazardRows(): PtwDivingHazardRow[] {
  return [
    { id: 'dh-1', hazard: '조류·파고 급변 및 수중 시야 불량에 따른 방향 상실·충돌 위험', measure: '작업 전 기상·해상상태 확인, 잠수신호줄·수중통신장비 점검 및 2인 1조 감시' },
    { id: 'dh-2', hazard: '잠수병(감압증)·호흡기 이상 및 단독작업 시 응급구조 지연 위험', measure: '1일 6시간 이내 감압수칙 준수, 예비공기통 확보, 비상연락망(여수해경 119) 및 구조보트 대기' },
  ];
}

export function createPermitNumber(
  permitType: PtwPermitType,
  dateStr: string
): string {
  const codeMap: Record<PtwPermitType, string> = {
    general: 'GEN',
    hotwork: 'HOT',
    electrical: 'ELC',
    confined: 'CNF',
    height: 'HGT',
    diving: 'DIV',
  };
  const compact = dateStr.replace(/-/g, '') || '20260101';
  return `PTW-${codeMap[permitType]}-${compact}-01`;
}

export function createDefaultPtwPermitData(
  input: Pick<
    SafetyDocInput,
    'ptwType' | 'department' | 'taskName' | 'location' | 'equipmentAndMaterials' | 'date'
  >
): PtwPermitData {
  const permitType: PtwPermitType = isValidPtwPermitType(input.ptwType)
    ? input.ptwType
    : 'general';
  const dateStr = input.date || '2026-06-15';
  const defaultPeriod =
    permitType === 'confined'
      ? `${dateStr} 09:00 ~ 17:00 (당일 최대 8시간)`
      : permitType === 'diving'
      ? `${dateStr} 09:00 ~ 15:00 (감압 포함 6시간 이내)`
      : `${dateStr} 09:00 ~ 17:00`;

  const defaultSpecialNotes =
    permitType === 'electrical'
      ? '1. 잠금장치의 열쇠보관 및 담당자 관리 철저\n2. 작업자/운전자/전기담당자의 통신수단 확보'
      : '';

  return {
    permitType,
    permitNumber: createPermitNumber(permitType, dateStr),
    permitDateTime: `${dateStr} 08:30`,
    applicantDept: input.department?.trim() || '시설안전부',
    applicantPosition: '',
    applicantName: '',
    workPeriod: defaultPeriod,

    maintenanceReqNo: '',
    deviceNo: '',
    deviceName: input.equipmentAndMaterials?.trim().slice(0, 80) || '',
    workArea: input.location?.trim() || '',
    workOverview: input.taskName?.trim() || '',

    attachments:
      permitType === 'hotwork'
        ? ['작업계획서', '소화기목록', '안전장구 목록']
        : permitType === 'general'
        ? ['작업계획서', '안전장구 목록']
        : [],
    hasWorkProcedure: '유',
    hasChangeOrDiff: '무',

    relatedHotwork: false,
    relatedGeneral: permitType === 'electrical' || permitType === 'height',
    confinedContactMethod: '무전기(채널 1) 및 방재실(061-659-2054)',
    confinedSupervisor: '',
    confinedWatcher: '',
    confinedWorkers: '',

    safetyChecks: getOfficialPtwChecklistTemplate(permitType),
    supplementaryPermits: getOfficialSupplementaryPermits(permitType),
    gasMeasurements: getDefaultGasMeasurementRows(permitType),

    divingPort: '여수신북항 / 여수세계박람회장 해상',
    divingFacility: input.location?.trim() || '',
    divingDepth: '',
    divingMethod: '표면공급',
    divingEntryExit: '',
    divingEquipment: input.equipmentAndMaterials?.trim().slice(0, 120) || '',
    divingStartTime: '09:00',
    divingEndTime: '15:00',
    divingDuration: '6시간 이내',
    divingWeather: '날씨: 맑음 / 바람: 양호 / 기온: - / 수온: -',
    divingSeaState: '파도: 0.5m 이하 / 가시도: 양호',
    divingScubaCo: '',
    divingScubaO2: '',
    divingCrew: permitType === 'diving' ? getDefaultDivingCrewRows() : [],
    divingHazards: permitType === 'diving' ? getDefaultDivingHazardRows() : [],
    divingCrewNote:
      '작업 내용(안전수칙, 재해예방대책 등), 일반교육, 보호구 착용방법, 특별교육 실시',

    specialNotes: defaultSpecialNotes,
    completionTime: '',
    completionWitness: '',
    completionWorker: '',
    restorationState: '',
    powerRestoreRequester: '',
    powerRestoreTime: '',

    safetyDeptManager: '',
    safetyWitness: '',
    confirmBefore: true,
    confirmDuring: false,
    confirmAfter: false,

    approverDept: '시설안전부',
    approverPosition: '',
    approverName: '',
    cooperatorDept: '사업운영부',
    cooperatorPosition: '',
    cooperatorName: '',
    extensionPeriod: '',
  };
}

/**
 * Merges AI-suggested permit recommendations onto the exact official template
 * for the chosen permit type, preserving every required official checklist row.
 */
export function mergePtwDraftWithOfficialTemplate(
  rawPtw: Record<string, unknown>,
  input: SafetyDocInput
): PtwPermitData {
  const base = createDefaultPtwPermitData(input);
  const permitType = base.permitType;

  const str = (key: string, maxLen: number, fallback: string): string => {
    const val = rawPtw[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim().slice(0, maxLen);
    }
    return fallback;
  };

  // Apply AI-recommended required item IDs onto the exact official checklist
  const requiredIds = new Set<string>(
    Array.isArray(rawPtw.requiredCheckIds)
      ? rawPtw.requiredCheckIds
          .map((v) => String(v ?? '').trim())
          .filter(Boolean)
      : []
  );

  // If AI returned full safetyChecks array (e.g., from saved state), respect it;
  // otherwise merge requiredIds onto the exact official checklist.
  let safetyChecks = base.safetyChecks;
  if (Array.isArray(rawPtw.safetyChecks) && rawPtw.safetyChecks.length > 0) {
    const incomingMap = new Map<string, { required: boolean; checked: boolean }>();
    for (const item of rawPtw.safetyChecks) {
      if (item && typeof item === 'object') {
        const rec = item as Record<string, unknown>;
        const id = String(rec.id ?? '').trim();
        if (id) {
          incomingMap.set(id, {
            required: Boolean(rec.required),
            checked: Boolean(rec.checked),
          });
        }
      }
    }
    safetyChecks = base.safetyChecks.map((tpl) => {
      const hit = incomingMap.get(tpl.id);
      if (hit) {
        return { ...tpl, required: hit.required, checked: hit.checked };
      }
      return tpl;
    });
  } else if (requiredIds.size > 0) {
    safetyChecks = base.safetyChecks.map((tpl) => ({
      ...tpl,
      required: requiredIds.has(tpl.id) || tpl.required,
    }));
  }

  // Attachments (general / hotwork)
  let attachments = base.attachments;
  if (Array.isArray(rawPtw.attachments)) {
    const valid = rawPtw.attachments
      .map((v) => String(v ?? '').trim())
      .filter((v) => PTW_ATTACHMENT_OPTIONS.includes(v));
    if (valid.length > 0) {
      attachments = Array.from(new Set(valid));
    }
  }

  // Supplementary permits (general / hotwork)
  const enabledSupIds = new Set<string>(
    Array.isArray(rawPtw.supplementaryTypes)
      ? rawPtw.supplementaryTypes.map((v) => String(v ?? '').trim())
      : []
  );
  const supplementaryPermits = base.supplementaryPermits.map((sup) => ({
    ...sup,
    enabled: enabledSupIds.has(sup.id) ? true : sup.enabled,
  }));

  // Diving hazards from AI if diving permit
  let divingHazards = base.divingHazards;
  if (permitType === 'diving' && Array.isArray(rawPtw.divingHazards)) {
    const parsed = rawPtw.divingHazards
      .slice(0, 8)
      .map((item, idx) => {
        const rec =
          item && typeof item === 'object'
            ? (item as Record<string, unknown>)
            : {};
        return {
          id: `dh-${idx + 1}`,
          hazard: String(rec.hazard ?? '').trim().slice(0, 260),
          measure: String(rec.measure ?? '').trim().slice(0, 260),
        };
      })
      .filter((r) => r.hazard.length > 0 || r.measure.length > 0);
    if (parsed.length > 0) {
      divingHazards = parsed;
    }
  }

  const aiSpecialNotes = str('specialNotes', 800, base.specialNotes);
  const mergedSpecialNotes =
    permitType === 'electrical' &&
    aiSpecialNotes &&
    !aiSpecialNotes.includes('잠금장치의 열쇠보관')
      ? `${base.specialNotes}\n3. ${aiSpecialNotes}`
      : aiSpecialNotes;

  const rawDivingMethod = String(rawPtw.divingMethod ?? '').trim();
  const divingMethod: '표면공급' | '스쿠버' =
    rawDivingMethod === '스쿠버' ? '스쿠버' : '표면공급';

  return {
    ...base,
    deviceNo: str('deviceNo', 80, base.deviceNo),
    deviceName: str('deviceName', 120, base.deviceName),
    workArea: str('workArea', 140, base.workArea),
    workOverview: str('workOverview', 400, base.workOverview),
    attachments,
    hasWorkProcedure: rawPtw.hasWorkProcedure === '무' ? '무' : '유',
    hasChangeOrDiff: rawPtw.hasChangeOrDiff === '유' ? '유' : '무',
    relatedHotwork:
      typeof rawPtw.relatedHotwork === 'boolean'
        ? rawPtw.relatedHotwork
        : base.relatedHotwork,
    relatedGeneral:
      typeof rawPtw.relatedGeneral === 'boolean'
        ? rawPtw.relatedGeneral
        : base.relatedGeneral,
    confinedContactMethod: str(
      'confinedContactMethod',
      140,
      base.confinedContactMethod
    ),
    safetyChecks,
    supplementaryPermits,
    divingPort: str('divingPort', 80, base.divingPort),
    divingFacility: str('divingFacility', 120, base.divingFacility),
    divingDepth: str('divingDepth', 40, base.divingDepth),
    divingMethod,
    divingEquipment: str('divingEquipment', 180, base.divingEquipment),
    divingHazards,
    specialNotes: mergedSpecialNotes,
  };
}

export const PTW_SUPPLEMENTARY_DETAIL_HINTS: Record<
  PtwSupplementaryType,
  string
> = {
  confined:
    '통신수단 □○ / 구명장구(줄, 송기마스크) □○ (HC 0%, O₂ 18~23.5%, CO <30ppm, CO₂ <1.5%, H₂S <10ppm)',
  electrical:
    '제어실·현장 스위치/차단기 내림 □○ / 잠금장치 시건·표지부착 □○ (전원복구는 운전부서 입회자 요청 시에만)',
  excavation:
    '설비: 가스·기계·소방배관 □○ / 전기·계장·통신 □○ (점검자 확인)',
  radiation:
    '비인가자 출입제한 □○ / 방사선 위험경고 표지 □○ / 자격증 소지 □○ / 방사점 도면 첨부 □○',
  height:
    '작업발판·안전난간 □○ / 안전대 착용·부착 □○ / 추락방지망 □○',
  heavy_equipment:
    '투입장비 / 자격증 소지 □○ / 현장책임자 감독 □○ / 기상·노면 □○ / 전선·설비 간섭 □○ / 신호수 배치 □○ / 매트 □○',
};
