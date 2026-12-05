import { ArrowRight, Download, ExternalLink, FileBox, Trash2 } from 'lucide-react';
import { downloadBlob, formatBytes, formatDelta } from '../../lib/format';
import type { RecentConversionRecord } from '../../lib/storage';

interface RecentConversionsProps {
  records: RecentConversionRecord[];
  onClear: () => void;
  onOpenInTool: (record: RecentConversionRecord) => void;
}

export function RecentConversions({ records, onClear, onOpenInTool }: RecentConversionsProps) {
  if (records.length === 0) return null;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="font-semibold text-sm text-[var(--ink)]">Recent Conversions</h2>
          <span className="nb-badge tabular-nums">{records.length}</span>
          <span className="text-[11px] text-[var(--ink-3)]">Session only · No DB</span>
        </div>
        <button type="button" onClick={onClear} className="inline-flex items-center gap-1 text-xs text-[var(--ink-3)] hover:text-[var(--ink)] cursor-pointer">
          <Trash2 className="w-3.5 h-3.5" />
          <span>Clear</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {records.slice(0, 9).map((rec) => {
          const delta = formatDelta(rec.sourceBytes, rec.targetBytes);
          const isSmaller = rec.targetBytes <= rec.sourceBytes;
          return (
            <div key={rec.id} className="nb-card-flat p-3.5 flex flex-col justify-between gap-3">
              <div className="flex items-start gap-2.5">
                {rec.thumbnailDataUrl ? (
                  <img
                    src={rec.thumbnailDataUrl}
                    alt={rec.targetName}
                    className="w-10 h-10 object-cover rounded-lg border border-[var(--line)] shrink-0 bg-[var(--glass-bg-subtle)]"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-lg border border-[var(--line)] bg-[var(--glass-bg-subtle)] flex items-center justify-center shrink-0">
                    <FileBox className="w-4 h-4 text-[var(--ink-3)]" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-xs truncate text-[var(--ink)]" title={rec.targetName}>
                    {rec.targetName}
                  </div>
                  <div className="flex items-center gap-1 mt-1.5 flex-wrap text-[11px] text-[var(--ink-3)] tabular-nums">
                    <span className="nb-badge text-[10px] uppercase">{rec.sourceFormat}</span>
                    <ArrowRight className="w-3 h-3" />
                    <span
                      className="nb-badge text-[10px] uppercase"
                      style={{
                        borderColor: 'color-mix(in srgb, var(--accent) 45%, var(--glass-border))',
                        background: 'color-mix(in srgb, var(--accent) 16%, var(--glass-bg-subtle))',
                        color: 'var(--ink)',
                      }}
                    >
                      {rec.targetFormat}
                    </span>
                    <span className={isSmaller ? 'text-[var(--success)] font-medium' : ''}>
                      {formatBytes(rec.targetBytes)} ({delta})
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--line)]">
                <button
                  type="button"
                  onClick={() => downloadBlob(rec.blob, rec.targetName)}
                  className="lg-pill px-2.5 py-1 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink)] hover:bg-[var(--glass-bg-strong)] cursor-pointer transition-all"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Save</span>
                </button>
                {rec.suggestedToolId && (
                  <button
                    type="button"
                    onClick={() => onOpenInTool(rec)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ink-2)] hover:text-[var(--ink)] cursor-pointer transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open in Tool</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
