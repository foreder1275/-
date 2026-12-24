import assert from 'node:assert/strict';
import test from 'node:test';
import { ISO45001_DOCUMENTS } from '../data/iso45001.ts';
import {
  buildOfficialLawWebUrl,
  detectLawRevisionStatus,
  getMonitoredLawById,
  MONITORED_LAWS,
  normalizeDateYmd,
  normalizePromulgationNo,
  parseLawDetailResponse,
  parseLawSearchResponse,
  sanitizeLawGoKrUrl,
  stripMarkupText,
  summarizeLawSyncStatuses,
} from './lawSyncLogic.ts';

test('MONITORED_LAWS aligns 1:1 with all 21 law entries in ISO45001_DOCUMENTS', () => {
  const lawDocs = ISO45001_DOCUMENTS.filter((doc) => doc.level === 'law');
  assert.equal(MONITORED_LAWS.length, 21);
  assert.equal(lawDocs.length, 21);

  const pdfLawDocs = lawDocs.filter((doc) => doc.fileType === 'PDF');
  const apiLawDocs = lawDocs.filter((doc) => doc.fileType === 'LAW_API');
  assert.equal(pdfLawDocs.length, 0);
  assert.equal(apiLawDocs.length, 21);

  for (const doc of apiLawDocs) {
    assert.equal(doc.fileUrl, undefined, `LAW_API entry ${doc.id} should not set fileUrl`);
    assert.equal(doc.downloadFileName, undefined, `LAW_API entry ${doc.id} should not set downloadFileName`);
    assert.equal(doc.pageCount, undefined, `LAW_API entry ${doc.id} should not set pageCount`);
  }

  for (const doc of lawDocs) {
    const monitored = getMonitoredLawById(doc.id);
    assert.ok(monitored, `Missing monitored law config for ${doc.id}`);
    assert.equal(monitored.title, doc.title);
    assert.equal(monitored.baselineDocCode, doc.docCode);
    assert.equal(monitored.baselineDisplayDate, doc.revisedDate);
    assert.ok(monitored.officialWebUrl.startsWith('https://www.law.go.kr/'));
  }

  assert.equal(getMonitoredLawById('invalid-id'), null);
  assert.equal(getMonitoredLawById(''), null);
});

test('normalizeDateYmd and normalizePromulgationNo handle Korean formats', () => {
  assert.equal(normalizeDateYmd('2026.12.08.'), '20261208');
  assert.equal(normalizeDateYmd('2026-07-01'), '20260701');
  assert.equal(normalizeDateYmd('20220127'), '20220127');
  assert.equal(normalizeDateYmd('invalid'), null);
  assert.equal(normalizeDateYmd('20269999'), null);

  assert.equal(normalizePromulgationNo('고용노동부령 제00490호'), '490');
  assert.equal(normalizePromulgationNo('고용노동부고시 제2026-73호'), '2026-73');
  assert.equal(normalizePromulgationNo('제21534호'), '21534');
  assert.equal(normalizePromulgationNo(''), null);
});

test('detectLawRevisionStatus accurately distinguishes unconfigured, up_to_date, amended, upcoming, and error', () => {
  const baseline = { promulgationNo: '21534', effectiveDate: '20261208' };

  const unconfigured = detectLawRevisionStatus({
    configured: false,
    baseline,
    remote: null,
    todayYmd: '20261223',
  });
  assert.equal(unconfigured.status, 'unconfigured');

  const fetchError = detectLawRevisionStatus({
    configured: true,
    baseline,
    remote: null,
    todayYmd: '20261223',
  });
  assert.equal(fetchError.status, 'error');

  const upToDate = detectLawRevisionStatus({
    configured: true,
    baseline,
    remote: {
      mst: '280001',
      lawIdCode: '001766',
      title: '산업안전보건법',
      promulgationDate: '20260407',
      promulgationNo: '21534',
      effectiveDate: '20261208',
      revisionType: '타법개정',
      enforcementState: '현행',
      department: '고용노동부',
      detailWebUrl: 'https://www.law.go.kr/LSW/lsInfoP.do?lsiSeq=280001',
    },
    todayYmd: '20261223',
  });
  assert.equal(upToDate.status, 'up_to_date');

  const amended = detectLawRevisionStatus({
    configured: true,
    baseline,
    remote: {
      mst: '285555',
      lawIdCode: '001766',
      title: '산업안전보건법',
      promulgationDate: '20261215',
      promulgationNo: '22200',
      effectiveDate: '20261220',
      revisionType: '일부개정',
      enforcementState: '현행',
      department: '고용노동부',
      detailWebUrl: 'https://www.law.go.kr/LSW/lsInfoP.do?lsiSeq=285555',
    },
    todayYmd: '20261223',
  });
  assert.equal(amended.status, 'amended');
  assert.match(amended.statusMessage, /22200/);

  const upcoming = detectLawRevisionStatus({
    configured: true,
    baseline,
    remote: {
      mst: '289999',
      lawIdCode: '001766',
      title: '산업안전보건법',
      promulgationDate: '20261027',
      promulgationNo: '22122',
      effectiveDate: '20270428',
      revisionType: '일부개정',
      enforcementState: '시행예정',
      department: '고용노동부',
      detailWebUrl: 'https://www.law.go.kr/LSW/lsInfoP.do?lsiSeq=289999',
    },
    todayYmd: '20261223',
  });
  assert.equal(upcoming.status, 'upcoming');
  assert.match(upcoming.statusMessage, /시행 예정/);
});

