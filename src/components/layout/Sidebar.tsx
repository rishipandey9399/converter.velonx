import { ChevronDown, ChevronRight, Clock, Compass, Disc, Home, Star, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { usePreferences } from '../../hooks/usePreferences';
import { CATEGORY_ICONS, getCategoryIcon } from '../../lib/category-icons';
import { isDesktopApp } from '../../lib/desktop';
import { TOOLS } from '../../tools/registry';
import { TOOL_CATEGORIES } from '../../types/tool';

interface SidebarProps {
  activeToolId: string | null;
  onSelectTool: (id: string) => void;
  onGoHome: () => void;
  onOpenDonutEditor?: () => void;
  onGoLanding?: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  activeToolId,
  onSelectTool,
  onGoHome,
  onOpenDonutEditor,
  onGoLanding,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const { prefs } = usePreferences();
  const activeTool = activeToolId ? TOOLS.find((t) => t.id === activeToolId) : null;
  const desktopMode = isDesktopApp();

  // Progressive disclosure: categories start collapsed except the currently active tool's category
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (activeTool) {
      setExpanded((prev) => ({ ...prev, [activeTool.category]: true }));
    }
  }, [activeTool]);

  const toggleCat = (id: string) => setExpanded((c) => ({ ...c, [id]: !c[id] }));

  const pinnedTools = useMemo(
    () =>
      prefs.favorites
        .map((id) => TOOLS.find((t) => t.id === id))
        .filter((t): t is NonNullable<typeof t> => Boolean(t)),
    [prefs.favorites],
  );

  const recentTools = useMemo(
    () =>
      Array.from(new Set(prefs.recentToolIds))
        .map((id) => TOOLS.find((t) => t.id === id))
        .filter((t): t is NonNullable<typeof t> => Boolean(t))
        .slice(0, 4),
    [prefs.recentToolIds],
  );

  const navContent = (
    <div className="flex flex-col h-full lg-surface-strong rounded-[22px] overflow-hidden">
      <div className="px-4 py-3 border-b border-[var(--line)] flex items-center justify-between lg:hidden">
        <span className="font-semibold text-sm">Menu</span>
        <button
          type="button"
          onClick={onCloseMobile}
          className="p-1.5 rounded-full hover:bg-[var(--hover)]"
          aria-label="Close menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3 space-y-4 overflow-y-auto flex-1">
        <button
          type="button"
          onClick={() => {
            onGoHome();
            onCloseMobile();
          }}
          className={`relative w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] cursor-pointer transition-all ${
            activeToolId === null
              ? 'lg-surface text-[var(--ink)] font-semibold'
              : 'border border-transparent text-[var(--ink-2)] hover:bg-[var(--hover)]'
          }`}
        >
          {activeToolId === null && (
            <span
              aria-hidden="true"
              className="absolute left-1 top-2 bottom-2 w-1 rounded-full bg-[var(--accent)]"
            />
          )}
          <Home
            className={`w-4 h-4 shrink-0 ${activeToolId === null ? 'text-[var(--accent)]' : 'text-[var(--ink-3)]'}`}
          />
          <span className="truncate">Universal Converter</span>
        </button>

        {pinnedTools.length > 0 && (
          <div className="space-y-1">
            <div className="px-2.5 py-1 text-[11px] font-medium text-[var(--ink-3)] flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Star className="w-3 h-3 fill-[var(--yellow)] text-[var(--ink-3)]" />
                <span>Pinned</span>
              </span>
              <span className="nb-badge tabular-nums text-[10px]">{pinnedTools.length}</span>
            </div>
            <div className="space-y-0.5">
              {pinnedTools.map((tool) => {
                const Icon = getCategoryIcon(tool.category);
                const isActive = activeToolId === tool.id;
                return (
                  <button
                    key={`fav-${tool.id}`}
                    type="button"
                    data-cat={tool.category}
                    onClick={() => {
                      onSelectTool(tool.id);
                      onCloseMobile();
                    }}
                    className={`relative w-full text-left px-3 py-1.5 rounded-xl text-[13px] flex items-center gap-2 cursor-pointer transition-all ${
                      isActive
                        ? 'lg-surface text-[var(--ink)] font-semibold'
                        : 'border border-transparent hover:bg-[var(--hover)] text-[var(--ink-2)]'
                    }`}
                  >
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute left-1 top-1.5 bottom-1.5 w-1 rounded-full bg-[var(--accent)]"
                      />
                    )}
                    <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--cat)' }} />
                    <span className="truncate">{tool.title}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {recentTools.length > 0 && (
          <div className="space-y-1">
            <div className="px-2.5 py-1 text-[11px] font-medium text-[var(--ink-3)] flex items-center gap-1.5">
              <Clock className="w-3 h-3" />
              <span>Recent</span>
            </div>
            <div className="space-y-0.5">
              {recentTools.map((tool) => {
                const Icon = getCategoryIcon(tool.category);
                const isActive = activeToolId === tool.id;
                return (
                  <button
                    key={`rec-${tool.id}`}
                    type="button"
                    data-cat={tool.category}
                    onClick={() => {
                      onSelectTool(tool.id);
                      onCloseMobile();
                    }}
                    className={`relative w-full text-left px-3 py-1.5 rounded-xl text-[13px] flex items-center gap-2 cursor-pointer transition-all ${
                      isActive
                        ? 'lg-surface text-[var(--ink)] font-semibold'
                        : 'border border-transparent hover:bg-[var(--hover)] text-[var(--ink-2)]'
                    }`}
                  >
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute left-1 top-1.5 bottom-1.5 w-1 rounded-full bg-[var(--accent)]"
                      />
                    )}
                    <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--cat)' }} />
                    <span className="truncate">{tool.title}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="space-y-0.5">
          <div className="px-2.5 py-1 text-[11px] font-medium text-[var(--ink-3)]">Categories</div>
          {TOOL_CATEGORIES.map((cat) => {
            const catTools = TOOLS.filter((t) => t.category === cat.id);
            const isOpen = Boolean(expanded[cat.id]);
            const CatIcon = CATEGORY_ICONS[cat.id];
            return (
              <div key={cat.id} data-cat={cat.id}>
                <button
                  type="button"
                  onClick={() => toggleCat(cat.id)}
                  aria-expanded={isOpen}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[13px] text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--hover)] cursor-pointer transition-colors"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <CatIcon className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--cat)' }} />
                    <span className="truncate">{cat.label}</span>
                  </span>
                  <span className="flex items-center gap-1 text-[11px] text-[var(--ink-4)] tabular-nums shrink-0">
                    <span className="px-1.5 py-0.5 rounded-full bg-[var(--glass-bg-subtle)] text-[10px]">
                      {catTools.length}
                    </span>
                    {isOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                  </span>
                </button>
                {isOpen && (
                  <div className="pl-5 pr-1 py-0.5 space-y-0.5">
                    {catTools.map((tool) => {
                      const isActive = activeToolId === tool.id;
                      return (
                        <button
                          key={tool.id}
                          type="button"
                          onClick={() => {
                            onSelectTool(tool.id);
                            onCloseMobile();
                          }}
                          className={`w-full text-left px-3 py-1.5 rounded-xl text-xs flex items-center justify-between gap-2 cursor-pointer transition-all ${
                            isActive
                              ? 'lg-surface text-[var(--ink)] font-semibold'
                              : 'border border-transparent hover:bg-[var(--hover)] text-[var(--ink-2)]'
                          }`}
                        >
                          <span className="truncate">{tool.title}</span>
                          {isActive && (
                            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Grounded Privacy & Quick Actions Footer */}
      <div className="p-3 border-t border-[var(--line)] bg-[var(--glass-bg-subtle)] space-y-2 shrink-0">
        <div className="flex items-center justify-between text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-medium text-[var(--ink-2)]">
            <span className="w-2 h-2 rounded-full bg-[var(--success)]" />
            <span>100% Local</span>
          </span>
          <span className="nb-badge font-mono-code text-[10px]">Zero DB</span>
        </div>

        {(onOpenDonutEditor || (!desktopMode && onGoLanding)) && (
          <div className={`grid gap-1.5 ${!desktopMode && onGoLanding && onOpenDonutEditor ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {onOpenDonutEditor && (
              <button
                type="button"
                onClick={() => {
                  onOpenDonutEditor();
                  onCloseMobile();
                }}
                className="lg-pill px-2.5 py-1.5 text-[11px] font-medium text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--glass-bg-strong)] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all"
              >
                <Disc className="w-3.5 h-3.5" />
                <span>Donut</span>
              </button>
            )}
            {!desktopMode && onGoLanding && (
              <button
                type="button"
                onClick={() => {
                  onGoLanding();
                  onCloseMobile();
                }}
                className="lg-pill px-2.5 py-1.5 text-[11px] font-medium text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--glass-bg-strong)] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all"
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Overview</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside
        style={{ width: 'var(--sidebar-width)' }}
        className="hidden lg:block shrink-0 h-[calc(100vh-var(--header-height))] sticky top-[var(--header-height)] p-3 pr-0"
      >
        {navContent}
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex p-2.5 gap-2">
          <div style={{ width: 'var(--sidebar-width)' }} className="h-full">
            {navContent}
          </div>
          <div className="flex-1 bg-black/25 backdrop-blur-sm rounded-2xl" onClick={onCloseMobile} />
        </div>
      )}
    </>
  );
}
