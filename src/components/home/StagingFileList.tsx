import { ArrowDown, ArrowUp, Disc, Trash2, X } from 'lucide-react';
import { useState, type MouseEvent } from 'react';
import { formatBytes } from '../../lib/format';

interface StagingFileListProps {
  files: File[];
  onReorder: (from: number, to: number) => void;
  onRemove: (idx: number) => void;
  onClear: () => void;
  onChooseAction: (e: MouseEvent<HTMLButtonElement>) => void;
}

export function StagingFileList({
  files,
  onReorder,
  onRemove,
  onClear,
  onChooseAction,
}: StagingFileListProps) {
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  if (files.length === 0) return null;

  return (
    <div className="nb-card-flat p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="font-semibold text-sm text-[var(--ink)]">Batch Queue</h3>
          <span className="nb-badge tabular-nums">{files.length}</span>
          <span className="text-xs text-[var(--ink-3)] hidden sm:inline">
            Drag or <kbd className="nb-badge font-mono-code">Alt+↑/↓</kbd> to reorder
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onClear} className="nb-btn text-xs">
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
          <button type="button" onClick={onChooseAction} className="nb-btn nb-btn-primary text-xs">
            <Disc className="w-3.5 h-3.5" />
            <span>Choose Action</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {files.map((file, idx) => (
          <div
            key={`${file.name}-${file.size}-${idx}`}
            tabIndex={0}
            draggable
            onDragStart={() => setDragIdx(idx)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (dragIdx !== null && dragIdx !== idx) onReorder(dragIdx, idx);
              setDragIdx(null);
            }}
            onKeyDown={(e) => {
              if (e.altKey && e.key === 'ArrowUp') {
                e.preventDefault();
                onReorder(idx, Math.max(0, idx - 1));
              } else if (e.altKey && e.key === 'ArrowDown') {
                e.preventDefault();
                onReorder(idx, Math.min(files.length - 1, idx + 1));
              } else if (e.key === 'Delete' || e.key === 'Backspace') {
                e.preventDefault();
                onRemove(idx);
              }
            }}
            className="rounded-xl border border-[var(--line)] hover:border-[var(--line-mid)] p-2.5 bg-[var(--glass-bg-subtle)] flex items-center justify-between gap-2 cursor-grab focus-visible:ring-2 focus-visible:ring-[var(--focus)] outline-none transition-colors"
          >
            <div className="min-w-0 flex items-center gap-2">
              <span className="nb-badge tabular-nums">{idx + 1}</span>
              <div className="min-w-0">
                <div className="text-xs font-medium truncate text-[var(--ink)]">{file.name}</div>
                <div className="text-[11px] text-[var(--ink-3)] tabular-nums">{formatBytes(file.size)}</div>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => onReorder(idx, idx - 1)}
                className="p-1 rounded hover:bg-[var(--hover)] disabled:opacity-35"
                aria-label="Move up"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={idx === files.length - 1}
                onClick={() => onReorder(idx, idx + 1)}
                className="p-1 rounded hover:bg-[var(--hover)] disabled:opacity-35"
                aria-label="Move down"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onRemove(idx)}
                className="p-1 rounded hover:bg-[var(--hover)] text-[var(--danger)]"
                aria-label="Remove file"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
