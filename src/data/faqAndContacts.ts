import type {
  AgencyContactEntry,
  CommandContactEntry,
  ContractorContactEntry,
  EmergencyContact,
  EmergencyRoleDuty,
  FaqItem,
  IncidentProcedureStage,
  OrderChecklist,
  ReportRequiredItem,
  TenantFacilityContact,
} from '../types/safety';

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'faq-1',
    category: '계약·적격평가',
    question: '소액 수의계약(예: 300만 원 단순 수리·청소 용역)도 수급업체 안전보건 관리 평가표를 작성해야 하나요?',
    answer:
      '네, 작성해야 합니다. 중대재해처벌법 시행령 제4조 제9호는 계약 금액이나 입찰 방식과 무관하게 제3자에게 업무를 도급·용역·위탁하는 경우 수급인의 안전보건 조치 능력 평가 기준과 절차를 적용하도록 규정합니다. 소액·단기 계약의 경우에도 수급업체 안전보건 관리 평가표(일반작업 C등급 이상)와 안전보건 확보의무 이행 서약서를 필수로 징구해 계약 품의에 첨부하세요.',
    relatedLaw: '중대재해처벌법 시행령 제4조 제9호',
  },
  {
    id: 'faq-2',
    category: '계약·적격평가',
    question: '건설공사 발주자와 도급인의 차이는 무엇이며, 우리 회사는 어떤 책임을 지나요?',
    answer:
      '단순히 건설공사를 타인에게 맡기고 시공을 총괄·관리하지 않으면 "건설공사발주자"에 해당하지만, 여수엑스포관리(주)가 직접 관리하는 박람회장 시설의 유지·보수·운전과 직결된 공사나 시공 과정에 실질적 지배·관리 권한을 행사하는 경우 "도급인"으로 간주될 수 있습니다. 실무적으로는 도급인 기준(적격평가·위험성평가 검토·협의체·순회점검)을 준용하여 안전공백이 생기지 않도록 관리하는 것이 안전합니다.',
    relatedLaw: '산업안전보건법 제2조 제7호·제10호, 제63조',
  },
  {
    id: 'faq-3',
    category: '현장작업·PTW',
    question: '안전작업허가서(PTW)는 며칠짜리 공사에 한 번만 승인받으면 되나요?',
    answer:
      '아니요. PTW는 원칙적으로 "1일 1허가"가 기준입니다. 현장 기상 여건, 투입 인원, 주변 관람객 동선, 가스농도 등 위험 요소가 매일 달라지기 때문입니다. 동일 공정이 며칠 이어지더라도 매일 작업 개시 전 당일 안전조치 이행 여부를 재확인하고 연장/신규 승인을 받아야 합니다.',
    relatedLaw: '산업안전보건법 제64조, 사내 안전작업허가 지침',
  },
  {
    id: 'faq-4',
    category: '현장작업·PTW',
    question: '높이 1.5m 정도 사다리 작업도 고소작업으로 관리해야 하나요?',
    answer:
      '법적 추락방호 조치 기준은 높이 2m 이상이지만, 최근 중대재해의 상당수가 1~2m 높이 A형 사다리 전도에서 발생하고 있습니다. 1.2m 초과 사다리 작업 시에도 2인 1조 작업(하부 지지), 안전모 착용, 아웃트리거 설치를 원칙으로 하며, 2m 이상이거나 장시간 작업 시에는 반드시 이동식 비계나 고소작업대(렌탈)를 사용하도록 지도하세요.',
    relatedLaw: '산업안전보건기준에 관한 규칙 제42조',
  },
  {
    id: 'faq-5',
    category: '현장작업·PTW',
    question: '수급업체가 제출한 위험성평가표가 부실할 때 발주부서 담당자가 직접 수정해도 되나요?',
    answer:
      '발주부서가 대신 작성하는 것은 바람직하지 않으며, 수급업체가 직접 보완하여 재제출하도록 요청해야 합니다. 도급인은 위험성평가의 적정성을 검토하고 미흡한 점(공정 누락, 추상적 대책 등)에 대해 "보완 요구" 및 이행 확인을 수행하는 것이 역할입니다. 검토 의견과 보완 전·후 이력을 함께 보관해 두세요.',
    relatedLaw: '산업안전보건법 제36조, 제64조',
  },
  {
    id: 'faq-6',
    category: '안전보건관리비',
    question: '총 공사금액이 2천만 원 미만인 보수공사도 산업안전보건관리비를 계상해야 하나요?',
    answer:
      '산업안전보건법 제72조상 법정 의무 계상 대상은 총 공사금액 2천만 원 이상 건설공사입니다. 다만 2천만 원 미만 소규모 공사라도 중대재해처벌법상 "안전보건 확보에 필요한 예산 편성 및 집행" 의무를 충실히 이행하기 위해 안전시설물·신호수·보호구 비용을 설계내역서에 별도 반영하는 것을 권장합니다.',
    relatedLaw: '산업안전보건법 제72조, 건설업 안전보건관리비 계상 기준',
  },
  {
    id: 'faq-7',
    category: '중대재해·법적책임',
    question: '현장에서 수급업체 근로자가 위험하다고 작업을 멈추면(작업중지권) 공기 지연 책임은 어떻게 되나요?',
    answer:
      '산업안전보건법 제52조에 따라 근로자가 산업재해가 발생할 급박한 위험이 있어 작업을 중지하고 대피한 경우, 사업주와 도급인은 이를 이유로 해고나 공기 지연 지체상금 등 불리한 처우를 해서는 안 됩니다. 발주부서는 즉시 현장 안전조치를 지원하고 필요 시 적정 공기 연장을 검토해야 합니다.',
    relatedLaw: '산업안전보건법 제52조, 중대재해처벌법 시행령 제4조 제8호',
  },
  {
    id: 'faq-8',
    category: '중대재해·법적책임',
    question: '박람회장 내에서 수급업체 근로자가 다쳤을 때 가장 먼저 해야 할 일은 무엇인가요?',
    answer:
      '1) 즉시 작업 중지 및 전기·화재·추락 등 2차 피해 여부 확인 → 2) 최초 발견자 119·112 즉시 신고(골든타임 확보) 및 응급구호·대피 유도 → 3) 현장 보존(절대 임의 훼손 금지) → 4) 박람회장 방재실(061-659-2054) 및 YEMC 사업운영부(061-659-2081~2083)·시설안전부(061-659-2041~2042)·당직(061-659-2020) 즉시 직보 후 YGPA 해양복합운영부(061-797-4548·4563) 상호 전파 및 지휘부 보고 → 5) 산업안전보건법상 중대재해(사망 1명 이상, 3개월 이상 요양 부상자 동시 2명 이상, 부상자·직업성 질병자 동시 10명 이상) 해당 시 고용노동부 여수지청 지체 없이 보고(미보고 시 3천만 원 이하 과태료) 순서로 대응합니다. ※ 중대재해처벌법상 중대산업재해는 사망 1명 이상, 동일 사고로 6개월 이상 치료 부상자 2명 이상 등입니다.',
    relatedLaw: '산업안전보건법 제54조·시행규칙 제3조, 중대재해처벌법 제2조 제2호',
  },
  {
    id: 'faq-9',
    category: '계약·적격평가',
    question: '여수엑스포관리(주) 주요 상시 용역의 소관 부서와 안전보건 서류 관리 기준은 어떻게 되나요?',
    answer:
      '여수엑스포관리(주)는 감사팀, 경영기획부, 사업운영부, 시설안전부로 운영됩니다. 사업운영부는 시설관리 용역(흥안실업(주))과 승강기 종합유지보수 용역((주)동성엘레베이터)을, 시설안전부는 환경관리 용역((주)사람과기술)과 안전순찰 용역((주)신성CNS)을 각각 관리합니다. 각 소관 부서는 계약 전 수급업체 안전보건 관리 평가표(적격업체 선정)·안전보건관리계획서 확보부터 착공 전 위험성평가 검토, 작업 중 TBM·보호구·순회점검 기록 관리까지 일관되게 챙기고, 반기별 재평가 결과를 보관해 감사팀 점검에 대비해야 합니다.',
    relatedLaw: '중대재해처벌법 시행령 제4조 제9호, 산업안전보건법 제64조',
  },
  {
    id: 'faq-10',
    category: '안전보건관리비',
    question: '건설공사가 아닌 일반 용역·도급 계약도 산업안전보건관리비를 계상해야 하나요?',
    answer:
      '법령이 이원화되어 있습니다. ① 「산업안전보건법 제72조」의 법정 요율 산업안전보건관리비는 총 공사금액 2천만 원 이상의 건설공사(전기·정보통신·소방시설·문화재수리 공사 포함)에만 의무 적용되므로, 청소·경비·시설관리·안전순찰 등 순수 일반 용역에는 산안법 제72조가 직접 적용되지 않습니다. ② 다만 「중대재해처벌법 시행령 제4조 제9호 나목」에 따라 일반 용역·도급 계약에서도 발주기관은 수급인 종사자의 안전·보건 확보에 필요한 관리비용(보호구·안전시설·교육·특수검진 등) 기준을 마련해 예정가격(원가계산 경비 등)과 계약금액에 적정 반영할 독자적 의무가 있습니다. (※ 유지보수 도급이라도 실질이 전기·소방·통신·건설공사이고 2천만 원 이상이면 산안법 제72조 대상입니다.)',
    relatedLaw: '중대재해처벌법 시행령 제4조 제9호 나목, 산업안전보건법 제72조',
  },
];

