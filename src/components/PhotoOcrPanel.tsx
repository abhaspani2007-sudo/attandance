import { useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  Loader2,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react';
import { OcrApiEntry, OcrScanMatch } from '../types/attendance';
import { findRollByStudentName } from '../utils/quickParser';

interface PhotoOcrPanelProps {
  maxStudents: number;
  roster: Record<number, string>;
  onConfirmPresent: (rollNos: number[]) => void;
}

async function prepareImageForUpload(
  file: File
): Promise<{ base64: string; mimeType: string; previewUrl: string }> {
  const allowedMimes = new Set(['image/jpeg', 'image/png', 'image/webp']);
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });

  // Resize large camera photos cleanly on canvas for fast, reliable OCR uploads
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1800;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      if (scale === 1 && allowedMimes.has(file.type) && file.size <= 3_500_000) {
        resolve({
          base64: dataUrl,
          mimeType: file.type,
          previewUrl: dataUrl,
        });
        return;
      }

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({
          base64: dataUrl,
          mimeType: allowedMimes.has(file.type) ? file.type : 'image/jpeg',
          previewUrl: dataUrl,
        });
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const outputUrl = canvas.toDataURL('image/jpeg', 0.86);
      resolve({
        base64: outputUrl,
        mimeType: 'image/jpeg',
        previewUrl: outputUrl,
      });
    };
    img.onerror = () => {
      resolve({
        base64: dataUrl,
        mimeType: allowedMimes.has(file.type) ? file.type : 'image/jpeg',
        previewUrl: dataUrl,
      });
    };
    img.src = dataUrl;
  });
}

