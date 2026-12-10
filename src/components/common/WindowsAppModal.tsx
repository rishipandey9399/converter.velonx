import { Download, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ConverterLogo } from './ConverterLogo';

interface WindowsAppModalProps {
  onClose: () => void;
}

const RELEASES_PAGE_URL = 'https://github.com/rishipandey9399/converter.velonx/releases/latest';
const LATEST_RELEASE_API = 'https://api.github.com/repos/rishipandey9399/converter.velonx/releases/latest';

interface InstallerLinks {
  windows: string;
  mac: string;
}

/** Resolve the newest installers; falls back to the releases page if the lookup fails. */
function useInstallerLinks(): InstallerLinks {
  const [links, setLinks] = useState<InstallerLinks>({
    windows: RELEASES_PAGE_URL,
    mac: RELEASES_PAGE_URL,
  });

  useEffect(() => {
    const controller = new AbortController();
    fetch(LATEST_RELEASE_API, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((release: { assets?: { name: string; browser_download_url: string }[] } | null) => {
        const assets = release?.assets ?? [];
        const find = (re: RegExp) => assets.find((a) => re.test(a.name))?.browser_download_url;
        setLinks({
          windows: find(/-win-.*\.exe$/i) ?? RELEASES_PAGE_URL,
          mac: find(/-mac-.*\.dmg$/i) ?? RELEASES_PAGE_URL,
        });
      })
      .catch(() => {
        /* keep the releases-page fallback */
      });
    return () => controller.abort();
  }, []);

  return links;
}

export function WindowsAppModal({ onClose }: WindowsAppModalProps) {
  const links = useInstallerLinks();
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
              href={links.windows}
              className="nb-btn nb-btn-primary text-xs py-2.5 inline-flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Windows
            </a>
            <a
              href={links.mac}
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
