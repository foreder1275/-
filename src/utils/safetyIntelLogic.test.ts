import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildKoshaAttachmentProxyUrl,
  buildKoshaGuideFileProxyUrl,
  classifyAirQualityGrade,
  classifyAttachmentPreviewType,
  evaluateYeosuFieldAlerts,
  extractFileExtension,
  getKoshaSmartCategoryLabel,
  getKosisIndustryRanking,
  getKosisYearlyTrend,
  inferKoshaGuideFieldLabel,
  isAllowedKoshaFileUrl,
  isKoshaGuideCodeQuery,
  KOSHA_LAW_CATEGORIES,
  parseKoshaAccidentsPayload,
  parseKoshaAttachmentsPayload,
  parseKoshaLawSearchPayload,
  parseKoshaSmartSearchPayload,
  parseKosisStatsPayload,
  pickHighestSeverity,
  sanitizeHttpUrl,
  sanitizeKoshaAttachmentUrl,
  summarizeKosisStats,
} from './safetyIntelLogic';

test('evaluateYeosuFieldAlerts flags heatwave, strong wind, rain, dust, and KMA warnings accurately', () => {
  const alerts = evaluateYeosuFieldAlerts({
    temperatureC: 34.2,
    apparentTemperatureC: 35.8,
    windSpeedMs: 11.4,
    windGustMs: 14.2,
    precipitationMm: 12.5,
    pm10: 95,
    pm25: 42,
    kmaWarnings: ['강풍주의보', '폭염경보'],
  });

  const categories = alerts.map((a) => a.category);
  assert.ok(categories.includes('special'));
  assert.ok(categories.includes('heat'));
  assert.ok(categories.includes('wind'));
  assert.ok(categories.includes('rain'));
  assert.ok(categories.includes('air'));
  assert.equal(pickHighestSeverity(alerts), 'danger');
});

test('evaluateYeosuFieldAlerts returns normal state when conditions are calm', () => {
  const alerts = evaluateYeosuFieldAlerts({
    temperatureC: 21.5,
    apparentTemperatureC: 22.0,
    windSpeedMs: 2.3,
    windGustMs: 3.5,
    precipitationMm: 0,
    pm10: 22,
    pm25: 10,
    kmaWarnings: [],
  });

  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].severity, 'normal');
  assert.equal(pickHighestSeverity(alerts), 'normal');
  assert.equal(classifyAirQualityGrade(22, 10).label, '좋음');
});

test('parseKoshaAccidentsPayload parses both JSON and XML responses and strips unsafe URLs/HTML', () => {
  const jsonPayload = JSON.stringify({
    response: {
      body: {
        totalCount: 12,
        items: {
          item: [
            {
              seq: '101',
              title: '<b>고소작업대</b> 작업 중 끼임 재해',
              business: '건설업',
              regDt: '2026-02-10',
              content: '과상승방지장치 미설치로 <script>alert(1)</script> 천장 보에 협착',
              url: 'javascript:alert(1)',
            },
          ],
        },
      },
    },
  });

  const jsonResult = parseKoshaAccidentsPayload(jsonPayload);
  assert.equal(jsonResult.totalCount, 12);
  assert.equal(jsonResult.items.length, 1);
  assert.equal(jsonResult.items[0].title, '고소작업대 작업 중 끼임 재해');
  assert.equal(jsonResult.items[0].detailUrl, null);

  const xmlPayload = `<?xml version="1.0" encoding="UTF-8"?>
    <response><body><totalCount>3</totalCount><items>
      <item><seq>202</seq><title>밀폐공간 질식 사고</title><business>서비스업</business><url>https://www.kosha.or.kr/case/202</url></item>
    </items></body></response>`;
  const xmlResult = parseKoshaAccidentsPayload(xmlPayload);
  assert.equal(xmlResult.totalCount, 3);
  assert.equal(xmlResult.items[0].title, '밀폐공간 질식 사고');
  assert.equal(xmlResult.items[0].detailUrl, 'https://www.kosha.or.kr/case/202');
});

