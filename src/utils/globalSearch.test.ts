import test from 'node:test';
import assert from 'node:assert/strict';
import type { YeosuWeatherSnapshot } from '../types/safetyIntel';
import {
  formatHeaderWeatherSummary,
  QUICK_SEARCH_SUGGESTIONS,
  searchGlobalCatalog,
} from './globalSearch';

test('searchGlobalCatalog returns empty for blank queries and exposes curated suggestions', () => {
  assert.deepEqual(searchGlobalCatalog(''), []);
  assert.deepEqual(searchGlobalCatalog('   '), []);
  assert.ok(QUICK_SEARCH_SUGGESTIONS.length >= 5);
});

test('searchGlobalCatalog ranks exact ISO 45001 code matches first with PDF preview metadata', () => {
  const results = searchGlobalCatalog('P-05');
  assert.ok(results.length >= 1);
  assert.equal(results[0].category, 'iso45001');
  assert.ok(results[0].title.includes('P-05'));
  assert.ok(results[0].pdfPreview?.fileUrl.endsWith('.pdf'));
});

test('searchGlobalCatalog locates 방재실 emergency contact with 061-659-2054 phone number', () => {
  const results = searchGlobalCatalog('방재실');
  assert.ok(results.length >= 1);
  const controlCenter = results.find((r) => r.metaText.includes('061-659-2054'));
  assert.ok(controlCenter, 'Expected 방재실 contact with 061-659-2054');
  assert.equal(controlCenter.tabId, 'emergency_faq');
});

test('searchGlobalCatalog returns cross-category matches for 위험성평가 and 고소작업', () => {
  const raResults = searchGlobalCatalog('위험성평가', 12);
  const categories = new Set(raResults.map((r) => r.category));
  assert.ok(categories.has('shortcut'));
  assert.ok(categories.has('safety_doc') || categories.has('form'));

  const heightResults = searchGlobalCatalog('고소작업', 10);
  assert.ok(heightResults.length >= 2);
});

test('formatHeaderWeatherSummary produces concise one-line text and alert-specific status labels', () => {
  assert.equal(formatHeaderWeatherSummary(null), null);

  const normalSnap: YeosuWeatherSnapshot = {
    locationName: '여수세계박람회장',
    observedAt: '2026-12-30T10:00:00+09:00',
    source: 'open_meteo_live',
    sourceLabel: '실시간 기상',
    officialKeyConfigured: false,
    temperatureC: 14.2,
    apparentTemperatureC: 13.5,
    humidityPct: 55,
    windSpeedMs: 3.4,
    windGustMs: 5.1,
    precipitationMm: 0,
    uvIndex: 3,
    weatherLabel: '맑음',
    pm10: 24,
    pm25: 12,
    airStationName: '여수 덕충동',
    airGradeLabel: '좋음',
    kmaWarnings: [],
    alerts: [],
    overallSeverity: 'normal',
  };

  const normalSummary = formatHeaderWeatherSummary(normalSnap);
  assert.ok(normalSummary);
  assert.equal(normalSummary.oneLineDesktop, '여수 · 14.2℃ · 풍속 3.4m/s · 작업 양호');
  assert.equal(normalSummary.oneLineCompact, '여수 14.2℃');
  assert.equal(normalSummary.severity, 'normal');

  const dangerWindSnap: YeosuWeatherSnapshot = {
    ...normalSnap,
    windSpeedMs: 11.2,
    overallSeverity: 'danger',
    alerts: [
      {
        id: 'wind-danger',
        category: 'wind',
        severity: 'danger',
        title: '강풍 고소작업 중지 기준 초과',
        actionGuide: '옥상·크레인 작업 즉시 중지',
        metricLabel: '11.2m/s',
      },
    ],
  };

  const dangerSummary = formatHeaderWeatherSummary(dangerWindSnap);
  assert.ok(dangerSummary);
  assert.equal(dangerSummary.statusLabel, '강풍 중지검토');
  assert.ok(dangerSummary.oneLineDesktop.includes('11.2m/s'));
  assert.ok(dangerSummary.oneLineDesktop.includes('강풍 중지검토'));
});