test('parseLawSearchResponse handles law array, admrul single object, and ordin responses', () => {
  const oshConfig = getMonitoredLawById('law-03')!;
  const parsedLaw = parseLawSearchResponse(oshConfig, {
    LawSearch: {
      law: [
        {
          법령일련번호: '111111',
          법령명한글: '산업안전보건법 시행령',
          공포일자: '20261207',
          공포번호: '36905',
          시행일자: '20261208',
          제개정구분명: '타법개정',
          현행연혁코드: '현행',
          소관부처명: '고용노동부',
        },
        {
          법령일련번호: '222222',
          법령명한글: '산업안전보건법',
          공포일자: '20260407',
          공포번호: '21534',
          시행일자: '20261208',
          제개정구분명: '타법개정',
          현행연혁코드: '현행',
          소관부처명: '고용노동부',
        },
      ],
    },
  });
  assert.ok(parsedLaw);
  assert.equal(parsedLaw.title, '산업안전보건법');
  assert.equal(parsedLaw.mst, '222222');
  assert.equal(parsedLaw.promulgationNo, '21534');
  assert.equal(
    parsedLaw.detailWebUrl,
    'https://www.law.go.kr/LSW/lsInfoP.do?lsiSeq=222222'
  );

  const noticeConfig = getMonitoredLawById('law-07')!;
  const parsedAdmrul = parseLawSearchResponse(noticeConfig, {
    AdmRulSearch: {
      admrul: {
        행정규칙일련번호: '2100000255555',
        행정규칙명: '사업장 위험성평가에 관한 지침',
        발령일자: '20261104',
        발령번호: '2026-73',
        시행일자: '20261104',
        제개정구분명: '일부개정',
        현행여부: '현행',
        소관부처명: '고용노동부',
      },
    },
  });
  assert.ok(parsedAdmrul);
  assert.equal(parsedAdmrul.promulgationNo, '2026-73');
  assert.equal(
    parsedAdmrul.detailWebUrl,
    'https://www.law.go.kr/LSW/admRulLsInfoP.do?admRulSeq=2100000255555'
  );

  const ordinConfig = getMonitoredLawById('law-11')!;
  const parsedOrdin = parseLawSearchResponse(ordinConfig, {
    OrdinSearch: {
      law: {
        자치법규일련번호: '2137431',
        자치법규명: '전남광주통합특별시 위험물 안전관리 조례',
        공포일자: '20260701',
        공포번호: '229',
        시행일자: '20260701',
        제개정구분명: '제정',
        지자체기관명: '전남광주통합특별시',
      },
    },
  });
  assert.ok(parsedOrdin);
  assert.equal(parsedOrdin.promulgationNo, '229');
  assert.equal(
    parsedOrdin.detailWebUrl,
    'https://www.law.go.kr/LSW/ordinInfoP.do?ordinSeq=2137431'
  );
});

