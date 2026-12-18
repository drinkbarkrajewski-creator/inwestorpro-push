import React, { useMemo, useState } from 'react';
import { Calculator, RotateCcw, SlidersHorizontal } from 'lucide-react';
import {
  formatPercent,
  formatPLN,
  safeFixed,
  simulateETFDepositToMaxBuy,
} from '../utils/calculations';
import { parsePolishNumber } from './NumericDraftInput';

interface ETFDepositSimulatorProps {
  ticker: string;
  currency: string;
  totalUnits: number;
  totalInvestedPLN: number;
  avgBuyPrice: number;
  currentPrice: number;
  maxBuyPrice: number;
  exchangeRate: number;
  fxFeePercent: number;
  currentValuePLN: number;
  depositPLN: number;
  onDepositChange: (amountPLN: number) => void;
  customBuyPrice?: number;
  onCustomBuyPriceChange?: (price: number | undefined) => void;
  compact?: boolean;
}

const PRESET_AMOUNTS = [500, 1000, 2000, 5000];

export const ETFDepositSimulator: React.FC<ETFDepositSimulatorProps> = ({
  ticker,
  currency,
  totalUnits,
  totalInvestedPLN,
  avgBuyPrice,
  currentPrice,
  maxBuyPrice,
  exchangeRate,
  fxFeePercent,
  currentValuePLN,
  depositPLN,
  onDepositChange,
  customBuyPrice,
  onCustomBuyPriceChange,
  compact = false,
}) => {
  const [draftAmount, setDraftAmount] = useState<string>(depositPLN > 0 ? String(depositPLN) : '');
  const [showCustomPrice, setShowCustomPrice] = useState<boolean>(Boolean(customBuyPrice));
  const [draftBuyPrice, setDraftBuyPrice] = useState<string>(
    customBuyPrice && customBuyPrice > 0 ? String(customBuyPrice) : ''
  );

  // Keep draft synchronized if parent resets deposit to 0
  React.useEffect(() => {
    if (depositPLN === 0 && draftAmount !== '') {
      setDraftAmount('');
    }
    if (depositPLN === 0 && customBuyPrice === undefined && draftBuyPrice !== '') {
      setDraftBuyPrice('');
      setShowCustomPrice(false);
    }
  }, [depositPLN, customBuyPrice]);

  const parsedCustomPrice = useMemo(() => {
    if (!showCustomPrice || !draftBuyPrice.trim()) return undefined;
    const val = parsePolishNumber(draftBuyPrice);
    return val !== null && val > 0 ? val : undefined;
  }, [showCustomPrice, draftBuyPrice]);

  const effectiveCustomPrice =
    onCustomBuyPriceChange !== undefined ? customBuyPrice : parsedCustomPrice;

  const sim = useMemo(() => {
    if (depositPLN <= 0) return null;
    return simulateETFDepositToMaxBuy({
      totalUnits,
      totalInvestedPLN,
      avgBuyPrice,
      currentPrice,
      maxBuyPrice,
      exchangeRate,
      fxFeePercent,
      currentValuePLN,
      depositPLN,
      customBuyPrice: effectiveCustomPrice,
    });
  }, [
    totalUnits,
    totalInvestedPLN,
    avgBuyPrice,
    currentPrice,
    maxBuyPrice,
    exchangeRate,
    fxFeePercent,
    currentValuePLN,
    depositPLN,
    effectiveCustomPrice,
  ]);

  const handleAmountChange = (raw: string) => {
    if (!/^[0-9.,\s]*$/.test(raw)) return;
    setDraftAmount(raw);
    const parsed = parsePolishNumber(raw);
    onDepositChange(parsed !== null && parsed > 0 ? parsed : 0);
  };

  const handlePresetClick = (amount: number) => {
    setDraftAmount(String(amount));
    onDepositChange(amount);
  };

  const handleReset = () => {
    setDraftAmount('');
    setDraftBuyPrice('');
    setShowCustomPrice(false);
    onDepositChange(0);
    onCustomBuyPriceChange?.(undefined);
  };

  const handleToggleCustomPrice = () => {
    setShowCustomPrice((prev) => {
      const next = !prev;
      if (!next) {
        setDraftBuyPrice('');
        onCustomBuyPriceChange?.(undefined);
      }
      return next;
    });
  };

  const handleCustomPriceInput = (raw: string) => {
    if (!/^[0-9.,\s]*$/.test(raw)) return;
    setDraftBuyPrice(raw);
    const val = parsePolishNumber(raw);
    onCustomBuyPriceChange?.(val !== null && val > 0 ? val : undefined);
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className={`${
        compact
          ? 'px-4 py-3.5 border-t border-slate-800/80 bg-slate-950/70'
          : 'p-4 rounded-xl bg-slate-950/70 border border-slate-800'
      } space-y-3`}
    >
      {/* Controls Row */}
      <div className="flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
            <Calculator className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span>Symuluj dopłatę do {ticker}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleCustomPrice}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                showCustomPrice
                  ? 'bg-slate-800 text-cyan-300 border border-cyan-500/40'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/70'
              }`}
              title="Ustaw własną cenę zakupu dla symulowanej dopłaty"
            >
              <SlidersHorizontal className="w-3 h-3" />
              <span>Cena zakupu</span>
            </button>

            {depositPLN > 0 && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-slate-400 hover:text-rose-300 hover:bg-slate-800 transition-colors cursor-pointer"
                title="Wyczyść symulację dla tego ETF"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Wyczyść</span>
              </button>
            )}
          </div>
        </div>

        {/* Input + Preset Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[160px] max-w-[240px]">
            <input
              type="text"
              inputMode="decimal"
              value={draftAmount}
              onChange={(e) => handleAmountChange(e.target.value)}
              placeholder="Wpisz kwotę dopłaty..."
              aria-label={`Kwota symulowanej dopłaty do ${ticker} w PLN`}
              className="w-full h-10 pl-3 pr-11 rounded-lg bg-slate-900 border border-slate-700 text-white placeholder-slate-500 font-mono tabular-nums text-sm focus:border-cyan-400 focus:outline-hidden"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-400 pointer-events-none">
              PLN
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {PRESET_AMOUNTS.map((preset) => {
              const isActive = Math.abs(depositPLN - preset) < 0.01;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handlePresetClick(preset)}
                  className={`h-10 px-3 rounded-lg text-xs font-mono tabular-nums font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/50'
                      : 'bg-slate-900 text-slate-300 border border-slate-800 hover:border-slate-700 hover:text-white'
                  }`}
                >
                  +{preset.toLocaleString('pl-PL')} zł
                </button>
              );
            })}
          </div>
        </div>

        {/* Optional Custom Buy Price Row */}
        {showCustomPrice && (
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
            <span className="text-slate-400">
              Cena zakupu dopłaty (domyślnie bieżąca {safeFixed(currentPrice, 2)} {currency}):
            </span>
            <div className="relative w-36">
              <input
                type="text"
                inputMode="decimal"
                value={draftBuyPrice}
                onChange={(e) => handleCustomPriceInput(e.target.value)}
                placeholder={safeFixed(currentPrice, 2)}
                aria-label={`Zakładana cena zakupu ${ticker}`}
                className="w-full h-9 pl-2.5 pr-11 rounded-lg bg-slate-900 border border-slate-700 text-white placeholder-slate-500 font-mono tabular-nums text-xs focus:border-cyan-400 focus:outline-hidden"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-mono text-slate-400 pointer-events-none">
                {currency}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Live Simulation Output */}
      {sim && (
        <div className="pt-2.5 border-t border-slate-800/80 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-300">
              Po dopłacie{' '}
              <strong className="font-mono text-cyan-300">
                +{formatPLN(sim.depositPLN, false)}
              </strong>{' '}
              po cenie{' '}
              <strong className="font-mono text-white">
                {safeFixed(sim.assumedBuyPrice, 2)} {currency}
              </strong>{' '}
              (dokupisz{' '}
              <strong className="font-mono text-emerald-400">
                +{safeFixed(sim.addedUnits, 4)} szt.
              </strong>
              ):
            </span>
            <span className="text-[11px] font-mono text-slate-400">
              Cel: max {safeFixed(sim.targetMaxPrice, 2)} {currency}
            </span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 font-mono tabular-nums">
            {/* 1. New weighted avg buy price */}
            <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
              <div className="text-[10px] font-sans text-slate-400">Nowa średnia cena</div>
              <div className="text-sm sm:text-base font-bold text-amber-300 mt-0.5">
                {safeFixed(sim.newAvgBuyPrice, 2)} {currency}
              </div>
              <div
                className={`text-[10px] mt-0.5 ${
                  sim.avgBuyPriceChange <= 0 ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                było {safeFixed(avgBuyPrice, 2)} ({sim.avgBuyPriceChange > 0 ? '+' : ''}
                {safeFixed(sim.avgBuyPriceChange, 2)})
              </div>
            </div>

            {/* 2. Position value right after deposit */}
            <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
              <div className="text-[10px] font-sans text-slate-400">Portfel tego ETF dziś</div>
              <div className="text-sm sm:text-base font-bold text-white mt-0.5">
                {formatPLN(sim.newCurrentValuePLN)}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                Łącznie {safeFixed(sim.newTotalUnits, 4)} szt.
              </div>
            </div>

            {/* 3. Value when ETF reaches highest buy price */}
            <div className="p-2.5 rounded-lg bg-slate-900 border border-cyan-500/40">
              <div className="text-[10px] font-sans text-cyan-300">
                Wartość przy cenie max
              </div>
              <div className="text-sm sm:text-base font-bold text-cyan-300 mt-0.5">
                {formatPLN(sim.newValueAtMaxPLN)}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                bez dopłaty: {formatPLN(sim.oldValueAtMaxPLN, false)}
              </div>
            </div>

            {/* 4. Total profit at max price + pure deposit profit */}
            <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
              <div className="text-[10px] font-sans text-slate-400">
                Zysk całkowity przy max
              </div>
              <div
                className={`text-sm sm:text-base font-bold mt-0.5 ${
                  sim.newProfitAtMaxPLN >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {sim.newProfitAtMaxPLN >= 0 ? '+' : ''}
                {formatPLN(sim.newProfitAtMaxPLN)}
              </div>
              <div className="text-[10px] text-emerald-400 mt-0.5">
                Z samej dopłaty: {sim.depositProfitAtMaxPLN >= 0 ? '+' : ''}
                {formatPLN(sim.depositProfitAtMaxPLN, false)} (
                {formatPercent(sim.depositProfitAtMaxPercent)})
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