export const ACCIDENT_CHART_PDF_URL = '/assets/aistudio/_______________________1bbc97b3.pdf';
export const ACCIDENT_CHART_PDF_FILENAME = '(여수엑스포관리)_사고상황관리_전파체계도.pdf';
export const ACCIDENT_CHART_PAGE_COUNT = 4;

export const EMERGENCY_CONFIDENTIALITY_NOTICE =
  '※ 본 비상연락망에는 담당자 개인 휴대전화 번호가 포함되어 있으므로, 박람회장 내부·수급사·관계사 실무용으로 관리하고 외부 무단 유출에 유의하시기 바랍니다. (인사이동 등 담당자 변동 시 여수엑스포관리(주) 시설안전부로 즉시 통보)';

/**
 * 2-1. 지휘부 및 상황 총괄 (YGPA · YEMC)
 */
export const COMMAND_CONTACTS: CommandContactEntry[] = [
  // YGPA (본사)
  {
    id: 'cmd-ygpa-ceo',
    orgGroup: 'YGPA (본사)',
    title: '사장',
    personName: '최관호',
    officePhones: ['061-797-4300'],
    role: '최고 지휘·의사결정',
  },
  {
    id: 'cmd-ygpa-disaster-chief',
    orgGroup: 'YGPA (본사)',
    title: '재난안전실장',
    personName: '권석록',
    officePhones: ['061-797-4480'],
    mobilePhone: '010-9305-4796',
    role: '재난안전 총괄',
  },
  {
    id: 'cmd-ygpa-safety-leader',
    orgGroup: 'YGPA (본사)',
    title: '안전관리팀장',
    personName: '김민규',
    officePhones: ['061-797-4481'],
    mobilePhone: '010-3606-2070',
    role: '안전관리 실무 협조',
  },
  {
    id: 'cmd-ygpa-duty',
    orgGroup: 'YGPA (본사)',
    title: '당직실 (야간·휴일)',
    personName: '당직 근무자',
    officePhones: ['061-797-4300'],
    role: '일과 외·휴일 상황 접수',
  },
  // YGPA (해양복합사업단)
  {
    id: 'cmd-ygpa-expo-director',
    orgGroup: 'YGPA (해양복합사업단)',
    title: '여수엑스포해양복합사업단장',
    personName: '이병홍',
    officePhones: ['061-797-4570'],
    mobilePhone: '010-5612-6775',
    role: '박람회장 사업단 지휘',
  },
  {
    id: 'cmd-ygpa-marine-head',
    orgGroup: 'YGPA (해양복합사업단)',
    title: '해양복합운영부장',
    personName: '윤승재',
    officePhones: ['061-797-4540'],
    mobilePhone: '010-7374-6163',
    role: '박람회장 운영 총괄',
  },
  {
    id: 'cmd-ygpa-marine-safety',
    orgGroup: 'YGPA (해양복합사업단)',
    title: '해양복합운영부 (안전담당)',
    personName: '손우현',
    officePhones: ['061-797-4548', '061-797-4563'],
    mobilePhone: '010-2985-2134',
    role: 'YGPA 1차 상황전파 창구',
    isPrimaryWindow: true,
  },
  // YEMC (여수엑스포관리(주))
  {
    id: 'cmd-yemc-ceo',
    orgGroup: 'YEMC',
    title: '대표이사',
    personName: '김우석',
    officePhones: ['061-659-2000'],
    mobilePhone: '010-5622-6705',
    role: '최고 지휘·의사결정',
  },
  {
    id: 'cmd-yemc-safety-head',
    orgGroup: 'YEMC',
    title: '시설안전부장',
    personName: '김태영',
    officePhones: ['061-659-2030'],
    mobilePhone: '010-4440-0359',
    role: '박람회장 안전보건 총괄',
  },
  {
    id: 'cmd-yemc-safety-part',
    orgGroup: 'YEMC',
    title: '시설안전부 안전보건관리 파트장',
    personName: '명준영',
    officePhones: ['061-659-2041'],
    mobilePhone: '010-9717-7896',
    role: 'YEMC 주간 총괄 창구',
    isPrimaryWindow: true,
  },
  {
    id: 'cmd-yemc-safety-staff',
    orgGroup: 'YEMC',
    title: '시설안전부 안전보건담당',
    personName: '이정현',
    officePhones: ['061-659-2042'],
    mobilePhone: '010-8775-7474',
    role: 'YEMC 주간 총괄 창구',
    isPrimaryWindow: true,
  },
  {
    id: 'cmd-yemc-biz-head',
    orgGroup: 'YEMC',
    title: '사업운영부장',
    personName: '유양규',
    officePhones: ['061-659-2080'],
    mobilePhone: '010-5676-2156',
    role: '박람회장 시설 총괄',
  },
  {
    id: 'cmd-yemc-facility-part',
    orgGroup: 'YEMC',
    title: '사업운영부 시설관리 파트장',
    personName: '고준석',
    officePhones: ['061-659-2081'],
    mobilePhone: '010-8260-2840',
    role: '시설관리(방재실 포함) 용역 관리·감독',
  },
  {
    id: 'cmd-yemc-facility-staff-1',
    orgGroup: 'YEMC',
    title: '사업운영부 시설담당',
    personName: '박준태',
    officePhones: ['061-659-2082'],
    mobilePhone: '010-4756-3156',
    role: '박람회장 시설관리 및 상황 대응',
  },
  {
    id: 'cmd-yemc-facility-staff-2',
    orgGroup: 'YEMC',
    title: '사업운영부 시설담당',
    personName: '박동휘',
    officePhones: ['061-659-2083'],
    mobilePhone: '010-7285-1324',
    role: '박람회장 시설관리 및 상황 대응',
  },
  {
    id: 'cmd-yemc-duty',
    orgGroup: 'YEMC',
    title: '(야간·휴일) 당직',
    personName: '당직 근무자',
    officePhones: ['061-659-2020'],
    role: '야간·휴일 상황 컨트롤타워',
    isPrimaryWindow: true,
  },
];

