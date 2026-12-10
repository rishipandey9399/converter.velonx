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

export interface DesktopUpdateInfo {
  version: string;
  currentVersion: string;
  url: string;
  /** true when `url` points straight at the installer for this platform */
  direct: boolean;
  /** true when the app can download and install the update itself (Windows) */
  auto: boolean;
  status: 'available' | 'downloading' | 'ready';
  /** download progress, 0-100 */
  percent: number;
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
  getAvailableUpdate: () => Promise<DesktopUpdateInfo | null>;
  checkForUpdates: () => Promise<DesktopUpdateInfo | null>;
  openUpdate: () => Promise<boolean>;
  downloadUpdate: () => Promise<boolean>;
  installUpdate: () => Promise<boolean>;
  onUpdateAvailable: (cb: (info: DesktopUpdateInfo | null) => void) => () => void;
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
