import { SAFETY_DOCUMENTS } from '../data/documents';
import {
  ACCIDENT_CHART_PAGE_COUNT,
  ACCIDENT_CHART_PDF_FILENAME,
  ACCIDENT_CHART_PDF_URL,
  AGENCY_CONTACTS,
  COMMAND_CONTACTS,
  CONTRACTOR_CONTACTS,
  FAQ_ITEMS,
  TENANT_FACILITY_CONTACTS,
} from '../data/faqAndContacts';
import { FORM_TEMPLATES } from '../data/forms';
import { ISO45001_DOCUMENTS } from '../data/iso45001';
import type {
  Iso45001Level,
  SafetyDocument,
  StageId,
  TabId,
} from '../types/safety';
import type {
  SafetyAlertSeverity,
  YeosuWeatherSnapshot,
} from '../types/safetyIntel';

export type GlobalSearchCategory =
  | 'shortcut'
  | 'safety_doc'
  | 'form'
  | 'iso45001'
  | 'contact'
  | 'faq';

export interface QuickPdfTarget {
  title: string;
  subtitle?: string;
  fileUrl: string;
  downloadFileName: string;
  pageCount?: number;
}

export interface GlobalSearchResult {
  id: string;
  category: GlobalSearchCategory;
  categoryLabel: string;
  title: string;
  subtitle: string;
  metaText: string;
  tabId: TabId;
  safetyDoc?: SafetyDocument;
  pdfPreview?: QuickPdfTarget;
  score: number;
}

interface IndexedSearchItem {
  id: string;
  category: GlobalSearchCategory;
  categoryLabel: string;
  title: string;
  subtitle: string;
  metaText: string;
  tabId: TabId;
  primaryText: string;
  secondaryText: string;
  codeText?: string;
  safetyDoc?: SafetyDocument;
  pdfPreview?: QuickPdfTarget;
}

export const QUICK_SEARCH_SUGGESTIONS: readonly string[] = [
  '위험성평가',
  '방재실',
  '안전작업허가서',
  'TBM',
  '고소작업',
  '사고상황관리 전파체계도',
];

const STAGE_LABELS: Record<StageId, string> = {
  pre_contract: '계약·착공 전',
  pre_work: '작업 개시 전',
  during_work: '작업 중·준공',
};

const ISO_LEVEL_LABELS: Record<Iso45001Level, string> = {
  law: '법령',
  regulation: '사규',
  manual: '매뉴얼',
  procedure: '절차서',
  guide: '지침서',
};

