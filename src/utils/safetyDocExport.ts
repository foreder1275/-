import type {
  GeneratedSafetyDocument,
  PtwPermitDoc,
  RiskAssessmentDoc,
  SafetyChecklistDoc,
  TbmLogDoc,
} from '../types/safetyDocGen';
import {
  getApprovalLineSlots,
  type ApprovalLineType,
} from './approvalLine';
import { wrapCanvasText } from './checklistExport';
import { downloadPdfBlob } from './fileDownload';
import {
  CONFINED_PROPER_AIR_STANDARD,
  getPtwPermitMeta,
  PTW_ATTACHMENT_OPTIONS,
} from './ptwTemplates';
import {
  getHighRiskActionRows,
  HIGH_RISK_ACTION_THRESHOLD,
  hydrateOfficialRiskRow,
  OFFICIAL_ACCIDENT_TYPES,
  OFFICIAL_DISEASE_TYPES,
} from './riskAssessmentTemplates';
import {
  AI_DRAFT_DISCLAIMER,
  buildGeneratedDocPdfFileName,
  calculateRiskLevel,
} from './safetyDocGenHelpers';

const FONT_FAMILY =
  '"Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

interface PageCanvas {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  geo: PageGeometry;
}

interface PageGeometry {
  w: number;
  h: number;
  marginX: number;
  marginTop: number;
  marginBottom: number;
  contentW: number;
  orientation: 'portrait' | 'landscape';
}

function getGeometry(orientation: 'portrait' | 'landscape'): PageGeometry {
  const w = orientation === 'landscape' ? 1754 : 1240;
  const h = orientation === 'landscape' ? 1240 : 1754;
  const marginX = 64;
  const marginTop = 56;
  const marginBottom = 86;
  return {
    w,
    h,
    marginX,
    marginTop,
    marginBottom,
    contentW: w - marginX * 2,
    orientation,
  };
}

function createPage(geo: PageGeometry): PageCanvas {
  const canvas = document.createElement('canvas');
  canvas.width = geo.w;
  canvas.height = geo.h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('PDF 렌더링 캔버스를 초기화할 수 없습니다.');
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, geo.w, geo.h);
  ctx.textBaseline = 'top';
  return { canvas, ctx, geo };
}

function loadLogoImage(): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = '/assets/aistudio/image_bcbec20c.png';
  });
}

