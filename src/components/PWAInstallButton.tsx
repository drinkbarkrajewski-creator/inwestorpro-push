import React, { useState } from 'react';
import {
  Download,
  Smartphone,
  X,
  CheckCircle2,
  Share,
  WifiOff,
  Copy,
  Check,
  AlertTriangle,
  HardDrive,
  FileDown,
  Package,
} from 'lucide-react';
import { usePWAInstall } from '../utils/usePWAInstall';
import { useServiceWorkerStatus } from '../utils/pwaOffline';

interface IPhoneInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const IPhoneInstallModal: React.FC<IPhoneInstallModalProps> = ({ isOpen, onClose }) => {
  const { isIOS, isIOSSafari, isInstalled } = usePWAInstall();
  const swStatus = useServiceWorkerStatus();
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (!isOpen) return null;

  const currentUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const profileDownloadUrl = `/api/ios-profile?origin=${encodeURIComponent(currentUrl)}`;
  const mobileZipDownloadUrl = `/api/mobile-project.zip`;
  const isInIframe =
    typeof window !== 'undefined' &&
    (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

  const handleCopyUrl = () => {
    if (!currentUrl) return;
    navigator.clipboard.writeText(currentUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2500);
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700 p-5 shadow-2xl space-y-4 text-left my-auto"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-500 to-cyan-500 flex items-center justify-center text-slate-950 font-bold shrink-0 shadow-md shadow-emerald-500/20">
              <Smartphone className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Aplikacja na iPhone (Plik & Tryb Offline)</h3>
              <p className="text-[11px] text-slate-400">
                Pobierz plik instalacyjny na iPhone’a lub dodaj ikonę z Safari
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Offline & App Readiness Checklist */}
        <div className="grid grid-cols-1 gap-2 p-3 rounded-xl bg-slate-950/90 border border-slate-800 text-[11px]">
          <div className="flex items-center justify-between">
            <span className="text-slate-300 flex items-center gap-1.5">
              <WifiOff className="w-3.5 h-3.5 text-emerald-400" />
              <span>Moduł pracy offline (Service Worker):</span>
            </span>
            <span
              className={`font-mono font-bold px-2 py-0.5 rounded ${
                swStatus === 'ready'
                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-700/60'
                  : 'bg-cyan-950 text-cyan-300 border border-cyan-700/60'
              }`}
            >
              {swStatus === 'ready' ? 'GOTOWY OFFLINE ✓' : 'AKTYWACJA...'}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-slate-300 flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-cyan-400" />
              <span>Baza portfela w pamięci iPhone’a:</span>
            </span>
            <span className="font-mono font-bold text-emerald-300">ZAPIS LOKALNY ✓</span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-slate-300 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>Wygląd pełnoekranowy (bez paska Safari):</span>
            </span>
            <span className="font-mono font-bold text-emerald-300">
              {isInstalled ? 'AKTYWNY ✓' : 'STANDALONE ✓'}
            </span>
          </div>
        </div>

        {/* Downloadable Installer Files */}
        <div className="p-3.5 rounded-xl bg-emerald-950/30 border border-emerald-500/40 space-y-2.5">
          <div className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
            <FileDown className="w-4 h-4 text-emerald-400" />
            <span>Pliki do pobrania i instalacji na telefonie</span>
          </div>

          <div className="grid grid-cols-1 gap-2">
            <a
              href={profileDownloadUrl}
              download="InwestorPro.mobileconfig"
              className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs transition-colors shadow-sm"
            >
              <span className="flex items-center gap-2">
                <Download className="w-4 h-4 shrink-0" />
                <span>Pobierz plik na iPhone (.mobileconfig)</span>
              </span>
              <span className="text-[10px] font-mono bg-slate-950/15 px-1.5 py-0.5 rounded">iOS</span>
            </a>

            <a
              href={mobileZipDownloadUrl}
              download="InwestorPro-Mobile-Projekt.zip"
              className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-semibold text-xs transition-colors"
            >
              <span className="flex items-center gap-2">
                <Package className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>Pobierz projekt natywny .IPA / .APK (.zip)</span>
              </span>
              <span className="text-[10px] font-mono text-cyan-300 bg-cyan-950/80 px-1.5 py-0.5 rounded">
                Capacitor
              </span>
            </a>
          </div>

          <p className="text-[11px] text-slate-300 leading-relaxed">
            Po pobraniu pliku <code className="text-emerald-300">.mobileconfig</code> otwórz na iPhonie{' '}
            <strong className="text-white">Ustawienia → Pobrano profil → Zainstaluj</strong>. Ikona{' '}
            <strong>InwestorPro</strong> pojawi się na ekranie głównym i uruchomi bez paska Safari.
          </p>
        </div>

        {/* Warning if inside iframe or non-Safari iOS browser */}
        {(isInIframe || (isIOS && !isIOSSafari)) && (
          <div className="p-3 rounded-xl bg-amber-950/50 border border-amber-600/50 text-[11px] text-amber-200 flex items-start gap-2 leading-relaxed">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              {isInIframe ? (
                <>
                  Jeśli chcesz zainstalować bez profilu (i z pełną pamięcią offline Safari), otwórz poniższy adres bezpośrednio w <strong className="text-white">Safari</strong>.
                </>
              ) : (
                <>
                  Przeglądarka wykryta na iPhone to nie <strong>Safari</strong>. Skopiuj link i otwórz go w <strong className="text-white">Safari</strong> albo pobierz powyższy profil <code className="text-white">.mobileconfig</code>.
                </>
              )}
            </div>
          </div>
        )}

        {/* Direct URL Copy Bar */}
        {currentUrl && (
          <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block">
              Bezpośredni adres URL aplikacji:
            </span>
            <div className="flex items-center gap-2">
              <code className="flex-1 text-[11px] font-mono text-emerald-300 truncate select-all bg-slate-900 px-2.5 py-1.5 rounded-lg border border-slate-800">
                {currentUrl}
              </code>
              <button
                type="button"
                onClick={handleCopyUrl}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-[11px] transition-colors shrink-0 cursor-pointer border border-slate-700"
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedUrl ? 'Skopiowano' : 'Kopiuj'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Alternative Safari step by step guide */}
        <div className="space-y-2 text-[11px] text-slate-400 bg-slate-950/70 p-3 rounded-xl border border-slate-800 leading-relaxed">
          <div className="font-semibold text-slate-200 flex items-center gap-1.5">
            <Share className="w-3.5 h-3.5 text-cyan-400" />
            <span>Lub ręcznie z Safari (najlepsza obsługa Offline):</span>
          </div>
          <p>
            Otwórz link w <strong className="text-white">Safari</strong> → <strong className="text-white">Udostępnij</strong> → <strong className="text-white">Do ekranu początkowego</strong> → <strong className="text-emerald-400">Dodaj</strong>.
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs transition-colors cursor-pointer"
        >
          Zamknij
        </button>
      </div>
    </div>
  );
};

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);

  // If already installed and running as standalone app, suppress prompt
  if (isInstalled) {
    return null;
  }

  // Chromium / Android / Desktop Chrome / Edge flow
  if (isInstallable) {
    return (
      <>
        <button
          type="button"
          onClick={async () => {
            setIsInstalling(true);
            await install();
            setIsInstalling(false);
          }}
          disabled={isInstalling}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 bg-emerald-950/80 border border-emerald-700/60 hover:bg-emerald-900/60 rounded-lg transition-all shadow-sm cursor-pointer whitespace-nowrap shrink-0"
          title="Zainstaluj InwestorPro na telefonie lub komputerze (Tryb Offline)"
        >
          <Download className="w-3.5 h-3.5 text-emerald-400" />
          <span className="hidden sm:inline">{isInstalling ? 'Instaluję...' : 'Zainstaluj'}</span>
        </button>
        <IPhoneInstallModal isOpen={showIOSGuide} onClose={() => setShowIOSGuide(false)} />
      </>
    );
  }

  // iOS Safari or Desktop link to iPhone standalone offline setup
  return (
    <>
      <button
        type="button"
        onClick={() => setShowIOSGuide(true)}
        className="flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 text-xs font-semibold text-emerald-300 bg-emerald-950/80 border border-emerald-700/60 hover:bg-emerald-900/60 rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0"
        title="Zainstaluj InwestorPro na iPhone jako samodzielną aplikację offline"
      >
        <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
        <span className="hidden lg:inline">{isIOS ? 'Zainstaluj na iPhone' : 'App na iPhone'}</span>
        <span className="hidden sm:inline lg:hidden text-[11px]">iPhone</span>
      </button>

      <IPhoneInstallModal isOpen={showIOSGuide} onClose={() => setShowIOSGuide(false)} />
    </>
  );
};
