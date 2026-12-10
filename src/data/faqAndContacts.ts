import type { EmergencyContact, FaqItem, OrderChecklist } from '../types/safety';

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
      '1) 즉시 작업 중지 및 추가 위험 차단 → 2) 119 신고 및 응급구호 → 3) 현장 보존(절대 임의 훼손 금지) → 4) 박람회장 방재실 및 여수엑스포관리(주)(YEMC) 시설안전부(야간·휴일 당직실) 즉시 보고 후 여수광양항만공사(YGPA) 해양복합운영부 전파 → 5) 산업안전보건법상 중대재해(사망 1명 이상, 3개월 이상 요양 부상자 동시 2명 이상, 부상자·직업성 질병자 동시 10명 이상) 해당 시 고용노동부 여수지청 지체 없이 보고(미보고 시 3천만 원 이하 과태료) 순서로 대응합니다. ※ 중대재해처벌법상 중대산업재해는 사망 1명 이상, 동일 사고로 6개월 이상 치료 부상자 2명 이상 등입니다.',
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

export const EMERGENCY_CONTACTS: EmergencyContact[] = [
  // 여수엑스포관리(주) (YEMC)
  {
    id: 'contact-safety-dept',
    name: '시설안전부',
    role: '안전보건 총괄',
    phone: '061-659-2041',
    phones: ['061-659-2041', '061-659-2042'],
    category: 'internal',
    hours: '평일 09:00 ~ 18:00',
    note: '사고 발생 시 대표이사 보고 및 여수광양항만공사(YGPA) 전파',
  },
  {
    id: 'contact-yemc-duty',
    name: '당직실 (야간·휴일)',
    role: '여수엑스포관리(주) 야간·휴일 사고 접수 및 상황 전파',
    phone: '061-659-2020',
    category: 'internal',
    hours: '야간 및 휴일 운영',
    note: '근무시간 외 재난·사고 발생 시 즉시 연락 및 대표이사·YGPA 전파',
  },
  {
    id: 'contact-control-center',
    name: '박람회장 방재실',
    role: '화재·정전·시설 비상 출동 및 감지기 통제',
    phone: '061-659-2054',
    category: 'internal',
    hours: '연중무휴 24시간 상시 운영',
    note: '최초 상황 인지·전파, 화기작업 사전 통보 및 구급차 유도 지원',
  },
  // 여수광양항만공사 (YGPA)
  {
    id: 'contact-ygpa-marine',
    name: '해양복합운영부',
    role: '여수광양항만공사(YGPA) 박람회장 재난·사고 상황관리',
    phone: '061-797-4548',
    phones: ['061-797-4548', '061-797-4563', '010-2985-2134'],
    category: 'ygpa',
    hours: '평일 09:00 ~ 18:00 (비상연락 포함)',
    note: '여수엑스포단장 → 재난안전실·사장 보고 및 유관기관 상황 전파',
  },
  {
    id: 'contact-ygpa-duty',
    name: '당직실 (야간·휴일)',
    role: '여수광양항만공사(YGPA) 야간·휴일 상황실',
    phone: '061-797-4300',
    category: 'ygpa',
    hours: '야간 및 휴일 운영',
    note: '야간·휴일 재난·사고 발생 시 여수광양항만공사 상황 전파',
  },
  // 유관기관 및 긴급 구조 신고
  {
    id: 'contact-119',
    name: '긴급구조·화재·구급 (119)',
    role: '여수소방서 박람회119안전센터 연계',
    phone: '119',
    category: 'external',
    hours: '24시간 긴급출동',
    note: '정확한 건물명(국제관·엑스포홀·빅오 등)과 출입 게이트 번호 안내',
  },
  {
    id: 'contact-yeosu-fire',
    name: '여수소방서 (상황실)',
    role: '화재·구조·구급 상황실 직통 연락',
    phone: '061-680-0900',
    category: 'external',
    hours: '24시간 상시 운영',
    note: '화재·인명사고 발생 시 신고 및 상황 전파',
  },
  {
    id: 'contact-yeosu-coastguard',
    name: '여수해양경찰서 (종합상황실)',
    role: '해상·빅오(Big-O) 수역·잠수작업 사고 대응',
    phone: '061-840-2442',
    phones: ['061-840-2442', '061-840-2342'],
    category: 'external',
    hours: '24시간 상시 운영',
    note: '박람회장 해상 구역 익수·선박·잠수사고 발생 시 즉시 신고',
  },
  {
    id: 'contact-yeosu-police',
    name: '여수경찰서 (상황실)',
    role: '치안·안전사고 현장 통제 및 수사 연계',
    phone: '061-660-8329',
    category: 'external',
    hours: '24시간 상시 운영',
    note: '중대사고·시설 피해·현장 통제 필요 시 신고 및 전파',
  },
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

export const ACCIDENT_CHART_PDF_URL = '/assets/aistudio/_______________b4c9824d.pdf';

export const INCIDENT_RESPONSE_STEPS = [
  {
    step: '01',
    title: '즉시 작업중지 및 대피',
    description: '전원 차단·기계 정지 등 2차 재해 요인을 제거하고 주변 근로자와 박람회장 관람객을 안전구역으로 대피시킵니다.',
  },
  {
    step: '02',
    title: '119 신고 및 응급구호',
    description: '재해자 의식·호흡 확인 후 119(여수소방서·여수경찰서·여수해양경찰서)에 정확한 위치·게이트 번호를 알리고 방재실에 유도를 요청합니다.',
  },
  {
    step: '03',
    title: 'YGPA·YEMC 사고 전파',
    description: '박람회장 방재실·시설안전부(야간·휴일 당직실) → 대표이사 보고와 동시에 여수광양항만공사(YGPA) 해양복합운영부로 유·무선 전파 후 상황보고서를 제출합니다.',
  },
  {
    step: '04',
    title: '사고 현장 원형 보존',
    description: '인명 구조에 필요한 최소 조치를 제외하고 장비·자재·보호구 위치를 임의로 이동하거나 훼손하지 말고 통제선을 설치합니다.',
  },
  {
    step: '05',
    title: '관계기관 법정 보고',
    description:
      '산안법상 중대재해(사망 1명 이상, 3개월 이상 요양 부상자 동시 2명 이상 등) 시 고용노동부 여수지청에 지체 없이 보고하고, 3일 이상 휴업이 필요한 산재 발생 시 1개월 이내 산업재해조사표를 제출합니다.',
  },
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
