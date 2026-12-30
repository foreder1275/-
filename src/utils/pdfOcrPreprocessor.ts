import type { PreparedPageImage } from '../types/verification';
import { uint8ArrayToBase64 } from './fileDownload';
import {
  detectLikelyScannedOrHandwritten,
  enhanceHandwritingImageData,
  MAX_VERIFY_PAGES,
  validateUploadFile,
} from './verificationHelpers';

export interface PreprocessedDocumentBundle {
  fileName: string;
  totalPages: number;
  analyzedPages: number;
  ocrEnhanced: boolean;
  likelyHandwrittenOrScan: boolean;
  extractedPdfText: string;
  pageImages: PreparedPageImage[];
  rawPdfBase64?: string;
}

function readFileAsArrayBuffer(file: File): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () =>
      reject(new Error('파일을 읽는 중 오류가 발생했습니다.'));
    reader.readAsArrayBuffer(file);
  });
}

function canvasToBase64Jpeg(canvas: HTMLCanvasElement, quality = 0.86): string {
  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  const commaIdx = dataUrl.indexOf(',');
  return commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('이미지 파일을 불러올 수 없습니다.'));
    };
    img.src = url;
  });
}

/**
 * Prepares an uploaded PDF or scan image for high-accuracy handwriting OCR and AI verification:
 * - Renders up to MAX_VERIFY_PAGES pages via local pdfjs-dist worker
 * - Extracts any digital text layer for cross-checking
 * - Applies automatic high-contrast handwriting OCR enhancement onto rendered page canvases
 * - Falls back cleanly to raw PDF transmission if pdfjs rendering cannot decode an exotic PDF
 */
export async function preprocessFileForVerification(
  file: File,
  options: {
    enableHandwritingOcr: boolean;
    onProgress?: (message: string) => void;
  }
): Promise<PreprocessedDocumentBundle> {
  const validated = validateUploadFile({
    name: file.name,
    type: file.type,
    size: file.size,
  });
  if (!validated.ok) {
    throw new Error(validated.error);
  }

  // Case 1: Direct scanned/photographed image (JPG, PNG, WEBP)
  if (validated.kind === 'image') {
    options.onProgress?.('이미지 해상도 최적화 및 수기 OCR 선명화 보정 중...');
    const img = await loadImageElement(file);
    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight, 1));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      throw new Error('브라우저 캔버스 컨텍스트를 초기화할 수 없습니다.');
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    if (options.enableHandwritingOcr) {
      const imageData = ctx.getImageData(0, 0, width, height);
      enhanceHandwritingImageData(imageData.data);
      ctx.putImageData(imageData, 0, 0);
    }

    return {
      fileName: file.name,
      totalPages: 1,
      analyzedPages: 1,
      ocrEnhanced: options.enableHandwritingOcr,
      likelyHandwrittenOrScan: true,
      extractedPdfText: '',
      pageImages: [
        {
          pageNumber: 1,
          mimeType: 'image/jpeg',
          base64Data: canvasToBase64Jpeg(canvas, 0.88),
        },
      ],
    };
  }

  // Case 2: PDF document (handwritten scan PDF or regular digital PDF)
  options.onProgress?.('PDF 페이지 구조 분석 및 텍스트 레이어 확인 중...');
  const arrayBuffer = await readFileAsArrayBuffer(file);
  const rawBytes = new Uint8Array(arrayBuffer);

  try {
    const pdfjsLib = await import('pdfjs-dist');
    pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';

    const loadingTask = pdfjsLib.getDocument({
      data: rawBytes.slice(),
      cMapUrl: '/pdfjs/cmaps/',
      cMapPacked: true,
      standardFontDataUrl: '/pdfjs/standard_fonts/',
      useSystemFonts: true,
    });

    const pdfDoc = await loadingTask.promise;
    const totalPages = pdfDoc.numPages;
    const pagesToAnalyze = Math.min(totalPages, MAX_VERIFY_PAGES);

    const extractedChunks: string[] = [];
    const pageImages: PreparedPageImage[] = [];

    // First extract embedded text across target pages to detect scan/handwritten nature
    for (let pageNo = 1; pageNo <= pagesToAnalyze; pageNo++) {
      const page = await pdfDoc.getPage(pageNo);
      try {
        const textContent = await page.getTextContent();
        const pageText = textContent.items
          .map((item) => ('str' in item ? item.str : ''))
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();
        if (pageText) {
          extractedChunks.push(`[${pageNo}페이지]\n${pageText}`);
        }
      } catch {
        // Text extraction failure is fine for pure image scans
      }
    }

    const extractedPdfText = extractedChunks.join('\n\n').slice(0, 12000);
    const likelyHandwrittenOrScan = detectLikelyScannedOrHandwritten(
      extractedPdfText,
      pagesToAnalyze
    );

    const applyEnhancement = options.enableHandwritingOcr;

    for (let pageNo = 1; pageNo <= pagesToAnalyze; pageNo++) {
      options.onProgress?.(
        applyEnhancement
          ? `PDF ${pageNo}/${pagesToAnalyze}페이지 수기 OCR 고대비 변환 중...`
          : `PDF ${pageNo}/${pagesToAnalyze}페이지 이미지 변환 중...`
      );
      const page = await pdfDoc.getPage(pageNo);
      const baseViewport = page.getViewport({ scale: 1 });
      const targetWidth = 1400;
      const scale = Math.min(
        2.2,
        Math.max(1.2, targetWidth / Math.max(baseViewport.width, 1))
      );
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) continue;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({
        canvas,
        canvasContext: ctx,
        viewport,
      }).promise;

      if (applyEnhancement) {
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        enhanceHandwritingImageData(imageData.data);
        ctx.putImageData(imageData, 0, 0);
      }

      pageImages.push({
        pageNumber: pageNo,
        mimeType: 'image/jpeg',
        base64Data: canvasToBase64Jpeg(canvas, 0.85),
      });
    }

    void loadingTask.destroy();

    if (pageImages.length > 0) {
      return {
        fileName: file.name,
        totalPages,
        analyzedPages: pageImages.length,
        ocrEnhanced: applyEnhancement,
        likelyHandwrittenOrScan,
        extractedPdfText,
        pageImages,
      };
    }
  } catch {
    // Fall back to direct Gemini PDF document processing below
  }

  // Fallback: send raw PDF directly to server Gemini multimodal document analysis (up to 9MB)
  if (rawBytes.byteLength > 9 * 1024 * 1024) {
    throw new Error(
      'PDF 렌더링에 실패했으며 원본 용량이 9MB를 초과합니다. 9MB 이하로 압축하거나 이미지로 저장해 다시 첨부해 주세요.'
    );
  }

  options.onProgress?.('PDF 원본 파일 직접 분석 준비 중...');
  return {
    fileName: file.name,
    totalPages: 1,
    analyzedPages: 1,
    ocrEnhanced: false,
    likelyHandwrittenOrScan: true,
    extractedPdfText: '',
    pageImages: [],
    rawPdfBase64: uint8ArrayToBase64(rawBytes),
  };
}
