import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Download,
  Loader2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { registerBackModalHandler } from '../utils/backNavigation';
import { downloadFileFromUrl } from '../utils/fileDownload';

interface ImageAttachmentPreviewModalProps {
  title: string;
  subtitle: string;
  imageUrl: string;
  downloadUrl: string;
  downloadFileName: string;
  onClose: () => void;
}

const MIN_ZOOM = 0.75;
const MAX_ZOOM = 2;
const ZOOM_STEP = 0.25;

export function ImageAttachmentPreviewModal({
  title,
  subtitle,
  imageUrl,
  downloadUrl,
  downloadFileName,
  onClose,
}: ImageAttachmentPreviewModalProps) {
  const [loading, setLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [downloading, setDownloading] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState<string | null>(null);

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

  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    setDownloadStatus(null);
    const result = await downloadFileFromUrl(downloadUrl, downloadFileName);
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="image-preview-title"
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-4xl h-[90vh] bg-white rounded-t-3xl md:rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#1E3A8A]">{subtitle}</p>
            <h2
              id="image-preview-title"
              className="text-base sm:text-lg font-bold text-slate-900 truncate"
            >
              {title}
            </h2>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {!loading && !hasError && (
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
              aria-label="이미지 미리보기 닫기"
              className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 bg-slate-100 min-h-0 overflow-auto p-4 sm:p-6 flex items-center justify-center">
          {loading && !hasError && (
            <div className="flex flex-col items-center gap-2 text-slate-600">
              <Loader2 className="w-7 h-7 text-[#1E3A8A] animate-spin" aria-hidden="true" />
              <p className="text-sm font-semibold">첨부 이미지를 불러오는 중입니다...</p>
            </div>
          )}

          {hasError ? (
            <div className="flex flex-col items-center gap-2 text-center max-w-md px-4">
              <div className="w-11 h-11 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center">
                <AlertCircle className="w-6 h-6" aria-hidden="true" />
              </div>
              <p className="text-sm font-bold text-slate-900">
                이미지를 표시할 수 없습니다
              </p>
              <p className="text-xs text-slate-600">
                아래 다운로드 버튼으로 첨부파일을 저장해 확인해 주세요.
              </p>
            </div>
          ) : (
            <img
              src={imageUrl}
              alt={title}
              onLoad={() => setLoading(false)}
              onError={() => {
                setLoading(false);
                setHasError(true);
              }}
              style={{
                width: `${Math.round(zoom * 100)}%`,
                maxWidth: zoom <= 1 ? '100%' : 'none',
              }}
              className={`rounded-lg shadow-sm border border-slate-200 bg-white object-contain ${
                loading ? 'hidden' : 'block'
              }`}
            />
          )}
        </div>

        <div className="px-4 sm:px-5 py-3 border-t border-slate-200 bg-white flex items-center justify-between gap-3 pb-safe shrink-0">
          <span className="text-xs text-slate-500 truncate">
            {downloadStatus ?? downloadFileName}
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
                  <Loader2 className="w-4 h-4 shrink-0 animate-spin" aria-hidden="true" />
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
