import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyAirQualityGrade,
  evaluateYeosuFieldAlerts,
  parseKoshaAccidentsPayload,
  parseKoshaLawSearchPayload,
  parseKosisStatsPayload,
  pickHighestSeverity,
  sanitizeHttpUrl,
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
