import { CheckCircle2, Download, FolderCheck, Keyboard, MousePointerClick, X } from 'lucide-react';
import { ConverterLogo } from './ConverterLogo';
import { CopyButton } from './CopyButton';

interface WindowsAppModalProps {
  onClose: () => void;
}

const BUILD_COMMANDS = `npm install
npm run build
cd desktop
npm install
npm run build:win`;

const WINDOWS_INSTALLER_URL = 'https://github.com/rishipandey9399/converter.velonx/releases/latest/download/Converter-1.0.0-win-x64-nsis.exe';
const MAC_INSTALLER_URL = 'https://github.com/rishipandey9399/converter.velonx/releases/latest/download/Converter-1.0.0-mac-x64-dmg.dmg';

export function WindowsAppModal({ onClose }: WindowsAppModalProps) {
  return (
    <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto" onClick={onClose}>
      <div
        className="lg-surface-strong rounded-[24px] w-full max-w-xl p-5 space-y-4 my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ConverterLogo variant="app" size={38} decorative className="shrink-0" />
            <div>
              <h2 className="font-semibold text-base text-[var(--ink)]">
                Install Locally on Windows (Explorer Donut)
              </h2>
              <p className="text-xs text-[var(--ink-3)]">
                Convert files directly from Windows File Explorer and save outputs right beside the original.
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-[var(--hover)]" aria-label="Close modal">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <div className="nb-card-flat p-3 bg-[var(--paper)] space-y-1">
            <div className="font-semibold flex items-center gap-1.5 text-[var(--ink)]">
              <MousePointerClick className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Right-Click Menu</span>
            </div>
            <p className="text-[var(--ink-3)] leading-relaxed">
              Select file(s) in File Explorer → Right-click → <strong>Convert with Converter</strong>.
            </p>
          </div>
          <div className="nb-card-flat p-3 bg-[var(--paper)] space-y-1">
            <div className="font-semibold flex items-center gap-1.5 text-[var(--ink)]">
              <Keyboard className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Instant Hotkey</span>
            </div>
            <p className="text-[var(--ink-3)] leading-relaxed">
              Select files in Explorer and press <kbd className="nb-badge font-mono-code">Ctrl+Alt+C</kbd> to pop the Donut at your cursor.
            </p>
          </div>
          <div className="nb-card-flat p-3 bg-[var(--paper)] space-y-1">
            <div className="font-semibold flex items-center gap-1.5 text-[var(--ink)]">
              <FolderCheck className="w-3.5 h-3.5 text-[var(--success)]" />
              <span>Saves Beside Original</span>
            </div>
            <p className="text-[var(--ink-3)] leading-relaxed">
              Converted files are written straight to the same Explorer folder with collision-safe names.
            </p>
          </div>
        </div>

        <div className="nb-card-flat p-3.5 bg-[var(--paper)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="font-semibold text-xs text-[var(--ink)]">Download the desktop app</div>
            <p className="text-[11px] text-[var(--ink-3)] leading-relaxed">
              Download an installer directly. Conversion stays local after installation.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <a
              href={WINDOWS_INSTALLER_URL}
              className="nb-btn nb-btn-primary text-xs py-1.5 px-3 inline-flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Windows
            </a>
            <a
              href={MAC_INSTALLER_URL}
              className="nb-btn text-xs py-1.5 px-3 inline-flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              macOS
            </a>
          </div>
        </div>

        <div className="nb-card-flat p-3.5 bg-[var(--paper)] space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--ink)]">
              Build Windows Installer (<code className="font-mono-code">Setup.exe</code> &amp; <code className="font-mono-code">Portable.exe</code>)
            </span>
            <CopyButton text={BUILD_COMMANDS} label="Copy commands" />
          </div>
          <pre className="rounded-lg border border-[var(--line)] bg-[var(--field)] p-3 font-mono-code text-xs overflow-x-auto leading-relaxed">
            {BUILD_COMMANDS}
          </pre>
          <div className="text-[11px] text-[var(--ink-3)] flex items-start gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-[var(--success)] shrink-0 mt-0.5" />
            <span>
              Outputs appear in <code className="font-mono-code">desktop/release/</code> (also built automatically by GitHub Actions in <code className="font-mono-code">.github/workflows/build-windows.yml</code>). Zero admin rights required — registers under <code className="font-mono-code">HKCU</code>.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
