import { Download, Loader2, RefreshCw, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getDesktopBridge, type DesktopUpdateInfo } from '../../lib/desktop';
import { ConverterLogo } from './ConverterLogo';

const DISMISSED_KEY = 'converter.update.dismissedVersion';

/** Desktop app only: tells the user when a newer release has been published. */
export function UpdateBanner() {
  const [update, setUpdate] = useState<DesktopUpdateInfo | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem(DISMISSED_KEY);
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const bridge = getDesktopBridge();
    if (!bridge?.onUpdateAvailable) return undefined;
    let cancelled = false;
    void bridge.getAvailableUpdate().then((info) => {
      if (!cancelled) setUpdate(info);
    });
    const off = bridge.onUpdateAvailable((info) => setUpdate(info));
    return () => {
      cancelled = true;
      off();
    };
  }, []);

  if (!update || dismissed === update.version) return null;

  const dismiss = () => {
    setDismissed(update.version);
    try {
      window.localStorage.setItem(DISMISSED_KEY, update.version);
    } catch {
      /* storage unavailable: dismissal lasts for this session only */
    }
  };

  return (
    <div
      role="status"
      className="fixed bottom-4 right-4 z-[60] lg-surface-strong rounded-[18px] p-3.5 pr-3 w-[min(22rem,calc(100vw-2rem))] flex items-start gap-3 shadow-xl"
    >
      <ConverterLogo variant="app" size={34} decorative className="shrink-0" />
      <div className="flex-1 min-w-0 space-y-2">
        <div>
          <div className="font-semibold text-sm text-[var(--ink)]">Update available</div>
          <p className="text-xs text-[var(--ink-3)]">
            {update.auto && update.status === 'ready'
              ? `Converter ${update.version} is ready to install.`
              : `Converter ${update.version} is out. You have ${update.currentVersion}.`}
          </p>
        </div>
        {update.auto && update.status === 'downloading' ? (
          <div className="space-y-1" aria-live="polite">
            <div className="h-1.5 rounded-full bg-[var(--hover)] overflow-hidden">
              <div
                className="h-full bg-[var(--accent,#ff8a3d)] transition-[width]"
                style={{ width: `${update.percent}%` }}
              />
            </div>
            <div className="text-[11px] text-[var(--ink-3)] inline-flex items-center gap-1">
              <Loader2 className="w-3 h-3 animate-spin" />
              Downloading… {update.percent}%
            </div>
          </div>
        ) : (
          <button
            type="button"
            className="nb-btn nb-btn-primary text-xs py-1.5 inline-flex items-center gap-1.5"
            onClick={() => {
              const bridge = getDesktopBridge();
              if (!bridge) return;
              if (update.auto && update.status === 'ready') void bridge.installUpdate();
              else if (update.auto) void bridge.downloadUpdate();
              else void bridge.openUpdate();
            }}
          >
            {update.auto && update.status === 'ready' ? (
              <RefreshCw className="w-3.5 h-3.5" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            {update.auto
              ? update.status === 'ready'
                ? 'Restart to update'
                : 'Download update'
              : update.direct
                ? 'Download update'
                : 'View release'}
          </button>
        )}
      </div>
      <button
        type="button"
        onClick={dismiss}
        className="p-1 rounded-lg hover:bg-[var(--hover)]"
        aria-label="Dismiss update notice"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
