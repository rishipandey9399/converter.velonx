import { ArrowLeft, Search, Star } from 'lucide-react';
import type { ReactNode } from 'react';
import { usePreferences } from '../../hooks/usePreferences';
import { getCategoryIcon, getCategoryLabel } from '../../lib/category-icons';
import type { ToolDefinition } from '../../types/tool';

interface ToolShellProps {
  tool: ToolDefinition;
  onBackHome: () => void;
  onOpenSearch?: () => void;
  children: ReactNode;
}

export function ToolShell({ tool, onBackHome, onOpenSearch, children }: ToolShellProps) {
  const { prefs, toggleFavorite } = usePreferences();
  const isFav = prefs.favorites.includes(tool.id);
  const Icon = getCategoryIcon(tool.category);

  return (
    <div data-cat={tool.category} className="max-w-5xl mx-auto space-y-6 pb-14">
      <div className="lg-surface-strong rounded-[24px] px-5 py-4 sm:px-6 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div
            className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border border-[var(--glass-border)] mt-0.5"
            style={{
              background: 'color-mix(in srgb, var(--cat) 15%, var(--glass-bg-subtle))',
              color: 'var(--cat)',
            }}
          >
            <Icon className="w-5 h-5" />
          </div>

          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 text-xs text-[var(--ink-3)] flex-wrap">
              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex items-center gap-1 hover:text-[var(--ink)] cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Converter</span>
              </button>
              <span>/</span>
              <span className="inline-flex items-center gap-1.5 text-[var(--ink-2)]">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--cat)]" />
                <span>{getCategoryLabel(tool.category)}</span>
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--ink)]">
              {tool.title}
            </h1>
            <p className="text-sm text-[var(--ink-2)] max-w-2xl">{tool.summary}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
          {onOpenSearch && (
            <button
              type="button"
              onClick={onOpenSearch}
              className="lg-pill px-3 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--glass-bg-strong)] cursor-pointer transition-all"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Switch</span>
              <kbd className="nb-badge font-mono-code text-[10px]">⌘K</kbd>
            </button>
          )}
          <button
            type="button"
            onClick={() => toggleFavorite(tool.id)}
            aria-pressed={isFav}
            style={
              isFav
                ? {
                    borderColor: 'color-mix(in srgb, var(--accent) 55%, var(--glass-border))',
                    background: 'color-mix(in srgb, var(--accent) 14%, var(--glass-bg-subtle))',
                  }
                : undefined
            }
            className="nb-btn text-xs"
          >
            <Star
              className={`w-3.5 h-3.5 ${
                isFav ? 'fill-[var(--yellow)] text-[var(--ink)]' : 'text-[var(--ink-3)]'
              }`}
            />
            <span>{isFav ? 'Pinned' : 'Pin'}</span>
          </button>
        </div>
      </div>

      <div className="space-y-4">{children}</div>
    </div>
  );
}
