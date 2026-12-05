import { UploadCloud } from 'lucide-react';
import { useEffect, useId, useRef, useState, type DragEvent } from 'react';

export type UploadConvertPhase = 'idle' | 'converting' | 'done';

interface UploadConvertPillProps {
  inputId?: string;
  inputName?: string;
  onFiles: (files: File[], origin: { x: number; y: number }) => void;
  accept?: string;
  multiple?: boolean;
  phase?: UploadConvertPhase;
  progress?: number;
  sourceBadge?: string;
  targetBadge?: string;
  idleLabel?: string;
  statusLabel?: string;
  subtitle?: string;
  compact?: boolean;
}

function getFileExtBadge(file: File): string {
  const parts = file.name.split('.');
  if (parts.length > 1) {
    const ext = parts[parts.length - 1].toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    if (ext) return ext;
  }
  return 'FILE';
}

export function UploadConvertPill({
  inputId,
  inputName = 'uploadConvertInput',
  onFiles,
  accept,
  multiple = true,
  phase = 'idle',
  progress = 0,
  sourceBadge,
  targetBadge,
  idleLabel = 'Drop file to upload',
  statusLabel,
  subtitle,
  compact = false,
}: UploadConvertPillProps) {
  const autoId = useId();
  const resolvedInputId = inputId ?? autoId;
  const inputRef = useRef<HTMLInputElement>(null);
  const capsuleRef = useRef<HTMLDivElement>(null);
  const tuckTimerRef = useRef<number | null>(null);

  const [isDragOver, setIsDragOver] = useState(false);
  const [droppedBadge, setDroppedBadge] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (tuckTimerRef.current !== null) {
        window.clearTimeout(tuckTimerRef.current);
      }
    };
  }, []);

  const triggerDropImpulse = (files: File[]) => {
    const badge = files[0] ? getFileExtBadge(files[0]) : 'FILE';
    setDroppedBadge(files.length > 1 ? `${files.length}× ${badge}` : badge);
    if (tuckTimerRef.current !== null) {
      window.clearTimeout(tuckTimerRef.current);
    }
    tuckTimerRef.current = window.setTimeout(() => {
      setDroppedBadge(null);
      tuckTimerRef.current = null;
    }, 650);
  };

  const getCapsuleOrigin = () => {
    const rect = capsuleRef.current?.getBoundingClientRect();
    if (rect) {
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    }
    return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  };

  const visualState =
    phase !== 'idle'
      ? phase
      : droppedBadge
        ? 'tuck'
        : isDragOver
          ? 'dragover'
          : 'idle';

  const activeSourceBadge = sourceBadge || droppedBadge;
  const displayLabel =
    phase === 'converting'
      ? statusLabel || `Converting ${Math.round(progress * 100)}%...`
      : phase === 'done'
        ? statusLabel || 'Converted'
        : isDragOver
          ? 'Release to stage file'
          : droppedBadge
            ? 'Loaded locally'
            : idleLabel;

  const clampedProgress = phase === 'done' ? 1 : phase === 'converting' ? Math.max(0.06, Math.min(1, progress)) : 0;

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    const list = Array.from(e.dataTransfer.files);
    if (list.length > 0) {
      triggerDropImpulse(list);
      onFiles(multiple ? list : [list[0]], getCapsuleOrigin());
    }
  };

  return (
    <div className="flex flex-col items-center gap-2.5 w-full">
      <div
        role="button"
        tabIndex={0}
        aria-label={displayLabel}
        data-state={visualState}
        data-compact={compact ? 'true' : 'false'}
        className="uc-stage cursor-pointer select-none"
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={handleDrop}
      >
        <input
          ref={inputRef}
          id={resolvedInputId}
          name={inputName}
          type="file"
          accept={accept}
          multiple={multiple}
          className="hidden"
          onChange={(e) => {
            const list = Array.from(e.target.files ?? []);
            if (list.length > 0) {
              triggerDropImpulse(list);
              onFiles(list, getCapsuleOrigin());
            }
            e.target.value = '';
          }}
        />

        {/* Clean Split Liquid Glass Capsule (no confusing phantom PDF behind idle state) */}
        <div ref={capsuleRef} className="uc-capsule">
          <div className="uc-icon-well" aria-hidden="true">
            {phase === 'converting' ? (
              <svg className="w-5 h-5 uc-spinner" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.22" strokeWidth="2.4" />
                <path
                  d="M21 12a9 9 0 0 0-9-9"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              </svg>
            ) : phase === 'done' ? (
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none">
                <path
                  className="uc-check-path"
                  d="M5.5 12.5L10 17L18.5 7.5"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            ) : (
              <UploadCloud className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
            )}
          </div>

          <div className="uc-label-well">
            <div
              className="uc-progress-fill"
              style={{
                transform: `scaleX(${clampedProgress})`,
                opacity: phase === 'idle' ? 0 : 1,
              }}
            />
            {(phase === 'converting' || (phase === 'idle' && droppedBadge)) && activeSourceBadge && (
              <span className="uc-live-chip">{activeSourceBadge}</span>
            )}
            <span className="uc-label-text">{displayLabel}</span>
            {phase === 'done' && targetBadge && (
              <span className="uc-result-pill">
                {sourceBadge && sourceBadge !== targetBadge ? `${sourceBadge} → ${targetBadge}` : targetBadge}
              </span>
            )}
          </div>
        </div>
      </div>

      {subtitle && (
        <div className="text-xs text-[var(--ink-3)] text-center max-w-md px-2">{subtitle}</div>
      )}
    </div>
  );
}