/**
 * 2-2. 현장 수급사(3개사) 및 주차운영 관계사(1개사)
 */
export const CONTRACTOR_CONTACTS: ContractorContactEntry[] = [
  {
    id: 'ctr-heungan-control',
    type: '수급사',
    field: '방재실 (24시간 상주)',
    companyName: '흥안실업(주)',
    managerName: '방재실 상주 근무자',
    officePhones: [{ label: '방재실', number: '061-659-2054' }],
    duty: '24시간 CCTV 관제 및 1차 상황 접수·전파',
    isControlCenter: true,
  },
  {
    id: 'ctr-heungan-facility',
    type: '수급사',
    field: '시설관리',
    companyName: '흥안실업(주)',
    managerName: '임병수 소장',
    officePhones: [{ label: '내선', number: '061-659-2051' }],
    mobilePhone: '010-9750-8741',
    duty: '전기·기계 긴급차단, 소방설비 가동확인, 시설물 응급복구',
  },
  {
    id: 'ctr-saram-env',
    type: '수급사',
    field: '환경관리',
    companyName: '(주)사람과기술',
    managerName: '고영암 소장',
    officePhones: [{ label: '내선', number: '061-659-2079' }],
    mobilePhone: '010-2624-7213',
    duty: '박람회장 전역 순회 중 이상 징후 최초 전파',
  },
  {
    id: 'ctr-shinsung-patrol',
    type: '수급사',
    field: '안전순찰',
    companyName: '(주)신성CNS',
    managerName: '유환국 팀장',
    officePhones: [{ label: '내선', number: '061-659-2099' }],
    mobilePhone: '010-4900-8323',
    duty: '현장 초동 출동·안전통제·내방객 대피 유도',
  },
  {
    id: 'ctr-kakao-parking',
    type: '관계사',
    field: '주차운영관리',
    companyName: '카카오모빌리티',
    managerName: '이광영 팀장',
    officePhones: [
      { label: '야간·대표', number: '061-659-2078' },
      { label: '상황실', number: '061-659-2098' },
    ],
    mobilePhone: '010-4177-6255',
    duty: '주차장 내 사고·차량 혼잡 통제 (야간 고객센터 061-659-2078)',
  },
];

