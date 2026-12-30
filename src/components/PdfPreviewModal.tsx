import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Download,
  Loader2,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import type { FormTemplate } from '../types/safety';
import { registerBackModalHandler } from '../utils/backNavigation';
import { downloadFileFromUrl } from '../utils/fileDownload';

type PdfPreviewDocument = Pick<
  FormTemplate,
  'title' | 'fileType' | 'pageCount' | 'fileUrl' | 'downloadFileName'
>;

interface PdfPreviewModalProps {
  form: PdfPreviewDocument;
  stageLabel: string;
  loadingLabel?: string;
  downloadUrl?: string;
  onClose: () => void;
}

interface PdfPageCanvasProps {
  pdfDoc: PDFDocumentProxy;
  pageNumber: number;
  totalPages: number;
  baseWidth: number;
  zoom: number;
}

function PdfPageCanvas({
  pdfDoc,
  pageNumber,
  totalPages,
  baseWidth,
  zoom,
}: PdfPageCanvasProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [shouldRender, setShouldRender] = useState(pageNumber <= 3);
  const [rendering, setRendering] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);

  useEffect(() => {
    if (shouldRender) return;
    const target = wrapperRef.current;
    if (!target || typeof IntersectionObserver === 'undefined') {
      setShouldRender(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldRender(true);
          observer.disconnect();
        }
      },
      { rootMargin: '600px 0px' }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [shouldRender]);

  useEffect(() => {
    if (!shouldRender) return;
    let cancelled = false;
    let renderTask: RenderTask | null = null;

    async function renderPage() {
      const canvas = canvasRef.current;
      if (!canvas) return;
      setRendering(true);
      setPageError(null);

      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;

        const unscaledViewport = page.getViewport({ scale: 1 });
        const fitScale = Math.max(0.4, baseWidth / unscaledViewport.width);
        const cssScale = fitScale * zoom;
        const cssViewport = page.getViewport({ scale: cssScale });
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const renderViewport = page.getViewport({ scale: cssScale * dpr });

        canvas.width = Math.floor(renderViewport.width);
        canvas.height = Math.floor(renderViewport.height);
        canvas.style.width = `${Math.floor(cssViewport.width)}px`;
        canvas.style.height = `${Math.floor(cssViewport.height)}px`;

        renderTask = page.render({
          canvas,
          viewport: renderViewport,
        });

        await renderTask.promise;
        if (!cancelled) {
          setRendering(false);
        }
      } catch (err) {
        if (cancelled) return;
        const name = err instanceof Error ? err.name : '';
        if (name === 'RenderingCancelledException') return;
        setPageError('페이지를 표시하지 못했습니다.');
        setRendering(false);
      }
    }

    void renderPage();

    return () => {
      cancelled = true;
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          // Ignore cancel errors on already finished tasks
        }
      }
    };
  }, [pdfDoc, pageNumber, baseWidth, zoom, shouldRender]);

  const estimatedHeight = Math.round(baseWidth * zoom * 1.414);

  return (
    <div ref={wrapperRef} className="flex flex-col items-center gap-1.5">
      <div
        className="relative bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden"
        style={
          !shouldRender || rendering
            ? {
                minWidth: `${Math.round(baseWidth * zoom)}px`,
                minHeight: `${estimatedHeight}px`,
              }
            : undefined
        }
      >
        {shouldRender && rendering && !pageError && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/80 z-10 min-h-[240px]">
            <Loader2
              className="w-5 h-5 text-[#1E3A8A] animate-spin"
              aria-hidden="true"
            />
          </div>
        )}
        {!shouldRender && !pageError && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-50/70 text-xs text-slate-400">
            {pageNumber}페이지
          </div>
        )}
        {pageError ? (
          <div className="p-8 text-center text-xs text-slate-500">
            {pageError}
          </div>
        ) : (
          <canvas
            ref={canvasRef}
            data-testid={`pdf-page-${pageNumber}`}
            className="block"
          />
        )}
      </div>
      <span className="text-[11px] font-medium text-slate-500 tabular-nums">
        {pageNumber} / {totalPages} 페이지
      </span>
    </div>
  );
}

const MIN_ZOOM = 0.75;
const MAX_ZOOM = 1.75;
const ZOOM_STEP = 0.25;