function loadDataUrlImage(dataUrl: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

function drawImageContain(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const natW = Math.max(1, img.naturalWidth || img.width);
  const natH = Math.max(1, img.naturalHeight || img.height);
  const scale = Math.min(w / natW, h / natH);
  const dw = natW * scale;
  const dh = natH * scale;
  const dx = x + (w - dw) / 2;
  const dy = y + (h - dh) / 2;
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(x, y, w, h);
  ctx.drawImage(img, dx, dy, dw, dh);
}

function drawLines(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  x: number,
  y: number,
  lineHeight: number,
  align: CanvasTextAlign = 'left'
) {
  ctx.textAlign = align;
  lines.forEach((line, idx) => {
    ctx.fillText(line, x, y + idx * lineHeight);
  });
  ctx.textAlign = 'left';
}

function drawHeaderAndMeta(
  ctx: CanvasRenderingContext2D,
  geo: PageGeometry,
  logoImg: HTMLImageElement | null,
  title: string,
  subtitle: string,
  meta: GeneratedSafetyDocument['meta'],
  approvalLine?: ApprovalLineType
): number {
  const measure = (s: string) => ctx.measureText(s).width;
  let y = geo.marginTop;

  // Deep blue top accent bar
  ctx.fillStyle = '#1E3A8A';
  ctx.fillRect(geo.marginX, y, geo.contentW, 6);
  y += 18;

  // Dynamic Approval Box (right): 2-step (작성·승인) or 3-step (작성·검토·승인)
  const approvalSlots = getApprovalLineSlots(approvalLine);
  const slotW = 86;
  const approvalW = 36 + approvalSlots.length * slotW;
  const approvalH = 92;
  const approvalX = geo.w - geo.marginX - approvalW;

  if (logoImg) {
    const targetH = 32;
    const ratio = logoImg.naturalWidth / Math.max(1, logoImg.naturalHeight);
    const targetW = Math.min(200, targetH * ratio);
    ctx.drawImage(logoImg, geo.marginX, y, targetW, targetH);
  } else {
    ctx.fillStyle = '#1E3A8A';
    ctx.font = `700 20px ${FONT_FAMILY}`;
    ctx.fillText('여수엑스포관리(주)', geo.marginX, y + 4);
  }

  ctx.fillStyle = '#0F172A';
  ctx.font = `700 28px ${FONT_FAMILY}`;
  const maxTitleW = geo.contentW - approvalW - 24;
  const titleLines = wrapCanvasText(title, maxTitleW, measure).slice(0, 2);
  drawLines(ctx, titleLines, geo.marginX, y + 40, 34);

  ctx.fillStyle = '#475569';
  ctx.font = `500 15px ${FONT_FAMILY}`;
  ctx.fillText(subtitle, geo.marginX, y + 40 + titleLines.length * 34 + 4);

  // Draw approval grid
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(approvalX, y, approvalW, approvalH);
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(approvalX, y, 36, approvalH);
  ctx.fillRect(approvalX + 36, y, approvalW - 36, 28);

  ctx.beginPath();
  ctx.moveTo(approvalX + 36, y);
  ctx.lineTo(approvalX + 36, y + approvalH);
  ctx.moveTo(approvalX + 36, y + 28);
  ctx.lineTo(approvalX + approvalW, y + 28);
  for (let i = 1; i < approvalSlots.length; i++) {
    ctx.moveTo(approvalX + 36 + slotW * i, y);
    ctx.lineTo(approvalX + 36 + slotW * i, y + approvalH);
  }
  ctx.stroke();

  ctx.fillStyle = '#334155';
  ctx.font = `700 14px ${FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.fillText('결', approvalX + 18, y + 24);
  ctx.fillText('재', approvalX + 18, y + 52);
  approvalSlots.forEach((slotLabel, idx) => {
    ctx.fillText(slotLabel, approvalX + 36 + slotW * (idx + 0.5), y + 7);
  });
  ctx.textAlign = 'left';

  y += Math.max(106, 40 + titleLines.length * 34 + 30);

  // Metadata 2x3 grid
  const metaRows: [string, string, string, string][] = [
    ['업종', meta.industry, '작성일', meta.date],
    ['작업명', meta.taskName, '작업 인원', `${meta.workerCount}명`],
    ['작업 장소', meta.location, '사용 장비·물질', meta.equipmentAndMaterials],
  ];

  const labelW = 132;
  const halfW = geo.contentW / 2;
  const valW = halfW - labelW;

  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1;

  for (const [l1, v1, l2, v2] of metaRows) {
    ctx.font = `500 15px ${FONT_FAMILY}`;
    const v1Lines = wrapCanvasText(v1, valW - 20, measure);
    const v2Lines = wrapCanvasText(v2, valW - 20, measure);
    const maxLines = Math.max(v1Lines.length, v2Lines.length);
    const rowH = Math.max(38, maxLines * 21 + 16);

    ctx.fillStyle = '#F1F5F9';
    ctx.fillRect(geo.marginX, y, labelW, rowH);
    ctx.fillRect(geo.marginX + halfW, y, labelW, rowH);

    ctx.strokeRect(geo.marginX, y, geo.contentW, rowH);
    ctx.beginPath();
    ctx.moveTo(geo.marginX + labelW, y);
    ctx.lineTo(geo.marginX + labelW, y + rowH);
    ctx.moveTo(geo.marginX + halfW, y);
    ctx.lineTo(geo.marginX + halfW, y + rowH);
    ctx.moveTo(geo.marginX + halfW + labelW, y);
    ctx.lineTo(geo.marginX + halfW + labelW, y + rowH);
    ctx.stroke();

    ctx.fillStyle = '#1E293B';
    ctx.font = `700 15px ${FONT_FAMILY}`;
    ctx.fillText(l1, geo.marginX + 12, y + (rowH - 16) / 2);
    ctx.fillText(l2, geo.marginX + halfW + 12, y + (rowH - 16) / 2);

    ctx.fillStyle = '#0F172A';
    ctx.font = `500 15px ${FONT_FAMILY}`;
    drawLines(
      ctx,
      v1Lines,
      geo.marginX + labelW + 10,
      y + (rowH - v1Lines.length * 21) / 2 + 2,
      21
    );
    drawLines(
      ctx,
      v2Lines,
      geo.marginX + halfW + labelW + 10,
      y + (rowH - v2Lines.length * 21) / 2 + 2,
      21
    );

    y += rowH;
  }

  return y + 18;
}

function drawContinuationHeader(
  ctx: CanvasRenderingContext2D,
  geo: PageGeometry,
  title: string
): number {
  let y = geo.marginTop;
  ctx.fillStyle = '#1E3A8A';
  ctx.font = `700 18px ${FONT_FAMILY}`;
  ctx.fillText(title, geo.marginX, y);
  ctx.fillStyle = '#64748B';
  ctx.font = `500 14px ${FONT_FAMILY}`;
  ctx.textAlign = 'right';
  ctx.fillText('여수엑스포관리(주) 안전문서 생성', geo.w - geo.marginX, y + 3);
  ctx.textAlign = 'left';

  y += 28;
  ctx.strokeStyle = '#1E3A8A';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(geo.marginX, y);
  ctx.lineTo(geo.w - geo.marginX, y);
  ctx.stroke();
  return y + 16;
}

function drawSectionBanner(
  ctx: CanvasRenderingContext2D,
  geo: PageGeometry,
  y: number,
  label: string
): number {
  const h = 34;
  ctx.fillStyle = '#1E3A8A';
  ctx.fillRect(geo.marginX, y, geo.contentW, h);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 16px ${FONT_FAMILY}`;
  ctx.fillText(label, geo.marginX + 14, y + 8);
  return y + h;
}

function stampFooters(pages: PageCanvas[], disclaimer: string) {
  const total = pages.length;
  pages.forEach((p, idx) => {
    const { ctx, geo } = p;
    const noticeY = geo.h - 68;
    const footerY = geo.h - 34;

    // Highlighted AI Draft Disclaimer Box
    ctx.fillStyle = '#FFFBEB';
    ctx.fillRect(geo.marginX, noticeY, geo.contentW, 28);
    ctx.strokeStyle = '#FCD34D';
    ctx.lineWidth = 1;
    ctx.strokeRect(geo.marginX, noticeY, geo.contentW, 28);
    ctx.fillStyle = '#92400E';
    ctx.font = `700 14px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.fillText(disclaimer || AI_DRAFT_DISCLAIMER, geo.w / 2, noticeY + 6);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#64748B';
    ctx.font = `500 13px ${FONT_FAMILY}`;
    ctx.fillText('여수엑스포관리(주) 안전보건 통합관리시스템', geo.marginX, footerY);
    ctx.textAlign = 'right';
    ctx.fillText(`${idx + 1} / ${total}`, geo.w - geo.marginX, footerY);
    ctx.textAlign = 'left';
  });
}

function drawOfficialAttachmentHeader(
  ctx: CanvasRenderingContext2D,
  geo: PageGeometry,
  badge: string,
  title: string,
  blueSuffix?: string
): number {
  const y = geo.marginTop;
  const barH = 44;
  const badgeW = 112;
  const gap = 12;

  ctx.fillStyle = '#23398B';
  ctx.fillRect(geo.marginX, y, badgeW, barH);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 20px ${FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.fillText(badge, geo.marginX + badgeW / 2, y + 11);
  ctx.textAlign = 'left';

  const titleX = geo.marginX + badgeW + gap;
  const titleW = geo.contentW - badgeW - gap;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(titleX, y, titleW, barH);
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(titleX, y, titleW, barH);

  ctx.fillStyle = '#0F172A';
  ctx.font = `800 20px ${FONT_FAMILY}`;
  ctx.fillText(title, titleX + 18, y + 11);
  if (blueSuffix) {
    const titleMeasured = ctx.measureText(title).width;
    ctx.fillStyle = '#1D4ED8';
    ctx.fillText(blueSuffix, titleX + 20 + titleMeasured, y + 11);
  }

  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(geo.marginX, y + barH + 6);
  ctx.lineTo(geo.marginX + geo.contentW, y + barH + 6);
  ctx.stroke();
  ctx.lineWidth = 1;

  return y + barH + 24;
}

function renderRiskAssessmentPages(
  doc: RiskAssessmentDoc,
  imageCache: Map<string, HTMLImageElement | null>
): PageCanvas[] {
  const pages: PageCanvas[] = [];
  const hydratedRows = doc.rows.map((row, idx) =>
    hydrateOfficialRiskRow(row, idx, doc.meta.taskName, doc.meta.date)
  );
  const highRiskRows = getHighRiskActionRows(hydratedRows);

  // =========================================================================
  // PAGE 1 (PORTRAIT A4): <붙임 1> 위험성평가 유해·위험요인 파악 조사표(순회점검)
  // =========================================================================
  {
    const geo = getGeometry('portrait');
    const page = createPage(geo);
    pages.push(page);
    const { ctx } = page;
    let y = drawOfficialAttachmentHeader(
      ctx,
      geo,
      '붙임 1',
      '위험성평가 유해·위험요인 파악 조사표(순회점검)'
    );

    // Centered Underlined Heading
    const heading = '유해·위험요인 파악 조사표';
    ctx.fillStyle = '#0F172A';
    ctx.font = `800 28px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.fillText(heading, geo.w / 2, y + 4);
    const headingW = ctx.measureText(heading).width;
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(geo.w / 2 - headingW / 2, y + 38);
    ctx.lineTo(geo.w / 2 + headingW / 2, y + 38);
    ctx.stroke();
    ctx.textAlign = 'left';
    y += 58;

    const boxTop = y;
    const boxBottom = geo.h - geo.marginBottom - 16;
    const boxH = boxBottom - boxTop;

    // Outer Box
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2;
    ctx.strokeRect(geo.marginX, boxTop, geo.contentW, boxH);
    ctx.lineWidth = 1;

    // Shaded Banner
    const bannerH = 54;
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(geo.marginX + 1, y + 1, geo.contentW - 2, bannerH - 1);
    ctx.strokeStyle = '#0F172A';
    ctx.beginPath();
    ctx.moveTo(geo.marginX, y + bannerH);
    ctx.lineTo(geo.marginX + geo.contentW, y + bannerH);
    ctx.stroke();
    ctx.fillStyle = '#0F172A';
    ctx.font = `800 20px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.fillText('사업장 순회점검에 의한 유해·위험요인 조사표', geo.w / 2, y + 16);
    ctx.textAlign = 'left';
    y += bannerH;

    // 실시방법 row
    const methodH = 66;
    const methodLabelW = 240;
    ctx.strokeStyle = '#0F172A';
    ctx.beginPath();
    ctx.moveTo(geo.marginX, y + methodH);
    ctx.lineTo(geo.marginX + geo.contentW, y + methodH);
    ctx.moveTo(geo.marginX + methodLabelW, y);
    ctx.lineTo(geo.marginX + methodLabelW, y + methodH);
    ctx.stroke();
    ctx.font = `700 17px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.fillText('실시방법', geo.marginX + methodLabelW / 2, y + 23);
    ctx.textAlign = 'left';
    ctx.font = `500 17px ${FONT_FAMILY}`;
    ctx.fillText(
      '사업장 순회점검을 통한 유해·위험요인 도출',
      geo.marginX + methodLabelW + 24,
      y + 23
    );
    y += methodH + 22;

    // 수행자 성명 / 수행일시
    ctx.fillStyle = '#0F172A';
    ctx.font = `600 16px ${FONT_FAMILY}`;
    ctx.fillText(
      `수행자 성명 :  ${doc.assessorName?.trim() || ''}`,
      geo.marginX + 24,
      y
    );
    y += 30;
    ctx.fillText(`수 행 일 시 :  ${doc.meta.date}`, geo.marginX + 24, y);
    y += 42;

    // Legend region pinned near bottom of outer box
    const legendTop = boxBottom - 295;
    const splitX = geo.marginX + Math.round(geo.contentW * 0.67);

    // Vertical divider between 유해·위험작업 and 사고, 질병의 유형
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(splitX, y);
    ctx.lineTo(splitX, legendTop - 16);
    ctx.stroke();

    // Column headings (underlined)
    const targetLabel =
      doc.inspectionTarget?.trim() ||
      `${doc.meta.location} — ${doc.meta.taskName}`;
    ctx.font = `700 16px ${FONT_FAMILY}`;
    const leftTitle = `유해·위험작업(대상: ${targetLabel})`;
    ctx.fillText(leftTitle, geo.marginX + 22, y);
    ctx.beginPath();
    ctx.moveTo(geo.marginX + 22, y + 22);
    ctx.lineTo(
      Math.min(splitX - 18, geo.marginX + 22 + ctx.measureText(leftTitle).width),
      y + 22
    );
    ctx.stroke();

    const rightTitle = '사고, 질병의 유형';
    ctx.fillText(rightTitle, splitX + 20, y);
    ctx.beginPath();
    ctx.moveTo(splitX + 20, y + 22);
    ctx.lineTo(splitX + 20 + ctx.measureText(rightTitle).width, y + 22);
    ctx.stroke();
    y += 38;

    // Rows (1) ~ (max(6, rows))
    const displayCount = Math.min(10, Math.max(6, hydratedRows.length));
    const maxItemAreaY = legendTop - 78;
    const rowStep = Math.min(72, Math.floor((maxItemAreaY - y) / displayCount));

    ctx.font = `500 14px ${FONT_FAMILY}`;
    const measure = (s: string) => ctx.measureText(s).width;
    for (let i = 0; i < displayCount; i++) {
      const row = hydratedRows[i];
      const ry = y + i * rowStep;
      const text = row
        ? `(${i + 1}) ${row.subTask}${row.hazardFactor ? ` — ${row.hazardFactor}` : ''}`
        : `(${i + 1})`;
      const wrapped = wrapCanvasText(
        text,
        splitX - geo.marginX - 42,
        measure
      ).slice(0, 2);
      ctx.fillStyle = '#0F172A';
      drawLines(ctx, wrapped, geo.marginX + 22, ry, 20);

      if (row?.accidentType) {
        const typeLines = wrapCanvasText(
          row.accidentType,
          geo.marginX + geo.contentW - splitX - 34,
          measure
        ).slice(0, 2);
        drawLines(ctx, typeLines, splitX + 20, ry, 20);
      }
    }

    // Note at bottom of right column
    ctx.fillStyle = '#334155';
    ctx.font = `500 13px ${FONT_FAMILY}`;
    const noteLines = wrapCanvasText(
      '※ 파악한 작업의 결과, 발생시의 사고 또는 질병형태를 표시함',
      geo.marginX + geo.contentW - splitX - 34,
      (s) => ctx.measureText(s).width
    );
    drawLines(ctx, noteLines, splitX + 20, legendTop - 68, 19);

    // Bottom Legend: 15 Accident Types + 5 Disease Types
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(geo.marginX + 16, legendTop - 6);
    ctx.lineTo(geo.marginX + geo.contentW - 16, legendTop - 6);
    ctx.stroke();

    const col1X = geo.marginX + 24;
    const col2X = geo.marginX + 370;
    const col3X = geo.marginX + 740;

    ctx.fillStyle = '#0F172A';
    ctx.font = `700 15px ${FONT_FAMILY}`;
    ctx.fillText('사고의 유형', col1X, legendTop + 10);
    ctx.fillText('질병의 유형', col3X, legendTop + 10);
    ctx.strokeStyle = '#0F172A';
    ctx.beginPath();
    ctx.moveTo(col1X, legendTop + 30);
    ctx.lineTo(col1X + 82, legendTop + 30);
    ctx.moveTo(col3X, legendTop + 30);
    ctx.lineTo(col3X + 82, legendTop + 30);
    ctx.stroke();

    ctx.font = `500 14px ${FONT_FAMILY}`;
    OFFICIAL_ACCIDENT_TYPES.slice(0, 8).forEach((item, idx) => {
      ctx.fillText(item, col1X, legendTop + 42 + idx * 28);
    });
    OFFICIAL_ACCIDENT_TYPES.slice(8).forEach((item, idx) => {
      ctx.fillText(item, col2X, legendTop + 42 + idx * 28);
    });
    OFFICIAL_DISEASE_TYPES.forEach((item, idx) => {
      ctx.fillText(item, col3X, legendTop + 42 + idx * 28);
    });
  }

  // =========================================================================
  // PAGE 2+ (LANDSCAPE A4): <붙임 2> 위험성평가 실시 보고서 양식 (15열)
  // =========================================================================
  {
    const geo = getGeometry('landscape');
    let page = createPage(geo);
    pages.push(page);
    let y = drawOfficialAttachmentHeader(
      page.ctx,
      geo,
      '붙임 2',
      '위험성평가 실시 보고서 양식'
    );

    // 15 column widths summing exactly to geo.contentW (1626)
    const fixedWidths = [56, 126, 94, 114, 198, 120, 146, 56, 56, 56, 224, 62, 108, 108];
    const lastW = geo.contentW - fixedWidths.reduce((a, b) => a + b, 0);
    const colW = [...fixedWidths, lastW]; // 15 columns total

    const colX = (index: number) =>
      geo.marginX + colW.slice(0, index).reduce((a, b) => a + b, 0);
    const spanW = (start: number, count: number) =>
      colW.slice(start, start + count).reduce((a, b) => a + b, 0);

    const drawForm2Header = (ctx: CanvasRenderingContext2D) => {
      // Row 0: 작업공정명 | 위 험 성 평 가 | 평가일시
      const topH = 48;
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(geo.marginX, y, geo.contentW, topH);
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(geo.marginX, y, geo.contentW, topH);

      const leftEnd = colX(5);
      const rightStart = colX(12);
      ctx.beginPath();
      ctx.moveTo(leftEnd, y);
      ctx.lineTo(leftEnd, y + topH);
      ctx.moveTo(rightStart, y);
      ctx.lineTo(rightStart, y + topH);
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.font = `700 15px ${FONT_FAMILY}`;
      ctx.fillText(`작업공정명 : ${doc.meta.taskName}`, geo.marginX + 12, y + 15);
      ctx.font = `800 22px ${FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.fillText('위  험  성  평  가', (leftEnd + rightStart) / 2, y + 12);
      ctx.textAlign = 'left';
      ctx.font = `700 15px ${FONT_FAMILY}`;
      ctx.fillText(`평가일시 : ${doc.meta.date}`, rightStart + 12, y + 15);
      y += topH;

      // Rows 1 & 2: Grouped 15-column headers
      const hTop = 30;
      const hSub = 42;
      const totalH = hTop + hSub;
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(geo.marginX, y, geo.contentW, totalH);
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(geo.marginX, y, geo.contentW, totalH);

      // Vertical borders for full-height columns
      [1, 2, 5, 6, 7, 10, 11, 12, 13, 14].forEach((idx) => {
        const vx = colX(idx);
        ctx.beginPath();
        ctx.moveTo(vx, y);
        ctx.lineTo(vx, y + totalH);
        ctx.stroke();
      });

      // Horizontal splits inside grouped headers (cols 2..4 and 7..9)
      ctx.beginPath();
      ctx.moveTo(colX(2), y + hTop);
      ctx.lineTo(colX(5), y + hTop);
      ctx.moveTo(colX(7), y + hTop);
      ctx.lineTo(colX(10), y + hTop);
      // Sub-column dividers
      [3, 4, 8, 9].forEach((idx) => {
        const vx = colX(idx);
        ctx.moveTo(vx, y + hTop);
        ctx.lineTo(vx, y + totalH);
      });
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.font = `700 12px ${FONT_FAMILY}`;
      const drawCenteredHeader = (
        lines: string[],
        x: number,
        w: number,
        topY: number,
        boxHeight: number
      ) => {
        const lh = 16;
        const startY = topY + (boxHeight - lines.length * lh) / 2 + 1;
        drawLines(ctx, lines, x + w / 2, startY, lh, 'center');
      };

      drawCenteredHeader(['분류', '번호'], colX(0), colW[0], y, totalH);
      drawCenteredHeader(['세부작업', '내용'], colX(1), colW[1], y, totalH);
      drawCenteredHeader(
        ['유해 위험요인 파악'],
        colX(2),
        spanW(2, 3),
        y,
        hTop
      );
      drawCenteredHeader(['유해위험', '분류'], colX(2), colW[2], y + hTop, hSub);
      drawCenteredHeader(['세부요인'], colX(3), colW[3], y + hTop, hSub);
      drawCenteredHeader(
        ['위험발생', '상황 및 결과'],
        colX(4),
        colW[4],
        y + hTop,
        hSub
      );
      drawCenteredHeader(
        ['관련근거', '(법적기준)'],
        colX(5),
        colW[5],
        y,
        totalH
      );
      drawCenteredHeader(
        ['현재의', '안전보건조치'],
        colX(6),
        colW[6],
        y,
        totalH
      );
      drawCenteredHeader(['위 험 성'], colX(7), spanW(7, 3), y, hTop);
      drawCenteredHeader(
        ['가능성', '(빈도)'],
        colX(7),
        colW[7],
        y + hTop,
        hSub
      );
      drawCenteredHeader(
        ['중대성', '(강도)'],
        colX(8),
        colW[8],
        y + hTop,
        hSub
      );
      drawCenteredHeader(['위험성'], colX(9), colW[9], y + hTop, hSub);
      drawCenteredHeader(['위험성 감소대책'], colX(10), colW[10], y, totalH);
      drawCenteredHeader(['개선후', '위험성'], colX(11), colW[11], y, totalH);
      drawCenteredHeader(['개선', '예정일'], colX(12), colW[12], y, totalH);
      drawCenteredHeader(['완료일'], colX(13), colW[13], y, totalH);
      drawCenteredHeader(['담당자'], colX(14), colW[14], y, totalH);

      y += totalH;
    };

    drawForm2Header(page.ctx);

    const drawForm2Row = (row: (typeof hydratedRows)[number] | null) => {
      const mCtx = page.ctx;
      mCtx.font = `500 12px ${FONT_FAMILY}`;
      const measure = (s: string) => mCtx.measureText(s).width;

      const subTaskLines = row
        ? wrapCanvasText(row.subTask || '', colW[1] - 10, measure)
        : [];
      const catLines = row
        ? wrapCanvasText(row.hazardCategory || '', colW[2] - 8, measure)
        : [];
      const subFacLines = row
        ? wrapCanvasText(row.hazardSubFactor || '', colW[3] - 10, measure)
        : [];
      const hazLines = row
        ? wrapCanvasText(row.hazardFactor, colW[4] - 10, measure)
        : [];
      const legalLines = row
        ? wrapCanvasText(row.legalBasis || '', colW[5] - 10, measure)
        : [];
      const currLines = row
        ? wrapCanvasText(row.currentMeasure, colW[6] - 10, measure)
        : [];
      const redLines = row
        ? wrapCanvasText(row.reductionMeasure, colW[10] - 10, measure)
        : [];

      const maxLines = row
        ? Math.max(
            subTaskLines.length,
            catLines.length,
            subFacLines.length,
            hazLines.length,
            legalLines.length,
            currLines.length,
            redLines.length,
            2
          )
        : 2;
      const rowH = Math.max(54, maxLines * 17 + 14);

      if (y + rowH > geo.h - geo.marginBottom) {
        page = createPage(geo);
        pages.push(page);
        y = drawOfficialAttachmentHeader(
          page.ctx,
          geo,
          '붙임 2',
          '위험성평가 실시 보고서 양식 (계속)'
        );
        drawForm2Header(page.ctx);
      }

      const { ctx } = page;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(geo.marginX, y, geo.contentW, rowH);

      const before = row
        ? calculateRiskLevel(row.frequency, row.severity)
        : null;
      const after = row
        ? calculateRiskLevel(row.afterFrequency, row.afterSeverity)
        : null;
      const isHigh = Boolean(before && before.score >= HIGH_RISK_ACTION_THRESHOLD);

      if (isHigh) {
        ctx.fillStyle = '#FEF2F2';
        ctx.fillRect(colX(9), y, colW[9], rowH);
      }

      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1;
      ctx.strokeRect(geo.marginX, y, geo.contentW, rowH);
      for (let i = 1; i < colW.length; i++) {
        const vx = colX(i);
        ctx.beginPath();
        ctx.moveTo(vx, y);
        ctx.lineTo(vx, y + rowH);
        ctx.stroke();
      }

      if (row && before && after) {
        ctx.fillStyle = '#0F172A';
        ctx.font = `700 12px ${FONT_FAMILY}`;
        ctx.textAlign = 'center';
        ctx.fillText(row.code || '', colX(0) + colW[0] / 2, y + (rowH - 14) / 2);
        ctx.textAlign = 'left';

        ctx.font = `500 12px ${FONT_FAMILY}`;
        drawLines(ctx, subTaskLines, colX(1) + 5, y + 7, 17);
        drawLines(ctx, catLines, colX(2) + colW[2] / 2, y + 7, 17, 'center');
        drawLines(ctx, subFacLines, colX(3) + 5, y + 7, 17);
        ctx.font = `600 12px ${FONT_FAMILY}`;
        drawLines(ctx, hazLines, colX(4) + 5, y + 7, 17);
        ctx.font = `400 11px ${FONT_FAMILY}`;
        ctx.fillStyle = '#334155';
        drawLines(ctx, legalLines, colX(5) + 5, y + 7, 16);
        ctx.fillStyle = '#0F172A';
        ctx.font = `400 12px ${FONT_FAMILY}`;
        drawLines(ctx, currLines, colX(6) + 5, y + 7, 17);

        ctx.font = `700 14px ${FONT_FAMILY}`;
        ctx.textAlign = 'center';
        ctx.fillText(
          String(row.frequency),
          colX(7) + colW[7] / 2,
          y + (rowH - 16) / 2
        );
        ctx.fillText(
          String(row.severity),
          colX(8) + colW[8] / 2,
          y + (rowH - 16) / 2
        );
        ctx.fillStyle = isHigh ? '#B91C1C' : '#0F172A';
        ctx.font = `800 15px ${FONT_FAMILY}`;
        ctx.fillText(
          String(before.score),
          colX(9) + colW[9] / 2,
          y + (rowH - 17) / 2
        );

        ctx.textAlign = 'left';
        ctx.fillStyle = '#0F172A';
        ctx.font = `500 12px ${FONT_FAMILY}`;
        drawLines(ctx, redLines, colX(10) + 5, y + 7, 17);

        ctx.textAlign = 'center';
        ctx.fillStyle = '#047857';
        ctx.font = `800 14px ${FONT_FAMILY}`;
        ctx.fillText(
          String(after.score),
          colX(11) + colW[11] / 2,
          y + (rowH - 16) / 2
        );

        ctx.fillStyle = '#0F172A';
        ctx.font = `500 11px ${FONT_FAMILY}`;
        ctx.fillText(
          row.plannedDate || '',
          colX(12) + colW[12] / 2,
          y + (rowH - 13) / 2
        );
        ctx.fillText(
          row.completedDate || '',
          colX(13) + colW[13] / 2,
          y + (rowH - 13) / 2
        );
        ctx.fillText(
          row.manager || '',
          colX(14) + colW[14] / 2,
          y + (rowH - 13) / 2
        );
        ctx.textAlign = 'left';
      }

      y += rowH;
    };

    hydratedRows.forEach((row) => drawForm2Row(row));
    const padRows = Math.max(0, 6 - hydratedRows.length);
    for (let i = 0; i < padRows; i++) {
      drawForm2Row(null);
    }
  }

  // =========================================================================
  // PAGE 3+ (LANDSCAPE A4): <붙임 3> 위험성평가 감소대책 실행 보고서 (위험성 4 이상)
  // =========================================================================
  {
    const geo = getGeometry('landscape');
    const targets = highRiskRows.length > 0 ? highRiskRows : [null];

    targets.forEach((row, idx) => {
      const page = createPage(geo);
      pages.push(page);
      const { ctx } = page;
      const yStart = drawOfficialAttachmentHeader(
        ctx,
        geo,
        '붙임 3',
        '위험성평가 감소대책 실행 보고서 양식',
        '(위험성 4이상 작성)'
      );

      const outerH = geo.h - geo.marginBottom - yStart - 16;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2;
      ctx.strokeRect(geo.marginX, yStart, geo.contentW, outerH);
      ctx.lineWidth = 1;

      const gutter = 24;
      const halfW = (geo.contentW - gutter) / 2;
      const leftX = geo.marginX;
      const rightX = geo.marginX + halfW + gutter;

      // Center vertical gutter dividers
      ctx.beginPath();
      ctx.moveTo(leftX + halfW, yStart);
      ctx.lineTo(leftX + halfW, yStart + outerH);
      ctx.moveTo(rightX, yStart);
      ctx.lineTo(rightX, yStart + outerH);
      ctx.stroke();

      const hdrH = 48;
      const subH = 38;
      const photoRowH = Math.round(outerH * 0.48);

      // Top Left/Right Banners: 개선 전 | 개선 후
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(leftX + 1, yStart + 1, halfW - 1, hdrH - 1);
      ctx.fillRect(rightX, yStart + 1, halfW - 1, hdrH - 1);
      ctx.strokeStyle = '#0F172A';
      ctx.beginPath();
      ctx.moveTo(leftX, yStart + hdrH);
      ctx.lineTo(leftX + halfW, yStart + hdrH);
      ctx.moveTo(rightX, yStart + hdrH);
      ctx.lineTo(rightX + halfW, yStart + hdrH);
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.font = `800 20px ${FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.fillText('개선 전', leftX + halfW / 2, yStart + 13);
      ctx.fillText('개선 후', rightX + halfW / 2, yStart + 13);

      // ---- LEFT HALF: 개선 전 ----
      let ly = yStart + hdrH;
      const lCol1 = Math.round(halfW * 0.17);
      const lCol2 = Math.round(halfW * 0.14);
      const lColPhoto = halfW - lCol1 - lCol2;

      // Subheader: 공정명 | 분류번호 | 개선 전 사진
      ctx.fillStyle = '#F1F5F9';
      ctx.fillRect(leftX + 1, ly, halfW - 1, subH);
      ctx.strokeStyle = '#0F172A';
      ctx.strokeRect(leftX, ly, halfW, subH);
      ctx.beginPath();
      ctx.moveTo(leftX + lCol1, ly);
      ctx.lineTo(leftX + lCol1, ly + subH + photoRowH);
      ctx.moveTo(leftX + lCol1 + lCol2, ly);
      ctx.lineTo(leftX + lCol1 + lCol2, ly + subH + photoRowH);
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.font = `700 14px ${FONT_FAMILY}`;
      ctx.fillText('공정명', leftX + lCol1 / 2, ly + 11);
      ctx.fillText('분류번호', leftX + lCol1 + lCol2 / 2, ly + 11);
      ctx.fillText(
        '개선 전 사진',
        leftX + lCol1 + lCol2 + lColPhoto / 2,
        ly + 11
      );
      ly += subH;

      // Values & Before Photo
      ctx.strokeRect(leftX, ly, halfW, photoRowH);
      if (row) {
        ctx.font = `600 14px ${FONT_FAMILY}`;
        const pLines = wrapCanvasText(doc.meta.taskName, lCol1 - 12, (s) =>
          ctx.measureText(s).width
        ).slice(0, 4);
        drawLines(
          ctx,
          pLines,
          leftX + lCol1 / 2,
          ly + (photoRowH - pLines.length * 20) / 2,
          20,
          'center'
        );

        ctx.font = `700 16px ${FONT_FAMILY}`;
        ctx.textAlign = 'center';
        ctx.fillText(
          row.code || '',
          leftX + lCol1 + lCol2 / 2,
          ly + (photoRowH - 18) / 2
        );
      }

      const beforeUrl =
        row?.beforePhotoDataUrl ||
        (row
          ? doc.attachedPhotos?.[idx]?.dataUrl ??
            doc.attachedPhotos?.[0]?.dataUrl
          : undefined);
      const beforeImg = beforeUrl ? imageCache.get(beforeUrl) ?? null : null;
      if (beforeImg) {
        drawImageContain(
          ctx,
          beforeImg,
          leftX + lCol1 + lCol2 + 8,
          ly + 8,
          lColPhoto - 16,
          photoRowH - 16
        );
      } else {
        ctx.fillStyle = '#94A3B8';
        ctx.font = `500 14px ${FONT_FAMILY}`;
        ctx.textAlign = 'center';
        ctx.fillText(
          '(개선 전 현장 사진)',
          leftX + lCol1 + lCol2 + lColPhoto / 2,
          ly + photoRowH / 2 - 8
        );
      }
      ly += photoRowH;

      // 유해위험요인 row
      const hazTitleH = 40;
      ctx.fillStyle = '#F1F5F9';
      ctx.fillRect(leftX + 1, ly, lCol1 + lCol2 - 1, hazTitleH);
      ctx.strokeStyle = '#0F172A';
      ctx.strokeRect(leftX, ly, halfW, hazTitleH);
      ctx.beginPath();
      ctx.moveTo(leftX + lCol1 + lCol2, ly);
      ctx.lineTo(leftX + lCol1 + lCol2, ly + hazTitleH);
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.font = `700 14px ${FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.fillText('유해위험요인', leftX + (lCol1 + lCol2) / 2, ly + 12);
      ctx.textAlign = 'left';
      if (row) {
        ctx.font = `500 12px ${FONT_FAMILY}`;
        const hf = wrapCanvasText(row.hazardFactor, lColPhoto - 16, (s) =>
          ctx.measureText(s).width
        ).slice(0, 2);
        drawLines(ctx, hf, leftX + lCol1 + lCol2 + 8, ly + 5, 16);
      }
      ly += hazTitleH;

      // 분류 | 세부요인 | 관련근거
      const catHdrH = 34;
      const catValH = 54;
      const c1W = lCol1 + lCol2;
      const c2W = Math.round(lColPhoto * 0.52);
      const c3W = halfW - c1W - c2W;

      ctx.fillStyle = '#F1F5F9';
      ctx.fillRect(leftX + 1, ly, halfW - 1, catHdrH);
      ctx.strokeRect(leftX, ly, halfW, catHdrH + catValH);
      ctx.beginPath();
      ctx.moveTo(leftX, ly + catHdrH);
      ctx.lineTo(leftX + halfW, ly + catHdrH);
      ctx.moveTo(leftX + c1W, ly);
      ctx.lineTo(leftX + c1W, ly + catHdrH + catValH);
      ctx.moveTo(leftX + c1W + c2W, ly);
      ctx.lineTo(leftX + c1W + c2W, ly + catHdrH + catValH);
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.font = `700 13px ${FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.fillText('분류', leftX + c1W / 2, ly + 9);
      ctx.fillText('세부요인', leftX + c1W + c2W / 2, ly + 9);
      ctx.fillText('관련근거', leftX + c1W + c2W + c3W / 2, ly + 9);

      if (row) {
        ctx.font = `500 13px ${FONT_FAMILY}`;
        const catL = wrapCanvasText(row.hazardCategory || '', c1W - 10, (s) =>
          ctx.measureText(s).width
        ).slice(0, 2);
        drawLines(ctx, catL, leftX + c1W / 2, ly + catHdrH + 10, 18, 'center');
        const subL = wrapCanvasText(row.hazardSubFactor || '', c2W - 10, (s) =>
          ctx.measureText(s).width
        ).slice(0, 2);
        drawLines(
          ctx,
          subL,
          leftX + c1W + c2W / 2,
          ly + catHdrH + 10,
          18,
          'center'
        );
        const legL = wrapCanvasText(row.legalBasis || '', c3W - 10, (s) =>
          ctx.measureText(s).width
        ).slice(0, 2);
        drawLines(
          ctx,
          legL,
          leftX + c1W + c2W + c3W / 2,
          ly + catHdrH + 10,
          18,
          'center'
        );
      }
      ly += catHdrH + catValH;

      // Bottom Left: 현재 위험성평가 | 현재 위험성 (가능성|중대성|위험성[RED]) | 현재 안전보건조치
      const evalH = yStart + outerH - ly;
      const evalSub1H = 30;
      const evalSub2H = 30;
      const scoreColW = Math.round(c2W / 3);
      const riskBoxX = leftX + c1W + scoreColW * 2;
      const riskBoxW = c2W - scoreColW * 2;

      ctx.fillStyle = '#F1F5F9';
      ctx.fillRect(leftX + 1, ly, c1W - 1, evalH - 1);
      ctx.fillRect(leftX + c1W, ly, c2W + c3W - 1, evalSub1H);
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(leftX + c1W, ly + evalSub1H, c2W, evalSub2H);
      ctx.fillStyle = '#F1F5F9';
      ctx.fillRect(leftX + c1W + c2W, ly + evalSub1H, c3W - 1, evalSub2H);

      ctx.strokeStyle = '#0F172A';
      ctx.strokeRect(leftX, ly, halfW, evalH);
      ctx.beginPath();
      ctx.moveTo(leftX + c1W, ly);
      ctx.lineTo(leftX + c1W, ly + evalH);
      ctx.moveTo(leftX + c1W + c2W, ly);
      ctx.lineTo(leftX + c1W + c2W, ly + evalH);
      ctx.moveTo(leftX + c1W, ly + evalSub1H);
      ctx.lineTo(leftX + c1W + c2W, ly + evalSub1H);
      ctx.moveTo(leftX + c1W, ly + evalSub1H + evalSub2H);
      ctx.lineTo(leftX + halfW, ly + evalSub1H + evalSub2H);
      ctx.moveTo(leftX + c1W + scoreColW, ly + evalSub1H);
      ctx.lineTo(leftX + c1W + scoreColW, ly + evalH);
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.font = `700 14px ${FONT_FAMILY}`;
      drawLines(
        ctx,
        ['현재', '위험성평가'],
        leftX + c1W / 2,
        ly + evalH / 2 - 20,
        22,
        'center'
      );
      ctx.font = `700 13px ${FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.fillText('현재 위험성', leftX + c1W + c2W / 2, ly + 8);
      ctx.fillText(
        '현재 안전보건조치',
        leftX + c1W + c2W + c3W / 2,
        ly + (evalSub1H + evalSub2H) / 2 - 7
      );
      ctx.font = `600 12px ${FONT_FAMILY}`;
      ctx.fillText('가능성', leftX + c1W + scoreColW / 2, ly + evalSub1H + 8);
      ctx.fillText(
        '중대성',
        leftX + c1W + scoreColW * 1.5,
        ly + evalSub1H + 8
      );

      // Red-bordered 위험성 box
      ctx.fillStyle = '#FEF2F2';
      ctx.fillRect(riskBoxX, ly + evalSub1H, riskBoxW, evalH - evalSub1H);
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(
        riskBoxX + 1,
        ly + evalSub1H + 1,
        riskBoxW - 2,
        evalH - evalSub1H - 2
      );
      ctx.beginPath();
      ctx.moveTo(riskBoxX, ly + evalSub1H + evalSub2H);
      ctx.lineTo(riskBoxX + riskBoxW, ly + evalSub1H + evalSub2H);
      ctx.stroke();
      ctx.lineWidth = 1;

      ctx.fillStyle = '#B91C1C';
      ctx.font = `800 13px ${FONT_FAMILY}`;
      ctx.fillText('위험성', riskBoxX + riskBoxW / 2, ly + evalSub1H + 8);

      if (row) {
        const before = calculateRiskLevel(row.frequency, row.severity);
        const valCenterY =
          ly + evalSub1H + evalSub2H + (evalH - evalSub1H - evalSub2H) / 2 - 10;
        ctx.fillStyle = '#0F172A';
        ctx.font = `700 18px ${FONT_FAMILY}`;
        ctx.fillText(String(row.frequency), leftX + c1W + scoreColW / 2, valCenterY);
        ctx.fillText(
          String(row.severity),
          leftX + c1W + scoreColW * 1.5,
          valCenterY
        );
        ctx.fillStyle = '#B91C1C';
        ctx.font = `800 22px ${FONT_FAMILY}`;
        ctx.fillText(String(before.score), riskBoxX + riskBoxW / 2, valCenterY - 2);

        ctx.textAlign = 'left';
        ctx.fillStyle = '#0F172A';
        ctx.font = `400 12px ${FONT_FAMILY}`;
        const curLines = wrapCanvasText(row.currentMeasure, c3W - 14, (s) =>
          ctx.measureText(s).width
        ).slice(0, 5);
        drawLines(
          ctx,
          curLines,
          leftX + c1W + c2W + 7,
          ly + evalSub1H + evalSub2H + 8,
          18
        );
      }

      // ---- RIGHT HALF: 개선 후 ----
      let ry = yStart + hdrH;
      const rCol1 = Math.round(halfW * 0.46);
      const rCol2 = halfW - rCol1;

      // Subheader: 감소대책 | 개선 후 사진
      ctx.fillStyle = '#F1F5F9';
      ctx.fillRect(rightX, ry, halfW - 1, subH);
      ctx.strokeStyle = '#0F172A';
      ctx.strokeRect(rightX, ry, halfW, subH + photoRowH + hazTitleH);
      ctx.beginPath();
      ctx.moveTo(rightX, ry + subH);
      ctx.lineTo(rightX + halfW, ry + subH);
      ctx.moveTo(rightX + rCol1, ry);
      ctx.lineTo(rightX + rCol1, ry + subH + photoRowH + hazTitleH);
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.font = `700 14px ${FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.fillText('감소대책', rightX + rCol1 / 2, ry + 11);
      ctx.fillText('개선 후 사진', rightX + rCol1 + rCol2 / 2, ry + 11);
      ry += subH;

      const rightTopBodyH = photoRowH + hazTitleH;
      if (row) {
        ctx.textAlign = 'left';
        ctx.font = `500 14px ${FONT_FAMILY}`;
        const redLines = wrapCanvasText(row.reductionMeasure, rCol1 - 22, (s) =>
          ctx.measureText(s).width
        ).slice(0, 14);
        drawLines(ctx, redLines, rightX + 11, ry + 12, 22);
      }

      const afterImg = row?.afterPhotoDataUrl
        ? imageCache.get(row.afterPhotoDataUrl) ?? null
        : null;
      if (afterImg) {
        drawImageContain(
          ctx,
          afterImg,
          rightX + rCol1 + 8,
          ry + 8,
          rCol2 - 16,
          rightTopBodyH - 16
        );
      } else {
        ctx.fillStyle = '#94A3B8';
        ctx.font = `500 14px ${FONT_FAMILY}`;
        ctx.textAlign = 'center';
        ctx.fillText(
          '(개선 후 현장 사진)',
          rightX + rCol1 + rCol2 / 2,
          ry + rightTopBodyH / 2 - 8
        );
      }
      ry += rightTopBodyH;

      // 개선날짜 | 담당자
      ctx.fillStyle = '#F1F5F9';
      ctx.fillRect(rightX, ry, halfW - 1, catHdrH);
      ctx.strokeStyle = '#0F172A';
      ctx.strokeRect(rightX, ry, halfW, catHdrH + catValH);
      ctx.beginPath();
      ctx.moveTo(rightX, ry + catHdrH);
      ctx.lineTo(rightX + halfW, ry + catHdrH);
      ctx.moveTo(rightX + rCol1, ry);
      ctx.lineTo(rightX + rCol1, ry + catHdrH + catValH);
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.font = `700 13px ${FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.fillText('개선날짜', rightX + rCol1 / 2, ry + 9);
      ctx.fillText('담당자', rightX + rCol1 + rCol2 / 2, ry + 9);

      if (row) {
        ctx.font = `600 15px ${FONT_FAMILY}`;
        ctx.fillText(
          row.completedDate || row.plannedDate || '',
          rightX + rCol1 / 2,
          ry + catHdrH + 18
        );
        ctx.fillText(
          row.manager || '',
          rightX + rCol1 + rCol2 / 2,
          ry + catHdrH + 18
        );
      }
      ry += catHdrH + catValH;

      // Bottom Right: 개선 후 위험성평가 | 개선 후 위험성 (가능성|중대성|위험성[RED])
      const rEvalH = yStart + outerH - ry;
      const rLabelW = Math.round(halfW * 0.28);
      const rScoresW = halfW - rLabelW;
      const rSubW = Math.round(rScoresW / 3);
      const rRiskX = rightX + rLabelW + rSubW * 2;
      const rRiskW = rScoresW - rSubW * 2;

      ctx.fillStyle = '#F1F5F9';
      ctx.fillRect(rightX, ry, rLabelW, rEvalH - 1);
      ctx.fillRect(rightX + rLabelW, ry, rScoresW - 1, evalSub1H);
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(rightX + rLabelW, ry + evalSub1H, rScoresW - 1, evalSub2H);

      ctx.strokeStyle = '#0F172A';
      ctx.strokeRect(rightX, ry, halfW, rEvalH);
      ctx.beginPath();
      ctx.moveTo(rightX + rLabelW, ry);
      ctx.lineTo(rightX + rLabelW, ry + rEvalH);
      ctx.moveTo(rightX + rLabelW, ry + evalSub1H);
      ctx.lineTo(rightX + halfW, ry + evalSub1H);
      ctx.moveTo(rightX + rLabelW, ry + evalSub1H + evalSub2H);
      ctx.lineTo(rightX + halfW, ry + evalSub1H + evalSub2H);
      ctx.moveTo(rightX + rLabelW + rSubW, ry + evalSub1H);
      ctx.lineTo(rightX + rLabelW + rSubW, ry + rEvalH);
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.font = `700 14px ${FONT_FAMILY}`;
      drawLines(
        ctx,
        ['개선 후', '위험성평가'],
        rightX + rLabelW / 2,
        ry + rEvalH / 2 - 20,
        22,
        'center'
      );
      ctx.font = `700 13px ${FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.fillText('개선 후 위험성', rightX + rLabelW + rScoresW / 2, ry + 8);
      ctx.font = `600 12px ${FONT_FAMILY}`;
      ctx.fillText('가능성', rightX + rLabelW + rSubW / 2, ry + evalSub1H + 8);
      ctx.fillText(
        '중대성',
        rightX + rLabelW + rSubW * 1.5,
        ry + evalSub1H + 8
      );

      // Red-bordered 개선 후 위험성 box
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(rRiskX, ry + evalSub1H, rRiskW, rEvalH - evalSub1H);
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(
        rRiskX + 1,
        ry + evalSub1H + 1,
        rRiskW - 2,
        rEvalH - evalSub1H - 2
      );
      ctx.beginPath();
      ctx.moveTo(rRiskX, ry + evalSub1H + evalSub2H);
      ctx.lineTo(rRiskX + rRiskW, ry + evalSub1H + evalSub2H);
      ctx.stroke();
      ctx.lineWidth = 1;

      ctx.fillStyle = '#B91C1C';
      ctx.font = `800 13px ${FONT_FAMILY}`;
      ctx.fillText('위험성', rRiskX + rRiskW / 2, ry + evalSub1H + 8);

      if (row) {
        const after = calculateRiskLevel(row.afterFrequency, row.afterSeverity);
        const valCenterY =
          ry + evalSub1H + evalSub2H + (rEvalH - evalSub1H - evalSub2H) / 2 - 10;
        ctx.fillStyle = '#0F172A';
        ctx.font = `700 18px ${FONT_FAMILY}`;
        ctx.fillText(
          String(row.afterFrequency),
          rightX + rLabelW + rSubW / 2,
          valCenterY
        );
        ctx.fillText(
          String(row.afterSeverity),
          rightX + rLabelW + rSubW * 1.5,
          valCenterY
        );
        ctx.fillStyle = '#047857';
        ctx.font = `800 22px ${FONT_FAMILY}`;
        ctx.fillText(String(after.score), rRiskX + rRiskW / 2, valCenterY - 2);
      }

      ctx.textAlign = 'left';
    });
  }

  return pages;
}

function renderTbmLogPages(
  doc: TbmLogDoc,
  geo: PageGeometry,
  _logoImg: HTMLImageElement | null
): PageCanvas[] {
  const pages: PageCanvas[] = [];
  let page = createPage(geo);
  pages.push(page);
  let y = geo.marginTop;

  const ensureSpace = (needed: number) => {
    if (y + needed > geo.h - geo.marginBottom) {
      page = createPage(geo);
      pages.push(page);
      y = drawContinuationHeader(
        page.ctx,
        geo,
        '작업 전 안전점검회의(TBM) 일지 (계속)'
      );
    }
  };

  // Top <첨부1> label
  {
    const { ctx } = page;
    ctx.fillStyle = '#0F172A';
    ctx.font = `700 17px ${FONT_FAMILY}`;
    ctx.fillText('<첨부1> 작업 전 안전점검회의(TBM) 일지', geo.marginX, y);
    y += 38;

    // Title on left/center + Approval box (작성 / 승인) on right
    const slots = getApprovalLineSlots(doc.approvalLine);
    const slotW = 104;
    const boxW = slots.length * slotW;
    const boxX = geo.w - geo.marginX - boxW;
    const headerH = 34;
    const signH = 72;

    ctx.fillStyle = '#0F172A';
    ctx.font = `800 28px ${FONT_FAMILY}`;
    ctx.fillText('작업 전 안전점검회의(TBM) 일지', geo.marginX + 12, y + 36);

    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(boxX, y, boxW, headerH + signH);
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(boxX, y, boxW, headerH);
    ctx.beginPath();
    ctx.moveTo(boxX, y + headerH);
    ctx.lineTo(boxX + boxW, y + headerH);
    slots.forEach((_, idx) => {
      if (idx > 0) {
        const vx = boxX + idx * slotW;
        ctx.moveTo(vx, y);
        ctx.lineTo(vx, y + headerH + signH);
      }
    });
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.font = `700 16px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    slots.forEach((slot, idx) => {
      ctx.fillText(slot, boxX + idx * slotW + slotW / 2, y + 9);
    });
    ctx.textAlign = 'left';
    ctx.lineWidth = 1;

    y += headerH + signH + 28;
  }

  // 1. 작업개요 (Official 5-Column Table)
  {
    const { ctx } = page;
    ctx.fillStyle = '#0F172A';
    ctx.font = `700 18px ${FONT_FAMILY}`;
    ctx.fillText('1. 작업개요', geo.marginX, y);
    y += 28;

    const cols = [
      { label: '담당부서', w: 190, val: doc.department || doc.meta.department || '시설안전부' },
      { label: '작업일자', w: 170, val: doc.meta.date },
      { label: '작업위치', w: 250, val: doc.meta.location },
      { label: '작업명', w: 360, val: doc.meta.taskName },
      {
        label: '작업인원',
        w: geo.contentW - (190 + 170 + 250 + 360),
        val: `${doc.meta.workerCount}명`,
      },
    ];

    const headerH = 38;
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(geo.marginX, y, geo.contentW, headerH);
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(geo.marginX, y, geo.contentW, headerH);

    ctx.font = `600 15px ${FONT_FAMILY}`;
    const measure = (s: string) => ctx.measureText(s).width;
    const wrappedCols = cols.map((c) => wrapCanvasText(c.val || '-', c.w - 16, measure));
    const maxLines = Math.max(2, ...wrappedCols.map((l) => l.length));
    const valH = maxLines * 22 + 20;

    let cx = geo.marginX;
    ctx.fillStyle = '#0F172A';
    ctx.font = `700 15px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    cols.forEach((c, idx) => {
      if (idx > 0) {
        ctx.beginPath();
        ctx.moveTo(cx, y);
        ctx.lineTo(cx, y + headerH);
        ctx.stroke();
      }
      ctx.fillText(c.label, cx + c.w / 2, y + 11);
      cx += c.w;
    });
    y += headerH;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(geo.marginX, y, geo.contentW, valH);
    ctx.strokeRect(geo.marginX, y, geo.contentW, valH);

    cx = geo.marginX;
    ctx.fillStyle = '#0F172A';
    ctx.font = `500 15px ${FONT_FAMILY}`;
    cols.forEach((c, idx) => {
      if (idx > 0) {
        ctx.beginPath();
        ctx.moveTo(cx, y);
        ctx.lineTo(cx, y + valH);
        ctx.stroke();
      }
      drawLines(ctx, wrappedCols[idx], cx + c.w / 2, y + 12, 22, 'center');
      cx += c.w;
    });
    ctx.textAlign = 'left';
    ctx.lineWidth = 1;
    y += valH + 28;
  }

  // 2. 위험요인 및 안전활동 (Official 3-Column Table: 위험요인 | 안전활동 | 확인(담당))
  {
    ensureSpace(140);
    const { ctx } = page;
    ctx.fillStyle = '#0F172A';
    ctx.font = `700 18px ${FONT_FAMILY}`;
    ctx.fillText('2. 위험요인 및 안전활동', geo.marginX, y);
    y += 28;

    const colHaz = Math.floor(geo.contentW * 0.42);
    const colAct = Math.floor(geo.contentW * 0.43);
    const colChk = geo.contentW - colHaz - colAct;

    const drawHazardHeader = (c: CanvasRenderingContext2D) => {
      const h = 38;
      c.fillStyle = '#E2E8F0';
      c.fillRect(geo.marginX, y, geo.contentW, h);
      c.strokeStyle = '#0F172A';
      c.lineWidth = 1.2;
      c.strokeRect(geo.marginX, y, geo.contentW, h);
      c.beginPath();
      c.moveTo(geo.marginX + colHaz, y);
      c.lineTo(geo.marginX + colHaz, y + h);
      c.moveTo(geo.marginX + colHaz + colAct, y);
      c.lineTo(geo.marginX + colHaz + colAct, y + h);
      c.stroke();
      c.fillStyle = '#0F172A';
      c.font = `700 15px ${FONT_FAMILY}`;
      c.textAlign = 'center';
      c.fillText('위 험 요 인', geo.marginX + colHaz / 2, y + 11);
      c.fillText('안 전 활 동', geo.marginX + colHaz + colAct / 2, y + 11);
      c.fillText('확인(담당)', geo.marginX + colHaz + colAct + colChk / 2, y + 11);
      c.textAlign = 'left';
      c.lineWidth = 1;
      y += h;
    };
    drawHazardHeader(page.ctx);

    const rowsToRender = [...doc.hazards];
    while (rowsToRender.length < 5) {
      rowsToRender.push({
        id: `pad-h-${rowsToRender.length}`,
        hazard: '',
        countermeasure: '',
        checker: '',
      });
    }

    rowsToRender.forEach((h) => {
      const mCtx = page.ctx;
      mCtx.font = `500 14px ${FONT_FAMILY}`;
      const measure = (s: string) => mCtx.measureText(s).width;
      const hLines = h.hazard ? wrapCanvasText(h.hazard, colHaz - 20, measure) : [];
      const cLines = h.countermeasure
        ? wrapCanvasText(h.countermeasure, colAct - 20, measure)
        : [];
      const rowH = Math.max(46, Math.max(hLines.length, cLines.length, 1) * 21 + 18);

      if (y + rowH > geo.h - geo.marginBottom) {
        page = createPage(geo);
        pages.push(page);
        y = drawContinuationHeader(
          page.ctx,
          geo,
          '작업 전 안전점검회의(TBM) 일지 (계속)'
        );
        drawHazardHeader(page.ctx);
      }

      const c2 = page.ctx;
      c2.fillStyle = '#FFFFFF';
      c2.fillRect(geo.marginX, y, geo.contentW, rowH);
      c2.strokeStyle = '#0F172A';
      c2.strokeRect(geo.marginX, y, geo.contentW, rowH);
      c2.beginPath();
      c2.moveTo(geo.marginX + colHaz, y);
      c2.lineTo(geo.marginX + colHaz, y + rowH);
      c2.moveTo(geo.marginX + colHaz + colAct, y);
      c2.lineTo(geo.marginX + colHaz + colAct, y + rowH);
      c2.stroke();

      c2.fillStyle = '#0F172A';
      c2.font = `500 14px ${FONT_FAMILY}`;
      drawLines(c2, hLines, geo.marginX + 10, y + 9, 21);
      drawLines(c2, cLines, geo.marginX + colHaz + 10, y + 9, 21);
      c2.textAlign = 'center';
      c2.fillText(
        h.checker || '',
        geo.marginX + colHaz + colAct + colChk / 2,
        y + (rowH - 16) / 2
      );
      c2.textAlign = 'left';
      y += rowH;
    });
    y += 28;
  }

  // 3. 안전교육 사항 (Official 3-Column Table: 구분 | 내용 | 비고)
  {
    ensureSpace(140);
    const { ctx } = page;
    ctx.fillStyle = '#0F172A';
    ctx.font = `700 18px ${FONT_FAMILY}`;
    ctx.fillText('3. 안전교육 사항', geo.marginX, y);
    y += 28;

    const colCat = Math.floor(geo.contentW * 0.22);
    const colCon = Math.floor(geo.contentW * 0.6);
    const colRem = geo.contentW - colCat - colCon;

    const drawEduHeader = (c: CanvasRenderingContext2D) => {
      const h = 38;
      c.fillStyle = '#E2E8F0';
      c.fillRect(geo.marginX, y, geo.contentW, h);
      c.strokeStyle = '#0F172A';
      c.lineWidth = 1.2;
      c.strokeRect(geo.marginX, y, geo.contentW, h);
      c.beginPath();
      c.moveTo(geo.marginX + colCat, y);
      c.lineTo(geo.marginX + colCat, y + h);
      c.moveTo(geo.marginX + colCat + colCon, y);
      c.lineTo(geo.marginX + colCat + colCon, y + h);
      c.stroke();
      c.fillStyle = '#0F172A';
      c.font = `700 15px ${FONT_FAMILY}`;
      c.textAlign = 'center';
      c.fillText('구 분', geo.marginX + colCat / 2, y + 11);
      c.fillText('내 용', geo.marginX + colCat + colCon / 2, y + 11);
      c.fillText('비 고', geo.marginX + colCat + colCon + colRem / 2, y + 11);
      c.textAlign = 'left';
      c.lineWidth = 1;
      y += h;
    };
    drawEduHeader(page.ctx);

    const eduRows = [...(doc.educationItems ?? [])];
    while (eduRows.length < 3) {
      eduRows.push({
        id: `pad-e-${eduRows.length}`,
        category: '',
        content: '',
        remark: '',
      });
    }

    eduRows.forEach((edu) => {
      const mCtx = page.ctx;
      mCtx.font = `500 14px ${FONT_FAMILY}`;
      const measure = (s: string) => mCtx.measureText(s).width;
      const catLines = edu.category ? wrapCanvasText(edu.category, colCat - 16, measure) : [];
      const conLines = edu.content ? wrapCanvasText(edu.content, colCon - 20, measure) : [];
      const remLines = edu.remark ? wrapCanvasText(edu.remark, colRem - 16, measure) : [];
      const rowH = Math.max(
        46,
        Math.max(catLines.length, conLines.length, remLines.length, 1) * 21 + 18
      );

      if (y + rowH > geo.h - geo.marginBottom) {
        page = createPage(geo);
        pages.push(page);
        y = drawContinuationHeader(
          page.ctx,
          geo,
          '작업 전 안전점검회의(TBM) 일지 (계속)'
        );
        drawEduHeader(page.ctx);
      }

      const c2 = page.ctx;
      c2.fillStyle = '#FFFFFF';
      c2.fillRect(geo.marginX, y, geo.contentW, rowH);
      c2.strokeStyle = '#0F172A';
      c2.strokeRect(geo.marginX, y, geo.contentW, rowH);
      c2.beginPath();
      c2.moveTo(geo.marginX + colCat, y);
      c2.lineTo(geo.marginX + colCat, y + rowH);
      c2.moveTo(geo.marginX + colCat + colCon, y);
      c2.lineTo(geo.marginX + colCat + colCon, y + rowH);
      c2.stroke();

      c2.fillStyle = '#0F172A';
      c2.font = `600 14px ${FONT_FAMILY}`;
      drawLines(c2, catLines, geo.marginX + colCat / 2, y + 9, 21, 'center');
      c2.font = `400 14px ${FONT_FAMILY}`;
      drawLines(c2, conLines, geo.marginX + colCat + 10, y + 9, 21);
      drawLines(
        c2,
        remLines,
        geo.marginX + colCat + colCon + colRem / 2,
        y + 9,
        21,
        'center'
      );
      y += rowH;
    });
    y += 22;
  }

  // Optional Attendee Sign-in Strip if attendees exist
  if (doc.attendees.length > 0) {
    const attRowH = 34;
    ensureSpace(34 + 32 + Math.min(doc.attendees.length, 4) * attRowH);
    y = drawSectionBanner(page.ctx, geo, y, '[참고] 참석자 확인 서명란');

    const aCols = [
      { label: 'No', w: 54 },
      { label: '역할(직책)', w: 220 },
      { label: '성명', w: 240 },
      { label: '건강·보호구 상태', w: 280 },
      { label: '서명', w: geo.contentW - (54 + 220 + 240 + 280) },
    ];

    const drawAttHeader = (ctx: CanvasRenderingContext2D) => {
      const h = 32;
      ctx.fillStyle = '#F1F5F9';
      ctx.fillRect(geo.marginX, y, geo.contentW, h);
      ctx.strokeStyle = '#CBD5E1';
      ctx.strokeRect(geo.marginX, y, geo.contentW, h);
      let cx = geo.marginX;
      ctx.fillStyle = '#1E293B';
      ctx.font = `700 14px ${FONT_FAMILY}`;
      aCols.forEach((col, i) => {
        if (i > 0) {
          ctx.beginPath();
          ctx.moveTo(cx, y);
          ctx.lineTo(cx, y + h);
          ctx.stroke();
        }
        ctx.textAlign = 'center';
        ctx.fillText(col.label, cx + col.w / 2, y + 8);
        cx += col.w;
      });
      ctx.textAlign = 'left';
      y += h;
    };
    drawAttHeader(page.ctx);

    doc.attendees.forEach((att, idx) => {
      if (y + attRowH > geo.h - geo.marginBottom) {
        page = createPage(geo);
        pages.push(page);
        y = drawContinuationHeader(
          page.ctx,
          geo,
          '작업 전 안전점검회의(TBM) 일지 (참석자 계속)'
        );
        drawAttHeader(page.ctx);
      }
      const { ctx } = page;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(geo.marginX, y, geo.contentW, attRowH);
      ctx.strokeStyle = '#CBD5E1';
      ctx.strokeRect(geo.marginX, y, geo.contentW, attRowH);

      let cx = geo.marginX;
      aCols.forEach((col, i) => {
        if (i > 0) {
          ctx.beginPath();
          ctx.moveTo(cx, y);
          ctx.lineTo(cx, y + attRowH);
          ctx.stroke();
        }
        cx += col.w;
      });

      let x = geo.marginX;
      ctx.fillStyle = '#475569';
      ctx.font = `600 14px ${FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.fillText(String(idx + 1), x + aCols[0].w / 2, y + 9);
      x += aCols[0].w;

      ctx.fillStyle = '#0F172A';
      ctx.font = `500 14px ${FONT_FAMILY}`;
      ctx.fillText(att.role || '', x + aCols[1].w / 2, y + 9);
      x += aCols[1].w;

      ctx.fillText(att.name || '', x + aCols[2].w / 2, y + 9);
      x += aCols[2].w;

      ctx.fillText(att.healthStatus || '양호', x + aCols[3].w / 2, y + 9);
      x += aCols[3].w;

      ctx.fillStyle = '#94A3B8';
      ctx.font = `400 13px ${FONT_FAMILY}`;
      ctx.fillText('(서명)', x + aCols[4].w / 2, y + 9);
      ctx.textAlign = 'left';

      y += attRowH;
    });
  }

  return pages;
}

function renderPtwPermitPages(
  doc: PtwPermitDoc,
  geo: PageGeometry
): PageCanvas[] {
  const { ptw } = doc;
  const meta = getPtwPermitMeta(ptw.permitType);
  const pages: PageCanvas[] = [];
  let page = createPage(geo);
  pages.push(page);
  let y = geo.marginTop;

  const ensureSpace = (needed: number) => {
    if (y + needed > geo.h - geo.marginBottom) {
      page = createPage(geo);
      pages.push(page);
      y = drawContinuationHeader(page.ctx, geo, `${meta.formTitle} (계속)`);
    }
  };

  const markBox = (v: boolean) => (v ? '☑' : '□');
  const markCircle = (v: boolean) => (v ? '◉' : '○');

  // Attachment Label & Official Form Title Box
  {
    const { ctx } = page;
    ctx.fillStyle = '#0F172A';
    ctx.font = `700 16px ${FONT_FAMILY}`;
    ctx.fillText(`${meta.attachmentNo} ${meta.formTitle}`, geo.marginX, y);
    y += 30;

    // Header Box
    const headerLines =
      ptw.permitType === 'confined'
        ? [
            `신청인: 부서 ${ptw.applicantDept || '-'}  /  직책 ${ptw.applicantPosition || '-'}  /  성명 ${ptw.applicantName || '-'} (서명)`,
            `작업수행시간: ${ptw.workPeriod}   |   내부 연락방법: ${ptw.confinedContactMethod || '-'}`,
            `작업장소: ${ptw.workArea}   |   화기작업허가: ${markBox(ptw.relatedHotwork)} 필요  ${markBox(!ptw.relatedHotwork)} 불필요`,
            `작업내용: ${ptw.workOverview}`,
            `※ 위 공간에서의 작업 허가는 당일 최대 8시간까지만 유효하며, 다음의 조건하에서만 허가함.`,
          ]
        : [
            `허가번호: ${ptw.permitNumber}     |     허가일시: ${ptw.permitDateTime}`,
            `신 청 자: 부서 ${ptw.applicantDept || '-'}  /  직책 ${ptw.applicantPosition || '-'}  /  성명 ${ptw.applicantName || '-'} (서명)`,
            `작업허가기간: ${ptw.workPeriod}`,
            ptw.permitType === 'diving'
              ? `항명: ${ptw.divingPort}  |  대상시설: ${ptw.divingFacility}  |  수심: ${ptw.divingDepth || '-'}  |  잠수방법: ${ptw.divingMethod}`
              : `작업장소: ${ptw.workArea}  |  대상 설비·기기: ${ptw.deviceName || '-'} (${ptw.deviceNo || '-'})`,
            ptw.permitType === 'diving'
              ? `장비: ${ptw.divingEquipment || '-'}  |  시간: ${ptw.divingStartTime}~${ptw.divingEndTime} (${ptw.divingDuration})`
              : `작업개요: ${ptw.workOverview}`,
          ];

    ctx.font = `500 14px ${FONT_FAMILY}`;
    const measure = (s: string) => ctx.measureText(s).width;
    const wrappedAll: string[] = [];
    headerLines.forEach((line) => {
      wrappedAll.push(...wrapCanvasText(line, geo.contentW - 28, measure));
    });

    const boxH = 56 + wrappedAll.length * 21 + 18;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(geo.marginX, y, geo.contentW, boxH);
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2;
    ctx.strokeRect(geo.marginX, y, geo.contentW, boxH);

    ctx.fillStyle = '#0F172A';
    ctx.font = `800 24px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.fillText(meta.formTitle, geo.marginX + geo.contentW / 2, y + 14);
    ctx.textAlign = 'left';

    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(geo.marginX, y + 52);
    ctx.lineTo(geo.marginX + geo.contentW, y + 52);
    ctx.stroke();

    ctx.font = `500 14px ${FONT_FAMILY}`;
    drawLines(ctx, wrappedAll, geo.marginX + 14, y + 60, 21);
    y += boxH + 14;
  }

  // Attachments & Risk Assessment check (General / Hotwork)
  if (ptw.permitType === 'general' || ptw.permitType === 'hotwork') {
    ensureSpace(74);
    const { ctx } = page;
    const attText = PTW_ATTACHMENT_OPTIONS.map(
      (opt) => `${opt} ${markBox(ptw.attachments.includes(opt))}`
    ).join('   ');
    const raText = `작업전 위험성평가 — 작업절차서: ${ptw.hasWorkProcedure}  /  변화·작업상이: ${ptw.hasChangeOrDiff}`;
    const boxH = 62;
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(geo.marginX, y, geo.contentW, boxH);
    ctx.strokeStyle = '#0F172A';
    ctx.strokeRect(geo.marginX, y, geo.contentW, boxH);
    ctx.fillStyle = '#0F172A';
    ctx.font = `600 13px ${FONT_FAMILY}`;
    ctx.fillText(`첨부서류: ${attText}`, geo.marginX + 12, y + 10);
    ctx.fillText(raText, geo.marginX + 12, y + 34);
    y += boxH + 12;
  }

  // Safety Requirements Table (All 6 types)
  {
    ensureSpace(120);
    y = drawSectionBanner(
      page.ctx,
      geo,
      y,
      ptw.permitType === 'diving'
        ? '현장 안전점검 (작업 전 안전조치 사항)'
        : '안전조치 요구사항 (* 필요 ☑ / 확인 ◉)'
    );

    const colLabel = geo.contentW - 180;
    const colReq = 90;
    const colChk = 90;

    const drawHeader = (ctx: CanvasRenderingContext2D) => {
      const h = 32;
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(geo.marginX, y, geo.contentW, h);
      ctx.strokeStyle = '#0F172A';
      ctx.strokeRect(geo.marginX, y, geo.contentW, h);
      ctx.beginPath();
      ctx.moveTo(geo.marginX + colLabel, y);
      ctx.lineTo(geo.marginX + colLabel, y + h);
      ctx.moveTo(geo.marginX + colLabel + colReq, y);
      ctx.lineTo(geo.marginX + colLabel + colReq, y + h);
      ctx.stroke();
      ctx.fillStyle = '#0F172A';
      ctx.font = `700 13px ${FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.fillText('안전조치 확인 항목', geo.marginX + colLabel / 2, y + 9);
      ctx.fillText(
        ptw.permitType === 'confined' ? '해당여부' : '필요',
        geo.marginX + colLabel + colReq / 2,
        y + 9
      );
      ctx.fillText(
        ptw.permitType === 'confined' ? '확인결과' : '확인',
        geo.marginX + colLabel + colReq + colChk / 2,
        y + 9
      );
      ctx.textAlign = 'left';
      y += h;
    };
    drawHeader(page.ctx);

    ptw.safetyChecks.forEach((item, idx) => {
      const mCtx = page.ctx;
      mCtx.font = `500 13px ${FONT_FAMILY}`;
      const labelText = item.group ? `[${item.group}] ${item.label}` : item.label;
      const lines = wrapCanvasText(labelText, colLabel - 20, (s) => mCtx.measureText(s).width);
      const rowH = Math.max(30, lines.length * 19 + 12);
      if (y + rowH > geo.h - geo.marginBottom) {
        page = createPage(geo);
        pages.push(page);
        y = drawContinuationHeader(page.ctx, geo, `${meta.formTitle} (계속)`);
        drawHeader(page.ctx);
      }
      const { ctx } = page;
      ctx.fillStyle = idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF';
      ctx.fillRect(geo.marginX, y, geo.contentW, rowH);
      ctx.strokeStyle = '#475569';
      ctx.strokeRect(geo.marginX, y, geo.contentW, rowH);
      ctx.beginPath();
      ctx.moveTo(geo.marginX + colLabel, y);
      ctx.lineTo(geo.marginX + colLabel, y + rowH);
      ctx.moveTo(geo.marginX + colLabel + colReq, y);
      ctx.lineTo(geo.marginX + colLabel + colReq, y + rowH);
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.font = `500 13px ${FONT_FAMILY}`;
      drawLines(ctx, lines, geo.marginX + 10, y + 6, 19);

      ctx.textAlign = 'center';
      ctx.font = `700 14px ${FONT_FAMILY}`;
      ctx.fillText(
        ptw.permitType === 'confined'
          ? item.required
            ? '해당'
            : '-'
          : markBox(item.required),
        geo.marginX + colLabel + colReq / 2,
        y + (rowH - 14) / 2
      );
      ctx.fillText(
        ptw.permitType === 'confined'
          ? item.checked
            ? '적정'
            : ''
          : markCircle(item.checked),
        geo.marginX + colLabel + colReq + colChk / 2,
        y + (rowH - 14) / 2
      );
      ctx.textAlign = 'left';
      y += rowH;
    });
    y += 12;
  }

  // Supplementary Permits (General / Hotwork)
  if (meta.hasSupplementary && ptw.supplementaryPermits.length > 0) {
    ensureSpace(110);
    y = drawSectionBanner(page.ctx, geo, y, '보충작업허가');
    ptw.supplementaryPermits.forEach((sup) => {
      const rowH = 34;
      if (y + rowH > geo.h - geo.marginBottom) {
        page = createPage(geo);
        pages.push(page);
        y = drawContinuationHeader(page.ctx, geo, `${meta.formTitle} (계속)`);
      }
      const { ctx } = page;
      ctx.fillStyle = sup.enabled ? '#EFF6FF' : '#FFFFFF';
      ctx.fillRect(geo.marginX, y, geo.contentW, rowH);
      ctx.strokeStyle = '#475569';
      ctx.strokeRect(geo.marginX, y, geo.contentW, rowH);
      ctx.fillStyle = '#0F172A';
      ctx.font = `700 13px ${FONT_FAMILY}`;
      ctx.fillText(`${sup.label} ${markBox(sup.enabled)}`, geo.marginX + 10, y + 9);
      ctx.font = `400 12px ${FONT_FAMILY}`;
      const info = `기간: ${sup.period || '-'} / 확인자: ${sup.confirmer || '-'} / ${sup.note}`;
      ctx.fillText(info.slice(0, 74), geo.marginX + 130, y + 10);
      y += rowH;
    });
    y += 12;
  }

  // Gas Measurements (General / Hotwork / Confined)
  if (meta.hasGasTable && ptw.gasMeasurements.length > 0) {
    ensureSpace(140);
    y = drawSectionBanner(page.ctx, geo, y, '산소 및 유해가스 농도 측정결과');
    const gCols = [
      { label: '물질명', w: 250 },
      { label: '측정결과', w: 220 },
      { label: '측정시간', w: 180 },
      { label: '측정자/확인자', w: geo.contentW - (250 + 220 + 180) },
    ];
    const drawGHeader = (ctx: CanvasRenderingContext2D) => {
      const h = 30;
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(geo.marginX, y, geo.contentW, h);
      ctx.strokeStyle = '#0F172A';
      ctx.strokeRect(geo.marginX, y, geo.contentW, h);
      let cx = geo.marginX;
      ctx.fillStyle = '#0F172A';
      ctx.font = `700 13px ${FONT_FAMILY}`;
      ctx.textAlign = 'center';
      gCols.forEach((col, i) => {
        if (i > 0) {
          ctx.beginPath();
          ctx.moveTo(cx, y);
          ctx.lineTo(cx, y + h);
          ctx.stroke();
        }
        ctx.fillText(col.label, cx + col.w / 2, y + 8);
        cx += col.w;
      });
      ctx.textAlign = 'left';
      y += h;
    };
    drawGHeader(page.ctx);

    ptw.gasMeasurements.forEach((g) => {
      const rowH = 30;
      ensureSpace(rowH);
      const { ctx } = page;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(geo.marginX, y, geo.contentW, rowH);
      ctx.strokeStyle = '#475569';
      ctx.strokeRect(geo.marginX, y, geo.contentW, rowH);
      let cx = geo.marginX;
      const vals = [g.substance, g.result || '-', g.measuredAt || '-', g.measurer || '-'];
      ctx.fillStyle = '#0F172A';
      ctx.font = `500 13px ${FONT_FAMILY}`;
      ctx.textAlign = 'center';
      gCols.forEach((col, i) => {
        if (i > 0) {
          ctx.beginPath();
          ctx.moveTo(cx, y);
          ctx.lineTo(cx, y + rowH);
          ctx.stroke();
        }
        ctx.fillText(vals[i], cx + col.w / 2, y + 8);
        cx += col.w;
      });
      ctx.textAlign = 'left';
      y += rowH;
    });
    if (ptw.permitType === 'confined') {
      const { ctx } = page;
      ctx.fillStyle = '#475569';
      ctx.font = `400 11px ${FONT_FAMILY}`;
      ctx.fillText(CONFINED_PROPER_AIR_STANDARD, geo.marginX, y + 6);
      y += 22;
    } else {
      y += 12;
    }
  }

  // Diving Hazards (Diving only)
  if (ptw.permitType === 'diving' && ptw.divingHazards.length > 0) {
    ensureSpace(120);
    y = drawSectionBanner(page.ctx, geo, y, '잠수작업 전 특이사항(재해예방대책 등)');
    const half = Math.floor(geo.contentW / 2);
    ptw.divingHazards.forEach((h) => {
      const mCtx = page.ctx;
      mCtx.font = `400 13px ${FONT_FAMILY}`;
      const measure = (s: string) => mCtx.measureText(s).width;
      const l1 = wrapCanvasText(h.hazard || '-', half - 20, measure);
      const l2 = wrapCanvasText(h.measure || '-', geo.contentW - half - 20, measure);
      const rowH = Math.max(36, Math.max(l1.length, l2.length) * 19 + 14);
      ensureSpace(rowH);
      const { ctx } = page;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(geo.marginX, y, geo.contentW, rowH);
      ctx.strokeStyle = '#475569';
      ctx.strokeRect(geo.marginX, y, geo.contentW, rowH);
      ctx.beginPath();
      ctx.moveTo(geo.marginX + half, y);
      ctx.lineTo(geo.marginX + half, y + rowH);
      ctx.stroke();
      ctx.fillStyle = '#0F172A';
      drawLines(ctx, l1, geo.marginX + 10, y + 7, 19);
      drawLines(ctx, l2, geo.marginX + half + 10, y + 7, 19);
      y += rowH;
    });
    y += 12;
  }

  // Special Notes & Final Confirmation / Approval Box
  {
    const mCtx = page.ctx;
    mCtx.font = `400 13px ${FONT_FAMILY}`;
    const noteLines = ptw.specialNotes
      ? wrapCanvasText(`특별사항: ${ptw.specialNotes}`, geo.contentW - 24, (s) => mCtx.measureText(s).width)
      : [];
    const footerBoxH = 128 + (noteLines.length > 0 ? noteLines.length * 19 + 16 : 0);
    ensureSpace(footerBoxH);

    const { ctx } = page;
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(geo.marginX, y, geo.contentW, footerBoxH);
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(geo.marginX, y, geo.contentW, footerBoxH);

    let fy = y + 10;
    if (noteLines.length > 0) {
      ctx.fillStyle = '#0F172A';
      ctx.font = `500 13px ${FONT_FAMILY}`;
      drawLines(ctx, noteLines, geo.marginX + 12, fy, 19);
      fy += noteLines.length * 19 + 14;
    }

    ctx.fillStyle = '#0F172A';
    ctx.font = `700 13px ${FONT_FAMILY}`;
    ctx.fillText(
      `안전조치 확인자 — 작업(공무)부서 책임자: ${ptw.safetyDeptManager || '____'} (서명)  |  입회자: ${ptw.safetyWitness || '____'} (서명)`,
      geo.marginX + 12,
      fy
    );
    fy += 26;
    ctx.font = `600 13px ${FONT_FAMILY}`;
    ctx.fillText(
      `확인 시점:  작업 전 ${markBox(ptw.confirmBefore)}    |    작업 중 ${markBox(ptw.confirmDuring)}    |    작업 후 ${markBox(ptw.confirmAfter)}`,
      geo.marginX + 12,
      fy
    );
    fy += 28;
    ctx.font = `700 13px ${FONT_FAMILY}`;
    ctx.fillText(
      `승인자: ${ptw.approverDept || '____'} / ${ptw.approverPosition || '____'} / ${ptw.approverName || '____'} (서명)`,
      geo.marginX + 12,
      fy
    );
    fy += 26;
    ctx.fillText(
      `관련부서 협조자: ${ptw.cooperatorDept || '____'} / ${ptw.cooperatorPosition || '____'} / ${ptw.cooperatorName || '____'} (서명)`,
      geo.marginX + 12,
      fy
    );
    ctx.lineWidth = 1;
  }

  return pages;
}

function renderSafetyChecklistPages(
  doc: SafetyChecklistDoc,
  geo: PageGeometry,
  logoImg: HTMLImageElement | null
): PageCanvas[] {
  const pages: PageCanvas[] = [];
  let page = createPage(geo);
  pages.push(page);
  let y = drawHeaderAndMeta(
    page.ctx,
    geo,
    logoImg,
    doc.title,
    '현장 사전·수시 안전보건 점검 체크리스트',
    doc.meta,
    doc.approvalLine
  );

  // Scope banner
  {
    const { ctx } = page;
    ctx.font = `500 14px ${FONT_FAMILY}`;
    const lines = wrapCanvasText(
      `점검 범위: ${doc.inspectionScope}`,
      geo.contentW - 24,
      (s) => ctx.measureText(s).width
    );
    const boxH = lines.length * 20 + 18;
    ctx.fillStyle = '#EFF6FF';
    ctx.fillRect(geo.marginX, y, geo.contentW, boxH);
    ctx.strokeStyle = '#BFDBFE';
    ctx.strokeRect(geo.marginX, y, geo.contentW, boxH);
    ctx.fillStyle = '#1E3A8A';
    drawLines(ctx, lines, geo.marginX + 12, y + 9, 20);
    y += boxH + 14;
  }

  const cols = [
    { label: 'No', w: 46 },
    { label: '구분', w: 120 },
    { label: '구체적 점검 항목', w: 340 },
    { label: '적정 기준', w: 280 },
    { label: '결과', w: 86 },
    { label: '조치사항·비고', w: geo.contentW - (46 + 120 + 340 + 280 + 86) },
  ];

  const drawHeader = (ctx: CanvasRenderingContext2D) => {
    const h = 36;
    ctx.fillStyle = '#1E3A8A';
    ctx.fillRect(geo.marginX, y, geo.contentW, h);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 14px ${FONT_FAMILY}`;
    let cx = geo.marginX;
    cols.forEach((col, i) => {
      if (i > 0) {
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.beginPath();
        ctx.moveTo(cx, y);
        ctx.lineTo(cx, y + h);
        ctx.stroke();
      }
      ctx.textAlign = 'center';
      ctx.fillText(col.label, cx + col.w / 2, y + 10);
      cx += col.w;
    });
    ctx.textAlign = 'left';
    y += h;
  };
  drawHeader(page.ctx);

  doc.rows.forEach((row, idx) => {
    const mCtx = page.ctx;
    mCtx.font = `500 14px ${FONT_FAMILY}`;
    const measure = (s: string) => mCtx.measureText(s).width;
    const catLines = wrapCanvasText(row.category, cols[1].w - 14, measure);
    const itemLines = wrapCanvasText(row.item, cols[2].w - 16, measure);
    const stdLines = wrapCanvasText(row.standard, cols[3].w - 16, measure);
    const noteLines = wrapCanvasText(row.actionNote || '-', cols[5].w - 16, measure);
    const rowH =
      Math.max(catLines.length, itemLines.length, stdLines.length, noteLines.length, 2) *
        20 +
      16;

    if (y + rowH > geo.h - geo.marginBottom) {
      page = createPage(geo);
      pages.push(page);
      y = drawContinuationHeader(page.ctx, geo, `${doc.title} (계속)`);
      drawHeader(page.ctx);
    }

    const { ctx } = page;
    ctx.fillStyle = idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF';
    ctx.fillRect(geo.marginX, y, geo.contentW, rowH);
    ctx.strokeStyle = '#CBD5E1';
    ctx.strokeRect(geo.marginX, y, geo.contentW, rowH);

    let cx = geo.marginX;
    cols.forEach((col, i) => {
      if (i > 0) {
        ctx.beginPath();
        ctx.moveTo(cx, y);
        ctx.lineTo(cx, y + rowH);
        ctx.stroke();
      }
      cx += col.w;
    });

    let x = geo.marginX;
    ctx.fillStyle = '#475569';
    ctx.font = `700 14px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.fillText(String(idx + 1), x + cols[0].w / 2, y + (rowH - 16) / 2);
    x += cols[0].w;

    ctx.fillStyle = '#1E3A8A';
    ctx.font = `700 13px ${FONT_FAMILY}`;
    drawLines(ctx, catLines, x + cols[1].w / 2, y + 8, 20, 'center');
    x += cols[1].w;

    ctx.fillStyle = '#0F172A';
    ctx.font = `600 14px ${FONT_FAMILY}`;
    drawLines(ctx, itemLines, x + 8, y + 8, 20);
    x += cols[2].w;

    ctx.fillStyle = '#334155';
    ctx.font = `400 14px ${FONT_FAMILY}`;
    drawLines(ctx, stdLines, x + 8, y + 8, 20);
    x += cols[3].w;

    ctx.fillStyle =
      row.status === '적정'
        ? '#047857'
        : row.status === '부적정'
          ? '#B91C1C'
          : '#64748B';
    ctx.font = `700 14px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.fillText(row.status, x + cols[4].w / 2, y + (rowH - 16) / 2);
    ctx.textAlign = 'left';
    x += cols[4].w;

    ctx.fillStyle = '#334155';
    ctx.font = `400 13px ${FONT_FAMILY}`;
    drawLines(ctx, noteLines, x + 8, y + 8, 20);

    y += rowH;
  });

  // Overall note box
  y += 14;
  {
    const mCtx = page.ctx;
    mCtx.font = `500 14px ${FONT_FAMILY}`;
    const noteLines = wrapCanvasText(
      doc.overallNote,
      geo.contentW - 24,
      (s) => mCtx.measureText(s).width
    );
    const boxH = Math.max(66, noteLines.length * 20 + 38);
    if (y + boxH > geo.h - geo.marginBottom) {
      page = createPage(geo);
      pages.push(page);
      y = drawContinuationHeader(page.ctx, geo, `${doc.title} (종합 소견)`);
    }
    const { ctx } = page;
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(geo.marginX, y, geo.contentW, boxH);
    ctx.strokeStyle = '#CBD5E1';
    ctx.strokeRect(geo.marginX, y, geo.contentW, boxH);
    ctx.fillStyle = '#1E293B';
    ctx.font = `700 14px ${FONT_FAMILY}`;
    ctx.fillText('점검 종합 소견 및 특이사항', geo.marginX + 12, y + 10);
    ctx.fillStyle = '#334155';
    ctx.font = `400 14px ${FONT_FAMILY}`;
    drawLines(ctx, noteLines, geo.marginX + 12, y + 34, 20);
  }

  return pages;
}

export async function exportGeneratedSafetyDocToPdf(
  doc: GeneratedSafetyDocument
): Promise<string> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const fileName = buildGeneratedDocPdfFileName(doc);

  // Collect all unique image data URLs for Risk Assessment (attached photos + row before/after photos)
  const uniqueUrls = new Set<string>();
  if (doc.docType === 'risk_assessment') {
    (doc.attachedPhotos ?? []).slice(0, 4).forEach((p) => {
      if (p.dataUrl) uniqueUrls.add(p.dataUrl);
    });
    doc.rows.forEach((r) => {
      if (r.beforePhotoDataUrl) uniqueUrls.add(r.beforePhotoDataUrl);
      if (r.afterPhotoDataUrl) uniqueUrls.add(r.afterPhotoDataUrl);
    });
  }
  const urlList = Array.from(uniqueUrls);

  const [{ jsPDF }, logoImg, loadedImgs] = await Promise.all([
    import('jspdf'),
    loadLogoImage(),
    Promise.all(urlList.map((url) => loadDataUrlImage(url))),
  ]);

  const imageCache = new Map<string, HTMLImageElement | null>();
  urlList.forEach((url, idx) => imageCache.set(url, loadedImgs[idx] ?? null));

  const portraitGeo = getGeometry('portrait');
  let pages: PageCanvas[];
  if (doc.docType === 'risk_assessment') {
    pages = renderRiskAssessmentPages(doc, imageCache);
  } else if (doc.docType === 'tbm_log') {
    pages = renderTbmLogPages(doc, portraitGeo, logoImg);
  } else if (doc.docType === 'ptw_permit') {
    pages = renderPtwPermitPages(doc, portraitGeo);
  } else {
    pages = renderSafetyChecklistPages(doc, portraitGeo, logoImg);
  }

  stampFooters(pages, doc.disclaimer);

  const firstOrientation = pages[0]?.geo.orientation ?? 'portrait';
  const pdf = new jsPDF({
    orientation: firstOrientation,
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  pages.forEach((p, idx) => {
    const orient = p.geo.orientation;
    if (idx > 0) pdf.addPage('a4', orient);
    const pdfW = orient === 'landscape' ? 297 : 210;
    const pdfH = orient === 'landscape' ? 210 : 297;
    const imgData = p.canvas.toDataURL('image/png');
    pdf.addImage(imgData, 'PNG', 0, 0, pdfW, pdfH, undefined, 'FAST');
  });

  const blob = pdf.output('blob');
  await downloadPdfBlob(blob, fileName);
  return fileName;
}
