import { ArrowRight, Search, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { findConversionPath } from '../../engine/graph';
import { FORMAT_META } from '../../engine/registry';
import { parseConversionIntent, searchTools } from '../../lib/search';
import { TOOLS } from '../../tools/registry';

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
  onSelectTool: (toolId: string) => void;
  onQuickConvertIntent: (from: string, to: string) => void;
}

export function SearchModal({
  open,
  onClose,
  onSelectTool,
  onQuickConvertIntent,
}: SearchModalProps) {
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setCursor(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const intent = useMemo(() => parseConversionIntent(query), [query]);
  const intentRoute = useMemo(() => {
    if (!intent) return null;
    return findConversionPath(intent.from, intent.to);
  }, [intent]);

  const matchedTools = useMemo(() => searchTools(TOOLS, query).slice(0, 12), [query]);

  const totalItems = (intentRoute ? 1 : 0) + matchedTools.length;

  const activateIndex = (idx: number) => {
    if (intentRoute && idx === 0) {
      onQuickConvertIntent(intent!.from, intent!.to);
      onClose();
      return;
    }
    const toolIdx = intentRoute ? idx - 1 : idx;
    const tool = matchedTools[toolIdx];
    if (tool) {
      onSelectTool(tool.id);
      onClose();
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-md flex items-start justify-center pt-16 p-4" onClick={onClose}>
      <div
        className="w-full max-w-xl rounded-[24px] lg-surface-strong overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3.5 border-b border-[var(--line)] bg-transparent">
          <Search className="w-4 h-4 text-[var(--ink-3)] shrink-0" />
          <input
            ref={inputRef}
            id="quick-search-input"
            name="quickSearch"
            type="text"
            aria-label="Search tools or conversion routes"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setCursor(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setCursor((c) => (totalItems ? (c + 1) % totalItems : 0));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setCursor((c) => (totalItems ? (c - 1 + totalItems) % totalItems : 0));
              } else if (e.key === 'Enter' && totalItems > 0) {
                e.preventDefault();
                activateIndex(cursor);
              }
            }}
            placeholder='Search tools or type a conversion like "svg to ico"...'
            className="flex-1 bg-transparent outline-none text-sm text-[var(--ink)] placeholder:text-[var(--ink-3)]"
          />
          <button type="button" onClick={onClose} className="p-1.5 rounded-full hover:bg-[var(--hover)] text-[var(--ink-3)]" aria-label="Close search">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-[var(--line)]">
          {intentRoute && intent && (
            <button
              type="button"
              onClick={() => activateIndex(0)}
              className={`w-full px-4 py-3 text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                cursor === 0 ? 'bg-[var(--accent)] text-[var(--accent-fg)]' : 'bg-[var(--surface-2)] hover:bg-[var(--hover)]'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-4 h-4 shrink-0" />
                <div>
                  <div className="font-medium text-sm">{intent.label}</div>
                  <div className="text-xs opacity-80">
                    Route: {intentRoute.formats.map((f) => FORMAT_META[f].label).join(' → ')} · Click to pick a file
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          )}

          {matchedTools.map((tool, i) => {
            const idx = (intentRoute ? 1 : 0) + i;
            const active = cursor === idx;
            return (
              <button
                key={tool.id}
                type="button"
                data-cat={tool.category}
                onClick={() => activateIndex(idx)}
                className={`w-full px-4 py-2.5 text-left flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                  active ? 'bg-[var(--surface-2)]' : 'hover:bg-[var(--hover)]'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-medium text-sm text-[var(--ink)] truncate">{tool.title}</div>
                  <div className="text-xs text-[var(--ink-3)] truncate">{tool.summary}</div>
                </div>
                <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--ink-3)] capitalize shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--cat)]" />
                  <span>{tool.category}</span>
                </span>
              </button>
            );
          })}

          {totalItems === 0 && (
            <div className="p-8 text-center text-xs text-[var(--ink-3)]">
              No matching tools or conversion routes for &quot;{query}&quot;.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