const FEATURE_SHORTCUTS: IndexedSearchItem[] = [
  {
    id: 'shortcut-risk-assessment',
    category: 'shortcut',
    categoryLabel: '안전문서 생성',
    title: '위험성평가표 작성 (<붙임 1~3> 공식 양식)',
    subtitle: '순회점검 조사표 · 15항목 실시 보고서 · 위험성 4이상 감소대책 실행 보고서',
    metaText: '안전문서 생성 바로가기',
    tabId: 'safety_doc_gen',
    primaryText: '위험성평가표 위험성평가 붙임1 붙임2 붙임3 순회점검 감소대책 안전문서 생성',
    secondaryText: 'AI 자동 작성 현장 사진 위험요인 PDF 출력',
  },
  {
    id: 'shortcut-tbm',
    category: 'shortcut',
    categoryLabel: '안전문서 생성',
    title: 'TBM 활동일지 작성 (<첨부1> 개정 양식)',
    subtitle: '작업 전 안전점검회의 일지 · 작업개요 · 위험요인 및 안전활동 · 안전교육',
    metaText: '안전문서 생성 바로가기',
    tabId: 'safety_doc_gen',
    primaryText: 'TBM 활동일지 작업전 안전점검회의 첨부1 안전문서 생성',
    secondaryText: '작업 전 미팅 일지 작성 인쇄 PDF',
  },
  {
    id: 'shortcut-ptw',
    category: 'shortcut',
    categoryLabel: '안전문서 생성',
    title: '안전작업허가서(PTW) 작성 (<첨부 2~7> 6종)',
    subtitle: '일반위험 · 화기 · 전기(정전) · 밀폐공간 · 고소 · 잠수작업 허가서',
    metaText: '안전문서 생성 바로가기',
    tabId: 'safety_doc_gen',
    primaryText: '안전작업허가서 PTW 일반위험 화기 정전 전기 밀폐공간 고소 잠수 첨부2 첨부3 첨부4 첨부5 첨부6 첨부7',
    secondaryText: '작업허가서 보충작업허가 가스농도 측정',
  },
  {
    id: 'shortcut-accident-chart',
    category: 'shortcut',
    categoryLabel: '비상 대응',
    title: 'YGPA–YEMC 사고상황관리 전파체계도 (개정본 PDF)',
    subtitle: '사고발생 시 전파체계도 · 통합 비상연락망 · 단계별 대응절차 · 박람회장 조감도',
    metaText: `공식 PDF · ${ACCIDENT_CHART_PAGE_COUNT}p`,
    tabId: 'emergency_faq',
    primaryText: '사고상황관리 전파체계도 비상연락망 사고전파 체계도 조감도 중대사고 직보',
    secondaryText: 'YGPA YEMC 방재실 119 112 여수소방서 여수해경',
    pdfPreview: {
      title: 'YGPA–YEMC 사고상황관리 전파체계도',
      subtitle: '비상 전파체계 · 통합 연락망 · 대응 절차 · 박람회장 조감도',
      fileUrl: ACCIDENT_CHART_PDF_URL,
      downloadFileName: ACCIDENT_CHART_PDF_FILENAME,
      pageCount: ACCIDENT_CHART_PAGE_COUNT,
    },
  },
  {
    id: 'shortcut-weather-intel',
    category: 'shortcut',
    categoryLabel: '안전정보·기상',
    title: '여수박람회장 실시간 기상 · 산재통계 · 재해사례 · 법령/코샤가이드',
    subtitle: '실시간 풍속/기온/강수 작업주의 판정, KOSIS 산재통계, KOSHA 재해사례·법령 스마트검색',
    metaText: '안전정보·기상 바로가기',
    tabId: 'safety_intel',
    primaryText: '여수 기상 날씨 풍속 폭염 강풍 미세먼지 산재통계 KOSIS 재해사례 코샤가이드 KOSHA GUIDE 법령 스마트검색',
    secondaryText: '기상청 에어코리아 안전보건공단 기술지침',
  },
  {
    id: 'shortcut-diagnosis',
    category: 'shortcut',
    categoryLabel: '서류 진단',
    title: '도급·용역·공사 발주 필수 안전보건 서류 진단',
    subtitle: '계약 유형과 위험작업 선택으로 단계별 필수 서류 도출 및 AI 서류 검증',
    metaText: '서류 진단 바로가기',
    tabId: 'diagnosis',
    primaryText: '서류 진단 발주 체크리스트 도급 용역 건설공사 필수서류 AI 검증',
    secondaryText: '적격수급업체 선정 안전보건관리계획서',
  },
];

let cachedIndex: IndexedSearchItem[] | null = null;

