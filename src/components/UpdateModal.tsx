import React from 'react';
import {
  AlertTriangle,
  Check,
  Download,
  ExternalLink,
  Loader2,
  RefreshCw,
  RotateCw,
  X,
} from 'lucide-react';
import { UpdateStatusEvent, UpdateStatusState } from '../types/desktop';

interface UpdateModalProps {
  isOpen: boolean;
  isDesktop: boolean;
  currentVersion: string;
  status: UpdateStatusState;
  info: UpdateStatusEvent | null;
  onCheck: () => void;
  onDownload: () => void;
  onInstall: () => void;
  onOpenReleases: () => void;
  onClose: () => void;
}

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

function formatSpeed(bytesPerSecond?: number): string {
  if (!bytesPerSecond || bytesPerSecond <= 0) return '';
  const mbps = bytesPerSecond / (1024 * 1024);
  if (mbps >= 1) return `${mbps.toFixed(1)} MB/s`;
  return `${Math.round(bytesPerSecond / 1024)} KB/s`;
}

export const UpdateModal: React.FC<UpdateModalProps> = ({
  isOpen,
  isDesktop,
  currentVersion,
  status,
  info,
  onCheck,
  onDownload,
  onInstall,
  onOpenReleases,
  onClose,
}) => {
  if (!isOpen) return null;

  const percent = Math.max(0, Math.min(100, info?.percent ?? 0));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="update-modal-title"
      data-testid="update-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white border-2 border-[#121212] shadow-2xl text-[#121212]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 bg-[#eeeeee] border-b border-[#121212] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <RefreshCw className="w-4 h-4 shrink-0" />
            <h3
              id="update-modal-title"
              className="font-display text-xs font-bold uppercase tracking-[0.08em]"
            >
              Check for Updates
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close updates dialog"
            className="w-7 h-7 inline-flex items-center justify-center bg-white border border-[#cccccc] hover:border-[#121212] text-[#555555] hover:text-[#121212] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 text-xs leading-relaxed">
          <div className="flex items-center justify-between gap-2 font-mono text-[11px] bg-[#f8f8f8] border border-[#e0e0e0] px-3 py-2">
            <span className="text-[#555555]">Installed Version</span>
            <span className="font-semibold text-[#121212]">v{currentVersion}</span>
          </div>

          {!isDesktop && (
            <div className="space-y-3">
              <p className="text-[#333333]">
                In-app Windows <strong>.exe</strong> download and installation
                runs inside the installed desktop application. The web/PWA
                version updates automatically when online.
              </p>
              <div className="flex items-center justify-end gap-2 pt-1">
                <a
                  href="https://github.com/jhow-my/hydrodrop_calc_v3/releases"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2 bg-white hover:bg-[#f4f4f4] text-[#121212] border border-[#121212] font-display text-[11px] font-bold uppercase tracking-[0.06em] inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>GitHub Releases</span>
                </a>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 bg-[#121212] hover:bg-[#2a2a2a] text-white font-display text-[11px] font-bold uppercase tracking-[0.06em]"
                >
                  Close
                </button>
              </div>
            </div>
          )}

          {isDesktop && status === 'checking' && (
            <div className="flex items-center gap-3 py-3 text-[#333333]">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              <span>Checking GitHub Releases for a newer version…</span>
            </div>
          )}

          {isDesktop && status === 'not-available' && (
            <div className="space-y-3">
              <div className="flex items-start gap-2.5 bg-[#f0fdf4] border border-[#15803d] px-3 py-2.5 text-[#14532d]">
                <Check className="w-4 h-4 text-[#15803d] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">You are up to date</div>
                  <div className="font-mono text-[10px] mt-0.5">
                    HydroDrop Calc v{currentVersion} is the latest published
                    release.
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onCheck}
                  className="px-3 py-2 bg-white hover:bg-[#f4f4f4] text-[#121212] border border-[#121212] font-display text-[11px] font-bold uppercase tracking-[0.06em] inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Check Again</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 bg-[#121212] hover:bg-[#2a2a2a] text-white font-display text-[11px] font-bold uppercase tracking-[0.06em]"
                >
                  Close
                </button>
              </div>
            </div>
          )}

          {isDesktop && status === 'available' && (
            <div className="space-y-3">
              <div className="bg-[#f8f8f8] border border-[#121212] px-3 py-2.5 space-y-1.5">
                <div className="font-display text-[11px] font-bold uppercase tracking-wider">
                  Update Available: v{info?.version}
                </div>
                <div className="font-mono text-[10px] text-[#555555]">
                  v{currentVersion} → v{info?.version}
                  {info?.releaseDate
                    ? ` · ${new Date(info.releaseDate).toLocaleDateString()}`
                    : ''}
                </div>
                {info?.releaseNotes && (
                  <p className="text-[11px] text-[#333333] pt-1.5 border-t border-[#e0e0e0] max-h-32 overflow-y-auto whitespace-pre-wrap">
                    {info.releaseNotes}
                  </p>
                )}
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-2 bg-white hover:bg-[#f4f4f4] text-[#121212] border border-[#cccccc] hover:border-[#121212] font-display text-[11px] font-bold uppercase tracking-[0.06em]"
                >
                  Later
                </button>
                <button
                  type="button"
                  onClick={onDownload}
                  className="px-4 py-2 bg-[#121212] hover:bg-[#2a2a2a] text-white font-display text-[11px] font-bold uppercase tracking-[0.06em] inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Update</span>
                </button>
              </div>
            </div>
          )}

          {isDesktop && status === 'downloading' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between font-mono text-[11px]">
                <span>Downloading update…</span>
                <span className="font-semibold tabular-nums">
                  {percent.toFixed(0)}%
                </span>
              </div>
              <div className="w-full h-3 bg-[#e0e0e0] border border-[#121212] overflow-hidden">
                <div
                  className="h-full bg-[#121212] transition-[width] duration-150"
                  style={{ width: `${percent}%` }}
                />
              </div>
              <div className="flex items-center justify-between font-mono text-[10px] text-[#555555] tabular-nums">
                <span>
                  {formatBytes(info?.transferred)} / {formatBytes(info?.total)}
                </span>
                <span>{formatSpeed(info?.bytesPerSecond)}</span>
              </div>
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-1.5 bg-white hover:bg-[#f4f4f4] text-[#121212] border border-[#cccccc] hover:border-[#121212] font-display text-[10px] font-bold uppercase tracking-[0.06em]"
                >
                  Continue Working
                </button>
              </div>
            </div>
          )}

          {isDesktop && status === 'downloaded' && (
            <div className="space-y-3">
              <div className="flex items-start gap-2.5 bg-[#f0fdf4] border border-[#15803d] px-3 py-2.5 text-[#14532d]">
                <Check className="w-4 h-4 text-[#15803d] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">
                    Update v{info?.version || ''} Ready to Install
                  </div>
                  <div className="text-[11px] mt-0.5">
                    Restart now to apply the update, or it will install
                    automatically when you close HydroDrop Calc.
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-2 bg-white hover:bg-[#f4f4f4] text-[#121212] border border-[#cccccc] hover:border-[#121212] font-display text-[11px] font-bold uppercase tracking-[0.06em]"
                >
                  Install on Quit
                </button>
                <button
                  type="button"
                  onClick={onInstall}
                  className="px-4 py-2 bg-[#121212] hover:bg-[#2a2a2a] text-white font-display text-[11px] font-bold uppercase tracking-[0.06em] inline-flex items-center gap-1.5"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Restart &amp; Install</span>
                </button>
              </div>
            </div>
          )}

          {isDesktop && status === 'portable' && (
            <div className="space-y-3">
              <p className="text-[#333333]">
                You are running the <strong>Portable</strong> edition, which
                does not support automatic in-place updates. Download the latest
                Setup or Portable <strong>.exe</strong> from GitHub Releases.
              </p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onOpenReleases}
                  className="px-3 py-2 bg-white hover:bg-[#f4f4f4] text-[#121212] border border-[#121212] font-display text-[11px] font-bold uppercase tracking-[0.06em] inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open Releases</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 bg-[#121212] hover:bg-[#2a2a2a] text-white font-display text-[11px] font-bold uppercase tracking-[0.06em]"
                >
                  Close
                </button>
              </div>
            </div>
          )}

          {isDesktop && status === 'error' && (
            <div className="space-y-3">
              <div className="flex items-start gap-2.5 bg-[#fef2f2] border border-[#d90000] px-3 py-2.5 text-[#7f1d1d]">
                <AlertTriangle className="w-4 h-4 text-[#d90000] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="font-semibold">Unable to check for updates</div>
                  <div className="font-mono text-[10px] mt-0.5 break-words">
                    {info?.message ||
                      'Check your internet connection or verify a GitHub Release has been published.'}
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onOpenReleases}
                  className="px-3 py-2 bg-white hover:bg-[#f4f4f4] text-[#121212] border border-[#cccccc] hover:border-[#121212] font-display text-[11px] font-bold uppercase tracking-[0.06em] inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Releases</span>
                </button>
                <button
                  type="button"
                  onClick={onCheck}
                  className="px-4 py-2 bg-[#121212] hover:bg-[#2a2a2a] text-white font-display text-[11px] font-bold uppercase tracking-[0.06em] inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry</span>
                </button>
              </div>
            </div>
          )}

          {isDesktop && status === 'idle' && (
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onCheck}
                className="px-4 py-2 bg-[#121212] hover:bg-[#2a2a2a] text-white font-display text-[11px] font-bold uppercase tracking-[0.06em] inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Check Now</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
