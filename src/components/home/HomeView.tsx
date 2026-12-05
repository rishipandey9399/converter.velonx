import {
  ArrowUpRight,
  Clock,
  Disc,
  FolderOpen,
  MonitorDown,
  Search,
  Sliders,
  Star,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState, type MouseEvent } from 'react';
import { usePreferences } from '../../hooks/usePreferences';
import { CATEGORY_ICONS, getCategoryIcon, getCategoryLabel } from '../../lib/category-icons';
import { isDesktopApp } from '../../lib/desktop';
import type { RecentConversionRecord } from '../../lib/storage';
import { TOOLS } from '../../tools/registry';
import { TOOL_CATEGORIES, type ToolCategory } from '../../types/tool';
import { UploadConvertPill } from '../common/UploadConvertPill';
import type { ConversionFeedbackState, DonutTriggerRequest } from '../donut/DonutOverlay';
import { RecentConversions } from './RecentConversions';
import { StagingFileList } from './StagingFileList';
import { WatchFolderPanel } from './WatchFolderPanel';

interface HomeViewProps {
  stagedFiles: File[];
  onStageFiles: (files: File[]) => void;
  onReorderStaged: (from: number, to: number) => void;
  onRemoveStaged: (idx: number) => void;
  onClearStaged: () => void;
  onTriggerDonut: (req: DonutTriggerRequest) => void;
  onQuickConvertIntent?: (from: string, to: string) => void;
  conversionFeedback?: ConversionFeedbackState;
  recentConversions: RecentConversionRecord[];
  onClearRecentConversions: () => void;
  onOpenRecentInTool: (rec: RecentConversionRecord) => void;
  onSelectTool: (toolId: string) => void;
  onOpenDonutEditor: () => void;
  onOpenPresets: () => void;
  onOpenWindowsApp?: () => void;
  showWatchFolder: boolean;
  onToggleWatchFolder: () => void;
}

const POPULAR_IDS = [
  'image-converter',
  'pdf-merge',
  'pdf-split',
  'media-converter',
  'json-formatter',
  'csv-json',
  'hash-generator',
  'qr-generator',
];

const QUICK_ROUTES = [
  { label: 'PNG → WebP', from: 'png', to: 'webp' },
  { label: 'JPG → PDF', from: 'jpg', to: 'pdf' },
  { label: 'SVG → ICO', from: 'svg', to: 'ico' },
  { label: 'CSV → JSON', from: 'csv', to: 'json' },
  { label: 'MP4 → GIF', from: 'mp4', to: 'gif' },
] as const;