test('parseLawDetailResponse strips HTML and extracts articles for law, admrul, and ordin', () => {
  const detail = parseLawDetailResponse('law', {
    법령: {
      제개정이유: {
        제개정이유내용:
          '<p>도급인의 안전조치 의무를 강화하고 &amp; 산업안전보건관리비 적용 대상을 확대함.</p>',
      },
      개정문: {
        개정문내용: '<![CDATA[제72조제1항 중 일부를 개정한다.]]>',
      },
      조문: {
        조문단위: [
          {
            조문번호: '1',
            조문여부: '전문',
            조문내용: '제1장 총칙',
          },
          {
            조문번호: '64',
            조문제목: '도급에 따른 산업재해 예방조치',
            조문변경여부: 'N',
            조문내용:
              '도급인은 관계수급인 근로자가 도급인의 사업장에서 작업을 하는 경우 협의체를 구성하여야 한다.',
          },
          {
            조문번호: '72',
            조문제목: '건설공사 등의 산업안전보건관리비 계상 등',
            조문변경여부: 'Y',
            조문내용: '제72조(건설공사 등의 산업안전보건관리비 계상 등)',
            항: [
              {
                항제개정유형: '개정',
                항번호: '①',
                항제개정일자문자열: '2026.10.27',
                항내용: '① 도급인은 산업안전보건관리비를 계상하여야 한다.',
              },
            ],
          },
          {
            조문번호: '62',
            조문제목: '건설공사의 안전관리',
            조문변경여부: 'N',
            조문내용:
              '발주청은 건설공사 안전관리계획의 적정성을 검토하고 승인하여야 한다.',
          },
          {
            조문번호: '999',
            조문제목: '무관 조항',
            조문변경여부: 'N',
            조문내용: '일반 행정 사무 처리에 관한 규정이다.',
          },
        ],
      },
    },
  });

  assert.equal(
    detail.revisionReason,
    '도급인의 안전조치 의무를 강화하고 & 산업안전보건관리비 적용 대상을 확대함.'
  );
  assert.equal(detail.revisionSummary, '제72조제1항 중 일부를 개정한다.');
  assert.equal(detail.keyArticles.length, 3);
  assert.equal(detail.keyArticles[0].articleNo, '제72조');
  assert.equal(
    detail.keyArticles[0].excerpt,
    '제72조(건설공사 등의 산업안전보건관리비 계상 등) ① 도급인은 산업안전보건관리비를 계상하여야 한다.'
  );
  assert.equal(detail.keyArticles[1].articleNo, '제64조');
  assert.equal(detail.keyArticles[2].articleNo, '제62조');

  const admrulDetail = parseLawDetailResponse('admrul', {
    AdmRulService: {
      제개정이유: { 제개정이유내용: [['위험성평가 실시 기준 정비']] },
      조문내용: [
        '제1장 총칙',
        '제5조(도급사업의 위험성평가) 도급인과 수급인은 공동으로 위험성평가를 실시한다.',
      ],
    },
  });
  assert.equal(admrulDetail.revisionReason, '위험성평가 실시 기준 정비');
  assert.equal(admrulDetail.keyArticles.length, 1);
  assert.equal(admrulDetail.keyArticles[0].articleNo, '제5조');
  assert.equal(admrulDetail.keyArticles[0].articleTitle, '도급사업의 위험성평가');

  const ordinDetail = parseLawDetailResponse('ordin', {
    LawService: {
      조문: {
        조: [
          {
            조문번호: ['000200', '000200'],
            조제목: '지정수량 미만인 위험물의 저장ㆍ취급',
            조내용:
              '제2조(지정수량 미만인 위험물의 저장ㆍ취급) 소량위험물 저장 기준을 정한다.',
          },
        ],
      },
    },
  });
  assert.equal(ordinDetail.keyArticles.length, 1);
  assert.equal(ordinDetail.keyArticles[0].articleNo, '제2조');
});

test('sanitizeLawGoKrUrl blocks unsafe origins and strips OC secret params', () => {
  const fallback = buildOfficialLawWebUrl('law', '산업안전보건법');

  assert.equal(
    sanitizeLawGoKrUrl('javascript:alert(1)', fallback),
    fallback
  );
  assert.equal(
    sanitizeLawGoKrUrl('https://evil.example.com/law', fallback),
    fallback
  );
  assert.equal(
    sanitizeLawGoKrUrl(
      'https://www.law.go.kr/DRF/lawService.do?OC=secret_key_123&target=law&MST=222222',
      fallback
    ),
    'https://www.law.go.kr/DRF/lawService.do?target=law&MST=222222'
  );
  assert.equal(
    stripMarkupText('<script>alert(1)</script>안전보건'),
    'alert(1)안전보건'
  );
});

test('summarizeLawSyncStatuses aggregates counts accurately', () => {
  const counts = summarizeLawSyncStatuses([
    { status: 'up_to_date' },
    { status: 'up_to_date' },
    { status: 'amended' },
    { status: 'upcoming' },
    { status: 'unconfigured' },
    { status: 'error' },
  ]);
  assert.deepEqual(counts, {
    total: 6,
    upToDate: 2,
    amended: 1,
    upcoming: 1,
    unconfigured: 1,
    error: 1,
  });
});
