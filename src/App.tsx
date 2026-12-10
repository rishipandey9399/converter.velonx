import { Loader2, RefreshCw } from 'lucide-react';
import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { SearchModal } from './components/common/SearchModal';
import { UpdateBanner } from './components/common/UpdateBanner';
import { WindowsAppModal } from './components/common/WindowsAppModal';
import { DesktopDonutApp } from './components/donut/DesktopDonutApp';
import {
  DonutOverlay,
  type ConversionFeedbackState,
  type DonutTriggerRequest,
} from './components/donut/DonutOverlay';
import { DonutProfileEditor } from './components/donut/DonutProfileEditor';
import { PresetManagerModal } from './components/donut/PresetManagerModal';
import { HomeView } from './components/home/HomeView';
import { Header } from './components/layout/Header';
import { Sidebar } from './components/layout/Sidebar';
import { ToolShell } from './components/layout/ToolShell';
import { convertFileToFormat } from './engine/pipeline';
import type { FormatId } from './engine/types';
import { FileHandoffProvider, useFileHandoff } from './hooks/useFileHandoff';
import { PreferencesProvider, usePreferences } from './hooks/usePreferences';
import { isDesktopApp, isDonutOverlayMode } from './lib/desktop';
import { downloadBlob } from './lib/format';
import { clearRecentConversions, listRecentConversions, type RecentConversionRecord } from './lib/storage';
import { TOOLS } from './tools/registry';

const LandingPage = lazy(() =>
  import('./components/landing/LandingPage').then((m) => ({ default: m.LandingPage })),
);