export function PhotoOcrPanel({
  maxStudents,
  roster,
  onConfirmPresent,
}: PhotoOcrPanelProps) {
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imagePayload, setImagePayload] = useState<{
    base64: string;
    mimeType: string;
  } | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [matches, setMatches] = useState<OcrScanMatch[]>([]);
  const [confirmedBanner, setConfirmedBanner] = useState<string | null>(null);

  const runOcrScan = async (payload: { base64: string; mimeType: string }) => {
    setIsScanning(true);
    setError(null);
    setSummary(null);
    setConfirmedBanner(null);

    try {
      const rosterPayload = Object.entries(roster)
        .map(([k, name]) => ({ rollNo: Number.parseInt(k, 10), name }))
        .filter((item) => item.rollNo >= 1 && item.rollNo <= maxStudents && item.name);

      const response = await fetch('/api/ocr-attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: payload.base64,
          mimeType: payload.mimeType,
          maxStudents,
          roster: rosterPayload,
        }),
      });

      const data = (await response.json()) as {
        entries?: OcrApiEntry[];
        summary?: string;
        error?: string;
      };

      if (!response.ok) {
        throw new Error(data.error || 'OCR scan failed. Please try again.');
      }

      const seenRolls = new Set<number>();
      const builtMatches: OcrScanMatch[] = [];

      for (let i = 0; i < (data.entries ?? []).length; i += 1) {
        const entry = data.entries![i];
        let resolvedRoll =
          entry.rollNo !== null &&
          entry.rollNo >= 1 &&
          entry.rollNo <= maxStudents
            ? entry.rollNo
            : null;
        let matchReason: 'roll' | 'name' | 'unmatched' =
          resolvedRoll !== null ? 'roll' : 'unmatched';

        if (resolvedRoll === null && entry.name) {
          const byName = findRollByStudentName(entry.name, roster, maxStudents);
          if (byName !== null) {
            resolvedRoll = byName;
            matchReason = 'name';
          }
        }

        if (resolvedRoll !== null) {
          if (seenRolls.has(resolvedRoll)) continue;
          seenRolls.add(resolvedRoll);
        }

        builtMatches.push({
          id: `ocr-${i}-${resolvedRoll ?? 'unmatched'}`,
          rollNo: resolvedRoll,
          detectedName: entry.name,
          rosterName: resolvedRoll !== null ? roster[resolvedRoll] ?? null : null,
          rawText: entry.rawText,
          confidence: entry.confidence,
          selected: resolvedRoll !== null,
          matchReason,
        });
      }

      builtMatches.sort((a, b) => {
        if (a.rollNo !== null && b.rollNo !== null) return a.rollNo - b.rollNo;
        if (a.rollNo !== null) return -1;
        if (b.rollNo !== null) return 1;
        return 0;
      });

      setMatches(builtMatches);
      setSummary(
        data.summary ||
          `Detected ${builtMatches.filter((m) => m.rollNo !== null).length} matched student(s).`
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to scan attendance photo. Please try again.'
      );
      setMatches([]);
    } finally {
      setIsScanning(false);
    }
  };

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please select a JPG, PNG, or WebP image file.');
      return;
    }

    setError(null);
    setConfirmedBanner(null);

    try {
      const prepared = await prepareImageForUpload(file);
      setPreviewUrl(prepared.previewUrl);
      const payload = { base64: prepared.base64, mimeType: prepared.mimeType };
      setImagePayload(payload);
      await runOcrScan(payload);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Unable to process the image.'
      );
    }
  };

  const matchedItems = matches.filter((m) => m.rollNo !== null);
  const unmatchedItems = matches.filter((m) => m.rollNo === null);
  const selectedRolls = matchedItems
    .filter((m) => m.selected && m.rollNo !== null)
    .map((m) => m.rollNo as number);

  const toggleItem = (id: string) => {
    setMatches((prev) =>
      prev.map((m) => (m.id === id ? { ...m, selected: !m.selected } : m))
    );
  };

  const setAllSelected = (selected: boolean) => {
    setMatches((prev) =>
      prev.map((m) => (m.rollNo !== null ? { ...m, selected } : m))
    );
  };

  const handleConfirm = () => {
    if (selectedRolls.length === 0) return;
    onConfirmPresent(selectedRolls);
    setConfirmedBanner(
      `Marked ${selectedRolls.length} student${
        selectedRolls.length === 1 ? '' : 's'
      } Present from the scanned photo.`
    );
  };

  const handleReset = () => {
    setPreviewUrl(null);
    setImagePayload(null);
    setMatches([]);
    setSummary(null);
    setError(null);
    setConfirmedBanner(null);
    if (uploadInputRef.current) uploadInputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  };

  return (
    <div className="p-4 sm:p-6 space-y-5">
      {/* Hidden File Inputs */}
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => handleFileSelected(e.target.files?.[0])}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => handleFileSelected(e.target.files?.[0])}
      />

      {/* Upload Dropzone / Controls */}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          handleFileSelected(e.dataTransfer.files?.[0]);
        }}
        className="p-6 border border-dashed border-slate-300 rounded-xl bg-slate-50/70 text-center space-y-4"
      >
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-slate-900">
            Scan Handwritten or Printed Attendance Sheet
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Capture a photo with your camera or upload a JPG/PNG sheet. Detected
            roll numbers and names will be previewed for quick confirmation.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            disabled={isScanning}
            onClick={() => uploadInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            Upload Attendance Photo
          </button>

          <button
            type="button"
            disabled={isScanning}
            onClick={() => cameraInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-slate-800 bg-white hover:bg-slate-100 border border-slate-200 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
          >
            <Camera className="w-4 h-4" aria-hidden="true" />
            Capture with Camera
          </button>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 px-4 py-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-xl"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          <div className="flex-1">{error}</div>
        </div>
      )}

      {/* Confirmation Banner */}
      {confirmedBanner && (
        <div
          role="status"
          className="flex items-center gap-2 px-4 py-3 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl"
        >
          <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{confirmedBanner}</span>
        </div>
      )}

      {/* Preview + Scan Results */}
      {previewUrl && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Uploaded Sheet Preview */}
          <div className="lg:col-span-4 border border-slate-200 rounded-xl overflow-hidden bg-white">
            <div className="px-3.5 py-2.5 border-b border-slate-200 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">
                Uploaded Sheet
              </span>
              <div className="flex items-center gap-1">
                {imagePayload && (
                  <button
                    type="button"
                    disabled={isScanning}
                    onClick={() => runOcrScan(imagePayload)}
                    aria-label="Rescan photo"
                    className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md disabled:opacity-40"
                    title="Re-run OCR scan"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  disabled={isScanning}
                  onClick={handleReset}
                  aria-label="Remove photo"
                  className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md disabled:opacity-40"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="bg-slate-100 flex items-center justify-center p-2">
              <img
                src={previewUrl}
                alt="Uploaded attendance sheet preview"
                className="max-h-72 w-auto object-contain rounded"
              />
            </div>
          </div>

          {/* OCR Extracted Matches Confirmation */}
          <div className="lg:col-span-8 border border-slate-200 rounded-xl bg-white overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-slate-900">
                  OCR Confirmation Preview
                </h4>
                {summary && (
                  <p className="text-xs text-slate-500 mt-0.5">{summary}</p>
                )}
              </div>

              {matchedItems.length > 0 && !isScanning && (
                <div className="flex items-center gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => setAllSelected(true)}
                    className="font-medium text-slate-600 hover:text-slate-900"
                  >
                    Select all
                  </button>
                  <button
                    type="button"
                    onClick={() => setAllSelected(false)}
                    className="font-medium text-slate-600 hover:text-slate-900"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>

            {isScanning ? (
              <div className="px-6 py-12 flex flex-col items-center justify-center text-center gap-3">
                <Loader2
                  className="w-6 h-6 text-slate-700 animate-spin"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    Reading attendance sheet...
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Detecting roll numbers and matching student names (1–{maxStudents})
                  </p>
                </div>
              </div>
            ) : matchedItems.length === 0 && unmatchedItems.length === 0 ? (
              <div className="px-6 py-10 text-center text-xs text-slate-500">
                No roll numbers or student names were detected in this image.
                Try a well-lit, sharper photo of the sheet.
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {matchedItems.length > 0 && (
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {matchedItems.map((item) => (
                      <label
                        key={item.id}
                        className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-slate-50 cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <input
                            type="checkbox"
                            checked={Boolean(item.selected)}
                            onChange={() => toggleItem(item.id)}
                            className="w-4 h-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
                          />
                          <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 w-12 shrink-0">
                            #{item.rollNo}
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm text-slate-900 truncate">
                              {item.rosterName || item.detectedName || 'Roll number match'}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">
                              Read as “{item.rawText}”
                              {item.matchReason === 'name'
                                ? ' · Matched via Roster'
                                : ''}
                            </p>
                          </div>
                        </div>

                        <span className="text-[11px] font-medium text-slate-500 capitalize shrink-0">
                          {item.confidence}
                        </span>
                      </label>
                    ))}
                  </div>
                )}

                {unmatchedItems.length > 0 && (
                  <div className="px-4 py-3 bg-amber-50/70 space-y-1">
                    <p className="text-xs font-semibold text-amber-900">
                      Unmatched entries ({unmatchedItems.length})
                    </p>
                    <p className="text-xs text-amber-800">
                      {unmatchedItems.map((u) => u.rawText).join(' · ')}
                    </p>
                  </div>
                )}

                {matchedItems.length > 0 && (
                  <div className="px-4 py-3.5 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-slate-600 tabular-nums">
                      {selectedRolls.length} of {matchedItems.length} selected to
                      mark Present
                    </span>
                    <button
                      type="button"
                      disabled={selectedRolls.length === 0}
                      onClick={handleConfirm}
                      className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[42px] text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2"
                    >
                      <Check className="w-4 h-4" aria-hidden="true" />
                      Confirm &amp; Mark Present ({selectedRolls.length})
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