function buildGlobalSearchIndex(): IndexedSearchItem[] {
  if (cachedIndex) return cachedIndex;

  const items: IndexedSearchItem[] = [...FEATURE_SHORTCUTS];

  for (const doc of SAFETY_DOCUMENTS) {
    items.push({
      id: `doc:${doc.id}`,
      category: 'safety_doc',
      categoryLabel: '발주 서류',
      title: doc.title,
      subtitle: `${doc.legalBasis} · ${doc.deadline}`,
      metaText: `${STAGE_LABELS[doc.stage]} · ${doc.owner}`,
      tabId: 'all_docs',
      primaryText: `${doc.title} ${doc.shortTitle} ${doc.keywords.join(' ')}`,
      secondaryText: `${doc.legalBasis} ${doc.legalSummary} ${doc.triggerNote}`,
      safetyDoc: doc,
    });
  }

  for (const form of FORM_TEMPLATES) {
    items.push({
      id: `form:${form.id}`,
      category: 'form',
      categoryLabel: '표준 양식',
      title: form.title,
      subtitle: form.description,
      metaText: `${STAGE_LABELS[form.stage]} · ${form.fileType}${form.pageCount ? ` ${form.pageCount}p` : ''}`,
      tabId: 'forms',
      primaryText: `${form.title} ${form.keywords.join(' ')}`,
      secondaryText: `${form.description} ${form.includedForms.join(' ')}`,
      pdfPreview:
        form.fileType === 'PDF'
          ? {
              title: form.title,
              subtitle: `표준 안전보건 양식 · ${STAGE_LABELS[form.stage]}`,
              fileUrl: form.fileUrl,
              downloadFileName: form.downloadFileName,
              pageCount: form.pageCount,
            }
          : undefined,
    });
  }

  for (const iso of ISO45001_DOCUMENTS) {
    const levelLabel = ISO_LEVEL_LABELS[iso.level];
    items.push({
      id: `iso:${iso.id}`,
      category: 'iso45001',
      categoryLabel: `법령·사규·ISO (${levelLabel})`,
      title: iso.docCode ? `${iso.docCode} ${iso.title}` : iso.title,
      subtitle: iso.description,
      metaText: iso.fileUrl
        ? `${levelLabel} · PDF${iso.pageCount ? ` ${iso.pageCount}p` : ''}`
        : `${levelLabel} · 국가법령정보`,
      tabId: 'iso45001',
      codeText: iso.docCode,
      primaryText: `${iso.docCode} ${iso.title} ${levelLabel} ${iso.keywords.join(' ')}`,
      secondaryText: `${iso.description} ${iso.highlights.join(' ')}`,
      pdfPreview: iso.fileUrl
        ? {
            title: iso.docCode ? `${iso.docCode} ${iso.title}` : iso.title,
            subtitle: `${levelLabel} · ${iso.revision} (${iso.revisedDate})`,
            fileUrl: iso.fileUrl,
            downloadFileName: iso.downloadFileName || `${iso.title}.pdf`,
            pageCount: iso.pageCount,
          }
        : undefined,
    });
  }

  for (const c of COMMAND_CONTACTS) {
    const phones = [...c.officePhones, ...(c.mobilePhone ? [c.mobilePhone] : [])];
    items.push({
      id: `cmd:${c.id}`,
      category: 'contact',
      categoryLabel: '비상연락망',
      title: `${c.orgGroup} ${c.title} (${c.personName})`,
      subtitle: c.role,
      metaText: phones.join(' · '),
      tabId: 'emergency_faq',
      primaryText: `${c.orgGroup} ${c.title} ${c.personName} ${phones.join(' ')}`,
      secondaryText: c.role,
    });
  }

  for (const c of CONTRACTOR_CONTACTS) {
    const phoneSummary = c.officePhones
      .map((p) => (p.label ? `${p.label} ${p.number}` : p.number))
      .join(' · ');
    items.push({
      id: `ctr:${c.id}`,
      category: 'contact',
      categoryLabel: c.isControlCenter ? '방재실 · 비상연락망' : '비상연락망',
      title: `${c.companyName} (${c.field} · ${c.managerName})`,
      subtitle: c.duty,
      metaText: c.mobilePhone ? `${phoneSummary} · ${c.mobilePhone}` : phoneSummary,
      tabId: 'emergency_faq',
      primaryText: `${c.companyName} ${c.field} ${c.managerName} ${phoneSummary} ${c.isControlCenter ? '방재실 상황실 24시간 CCTV' : ''}`,
      secondaryText: c.duty,
    });
  }

  for (const a of AGENCY_CONTACTS) {
    const phoneSummary = [
      ...(a.emergencyNumber ? [`긴급 ${a.emergencyNumber}`] : []),
      ...a.situationPhones.map((p) => `${p.label} ${p.number}`),
      ...a.localPhones.map((p) => `${p.label} ${p.number}`),
    ].join(' · ');
    items.push({
      id: `agency:${a.id}`,
      category: 'contact',
      categoryLabel: '유관기관 비상연락망',
      title: a.emergencyNumber ? `${a.agencyName} (${a.emergencyNumber})` : a.agencyName,
      subtitle: a.jurisdiction,
      metaText: phoneSummary,
      tabId: 'emergency_faq',
      primaryText: `${a.agencyName} ${a.emergencyNumber ?? ''} ${phoneSummary}`,
      secondaryText: a.jurisdiction,
    });
  }

  for (const t of TENANT_FACILITY_CONTACTS) {
    items.push({
      id: `tenant:${t.id}`,
      category: 'contact',
      categoryLabel: '박람회장 시설 연락처',
      title: `${t.name} (${t.kind})`,
      subtitle: `여수세계박람회장 주요 ${t.kind} 시설 비상 연락`,
      metaText: t.phone,
      tabId: 'emergency_faq',
      primaryText: `${t.name} ${t.kind} ${t.phone}`,
      secondaryText: '박람회장 직영 입주시설 비상연락처',
    });
  }

  for (const faq of FAQ_ITEMS) {
    items.push({
      id: `faq:${faq.id}`,
      category: 'faq',
      categoryLabel: '실무 FAQ',
      title: faq.question,
      subtitle: faq.answer,
      metaText: `${faq.category} · ${faq.relatedLaw}`,
      tabId: 'emergency_faq',
      primaryText: `${faq.question} ${faq.category} ${faq.relatedLaw}`,
      secondaryText: faq.answer,
    });
  }

  cachedIndex = items;
  return items;
}