/**
 * 2-3. 긴급출동 및 재난 대응 유관기관 (5개 기관)
 */
export const AGENCY_CONTACTS: AgencyContactEntry[] = [
  {
    id: 'agency-yeosu-fire',
    agencyName: '여수소방서',
    emergencyNumber: '119',
    situationPhones: [{ label: '상황실', number: '061-680-0900' }],
    localPhones: [
      { label: '만덕소방정대', number: '061-680-0931' },
      { label: '만덕소방정대', number: '061-680-0932' },
    ],
    jurisdiction: '화재 진압·인명 구조·응급 환자 이송',
  },
  {
    id: 'agency-yeosu-police',
    agencyName: '여수경찰서',
    emergencyNumber: '112',
    situationPhones: [{ label: '상황실', number: '061-660-8329' }],
    localPhones: [{ label: '중앙파출소', number: '061-663-0112' }],
    jurisdiction: '치안 유지·범죄·실종·교통 및 인파 통제',
  },
  {
    id: 'agency-yeosu-coastguard',
    agencyName: '여수해양경찰서',
    emergencyNumber: '119',
    situationPhones: [{ label: '종합상황실', number: '061-840-2442' }],
    localPhones: [
      { label: '당직실', number: '061-840-2000' },
      { label: '당직실', number: '061-840-2600' },
    ],
    jurisdiction: '해상추락·해안가·연안 안전사고 대응',
  },
  {
    id: 'agency-yeosu-city',
    agencyName: '여수시청',
    situationPhones: [
      { label: '대표번호', number: '1899-2012' },
      { label: '재난안전상황실', number: '061-659-4949' },
    ],
    localPhones: [],
    jurisdiction: '지자체 재난 보고·다중운집·자연재난 협조',
  },
  {
    id: 'agency-yeosu-mof',
    agencyName: '여수지방해양수산청',
    situationPhones: [],
    localPhones: [{ label: '당직실', number: '061-650-6026' }],
    jurisdiction: '항만·해양시설 관련 사고 보고 및 협조',
  },
];

/**
 * 산업재해 법정 보고 및 안전기술지원 참고 기관 (고용노동부·안전보건공단)
 */
export const STATUTORY_SUPPORT_CONTACTS: EmergencyContact[] = [
  {
    id: 'contact-moel',
    name: '고용노동부 여수지청 산재예방감독과',
    role: '중대재해 발생 법정 보고 및 현장 감독',
    phone: '061-650-0136',
    category: 'external',
    hours: '평일 09:00 ~ 18:00 (야간·휴일 당직실 연결)',
    note: '중대재해 발생 시 지체 없이 전화·팩스로 발생 개요 보고 의무',
  },
  {
    id: 'contact-kosha',
    name: '안전보건공단 전남동부지사',
    role: '위험성평가 기술지원 및 밀폐공간 장비 대여 등',
    phone: '061-689-4900',
    category: 'external',
    hours: '평일 09:00 ~ 18:00',
    note: '복합가스농도측정기·환기팬 무료 대여 및 안전기술 자문',
  },
];

/**
 * 요약 비상연락망 목록 (기존 하위호환 + 개정 체계도 반영)
 */
