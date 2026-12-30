import { useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  ImagePlus,
  Loader2,
  Trash2,
} from 'lucide-react';
import type { HazardPhotoAttachment } from '../types/safetyDocGen';
import {
  MAX_HAZARD_PHOTOS,
  prepareHazardPhotoFile,
} from '../utils/hazardPhotoUtils';

interface HazardPhotoUploaderProps {
  photos: HazardPhotoAttachment[];
  onChange: (next: HazardPhotoAttachment[]) => void;
  disabled?: boolean;
}

export function HazardPhotoUploader({
  photos,
  onChange,
  disabled = false,
}: HazardPhotoUploaderProps) {
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const remainingSlots = Math.max(0, MAX_HAZARD_PHOTOS - photos.length);

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadError(null);

    if (remainingSlots <= 0) {
      setUploadError(
        `위험 사진은 최대 ${MAX_HAZARD_PHOTOS}장까지 첨부할 수 있습니다.`
      );
      return;
    }

    const files = Array.from(fileList).slice(0, remainingSlots);
    const skippedCount = fileList.length - files.length;

    setIsProcessing(true);
    try {
      const prepared: HazardPhotoAttachment[] = [];
      for (let i = 0; i < files.length; i++) {
        const item = await prepareHazardPhotoFile(files[i], photos.length + i);
        prepared.push(item);
      }
      onChange([...photos, ...prepared]);
      if (skippedCount > 0) {
        setUploadError(
          `최대 ${MAX_HAZARD_PHOTOS}장까지 첨부 가능하여 앞의 ${files.length}장만 추가했습니다.`
        );
      }
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : '사진을 처리하는 중 오류가 발생했습니다.'
      );
    } finally {
      setIsProcessing(false);
      if (cameraInputRef.current) cameraInputRef.current.value = '';
      if (galleryInputRef.current) galleryInputRef.current.value = '';
    }
  };

  const handleRemove = (id: string) => {
    onChange(photos.filter((p) => p.id !== id));
    setUploadError(null);
  };

  const handleCaptionChange = (id: string, caption: string) => {
    onChange(photos.map((p) => (p.id === id ? { ...p, caption } : p)));
  };

  return (
    <div className="space-y-3.5">
      {/* Hidden native inputs for direct rear-camera capture & gallery selection */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        disabled={disabled || isProcessing}
        onChange={(e) => void handleFilesSelected(e.target.files)}
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        disabled={disabled || isProcessing}
        onChange={(e) => void handleFilesSelected(e.target.files)}
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
      />

      {/* Header & Count */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-bold text-slate-900">
            현장 위험요인 사진 촬영·첨부 <span className="text-red-600">*</span>
          </p>
          <p className="text-xs text-slate-600 mt-0.5">
            위험한 작업 구간, 설비, 가설물, 전선·유해물질 상태를 촬영하면 AI가
            사진을 판독해 3×3 위험성평가표를 작성합니다.
          </p>
        </div>
        <span className="shrink-0 px-2.5 py-1 rounded-lg bg-[#EFF6FF] border border-blue-200 font-mono text-xs font-bold text-[#1E3A8A] tabular-nums">
          {photos.length} / {MAX_HAZARD_PHOTOS}장
        </span>
      </div>

      {/* Large Mobile-First Capture / Upload Action Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          disabled={disabled || isProcessing || remainingSlots <= 0}
          onClick={() => cameraInputRef.current?.click()}
          className="min-h-[54px] px-4 py-3 rounded-xl bg-[#1E3A8A] hover:bg-[#1E40AF] active:scale-[0.99] text-white text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50 transition-all"
        >
          {isProcessing ? (
            <Loader2 className="w-5 h-5 animate-spin shrink-0" />
          ) : (
            <Camera className="w-5 h-5 shrink-0" aria-hidden="true" />
          )}
          <span>카메라로 위험요인 촬영</span>
        </button>

        <button
          type="button"
          disabled={disabled || isProcessing || remainingSlots <= 0}
          onClick={() => galleryInputRef.current?.click()}
          className="min-h-[54px] px-4 py-3 rounded-xl bg-[#EFF6FF] hover:bg-blue-100 border-2 border-[#1E3A8A]/25 text-[#1E3A8A] text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50 transition-colors"
        >
          <ImagePlus className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>앨범·파일에서 사진 선택</span>
        </button>
      </div>

      {uploadError && (
        <div
          role="alert"
          className="rounded-xl bg-amber-50 border border-amber-300 px-3.5 py-2.5 flex items-start gap-2 text-xs text-amber-900"
        >
          <AlertCircle
            className="w-4 h-4 text-amber-700 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <span>{uploadError}</span>
        </div>
      )}

      {/* Empty Guide or Photo Preview Grid */}
      {photos.length === 0 ? (
        <div className="rounded-xl border-2 border-dashed border-slate-300 bg-[#F8FAFC] px-4 py-7 text-center space-y-1.5">
          <p className="text-sm font-bold text-slate-700">
            아직 첨부된 현장 사진이 없습니다
          </p>
          <p className="text-xs text-slate-500">
            위 버튼으로 현장 위험 사진을 1~{MAX_HAZARD_PHOTOS}장 촬영하거나
            선택해 주세요. (모바일 자동 압축 지원)
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {photos.map((photo, idx) => (
            <div
              key={photo.id}
              className="rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col"
            >
              <div className="relative aspect-[16/10] bg-slate-100 overflow-hidden">
                <img
                  src={photo.dataUrl}
                  alt={`현장 위험요인 사진 ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-[#1E3A8A]/90 text-white text-xs font-bold">
                  사진 {idx + 1}
                </span>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => handleRemove(photo.id)}
                  aria-label={`사진 ${idx + 1} 삭제`}
                  className="absolute top-2 right-2 min-w-[34px] min-h-[34px] px-2 rounded-lg bg-slate-900/75 hover:bg-red-600 text-white text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>삭제</span>
                </button>
              </div>
              <div className="p-2.5 bg-[#F8FAFC] border-t border-slate-200">
                <input
                  type="text"
                  disabled={disabled}
                  value={photo.caption}
                  maxLength={120}
                  onChange={(e) => handleCaptionChange(photo.id, e.target.value)}
                  aria-label={`사진 ${idx + 1} 간단 메모`}
                  placeholder="간단 메모 (선택 · 예: 옥상 단부 난간 미설치)"
                  className="w-full min-h-[38px] px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
