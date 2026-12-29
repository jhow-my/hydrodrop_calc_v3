export type DesktopZoomDirection = 'in' | 'out' | 'reset';
export type DesktopEditAction = 'cut' | 'copy' | 'paste' | 'selectAll';

export type UpdateStatusState =
  | 'idle'
  | 'checking'
  | 'available'
  | 'not-available'
  | 'downloading'
  | 'downloaded'
  | 'portable'
  | 'error';

export interface UpdateStatusEvent {
  status: Exclude<UpdateStatusState, 'idle'>;
  currentVersion?: string;
  version?: string;
  releaseDate?: string;
  releaseNotes?: string;
  percent?: number;
  transferred?: number;
  total?: number;
  bytesPerSecond?: number;
  message?: string;
}

export interface DesktopAppBridge {
  isDesktopApp: boolean;
  platform: string;
  getVersion?: () => Promise<string>;
  print?: () => void;
  quit?: () => void;
  reload?: () => void;
  toggleFullscreen?: () => void;
  toggleDevTools?: () => void;
  zoom?: (direction: DesktopZoomDirection) => void;
  editAction?: (action: DesktopEditAction) => void;
  checkForUpdates?: () => Promise<{ ok: boolean; reason?: string }>;
  downloadUpdate?: () => Promise<{ ok: boolean }>;
  installUpdate?: () => void;
  openReleasesPage?: () => void;
  onUpdateStatus?: (callback: (payload: UpdateStatusEvent) => void) => () => void;
}

declare global {
  interface Window {
    desktopApp?: DesktopAppBridge;
  }
}

export function getDesktopBridge(): DesktopAppBridge | undefined {
  if (typeof window === 'undefined') return undefined;
  return window.desktopApp;
}