test('parseKoshaLawSearchPayload and parseKosisStatsPayload normalize live records cleanly', () => {
  const lawJson = JSON.stringify({
    response: {
      body: {
        totalCount: 1,
        items: {
          item: [
            {
              id: 'L1',
              category: 'KOSHA GUIDE',
              lawNm: '산업안전보건기준에 관한 규칙',
              joTitle: '제42조(추락의 방지)',
              content: '높이 2미터 이상 장소에서 작업 시 안전난간 설치',
              url: 'https://www.law.go.kr/lsInfoP.do',
            },
          ],
        },
      },
    },
  });
  const lawRes = parseKoshaLawSearchPayload(lawJson);
  assert.equal(lawRes.items.length, 1);
  assert.equal(lawRes.items[0].articleTitle, '제42조(추락의 방지)');
  assert.equal(lawRes.items[0].detailUrl, 'https://www.law.go.kr/lsInfoP.do');

  const kosisRows = parseKosisStatsPayload([
    { PRD_DE: '2023', C1_NM: '건설업', ITM_NM: '재해자수', DT: '31,245', UNIT_NM: '명' },
    { PRD_DE: '2024', C1_NM: '전체', ITM_NM: '사고사망자수', DT: '827', UNIT_NM: '명' },
    { PRD_DE: '2024', C1_NM: '무효', ITM_NM: '재해자수', DT: '-', UNIT_NM: '명' },
  ]);
  assert.equal(kosisRows.length, 2);
  assert.equal(kosisRows[0].value, 31245);
  assert.equal(kosisRows[1].value, 827);
  assert.equal(sanitizeHttpUrl('data:text/html,evil'), null);
});

test('summarizeKosisStats, getKosisYearlyTrend, and getKosisIndustryRanking prioritize accident metrics over enterprise counts', () => {
  const rows = parseKosisStatsPayload([
    { PRD_DE: '2023', C1_NM: '총계', ITM_NM: '사업장수', DT: '3000000', UNIT_NM: '개소' },
    { PRD_DE: '2023', C1_NM: '총계', ITM_NM: '재해자수', DT: '136796', UNIT_NM: '명' },
    { PRD_DE: '2024', C1_NM: '총계', ITM_NM: '재해자수', DT: '142771', UNIT_NM: '명' },
    { PRD_DE: '2024', C1_NM: '총계', ITM_NM: '사망자수', DT: '2098', UNIT_NM: '명' },
    { PRD_DE: '2024', C1_NM: '총계', ITM_NM: '재해율', DT: '0.67', UNIT_NM: '%' },
    { PRD_DE: '2024', C1_NM: '총계', ITM_NM: '사망만인율', DT: '0.98', UNIT_NM: '‱' },
    { PRD_DE: '2024', C1_NM: '건설업', ITM_NM: '재해자수', DT: '32000', UNIT_NM: '명' },
    { PRD_DE: '2024', C1_NM: '제조업', ITM_NM: '재해자수', DT: '34500', UNIT_NM: '명' },
  ]);

  const summary = summarizeKosisStats(rows);
  assert.equal(summary.latestPeriod, '2024');
  assert.equal(summary.availableMetrics[0], '재해자수');
  assert.equal(summary.headlineMetrics.length, 4);

  const trend = getKosisYearlyTrend(rows, '재해자수');
  assert.deepEqual(
    trend.map((t) => t.period),
    ['2023', '2024']
  );

  const ranking = getKosisIndustryRanking(rows, '재해자수', '2024', 5);
  assert.deepEqual(
    ranking.map((r) => r.category),
    ['제조업', '건설업']
  );
});

