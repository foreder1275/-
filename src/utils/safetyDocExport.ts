import type {
  GeneratedSafetyDocument,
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
  AI_DRAFT_DISCLAIMER,
  buildGeneratedDocPdfFileName,
  calculateRiskLevel,
} from './safetyDocGenHelpers';

const FONT_FAMILY =
  '"Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

interface PageCanvas {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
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
  return { canvas, ctx };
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

function stampFooters(pages: PageCanvas[], geo: PageGeometry, disclaimer: string) {
  const total = pages.length;
  pages.forEach((p, idx) => {
    const { ctx } = p;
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
    ctx.fillText('여수엑스포관리(주) 안전보건 서류 진단 매뉴얼', geo.marginX, footerY);
    ctx.textAlign = 'right';
    ctx.fillText(`${idx + 1} / ${total}`, geo.w - geo.marginX, footerY);
    ctx.textAlign = 'left';
  });
}

function renderRiskAssessmentPages(
  doc: RiskAssessmentDoc,
  geo: PageGeometry,
  logoImg: HTMLImageElement | null,
  photoImgs: (HTMLImageElement | null)[]
): PageCanvas[] {
  const pages: PageCanvas[] = [];
  let page = createPage(geo);
  pages.push(page);
  let y = drawHeaderAndMeta(
    page.ctx,
    geo,
    logoImg,
    doc.title,
    doc.guidelineReference,
    doc.meta,
    doc.approvalLine
  );

  // Overview box
  {
    const { ctx } = page;
    ctx.font = `500 14px ${FONT_FAMILY}`;
    const ovLines = wrapCanvasText(
      `평가 개요: ${doc.overview}`,
      geo.contentW - 24,
      (s) => ctx.measureText(s).width
    );
    const boxH = ovLines.length * 20 + 18;
    ctx.fillStyle = '#EFF6FF';
    ctx.fillRect(geo.marginX, y, geo.contentW, boxH);
    ctx.strokeStyle = '#BFDBFE';
    ctx.strokeRect(geo.marginX, y, geo.contentW, boxH);
    ctx.fillStyle = '#1E3A8A';
    drawLines(ctx, ovLines, geo.marginX + 12, y + 9, 20);
    y += boxH + 14;
  }

  // Optional Site Hazard Photos Evidence Strip
  const attachedPhotos = doc.attachedPhotos ?? [];
  if (attachedPhotos.length > 0) {
    const count = Math.min(4, attachedPhotos.length);
    const gap = 14;
    const colsCount = count <= 2 ? count : count;
    const cardW = (geo.contentW - gap * (colsCount - 1)) / colsCount;
    const imgH = count <= 2 ? 210 : 170;

    const mCtx = page.ctx;
    mCtx.font = `500 13px ${FONT_FAMILY}`;
    const measure = (s: string) => mCtx.measureText(s).width;
    const captionLists = attachedPhotos.slice(0, count).map((p, idx) =>
      wrapCanvasText(
        p.finding || p.caption || `현장 촬영 사진 ${idx + 1}`,
        cardW - 18,
        measure
      ).slice(0, 3)
    );
    const maxCapLines = Math.max(...captionLists.map((l) => l.length), 1);
    const captionH = maxCapLines * 18 + 14;
    const cardH = imgH + captionH;
    const totalStripH = 34 + 12 + cardH + 16;

    if (y + totalStripH > geo.h - geo.marginBottom) {
      page = createPage(geo);
      pages.push(page);
      y = drawContinuationHeader(page.ctx, geo, `${doc.title} (현장 사진 대지)`);
    }

    y = drawSectionBanner(
      page.ctx,
      geo,
      y,
      `현장 위험요인 사진 대지 (${count}장)`
    );
    y += 10;

    const { ctx } = page;
    for (let i = 0; i < count; i++) {
      const cx = geo.marginX + i * (cardW + gap);
      const img = photoImgs[i];

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(cx, y, cardW, cardH);
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1;
      ctx.strokeRect(cx, y, cardW, cardH);

      if (img) {
        drawImageContain(ctx, img, cx + 1, y + 1, cardW - 2, imgH - 1);
      } else {
        ctx.fillStyle = '#F1F5F9';
        ctx.fillRect(cx + 1, y + 1, cardW - 2, imgH - 1);
      }

      // Badge: 사진 N
      ctx.fillStyle = '#1E3A8A';
      ctx.fillRect(cx + 8, y + 8, 56, 22);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 12px ${FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.fillText(`사진 ${i + 1}`, cx + 8 + 28, y + 13);
      ctx.textAlign = 'left';

      // Caption box
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(cx + 1, y + imgH, cardW - 2, captionH - 1);
      ctx.strokeStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.moveTo(cx, y + imgH);
      ctx.lineTo(cx + cardW, y + imgH);
      ctx.stroke();

      ctx.fillStyle = '#1E293B';
      ctx.font = `500 13px ${FONT_FAMILY}`;
      drawLines(ctx, captionLists[i], cx + 9, y + imgH + 7, 18);
    }

    y += cardH + 16;

    // Ensure room for table header + at least 1 row
    if (y + 130 > geo.h - geo.marginBottom) {
      page = createPage(geo);
      pages.push(page);
      y = drawContinuationHeader(page.ctx, geo, `${doc.title} (위험성평가표)`);
    }
  }

  // Columns sum to geo.contentW (1626px on landscape)
  const cols = [
    { key: 'no', label: 'No', w: 46 },
    { key: 'hazard', label: '유해·위험요인', w: 360 },
    { key: 'current', label: '현재 안전조치', w: 300 },
    { key: 'freq', label: '빈도', w: 66 },
    { key: 'sev', label: '강도', w: 66 },
    { key: 'risk', label: '위험성(3×3)', w: 112 },
    { key: 'reduction', label: '감소대책', w: 544 },
    { key: 'after', label: '개선 후 위험성', w: geo.contentW - (46 + 360 + 300 + 66 + 66 + 112 + 544) },
  ];

  const drawTableHeader = (ctx: CanvasRenderingContext2D) => {
    const h = 38;
    ctx.fillStyle = '#1E3A8A';
    ctx.fillRect(geo.marginX, y, geo.contentW, h);
    ctx.strokeStyle = '#1E3A8A';
    ctx.strokeRect(geo.marginX, y, geo.contentW, h);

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
      ctx.fillText(col.label, cx + col.w / 2, y + 11);
      cx += col.w;
    });
    ctx.textAlign = 'left';
    y += h;
  };

