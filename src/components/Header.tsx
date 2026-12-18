import React, { useEffect, useState } from 'react';
import {
  TrendingUp,
  Plus,
  Compass,
  PieChart,
  Shield,
  Layers,
  Database,
  Sliders,
  Camera,
  BarChart3,
  Globe,
  Cloud,
  LogIn,
  LogOut,
  RefreshCw,
  PiggyBank,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { CachedAuthProfile } from '../firebase';
import { CurrencyRates } from '../types/investment';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  activeTab: 'overview' | 'assets' | 'bonds' | 'etf' | 'ppk' | 'dividends' | 'fire' | 'allocation' | 'data';
  setActiveTab: (
    tab: 'overview' | 'assets' | 'bonds' | 'etf' | 'ppk' | 'dividends' | 'fire' | 'allocation' | 'data'
  ) => void;
  onOpenNewTransaction: () => void;
  onOpenScreenshotScanner?: () => void;
  onOpenGoalSettings: () => void;
  onOpenDomainModal?: () => void;
  rates: CurrencyRates;
  currentUser?: User | null;
  cachedProfile?: CachedAuthProfile | null;
  authReady?: boolean;
  onLoginGoogle?: () => void;
  onLogout?: () => void;
  isCloudSyncing?: boolean;
  onRefreshMarketData?: () => void;
  isRefreshingMarket?: boolean;
  lastMarketSyncAt?: string;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  onOpenNewTransaction,
  onOpenScreenshotScanner,
  onOpenGoalSettings,
  onOpenDomainModal,
  rates,
  currentUser,
  cachedProfile,
  authReady = true,
  onLoginGoogle,
  onLogout,
  isCloudSyncing,
  onRefreshMarketData,
  isRefreshingMarket,
  lastMarketSyncAt,
}) => {
  const [confirmingLogout, setConfirmingLogout] = useState(false);

  const effectiveUser = currentUser || cachedProfile || null;
  const isSessionLive = Boolean(currentUser);

  useEffect(() => {
    if (!confirmingLogout) return;
    const timer = window.setTimeout(() => setConfirmingLogout(false), 6000);
    return () => window.clearTimeout(timer);
  }, [confirmingLogout]);

  useEffect(() => {
    if (!effectiveUser) {
      setConfirmingLogout(false);
    }
  }, [effectiveUser]);

  return (
    <header className="sticky top-0 z-40 pt-safe bg-[#0B0F17]/95 backdrop-blur-md border-b border-slate-800/90 shadow-md shadow-black/30">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        {/* Tier 1: Brand & Global Actions (Plentiful space on any screen size) */}
        <div className="flex items-center justify-between gap-3 h-14 border-b border-slate-800/70">
          {/* Brand Wordmark */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-emerald-500 to-cyan-500 flex items-center justify-center text-slate-950 font-bold shadow-md shadow-emerald-500/20">
              <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5 text-slate-950" />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap">
                Inwestor<span className="text-emerald-400">Pro</span>
              </span>
              <span className="hidden sm:inline-block text-[11px] font-mono text-slate-400 border-l border-slate-700/80 pl-2">
                ETF & Obligacje Skarbowe
              </span>
            </div>
          </div>

          {/* Quick Action Strip (Rates, Tools & CTAs) */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 overflow-x-auto no-scrollbar">
            {/* Live Currency Rates snippet */}
            <div className="hidden md:flex items-center gap-2 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-[11px] font-mono text-slate-400 shrink-0">
              <span>
                EUR: <strong className="text-slate-200">{rates.EUR.toFixed(2)}</strong>
              </span>
              <span className="text-slate-600">·</span>
              <span>
                USD: <strong className="text-slate-200">{rates.USD.toFixed(2)}</strong>
              </span>
              <span className="text-slate-600">·</span>
              <span>
                GBP: <strong className="text-emerald-400">{(rates.GBP || 5.20).toFixed(2)}</strong>
              </span>
            </div>

            {/* Global Live Market & NBP Refresh Button */}
            {onRefreshMarketData && (
              <button
                type="button"
                onClick={onRefreshMarketData}
                disabled={isRefreshingMarket}
                className="flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 text-xs font-semibold text-cyan-300 bg-cyan-950/75 border border-cyan-600/50 hover:bg-cyan-900/60 disabled:opacity-60 rounded-lg transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                title={
                  lastMarketSyncAt
                    ? `Pobierz aktualne ceny akcji/ETF i kursy NBP (ostatnio: ${new Date(lastMarketSyncAt).toLocaleString('pl-PL')})`
                    : 'Pobierz aktualne ceny akcji/ETF z giełdy oraz kursy walut NBP'
                }
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 text-cyan-400 ${isRefreshingMarket ? 'animate-spin' : ''}`}
                />
                <span className="hidden lg:inline">
                  {isRefreshingMarket ? 'Pobieram...' : 'Odśwież ceny'}
                </span>
                <span className="hidden sm:inline lg:hidden text-[11px]">
                  {isRefreshingMarket ? '...' : 'Kursy'}
                </span>
              </button>
            )}

            {/* In-App PWA Install Button */}
            <PWAInstallButton />

            {/* Google Authentication & Persistent Cloud Sync Chip */}
            {effectiveUser ? (
              <div className="flex items-center gap-1.5 p-1 sm:px-2 sm:py-1 rounded-lg bg-emerald-950/60 border border-emerald-500/40 text-xs shrink-0">
                {effectiveUser.photoURL ? (
                  <img
                    src={effectiveUser.photoURL}
                    alt={effectiveUser.displayName || 'Użytkownik'}
                    className="w-5 h-5 rounded-full border border-emerald-400 shrink-0"
                  />
                ) : (
                  <div className="w-5 h-5 rounded-full bg-emerald-500/30 flex items-center justify-center text-emerald-300 text-[10px] font-bold shrink-0">
                    {effectiveUser.displayName ? effectiveUser.displayName[0].toUpperCase() : 'U'}
                  </div>
                )}
                <div className="hidden lg:flex flex-col text-left">
                  <span className="text-[11px] font-bold text-white leading-tight truncate max-w-[110px]">
                    {effectiveUser.displayName?.split(' ')[0] || 'Moje Konto'}
                  </span>
                  <span className="text-[9px] text-emerald-400 flex items-center gap-0.5 leading-none">
                    <Cloud className="w-2.5 h-2.5" />
                    {isCloudSyncing
                      ? 'Synchronizacja...'
                      : isSessionLive
                      ? 'Zalogowano na stałe'
                      : !authReady
                      ? 'Przywracanie...'
                      : 'Zapisana sesja'}
                  </span>
                </div>
                {onLogout &&
                  (confirmingLogout ? (
                    <div className="flex items-center gap-1 ml-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmingLogout(false);
                          onLogout();
                        }}
                        className="px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Wyloguj
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmingLogout(false)}
                        className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-semibold transition-colors cursor-pointer"
                      >
                        Anuluj
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmingLogout(true)}
                      title="Wyloguj się ręcznie"
                      className="p-1 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded transition-colors ml-0.5 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                    </button>
                  ))}
              </div>
            ) : authReady && onLoginGoogle ? (
              <button
                type="button"
                onClick={onLoginGoogle}
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-emerald-300 bg-emerald-950/80 border border-emerald-600/70 hover:bg-emerald-900/60 rounded-lg transition-colors cursor-pointer shadow-sm shadow-emerald-950/50"
                title="Zaloguj się przez Google, aby mieć swoje dane na komputerze i telefonie"
              >
                <LogIn className="w-3.5 h-3.5 text-emerald-400" />
                <span className="hidden sm:inline">Zaloguj Google</span>
                <span className="sm:hidden text-[11px]">Google</span>
              </button>
            ) : null}

            {/* Domain & Hosting Info Button */}
            {onOpenDomainModal && (
              <button
                type="button"
                onClick={onOpenDomainModal}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-lg transition-colors cursor-pointer"
                title="Informacje o domenie i dostępie w przeglądarce"
              >
                <Globe className="w-3.5 h-3.5 text-emerald-400" />
                <span className="hidden sm:inline text-[11px]">Domena</span>
              </button>
            )}

            {/* Goal & Settings Button */}
            <button
              type="button"
              onClick={onOpenGoalSettings}
              className="p-1.5 sm:p-2 text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              title="Dostosuj cele i założenia FIRE"
            >
              <Sliders className="w-4 h-4" />
            </button>

            {/* XTB Scanner Trigger */}
            {onOpenScreenshotScanner && (
              <button
                type="button"
                onClick={onOpenScreenshotScanner}
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-cyan-300 bg-cyan-950/80 border border-cyan-700/60 hover:bg-cyan-900/60 rounded-lg transition-colors cursor-pointer"
                title="Zczytaj zakupy ze zrzutu ekranu XTB (AI OCR)"
              >
                <Camera className="w-3.5 h-3.5 text-cyan-400" />
                <span className="hidden sm:inline">Zczytaj z XTB</span>
                <span className="sm:hidden font-mono text-[11px]">XTB</span>
              </button>
            )}

            {/* Primary Action Button */}
            <button
              type="button"
              onClick={onOpenNewTransaction}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-all shadow-sm shadow-emerald-500/20 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span className="hidden sm:inline">Dodaj transakcję</span>
              <span className="sm:hidden">Dodaj</span>
            </button>
          </div>
        </div>

        {/* Tier 2: Dedicated Full-Width Navigation Tabs Bar (Desktop/Tablet; mobile uses bottom bar) */}
        <nav className="hidden md:flex items-center gap-1 sm:gap-2 py-2 overflow-x-auto text-xs sm:text-sm font-medium text-slate-300 no-scrollbar">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 rounded-lg transition-all whitespace-nowrap cursor-pointer shrink-0 ${
              activeTab === 'overview'
                ? 'bg-slate-800 text-emerald-400 font-bold border border-slate-700/80 shadow-sm'
                : 'hover:text-white hover:bg-slate-800/60 text-slate-400'
            }`}
          >
            <Compass className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400" />
            <span>Przegląd</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('assets')}
            className={`flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 rounded-lg transition-all whitespace-nowrap cursor-pointer shrink-0 ${
              activeTab === 'assets'
                ? 'bg-slate-800 text-emerald-400 font-bold border border-slate-700/80 shadow-sm'
                : 'hover:text-white hover:bg-slate-800/60 text-slate-400'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400" />
            <span>Moje Aktywa</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('fire')}
            className={`flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 rounded-lg transition-all whitespace-nowrap cursor-pointer shrink-0 ${
              activeTab === 'fire'
                ? 'bg-slate-800 text-cyan-400 font-bold border border-slate-700/80 shadow-sm'
                : 'hover:text-white hover:bg-slate-800/60 text-slate-400'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-cyan-400" />
            <span>Wolność FIRE</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('bonds')}
            className={`flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 rounded-lg transition-all whitespace-nowrap cursor-pointer shrink-0 ${
              activeTab === 'bonds'
                ? 'bg-slate-800 text-emerald-400 font-bold border border-slate-700/80 shadow-sm'
                : 'hover:text-white hover:bg-slate-800/60 text-slate-400'
            }`}
          >
            <Shield className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400" />
            <span>Obligacje</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('etf')}
            className={`flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 rounded-lg transition-all whitespace-nowrap cursor-pointer shrink-0 ${
              activeTab === 'etf'
                ? 'bg-slate-800 text-cyan-400 font-bold border border-slate-700/80 shadow-sm'
                : 'hover:text-white hover:bg-slate-800/60 text-slate-400'
            }`}
          >
            <Layers className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-cyan-400" />
            <span>Fundusze ETF</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('ppk')}
            className={`flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 rounded-lg transition-all whitespace-nowrap cursor-pointer shrink-0 ${
              activeTab === 'ppk'
                ? 'bg-slate-800 text-emerald-400 font-bold border border-slate-700/80 shadow-sm'
                : 'hover:text-white hover:bg-slate-800/60 text-slate-400'
            }`}
          >
            <PiggyBank className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400" />
            <span>Moje PPK</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('dividends')}
            className={`flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 rounded-lg transition-all whitespace-nowrap cursor-pointer shrink-0 ${
              activeTab === 'dividends'
                ? 'bg-slate-800 text-emerald-400 font-bold border border-slate-700/80 shadow-sm'
                : 'hover:text-white hover:bg-slate-800/60 text-slate-400'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400" />
            <span>Dywidendy Acc</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('allocation')}
            className={`flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 rounded-lg transition-all whitespace-nowrap cursor-pointer shrink-0 ${
              activeTab === 'allocation'
                ? 'bg-slate-800 text-emerald-400 font-bold border border-slate-700/80 shadow-sm'
                : 'hover:text-white hover:bg-slate-800/60 text-slate-400'
            }`}
          >
            <PieChart className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400" />
            <span>Alokacja</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('data')}
            className={`flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 rounded-lg transition-all whitespace-nowrap cursor-pointer shrink-0 ${
              activeTab === 'data'
                ? 'bg-slate-800 text-slate-100 font-bold border border-slate-700/80 shadow-sm'
                : 'hover:text-white hover:bg-slate-800/60 text-slate-400'
            }`}
          >
            <Database className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-300" />
            <span>Kopia i Dane</span>
          </button>
        </nav>
      </div>
    </header>
  );
};