test('parseKoshaAccidentsPayload preserves boardno and atcflcnt and parseKoshaAttachmentsPayload sanitizes file URLs', () => {
  const accidentPayload = JSON.stringify({
    header: { resultCode: '00', resultMsg: 'NORMAL_CODE' },
    body: {
      totalCount: 6419,
      pageNo: 1,
      numOfRows: 1,
      items: {
        item: [
          {
            business: '제조업',
            contents: '2025.06.25. 톰슨기 유지보수 중 이송장치 사이에 끼임',
            atcflcnt: 2,
            keyword: '톰슨기 유지보수 중 이송장치 사이에 끼임',
            boardno: '202611271337244KHLOZ',
          },
        ],
      },
    },
  });

  const accRes = parseKoshaAccidentsPayload(accidentPayload);
  assert.equal(accRes.items.length, 1);
  assert.equal(accRes.items[0].boardNo, '202611271337244KHLOZ');
  assert.equal(accRes.items[0].attachmentCount, 2);

  const attachPayload = JSON.stringify({
    header: { resultCode: '00', resultMsg: 'NORMAL_CODE' },
    body: {
      totalCount: 3,
      pageNo: 1,
      numOfRows: 10,
      items: {
        item: [
          {
            boardno: '202611271337244KHLOZ',
            filenm: '2025_끼임재해사례.pdf',
            filepath: 'https://portal.kosha.or.kr/api/file/download?id=123',
          },
          {
            boardno: '202611271337244KHLOZ',
            filenm: '현장도면.hwp',
            filepath: '/cmm/fms/FileDown.do?atchFileId=FILE_001',
          },
          {
            boardno: '202611271337244KHLOZ',
            filenm: 'malicious.exe',
            filepath: 'javascript:alert(1)',
          },
        ],
      },
    },
  });

  const attRes = parseKoshaAttachmentsPayload(attachPayload);
  assert.equal(attRes.totalCount, 3);
  assert.equal(attRes.items.length, 3);
  assert.equal(attRes.items[0].fileName, '2025_끼임재해사례.pdf');
  assert.equal(attRes.items[0].fileExtension, 'PDF');
  assert.equal(
    attRes.items[0].fileUrl,
    'https://portal.kosha.or.kr/api/file/download?id=123'
  );
  assert.equal(
    attRes.items[1].fileUrl,
    'https://portal.kosha.or.kr/cmm/fms/FileDown.do?atchFileId=FILE_001'
  );
  assert.equal(attRes.items[1].fileExtension, 'HWP');
  assert.equal(attRes.items[2].fileUrl, null);

  assert.equal(sanitizeKoshaAttachmentUrl('//evil.example/a.pdf'), null);
  assert.equal(sanitizeKoshaAttachmentUrl('data:text/html,hi'), null);
  assert.equal(extractFileExtension('report.final.PDF'), 'PDF');
  assert.equal(extractFileExtension('noextension'), '');
});

test('isAllowedKoshaFileUrl enforces strict KOSHA host allowlist and classifyAttachmentPreviewType routes preview modes', () => {
  assert.equal(
    isAllowedKoshaFileUrl(
      'https://portal.kosha.or.kr/openapi/v1/file/down/stdboard/B1/20261127/D1'
    ),
    true
  );
  assert.equal(isAllowedKoshaFileUrl('https://www.kosha.or.kr/file.pdf'), true);
  assert.equal(
    isAllowedKoshaFileUrl('https://portal.kosha.or.kr.evil.com/file.pdf'),
    false
  );
  assert.equal(isAllowedKoshaFileUrl('http://127.0.0.1:3000/secret'), false);
  assert.equal(
    isAllowedKoshaFileUrl('http://169.254.169.254/latest/meta-data/'),
    false
  );
  assert.equal(
    isAllowedKoshaFileUrl('https://user:pass@portal.kosha.or.kr/file.pdf'),
    false
  );
  assert.equal(isAllowedKoshaFileUrl('javascript:alert(1)'), false);

  assert.equal(classifyAttachmentPreviewType('끼임재해사례.pdf', 'PDF'), 'pdf');
  assert.equal(classifyAttachmentPreviewType('현장사진.jpg'), 'image');
  assert.equal(classifyAttachmentPreviewType('도면.PNG', 'PNG'), 'image');
  assert.equal(classifyAttachmentPreviewType('보고서.hwp', 'HWP'), 'download_only');

  assert.equal(
    buildKoshaAttachmentProxyUrl('202611271337244KHLOZ', 0),
    '/api/safety-intel/accidents/202611271337244KHLOZ/attachments/0/file'
  );
  assert.equal(
    buildKoshaAttachmentProxyUrl('202611271337244KHLOZ', 1, { download: true }),
    '/api/safety-intel/accidents/202611271337244KHLOZ/attachments/1/file?download=1'
  );
});