class ToolErrorBoundary extends Component<
  { toolId: string; children: ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { toolId: string; children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'Failed to load tool.' };
  }

  componentDidUpdate(prevProps: { toolId: string }) {
    if (prevProps.toolId !== this.props.toolId && this.state.hasError) {
      this.setState({ hasError: false, message: '' });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="nb-card-flat p-6 space-y-3">
          <div className="font-semibold text-sm text-[var(--danger)]">Could not load this tool</div>
          <p className="text-xs text-[var(--ink-3)]">{this.state.message}</p>
          <button type="button" onClick={() => window.location.reload()} className="nb-btn text-xs">
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Reload App</span>
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

interface RouteState {
  surface: 'landing' | 'app';
  toolId: string | null;
}

function parseRouteFromHash(): RouteState {
  const h = window.location.hash;
  if (h.startsWith('#tool/')) {
    const id = h.slice('#tool/'.length).trim();
    if (TOOLS.some((t) => t.id === id)) {
      return { surface: 'app', toolId: id };
    }
    return { surface: 'app', toolId: null };
  }
  if (h === '#app') {
    return { surface: 'app', toolId: null };
  }
  if (isDesktopApp()) {
    return { surface: 'app', toolId: null };
  }
  return { surface: 'landing', toolId: null };
}

function AppShell() {
  const { recordToolUse } = usePreferences();
  const { setHandoff } = useFileHandoff();

  const [route, setRoute] = useState<RouteState>(() => parseRouteFromHash());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [donutEditorOpen, setDonutEditorOpen] = useState(false);
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [windowsAppOpen, setWindowsAppOpen] = useState(false);
  const [showWatchFolder, setShowWatchFolder] = useState(false);
  const [stagedFiles, setStagedFiles] = useState<File[]>([]);
  const [donutTrigger, setDonutTrigger] = useState<DonutTriggerRequest | null>(null);
  const [conversionFeedback, setConversionFeedback] = useState<ConversionFeedbackState>({
    phase: 'idle',
    progress: 0,
  });
  const [recentConversions, setRecentConversions] = useState<RecentConversionRecord[]>([]);
  const quickPickRef = useRef<HTMLInputElement>(null);
  const quickTargetRef = useRef<FormatId | null>(null);
  const quickResetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (quickResetTimerRef.current !== null) {
        window.clearTimeout(quickResetTimerRef.current);
      }
    };
  }, []);

  const refreshRecents = useCallback(async () => {
    setRecentConversions(await listRecentConversions());
  }, []);

  useEffect(() => {
    void refreshRecents();
  }, [refreshRecents]);

  useEffect(() => {
    const onHashChange = () => setRoute(parseRouteFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigateApp = useCallback((toolId: string | null) => {
    const nextHash = toolId ? `#tool/${toolId}` : '#app';
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    setRoute({ surface: 'app', toolId });
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const navigateLanding = useCallback(() => {
    if (window.location.hash && window.location.hash !== '#landing') {
      window.location.hash = '#landing';
    }
    setRoute({ surface: 'landing', toolId: null });
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const selectTool = useCallback(
    (id: string) => {
      recordToolUse(id);
      navigateApp(id);
    },
    [recordToolUse, navigateApp],
  );

  const handleOpenRecentInTool = useCallback(
    (rec: RecentConversionRecord) => {
      const toolId = rec.suggestedToolId || 'file-inspector';
      const file = new File([rec.blob], rec.targetName, { type: rec.blob.type });
      setHandoff({ files: [file], targetFormat: rec.targetFormat });
      selectTool(toolId);
    },
    [setHandoff, selectTool],
  );

  const handleQuickConvertIntent = useCallback((_from: string, to: string) => {
    quickTargetRef.current = to as FormatId;
    quickPickRef.current?.click();
  }, []);

  const activeTool =
    route.surface === 'app' && route.toolId
      ? TOOLS.find((t) => t.id === route.toolId) ?? null
      : null;

  return (
    <div
      className={`min-h-screen flex flex-col text-[var(--ink)] ${
        route.surface === 'landing' ? 'bg-[var(--paper)]' : 'lg-workspace'
      }`}
    >
      {route.surface === 'landing' ? (
        <Suspense fallback={<div className="min-h-screen w-full bg-[#101010]" aria-busy="true" />}>
          <LandingPage
            onOpenApp={() => navigateApp(null)}
            onSelectTool={selectTool}
            onOpenWindowsModal={() => setWindowsAppOpen(true)}
          />
        </Suspense>
      ) : (
        <>
          <Header
            activeTool={activeTool}
            onGoHome={() => navigateApp(null)}
            onGoLanding={navigateLanding}
            onOpenSearch={() => setSearchOpen(true)}
            onOpenDonutEditor={() => setDonutEditorOpen(true)}
            onOpenPresets={() => setPresetsOpen(true)}
            onOpenWatchFolder={() => {
              navigateApp(null);
              setShowWatchFolder(true);
            }}
            onOpenWindowsApp={() => setWindowsAppOpen(true)}
            onToggleMobileMenu={() => setMobileMenuOpen((v) => !v)}
          />

          <div className="flex flex-1 min-h-0">
            <Sidebar
              activeToolId={route.toolId}
              onSelectTool={selectTool}
              onGoHome={() => navigateApp(null)}
              onOpenDonutEditor={() => setDonutEditorOpen(true)}
              onGoLanding={navigateLanding}
              mobileOpen={mobileMenuOpen}
              onCloseMobile={() => setMobileMenuOpen(false)}
            />

            <main className="flex-1 min-w-0 p-4 sm:p-8 overflow-x-hidden">
              {activeTool ? (
                <ToolShell
                  tool={activeTool}
                  onBackHome={() => navigateApp(null)}
                  onOpenSearch={() => setSearchOpen(true)}
                >
                  <ToolErrorBoundary toolId={activeTool.id}>
                    <Suspense
                      fallback={
                        <div className="nb-card-flat p-10 flex items-center justify-center gap-2 text-xs text-[var(--ink-3)]">
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Loading {activeTool.title}...</span>
                        </div>
                      }
                    >
                      <activeTool.component />
                    </Suspense>
                  </ToolErrorBoundary>
                </ToolShell>
              ) : (
                <HomeView
                  stagedFiles={stagedFiles}
                  onStageFiles={(incoming) => setStagedFiles((prev) => [...prev, ...incoming])}
                  onReorderStaged={(from, to) =>
                    setStagedFiles((prev) => {
                      const next = [...prev];
                      const [moved] = next.splice(from, 1);
                      next.splice(to, 0, moved);
                      return next;
                    })
                  }
                  onRemoveStaged={(idx) => setStagedFiles((prev) => prev.filter((_, i) => i !== idx))}
                  onClearStaged={() => setStagedFiles([])}
                  onTriggerDonut={(req) => setDonutTrigger(req)}
                  onQuickConvertIntent={handleQuickConvertIntent}
                  conversionFeedback={conversionFeedback}
                  recentConversions={recentConversions}
                  onClearRecentConversions={() => void clearRecentConversions().then(refreshRecents)}
                  onOpenRecentInTool={handleOpenRecentInTool}
                  onSelectTool={selectTool}
                  onOpenDonutEditor={() => setDonutEditorOpen(true)}
                  onOpenPresets={() => setPresetsOpen(true)}
                  onOpenWindowsApp={() => setWindowsAppOpen(true)}
                  showWatchFolder={showWatchFolder}
                  onToggleWatchFolder={() => setShowWatchFolder((v) => !v)}
                />
              )}
            </main>
          </div>
        </>
      )}

      <input
        ref={quickPickRef}
        id="quick-convert-file-input"
        name="quickConvertFileInput"
        type="file"
        multiple
        className="hidden"
        onChange={async (e) => {
          const list = Array.from(e.target.files ?? []);
          const target = quickTargetRef.current;
          e.target.value = '';
          if (!list.length || !target) return;
          if (quickResetTimerRef.current !== null) {
            window.clearTimeout(quickResetTimerRef.current);
            quickResetTimerRef.current = null;
          }
          const firstSource = list[0]?.name.split('.').pop()?.toUpperCase() || 'FILE';
          const targetBadge = target.toUpperCase();
          let succeeded = 0;

          for (let i = 0; i < list.length; i += 1) {
            const f = list[i];
            const srcExt = f.name.split('.').pop()?.toUpperCase() || firstSource;
            setConversionFeedback({
              phase: 'converting',
              progress: Math.round(((i + 0.35) / list.length) * 100),
              sourceBadge: srcExt,
              targetBadge,
              label: `Converting to ${targetBadge}...`,
            });
            try {
              const art = await convertFileToFormat(f, target);
              downloadBlob(art.blob, art.filename);
              succeeded += 1;
            } catch (err) {
              setConversionFeedback({ phase: 'idle', progress: 0 });
              alert(err instanceof Error ? err.message : 'Quick conversion failed');
              void refreshRecents();
              return;
            }
          }

          if (succeeded > 0) {
            setConversionFeedback({
              phase: 'done',
              progress: 100,
              sourceBadge: firstSource,
              targetBadge,
              label: 'Converted',
            });
            quickResetTimerRef.current = window.setTimeout(() => {
              setConversionFeedback({ phase: 'idle', progress: 0 });
              quickResetTimerRef.current = null;
            }, 2400);
          }
          void refreshRecents();
        }}
      />

      <DonutOverlay
        manualTrigger={donutTrigger}
        disableGlobalDrag={route.surface === 'landing' || activeTool !== null}
        onClearManualTrigger={() => setDonutTrigger(null)}
        onConversionFinished={() => {
          setStagedFiles([]);
          void refreshRecents();
        }}
        onConversionStatusChange={setConversionFeedback}
        onStageFiles={(incoming) => setStagedFiles((prev) => [...prev, ...incoming])}
      />

      <SearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelectTool={selectTool}
        onQuickConvertIntent={handleQuickConvertIntent}
      />

      {donutEditorOpen && <DonutProfileEditor onClose={() => setDonutEditorOpen(false)} />}
      {presetsOpen && <PresetManagerModal onClose={() => setPresetsOpen(false)} />}
      {windowsAppOpen && <WindowsAppModal onClose={() => setWindowsAppOpen(false)} />}
      <UpdateBanner />
    </div>
  );
}

export default function App() {
  if (isDonutOverlayMode()) {
    return (
      <PreferencesProvider>
        <DesktopDonutApp />
      </PreferencesProvider>
    );
  }

  return (
    <PreferencesProvider>
      <FileHandoffProvider>
        <AppShell />
      </FileHandoffProvider>
    </PreferencesProvider>
  );
}
