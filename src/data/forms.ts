import type { FormTemplate, StageId } from '../types/safety';

/**
 * 여수엑스포관리(주) 표준 안전보건 서식 카탈로그.
 * 신규 양식 파일(PDF, HWP, DOCX, XLSX 등)을 /public/assets/aistudio/ 에 추가한 뒤
 * 아래 배열에 항목을 등록하면 양식 다운로드 탭과 관련 서류 상세 가이드에 자동 연동됩니다.
 */
export const FORM_TEMPLATES: FormTemplate[] = [
  {
    id: 'form-contractor-safety-eval',
    title: '수급업체 안전보건 관리 평가표 (세부 평가기준 포함)',
    stage: 'pre_contract',
    fileType: 'PDF',
    pageCount: 7,
    fileUrl: '/assets/aistudio/________________cc9c6122.pdf',
    downloadFileName: '여수엑스포관리_수급업체_안전보건_관리_평가표.pdf',
    description:
      '적격수급업체 선정을 위한 안전보건 관리 평가표(100점 배점·S~D 등급 분류)와 12개 평가항목별 세부 채점 기준(우수·보통·미흡)이 수록되어 있습니다.',
    includedForms: [
      '수급업체 안전보건 관리 평가표 (일반현황·배점·등급분류·12개 항목)',
      '평가항목별 세부 평가기준 (A.관리체제 · B.실행수준 · C.운영관리 · D.재해발생 수준)',
    ],
    relatedDocIds: ['doc-qualified-contractor'],
    updatedDate: '2026.11',
    keywords: [
      '적격수급업체',
      '수급업체',
      '안전보건관리평가표',
      '평가표',
      '선정평가',
      '안전보건수준평가',
      '세부평가기준',
      '등급분류',
    ],
  },
  {
    id: 'form-safety-management-plan',
    title: '안전보건관리계획서 표준 양식',
    stage: 'pre_contract',
    fileType: 'PDF',
    pageCount: 25,
    fileUrl: '/assets/aistudio/__________a2892cf9.pdf',
    downloadFileName: '여수엑스포관리_안전보건관리계획서_표준양식.pdf',
    description:
      '입찰·계약 시 수급업체가 제출하는 안전보건관리계획서 전체 표준 서식으로, 표지·제출문·첨부확인표·목차 및 5대 영역별 작성 양식이 포함되어 있습니다.',
    includedForms: [
      '표지 · 제출문 · 세부 항목 첨부여부 확인표 · 목차',
      'Ⅰ. 과업 개요 · Ⅱ. 안전보건관리체제 (방침·예방활동·조직도·규정·선임)',
      'Ⅲ. 안전보건관리 실행 (위험성평가·교육·보호구·TBM·안전작업허가·이행)',
      'Ⅳ. 안전보건 운영관리 · Ⅴ. 재해발생 수준 (비상대책·산재현황·가입증명원)',
    ],
    relatedDocIds: ['doc-safety-plan', 'doc-qualified-contractor'],
    updatedDate: '2026.11',
    keywords: [
      '안전보건관리계획서',
      '계획서',
      '제출문',
      '안전관리조직도',
      '보호구',
      '비상대책',
      '산재보험',
      '안전보건관리체제',
    ],
  },
  {
    id: 'form-safety-pledge',
    title: '안전보건 확보 의무 이행서약서',
    stage: 'pre_contract',
    fileType: 'PDF',
    pageCount: 1,
    fileUrl: '/assets/aistudio/________________9a1ba11c.pdf',
    downloadFileName: '여수엑스포관리_안전보건_확보_의무_이행서약서.pdf',
    description:
      '계약 체결 시 수급업체 대표이사가 산안법·중대재해처벌법 준수, 착수 전 위험성평가 실시, 중대재해 우려 시 즉시 작업중지 및 수시 위험성평가 이행을 확약하는 서약서 양식입니다.',
    includedForms: [
      '안전보건 확보 의무 이행서약서 (관계법령 준수 · 위험성평가 · 작업중지 확약)',
      '계약업체 주소 · 회사명 · 대표자 날인란 (여수엑스포관리(주) 대표이사 귀하)',
    ],
    relatedDocIds: ['doc-safety-pledge'],
    updatedDate: '2026.11',
    keywords: [
      '안전보건확보의무',
      '이행서약서',
      '서약서',
      '확약서',
      '계약체결',
      '위험성평가',
      '작업중지',
      '대표자날인',
    ],
  },
  {
    id: 'form-safety-special-terms',
    title: '안전관리 계약특수조건 및 별지 서식',
    stage: 'pre_contract',
    fileType: 'PDF',
    pageCount: 13,
    fileUrl: '/assets/aistudio/____________accb3b43.pdf',
    downloadFileName: '여수엑스포관리_안전관리_계약특수조건_및_별지서식.pdf',
    description:
      '계약 체결 시 첨부하는 안전관리 계약특수조건 전문(제1~22조), 필수 안전조치 및 위반 제재 기준(별표 1~2), 이행서약서·경고장·작업중지 관리대장(별지 제1~3호) 통합 서식입니다.',
    includedForms: [
      '안전관리 계약특수조건 전문 (제1조~제22조)',
      '[별표 1~2] 출입 전 필수 안전조치 기준 · 안전수칙 위반 제재 및 조치사항',
      '[별지 제1호] 안전보건 확보 의무 이행서약서',
      '[별지 제2~3호] 경고장(사진대장 포함) · 작업중지 요청 관리대장',
    ],
    relatedDocIds: [
      'doc-safety-pledge',
      'doc-ppe-check',
      'doc-emergency-stop-notice',
    ],
    updatedDate: '2026.11',
    keywords: [
      '계약특수조건',
      '안전관리계약특수조건',
      '이행서약서',
      '안전보건확보의무',
      '서약서',
      '경고장',
      '사진대장',
      '작업중지요청',
      '관리대장',
    ],
  },
  {
    id: 'form-safety-level-eval-guide',
    title: '수급업체 안전보건수준 평가 적용 안내문 (입찰공고용)',
    stage: 'pre_contract',
    fileType: 'PDF',
    pageCount: 2,
    fileUrl: '/assets/aistudio/________________0f2e905d.pdf',
    downloadFileName: '여수엑스포관리_수급업체_안전보건수준_평가_안내문.pdf',
    description:
      '입찰공고문 첨부용 평가 안내 자료로, 작업분류별 계약 가능 등급(A·B·C등급), 12개 항목 배점표(100점), 7일 이내 PDF 제출 절차 및 중대재해처벌법 제4조 의무를 안내합니다.',
    includedForms: [
      '수급업체 안전보건수준 평가 적용 사업 안내 (작업별 통과 등급·제출 기한)',
      '안전보건수준 평가기준 배점표 및 계약업체 안전·보건 확보 의무사항',
    ],
    relatedDocIds: ['doc-qualified-contractor'],
    updatedDate: '2026.11',
    keywords: [
      '안전보건수준평가',
      '입찰공고',
      '평가안내',
      '배점표',
      '적격심사',
      '중대재해처벌법',
      '수급업체평가',
    ],
  },
  {
    id: 'form-safety-obligation-clause',
    title: '안전 및 보건확보 의무 조항 안내 (과업지시서용)',
    stage: 'pre_contract',
    fileType: 'PDF',
    pageCount: 1,
    fileUrl: '/assets/aistudio/__________________c6d75c16.pdf',
    downloadFileName: '여수엑스포관리_안전_및_보건확보_의무_과업조항.pdf',
    description:
      '과업지시서 반영용 표준 조항으로, 안전보건관리계획서 필수 포함 15개 항목(최근 2~3년 실적), 중대재해처벌법 제4조·제9조 조치사항 및 순회·합동점검 참여 기준을 정리했습니다.',
    includedForms: [
      '안전보건관리계획서 필수 포함 15개 항목 및 실적 제출 기준',
      '도급협의체 회의 · 순회점검(주 1회 이상) · 합동점검(분기 1회 이상) 기준',
    ],
    relatedDocIds: [
      'doc-safety-plan',
      'doc-safety-council',
      'doc-joint-inspection',
    ],
    updatedDate: '2026.11',
    keywords: [
      '과업지시서',
      '안전및보건확보의무',
      '도급협의체',
      '순회점검',
      '합동점검',
      '안전보건관리계획서',
      '중대재해처벌법',
    ],
  },
  {
    id: 'form-contractor-safety-info-notice',
    title: '도급인의 안전 및 보건에 관한 정보 제공 안내문',
    stage: 'pre_work',
    fileType: 'PDF',
    pageCount: 6,
    fileUrl: '/assets/aistudio/________________________________a326aa53.pdf',
    downloadFileName: '여수엑스포관리_도급인_안전보건_정보제공_안내문.pdf',
    description:
      '착공 전 도급사업 관계 근로자에게 배포하는 작업정보(YEMC 지침)·편의시설·교육장소 안내 및 화학물질·질식(밀폐공간 별표 18)·붕괴·작업중지요청제 안내문입니다.',
    includedForms: [
      '도급인의 안전 및 보건에 관한 정보 제공 (작업지침·편의시설·교육장소)',
      '유해·위험 화학물질 · 질식(밀폐공간 별표 18) · 붕괴 위험 작업 주의 안내문',
      '작업중지요청제 안내문 (급박한 위험 8대 사례)',
    ],
    relatedDocIds: [
      'doc-safety-council',
      'doc-msds-plan',
      'doc-confined-program',
      'doc-excavation-survey',
      'doc-emergency-stop-notice',
    ],
    updatedDate: '2026.11',
    keywords: [
      '도급인',
      '안전보건정보제공',
      '정보제공',
      '화학물질',
      'MSDS',
      '질식위험',
      '밀폐공간',
      '붕괴위험',
      '작업중지요청제',
      '편의시설',
    ],
  },
  {
    id: 'form-safety-info-confirmation',
    title: '안전 및 보건에 관한 정보 제공 확인서',
    stage: 'pre_work',
    fileType: 'PDF',
    pageCount: 1,
    fileUrl: '/assets/aistudio/_________________________df314390.pdf',
    downloadFileName: '여수엑스포관리_안전_및_보건에_관한_정보_제공_확인서.pdf',
    description:
      '산업안전보건법 제65조 및 시행규칙 제83조에 따라 작업 시작 전 도급인이 작업 구분별 안전보건 지침(YEMC-G), 화학물질·질식·붕괴 주의 안내문, 작업중지요청제 및 편의·교육시설 정보를 제공하고 수급인이 수령 확인하는 서식입니다.',
    includedForms: [
      '작업 구분별 안전보건 작업정보(YEMC 지침) 제공·수령 확인표',
      '유해·위험 작업(화학물질·질식·붕괴) 안내 · 작업중지요청제 · 편의/교육시설 확인 및 도급·수급인 서명란',
    ],
    relatedDocIds: [
      'doc-safety-council',
      'doc-msds-plan',
      'doc-confined-program',
      'doc-emergency-stop-notice',
    ],
    updatedDate: '2026.12',
    keywords: [
      '안전보건정보제공',
      '정보제공확인서',
      '정보 제공 확인서',
      '확인서',
      '도급인',
      '수급인',
      '산안법제65조',
      '시행규칙제83조',
      '작업중지요청제',
      '편의시설',
    ],
  },
  {
    id: 'form-safety-council-plan-minutes',
    title: '안전보건협의체 구성 및 운영 계획서 · 회의록',
    stage: 'pre_work',
    fileType: 'PDF',
    pageCount: 2,
    fileUrl: '/assets/aistudio/_______________________________9b02b38b.pdf',
    downloadFileName: '여수엑스포관리_안전보건협의체_구성_운영계획서_및_회의록.pdf',
    description:
      '산업안전보건법 제64조 및 시행규칙 제79조에 따른 도급사업 안전보건협의체 구성·운영 계획서(정기 월 1회·30일 이내 사전협의 갈음, 위원 구성, 법정 6대 협의사항)와 정기·수시 회의록 통합 서식입니다.',
    includedForms: [
      '안전보건협의체 구성 및 운영 계획서 (사업개요 · 운영방식 · 위원 구성 · 법정 협의사항 6항목)',
      '안전보건협의체 회의록 (정기·수시 회의개요 · 주요 협의 및 의결사항 · 참석자 서명부)',
    ],
    relatedDocIds: ['doc-safety-council'],
    updatedDate: '2026.12',
    keywords: [
      '안전보건협의체',
      '협의체',
      '운영계획서',
      '회의록',
      '도급사업',
      '산안법제64조',
      '시행규칙제79조',
      '혼재작업',
      '사전협의',
    ],
  },
  {
    id: 'form-ptw-bundle',
    title: '안전작업허가서(PTW) 통합 양식 (6종)',
    stage: 'pre_work',
    fileType: 'PDF',
    pageCount: 6,
    fileUrl: '/assets/aistudio/___________cca0ac3f.pdf',
    downloadFileName: '여수엑스포관리_안전작업허가서(PTW)_통합양식.pdf',
    description:
      '일반위험작업(보충허가 포함)부터 화기·전기(정전)·밀폐공간·고소·잠수작업까지 6종 작업허가서 표준 서식이 한 파일에 수록되어 있습니다.',
    includedForms: [
      '첨부 2. 일반작업허가서 (밀폐·정전·굴착·방사선·고소·중장비)',
      '첨부 3. 화기작업허가서',
      '첨부 4. 전기(정전)작업허가서',
      '첨부 5. 밀폐공간출입작업허가서',
      '첨부 6. 고소작업허가서',
      '첨부 7. 잠수작업허가서',
    ],
    relatedDocIds: [
      'doc-ptw',
      'doc-hotwork-plan',
      'doc-electrical-loto',
      'doc-confined-program',
      'doc-diving-plan',
    ],
    updatedDate: '2026.11',
    keywords: [
      'PTW',
      '안전작업허가서',
      '일반작업허가서',
      '화기작업허가서',
      '전기작업허가서',
      '정전작업',
      '밀폐공간출입작업허가서',
      '고소작업허가서',
      '잠수작업허가서',
    ],
  },
  {
    id: 'form-risk-assessment-bundle',
    title: '위험성평가 표준 양식 (붙임 1~3)',
    stage: 'pre_work',
    fileType: 'PDF',
    pageCount: 3,
    fileUrl: '/assets/aistudio/_________b3d39668.pdf',
    downloadFileName: '여수엑스포관리_위험성평가_표준양식.pdf',
    description:
      '사업장 순회점검 유해·위험요인 파악 조사표, 위험성평가 실시 보고서, 위험성 4 이상 감소대책 실행 보고서 3종 통합 서식입니다.',
    includedForms: [
      '붙임 1. 위험성평가 유해·위험요인 파악 조사표(순회점검)',
      '붙임 2. 위험성평가 실시 보고서 양식',
      '붙임 3. 위험성평가 감소대책 실행 보고서 양식(위험성 4이상)',
    ],
    relatedDocIds: ['doc-risk-assessment', 'doc-joint-inspection'],
    updatedDate: '2026.11',
    keywords: [
      '위험성평가',
      '유해위험요인',
      '파악조사표',
      '순회점검',
      '실시보고서',
      '감소대책',
      '실행보고서',
    ],
  },
  {
    id: 'form-confined-suffocation-checklist',
    title: '질식사고 예방 사전점검표 및 안전수칙',
    stage: 'pre_work',
    fileType: 'PDF',
    pageCount: 1,
    fileUrl: '/assets/aistudio/_________________________f4bec87a.pdf',
    downloadFileName: '여수엑스포관리_질식사고_예방_사전점검표_및_안전수칙.pdf',
    description:
      '밀폐공간 작업 착수 전 유해가스(CO·O₂·H₂S·CO₂) 적정공기 기준(산안규칙 제618조), 보유 밀폐공간 유형(저수조·정화조·맨홀 등) 확인 및 질식사고 예방 3대 안전수칙·5개 핵심 점검사항을 확인하는 사전점검표입니다.',
    includedForms: [
      'Ⅰ. 질식사고 위험 밀폐공간 보유 여부 확인표 (저수조·정화조·맨홀·폐수처리조 등 12개 유형)',
      'Ⅱ. 질식사고 예방 핵심 점검사항 (경고표지 · ’25.12.1. 개정 산안규칙 · 작업 전 교육 · 3대 안전수칙)',
    ],
    relatedDocIds: ['doc-confined-program', 'doc-confined-gas-log'],
    updatedDate: '2026.12',
    keywords: [
      '질식사고',
      '질식',
      '밀폐공간',
      '사전점검표',
      '안전수칙',
      '적정공기',
      '산소결핍',
      '유해가스',
      '황화수소',
      '일산화탄소',
      '저수조',
      '맨홀',
      '정화조',
      '송기마스크',
      '공기호흡기',
    ],
  },
  {
    id: 'form-tbm-log',
    title: '작업 전 안전점검회의(TBM) 일지 양식',
    stage: 'during_work',
    fileType: 'PDF',
    pageCount: 1,
    fileUrl: '/assets/aistudio/TBM_______25______025def13.pdf',
    downloadFileName: '여수엑스포관리_작업전_안전점검회의(TBM)_일지.pdf',
    description:
      '작업 당일 착수 직전 작업개요, 핵심 위험요인 및 안전활동, 안전교육 사항을 기록하고 결재받는 표준 TBM 일지 서식입니다.',
    includedForms: [
      '첨부 1. 작업 전 안전점검회의(TBM) 일지 (작업개요·위험요인·안전교육)',
    ],
    relatedDocIds: ['doc-tbm-log'],
    updatedDate: '2026.11',
    keywords: ['TBM', '안전점검회의', '일지', '작업전', '안전교육', '현장점검'],
  },
  {
    id: 'form-emergency-contact-network',
    title: '비상연락망 (재난·사고 전파 및 초동조치)',
    stage: 'during_work',
    fileType: 'PDF',
    pageCount: 1,
    fileUrl: '/assets/aistudio/_________________8462d0c4.pdf',
    downloadFileName: '여수엑스포관리_비상연락망_및_초동조치.pdf',
    description:
      '산업안전보건법 제51조·제52조·제64조에 따른 작업 당일 현장 게시용 표준 서식으로, 여수엑스포관리(주)·여수광양항만공사(YGPA)·유관기관 비상연락망과 재난·사고 전파 체계 및 현장 초동조치 5단계를 수록했습니다.',
    includedForms: [
      '1. 여수세계박람회장 비상연락망 (YEMC · YGPA · 소방·해경·경찰·노동부·안전보건공단)',
      '2. 재난·사고 전파 체계(필수 보고선) 및 현장 초동조치 5단계 (STEP 1~5)',
    ],
    relatedDocIds: ['doc-emergency-stop-notice'],
    updatedDate: '2026.12',
    keywords: [
      '비상연락망',
      '긴급연락망',
      '재난',
      '사고전파',
      '초동조치',
      '방재실',
      'YGPA',
      'YEMC',
      '작업중지',
      '119',
      '현장게시',
    ],
  },
  {
    id: 'form-worker-work-stop-notice',
    title: '근로자 작업중지권 고지 및 서명 확인서',
    stage: 'during_work',
    fileType: 'PDF',
    pageCount: 1,
    fileUrl: '/assets/aistudio/________________________26cb6b26.pdf',
    downloadFileName: '여수엑스포관리_근로자_작업중지권_고지_및_서명_확인서.pdf',
    description:
      '산업안전보건법 제52조에 따른 작업중지요청제 고지 내용(급박한 위험 8대 사례·불이익 처우 금지 보장), 발주부서·수급업체 합동 고지 확인란 및 작업 투입 근로자 전원 서명부가 포함된 확인서입니다.',
    includedForms: [
      '1. 근로자 작업중지권(작업중지요청제) 고지 내용 및 급박한 위험 8대 사례',
      '2. 발주부서·수급업체 합동 고지 확인 및 작업 투입 근로자 서명부 (10인)',
    ],
    relatedDocIds: ['doc-emergency-stop-notice'],
    updatedDate: '2026.12',
    keywords: [
      '작업중지권',
      '작업중지요청제',
      '고지확인서',
      '서명확인서',
      '서명부',
      '급박한위험',
      '산안법제52조',
      '불이익금지',
      '비상연락망',
    ],
  },
];

export function filterFormTemplates(
  forms: FormTemplate[],
  options: { query: string; stage: StageId | 'all' }
): FormTemplate[] {
  const normalizedQuery = options.query.trim().toLowerCase();
  return forms.filter((form) => {
    if (options.stage !== 'all' && form.stage !== options.stage) {
      return false;
    }
    if (!normalizedQuery) return true;

    const haystack = [
      form.title,
      form.description,
      form.fileType,
      ...form.includedForms,
      ...form.keywords,
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(normalizedQuery);
  });
}

export function getFormsForDocument(
  docId: string,
  forms: FormTemplate[] = FORM_TEMPLATES
): FormTemplate[] {
  return forms.filter((form) => form.relatedDocIds.includes(docId));
}
