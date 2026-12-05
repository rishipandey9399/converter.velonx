import { CheckCircle2, Lock, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { canEncodeAvif } from '../../engine/adapters/image.adapter';
import { findConversionPath } from '../../engine/graph';
import { runBatchConversion } from '../../engine/pipeline';
import { FORMAT_META } from '../../engine/registry';
import type { ConversionOptions, DonutSlice, FormatCategory, FormatId } from '../../engine/types';
import { usePreferences } from '../../hooks/usePreferences';
import { downloadBlob, formatBytes, formatDelta } from '../../lib/format';
import { detectFileFormat, detectFormatFromMimeOrName } from '../../lib/magic-bytes';
import { CropBeforeConvertModal } from './CropBeforeConvertModal';
import { DonutWheel } from './DonutWheel';

export interface ConversionFeedbackState {
  phase: 'idle' | 'converting' | 'done';
  progress: number;
  sourceBadge?: string;
  targetBadge?: string;
  label?: string;
}

export interface DonutTriggerRequest {
  files: File[];
  x: number;
  y: number;
}

interface DonutOverlayProps {
  manualTrigger: DonutTriggerRequest | null;
  disableGlobalDrag?: boolean;
  onClearManualTrigger: () => void;
  onConversionFinished?: () => void;
  onConversionStatusChange?: (status: ConversionFeedbackState) => void;
  onStageFiles?: (files: File[]) => void;
}

function clampPos(x: number, y: number) {
  const half = 180;
  const maxX = Math.max(half, window.innerWidth - half);
  const maxY = Math.max(half, window.innerHeight - half - 24);
  return {
    x: Math.min(maxX, Math.max(half, x)),
    y: Math.min(maxY, Math.max(half, y)),
  };
}

export function DonutOverlay({
  manualTrigger,
  disableGlobalDrag = false,
  onClearManualTrigger,
  onConversionFinished,
  onConversionStatusChange,
  onStageFiles,
}: DonutOverlayProps) {
  const { prefs } = usePreferences();

  const [visible, setVisible] = useState(false);
  const [isDragMode, setIsDragMode] = useState(false);
  const [pos, setPos] = useState({ x: 320, y: 320 });
  const [side, setSide] = useState<'front' | 'back'>('front');
  const [category, setCategory] = useState<FormatCategory | 'universal'>('universal');
  const [sourceFormat, setSourceFormat] = useState<FormatId | 'unknown'>('unknown');
  const [files, setFiles] = useState<File[]>([]);
  const [hoveredSliceId, setHoveredSliceId] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [statusLabel, setStatusLabel] = useState('');
  const [toast, setToast] = useState<{ title: string; detail: string; isError?: boolean } | null>(null);
  const [cropFiles, setCropFiles] = useState<File[] | null>(null);
  const [aesPrompt, setAesPrompt] = useState<{ slice: DonutSlice; files: File[] } | null>(null);
  const [aesPassphrase, setAesPassphrase] = useState('');

  const dragCounter = useRef(0);
  const suppressGlobalRef = useRef(false);
  const statusResetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (statusResetTimerRef.current !== null) {
        window.clearTimeout(statusResetTimerRef.current);
      }
    };
  }, []);

  const profile = prefs.donutProfiles[category] ?? prefs.donutProfiles.universal;

  const showToast = useCallback((title: string, detail: string, isError = false) => {
    setToast({ title, detail, isError });
    setTimeout(() => {
      setToast((cur) => (cur?.title === title ? null : cur));
    }, isError ? 9000 : 4200);
  }, []);

  const closeDonut = useCallback(() => {
    setVisible(false);
    setIsDragMode(false);
    setHoveredSliceId(null);
    setProgress(null);
    setStatusLabel('');
    setFiles([]);
    onClearManualTrigger();
  }, [onClearManualTrigger]);

  // Open from manual trigger (e.g. Home DropZone or Staging List "Choose Action")
  useEffect(() => {
    if (!manualTrigger || manualTrigger.files.length === 0) return;
    let cancelled = false;
    (async () => {
      const first = manualTrigger.files[0];
      const detected = await detectFileFormat(first);
      if (cancelled) return;
      const fmt = detected.format;
      const cat: FormatCategory | 'universal' = fmt !== 'unknown' ? FORMAT_META[fmt].category : 'universal';
      setFiles(manualTrigger.files);
      setSourceFormat(fmt);
      setCategory(cat);
      setSide('front');
      setPos(clampPos(manualTrigger.x, manualTrigger.y));
      setIsDragMode(false);
      setProgress(null);
      setVisible(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [manualTrigger]);

  const executeSlice = useCallback(
    async (slice: DonutSlice, droppedFiles: File[], extraOptions?: ConversionOptions) => {
      if (droppedFiles.length === 0) return;

      if (slice.action === 'crop') {
        setVisible(false);
        setCropFiles(droppedFiles);
        return;
      }

      if (slice.action === 'aes-encrypt' && !extraOptions?.aesPassword) {
        setVisible(false);
        setIsDragMode(false);
        setAesPassphrase('');
        setAesPrompt({ slice, files: droppedFiles });
        return;
      }

      const preset = slice.presetId ? prefs.presets.find((p) => p.id === slice.presetId) : undefined;
      const options: ConversionOptions = {
        ...(preset?.options ?? {}),
        ...(extraOptions ?? {}),
        presetName: preset?.name,
      };

      const srcBadge =
        sourceFormat !== 'unknown' ? sourceFormat.toUpperCase().slice(0, 6) : 'FILE';
      const tgtBadge = (slice.targetFormat?.toUpperCase() || slice.label.toUpperCase()).slice(0, 6);

      if (statusResetTimerRef.current !== null) {
        window.clearTimeout(statusResetTimerRef.current);
        statusResetTimerRef.current = null;
      }

      setIsDragMode(false);
      setProgress(0.08);
      setStatusLabel(`Running ${slice.label}...`);
      onConversionStatusChange?.({
        phase: 'converting',
        progress: 0.08,
        sourceBadge: srcBadge,
        targetBadge: tgtBadge,
        label: `Converting to ${slice.label}...`,
      });

      try {
        const res = await runBatchConversion(
          droppedFiles,
          { targetFormat: slice.targetFormat, action: slice.action },
          options,
          (p, label) => {
            setProgress(p);
            setStatusLabel(label);
            onConversionStatusChange?.({
              phase: 'converting',
              progress: p,
              sourceBadge: srcBadge,
              targetBadge: tgtBadge,
              label,
            });
          },
        );

        if (res.bundledZip && prefs.autoZipBatch) {
          downloadBlob(res.bundledZip.blob, res.bundledZip.filename);
        } else {
          res.artifacts.forEach((a) => downloadBlob(a.blob, a.filename));
        }

        const delta = formatDelta(res.totalSourceBytes, res.totalOutputBytes);
        showToast(
          `Converted to ${slice.label}`,
          `${res.artifacts.length} file(s) · ${formatBytes(res.totalOutputBytes)} (${delta})`,
        );
        onConversionStatusChange?.({
          phase: 'done',
          progress: 1,
          sourceBadge: srcBadge,
          targetBadge: tgtBadge,
          label: 'Converted',
        });
        statusResetTimerRef.current = window.setTimeout(() => {
          onConversionStatusChange?.({ phase: 'idle', progress: 0 });
          statusResetTimerRef.current = null;
        }, 2400);
        onConversionFinished?.();
        closeDonut();
      } catch (err) {
        onConversionStatusChange?.({ phase: 'idle', progress: 0 });
        showToast('Conversion failed', err instanceof Error ? err.message : 'Unknown error', true);
        closeDonut();
      }
    },
    [
      prefs.presets,
      prefs.autoZipBatch,
      sourceFormat,
      showToast,
      onConversionFinished,
      onConversionStatusChange,
      closeDonut,
    ],
  );

  // Global drag-and-drop listeners (Filee cursor-following Donut!)
  useEffect(() => {
    if (disableGlobalDrag) return;
    const onDragEnter = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      dragCounter.current += 1;
      if (dragCounter.current === 1 && !suppressGlobalRef.current) {
        const items = Array.from(e.dataTransfer.items ?? []).filter((i) => i.kind === 'file');
        const firstMime = items[0]?.type ?? '';
        const guess = detectFormatFromMimeOrName(firstMime);
        const cat: FormatCategory | 'universal' = guess !== 'unknown' ? FORMAT_META[guess].category : 'universal';
        setSourceFormat(guess);
        setCategory(cat);
        setSide('front');
        setPos(clampPos(e.clientX, e.clientY));
        setIsDragMode(true);
        setVisible(true);
      }
    };

    const onDragOver = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      if (!visible || !isDragMode) return;
      // Check if cursor is over a slice
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const sliceEl = el?.closest('[data-slice-id]') as HTMLElement | null;
      if (sliceEl) {
        setHoveredSliceId(sliceEl.dataset.sliceId ?? null);
      } else {
        setHoveredSliceId(null);
      }
    };

    const onDragLeave = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      dragCounter.current = Math.max(0, dragCounter.current - 1);
      if (dragCounter.current === 0 && isDragMode) {
        setVisible(false);
        setIsDragMode(false);
        setHoveredSliceId(null);
      }
    };

    const onDrop = async (e: DragEvent) => {
      if (!e.dataTransfer?.files.length) return;
      e.preventDefault();
      dragCounter.current = 0;

      const dropped = Array.from(e.dataTransfer.files);
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const sliceEl = el?.closest('[data-slice-id]') as HTMLElement | null;
      const sliceId = sliceEl?.dataset.sliceId;

      if (sliceId && visible) {
        const activeList = side === 'front' ? profile.front : profile.back;
        const found = activeList.find((s) => s.id === sliceId);
        if (found) {
          setFiles(dropped);
          await executeSlice(found, dropped);
          return;
        }
      }

      // If staging list mode is on and dropped on page outside Donut slice, stage into list
      if (prefs.collectDroppedInList && !sliceId && onStageFiles) {
        setVisible(false);
        setIsDragMode(false);
        onStageFiles(dropped);
        return;
      }

      // Otherwise open locked Donut at drop position with exact magic-byte detection
      const detected = await detectFileFormat(dropped[0]);
      const fmt = detected.format;
      const cat: FormatCategory | 'universal' = fmt !== 'unknown' ? FORMAT_META[fmt].category : 'universal';
      setFiles(dropped);
      setSourceFormat(fmt);
      setCategory(cat);
      setSide('front');
      setPos(clampPos(e.clientX, e.clientY));
      setIsDragMode(false);
      setVisible(true);
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [disableGlobalDrag, visible, isDragMode, side, profile, prefs.collectDroppedInList, onStageFiles, executeSlice]);

  const disabledSlices = useMemo(() => {
    const map = new Map<string, string>();
    const activeList = side === 'front' ? profile.front : profile.back;
    const avifOk = canEncodeAvif();

    for (const slice of activeList) {
      if (slice.targetFormat === 'avif' && !avifOk) {
        map.set(slice.id, 'Browser cannot encode AVIF natively');
        continue;
      }
      if (slice.targetFormat && sourceFormat !== 'unknown') {
        const route = findConversionPath(sourceFormat, slice.targetFormat);
        if (!route) {
          map.set(slice.id, `No route from ${sourceFormat.toUpperCase()} to ${slice.targetFormat.toUpperCase()}`);
          continue;
        }
      }
      if (slice.action && sourceFormat !== 'unknown') {
        const cat = FORMAT_META[sourceFormat].category;
        if ((slice.action === 'crop' || slice.action === 'resize' || slice.action === 'grayscale') && cat !== 'image') {
          map.set(slice.id, 'Images only');
        } else if ((slice.action === 'pdf-merge' || slice.action === 'pdf-split' || slice.action === 'pdf-rotate') && sourceFormat !== 'pdf') {
          map.set(slice.id, 'PDFs only');
        } else if (slice.action === 'archive-extract' && !['zip', 'cbz', 'gz'].includes(sourceFormat)) {
          map.set(slice.id, 'ZIP, CBZ, or GZ only');
        } else if (slice.action === 'compress' && cat !== 'image' && sourceFormat !== 'pdf') {
          map.set(slice.id, 'Images or PDFs only');
        }
      }
    }
    return map;
  }, [side, profile, sourceFormat]);

  // Keyboard shortcuts while Donut is open: Esc, Tab, 1-8
  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeDonut();
      } else if (e.key === 'Tab') {
        e.preventDefault();
        setSide((s) => (s === 'front' ? 'back' : 'front'));
      } else if (!isDragMode && progress === null && /^[1-8]$/.test(e.key)) {
        const idx = Number(e.key) - 1;
        const activeList = side === 'front' ? profile.front : profile.back;
        const target = activeList[idx];
        if (target && files.length > 0 && !disabledSlices.has(target.id)) {
          e.preventDefault();
          void executeSlice(target, files);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, isDragMode, progress, side, profile, files, disabledSlices, executeSlice, closeDonut]);

  const hoveredSlice = useMemo(() => {
    const activeList = side === 'front' ? profile.front : profile.back;
    return activeList.find((s) => s.id === hoveredSliceId) ?? null;
  }, [side, profile, hoveredSliceId]);

  const disabledHoverMsg = hoveredSlice ? disabledSlices.get(hoveredSlice.id) : undefined;

  const routeHint = useMemo(() => {
    if (!hoveredSlice?.targetFormat || sourceFormat === 'unknown') return null;
    const route = findConversionPath(sourceFormat, hoveredSlice.targetFormat);
    if (!route) return null;
    return route.formats.map((f) => f.toUpperCase()).join(' → ');
  }, [hoveredSlice, sourceFormat]);

  return (
    <>
      {visible && (
        <div
          className="fixed inset-0 z-40 pointer-events-none"
          onWheel={(e) => {
            if (progress === null && Math.abs(e.deltaY) > 4) {
              setSide((s) => (s === 'front' ? 'back' : 'front'));
            }
          }}
        >
          {/* Click-outside frosted veil when locked (non-drag mode) */}
          {!isDragMode && progress === null && (
            <div
              className="fixed inset-0 bg-black/15 backdrop-blur-[3px] pointer-events-auto"
              onClick={closeDonut}
            />
          )}

          <div
            style={{ left: pos.x, top: pos.y }}
            className="fixed -translate-x-1/2 -translate-y-1/2 pointer-events-auto lg-donut-pop"
          >
            {!isDragMode && progress === null && (
              <button
                type="button"
                onClick={closeDonut}
                aria-label="Close donut menu"
                className="lg-surface-strong w-8 h-8 rounded-full flex items-center justify-center absolute -top-2 -right-2 z-10 text-[var(--ink)] hover:scale-105 cursor-pointer transition-transform"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            <DonutWheel
              profile={profile}
              side={side}
              hoveredSliceId={hoveredSliceId}
              disabledSlices={disabledSlices}
              progress={progress}
              statusLabel={
                progress !== null
                  ? statusLabel
                  : hoveredSlice
                    ? hoveredSlice.label
                    : files.length > 0
                      ? `${files.length} file${files.length === 1 ? '' : 's'}`
                      : 'Drop on slice'
              }
              subStatus={
                disabledHoverMsg
                  ? disabledHoverMsg
                  : routeHint
                    ? routeHint
                    : hoveredSlice?.sublabel || (isDragMode ? 'Drop anywhere to detect' : 'Click slice or 1–8')
              }
              fileCount={files.length || 1}
              categoryLabel={sourceFormat !== 'unknown' ? sourceFormat.toUpperCase() : profile.category}
              isDragMode={isDragMode}
              onHoverSlice={setHoveredSliceId}
              onFlip={() => setSide((s) => (s === 'front' ? 'back' : 'front'))}
              onSelectSlice={(slice) => {
                if (files.length > 0) void executeSlice(slice, files);
              }}
            />
          </div>
        </div>
      )}

      {cropFiles && (
        <CropBeforeConvertModal
          files={cropFiles}
          onClose={() => setCropFiles(null)}
          onComplete={(msg) => {
            showToast('Crop Complete', msg);
            onConversionFinished?.();
          }}
        />
      )}

      {aesPrompt && (
        <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-md flex items-center justify-center p-4">
          <form
            className="lg-surface-strong rounded-[24px] w-full max-w-sm p-5 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const pwd = aesPassphrase;
              const pending = aesPrompt;
              if (!pwd) return;
              setAesPrompt(null);
              setAesPassphrase('');
              void executeSlice(pending.slice, pending.files, { aesPassword: pwd });
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[var(--accent)]" />
                <h2 className="font-semibold text-sm">AES-256-GCM Encrypt</h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAesPrompt(null);
                  setAesPassphrase('');
                }}
                className="p-1 rounded hover:bg-[var(--hover)]"
                aria-label="Cancel encryption"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[var(--ink-3)]">
              Enter a passphrase to encrypt {aesPrompt.files.length} file(s) locally using PBKDF2 (600k iterations) + AES-256-GCM.
            </p>
            <input
              id="donut-aes-passphrase"
              name="aesPassphrase"
              type="password"
              autoComplete="new-password"
              autoFocus
              required
              minLength={1}
              value={aesPassphrase}
              onChange={(e) => setAesPassphrase(e.target.value)}
              placeholder="Enter passphrase..."
              aria-label="Encryption passphrase"
              className="nb-input w-full text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setAesPrompt(null);
                  setAesPassphrase('');
                }}
                className="nb-btn text-xs"
              >
                Cancel
              </button>
              <button type="submit" disabled={!aesPassphrase} className="nb-btn nb-btn-primary text-xs">
                Encrypt &amp; Download
              </button>
            </div>
          </form>
        </div>
      )}

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 rounded-[18px] lg-surface-strong p-3.5 max-w-sm flex items-start gap-2.5 border ${
            toast.isError
              ? 'border-[var(--danger)] text-[var(--ink)]'
              : 'border-[var(--glass-border)] text-[var(--ink)]'
          }`}
        >
          <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${toast.isError ? 'text-[var(--danger)]' : 'text-[var(--success)]'}`} />
          <div className="min-w-0 flex-1">
            <div className="font-semibold text-xs">{toast.title}</div>
            <div className="text-xs text-[var(--ink-3)] mt-0.5 break-words">{toast.detail}</div>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="p-0.5 text-[var(--ink-3)] hover:text-[var(--ink)]"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </>
  );
}