export const EMERGENCY_CONTACTS: EmergencyContact[] = [
  // 여수엑스포관리(주) (YEMC)
  {
    id: 'contact-safety-dept',
    name: '시설안전부',
    role: '안전보건 총괄',
    phone: '061-659-2041',
    phones: ['061-659-2041', '061-659-2042'],
    category: 'internal',
    hours: '평일 09:00 ~ 18:00 (YEMC 주간 총괄 창구)',
    note: '부장 김태영(2030) · 파트장 명준영(2041) · 담당 이정현(2042) · 대표이사 보고 및 YGPA 상호 전파',
  },
  {
    id: 'contact-biz-ops',
    name: '사업운영부 (시설관리 파트)',
    role: '박람회장 시설 총괄 및 평시 1차 보고 접수',
    phone: '061-659-2081',
    phones: ['061-659-2081', '061-659-2082', '061-659-2083'],
    category: 'internal',
    hours: '평일 09:00 ~ 18:00',
    note: '부장 유양규(2080) · 파트장 고준석(2081) · 담당 박준태(2082)·박동휘(2083)',
  },
  {
    id: 'contact-yemc-duty',
    name: '(야간·휴일) 당직',
    role: '여수엑스포관리(주) 야간·휴일 상황 컨트롤타워',
    phone: '061-659-2020',
    category: 'internal',
    hours: '야간 및 휴일 운영',
    note: '일과 외·휴일 재난·사고 접수 및 대표이사·YGPA 즉시 전파',
  },
  {
    id: 'contact-control-center',
    name: '박람회장 방재실',
    role: '24시간 CCTV 관제 및 1차 상황 접수·전파 (흥안실업(주))',
    phone: '061-659-2054',
    category: 'internal',
    hours: '연중무휴 24시간 상시 운영',
    note: '최초 상황 인지·CCTV 확인·현장 출동 지령 및 평시 일괄 보고',
  },
  // 여수광양항만공사 (YGPA)
  {
    id: 'contact-ygpa-marine',
    name: '해양복합운영부 (안전담당)',
    role: '여수광양항만공사(YGPA) 1차 상황전파 창구',
    phone: '061-797-4548',
    phones: ['061-797-4548', '061-797-4563', '010-2985-2134'],
    category: 'ygpa',
    hours: '평일 09:00 ~ 18:00 (비상연락 포함)',
    note: '사업단장 이병홍(4570) · 부장 윤승재(4540) · 안전담당 손우현(4548, 4563)',
  },
  {
    id: 'contact-ygpa-disaster',
    name: '재난안전실 (본사)',
    role: '여수광양항만공사(YGPA) 재난안전 총괄 및 안전관리 실무 협조',
    phone: '061-797-4480',
    phones: ['061-797-4480', '061-797-4481'],
    category: 'ygpa',
    hours: '평일 09:00 ~ 18:00',
    note: '재난안전실장 권석록(4480) · 안전관리팀장 김민규(4481)',
  },
  {
    id: 'contact-ygpa-duty',
    name: '당직실 (야간·휴일)',
    role: '여수광양항만공사(YGPA) 일과 외·휴일 상황 접수',
    phone: '061-797-4300',
    category: 'ygpa',
    hours: '야간 및 휴일 운영',
    note: '야간·휴일 재난·사고 발생 시 여수광양항만공사 상황 전파',
  },
  // 현장 수급사(3개사) 및 관계사(1개사)
  {
    id: 'contact-heungan',
    name: '흥안실업(주) (시설관리)',
    role: '전기·기계 긴급차단, 소방설비 가동확인, 시설물 응급복구',
    phone: '061-659-2051',
    phones: ['061-659-2051', '010-9750-8741'],
    category: 'contractor',
    hours: '상시 대응 (임병수 소장)',
    note: '방재실(061-659-2054) 24시간 상주 병행 운영',
  },
  {
    id: 'contact-saram',
    name: '(주)사람과기술 (환경관리)',
    role: '박람회장 전역 순회 중 이상 징후 최초 전파',
    phone: '061-659-2079',
    phones: ['061-659-2079', '010-2624-7213'],
    category: 'contractor',
    hours: '근무시간 순회 대응 (고영암 소장)',
    note: '누수·낙하물·쓰러짐 등 이상 징후 발견 시 방재실·YEMC 즉시 전파',
  },
  {
    id: 'contact-shinsung',
    name: '(주)신성CNS (안전순찰)',
    role: '현장 초동 출동·안전통제·내방객 대피 유도',
    phone: '061-659-2099',
    phones: ['061-659-2099', '010-4900-8323'],
    category: 'contractor',
    hours: '24시간 순찰 대응 (유환국 팀장)',
    note: '위험구역 통제선 설치 및 긴급차량 진입 동선 확보',
  },
  {
    id: 'contact-kakao-mobility',
    name: '카카오모빌리티 (주차운영관리)',
    role: '주차장 내 사고·차량 혼잡 통제',
    phone: '061-659-2078',
    phones: ['061-659-2078', '061-659-2098', '010-4177-6255'],
    category: 'contractor',
    hours: '상시 운영 (이광영 팀장 · 야간 고객센터 061-659-2078)',
    note: '주차장 상황실(2098) 및 소방·구급차량 주차장 진입로 확보',
  },
  // 긴급출동 및 재난 대응 유관기관 (5개 기관) + 법정·기술지원 참고 (2개 기관)
  {
    id: 'contact-yeosu-fire',
    name: '여수소방서',
    role: '화재 진압·인명 구조·응급 환자 이송',
    phone: '119',
    phones: ['119', '061-680-0900', '061-680-0931', '061-680-0932'],
    category: 'external',
    hours: '24시간 긴급출동',
    note: '상황실 061-680-0900 · 최인접 만덕소방정대 061-680-0931, 0932',
  },
  {
    id: 'contact-yeosu-police',
    name: '여수경찰서',
    role: '치안 유지·범죄·실종·교통 및 인파 통제',
    phone: '112',
    phones: ['112', '061-660-8329', '061-663-0112'],
    category: 'external',
    hours: '24시간 긴급출동',
    note: '상황실 061-660-8329 · 최인접 중앙파출소 061-663-0112',
  },
  {
    id: 'contact-yeosu-coastguard',
    name: '여수해양경찰서',
    role: '해상추락·해안가·연안 안전사고 대응',
    phone: '061-840-2442',
    phones: ['119', '061-840-2442', '061-840-2000', '061-840-2600'],
    category: 'external',
    hours: '24시간 상시 운영',
    note: '종합상황실 061-840-2442 · 당직실 061-840-2000, 2600',
  },
  {
    id: 'contact-yeosu-city',
    name: '여수시청',
    role: '지자체 재난 보고·다중운집·자연재난 협조',
    phone: '061-659-4949',
    phones: ['1899-2012', '061-659-4949'],
    category: 'external',
    hours: '24시간 재난안전상황실 운영',
    note: '대표번호 1899-2012 · 재난안전상황실 061-659-4949',
  },
  {
    id: 'contact-yeosu-mof',
    name: '여수지방해양수산청',
    role: '항만·해양시설 관련 사고 보고 및 협조',
    phone: '061-650-6026',
    category: 'external',
    hours: '당직실 상시 운영',
    note: '항만·해양시설 관련 사고 보고 및 협조',
  },
  ...STATUTORY_SUPPORT_CONTACTS,
];

