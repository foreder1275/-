import { STAGES } from '../data/documents';
import type { OrderChecklist, StageId } from '../types/safety';
import {
  getApprovalLineSlots,
  type ApprovalLineType,
} from './approvalLine';
import { downloadPdfBlob } from './fileDownload';
import {
  calculateChecklistProgress,
  filterRequiredDocuments,
  getContractLabel,
  getHazardLabel,
} from './safetyLogic';

export interface ChecklistReportItem {
  index: number;
  id: string;
  title: string;
  levelLabel: '필수' | '조건부';
  owner: string;
  deadline: string;
  legalBasis: string;
  isChecked: boolean;
}

export interface ChecklistReportStage {
  stageId: StageId;
  stageLabel: string;
  checkedCount: number;
  totalCount: number;
  items: ChecklistReportItem[];
}

export interface ChecklistReportData {
  title: string;
  contractLabel: string;
  department: string;
  vendorName: string;
  hazardsText: string;
  memo: string;
  updatedDate: string;
  exportedDate: string;
  checkedCount: number;
  totalCount: number;
  percentage: number;
  stages: ChecklistReportStage[];
}

export function formatReportDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function buildChecklistPdfFileName(
  title: string,
  now: Date = new Date()
): string {
  const sanitized = title
    .trim()
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, '_')
    .slice(0, 48);
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(
    2,
    '0'
  )}${String(now.getDate()).padStart(2, '0')}`;
  const base = sanitized || '안전보건_체크리스트';
  return `여수엑스포관리_체크리스트_${base}_${stamp}.pdf`;
}

export function buildChecklistReportData(
  checklist: OrderChecklist,
  now: Date = new Date()
): ChecklistReportData {
  const matchedDocs = filterRequiredDocuments(
    checklist.contractType,
    checklist.hazards
  );
  const progress = calculateChecklistProgress(
    matchedDocs,
    checklist.checkedDocIds
  );
  const checkedSet = new Set(checklist.checkedDocIds);

  let runningIndex = 1;
  const stages: ChecklistReportStage[] = STAGES.map((stage) => {
    const stageMatched = matchedDocs.filter(
      (item) => item.document.stage === stage.id
    );
    const items: ChecklistReportItem[] = stageMatched.map((item) => ({
      index: runningIndex++,
      id: item.document.id,
      title: item.document.title,
      levelLabel: item.level === 'mandatory' ? '필수' : '조건부',
      owner: item.document.owner,
      deadline: item.document.deadline,
      legalBasis: item.document.legalBasis,
      isChecked: checkedSet.has(item.document.id),
    }));

    return {
      stageId: stage.id,
      stageLabel: stage.label,
      checkedCount: items.filter((it) => it.isChecked).length,
      totalCount: items.length,
      items,
    };
  }).filter((s) => s.totalCount > 0);

  return {
    title: checklist.title,
    contractLabel: getContractLabel(checklist.contractType),
    department: checklist.department,
    vendorName: checklist.vendorName,
    hazardsText: checklist.hazards.map(getHazardLabel).join(' · '),
    memo: checklist.memo.trim(),
    updatedDate: formatReportDate(checklist.updatedAt),
    exportedDate: formatReportDate(now),
    checkedCount: progress.checkedCount,
    totalCount: progress.totalCount,
    percentage: progress.percentage,
    stages,
  };
}

/**
 * Pure text wrapper for Canvas 2D rendering that handles Korean & English strings
 * cleanly without overflowing maxWidth.
 */
export function wrapCanvasText(
  text: string,
  maxWidth: number,
  measureWidth: (segment: string) => number
): string[] {
  const normalized = text.replace(/\r\n/g, '\n');
  const paragraphs = normalized.split('\n');
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    if (paragraph.trim() === '') {
      lines.push('');
      continue;
    }

    let current = '';
    for (const char of paragraph) {
      const next = current + char;
      if (current !== '' && measureWidth(next) > maxWidth) {
        lines.push(current.trimEnd());
        current = char === ' ' ? '' : char;
      } else {
        current = next;
      }
    }
    if (current !== '') {
      lines.push(current.trimEnd());
    }
  }

  return lines.length > 0 ? lines : [''];
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

const PAGE_W = 1240;
const PAGE_H = 1754;
const MARGIN_X = 72;
const MARGIN_TOP = 64;
const MARGIN_BOTTOM = 76;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const FONT_FAMILY =
  '"Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

interface PageCanvasBundle {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
}

function createPageCanvas(): PageCanvasBundle {
  const canvas = document.createElement('canvas');
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D canvas context unavailable');
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  ctx.textBaseline = 'top';
  return { canvas, ctx };
}

function drawCellText(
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

/**
 * Generates a crisp multi-page A4 PDF report for a saved checklist
 * using HTML5 Canvas 2D (immune to Tailwind v4 oklch parsing errors & Korean font mojibake)
 * and downloads it via jsPDF.
 */
export async function exportChecklistToPdf(
  checklist: OrderChecklist,
  approvalLine?: ApprovalLineType
): Promise<string> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const now = new Date();
  const report = buildChecklistReportData(checklist, now);
  const fileName = buildChecklistPdfFileName(checklist.title, now);
  const [{ jsPDF }, logoImg] = await Promise.all([
    import('jspdf'),
    loadImage('/assets/aistudio/image_bcbec20c.png'),
  ]);

  const pages: PageCanvasBundle[] = [];
  let current = createPageCanvas();
  pages.push(current);
  let y = MARGIN_TOP;

  const measure = (ctx: CanvasRenderingContext2D) => (s: string) =>
    ctx.measureText(s).width;

  const startContinuationPage = (stageLabel?: string) => {
    current = createPageCanvas();
    pages.push(current);
    const { ctx } = current;
    y = MARGIN_TOP;

    // Compact continuation header
    ctx.fillStyle = '#1E3A8A';
    ctx.font = `700 20px ${FONT_FAMILY}`;
    ctx.fillText('여수엑스포관리(주) · 안전보건 서류 점검 결과표', MARGIN_X, y);

    ctx.fillStyle = '#64748B';
    ctx.font = `500 17px ${FONT_FAMILY}`;
    ctx.textAlign = 'right';
    ctx.fillText(report.title, PAGE_W - MARGIN_X, y + 2);
    ctx.textAlign = 'left';

    y += 34;
    ctx.strokeStyle = '#1E3A8A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(MARGIN_X, y);
    ctx.lineTo(PAGE_W - MARGIN_X, y);
    ctx.stroke();
    y += 22;

    if (stageLabel) {
      drawStageTableHeader(ctx, `${stageLabel} (계속)`);
    }
  };

  // Column layout for checklist table (total = CONTENT_W = 1096px)
  const COL_NO = 56;
  const COL_LEVEL = 86;
  const COL_DOC = 508;
  const COL_OWNER = 176;
  const COL_STATUS = 120;
  const COL_NOTE = CONTENT_W - (COL_NO + COL_LEVEL + COL_DOC + COL_OWNER + COL_STATUS); // 150px

  const drawStageTableHeader = (ctx: CanvasRenderingContext2D, label: string) => {
    // Stage banner bar
    ctx.fillStyle = '#1E3A8A';
    ctx.fillRect(MARGIN_X, y, CONTENT_W, 40);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 20px ${FONT_FAMILY}`;
    ctx.fillText(label, MARGIN_X + 16, y + 10);
    y += 40;

    // Column headers
    const headerH = 38;
    ctx.fillStyle = '#F1F5F9';
    ctx.fillRect(MARGIN_X, y, CONTENT_W, headerH);
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1;
    ctx.strokeRect(MARGIN_X, y, CONTENT_W, headerH);

    const cols = [
      { w: COL_NO, label: '번호' },
      { w: COL_LEVEL, label: '구분' },
      { w: COL_DOC, label: '서류명 및 법적 근거' },
      { w: COL_OWNER, label: '작성 주체' },
      { w: COL_STATUS, label: '확인 여부' },
      { w: COL_NOTE, label: '비고' },
    ];

    ctx.fillStyle = '#1E293B';
    ctx.font = `700 17px ${FONT_FAMILY}`;
    let cx = MARGIN_X;
    cols.forEach((col, i) => {
      if (i > 0) {
        ctx.beginPath();
        ctx.moveTo(cx, y);
        ctx.lineTo(cx, y + headerH);
        ctx.stroke();
      }
      ctx.textAlign = 'center';
      ctx.fillText(col.label, cx + col.w / 2, y + 10);
      cx += col.w;
    });
    ctx.textAlign = 'left';
    y += headerH;
  };

  // ======================== PAGE 1 HEADER ========================
  {
    const { ctx } = current;

    // Top accent rule
    ctx.fillStyle = '#1E3A8A';
    ctx.fillRect(MARGIN_X, y, CONTENT_W, 6);
    y += 22;

    // Logo + Document Title (left) & Dynamic Approval Sign-off Box (right)
    const approvalSlots = getApprovalLineSlots(approvalLine);
    const slotW = 92;
    const approvalW = 40 + approvalSlots.length * slotW;
    const approvalH = 104;
    const approvalX = PAGE_W - MARGIN_X - approvalW;

    if (logoImg) {
      const targetH = 38;
      const ratio = logoImg.naturalWidth / Math.max(1, logoImg.naturalHeight);
      const targetW = Math.min(220, targetH * ratio);
      ctx.drawImage(logoImg, MARGIN_X, y, targetW, targetH);
    } else {
      ctx.fillStyle = '#1E3A8A';
      ctx.font = `700 22px ${FONT_FAMILY}`;
      ctx.fillText('여수엑스포관리(주)', MARGIN_X, y + 6);
    }

    ctx.fillStyle = '#0F172A';
    ctx.font = `700 34px ${FONT_FAMILY}`;
    ctx.fillText('안전보건 서류 점검 결과표', MARGIN_X, y + 48);

    ctx.fillStyle = '#475569';
    ctx.font = `500 17px ${FONT_FAMILY}`;
    ctx.fillText(
      `산업안전보건법 · 중대재해처벌법 기준  |  출력일: ${report.exportedDate}`,
      MARGIN_X,
      y + 92
    );

    // Dynamic Approval Box (결재: 작성·검토·승인 또는 작성·승인)
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(approvalX, y, approvalW, approvalH);

    // Left vertical "결재" strip
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(approvalX, y, 40, approvalH);
    ctx.beginPath();
    ctx.moveTo(approvalX + 40, y);
    ctx.lineTo(approvalX + 40, y + approvalH);
    ctx.stroke();

    // Header row inside approval box
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(approvalX + 40, y, approvalW - 40, 32);
    ctx.beginPath();
    ctx.moveTo(approvalX + 40, y + 32);
    ctx.lineTo(approvalX + approvalW, y + 32);
    for (let i = 1; i < approvalSlots.length; i++) {
      ctx.moveTo(approvalX + 40 + slotW * i, y);
      ctx.lineTo(approvalX + 40 + slotW * i, y + approvalH);
    }
    ctx.stroke();

    ctx.fillStyle = '#334155';
    ctx.font = `700 15px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.fillText('결', approvalX + 20, y + 28);
    ctx.fillText('재', approvalX + 20, y + 58);
    approvalSlots.forEach((slotLabel, idx) => {
      ctx.fillText(slotLabel, approvalX + 40 + slotW * (idx + 0.5), y + 8);
    });
    ctx.textAlign = 'left';

    y += 126;

    // ======================== METADATA TABLE ========================
    const metaRows: [string, string, string, string][] = [
      ['발주 건명', report.title, '계약 유형', report.contractLabel],
      ['소관 부서', report.department, '수급업체', report.vendorName],
      ['포함 위험작업', report.hazardsText, '최근 수정일', report.updatedDate],
    ];

    const labelW = 148;
    const leftValW = 460;
    const rightLabelW = 148;
    const rightValW = CONTENT_W - labelW - leftValW - rightLabelW;

    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1;

    for (const [l1, v1, l2, v2] of metaRows) {
      ctx.font = `600 18px ${FONT_FAMILY}`;
      const v1Lines = wrapCanvasText(v1, leftValW - 24, measure(ctx));
      const v2Lines = wrapCanvasText(v2, rightValW - 24, measure(ctx));
      const maxLines = Math.max(v1Lines.length, v2Lines.length);
      const rowH = Math.max(46, maxLines * 24 + 20);

      // Backgrounds for label cells
      ctx.fillStyle = '#F1F5F9';
      ctx.fillRect(MARGIN_X, y, labelW, rowH);
      ctx.fillRect(MARGIN_X + labelW + leftValW, y, rightLabelW, rowH);

      // Outer & inner borders
      ctx.strokeRect(MARGIN_X, y, CONTENT_W, rowH);
      ctx.beginPath();
      ctx.moveTo(MARGIN_X + labelW, y);
      ctx.lineTo(MARGIN_X + labelW, y + rowH);
      ctx.moveTo(MARGIN_X + labelW + leftValW, y);
      ctx.lineTo(MARGIN_X + labelW + leftValW, y + rowH);
      ctx.moveTo(MARGIN_X + labelW + leftValW + rightLabelW, y);
      ctx.lineTo(MARGIN_X + labelW + leftValW + rightLabelW, y + rowH);
      ctx.stroke();

      // Labels
      ctx.fillStyle = '#1E293B';
      ctx.font = `700 17px ${FONT_FAMILY}`;
      ctx.fillText(l1, MARGIN_X + 14, y + (rowH - 18) / 2);
      ctx.fillText(
        l2,
        MARGIN_X + labelW + leftValW + 14,
        y + (rowH - 18) / 2
      );

      // Values
      ctx.fillStyle = '#0F172A';
      ctx.font = `600 18px ${FONT_FAMILY}`;
      drawCellText(
        ctx,
        v1Lines,
        MARGIN_X + labelW + 14,
        y + (rowH - v1Lines.length * 24) / 2 + 2,
        24
      );
      drawCellText(
        ctx,
        v2Lines,
        MARGIN_X + labelW + leftValW + rightLabelW + 14,
        y + (rowH - v2Lines.length * 24) / 2 + 2,
        24
      );

      y += rowH;
    }

    y += 18;

    // ======================== PROGRESS SUMMARY BAR ========================
    const summaryH = 74;
    ctx.fillStyle = '#EFF6FF';
    ctx.fillRect(MARGIN_X, y, CONTENT_W, summaryH);
    ctx.strokeStyle = '#BFDBFE';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(MARGIN_X, y, CONTENT_W, summaryH);

    ctx.fillStyle = '#1E3A8A';
    ctx.font = `700 20px ${FONT_FAMILY}`;
    ctx.fillText(
      `서류 준비 진행률: ${report.percentage}%  (${report.checkedCount} / ${report.totalCount}건 확인 완료)`,
      MARGIN_X + 20,
      y + 14
    );

    const stageSummaryText = report.stages
      .map(
        (s) =>
          `${s.stageLabel.replace(/^\d단계:\s*/, '')} ${s.checkedCount}/${s.totalCount}`
      )
      .join('   ·   ');
    ctx.fillStyle = '#334155';
    ctx.font = `500 16px ${FONT_FAMILY}`;
    ctx.fillText(stageSummaryText, MARGIN_X + 20, y + 44);

    // Mini progress bar on the right
    const barW = 240;
    const barH = 14;
    const barX = PAGE_W - MARGIN_X - barW - 22;
    const barY = y + 30;
    ctx.fillStyle = '#DBEAFE';
    ctx.fillRect(barX, barY, barW, barH);
    ctx.fillStyle = report.percentage === 100 ? '#059669' : '#1E3A8A';
    ctx.fillRect(barX, barY, Math.round((barW * report.percentage) / 100), barH);

    y += summaryH + 22;
  }

  // ======================== STAGE CHECKLIST TABLES ========================
  for (const stage of report.stages) {
    // Ensure enough room for header + at least 1 row (~150px)
    if (y + 150 > PAGE_H - MARGIN_BOTTOM) {
      startContinuationPage();
    }

    drawStageTableHeader(
      current.ctx,
      `${stage.stageLabel} (${stage.checkedCount}/${stage.totalCount}건 완료)`
    );

    for (const item of stage.items) {
      const { ctx: mCtx } = current;
      mCtx.font = `700 17px ${FONT_FAMILY}`;
      const titleLines = wrapCanvasText(
        item.title,
        COL_DOC - 24,
        measure(mCtx)
      );
      mCtx.font = `400 14px ${FONT_FAMILY}`;
      const lawLines = wrapCanvasText(
        `근거: ${item.legalBasis}`,
        COL_DOC - 24,
        measure(mCtx)
      );
      mCtx.font = `500 15px ${FONT_FAMILY}`;
      const ownerLines = wrapCanvasText(
        item.owner,
        COL_OWNER - 16,
        measure(mCtx)
      );

      const docBlockH = titleLines.length * 22 + 4 + lawLines.length * 18;
      const ownerBlockH = ownerLines.length * 20;
      const rowH = Math.max(54, Math.max(docBlockH, ownerBlockH) + 20);

      if (y + rowH > PAGE_H - MARGIN_BOTTOM) {
        startContinuationPage(stage.stageLabel);
      }

      const { ctx } = current;
      // Row background
      ctx.fillStyle = item.isChecked ? '#F8FAFC' : '#FFFFFF';
      ctx.fillRect(MARGIN_X, y, CONTENT_W, rowH);

      // Borders
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1;
      ctx.strokeRect(MARGIN_X, y, CONTENT_W, rowH);

      const xNo = MARGIN_X;
      const xLevel = xNo + COL_NO;
      const xDoc = xLevel + COL_LEVEL;
      const xOwner = xDoc + COL_DOC;
      const xStatus = xOwner + COL_OWNER;
      const xNote = xStatus + COL_STATUS;

      for (const vx of [xLevel, xDoc, xOwner, xStatus, xNote]) {
        ctx.beginPath();
        ctx.moveTo(vx, y);
        ctx.lineTo(vx, y + rowH);
        ctx.stroke();
      }

      // Col 1: Index
      ctx.fillStyle = '#475569';
      ctx.font = `600 16px ${FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.fillText(String(item.index), xNo + COL_NO / 2, y + (rowH - 18) / 2);

      // Col 2: Level badge text
      ctx.fillStyle = item.levelLabel === '필수' ? '#1E3A8A' : '#B45309';
      ctx.font = `700 15px ${FONT_FAMILY}`;
      ctx.fillText(
        item.levelLabel,
        xLevel + COL_LEVEL / 2,
        y + (rowH - 17) / 2
      );
      ctx.textAlign = 'left';

      // Col 3: Title + Legal Basis
      const docTopY = y + (rowH - docBlockH) / 2;
      ctx.fillStyle = '#0F172A';
      ctx.font = `700 17px ${FONT_FAMILY}`;
      drawCellText(ctx, titleLines, xDoc + 12, docTopY, 22);

      ctx.fillStyle = '#64748B';
      ctx.font = `400 14px ${FONT_FAMILY}`;
      drawCellText(
        ctx,
        lawLines,
        xDoc + 12,
        docTopY + titleLines.length * 22 + 4,
        18
      );

      // Col 4: Owner
      ctx.fillStyle = '#334155';
      ctx.font = `500 15px ${FONT_FAMILY}`;
      drawCellText(
        ctx,
        ownerLines,
        xOwner + COL_OWNER / 2,
        y + (rowH - ownerBlockH) / 2,
        20,
        'center'
      );

      // Col 5: Checked Status
      ctx.textAlign = 'center';
      if (item.isChecked) {
        ctx.fillStyle = '#047857';
        ctx.font = `700 16px ${FONT_FAMILY}`;
        ctx.fillText('✓ 완료', xStatus + COL_STATUS / 2, y + (rowH - 18) / 2);
      } else {
        ctx.fillStyle = '#94A3B8';
        ctx.font = `600 16px ${FONT_FAMILY}`;
        ctx.fillText('□ 미확인', xStatus + COL_STATUS / 2, y + (rowH - 18) / 2);
      }
      ctx.textAlign = 'left';

      y += rowH;
    }

    y += 18;
  }

  // ======================== MEMO BOX ========================
  {
    const memoText = report.memo || '기록된 현장 특이사항 메모가 없습니다.';
    current.ctx.font = `400 17px ${FONT_FAMILY}`;
    const memoLines = wrapCanvasText(
      memoText,
      CONTENT_W - 36,
      measure(current.ctx)
    );
    const memoBoxH = Math.max(84, memoLines.length * 24 + 54);

    if (y + memoBoxH > PAGE_H - MARGIN_BOTTOM) {
      startContinuationPage();
    }

    const { ctx } = current;
    ctx.fillStyle = '#FFFBEB';
    ctx.fillRect(MARGIN_X, y, CONTENT_W, memoBoxH);
    ctx.strokeStyle = '#FCD34D';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(MARGIN_X, y, CONTENT_W, memoBoxH);

    ctx.fillStyle = '#92400E';
    ctx.font = `700 17px ${FONT_FAMILY}`;
    ctx.fillText('현장 특이사항 메모', MARGIN_X + 18, y + 14);

    ctx.fillStyle = report.memo ? '#1E293B' : '#64748B';
    ctx.font = `400 17px ${FONT_FAMILY}`;
    drawCellText(ctx, memoLines, MARGIN_X + 18, y + 42, 24);
  }

  // ======================== FOOTERS & PAGE NUMBERS ========================
  const totalPages = pages.length;
  pages.forEach((bundle, idx) => {
    const { ctx } = bundle;
    const footerY = PAGE_H - 46;
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(MARGIN_X, footerY - 10);
    ctx.lineTo(PAGE_W - MARGIN_X, footerY - 10);
    ctx.stroke();

    ctx.fillStyle = '#64748B';
    ctx.font = `500 14px ${FONT_FAMILY}`;
    ctx.fillText(
      '여수엑스포관리(주) 안전보건 서류 진단 매뉴얼',
      MARGIN_X,
      footerY
    );

    ctx.textAlign = 'right';
    ctx.fillText(`${idx + 1} / ${totalPages}`, PAGE_W - MARGIN_X, footerY);
    ctx.textAlign = 'left';
  });

  // ======================== COMPILE INTO A4 PDF ========================
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  pages.forEach((bundle, idx) => {
    if (idx > 0) pdf.addPage();
    const imgData = bundle.canvas.toDataURL('image/png');
    pdf.addImage(imgData, 'PNG', 0, 0, 210, 297, undefined, 'FAST');
  });

  const pdfBlob = pdf.output('blob');
  await downloadPdfBlob(pdfBlob, fileName);
  return fileName;
}
