export interface ExplorerIntegrationStatus {
  platform: string;
  supported: boolean;
  contextMenuEnabled: boolean;
  hotkey: string;
}

export interface SaveBesideResult {
  savedPath: string;
  folderPath: string;
  filename: string;
}

export interface DesktopFilePayload {
  path: string;
  name: string;
  mime: string;
  bytes: Uint8Array;
}

export interface ConverterDesktopBridge {
  isDesktop: true;
  platform: string;
  onOpenDonutFiles: (cb: (filePaths: string[]) => void) => () => void;
  notifyDonutReady: () => void;
  readApprovedFile: (filePath: string) => Promise<DesktopFilePayload>;
  saveBesideOriginal: (
    originalPath: string,
    outputFilename: string,
    bytes: Uint8Array,
  ) => Promise<SaveBesideResult>;
  closeDonutWindow: () => void;
  showMainWindow: () => void;
  getExplorerIntegrationStatus: () => Promise<ExplorerIntegrationStatus>;
  setContextMenuEnabled: (enabled: boolean) => Promise<ExplorerIntegrationStatus>;
  notify: (title: string, body: string) => void;
}

declare global {
  interface Window {
    converterDesktop?: ConverterDesktopBridge;
  }
}

export function getDesktopBridge(): ConverterDesktopBridge | null {
  if (typeof window === 'undefined') return null;
  return window.converterDesktop?.isDesktop ? window.converterDesktop : null;
}

export function isDesktopApp(): boolean {
  return Boolean(getDesktopBridge());
}

export function isDonutOverlayMode(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.hash === '#donut';
}