export function PdfPreviewModal({
  form,
  stageLabel,
  loadingLabel = '양식을 불러오는 중입니다...',
  downloadUrl,
  onClose,
}: PdfPreviewModalProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [baseWidth, setBaseWidth] = useState(720);
  const [reloadKey, setReloadKey] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState<string | null>(null);

  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    setDownloadStatus(null);
    const result = await downloadFileFromUrl(
      downloadUrl ?? form.fileUrl,
      form.downloadFileName
    );
    setDownloading(false);
    if (result.ok && !result.cancelled) {
      setDownloadStatus(
        result.method === 'android-native'
          ? '기기 다운로드 폴더에 저장되었습니다.'
          : '다운로드를 시작했습니다.'
      );
      window.setTimeout(() => setDownloadStatus(null), 3500);
    } else if (!result.ok) {
      setDownloadStatus(result.errorMessage || '다운로드에 실패했습니다.');
    }
  };

  // Close on Escape and mobile hardware/browser Back button
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    const unregisterBack = registerBackModalHandler(onClose);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      unregisterBack();
    };
  }, [onClose]);

  // Measure available container width for crisp responsive page fitting
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const padding = window.innerWidth < 640 ? 24 : 48;
      const available = Math.max(260, Math.min(780, el.clientWidth - padding));
      setBaseWidth(available);
    };

    updateWidth();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateWidth);
      observer.observe(el);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  // Load PDF document via pdfjs-dist (no browser PDF plugin / iframe dependency)
  useEffect(() => {
    let cancelled = false;
    let loadingTask: { destroy: () => Promise<void> } | null = null;
    const abortController = new AbortController();

    async function loadPdf() {
      setLoading(true);
      setErrorMessage(null);
      setPdfDoc(null);
      setNumPages(0);

      try {
        const [pdfjsLib, response] = await Promise.all([
          import('pdfjs-dist'),
          fetch(form.fileUrl, { signal: abortController.signal }),
        ]);

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const buffer = await response.arrayBuffer();
        if (cancelled) return;

        pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';

        const task = pdfjsLib.getDocument({
          data: new Uint8Array(buffer),
          cMapUrl: '/pdfjs/cmaps/',
          cMapPacked: true,
          standardFontDataUrl: '/pdfjs/standard_fonts/',
          useSystemFonts: true,
        });
        loadingTask = task;

        const doc = await task.promise;
        if (cancelled) {
          void task.destroy();
          return;
        }

        setPdfDoc(doc);
        setNumPages(doc.numPages);
        setLoading(false);
      } catch (err) {
        if (cancelled) return;
        const name = err instanceof Error ? err.name : '';
        if (name === 'AbortError') return;
        setErrorMessage(
          '미리보기를 불러오는 중 문제가 발생했습니다. 아래 다운로드 버튼으로 PDF 파일을 직접 열어 확인해 주세요.'
        );
        setLoading(false);
      }
    }

    void loadPdf();

    return () => {
      cancelled = true;
      abortController.abort();
      if (loadingTask) {
        void loadingTask.destroy();
      }
    };
  }, [form.fileUrl, reloadKey]);

  const pageNumbers = Array.from({ length: numPages }, (_, i) => i + 1);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-preview-title"
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-4xl h-[90vh] bg-white rounded-t-3xl md:rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#1E3A8A]">
              {stageLabel} · {form.fileType}
              {numPages > 0
                ? ` (${numPages}페이지)`
                : form.pageCount
                ? ` (${form.pageCount}페이지)`
                : ''}
            </p>
            <h2
              id="pdf-preview-title"
              className="text-base sm:text-lg font-bold text-slate-900 truncate"
            >
              {form.title}
            </h2>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {/* Zoom Controls */}
            {!loading && !errorMessage && numPages > 0 && (
              <div className="hidden sm:flex items-center gap-1 mr-1 rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() =>
                    setZoom((z) => Math.max(MIN_ZOOM, +(z - ZOOM_STEP).toFixed(2)))
                  }
                  disabled={zoom <= MIN_ZOOM}
                  aria-label="축소"
                  className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-slate-700 hover:bg-white disabled:opacity-40 transition-colors"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom(1)}
                  aria-label="배율 초기화"
                  className="min-h-[34px] px-2 rounded-lg text-xs font-mono font-bold text-slate-700 hover:bg-white tabular-nums transition-colors"
                >
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setZoom((z) => Math.min(MAX_ZOOM, +(z + ZOOM_STEP).toFixed(2)))
                  }
                  disabled={zoom >= MAX_ZOOM}
                  aria-label="확대"
                  className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-slate-700 hover:bg-white disabled:opacity-40 transition-colors"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="미리보기 닫기"
              className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* PDF Canvas Viewer Body */}
        <div
          ref={scrollContainerRef}
          className="flex-1 bg-slate-100 min-h-0 overflow-auto p-3 sm:p-6"
        >
          {loading ? (
            <div className="h-full min-h-[260px] flex flex-col items-center justify-center gap-3 text-slate-600">
              <Loader2
                className="w-7 h-7 text-[#1E3A8A] animate-spin"
                aria-hidden="true"
              />
              <p className="text-sm font-semibold">{loadingLabel}</p>
            </div>
          ) : errorMessage ? (
            <div className="h-full min-h-[260px] flex flex-col items-center justify-center gap-3 text-center max-w-md mx-auto px-4">
              <div className="w-11 h-11 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center">
                <AlertCircle className="w-6 h-6" aria-hidden="true" />
              </div>
              <p className="text-sm font-bold text-slate-900">
                미리보기를 표시할 수 없습니다
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                {errorMessage}
              </p>
              <button
                type="button"
                onClick={() => setReloadKey((k) => k + 1)}
                className="min-h-[40px] px-4 rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>다시 시도</span>
              </button>
            </div>
          ) : (
            pdfDoc && (
              <div className="flex flex-col items-center gap-5 pb-2">
                {pageNumbers.map((pageNumber) => (
                  <PdfPageCanvas
                    key={pageNumber}
                    pdfDoc={pdfDoc}
                    pageNumber={pageNumber}
                    totalPages={numPages}
                    baseWidth={baseWidth}
                    zoom={zoom}
                  />
                ))}
              </div>
            )
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 border-t border-slate-200 bg-white flex items-center justify-between gap-3 pb-safe shrink-0">
          <span className="text-xs text-slate-500 truncate">
            {downloadStatus ?? form.downloadFileName}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleDownload()}
              disabled={downloading}
              className="min-h-[44px] px-4 rounded-xl bg-[#1E3A8A] text-white text-xs sm:text-sm font-bold hover:bg-[#1E40AF] disabled:opacity-70 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              {downloading ? (
                <>
                  <Loader2
                    className="w-4 h-4 shrink-0 animate-spin"
                    aria-hidden="true"
                  />
                  <span>저장 중...</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>다운로드</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-xl bg-slate-100 text-slate-700 text-xs sm:text-sm font-semibold hover:bg-slate-200 whitespace-nowrap"
            >
              닫기
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