  drawTableHeader(page.ctx);

  doc.rows.forEach((row, idx) => {
    const mCtx = page.ctx;
    mCtx.font = `500 14px ${FONT_FAMILY}`;
    const measure = (s: string) => mCtx.measureText(s).width;
    const hLines = wrapCanvasText(row.hazardFactor, cols[1].w - 16, measure);
    const cLines = wrapCanvasText(row.currentMeasure, cols[2].w - 16, measure);
    const rLines = wrapCanvasText(row.reductionMeasure, cols[6].w - 16, measure);
    const maxLines = Math.max(hLines.length, cLines.length, rLines.length, 2);
    const rowH = maxLines * 20 + 18;

    if (y + rowH > geo.h - geo.marginBottom) {
      page = createPage(geo);
      pages.push(page);
      y = drawContinuationHeader(page.ctx, geo, `${doc.title} (계속)`);
      drawTableHeader(page.ctx);
    }

    const { ctx } = page;
    ctx.fillStyle = idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF';
    ctx.fillRect(geo.marginX, y, geo.contentW, rowH);
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1;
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

    const before = calculateRiskLevel(row.frequency, row.severity);
    const after = calculateRiskLevel(row.afterFrequency, row.afterSeverity);

    let x = geo.marginX;
    // No
    ctx.fillStyle = '#475569';
    ctx.font = `700 14px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.fillText(String(idx + 1), x + cols[0].w / 2, y + (rowH - 16) / 2);
    x += cols[0].w;

    // Hazard
    ctx.fillStyle = '#0F172A';
    ctx.font = `600 14px ${FONT_FAMILY}`;
    drawLines(ctx, hLines, x + 8, y + 9, 20);
    x += cols[1].w;

    // Current Measure
    ctx.fillStyle = '#334155';
    ctx.font = `400 14px ${FONT_FAMILY}`;
    drawLines(ctx, cLines, x + 8, y + 9, 20);
    x += cols[2].w;

    // Freq
    ctx.fillStyle = '#0F172A';
    ctx.font = `700 15px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.fillText(String(row.frequency), x + cols[3].w / 2, y + (rowH - 16) / 2);
    x += cols[3].w;

    // Sev
    ctx.fillText(String(row.severity), x + cols[4].w / 2, y + (rowH - 16) / 2);
    x += cols[4].w;

    // Before Risk
    ctx.fillStyle =
      before.grade === '상'
        ? '#B91C1C'
        : before.grade === '중'
          ? '#B45309'
          : '#047857';
    ctx.font = `700 15px ${FONT_FAMILY}`;
    ctx.fillText(
      `${before.score} (${before.grade})`,
      x + cols[5].w / 2,
      y + (rowH - 16) / 2
    );
    x += cols[5].w;

    // Reduction Measure
    ctx.fillStyle = '#0F172A';
    ctx.font = `500 14px ${FONT_FAMILY}`;
    drawLines(ctx, rLines, x + 8, y + 9, 20);
    x += cols[6].w;

    // After Risk
    ctx.fillStyle =
      after.grade === '상'
        ? '#B91C1C'
        : after.grade === '중'
          ? '#B45309'
          : '#047857';
    ctx.font = `700 15px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.fillText(
      `${after.score} (${after.grade})`,
      x + cols[7].w / 2,
      y + (rowH - 16) / 2
    );
    ctx.textAlign = 'left';

    y += rowH;
  });

  return pages;
}

function renderTbmLogPages(
  doc: TbmLogDoc,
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
    '산업안전보건법 기준 작업 전 안전점검회의(TBM) 기록',
    doc.meta,
    doc.approvalLine
  );

  const ensureSpace = (needed: number) => {
    if (y + needed > geo.h - geo.marginBottom) {
      page = createPage(geo);
      pages.push(page);
      y = drawContinuationHeader(page.ctx, geo, `${doc.title} (계속)`);
    }
  };

  // 1. 작업 개요
  ensureSpace(95);
  y = drawSectionBanner(page.ctx, geo, y, '1. 작업 개요');
  {
    const { ctx } = page;
    ctx.font = `500 15px ${FONT_FAMILY}`;
    const lines = wrapCanvasText(
      doc.workSummary,
      geo.contentW - 28,
      (s) => ctx.measureText(s).width
    );
    const boxH = lines.length * 22 + 22;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(geo.marginX, y, geo.contentW, boxH);
    ctx.strokeStyle = '#CBD5E1';
    ctx.strokeRect(geo.marginX, y, geo.contentW, boxH);
    ctx.fillStyle = '#0F172A';
    drawLines(ctx, lines, geo.marginX + 14, y + 11, 22);
    y += boxH + 14;
  }

  // 2. 주요 위험요인
  ensureSpace(120);
  y = drawSectionBanner(page.ctx, geo, y, '2. 주요 위험요인 및 현장 대책');
  const colNo = 50;
  const colHaz = 500;
  const colAct = geo.contentW - colNo - colHaz;

  const drawHazardHeader = (ctx: CanvasRenderingContext2D) => {
    const h = 32;
    ctx.fillStyle = '#F1F5F9';
    ctx.fillRect(geo.marginX, y, geo.contentW, h);
    ctx.strokeStyle = '#CBD5E1';
    ctx.strokeRect(geo.marginX, y, geo.contentW, h);
    ctx.beginPath();
    ctx.moveTo(geo.marginX + colNo, y);
    ctx.lineTo(geo.marginX + colNo, y + h);
    ctx.moveTo(geo.marginX + colNo + colHaz, y);
    ctx.lineTo(geo.marginX + colNo + colHaz, y + h);
    ctx.stroke();
    ctx.fillStyle = '#1E293B';
    ctx.font = `700 14px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.fillText('No', geo.marginX + colNo / 2, y + 8);
    ctx.fillText('주요 유해·위험요인', geo.marginX + colNo + colHaz / 2, y + 8);
    ctx.fillText(
      '현장 예방 대책',
      geo.marginX + colNo + colHaz + colAct / 2,
      y + 8
    );
    ctx.textAlign = 'left';
    y += h;
  };
  drawHazardHeader(page.ctx);

  doc.hazards.forEach((h, idx) => {
    const mCtx = page.ctx;
    mCtx.font = `500 14px ${FONT_FAMILY}`;
    const measure = (s: string) => mCtx.measureText(s).width;
    const hLines = wrapCanvasText(h.hazard, colHaz - 20, measure);
    const cLines = wrapCanvasText(h.countermeasure, colAct - 20, measure);
    const rowH = Math.max(hLines.length, cLines.length) * 20 + 16;

    if (y + rowH > geo.h - geo.marginBottom) {
      page = createPage(geo);
      pages.push(page);
      y = drawContinuationHeader(page.ctx, geo, `${doc.title} (계속)`);
      drawHazardHeader(page.ctx);
    }

    const { ctx } = page;
    ctx.fillStyle = idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF';
    ctx.fillRect(geo.marginX, y, geo.contentW, rowH);
    ctx.strokeStyle = '#CBD5E1';
    ctx.strokeRect(geo.marginX, y, geo.contentW, rowH);
    ctx.beginPath();
    ctx.moveTo(geo.marginX + colNo, y);
    ctx.lineTo(geo.marginX + colNo, y + rowH);
    ctx.moveTo(geo.marginX + colNo + colHaz, y);
    ctx.lineTo(geo.marginX + colNo + colHaz, y + rowH);
    ctx.stroke();

    ctx.fillStyle = '#475569';
    ctx.font = `700 14px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.fillText(String(idx + 1), geo.marginX + colNo / 2, y + (rowH - 16) / 2);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#0F172A';
    ctx.font = `600 14px ${FONT_FAMILY}`;
    drawLines(ctx, hLines, geo.marginX + colNo + 10, y + 8, 20);
    ctx.fillStyle = '#334155';
    ctx.font = `400 14px ${FONT_FAMILY}`;
    drawLines(ctx, cLines, geo.marginX + colNo + colHaz + 10, y + 8, 20);
    y += rowH;
  });
  y += 14;

  // 3. 안전수칙 & 4. 보호구
  ensureSpace(160);
  y = drawSectionBanner(page.ctx, geo, y, '3. 필수 안전수칙 및 4. 개인보호구');
  {
    const { ctx } = page;
    const leftW = Math.floor(geo.contentW * 0.62);
    const rightW = geo.contentW - leftW;
    ctx.font = `500 14px ${FONT_FAMILY}`;
    const measure = (s: string) => ctx.measureText(s).width;

    const ruleLines: string[] = [];
    doc.safetyRules.forEach((r, i) => {
      const wrapped = wrapCanvasText(`${i + 1}. ${r}`, leftW - 24, measure);
      ruleLines.push(...wrapped);
    });
    const ppeLines: string[] = [];
    doc.ppeItems.forEach((item) => {
      const wrapped = wrapCanvasText(`□ ${item}`, rightW - 24, measure);
      ppeLines.push(...wrapped);
    });

    const bodyH = Math.max(ruleLines.length, ppeLines.length, 3) * 21 + 42;
    if (y + bodyH > geo.h - geo.marginBottom) {
      page = createPage(geo);
      pages.push(page);
      y = drawContinuationHeader(page.ctx, geo, `${doc.title} (계속)`);
      y = drawSectionBanner(page.ctx, geo, y, '3. 필수 안전수칙 및 4. 개인보호구');
    }

    const c2 = page.ctx;
    c2.fillStyle = '#FFFFFF';
    c2.fillRect(geo.marginX, y, geo.contentW, bodyH);
    c2.strokeStyle = '#CBD5E1';
    c2.strokeRect(geo.marginX, y, geo.contentW, bodyH);
    c2.beginPath();
    c2.moveTo(geo.marginX + leftW, y);
    c2.lineTo(geo.marginX + leftW, y + bodyH);
    c2.stroke();

    c2.fillStyle = '#1E3A8A';
    c2.font = `700 14px ${FONT_FAMILY}`;
    c2.fillText('필수 안전수칙', geo.marginX + 12, y + 10);
    c2.fillText('필수 착용 보호구', geo.marginX + leftW + 12, y + 10);

    c2.fillStyle = '#0F172A';
    c2.font = `400 14px ${FONT_FAMILY}`;
    drawLines(c2, ruleLines, geo.marginX + 12, y + 34, 21);
    drawLines(c2, ppeLines, geo.marginX + leftW + 12, y + 34, 21);
    y += bodyH + 14;
  }

  // 5. 질의응답
  ensureSpace(120);
  y = drawSectionBanner(page.ctx, geo, y, '5. 현장 질의응답 (Q&A)');
  doc.qaItems.forEach((qa, idx) => {
    const mCtx = page.ctx;
    mCtx.font = `500 14px ${FONT_FAMILY}`;
    const measure = (s: string) => mCtx.measureText(s).width;
    const qLines = wrapCanvasText(`Q${idx + 1}. ${qa.question}`, geo.contentW - 24, measure);
    const aLines = wrapCanvasText(`A${idx + 1}. ${qa.answer}`, geo.contentW - 24, measure);
    const rowH = (qLines.length + aLines.length) * 20 + 18;

    if (y + rowH > geo.h - geo.marginBottom) {
      page = createPage(geo);
      pages.push(page);
      y = drawContinuationHeader(page.ctx, geo, `${doc.title} (계속)`);
    }
    const { ctx } = page;
    ctx.fillStyle = idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF';
    ctx.fillRect(geo.marginX, y, geo.contentW, rowH);
    ctx.strokeStyle = '#CBD5E1';
    ctx.strokeRect(geo.marginX, y, geo.contentW, rowH);
    ctx.fillStyle = '#0F172A';
    ctx.font = `700 14px ${FONT_FAMILY}`;
    drawLines(ctx, qLines, geo.marginX + 12, y + 8, 20);
    ctx.fillStyle = '#334155';
    ctx.font = `400 14px ${FONT_FAMILY}`;
    drawLines(ctx, aLines, geo.marginX + 12, y + 8 + qLines.length * 20 + 2, 20);
    y += rowH;
  });
  y += 14;

  // 6. 참석자 서명란
  const attRowH = 34;
  const neededAttH = 34 + 32 + Math.min(doc.attendees.length, 4) * attRowH;
  ensureSpace(neededAttH);
  y = drawSectionBanner(page.ctx, geo, y, '6. 참석자 서명란');

  const aCols = [
    { label: 'No', w: 54 },
    { label: '성명', w: 220 },
    { label: '역할(직책)', w: 240 },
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
      y = drawContinuationHeader(page.ctx, geo, `${doc.title} (참석자 서명란 계속)`);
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
    ctx.fillText(att.name || '', x + aCols[1].w / 2, y + 9);
    x += aCols[1].w;

    ctx.fillText(att.role || '', x + aCols[2].w / 2, y + 9);
    x += aCols[2].w;

    ctx.fillText(att.healthStatus || '양호', x + aCols[3].w / 2, y + 9);
    x += aCols[3].w;

    ctx.fillStyle = '#94A3B8';
    ctx.font = `400 13px ${FONT_FAMILY}`;
    ctx.fillText('(서명)', x + aCols[4].w / 2, y + 9);
    ctx.textAlign = 'left';

    y += attRowH;
  });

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

  const orientation =
    doc.docType === 'risk_assessment' ? 'landscape' : 'portrait';
  const geo = getGeometry(orientation);
  const fileName = buildGeneratedDocPdfFileName(doc);

  const photoDataUrls =
    doc.docType === 'risk_assessment' && doc.attachedPhotos
      ? doc.attachedPhotos.slice(0, 4).map((p) => p.dataUrl)
      : [];

  const [{ jsPDF }, logoImg, photoImgs] = await Promise.all([
    import('jspdf'),
    loadLogoImage(),
    Promise.all(photoDataUrls.map((url) => loadDataUrlImage(url))),
  ]);

  let pages: PageCanvas[];
  if (doc.docType === 'risk_assessment') {
    pages = renderRiskAssessmentPages(doc, geo, logoImg, photoImgs);
  } else if (doc.docType === 'tbm_log') {
    pages = renderTbmLogPages(doc, geo, logoImg);
  } else {
    pages = renderSafetyChecklistPages(doc, geo, logoImg);
  }

  stampFooters(pages, geo, doc.disclaimer);

  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pdfW = orientation === 'landscape' ? 297 : 210;
  const pdfH = orientation === 'landscape' ? 210 : 297;

  pages.forEach((p, idx) => {
    if (idx > 0) pdf.addPage();
    const imgData = p.canvas.toDataURL('image/png');
    pdf.addImage(imgData, 'PNG', 0, 0, pdfW, pdfH, undefined, 'FAST');
  });

  const blob = pdf.output('blob');
  await downloadPdfBlob(blob, fileName);
  return fileName;
}