export function HomeView({
  stagedFiles,
  onStageFiles,
  onReorderStaged,
  onRemoveStaged,
  onClearStaged,
  onTriggerDonut,
  onQuickConvertIntent,
  conversionFeedback,
  recentConversions,
  onClearRecentConversions,
  onOpenRecentInTool,
  onSelectTool,
  onOpenDonutEditor,
  onOpenPresets,
  onOpenWindowsApp,
  showWatchFolder,
  onToggleWatchFolder,
}: HomeViewProps) {
  const { prefs, toggleFavorite, setCollectDroppedInList, setAutoZipBatch } = usePreferences();
  const [selectedTab, setSelectedTab] = useState<'popular' | 'all' | ToolCategory>('popular');
  const [filterQuery, setFilterQuery] = useState('');

  // Support Ctrl+V / Cmd+V clipboard paste directly on Home
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      const items = Array.from(e.clipboardData?.items ?? []);
      const pastedFiles: File[] = [];
      for (const item of items) {
        if (item.kind === 'file') {
          const f = item.getAsFile();
          if (f) pastedFiles.push(f);
        }
      }
      if (pastedFiles.length > 0) {
        e.preventDefault();
        if (prefs.collectDroppedInList) {
          onStageFiles(pastedFiles);
        } else {
          onTriggerDonut({
            files: pastedFiles,
            x: window.innerWidth / 2,
            y: window.innerHeight / 2,
          });
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [prefs.collectDroppedInList, onStageFiles, onTriggerDonut]);

  const handlePickedFiles = (files: File[], x: number, y: number) => {
    if (files.length === 0) return;
    if (prefs.collectDroppedInList) {
      onStageFiles(files);
    } else {
      onTriggerDonut({ files, x, y });
    }
  };

  const openChooseAction = (e: MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    onTriggerDonut({
      files: stagedFiles,
      x: rect.left + rect.width / 2,
      y: Math.max(200, rect.top - 40),
    });
  };

  const categoryCounts = useMemo(() => {
    const counts: Record<ToolCategory, number> = {
      images: 0,
      pdf: 0,
      media: 0,
      developer: 0,
      data: 0,
      text: 0,
      design: 0,
      security: 0,
      files: 0,
      utilities: 0,
    };
    for (const tool of TOOLS) {
      counts[tool.category] += 1;
    }
    return counts;
  }, []);

  const recentTools = useMemo(
    () =>
      Array.from(new Set(prefs.recentToolIds))
        .map((id) => TOOLS.find((t) => t.id === id))
        .filter((t): t is NonNullable<typeof t> => Boolean(t))
        .slice(0, 5),
    [prefs.recentToolIds],
  );

  const visibleTools = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    if (q) {
      return TOOLS.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.summary.toLowerCase().includes(q) ||
          t.keywords.some((k) => k.includes(q)),
      );
    }
    if (selectedTab === 'popular') {
      const merged = [...prefs.favorites, ...POPULAR_IDS];
      const unique = Array.from(new Set(merged));
      return unique
        .map((id) => TOOLS.find((t) => t.id === id))
        .filter((t): t is NonNullable<typeof t> => Boolean(t))
        .slice(0, 9);
    }
    if (selectedTab === 'all') return TOOLS;
    return TOOLS.filter((t) => t.category === selectedTab);
  }, [filterQuery, selectedTab, prefs.favorites]);

  return (
    <div className="max-w-5xl mx-auto space-y-7 pt-1 sm:pt-3 pb-16">
      {/* Command Studio Hero Card */}
      <section className="rounded-[28px] lg-surface-strong p-5 sm:p-7 space-y-5 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full blur-3xl opacity-35"
          style={{ background: 'var(--accent)' }}
        />

        <div className="relative flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[var(--ink)]">
              Convert files in one drop.
            </h1>
            <p className="text-sm text-[var(--ink-2)] max-w-xl">
              Drop anywhere for the radial Donut menu, or paste with{' '}
              <kbd className="nb-badge font-mono-code">Ctrl+V</kbd>.
            </p>
          </div>

          <div className="lg-pill px-3 py-1.5 inline-flex items-center gap-2 text-[11px] font-medium text-[var(--ink-2)] self-start shrink-0">
            <span className="w-2 h-2 rounded-full bg-[var(--success)]" />
            <span>100% Local · Zero Uploads</span>
          </div>
        </div>

        {/* Recessed Glass Drop Stage */}
        <div className="relative rounded-[20px] border border-dashed border-[var(--line-mid)] bg-[var(--glass-bg-subtle)] px-4 py-7 sm:py-9 flex flex-col items-center justify-center gap-5">
          <UploadConvertPill
            inputId="home-file-picker"
            inputName="home-file-picker"
            idleLabel="Drop file to upload"
            subtitle="Images, PDF, Audio & Video, Data, Documents, Subtitles, and Archives"
            phase={conversionFeedback?.phase}
            progress={conversionFeedback?.progress}
            sourceBadge={conversionFeedback?.sourceBadge}
            targetBadge={conversionFeedback?.targetBadge}
            statusLabel={conversionFeedback?.label}
            onFiles={(list, origin) => handlePickedFiles(list, origin.x, origin.y)}
          />

          {/* Quick Convert Routes Row */}
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <span className="hidden sm:inline text-[11px] font-medium text-[var(--ink-3)] mr-1">
              Quick:
            </span>
            {QUICK_ROUTES.map((route) => (
              <button
                key={route.label}
                type="button"
                onClick={() => onQuickConvertIntent?.(route.from, route.to)}
                className="lg-pill px-2.5 py-1 text-[11px] font-medium text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--glass-bg-strong)] cursor-pointer transition-all inline-flex items-center gap-1"
              >
                <span>{route.label}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => onSelectTool('pdf-merge')}
              className="lg-pill px-2.5 py-1 text-[11px] font-medium text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--glass-bg-strong)] cursor-pointer transition-all inline-flex items-center gap-1"
            >
              <span>PDF Merge</span>
            </button>
          </div>
        </div>

        {/* Unified Bottom Utility Dock */}
        <div className="relative pt-4 border-t border-[var(--line)] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              role="switch"
              aria-checked={prefs.collectDroppedInList}
              onClick={() => setCollectDroppedInList(!prefs.collectDroppedInList)}
              className="lg-pill px-3 py-1.5 inline-flex items-center gap-2 text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--glass-bg-strong)] cursor-pointer transition-all"
            >
              <span
                className={`w-7 h-4 rounded-full p-0.5 transition-colors flex items-center ${
                  prefs.collectDroppedInList ? 'bg-[var(--accent)] justify-end' : 'bg-[var(--line-mid)] justify-start'
                }`}
              >
                <span className="w-3 h-3 rounded-full bg-white shadow-sm" />
              </span>
              <span className="font-medium">Batch Queue</span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={prefs.autoZipBatch}
              onClick={() => setAutoZipBatch(!prefs.autoZipBatch)}
              className="lg-pill px-3 py-1.5 inline-flex items-center gap-2 text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--glass-bg-strong)] cursor-pointer transition-all"
            >
              <span
                className={`w-7 h-4 rounded-full p-0.5 transition-colors flex items-center ${
                  prefs.autoZipBatch ? 'bg-[var(--accent)] justify-end' : 'bg-[var(--line-mid)] justify-start'
                }`}
              >
                <span className="w-3 h-3 rounded-full bg-white shadow-sm" />
              </span>
              <span className="font-medium">Auto-ZIP</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenDonutEditor}
              className="lg-pill inline-flex items-center gap-1.5 px-3 py-1.5 hover:bg-[var(--glass-bg-strong)] text-[var(--ink-2)] hover:text-[var(--ink)] cursor-pointer transition-all"
            >
              <Disc className="w-3.5 h-3.5" />
              <span>Donut Slices</span>
            </button>
            <button
              type="button"
              onClick={onOpenPresets}
              className="lg-pill inline-flex items-center gap-1.5 px-3 py-1.5 hover:bg-[var(--glass-bg-strong)] text-[var(--ink-2)] hover:text-[var(--ink)] cursor-pointer transition-all"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Presets ({prefs.presets.length})</span>
            </button>
            <button
              type="button"
              onClick={onToggleWatchFolder}
              aria-expanded={showWatchFolder}
              className={`lg-pill inline-flex items-center gap-1.5 px-3 py-1.5 cursor-pointer transition-all ${
                showWatchFolder
                  ? 'bg-[var(--glass-bg-strong)] text-[var(--accent)] font-medium'
                  : 'hover:bg-[var(--glass-bg-strong)] text-[var(--ink-2)] hover:text-[var(--ink)]'
              }`}
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>Watch Folder</span>
            </button>
            {!isDesktopApp() && onOpenWindowsApp && (
              <button
                type="button"
                onClick={onOpenWindowsApp}
                className="lg-pill inline-flex items-center gap-1.5 px-3 py-1.5 hover:bg-[var(--glass-bg-strong)] text-[var(--ink-2)] hover:text-[var(--ink)] cursor-pointer transition-all"
              >
                <MonitorDown className="w-3.5 h-3.5" />
                <span>Windows App</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Progressive Disclosure: Staged Batch Queue */}
      <StagingFileList
        files={stagedFiles}
        onReorder={onReorderStaged}
        onRemove={onRemoveStaged}
        onClear={onClearStaged}
        onChooseAction={openChooseAction}
      />

      {/* Progressive Disclosure: Watch Folder */}
      {showWatchFolder && <WatchFolderPanel />}

      {/* Progressive Disclosure: Session Recent Conversions */}
      <RecentConversions
        records={recentConversions}
        onClear={onClearRecentConversions}
        onOpenInTool={onOpenRecentInTool}
      />

      {/* Recently Used Tools Strip */}
      {recentTools.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--ink-3)]">
            <Clock className="w-3.5 h-3.5" />
            <h2>Recently Used</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {recentTools.map((tool) => {
              const Icon = getCategoryIcon(tool.category);
              return (
                <button
                  key={`recent-${tool.id}`}
                  type="button"
                  data-cat={tool.category}
                  onClick={() => onSelectTool(tool.id)}
                  className="lg-pill px-3 py-1.5 inline-flex items-center gap-2 text-xs font-medium text-[var(--ink)] hover:bg-[var(--glass-bg-strong)] cursor-pointer transition-all"
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--cat)' }} />
                  <span>{tool.title}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Redesigned 35-Tool Directory */}
      <section className="pt-4 border-t border-[var(--line)] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-semibold text-[var(--ink)]">Tools</h2>
            <span className="nb-badge tabular-nums">
              {visibleTools.length} of {TOOLS.length}
            </span>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[var(--ink-3)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="home-tool-filter"
              name="toolFilter"
              type="search"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="Filter 35 tools..."
              aria-label="Filter tools"
              className="nb-input w-full pl-8 pr-8 py-1.5 text-xs"
            />
            {filterQuery && (
              <button
                type="button"
                onClick={() => setFilterQuery('')}
                aria-label="Clear filter"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-[var(--ink-3)] hover:text-[var(--ink)] hover:bg-[var(--hover)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Rail */}
        {!filterQuery.trim() && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar sm:flex-wrap sm:overflow-visible">
            <button
              type="button"
              onClick={() => setSelectedTab('popular')}
              className={`px-3 py-1.5 rounded-full text-xs shrink-0 cursor-pointer transition-all ${
                selectedTab === 'popular'
                  ? 'nb-btn-primary'
                  : 'lg-pill text-[var(--ink-2)] hover:bg-[var(--glass-bg-strong)] hover:text-[var(--ink)]'
              }`}
            >
              Popular
            </button>
            <button
              type="button"
              onClick={() => setSelectedTab('all')}
              className={`px-3 py-1.5 rounded-full text-xs shrink-0 cursor-pointer transition-all ${
                selectedTab === 'all'
                  ? 'nb-btn-primary'
                  : 'lg-pill text-[var(--ink-2)] hover:bg-[var(--glass-bg-strong)] hover:text-[var(--ink)]'
              }`}
            >
              All ({TOOLS.length})
            </button>
            {TOOL_CATEGORIES.map((cat) => {
              const Icon = CATEGORY_ICONS[cat.id];
              const isSelected = selectedTab === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  data-cat={cat.id}
                  onClick={() => setSelectedTab(cat.id)}
                  className={`px-3 py-1.5 rounded-full text-xs shrink-0 inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                    isSelected
                      ? 'nb-btn-primary'
                      : 'lg-pill text-[var(--ink-2)] hover:bg-[var(--glass-bg-strong)] hover:text-[var(--ink)]'
                  }`}
                >
                  <Icon
                    className="w-3.5 h-3.5 shrink-0"
                    style={isSelected ? undefined : { color: 'var(--cat)' }}
                  />
                  <span>{cat.label}</span>
                  <span className="opacity-70 tabular-nums">{categoryCounts[cat.id]}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Scannable Liquid Glass Tool Cards */}
        {visibleTools.length === 0 ? (
          <div className="nb-card-flat p-8 text-center text-xs text-[var(--ink-3)]">
            No tools match &quot;{filterQuery}&quot;. Try clearing the filter or press{' '}
            <kbd className="nb-badge font-mono-code">Ctrl+K</kbd>.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {visibleTools.map((tool) => {
              const Icon = getCategoryIcon(tool.category);
              const isFav = prefs.favorites.includes(tool.id);
              return (
                <div
                  key={tool.id}
                  data-cat={tool.category}
                  className="relative group rounded-[18px] nb-card-flat lg-tool-card transition-all"
                >
                  <button
                    type="button"
                    onClick={() => onSelectTool(tool.id)}
                    className="w-full h-full p-4 text-left cursor-pointer flex flex-col justify-between gap-3 rounded-[18px]"
                  >
                    <div>
                      <div className="flex items-center gap-3 pr-7">
                        <div
                          className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border border-[var(--glass-border)]"
                          style={{
                            background: 'color-mix(in srgb, var(--cat) 14%, var(--glass-bg-subtle))',
                            color: 'var(--cat)',
                          }}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-[13.5px] text-[var(--ink)] truncate">
                            {tool.title}
                          </div>
                          <div className="text-[11px] text-[var(--ink-3)] truncate">
                            {getCategoryLabel(tool.category)}
                            {tool.acceptsFiles ? ' · File tool' : ''}
                          </div>
                        </div>
                      </div>
                      <p className="text-xs text-[var(--ink-3)] line-clamp-2 leading-relaxed mt-2.5">
                        {tool.summary}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[var(--line-soft)] text-[11px] text-[var(--ink-3)]">
                      <span>{tool.acceptsFiles ? 'Drop or open' : 'Instant utility'}</span>
                      <span className="inline-flex items-center gap-1 font-medium text-[var(--ink-2)] group-hover:text-[var(--accent)] transition-colors">
                        <span>Open</span>
                        <ArrowUpRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleFavorite(tool.id)}
                    aria-label={isFav ? `Unpin ${tool.title}` : `Pin ${tool.title}`}
                    aria-pressed={isFav}
                    title={isFav ? 'Unpin tool' : 'Pin tool'}
                    className={`absolute top-3 right-3 w-7 h-7 rounded-full flex items-center justify-center cursor-pointer transition-all hover:bg-[var(--hover)] ${
                      isFav
                        ? 'opacity-100'
                        : 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100'
                    }`}
                  >
                    <Star
                      className={`w-3.5 h-3.5 ${
                        isFav
                          ? 'fill-[var(--yellow)] text-[var(--ink)]'
                          : 'text-[var(--ink-3)] hover:text-[var(--ink)]'
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