/**
 * 3. 사고 유형별 단계별 대응 절차 (평시 vs 중대사고)
 */
export const INCIDENT_PROCEDURE_MATRIX: IncidentProcedureStage[] = [
  {
    step: '1단계',
    stageName: '상황 인지',
    normalActions: [
      '수급사(흥안실업(주), (주)사람과기술, (주)신성CNS), 카카오모빌리티, 입주사·목격자(YGPA·YEMC 직원, 내방객)가 이상 징후 발견',
      '발생 위치·피해 규모·초기 상태 즉시 파악',
    ],
    majorActions: [
      '최초 발견자(YGPA·YEMC·수급사·관계사 직원, 내방객)가 중대·긴급 상황 인지',
      '현장 위험요소(전기·화재·추락 등) 2차 피해 여부 즉시 확인',
    ],
  },
  {
    step: '2단계',
    stageName: '초동 조치 및 1차 신고',
    normalActions: [
      '박람회장 방재실(061-659-2054)로 즉시 유·무선 통보',
      '방재실은 CCTV 확인 후 인근 근무자 현장 급파',
    ],
    majorActions: [
      '최초 발견자가 119·112에 즉시 신고(골든타임 확보)',
      '인명 대피 유도, 초기 소화, 위험구역 출입 통제 및 심폐소생술 등 상황별 초동 조치',
    ],
  },
  {
    step: '3단계',
    stageName: '상황 전파',
    normalActions: [
      '방재실이 사실관계 1차 정리 후 YEMC 사업운영부로 보고(주간 061-659-2081, 2082, 2083 / 야간·휴일 당직 2020)하고, 사업운영부는 시설안전부(주간 061-659-2041, 2042)로 공유',
      'YEMC 시설안전부는 YGPA 해양복합운영부(061-797-4548, 4563)로 공유',
    ],
    majorActions: [
      '현장 책임자·방재실이 YEMC 사업운영부, 시설안전부, 당직 근무자로 즉시 직보',
      'YEMC ↔ YGPA 상호 즉시 전파 이후 지휘부(대표이사·사업단장·재난안전실·사장) 즉각 보고',
    ],
  },
  {
    step: '4단계',
    stageName: '현장 통제 및 합동 복구',
    normalActions: [
      '흥안실업(주)(시설)·(주)신성CNS(통제)·카카오모빌리티(주차) 합동 현장 조치',
      '필요 시 YEMC 시설안전부·사업운영부 현장 지원 및 안전조치 완료 확인',
    ],
    majorActions: [
      '긴급출동 차량(소방·경찰·해경) 진입로 확보((주)신성CNS·카카오모빌리티)',
      '현장지휘소 협조, YGPA·여수시청·해수청 등 유관기관 합동 대응 및 현장 보전',
    ],
  },
  {
    step: '5단계',
    stageName: '사후 보고 및 재발 방지',
    normalActions: [
      '상황 종료 보고 및 일지 기록',
      '「사고발생 경위서」 작성 후 YEMC 시설안전부 제출',
      'YEMC는 「사고발생 경위서」 검토 후, YGPA 해양복합운영부로 제출',
    ],
    majorActions: [
      '「사건·사고 상황보고서」 서식 작성 및 YGPA·YEMC 지휘부 공식 보고',
      '「중대재해처벌법」·「산업안전보건법」 기준 조사 협조 및 수시 위험성평가 실시·반영',
    ],
  },
];

