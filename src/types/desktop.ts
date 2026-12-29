export type DesktopZoomDirection = 'in' | 'out' | 'reset';
export type DesktopEditAction = 'cut' | 'copy' | 'paste' | 'selectAll';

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
