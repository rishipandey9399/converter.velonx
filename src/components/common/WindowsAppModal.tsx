import { Download, X } from 'lucide-react';
import { ConverterLogo } from './ConverterLogo';

interface WindowsAppModalProps {
  onClose: () => void;
}

const WINDOWS_INSTALLER_URL = 'https://github.com/rishipandey9399/converter.velonx/releases/latest/download/Converter-1.0.3-win-x64-nsis.exe';
const MAC_INSTALLER_URL = 'https://github.com/rishipandey9399/converter.velonx/releases/latest/download/Converter-1.0.3-mac-universal.dmg';

export function WindowsAppModal({ onClose }: WindowsAppModalProps) {
  return (
    <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto" onClick={onClose}>
      <div
        className="lg-surface-strong rounded-[24px] w-full max-w-md p-5 space-y-5 my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ConverterLogo variant="app" size={38} decorative className="shrink-0" />
            <div>
              <h2 className="font-semibold text-base text-[var(--ink)]">
                Install locally
              </h2>
              <p className="text-xs text-[var(--ink-3)]">
                Download the desktop app for private, local file conversion.
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-[var(--hover)]" aria-label="Close modal">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div className="text-xs font-semibold text-[var(--ink)]">Choose your platform</div>
          <div className="grid grid-cols-2 gap-2.5">
            <a
              href={WINDOWS_INSTALLER_URL}
              className="nb-btn nb-btn-primary text-xs py-2.5 inline-flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Windows
            </a>
            <a
              href={MAC_INSTALLER_URL}
              className="nb-btn text-xs py-2.5 inline-flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              macOS
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