/**
 * 5단계 요약 절차 (하위호환 유지 + 개정 체계도 반영)
 */
export const INCIDENT_RESPONSE_STEPS = [
  {
    step: '01',
    title: '상황 인지 및 2차 위험 확인',
    description:
      '발생 위치·피해 규모를 즉시 파악하고, 중대사고 시 전기·화재·추락 등 2차 피해 여부를 먼저 확인합니다.',
  },
  {
    step: '02',
    title: '초동 조치 및 1차 신고',
    description:
      '평시는 박람회장 방재실(061-659-2054) 즉시 통보, 중대사고는 119·112 즉시 신고 후 인명 대피·초기 소화·출입 통제를 실시합니다.',
  },
  {
    step: '03',
    title: 'YEMC · YGPA 상황 전파',
    description:
      '평시는 방재실 → 사업운영부(2081~2083)·당직(2020) → 시설안전부(2041~2042) → YGPA 공유, 중대사고는 사업·시설·당직 동시 직보 후 지휘부에 즉각 보고합니다.',
  },
  {
    step: '04',
    title: '현장 통제 및 합동 복구',
    description:
      '흥안실업(주)·(주)신성CNS·카카오모빌리티 합동으로 긴급차량 진입로 확보 및 현장 통제·원형 보전을 수행합니다.',
  },
  {
    step: '05',
    title: '사후 보고 및 재발 방지',
    description:
      '평시는 「사고발생 경위서」를, 중대사고는 「사건·사고 상황보고서」를 제출하고 법정 조사 협조 및 수시 위험성평가를 실시·반영합니다.',
  },
];

/**
 * 4. 주체별 비상 임무 분장 (8개 주체)
 */
export const EMERGENCY_ROLE_DUTIES: EmergencyRoleDuty[] = [
  {
    id: 'duty-control-center',
    entity: '박람회장 방재실',
    subLabel: '시설관리 수급사',
    preventionActivity: 'CCTV·화재 수신반·설비 경보 24시간 상시 모니터링',
    initialAction: '1차 상황 접수 허브, 비상방송 송출, 현장 출동 지령, YEMC·YGPA 전파',
  },
  {
    id: 'duty-heungan',
    entity: '흥안실업(주)',
    subLabel: '시설관리 수급사',
    preventionActivity: '전기·기계·소방설비 등 점검 및 유지보수',
    initialAction: '전원·급수 긴급 차단, 소방설비 가동 확인, 시설물 응급복구',
  },
  {
    id: 'duty-saram',
    entity: '(주)사람과기술',
    subLabel: '환경관리 수급사',
    preventionActivity: '박람회장 전역 환경정비 중 시설 파손·위험요인 상시 확인',
    initialAction: '이상 징후(누수·낙하물·쓰러짐 등) 최초 발견 시 방재실·YEMC 즉시 전파',
  },
  {
    id: 'duty-shinsung',
    entity: '(주)신성CNS',
    subLabel: '안전순찰 수급사',
    preventionActivity: '박람회장 정기 순찰 및 취약구간 감시',
    initialAction: '현장 초동 출동, 위험구역 통제선 설치, 내방객 대피 유도 및 긴급차량 동선 확보',
  },
  {
    id: 'duty-kakao',
    entity: '카카오모빌리티',
    subLabel: '주차운영 관계사',
    preventionActivity: '주차장 입출차 관제, 주차장 내 시설·질서 관리',
    initialAction: '주차장 내 접촉·화재·인명사고 초동 통제, 소방·구급차량 주차장 진입로 확보',
  },
  {
    id: 'duty-yemc-safety',
    entity: 'YEMC 시설안전부',
    preventionActivity: '박람회장 안전보건 점검, 비상연락망 현행화 등',
    initialAction: '현장 총괄 지휘, YGPA 상호 전파, 대표이사 보고, 유관기관 협조 및 사고조사',
  },
  {
    id: 'duty-yemc-biz',
    entity: 'YEMC 사업운영부 시설관리 파트',
    preventionActivity: '시설관리(방재실 포함) 용역 관리·감독 및 시설 유지관리',
    initialAction: '평시 방재실 1차 보고 접수·시설안전부 공유, 시설물 긴급 복구 지원',
  },
  {
    id: 'duty-ygpa',
    entity: 'YGPA 재난안전실 및 해양복합운영부',
    preventionActivity: '박람회장 재난·안전대응 체계 관리, 합동 안전점검 및 안전보건 협의·지원',
    initialAction: '공사 지휘부(사장·재난안전실장·사업단장) 보고, 지자체·해수청 등 유관기관 협조 및 사고수습 지원',
  },
];

/**
 * 최초 구두·서면 보고 필수 항목 (6하 원칙)
 */
