import React, { useState } from 'react';
import {
  Compass,
  BarChart3,
  PieChart,
  TrendingUp,
  MoreHorizontal,
  Shield,
  Layers,
  Database,
  RefreshCw,
  Camera,
  Sliders,
  X,
  PiggyBank,
} from 'lucide-react';

type AppTab = 'overview' | 'assets' | 'bonds' | 'etf' | 'ppk' | 'dividends' | 'fire' | 'allocation' | 'data';

interface MobileBottomNavProps {
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  onRefreshMarketData?: () => void;
  isRefreshingMarket?: boolean;
  onOpenScreenshotScanner?: () => void;
  onOpenGoalSettings?: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  setActiveTab,
  onRefreshMarketData,
  isRefreshingMarket,
  onOpenScreenshotScanner,
  onOpenGoalSettings,
}) => {
  const [moreOpen, setMoreOpen] = useState(false);

  const isMoreTabActive =
    activeTab === 'bonds' ||
    activeTab === 'etf' ||
    activeTab === 'ppk' ||
    activeTab === 'dividends' ||
    activeTab === 'data';

  const handleSelectTab = (tab: AppTab) => {
    setActiveTab(tab);
    setMoreOpen(false);
  };

  return (
    <>
      {/* Mobile "Więcej" Drawer Sheet */}
      {moreOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full rounded-t-2xl bg-slate-900 border-t border-slate-800 p-4 pb-safe space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <span className="text-sm font-bold text-white">Więcej sekcji i narzędzi</span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                aria-label="Zamknij menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <button
                type="button"
                onClick={() => handleSelectTab('bonds')}
                className={`min-h-[48px] flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-left font-semibold transition-colors cursor-pointer ${
                  activeTab === 'bonds'
                    ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300'
                    : 'bg-slate-950 border-slate-800 text-slate-200 hover:bg-slate-800/70'
                }`}
              >
                <Shield className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Obligacje</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectTab('etf')}
                className={`min-h-[48px] flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-left font-semibold transition-colors cursor-pointer ${
                  activeTab === 'etf'
                    ? 'bg-cyan-950/60 border-cyan-500/50 text-cyan-300'
                    : 'bg-slate-950 border-slate-800 text-slate-200 hover:bg-slate-800/70'
                }`}
              >
                <Layers className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>Fundusze ETF</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectTab('ppk')}
                className={`min-h-[48px] flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-left font-semibold transition-colors cursor-pointer ${
                  activeTab === 'ppk'
                    ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300'
                    : 'bg-slate-950 border-slate-800 text-slate-200 hover:bg-slate-800/70'
                }`}
              >
                <PiggyBank className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Moje PPK</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectTab('dividends')}
                className={`min-h-[48px] flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-left font-semibold transition-colors cursor-pointer ${
                  activeTab === 'dividends'
                    ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300'
                    : 'bg-slate-950 border-slate-800 text-slate-200 hover:bg-slate-800/70'
                }`}
              >
                <TrendingUp className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Dywidendy Acc</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectTab('data')}
                className={`min-h-[48px] flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-left font-semibold transition-colors cursor-pointer ${
                  activeTab === 'data'
                    ? 'bg-slate-800 border-slate-600 text-white'
                    : 'bg-slate-950 border-slate-800 text-slate-200 hover:bg-slate-800/70'
                }`}
              >
                <Database className="w-4 h-4 text-slate-300 shrink-0" />
                <span>Kopia i iPhone</span>
              </button>

              {onOpenGoalSettings && (
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onOpenGoalSettings();
                  }}
                  className="min-h-[48px] flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border border-slate-800 bg-slate-950 text-slate-200 hover:bg-slate-800/70 text-left font-semibold transition-colors cursor-pointer"
                >
                  <Sliders className="w-4 h-4 text-slate-300 shrink-0" />
                  <span>Ustawienia i Limity</span>
                </button>
              )}

              {onRefreshMarketData && (
                <button
                  type="button"
                  disabled={isRefreshingMarket}
                  onClick={() => {
                    setMoreOpen(false);
                    onRefreshMarketData();
                  }}
                  className="min-h-[48px] flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border border-cyan-700/50 bg-cyan-950/50 text-cyan-200 hover:bg-cyan-900/50 disabled:opacity-60 text-left font-semibold transition-colors cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 text-cyan-400 shrink-0 ${isRefreshingMarket ? 'animate-spin' : ''}`} />
                  <span>{isRefreshingMarket ? 'Pobieram...' : 'Odśwież ceny'}</span>
                </button>
              )}

              {onOpenScreenshotScanner && (
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onOpenScreenshotScanner();
                  }}
                  className="min-h-[48px] flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border border-emerald-700/50 bg-emerald-950/50 text-emerald-200 hover:bg-emerald-900/50 text-left font-semibold transition-colors cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Zczytaj z XTB</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Fixed Bottom Navigation Bar (Mobile / iPhone only) */}
      <nav
        aria-label="Nawigacja mobilna"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#0B0F17]/95 backdrop-blur-md border-t border-slate-800/90 pb-safe"
      >
        <div className="grid grid-cols-5 h-16 max-w-md mx-auto">
          <button
            type="button"
            onClick={() => handleSelectTab('overview')}
            className={`flex flex-col items-center justify-center gap-1 min-h-[44px] text-[10px] font-medium transition-colors cursor-pointer ${
              activeTab === 'overview' ? 'text-emerald-400 font-bold' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Compass className="w-5 h-5" />
            <span>Przegląd</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectTab('assets')}
            className={`flex flex-col items-center justify-center gap-1 min-h-[44px] text-[10px] font-medium transition-colors cursor-pointer ${
              activeTab === 'assets' ? 'text-emerald-400 font-bold' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <BarChart3 className="w-5 h-5" />
            <span>Aktywa</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectTab('allocation')}
            className={`flex flex-col items-center justify-center gap-1 min-h-[44px] text-[10px] font-medium transition-colors cursor-pointer ${
              activeTab === 'allocation' ? 'text-emerald-400 font-bold' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <PieChart className="w-5 h-5" />
            <span>Alokacja</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectTab('fire')}
            className={`flex flex-col items-center justify-center gap-1 min-h-[44px] text-[10px] font-medium transition-colors cursor-pointer ${
              activeTab === 'fire' ? 'text-cyan-400 font-bold' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <TrendingUp className="w-5 h-5" />
            <span>FIRE</span>
          </button>

          <button
            type="button"
            onClick={() => setMoreOpen((prev) => !prev)}
            className={`flex flex-col items-center justify-center gap-1 min-h-[44px] text-[10px] font-medium transition-colors cursor-pointer ${
              moreOpen || isMoreTabActive ? 'text-cyan-300 font-bold' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <MoreHorizontal className="w-5 h-5" />
            <span>Więcej</span>
          </button>
        </div>
      </nav>
    </>
  );
};
