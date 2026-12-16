import React, { useState } from 'react';
import {
  Globe,
  CheckCircle2,
  Copy,
  ExternalLink,
  ShieldCheck,
  Server,
  Smartphone,
  Sparkles,
  ArrowRight,
  HelpCircle,
  X,
} from 'lucide-react';

interface DomainModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DomainModal: React.FC<DomainModalProps> = ({ isOpen, onClose }) => {
  const [copied, setCopied] = useState(false);
  const [activeStep, setActiveStep] = useState<'current' | 'custom'>('current');

  if (!isOpen) return null;

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://inwestorpro.app';
  const currentHost = typeof window !== 'undefined' ? window.location.host : 'inwestorpro.app';

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl bg-slate-900 border border-slate-750 shadow-2xl overflow-hidden text-left my-8">
        {/* Header */}
        <div className="p-5 sm:p-6 bg-slate-950/80 border-b border-slate-800 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-500 to-cyan-500 flex items-center justify-center text-slate-950 font-bold shadow-md shadow-emerald-500/20">
              <Globe className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <span>Funkcjonowanie jako Strona WWW z Domeną</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-700/60 font-bold">
                  AKTYWNE
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Aplikacja działa w chmurze 24/7 jako Progressive Web App (PWA) z darmowym certyfikatem SSL
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab switcher */}
        <div className="px-6 pt-4 border-b border-slate-800 flex items-center gap-4 text-xs font-semibold">
          <button
            onClick={() => setActiveStep('current')}
            className={`pb-3 border-b-2 transition-colors cursor-pointer ${
              activeStep === 'current'
                ? 'border-emerald-400 text-emerald-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            1. Bieżący publiczny adres internetowy
          </button>
          <button
            onClick={() => setActiveStep('custom')}
            className={`pb-3 border-b-2 transition-colors cursor-pointer ${
              activeStep === 'custom'
                ? 'border-cyan-400 text-cyan-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            2. Jak podpiąć własną domenę (np. mojportfel.pl)
          </button>
        </div>

        <div className="p-6 space-y-5 text-xs text-slate-300 max-h-[75vh] overflow-y-auto">
          {activeStep === 'current' && (
            <div className="space-y-4">
              {/* Current URL Bar */}
              <div className="p-4 rounded-xl bg-slate-950 border border-emerald-500/30 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Twój bezpośredni adres URL strony:
                  </span>
                  <span className="text-[11px] text-emerald-400 flex items-center gap-1 font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    HTTPS / SSL aktywny
                  </span>
                </div>

                <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-3 font-mono">
                  <div className="flex items-center gap-2 truncate text-white">
                    <Globe className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="truncate select-all">{currentOrigin}</span>
                  </div>
                  <button
                    onClick={() => handleCopy(currentOrigin)}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-colors shrink-0 cursor-pointer"
                  >
                    {copied ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Skopiowano!' : 'Kopiuj'}</span>
                  </button>
                </div>

                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Możesz zapisać ten adres w zakładkach w dowolnej przeglądarce (Chrome, Safari, Firefox, Opera, Edge) na komputerze, tablecie i telefonie.
                </p>
              </div>

              {/* Ready to go benefits */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1">
                  <div className="flex items-center gap-1.5 text-emerald-400 font-bold">
                    <Server className="w-4 h-4" />
                    <span>Darmowy Hosting</span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Serwer chmurowy Google Cloud Run utrzymuje aplikację online bez opłat i bez limitu transferu.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1">
                  <div className="flex items-center gap-1.5 text-cyan-400 font-bold">
                    <Smartphone className="w-4 h-4" />
                    <span>Tryb PWA</span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Działa na pełnym ekranie jak program ze sklepu z ikoną na pulpicie telefonu i komputera.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1">
                  <div className="flex items-center gap-1.5 text-amber-400 font-bold">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Prywatność Danych</span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Twoje transakcje są przechowywane lokalnie w przeglądarce i nie wyciekają do osób trzecich.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeStep === 'custom' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-950 border border-cyan-500/30 space-y-2">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Globe className="w-4 h-4 text-cyan-400" />
                  Instrukcja podpięcia własnej domeny (np. ovh.pl, nazwa.pl, cyberfolks.pl)
                </h3>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Jeśli posiadasz lub planujesz zakupić domenę z końcówką <strong>.pl</strong> lub <strong>.com</strong> (koszt to zazwyczaj ok. 10–15 zł za pierwszy rok), możesz skierować ją bezpośrednio na tę aplikację.
                </p>
              </div>

              <div className="space-y-3 font-sans">
                {/* Step 1 */}
                <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-cyan-500/20 text-cyan-400 font-bold flex items-center justify-center text-[11px]">
                      1
                    </span>
                    <strong className="text-white text-xs">Załóż bezpłatne konto w Cloudflare (rekomendowane)</strong>
                  </div>
                  <p className="text-[11px] text-slate-400 pl-7 leading-relaxed">
                    Cloudflare zapewnia darmowe szyfrowanie HTTPS, ochronę DDoS oraz automatyczne przepinanie domen bez dotykania konfiguracji serwera.
                  </p>
                </div>

                {/* Step 2 */}
                <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-cyan-500/20 text-cyan-400 font-bold flex items-center justify-center text-[11px]">
                      2
                    </span>
                    <strong className="text-white text-xs">Dodaj rekord CNAME w panelu DNS swojej domeny</strong>
                  </div>
                  <div className="pl-7 space-y-1.5 font-mono text-[11px]">
                    <div className="p-2.5 rounded bg-slate-900 border border-slate-800 text-slate-300">
                      <div>Typ: <strong className="text-cyan-300">CNAME</strong></div>
                      <div>Nazwa: <strong className="text-white">@</strong> (lub <strong className="text-white">app</strong> dla app.twojadomena.pl)</div>
                      <div className="truncate">Wartość (Target): <strong className="text-emerald-400">{currentHost}</strong></div>
                      <div>Proxy status: <strong className="text-amber-300">Proxied (pomarańczowa chmurka)</strong></div>
                    </div>
                  </div>
                </div>

                {/* Step 3 */}
                <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-cyan-500/20 text-cyan-400 font-bold flex items-center justify-center text-[11px]">
                      3
                    </span>
                    <strong className="text-white text-xs">Gotowe! Automatyczny certyfikat SSL</strong>
                  </div>
                  <p className="text-[11px] text-slate-400 pl-7 leading-relaxed">
                    W ciągu kilku minut Twoja własna domena zacznie wyświetlać InwestorPro z zieloną kłódką SSL i możliwością instalacji PWA.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Tips footer */}
          <div className="p-3.5 rounded-xl bg-emerald-950/30 border border-emerald-500/20 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[11px] text-emerald-300">
              <Sparkles className="w-4 h-4 shrink-0 text-emerald-400" />
              <span>Możesz też udostępnić ten adres znajomym lub otworzyć na dowolnym urządzeniu.</span>
            </div>
            <a
              href={currentOrigin}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-xs font-semibold text-emerald-400 hover:text-emerald-300 underline shrink-0"
            >
              <span>Testuj w nowym oknie</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 bg-slate-950/80 border-t border-slate-800 flex items-center justify-between">
          <span className="text-[11px] text-slate-500">
            Adres chmurowy jest stały i powiązany z Twoim projektem
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs transition-colors cursor-pointer"
          >
            Zamknij
          </button>
        </div>
      </div>
    </div>
  );
};