function normalizeQueryText(input: string): string {
  return input.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function searchGlobalCatalog(
  rawQuery: string,
  limit = 12
): GlobalSearchResult[] {
  const normalized = normalizeQueryText(rawQuery);
  if (!normalized) return [];

  const tokens = normalized.split(' ').filter((t) => t.length > 0);
  const compactQuery = normalized.replace(/[\s-]/g, '');
  const index = buildGlobalSearchIndex();

  const matches: GlobalSearchResult[] = [];

  for (const item of index) {
    const titleLower = item.title.toLowerCase();
    const primaryLower = item.primaryText.toLowerCase();
    const secondaryLower = item.secondaryText.toLowerCase();
    const codeLower = (item.codeText || '').toLowerCase();
    const combinedLower = `${primaryLower} ${secondaryLower}`;
    const compactCode = codeLower.replace(/[\s-]/g, '');
    const compactTitle = titleLower.replace(/[\s-]/g, '');

    let score = 0;

    if (codeLower && (codeLower === normalized || compactCode === compactQuery)) {
      score += 120;
    } else if (titleLower === normalized || compactTitle === compactQuery) {
      score += 100;
    } else if (
      titleLower.startsWith(normalized) ||
      compactTitle.startsWith(compactQuery)
    ) {
      score += 75;
    } else if (
      titleLower.includes(normalized) ||
      compactTitle.includes(compactQuery)
    ) {
      score += 55;
    } else if (primaryLower.includes(normalized)) {
      score += 40;
    } else if (secondaryLower.includes(normalized)) {
      score += 20;
    }

    if (tokens.length > 1) {
      let matchedTokens = 0;
      for (const token of tokens) {
        if (titleLower.includes(token)) {
          matchedTokens += 1;
          score += 18;
        } else if (primaryLower.includes(token)) {
          matchedTokens += 1;
          score += 12;
        } else if (combinedLower.includes(token)) {
          matchedTokens += 1;
          score += 6;
        }
      }
      if (matchedTokens === tokens.length) {
        score += 25;
      } else if (matchedTokens === 0) {
        continue;
      }
    } else if (score === 0) {
      continue;
    }

    // Slight priority boost for direct shortcuts & primary operational items
    if (item.category === 'shortcut') score += 6;
    if (item.category === 'contact' && item.categoryLabel.includes('방재실')) {
      score += 10;
    }

    matches.push({
      id: item.id,
      category: item.category,
      categoryLabel: item.categoryLabel,
      title: item.title,
      subtitle: item.subtitle,
      metaText: item.metaText,
      tabId: item.tabId,
      safetyDoc: item.safetyDoc,
      pdfPreview: item.pdfPreview,
      score,
    });
  }

  matches.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title, 'ko'));
  return matches.slice(0, Math.max(1, limit));
}