test('KOSHA GUIDE search retains only KOSHA GUIDE category and parses live getKoshaGuide payloads', () => {
  assert.deepEqual(
    KOSHA_LAW_CATEGORIES.map((c) => c.label),
    ['KOSHA GUIDE']
  );

  const guidePayload = JSON.stringify({
    header: { resultCode: '00', resultMsg: 'NORMAL_CODE' },
    body: {
      pageNo: 1,
      totalCount: 2,
      numOfRows: 10,
      items: {
        item: [
          {
            techGdlnNm: '건설공사의 고소작업대 안전보건작업지침',
            techGdlnNo: 'C-74-2015',
            techGdlnOfancYmd: '2015-06-18',
            fileDownloadUrl:
              'https://portal.kosha.or.kr/openapi/v1/file/down/FL000158833192115972467/3',
          },
          {
            techGdlnNm: '이동식 고소작업대의 선정과 안전관리에 관한 기술지침',
            techGdlnNo: 'M-155-2023',
            techGdlnOfancYmd: '2023-08-24',
            fileDownloadUrl:
              'https://portal.kosha.or.kr/openapi/v1/file/down/FL000204544535100259949/4',
          },
        ],
      },
    },
  });

  const parsed = parseKoshaLawSearchPayload(guidePayload);
  assert.equal(parsed.totalCount, 2);
  assert.equal(parsed.items.length, 2);
  assert.equal(parsed.items[0].guideNo, 'C-74-2015');
  assert.equal(parsed.items[0].category, 'KOSHA GUIDE · 건설안전');
  assert.equal(parsed.items[0].publishedDate, '2015-06-18');
  assert.equal(
    parsed.items[0].detailUrl,
    'https://portal.kosha.or.kr/openapi/v1/file/down/FL000158833192115972467/3'
  );
  assert.equal(parsed.items[1].category, 'KOSHA GUIDE · 기계안전');

  assert.equal(inferKoshaGuideFieldLabel('E-12-2022'), 'KOSHA GUIDE · 전기안전');
  assert.equal(isKoshaGuideCodeQuery('C-74-2015'), true);
  assert.equal(isKoshaGuideCodeQuery('M-155'), true);
  assert.equal(isKoshaGuideCodeQuery('고소작업대'), false);
  assert.equal(
    buildKoshaGuideFileProxyUrl('C-74-2015'),
    '/api/safety-intel/kosha-guide/C-74-2015/file'
  );
  assert.equal(
    buildKoshaGuideFileProxyUrl('C-74-2015', { download: true }),
    '/api/safety-intel/kosha-guide/C-74-2015/file?download=1'
  );
});

test('parseKoshaSmartSearchPayload parses law articles, category counts, associated words, and strips highlight markup safely', () => {
  const smartPayload = JSON.stringify({
    response: {
      header: { resultCode: '00', resultMsg: 'NORMAL_SERVICE' },
      body: {
        totalCount: 8,
        associated_word: ['산업안전보건', '추락방지', '안전대'],
        categorycount: { '1': 0, '4': 8, '8': 1 },
        items: {
          item: [
            {
              category: '4',
              doc_id: 'KOSHA04_418',
              title: '제418조 교량에서의 추락 방지',
              content:
                '사업주는 교량 작업 시 안전난간 또는 안전망을 설치하여야 한다.\n1. 안전대 지급',
              highlight_content:
                "사업주는 <em class='smart'>추락</em> 방지 조치를 <script>alert(1)</script> 하여야 한다.",
              filepath: 'javascript:alert(1)',
              score: 82.3,
            },
            {
              category: '6',
              doc_id: 'KOSHA06_43873',
              title: '고소작업대 안전관리 매뉴얼',
              highlight_content: "<em class='smart'>고소작업대</em> 점검표<br/>주의사항",
              media_style: '책자',
              filepath:
                'https://portal.kosha.or.kr/archive/cent-archive/master-detail1?medSeq=43873',
              score: 474.3,
            },
          ],
        },
      },
    },
  });

  const parsed = parseKoshaSmartSearchPayload(smartPayload, '0');
  assert.equal(parsed.totalCount, 8);
  assert.equal(parsed.categoryCounts['4'], 8);
  assert.deepEqual(parsed.associatedWords, ['산업안전보건', '추락방지', '안전대']);
  assert.equal(parsed.items.length, 2);
  assert.equal(parsed.items[0].categoryLabel, '산업안전보건기준에 관한 규칙');
  assert.equal(parsed.items[0].fileUrl, null);
  assert.ok(parsed.items[0].content.includes('\n1. 안전대 지급'));
  assert.equal(parsed.items[1].mediaStyle, '책자');
  assert.equal(parsed.items[1].content, '고소작업대 점검표\n주의사항');
  assert.equal(
    parsed.items[1].fileUrl,
    'https://portal.kosha.or.kr/archive/cent-archive/master-detail1?medSeq=43873'
  );
  assert.equal(getKoshaSmartCategoryLabel('8'), '중대재해처벌법');
});

