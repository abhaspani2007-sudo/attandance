import { useEffect, useState } from 'react';
import { Check, Copy, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    if (!showGuide) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowGuide(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [showGuide]);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2500);
    } catch {
      // Clipboard unavailable in restricted frame
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs sm:text-sm font-medium text-slate-800 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
      >
        <Smartphone className="w-4 h-4 text-slate-600" aria-hidden="true" />
        <span className="hidden md:inline">
          {isInstallable ? 'Install App' : isIOS ? 'Install on iOS' : 'Android App / APK'}
        </span>
        <span className="md:hidden">Install</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 px-4 py-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <h2
                id="pwa-install-guide-title"
                className="text-base font-semibold text-slate-900"
              >
                {isIOS ? 'Install on iPhone / iPad' : 'Install on Android or Export APK'}
              </h2>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install guide"
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-sm text-slate-700">
              {isIOS ? (
                <ol className="space-y-2 list-decimal list-inside text-xs sm:text-sm text-slate-600">
                  <li>
                    Open this app in <strong className="text-slate-900">Safari</strong>.
                  </li>
                  <li>
                    Tap the <strong className="text-slate-900">Share</strong> button in the browser toolbar.
                  </li>
                  <li>
                    Tap <strong className="text-slate-900">Add to Home Screen</strong> to install it as a standalone app.
                  </li>
                </ol>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <h3 className="text-xs font-semibold text-slate-900">
                      Option 1 · Install Directly on Android (Instant)
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Open the published app URL in <strong className="text-slate-800">Chrome on Android</strong> and tap{' '}
                      <strong className="text-slate-800">Install App</strong> (or Chrome Menu → <em>Add to Home screen</em>). It runs full-screen with an app icon and offline caching.
                    </p>
                  </div>

                  <div className="pt-4 border-t border-slate-200 space-y-2">
                    <h3 className="text-xs font-semibold text-slate-900">
                      Option 2 · Generate a Downloadable .APK File
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      This app already includes a Web App Manifest, Service Worker, and Android maskable icons. Once published:
                    </p>
                    <ol className="space-y-1.5 list-decimal list-inside text-xs text-slate-600">
                      <li>Publish this app to get your live HTTPS URL.</li>
                      <li>
                        Visit <span className="font-mono text-slate-900">pwabuilder.com</span> and enter your live URL.
                      </li>
                      <li>
                        Choose <strong className="text-slate-800">Package for Stores → Android</strong> to download your signed <span className="font-mono">.apk</span> / <span className="font-mono">.aab</span>.
                      </li>
                    </ol>
                  </div>

                  <div className="pt-2 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={handleCopyUrl}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition-colors"
                    >
                      {copiedUrl ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                          <span>URL Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Copy App URL</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowGuide(false)}
                      className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
                    >
                      Done
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
