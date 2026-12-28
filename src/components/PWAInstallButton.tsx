import React, { useEffect, useState } from 'react';
import { Check, Download, Monitor, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

type GuideTab = 'edge' | 'chrome' | 'ios';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isWindows, install } =
    usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [activeTab, setActiveTab] = useState<GuideTab>('edge');

  useEffect(() => {
    if (isIOS) {
      setActiveTab('ios');
    } else if (isWindows) {
      setActiveTab('edge');
    }
  }, [isIOS, isWindows]);

  useEffect(() => {
    if (!showGuide) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowGuide(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showGuide]);

  // Hide when already launched as an installed standalone desktop/mobile app
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) return;
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        data-testid="pwa-install-btn"
        title="Install HydroDrop Calc as an offline Windows desktop application"
        className="px-3 py-2 bg-white hover:bg-[#121212] text-[#121212] hover:text-white border border-[#121212] font-display text-[11px] font-bold uppercase tracking-[0.06em] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#121212]"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden sm:inline">Install App</span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-guide-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-lg bg-white border-2 border-[#121212] shadow-2xl text-[#121212]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 bg-[#eeeeee] border-b border-[#121212] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Monitor className="w-4 h-4 shrink-0" />
                <h3
                  id="install-guide-title"
                  className="font-display text-xs font-bold uppercase tracking-[0.08em]"
                >
                  Install Offline Desktop App
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="w-7 h-7 inline-flex items-center justify-center bg-white border border-[#cccccc] hover:border-[#121212] text-[#555555] hover:text-[#121212] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              <p className="text-xs text-[#333333] leading-relaxed">
                Install <strong>HydroDrop Calc</strong> to your Windows Start
                Menu, taskbar, or desktop so it launches in its own standalone
                window and works offline.
              </p>

              {/* Browser / Platform tabs */}
              <div className="grid grid-cols-3 border border-[#121212]">
                <button
                  type="button"
                  onClick={() => setActiveTab('edge')}
                  className={`py-2 px-2 font-display text-[10px] font-bold uppercase tracking-wider border-r border-[#121212] transition-colors ${
                    activeTab === 'edge'
                      ? 'bg-[#121212] text-white'
                      : 'bg-white text-[#555555] hover:text-[#121212]'
                  }`}
                >
                  Microsoft Edge
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('chrome')}
                  className={`py-2 px-2 font-display text-[10px] font-bold uppercase tracking-wider border-r border-[#121212] transition-colors ${
                    activeTab === 'chrome'
                      ? 'bg-[#121212] text-white'
                      : 'bg-white text-[#555555] hover:text-[#121212]'
                  }`}
                >
                  Google Chrome
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('ios')}
                  className={`py-2 px-2 font-display text-[10px] font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1 transition-colors ${
                    activeTab === 'ios'
                      ? 'bg-[#121212] text-white'
                      : 'bg-white text-[#555555] hover:text-[#121212]'
                  }`}
                >
                  <Smartphone className="w-3 h-3" />
                  <span>iOS Safari</span>
                </button>
              </div>

              {activeTab === 'edge' && (
                <ol className="space-y-2.5 text-xs text-[#121212] list-decimal list-inside font-sans leading-relaxed bg-[#f8f8f8] border border-[#e0e0e0] p-3.5">
                  <li>
                    Open this app directly in its own{' '}
                    <strong>Microsoft Edge</strong> tab (not inside a preview
                    frame).
                  </li>
                  <li>
                    Click the <strong>App available</strong> icon on the right
                    side of the address bar, or open menu{' '}
                    <span className="font-mono font-semibold">•••</span> →{' '}
                    <strong>Apps</strong> →{' '}
                    <strong>Install this site as an app</strong>.
                  </li>
                  <li>
                    Confirm <strong>Install</strong>, then choose{' '}
                    <em>Pin to taskbar</em>, <em>Pin to Start</em>, or{' '}
                    <em>Create desktop shortcut</em>.
                  </li>
                </ol>
              )}

              {activeTab === 'chrome' && (
                <ol className="space-y-2.5 text-xs text-[#121212] list-decimal list-inside font-sans leading-relaxed bg-[#f8f8f8] border border-[#e0e0e0] p-3.5">
                  <li>
                    Open this app directly in its own{' '}
                    <strong>Google Chrome</strong> tab (not inside a preview
                    frame).
                  </li>
                  <li>
                    Click the <strong>Install</strong> icon on the right side of
                    the address bar, or open menu{' '}
                    <span className="font-mono font-semibold">⋮</span> →{' '}
                    <strong>Save and share</strong> →{' '}
                    <strong>Install HydroDrop Calc</strong>.
                  </li>
                  <li>
                    Click <strong>Install</strong> to add it to your Windows
                    Start Menu and desktop.
                  </li>
                </ol>
              )}

              {activeTab === 'ios' && (
                <ol className="space-y-2.5 text-xs text-[#121212] list-decimal list-inside font-sans leading-relaxed bg-[#f8f8f8] border border-[#e0e0e0] p-3.5">
                  <li>
                    Open this app directly in <strong>Safari</strong> on your
                    iPhone or iPad.
                  </li>
                  <li>
                    Tap the <strong>Share</strong> button in the Safari toolbar.
                  </li>
                  <li>
                    Scroll down and tap <strong>Add to Home Screen</strong>,
                    then confirm <strong>Add</strong>.
                  </li>
                </ol>
              )}

              <div className="flex items-start gap-2 text-[11px] font-mono text-[#333333] bg-[#eeeeee] border border-[#e0e0e0] px-3 py-2">
                <Check className="w-3.5 h-3.5 text-[#15803d] shrink-0 mt-0.5" />
                <span>
                  After the first load, calculations, schematics, PDF reports,
                  and Excel import/export are cached locally and run 100%
                  offline.
                </span>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="px-4 py-2 bg-[#121212] hover:bg-[#2a2a2a] text-white font-display text-[11px] font-bold uppercase tracking-[0.06em] transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
