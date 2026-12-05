import {
  Disc,
  FolderOpen,
  Menu,
  MonitorDown,
  Moon,
  Search,
  Sliders,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { usePreferences } from '../../hooks/usePreferences';
import { getDesktopBridge, type ExplorerIntegrationStatus } from '../../lib/desktop';
import type { ToolCategory } from '../../types/tool';
import { ConverterLogo } from '../common/ConverterLogo';

interface HeaderProps {
  activeTool?: { title: string; category: ToolCategory } | null;
  onGoHome: () => void;
  onGoLanding?: () => void;
  onOpenSearch: () => void;
  onOpenDonutEditor: () => void;
  onOpenPresets: () => void;
  onOpenWatchFolder?: () => void;
  onOpenWindowsApp?: () => void;
  onToggleMobileMenu: () => void;
}

const ACCENT_SWATCHES = ['#ff8a3d', '#e8681a', '#ff5f56', '#34c759', '#f5b932', '#af52de', '#1c1c1e'];

export function Header({
  activeTool,
  onGoHome,
  onGoLanding,
  onOpenSearch,
  onOpenDonutEditor,
  onOpenPresets,
  onOpenWatchFolder,
  onOpenWindowsApp,
  onToggleMobileMenu,
}: HeaderProps) {
  const { prefs, toggleTheme, setAccent, setDonutOpacity } = usePreferences();
  const [showSettings, setShowSettings] = useState(false);
  const [explorerStatus, setExplorerStatus] = useState<ExplorerIntegrationStatus | null>(null);
  const settingsRef = useRef<HTMLDivElement>(null);
  const bridge = getDesktopBridge();

  useEffect(() => {
    if (!showSettings || !bridge) return;
    void bridge.getExplorerIntegrationStatus().then(setExplorerStatus).catch(() => {});
  }, [showSettings, bridge]);

  useEffect(() => {
    if (!showSettings) return;
    const onPointerDown = (e: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setShowSettings(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowSettings(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [showSettings]);

  return (
    <header
      style={{ height: 'var(--header-height)' }}
      className="sticky top-0 z-30 border-b border-[var(--glass-border)] bg-[var(--glass-bg-strong)] backdrop-blur-2xl backdrop-saturate-200 px-3 sm:px-6 flex items-center justify-between gap-3 shadow-[var(--glass-specular)]"
    >
      <div className="flex items-center gap-2 shrink-0 min-w-0">
        <button
          type="button"
          onClick={onToggleMobileMenu}
          className="lg-pill w-9 h-9 flex items-center justify-center lg:hidden cursor-pointer text-[var(--ink)] shrink-0"
          aria-label="Toggle navigation menu"
        >
          <Menu className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onGoHome}
          className="group flex items-center gap-2.5 text-left cursor-pointer rounded-full py-1 pl-1 pr-3 hover:bg-[var(--hover)] transition-colors shrink-0"
        >
          <ConverterLogo variant="app" size={30} animated decorative className="shrink-0" />
          <span className="font-semibold text-sm tracking-tight text-[var(--ink)]">Converter</span>
        </button>

        {activeTool && (
          <div className="hidden md:inline-flex items-center gap-2 min-w-0">
            <span className="text-[var(--ink-4)] text-xs select-none">/</span>
            <span
              data-cat={activeTool.category}
              className="lg-pill px-2.5 py-1 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink)] max-w-[180px]"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--cat)] shrink-0" />
              <span className="truncate">{activeTool.title}</span>
            </span>
          </div>
        )}
      </div>

      {/* macOS Spotlight Liquid Glass Search Capsule */}
      <button
        type="button"
        onClick={onOpenSearch}
        className="flex-1 min-w-0 max-w-md h-9 px-3.5 rounded-full lg-surface hover:bg-[var(--glass-bg-strong)] flex items-center justify-between gap-2 text-xs text-[var(--ink-3)] cursor-pointer transition-all"
      >
        <span className="flex items-center gap-2 min-w-0">
          <Search className="w-3.5 h-3.5 shrink-0 text-[var(--ink-2)]" />
          <span className="truncate hidden sm:inline">Search 35 tools or &quot;png to webp&quot;...</span>
          <span className="truncate sm:hidden">Search...</span>
        </span>
        <kbd className="nb-badge text-[10px] hidden sm:inline-flex font-mono-code shrink-0">⌘K</kbd>
      </button>

      {/* Right Controls: Circular Liquid Glass Controls */}
      <div ref={settingsRef} className="flex items-center gap-2 relative shrink-0">
        <button
          type="button"
          onClick={() => setShowSettings((v) => !v)}
          className={`w-9 h-9 rounded-full lg-surface hover:bg-[var(--glass-bg-strong)] flex items-center justify-center cursor-pointer transition-all ${
            showSettings ? 'text-[var(--accent)] ring-1 ring-[var(--accent)]' : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
          }`}
          aria-label="Settings and Donut preferences"
          aria-expanded={showSettings}
          title="Settings, Donut Slices & Presets"
        >
          <SlidersHorizontal className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          className="w-9 h-9 rounded-full lg-surface hover:bg-[var(--glass-bg-strong)] flex items-center justify-center text-[var(--ink-2)] hover:text-[var(--ink)] cursor-pointer transition-all"
          aria-label="Toggle light or dark mode"
          title={`Switch to ${prefs.theme === 'dark' ? 'light' : 'dark'} mode`}
        >
          {prefs.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        {showSettings && (
          <div className="absolute right-0 top-12 w-76 rounded-[24px] lg-surface-strong p-4 space-y-3.5 z-40">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--ink)]">Control Center</span>
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                className="p-1 rounded-full hover:bg-[var(--hover)] text-[var(--ink-3)] cursor-pointer"
                aria-label="Close settings"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-1">
              <div className="px-2 pb-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-4)]">
                Workspace
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowSettings(false);
                  onOpenDonutEditor();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-[var(--ink)] hover:bg-[var(--hover)] cursor-pointer text-left transition-colors"
              >
                <Disc className="w-4 h-4 text-[var(--ink-3)]" />
                <span>Customize Donut Slices</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSettings(false);
                  onOpenPresets();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-[var(--ink)] hover:bg-[var(--hover)] cursor-pointer text-left transition-colors"
              >
                <Sliders className="w-4 h-4 text-[var(--ink-3)]" />
                <span>Conversion Presets ({prefs.presets.length})</span>
              </button>
              {onOpenWatchFolder && (
                <button
                  type="button"
                  onClick={() => {
                    setShowSettings(false);
                    onOpenWatchFolder();
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-[var(--ink)] hover:bg-[var(--hover)] cursor-pointer text-left transition-colors"
                >
                  <FolderOpen className="w-4 h-4 text-[var(--ink-3)]" />
                  <span>Local Watch Folder</span>
                </button>
              )}
              {!bridge && onOpenWindowsApp && (
                <button
                  type="button"
                  onClick={() => {
                    setShowSettings(false);
                    onOpenWindowsApp();
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-[var(--ink)] hover:bg-[var(--hover)] cursor-pointer text-left transition-colors"
                >
                  <MonitorDown className="w-4 h-4 text-[var(--ink-3)]" />
                  <span>Windows App (Explorer Donut)</span>
                </button>
              )}
              {!bridge && onGoLanding && (
                <button
                  type="button"
                  onClick={() => {
                    setShowSettings(false);
                    onGoLanding();
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-[var(--ink)] hover:bg-[var(--hover)] cursor-pointer text-left transition-colors"
                >
                  <Disc className="w-4 h-4 text-[var(--ink-3)]" />
                  <span>Overview / Landing Page</span>
                </button>
              )}
            </div>

            {bridge && explorerStatus && (
              <div className="pt-3 border-t border-[var(--line)] space-y-2">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-4)]">
                  Windows File Explorer
                </div>
                <label
                  htmlFor="header-explorer-menu"
                  className="flex items-center justify-between gap-2 text-xs cursor-pointer"
                >
                  <span>Right-click menu</span>
                  <input
                    id="header-explorer-menu"
                    name="explorerContextMenu"
                    type="checkbox"
                    disabled={!explorerStatus.supported}
                    checked={explorerStatus.contextMenuEnabled}
                    onChange={async (e) => {
                      const next = await bridge.setContextMenuEnabled(e.target.checked);
                      setExplorerStatus(next);
                    }}
                    className="w-4 h-4 accent-[var(--accent)]"
                  />
                </label>
                <div className="text-[11px] text-[var(--ink-3)]">
                  Hotkey: <kbd className="nb-badge font-mono-code">{explorerStatus.hotkey}</kbd>
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-[var(--line)] space-y-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-4)]">
                Appearance
              </div>
              <div>
                <div className="text-[11px] font-medium text-[var(--ink-3)] mb-2">Accent Color</div>
                <div className="flex flex-wrap gap-2">
                  {ACCENT_SWATCHES.map((sw) => (
                    <button
                      key={sw}
                      type="button"
                      onClick={() => setAccent(sw)}
                      style={{ background: sw }}
                      className={`w-5 h-5 rounded-full border border-[var(--line-strong)] cursor-pointer transition-transform ${
                        prefs.accent === sw
                          ? 'ring-2 ring-[var(--ink)] ring-offset-2 ring-offset-[var(--surface)] scale-110'
                          : ''
                      }`}
                      aria-label={`Set accent ${sw}`}
                    />
                  ))}
                </div>
              </div>

              <label
                htmlFor="header-donut-opacity"
                className="text-[11px] flex flex-col gap-1.5 text-[var(--ink-3)]"
              >
                <span className="font-medium flex justify-between">
                  <span>Donut Opacity</span>
                  <span className="tabular-nums text-[var(--ink)]">{Math.round(prefs.donutOpacity * 100)}%</span>
                </span>
                <input
                  id="header-donut-opacity"
                  name="donut-opacity"
                  type="range"
                  min={60}
                  max={100}
                  value={Math.round(prefs.donutOpacity * 100)}
                  onChange={(e) => setDonutOpacity(Number(e.target.value) / 100)}
                  className="accent-[var(--accent)]"
                />
              </label>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
