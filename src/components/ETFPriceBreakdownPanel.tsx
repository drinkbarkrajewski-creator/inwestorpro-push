import React, { useMemo, useState } from 'react';
import {
  Calculator,
  ChevronDown,
  ChevronUp,
  Edit2,
  Layers,
  RotateCcw,
  Target,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { CurrencyRates, FXValuationConfig, Transaction } from '../types/investment';
import {
  calculateGroupedETFStats,
  formatPercent,
  formatPLN,
  GroupedETFBreakdown,
  safeFixed,
  simulateETFDepositToMaxBuy,
} from '../utils/calculations';
import { ExplainedTile } from './TileHelp';
import { ETFDepositSimulator } from './ETFDepositSimulator';

interface ETFPriceBreakdownPanelProps {
  transactions: Transaction[];
  rates: CurrencyRates;
  fxConfig?: FXValuationConfig;
  onEditTransaction?: (tx: Transaction) => void;
  onDeleteTransaction?: (id: string) => void;
}

function getPurchaseCountLabel(count: number): string {
  if (count === 1) return '1 zakup';
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} zakupy`;
  }
  return `${count} zakupów`;
}

export const ETFPriceBreakdownPanel: React.FC<ETFPriceBreakdownPanelProps> = ({
  transactions,
  rates,
  fxConfig,
  onEditTransaction,
  onDeleteTransaction,
}) => {
  const [filterMode, setFilterMode] = useState<'all' | 'multi'>('all');
  const [expandedTickers, setExpandedTickers] = useState<Record<string, boolean>>({});
  const [simulatedDeposits, setSimulatedDeposits] = useState<
    Record<string, { depositPLN: number; customBuyPrice?: number }>
  >({});

  const groupedETFs = useMemo(() => {
    const raw = calculateGroupedETFStats(transactions, rates, fxConfig);
    // Prioritize multi-purchase ETFs first, then sort by current PLN value descending
    return [...raw].sort((a, b) => {
      const aMulti = a.purchaseCount > 1 ? 1 : 0;
      const bMulti = b.purchaseCount > 1 ? 1 : 0;
      if (aMulti !== bMulti) return bMulti - aMulti;
      return b.currentValuePLN - a.currentValuePLN;
    });
  }, [transactions, rates, fxConfig]);

  const etfPortfolioSim = useMemo(() => {
    let totalDepositPLN = 0;
    let totalInvestedBeforePLN = 0;
    let totalCurrentBeforePLN = 0;
    let totalCurrentAfterPLN = 0;
    let totalAtMaxBeforePLN = 0;
    let totalAtMaxAfterPLN = 0;
    let totalDepositProfitAtMaxPLN = 0;

    groupedETFs.forEach((item) => {
      totalInvestedBeforePLN += item.totalInvestedPLN;
      totalCurrentBeforePLN += item.currentValuePLN;
      totalAtMaxBeforePLN += item.valueAtMaxBuyPricePLN;

      const entry = simulatedDeposits[item.ticker];
      const dep = entry && entry.depositPLN > 0 ? entry.depositPLN : 0;
      if (dep > 0) {
        totalDepositPLN += dep;
        const sim = simulateETFDepositToMaxBuy({
          totalUnits: item.totalUnits,
          totalInvestedPLN: item.totalInvestedPLN,
          avgBuyPrice: item.avgBuyPrice,
          currentPrice: item.currentPrice,
          maxBuyPrice: item.maxBuyPrice,
          exchangeRate: item.exchangeRate,
          fxFeePercent: item.fxFeePercent,
          currentValuePLN: item.currentValuePLN,
          depositPLN: dep,
          customBuyPrice: entry?.customBuyPrice,
        });
        totalCurrentAfterPLN += sim.newCurrentValuePLN;
        totalAtMaxAfterPLN += sim.newValueAtMaxPLN;
        totalDepositProfitAtMaxPLN += sim.depositProfitAtMaxPLN;
      } else {
        totalCurrentAfterPLN += item.currentValuePLN;
        totalAtMaxAfterPLN += item.valueAtMaxBuyPricePLN;
      }
    });

    const totalInvestedAfterPLN = totalInvestedBeforePLN + totalDepositPLN;
    const totalProfitAtMaxAfterPLN = totalAtMaxAfterPLN - totalInvestedAfterPLN;
    const totalProfitAtMaxAfterPct =
      totalInvestedAfterPLN > 0 ? (totalProfitAtMaxAfterPLN / totalInvestedAfterPLN) * 100 : 0;

    return {
      totalDepositPLN,
      totalCurrentBeforePLN,
      totalCurrentAfterPLN,
      totalAtMaxBeforePLN,
      totalAtMaxAfterPLN,
      totalProfitAtMaxAfterPLN,
      totalProfitAtMaxAfterPct,
      totalDepositProfitAtMaxPLN,
    };
  }, [groupedETFs, simulatedDeposits]);

  const multiBuyCount = useMemo(
    () => groupedETFs.filter((item) => item.purchaseCount > 1).length,
    [groupedETFs]
  );

  const visibleETFs = useMemo(() => {
    if (filterMode === 'multi' && multiBuyCount > 0) {
      return groupedETFs.filter((item) => item.purchaseCount > 1);
    }
    return groupedETFs;
  }, [groupedETFs, filterMode, multiBuyCount]);

  if (groupedETFs.length === 0) {
    return null;
  }

  const toggleTicker = (ticker: string) => {
    setExpandedTickers((prev) => ({
      ...prev,
      [ticker]: !prev[ticker],
    }));
  };

  const renderPriceRangeBar = (item: GroupedETFBreakdown) => {
    const prices = [item.minBuyPrice, item.avgBuyPrice, item.maxBuyPrice, item.currentPrice].filter(
      (p) => Number.isFinite(p) && p > 0
    );
    if (prices.length === 0) return null;

    const rangeMin = Math.min(...prices);
    const rangeMax = Math.max(...prices);
    const span = rangeMax - rangeMin;
    if (span <= 0.0001) return null;

    const toPct = (val: number) =>
      Math.max(2, Math.min(98, ((val - rangeMin) / span) * 100));

    const minPos = toPct(item.minBuyPrice);
    const avgPos = toPct(item.avgBuyPrice);
    const maxPos = toPct(item.maxBuyPrice);
    const curPos = toPct(item.currentPrice);

    return (
      <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="text-slate-300 font-medium">
            Położenie kursu względem Twoich zakupów ({item.currency})
          </span>
          <div className="flex flex-wrap items-center gap-3 font-mono text-[10px]">
            <span className="text-emerald-400">
              Min: {safeFixed(item.minBuyPrice, 2)}
            </span>
            <span className="text-amber-300">
              Śr.: {safeFixed(item.avgBuyPrice, 2)}
            </span>
            <span className="text-cyan-400">
              Kurs: {safeFixed(item.currentPrice, 2)}
            </span>
            <span className="text-violet-300">
              Max: {safeFixed(item.maxBuyPrice, 2)}
            </span>
          </div>
        </div>

        <div className="relative h-6 flex items-center">
          {/* Base track */}
          <div className="w-full h-1.5 rounded-full bg-slate-800 relative">
            {/* Highlighted buy range from minBuyPrice to maxBuyPrice */}
            <div
              className="absolute top-0 h-1.5 rounded-full bg-slate-700"
              style={{
                left: `${Math.min(minPos, maxPos)}%`,
                width: `${Math.max(2, Math.abs(maxPos - minPos))}%`,
              }}
            />

            {/* Min purchase marker */}
            <div
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-emerald-400 border border-slate-950"
              style={{ left: `${minPos}%` }}
              title={`Najniższa cena zakupu: ${safeFixed(item.minBuyPrice, 2)} ${item.currency}`}
            />

            {/* Max purchase marker */}
            <div
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-violet-400 border border-slate-950"
              style={{ left: `${maxPos}%` }}
              title={`Najwyższa cena zakupu: ${safeFixed(item.maxBuyPrice, 2)} ${item.currency}`}
            />

            {/* Weighted Average purchase marker */}
            <div
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-1 h-4 rounded-sm bg-amber-400"
              style={{ left: `${avgPos}%` }}
              title={`Średnia cena zakupu (ważona): ${safeFixed(item.avgBuyPrice, 2)} ${item.currency}`}
            />

            {/* Current market price marker */}
            <div
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-cyan-400 border-2 border-slate-950 shadow-sm"
              style={{ left: `${curPos}%` }}
              title={`Aktualna cena ETF: ${safeFixed(item.currentPrice, 2)} ${item.currency}`}
            />
          </div>
        </div>
      </div>
    );
  };

  return (
    <section className="space-y-4">
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-white tracking-tight flex items-center gap-2">
            <Target className="w-4 h-4 text-cyan-400 shrink-0" />
            <span>Szczegółowa rozpiska cen ETF i symulacja szczytu zakupu</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Aktualny kurs, najniższa, średnia ważona i najwyższa cena zakupu oraz wycena pozycji po powrocie do najwyższej ceny zakupu
          </p>
        </div>

        {multiBuyCount > 0 && multiBuyCount < groupedETFs.length && (
          <div className="inline-flex items-center p-1 rounded-lg bg-slate-900 border border-slate-800 text-xs">
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                filterMode === 'all'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Wszystkie ETF ({groupedETFs.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('multi')}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                filterMode === 'multi'
                  ? 'bg-slate-800 text-cyan-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Wielokrotne zakupy ({multiBuyCount})
            </button>
          </div>
        )}
      </div>

      {/* Portfolio-wide ETF Deposit Simulation Summary */}
      {etfPortfolioSim.totalDepositPLN > 0 && (
        <div className="p-4 sm:p-5 rounded-2xl bg-slate-900 border border-cyan-500/40 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calculator className="w-4 h-4 text-cyan-400 shrink-0" />
              <h3 className="text-sm font-bold text-white">
                Symulacja portfela ETF po dopłacie{' '}
                <span className="font-mono text-cyan-300">
                  +{formatPLN(etfPortfolioSim.totalDepositPLN, false)}
                </span>
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setSimulatedDeposits({})}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Wyczyść symulację</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono tabular-nums">
            <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
              <div className="text-[11px] font-sans text-slate-400">
                Portfel ETF dziś po dopłacie
              </div>
              <div className="text-lg font-bold text-white mt-0.5">
                {formatPLN(etfPortfolioSim.totalCurrentAfterPLN)}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                teraz: {formatPLN(etfPortfolioSim.totalCurrentBeforePLN, false)}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950/70 border border-cyan-500/35">
              <div className="text-[11px] font-sans text-cyan-300">
                Wartość ETF przy najwyższych cenach zakupu
              </div>
              <div className="text-lg font-bold text-cyan-300 mt-0.5">
                {formatPLN(etfPortfolioSim.totalAtMaxAfterPLN)}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                bez dopłaty: {formatPLN(etfPortfolioSim.totalAtMaxBeforePLN, false)}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
              <div className="text-[11px] font-sans text-slate-400">
                Zysk całkowity ETF przy cenach max
              </div>
              <div
                className={`text-lg font-bold mt-0.5 ${
                  etfPortfolioSim.totalProfitAtMaxAfterPLN >= 0
                    ? 'text-emerald-400'
                    : 'text-rose-400'
                }`}
              >
                {etfPortfolioSim.totalProfitAtMaxAfterPLN >= 0 ? '+' : ''}
                {formatPLN(etfPortfolioSim.totalProfitAtMaxAfterPLN)}
              </div>
              <div className="text-[11px] text-emerald-400 mt-0.5">
                Z samej dopłaty:{' '}
                {etfPortfolioSim.totalDepositProfitAtMaxPLN >= 0 ? '+' : ''}
                {formatPLN(etfPortfolioSim.totalDepositProfitAtMaxPLN, false)} (
                {formatPercent(etfPortfolioSim.totalProfitAtMaxAfterPct)} łącznie)
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Breakdown Cards */}
      <div className="space-y-4">
        {visibleETFs.map((item) => {
          const isExpanded = Boolean(expandedTickers[item.ticker]);
          const isProfitNow = item.currentProfitGrossPLN >= 0;
          const isProfitAtMax = item.profitAtMaxBuyVsInvestedPLN >= 0;
          const simEntry = simulatedDeposits[item.ticker];

          return (
            <div
              key={item.ticker}
              className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden"
            >
              {/* ETF Card Top Header */}
              <div className="p-4 sm:p-5 border-b border-slate-800/80 bg-slate-950/50 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-cyan-950/80 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0">
                    <Layers className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base sm:text-lg font-bold font-mono text-white">
                        {item.ticker}
                      </h3>
                      <span className="text-xs font-mono text-cyan-300 font-semibold">
                        {getPurchaseCountLabel(item.purchaseCount)}
                      </span>
                      <span className="text-xs font-mono text-slate-400">
                        · {safeFixed(item.totalUnits, 4)} szt.
                      </span>
                      <span className="text-xs font-mono text-slate-500">
                        · {item.exchange} ({item.currency})
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 truncate mt-0.5">{item.name}</p>
                  </div>
                </div>

                <div className="flex items-center gap-5 font-mono tabular-nums">
                  <div className="text-right">
                    <div className="text-[11px] font-sans text-slate-400">
                      Aktualna wartość pozycji
                    </div>
                    <div className="text-base sm:text-lg font-bold text-white">
                      {formatPLN(item.currentValuePLN)}
                    </div>
                    <div
                      className={`text-xs font-semibold ${
                        isProfitNow ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {isProfitNow ? '+' : ''}
                      {formatPLN(item.currentProfitGrossPLN, false)} (
                      {formatPercent(item.currentProfitPercent)})
                    </div>
                  </div>
                </div>
              </div>

              {/* Card Body */}
              <div className="p-4 sm:p-5 space-y-4">
                {/* 4 Price Breakdown KPI Tiles */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <ExplainedTile
                    title={`Aktualna cena — ${item.ticker}`}
                    purpose="Bieżąca cena rynkowa 1 jednostki tego ETF używana do wyceny Twojego portfela."
                    formula={`1 szt. = ${safeFixed(item.currentPrice, 2)} ${item.currency} × ${safeFixed(item.exchangeRate, 4)} zł${item.fxFeePercent > 0 ? ` × (1 − ${safeFixed(item.fxFeePercent, 2)}%)` : ''} = ${formatPLN(item.currentPricePLN)}.`}
                    activeNote={`Różnica względem średniej ceny zakupu: ${formatPercent(item.currentVsAvgPricePercent)}`}
                  >
                    <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 h-full">
                      <div className="text-[11px] font-mono uppercase text-slate-400">
                        Aktualna cena ETF
                      </div>
                      <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-cyan-400 mt-1">
                        {safeFixed(item.currentPrice, 2)}{' '}
                        <span className="text-xs text-slate-400">{item.currency}</span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center justify-between gap-1 text-[11px] font-mono tabular-nums">
                        <span className="text-slate-400">
                          {formatPLN(item.currentPricePLN)} / szt.
                        </span>
                        <span
                          className={
                            item.currentVsAvgPricePercent >= 0
                              ? 'text-emerald-400 font-semibold'
                              : 'text-rose-400 font-semibold'
                          }
                        >
                          {formatPercent(item.currentVsAvgPricePercent)} vs śr.
                        </span>
                      </div>
                    </div>
                  </ExplainedTile>

                  <ExplainedTile
                    title={`Najniższa cena zakupu — ${item.ticker}`}
                    purpose="Najtańsza jednostkowa cena, po jakiej udało Ci się kupić ten ETF."
                    formula={`Najniższy zakup z dnia ${item.minBuyDate}: ${safeFixed(item.minBuyPrice, 2)} ${item.currency} (${formatPLN(item.minBuyPricePLN)} po bieżącym kursie).`}
                  >
                    <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 h-full">
                      <div className="text-[11px] font-mono uppercase text-slate-400">
                        Najniższa cena zakupu
                      </div>
                      <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-emerald-400 mt-1">
                        {safeFixed(item.minBuyPrice, 2)}{' '}
                        <span className="text-xs text-slate-400">{item.currency}</span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center justify-between gap-1 text-[11px] font-mono tabular-nums text-slate-400">
                        <span>{formatPLN(item.minBuyPricePLN)} / szt.</span>
                        <span>{item.minBuyDate}</span>
                      </div>
                    </div>
                  </ExplainedTile>

                  <ExplainedTile
                    title={`Średnia cena zakupu (ważona) — ${item.ticker}`}
                    purpose="Średni koszt nabycia 1 jednostki uwzględniający wielkość każdej transzy (im większy zakup, tym większa waga)."
                    formula={`Suma (ilość × cena zakupu) ÷ łączna liczba sztuk (${safeFixed(item.totalUnits, 4)} szt.) = ${safeFixed(item.avgBuyPrice, 2)} ${item.currency}. Średni koszt w PLN: ${formatPLN(item.avgBuyPricePLN)} / szt.`}
                    activeNote={`Łączny wkład historyczny: ${formatPLN(item.totalInvestedPLN)}`}
                  >
                    <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 h-full">
                      <div className="text-[11px] font-mono uppercase text-slate-400">
                        Średnia cena (ważona)
                      </div>
                      <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-amber-300 mt-1">
                        {safeFixed(item.avgBuyPrice, 2)}{' '}
                        <span className="text-xs text-slate-400">{item.currency}</span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center justify-between gap-1 text-[11px] font-mono tabular-nums text-slate-400">
                        <span>{formatPLN(item.avgBuyPricePLN)} / szt.</span>
                        <span>Wkład: {formatPLN(item.totalInvestedPLN, false)}</span>
                      </div>
                    </div>
                  </ExplainedTile>

                  <ExplainedTile
                    title={`Najwyższa cena zakupu — ${item.ticker}`}
                    purpose="Najdroższa jednostkowa cena, po jakiej kupiłeś ten ETF — stanowi punkt odniesienia do symulacji powrotu do szczytu zakupu."
                    formula={`Najwyższy zakup z dnia ${item.maxBuyDate}: ${safeFixed(item.maxBuyPrice, 2)} ${item.currency} (${formatPLN(item.maxBuyPricePLN)} po bieżącym kursie).`}
                  >
                    <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 h-full">
                      <div className="text-[11px] font-mono uppercase text-slate-400">
                        Najwyższa cena zakupu
                      </div>
                      <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-violet-300 mt-1">
                        {safeFixed(item.maxBuyPrice, 2)}{' '}
                        <span className="text-xs text-slate-400">{item.currency}</span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center justify-between gap-1 text-[11px] font-mono tabular-nums text-slate-400">
                        <span>{formatPLN(item.maxBuyPricePLN)} / szt.</span>
                        <span>{item.maxBuyDate}</span>
                      </div>
                    </div>
                  </ExplainedTile>
                </div>

                {/* Visual Price Range Scale Bar (when multiple distinct prices exist) */}
                {renderPriceRangeBar(item)}

                {/* Target Scenario Box: Value when price reaches highest purchased unit price */}
                <ExplainedTile
                  title={`Wartość ${item.ticker} przy najwyższej cenie zakupu`}
                  purpose="Pokazuje, ile warta będzie cała Twoja pozycja w tym ETF, gdy jego kurs osiągnie cenę Twojego najdroższego zakupu — przy Twojej niższej średniej cenie zakupu."
                  formula={`${safeFixed(item.totalUnits, 4)} szt. × ${safeFixed(item.maxBuyPrice, 2)} ${item.currency} = ${safeFixed(item.valueAtMaxBuyPriceInCurrency, 2)} ${item.currency} × ${safeFixed(item.exchangeRate, 4)} zł${item.fxFeePercent > 0 ? ` × (1 − ${safeFixed(item.fxFeePercent, 2)}%)` : ''} = ${formatPLN(item.valueAtMaxBuyPricePLN)}.`}
                  activeNote={`Różnica między najwyższą a średnią ceną zakupu (${safeFixed(item.maxBuyPrice, 2)} vs ${safeFixed(item.avgBuyPrice, 2)} ${item.currency}) daje +${safeFixed(item.gainFromAvgToMaxPricePercent, 2)}% przewagi z uśredniania.`}
                >
                  <div className="p-4 rounded-xl bg-slate-950/80 border border-cyan-500/30 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <TrendingUp className="w-4 h-4 text-cyan-400 shrink-0" />
                        <span className="text-xs sm:text-sm font-semibold text-white">
                          Gdy kurs {item.ticker} dojdzie do najwyższej ceny zakupu (
                          <span className="font-mono text-violet-300">
                            {safeFixed(item.maxBuyPrice, 2)} {item.currency}
                          </span>
                          )
                        </span>
                      </div>
                      <span className="text-[11px] font-mono text-slate-400">
                        Przy Twojej średniej {safeFixed(item.avgBuyPrice, 2)} {item.currency} (
                        {safeFixed(item.totalUnits, 4)} szt.)
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono tabular-nums">
                      <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800">
                        <div className="text-[10px] font-sans uppercase tracking-wider text-slate-400">
                          Wartość pozycji przy cenie max
                        </div>
                        <div className="text-lg sm:text-xl font-bold text-white mt-1">
                          {formatPLN(item.valueAtMaxBuyPricePLN)}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {safeFixed(item.valueAtMaxBuyPriceInCurrency, 2)} {item.currency} (kurs{' '}
                          {safeFixed(item.exchangeRate, 4)} zł)
                        </div>
                      </div>

                      <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800">
                        <div className="text-[10px] font-sans uppercase tracking-wider text-slate-400">
                          Zysk względem Twojego wkładu (średniej)
                        </div>
                        <div
                          className={`text-lg sm:text-xl font-bold mt-1 ${
                            isProfitAtMax ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {isProfitAtMax ? '+' : ''}
                          {formatPLN(item.profitAtMaxBuyVsInvestedPLN)}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Cena max vs śr.:{' '}
                          <span className="text-emerald-400 font-semibold">
                            +{safeFixed(item.gainFromAvgToMaxPricePercent, 2)}%
                          </span>{' '}
                          · PLN: {formatPercent(item.profitAtMaxBuyVsInvestedPercent)}
                        </div>
                      </div>

                      <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800">
                        <div className="text-[10px] font-sans uppercase tracking-wider text-slate-400">
                          {item.isCurrentAboveMaxBuy
                            ? 'Przewaga aktualnego kursu nad max'
                            : 'Wzrost od dzisiejszej wyceny'}
                        </div>
                        {item.isCurrentAboveMaxBuy ? (
                          <>
                            <div className="text-lg sm:text-xl font-bold text-emerald-400 mt-1">
                              +{formatPLN(Math.abs(item.deltaFromCurrentToMaxBuyPLN))}
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              Kurs już powyżej najdroższego zakupu (
                              +{safeFixed(Math.abs(item.deltaFromCurrentToMaxBuyPercent), 2)}%)
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="text-lg sm:text-xl font-bold text-cyan-400 mt-1">
                              +{formatPLN(item.deltaFromCurrentToMaxBuyPLN)}
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              Do poziomu {safeFixed(item.maxBuyPrice, 2)} {item.currency} brakuje{' '}
                              +{safeFixed(item.deltaFromCurrentToMaxBuyPercent, 2)}%
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </ExplainedTile>

                {/* Interactive Additional Deposit Simulator ("What-if DCA") */}
                <ETFDepositSimulator
                  ticker={item.ticker}
                  currency={item.currency}
                  totalUnits={item.totalUnits}
                  totalInvestedPLN={item.totalInvestedPLN}
                  avgBuyPrice={item.avgBuyPrice}
                  currentPrice={item.currentPrice}
                  maxBuyPrice={item.maxBuyPrice}
                  exchangeRate={item.exchangeRate}
                  fxFeePercent={item.fxFeePercent}
                  currentValuePLN={item.currentValuePLN}
                  depositPLN={simEntry?.depositPLN || 0}
                  customBuyPrice={simEntry?.customBuyPrice}
                  onDepositChange={(amountPLN) =>
                    setSimulatedDeposits((prev) => {
                      if (amountPLN <= 0) {
                        const next = { ...prev };
                        delete next[item.ticker];
                        return next;
                      }
                      return {
                        ...prev,
                        [item.ticker]: {
                          ...prev[item.ticker],
                          depositPLN: amountPLN,
                        },
                      };
                    })
                  }
                  onCustomBuyPriceChange={(price) =>
                    setSimulatedDeposits((prev) => ({
                      ...prev,
                      [item.ticker]: {
                        depositPLN: prev[item.ticker]?.depositPLN || 0,
                        customBuyPrice: price,
                      },
                    }))
                  }
                />

                {/* Expandable Lot-by-Lot Purchase History */}
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => toggleTicker(item.ticker)}
                    className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-950/60 hover:bg-slate-800/70 border border-slate-800 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
                  >
                    <span>
                      Rozpiska wszystkich zakupów {item.ticker} ({getPurchaseCountLabel(item.purchaseCount)})
                    </span>
                    <span className="flex items-center gap-1.5 text-cyan-400 font-mono">
                      <span>{isExpanded ? 'Zwiń' : 'Pokaż transze'}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </span>
                  </button>

                  {isExpanded && (
                    <div className="mt-2 rounded-xl border border-slate-800 overflow-x-auto bg-slate-950/50">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-slate-950/90 text-slate-400 font-mono uppercase text-[10px] border-b border-slate-800">
                          <tr>
                            <th className="py-2.5 px-3.5">Data zakupu</th>
                            <th className="py-2.5 px-3 text-right">Ilość</th>
                            <th className="py-2.5 px-3 text-right">Cena zakupu</th>
                            <th className="py-2.5 px-3 text-right">Vs średnia</th>
                            <th className="py-2.5 px-3 text-right">Koszt (PLN)</th>
                            <th className="py-2.5 px-3 text-right">Wartość dziś</th>
                            <th className="py-2.5 px-3 text-right text-violet-300">
                              Przy cenie max
                            </th>
                            {(onEditTransaction || onDeleteTransaction) && (
                              <th className="py-2.5 px-3 text-center">Akcje</th>
                            )}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                          {item.lots.map((lot) => (
                            <tr
                              key={lot.tx.id}
                              className="hover:bg-slate-800/40 transition-colors"
                            >
                              <td className="py-2.5 px-3.5 text-slate-200 whitespace-nowrap">
                                {lot.date}
                              </td>
                              <td className="py-2.5 px-3 text-right text-slate-200 whitespace-nowrap">
                                {safeFixed(lot.quantity, 4)} szt.
                              </td>
                              <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                <span
                                  className={`font-semibold ${
                                    lot.isMinPrice
                                      ? 'text-emerald-400'
                                      : lot.isMaxPrice
                                      ? 'text-violet-300'
                                      : 'text-slate-200'
                                  }`}
                                >
                                  {safeFixed(lot.purchasePrice, 2)} {item.currency}
                                </span>
                                {lot.isMinPrice && (
                                  <span className="ml-1.5 text-[10px] font-sans text-emerald-400">
                                    (Min)
                                  </span>
                                )}
                                {lot.isMaxPrice && (
                                  <span className="ml-1.5 text-[10px] font-sans text-violet-300">
                                    (Max)
                                  </span>
                                )}
                              </td>
                              <td
                                className={`py-2.5 px-3 text-right whitespace-nowrap ${
                                  lot.diffVsAvgPricePercent <= 0
                                    ? 'text-emerald-400'
                                    : 'text-amber-300'
                                }`}
                              >
                                {formatPercent(lot.diffVsAvgPricePercent)}
                              </td>
                              <td className="py-2.5 px-3 text-right text-slate-300 whitespace-nowrap">
                                {formatPLN(lot.investedPLN, false)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-semibold text-white whitespace-nowrap">
                                {formatPLN(lot.currentValuePLN, false)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-semibold text-violet-300 whitespace-nowrap">
                                {formatPLN(lot.valueAtMaxBuyPLN, false)}
                              </td>
                              {(onEditTransaction || onDeleteTransaction) && (
                                <td className="py-2.5 px-3 text-center">
                                  <div className="flex items-center justify-center gap-1">
                                    {onEditTransaction && (
                                      <button
                                        type="button"
                                        onClick={() => onEditTransaction(lot.tx)}
                                        className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition-colors cursor-pointer"
                                        title="Edytuj zakup"
                                      >
                                        <Edit2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                    {onDeleteTransaction && (
                                      <button
                                        type="button"
                                        onClick={() => onDeleteTransaction(lot.tx.id)}
                                        className="p-1 text-slate-400 hover:text-rose-400 rounded hover:bg-slate-800 transition-colors cursor-pointer"
                                        title="Usuń zakup"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