export interface HeaderWeatherSummaryData {
  locationShort: string;
  tempText: string | null;
  windText: string | null;
  weatherLabel: string;
  statusLabel: string;
  severity: SafetyAlertSeverity;
  oneLineDesktop: string;
  oneLineCompact: string;
  accessibleLabel: string;
}

function deriveShortStatusLabel(snapshot: YeosuWeatherSnapshot): string {
  const topAlert = snapshot.alerts.find(
    (a) => a.severity === snapshot.overallSeverity && a.severity !== 'normal'
  );

  if (snapshot.overallSeverity === 'danger') {
    if (topAlert?.category === 'wind') return '강풍 중지검토';
    if (topAlert?.category === 'rain') return '호우 중지검토';
    if (topAlert?.category === 'heat') return '폭염 위험';
    if (topAlert?.category === 'cold') return '한파 위험';
    return '기상 위험';
  }
  if (snapshot.overallSeverity === 'warning') {
    if (topAlert?.category === 'wind') return '강풍 경고';
    if (topAlert?.category === 'rain') return '강수 경고';
    if (topAlert?.category === 'heat') return '폭염 경고';
    if (topAlert?.category === 'cold') return '한파 경고';
    if (topAlert?.category === 'air') return '미세먼지 나쁨';
    return '기상 경고';
  }
  if (snapshot.overallSeverity === 'caution') {
    if (topAlert?.category === 'wind') return '풍속 주의';
    if (topAlert?.category === 'rain') return '강수 주의';
    if (topAlert?.category === 'heat') return '더위 주의';
    if (topAlert?.category === 'cold') return '추위 주의';
    if (topAlert?.category === 'air') return '대기 주의';
    return '작업 주의';
  }
  return '작업 양호';
}

export function formatHeaderWeatherSummary(
  snapshot: YeosuWeatherSnapshot | null
): HeaderWeatherSummaryData | null {
  if (!snapshot) return null;

  const tempText =
    typeof snapshot.temperatureC === 'number' && Number.isFinite(snapshot.temperatureC)
      ? `${snapshot.temperatureC.toFixed(1)}℃`
      : null;

  const windText =
    typeof snapshot.windSpeedMs === 'number' && Number.isFinite(snapshot.windSpeedMs)
      ? `${snapshot.windSpeedMs.toFixed(1)}m/s`
      : null;

  const statusLabel = deriveShortStatusLabel(snapshot);
  const weatherLabel = snapshot.weatherLabel?.trim() || '맑음';

  const parts: string[] = ['여수'];
  if (tempText) parts.push(tempText);
  if (windText) parts.push(`풍속 ${windText}`);
  parts.push(statusLabel);

  const compactParts: string[] = ['여수'];
  if (tempText) compactParts.push(tempText);
  else compactParts.push(statusLabel);

  return {
    locationShort: '여수',
    tempText,
    windText,
    weatherLabel,
    statusLabel,
    severity: snapshot.overallSeverity,
    oneLineDesktop: parts.join(' · '),
    oneLineCompact: compactParts.join(' '),
    accessibleLabel: `여수박람회장 실시간 기상: ${weatherLabel}, ${tempText ?? '기온 미수신'}, ${windText ? `풍속 ${windText}` : '풍속 미수신'}, 현장 판정 ${statusLabel}. 클릭하여 안전정보·기상 화면으로 이동`,
  };
}