export const INITIAL_REPORT_CHECKLIST: ReportRequiredItem[] = [
  {
    id: 'rep-when-where',
    label: '일시 및 장소',
    detail: '발생 시각, 정확한 건물·구역명',
  },
  {
    id: 'rep-type',
    label: '사고 유형 및 개요',
    detail: '화재·추락·끼임·시설파손·해상사고 등 핵심 사실',
  },
  {
    id: 'rep-damage',
    label: '피해 현황',
    detail: '인명 피해(사망·부상 인원 및 상태), 시설·재산 피해 규모',
  },
  {
    id: 'rep-action',
    label: '초동 조치 사항',
    detail: '119·112 신고 여부, 대피 유도, 전원 차단, 현장 통제 현황',
  },
  {
    id: 'rep-reporter',
    label: '보고자 및 현장 연락처',
    detail: '소속(수급사/관계사/직원), 성명, 즉시 통화 가능 번호',
  },
];

/**
 * 주요 직영·입주시설 비상 연락 참고 (9개소)
 */
export const TENANT_FACILITY_CONTACTS: TenantFacilityContact[] = [
  { id: 'fac-skytower', name: '스카이타워', phone: '061-659-2065', kind: '직영' },
  { id: 'fac-memorial', name: '기념관', phone: '061-659-2087', kind: '직영' },
  { id: 'fac-cafesky', name: '카페스카이', phone: '061-659-2070', kind: '직영' },
  { id: 'fac-aquarium', name: '아쿠아리움', phone: '1588-7001', kind: '입주' },
  { id: 'fac-artemuseum', name: '아르떼뮤지엄', phone: '1899-5008', kind: '입주' },
  { id: 'fac-cabinstay', name: '케빈스테이', phone: '061-666-0901', kind: '입주' },
  { id: 'fac-epouser', name: '에뿌제 웨딩홀', phone: '061-662-7333', kind: '입주' },
  { id: 'fac-weather-museum', name: '국립여수해양기상과학관', phone: '061-987-3520', kind: '입주' },
  { id: 'fac-youth-ocean', name: '여수청소년해양교육원', phone: '061-651-1222', kind: '입주' },
];

export const INITIAL_SEED_CHECKLISTS: OrderChecklist[] = [
  {
    id: 'seed-facility-heungan',
    title: '박람회장 시설관리 용역',
    vendorName: '흥안실업(주)',
    department: '사업운영부',
    contractType: 'service',
    hazards: ['height', 'electrical'],
    checkedDocIds: [
      'doc-qualified-contractor',
      'doc-safety-plan',
      'doc-safety-pledge',
      'doc-risk-assessment',
    ],
    memo: '사업운영부 소관 시설관리 용역(흥안실업(주)). 정전 작업은 시설안전부 협의 및 전기안전관리자 입회 하에 07:00~09:00 진행 예정.',
    createdAt: '2026-11-24T09:15:00.000Z',
    updatedAt: '2026-11-27T14:30:00.000Z',
  },
  {
    id: 'seed-elevator-dongsung',
    title: '박람회장 승강기 종합유지보수 용역',
    vendorName: '(주)동성엘레베이터',
    department: '사업운영부',
    contractType: 'service',
    hazards: ['height', 'electrical'],
    checkedDocIds: [
      'doc-qualified-contractor',
      'doc-safety-plan',
      'doc-safety-pledge',
      'doc-risk-assessment',
      'doc-ptw',
      'doc-tbm-log',
    ],
    memo: '사업운영부 소관 승강기 종합유지보수 용역((주)동성엘레베이터). 승강로 피트·기계실 점검 시 추락방지 및 전원 차단(LOTO) 조치 확인.',
    createdAt: '2026-11-22T09:30:00.000Z',
    updatedAt: '2026-11-27T11:20:00.000Z',
  },
  {
    id: 'seed-env-saram',
    title: '박람회장 환경관리 용역',
    vendorName: '(주)사람과기술',
    department: '시설안전부',
    contractType: 'service',
    hazards: ['none'],
    checkedDocIds: [
      'doc-qualified-contractor',
      'doc-safety-plan',
      'doc-service-safety-cost',
      'doc-safety-pledge',
      'doc-risk-assessment',
      'doc-tbm-log',
      'doc-ppe-check',
      'doc-emergency-stop-notice',
    ],
    memo: '시설안전부 소관 환경관리 용역((주)사람과기술). 필수 서류 구비 완료 및 매월 TBM 일지 취합 중.',
    createdAt: '2026-11-18T11:00:00.000Z',
    updatedAt: '2026-11-26T16:10:00.000Z',
  },
  {
    id: 'seed-patrol-shinsung',
    title: '박람회장 안전순찰 용역',
    vendorName: '(주)신성CNS',
    department: '시설안전부',
    contractType: 'service',
    hazards: ['none'],
    checkedDocIds: [
      'doc-qualified-contractor',
      'doc-safety-plan',
      'doc-service-safety-cost',
      'doc-safety-pledge',
      'doc-risk-assessment',
      'doc-tbm-log',
      'doc-ppe-check',
      'doc-emergency-stop-notice',
    ],
    memo: '시설안전부 소관 안전순찰 용역((주)신성CNS). 주·야간 순찰 근무자 보호구 착용 및 비상연락망 고지 확인 완료.',
    createdAt: '2026-11-15T10:00:00.000Z',
    updatedAt: '2026-11-25T15:00:00.000Z',
  },
];
