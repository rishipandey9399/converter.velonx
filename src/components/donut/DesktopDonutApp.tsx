import { Lock, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { canEncodeAvif } from '../../engine/adapters/image.adapter';
import { findConversionPath } from '../../engine/graph';
import { runBatchConversion } from '../../engine/pipeline';
import { FORMAT_META } from '../../engine/registry';
import type { ConversionOptions, DonutSlice, FormatCategory, FormatId } from '../../engine/types';
import { usePreferences } from '../../hooks/usePreferences';
import { getDesktopBridge } from '../../lib/desktop';
import { detectFileFormat } from '../../lib/magic-bytes';
import { CropBeforeConvertModal } from './CropBeforeConvertModal';
import { DonutWheel } from './DonutWheel';

interface TrackedFile {
  file: File;
  originalPath: string;
}

export function DesktopDonutApp() {
  const { prefs } = usePreferences();
  const bridge = getDesktopBridge();

  const [trackedFiles, setTrackedFiles] = useState<TrackedFile[]>([]);
  const [side, setSide] = useState<'front' | 'back'>('front');
  const [category, setCategory] = useState<FormatCategory | 'universal'>('universal');
  const [sourceFormat, setSourceFormat] = useState<FormatId | 'unknown'>('unknown');
  const [hoveredSliceId, setHoveredSliceId] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [statusLabel, setStatusLabel] = useState('Waiting for file...');
  const [errorMsg, setErrorMsg] = useState('');
  const [cropMode, setCropMode] = useState(false);
  const [aesPrompt, setAesPrompt] = useState<{ slice: DonutSlice } | null>(null);
  const [aesPassphrase, setAesPassphrase] = useState('');

  const profile = prefs.donutProfiles[category] ?? prefs.donutProfiles.universal;

  useEffect(() => {
    document.documentElement.classList.add('desktop-donut-mode');
    document.body.classList.add('desktop-donut-mode');
    return () => {
      document.documentElement.classList.remove('desktop-donut-mode');
      document.body.classList.remove('desktop-donut-mode');
    };
  }, []);

  const closeOverlay = useCallback(() => {
    bridge?.closeDonutWindow();
  }, [bridge]);

  useEffect(() => {
    if (!bridge) return;
    const unsub = bridge.onOpenDonutFiles(async (paths) => {
      if (!paths.length) return;
      setErrorMsg('');
      setProgress(null);
      setCropMode(false);
      setAesPrompt(null);
      setSide('front');
      setStatusLabel(`Loading ${paths.length} file(s)...`);

      try {
        const loaded: TrackedFile[] = [];
        for (const p of paths) {
          const payload = await bridge.readApprovedFile(p);
          const fileBytes = new Uint8Array(payload.bytes);
          const f = new File([fileBytes], payload.name, {
            type: payload.mime || 'application/octet-stream',
          });
          loaded.push({ file: f, originalPath: payload.path });
        }
        const detected = await detectFileFormat(loaded[0].file);
        const fmt = detected.format;
        const cat: FormatCategory | 'universal' = fmt !== 'unknown' ? FORMAT_META[fmt].category : 'universal';
        setTrackedFiles(loaded);
        setSourceFormat(fmt);
        setCategory(cat);
        setStatusLabel(`${loaded.length} file${loaded.length === 1 ? '' : 's'}`);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to read selected Explorer file(s).');
      }
    });
    bridge.notifyDonutReady();
    return unsub;
  }, [bridge]);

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

  const executeSlice = useCallback(
    async (slice: DonutSlice, extraOptions?: ConversionOptions) => {
      if (!bridge || trackedFiles.length === 0) return;

      if (slice.action === 'crop') {
        setCropMode(true);
        return;
      }

      if (slice.action === 'aes-encrypt' && !extraOptions?.aesPassword) {
        setAesPassphrase('');
        setAesPrompt({ slice });
        return;
      }

      const preset = slice.presetId ? prefs.presets.find((p) => p.id === slice.presetId) : undefined;
      const options: ConversionOptions = {
        ...(preset?.options ?? {}),
        ...(extraOptions ?? {}),
        presetName: preset?.name,
      };

      setProgress(0.08);
      setErrorMsg('');
      setStatusLabel(`Converting to ${slice.label}...`);

      try {
        const rawFiles = trackedFiles.map((t) => t.file);
        const res = await runBatchConversion(
          rawFiles,
          { targetFormat: slice.targetFormat, action: slice.action },
          options,
          (p, label) => {
            setProgress(p);
            setStatusLabel(label);
          },
        );

        const savedNames: string[] = [];
        let lastFolder = '';

        // Save outputs directly beside original file(s) in the same Windows Explorer folder
        if (res.artifacts.length === trackedFiles.length) {
          for (let i = 0; i < res.artifacts.length; i++) {
            const art = res.artifacts[i];
            const bytes = new Uint8Array(await art.blob.arrayBuffer());
            const saved = await bridge.saveBesideOriginal(trackedFiles[i].originalPath, art.filename, bytes);
            savedNames.push(saved.filename);
            lastFolder = saved.folderPath;
          }
        } else {
          const anchorPath = trackedFiles[0].originalPath;
          for (const art of res.artifacts) {
            const bytes = new Uint8Array(await art.blob.arrayBuffer());
            const saved = await bridge.saveBesideOriginal(anchorPath, art.filename, bytes);
            savedNames.push(saved.filename);
            lastFolder = saved.folderPath;
          }
        }

        bridge.notify(
          `Saved ${savedNames.length} file${savedNames.length === 1 ? '' : 's'}`,
          `${savedNames[0]}${savedNames.length > 1 ? ` (+${savedNames.length - 1} more)` : ''} in ${lastFolder}`,
        );
        closeOverlay();
      } catch (err) {
        setProgress(null);
        setErrorMsg(err instanceof Error ? err.message : 'Conversion failed.');
      }
    },
    [bridge, trackedFiles, prefs.presets, closeOverlay],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (cropMode || aesPrompt) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closeOverlay();
      } else if (e.key === 'Tab') {
        e.preventDefault();
        setSide((s) => (s === 'front' ? 'back' : 'front'));
      } else if (progress === null && /^[1-8]$/.test(e.key)) {
        const idx = Number(e.key) - 1;
        const activeList = side === 'front' ? profile.front : profile.back;
        const target = activeList[idx];
        if (target && trackedFiles.length > 0 && !disabledSlices.has(target.id)) {
          e.preventDefault();
          void executeSlice(target);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cropMode, aesPrompt, progress, side, profile, trackedFiles, disabledSlices, executeSlice, closeOverlay]);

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

  if (!bridge) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--paper)] text-[var(--ink)]">
        <div className="nb-card p-6 max-w-sm text-center space-y-2">
          <div className="font-semibold text-sm">Desktop Donut Bridge Inactive</div>
          <p className="text-xs text-[var(--ink-3)]">
            This cursor overlay route is launched by the Windows Converter desktop app when converting files from File Explorer.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className="w-screen h-screen flex flex-col items-center justify-center relative overflow-hidden bg-transparent"
      onWheel={(e) => {
        if (progress === null && Math.abs(e.deltaY) > 4) {
          setSide((s) => (s === 'front' ? 'back' : 'front'));
        }
      }}
    >
      <div className="relative lg-donut-pop">
        {progress === null && (
          <button
            type="button"
            onClick={closeOverlay}
            aria-label="Close Explorer Donut"
            className="lg-surface-strong w-8 h-8 rounded-full flex items-center justify-center absolute -top-2 -right-2 z-20 text-[var(--ink)] hover:scale-105 cursor-pointer transition-transform"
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
                : statusLabel
          }
          subStatus={
            disabledHoverMsg
              ? disabledHoverMsg
              : routeHint
                ? routeHint
                : hoveredSlice?.sublabel || 'Saves beside original'
          }
          fileCount={trackedFiles.length || 1}
          categoryLabel={sourceFormat !== 'unknown' ? sourceFormat.toUpperCase() : profile.category}
          onHoverSlice={setHoveredSliceId}
          onFlip={() => setSide((s) => (s === 'front' ? 'back' : 'front'))}
          onSelectSlice={(slice) => void executeSlice(slice)}
        />
      </div>

      {errorMsg && (
        <div className="mt-2 px-3 py-1.5 rounded-lg border border-[var(--danger)] bg-[var(--surface)] text-[11px] text-[var(--danger)] max-w-[340px] truncate shadow-md">
          {errorMsg}
        </div>
      )}

      {cropMode && (
        <CropBeforeConvertModal
          files={trackedFiles.map((t) => t.file)}
          onClose={() => {
            setCropMode(false);
            closeOverlay();
          }}
          onSaveFile={async (blob, filename, idx) => {
            const bytes = new Uint8Array(await blob.arrayBuffer());
            await bridge.saveBesideOriginal(trackedFiles[idx].originalPath, filename, bytes);
          }}
          onComplete={(msg) => {
            bridge.notify('Crop Complete', `${msg} (saved beside original)`);
            closeOverlay();
          }}
        />
      )}

      {aesPrompt && (
        <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-md flex items-center justify-center p-4">
          <form
            className="lg-surface-strong rounded-[22px] w-full max-w-xs p-4 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!aesPassphrase) return;
              const pending = aesPrompt;
              const pwd = aesPassphrase;
              setAesPrompt(null);
              setAesPassphrase('');
              void executeSlice(pending.slice, { aesPassword: pwd });
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span className="font-semibold text-xs">AES-256 Encrypt</span>
              </div>
              <button type="button" onClick={() => setAesPrompt(null)} aria-label="Cancel">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <input
              id="desktop-donut-aes-pass"
              name="desktopAesPassphrase"
              type="password"
              autoComplete="new-password"
              autoFocus
              required
              value={aesPassphrase}
              onChange={(e) => setAesPassphrase(e.target.value)}
              placeholder="Enter passphrase..."
              aria-label="Encryption passphrase"
              className="nb-input w-full text-xs"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAesPrompt(null)} className="nb-btn text-xs py-1">
                Cancel
              </button>
              <button type="submit" disabled={!aesPassphrase} className="nb-btn nb-btn-primary text-xs py-1">
                Encrypt &amp; Save
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
