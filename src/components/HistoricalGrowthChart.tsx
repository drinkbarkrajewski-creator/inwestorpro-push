import React, { useMemo, useState } from 'react';
import {
  TrendingUp,
  Calendar,
  BookmarkCheck,
  Tag,
  Layers,
} from 'lucide-react';
import {
  CurrencyRates,
  FXValuationConfig,
  PortfolioValuationSnapshot,
  Transaction,
} from '../types/investment';
import {
  formatPercent,
  formatPLN,
  generateHistoricalPortfolioTimeline,
  generateTickerTimeline,
  getTodayISODate,
  parseSafeDate,
  safeFixed,
} from '../utils/calculations';
import { ExplainedTile } from './TileHelp';

type ChartRange = '1M' | '3M' | '6M' | 'YTD' | '1R' | 'ALL';

interface HistoricalGrowthChartProps {
  transactions: Transaction[];
  rates: CurrencyRates;
  inflationRate: number;
  fxConfig?: FXValuationConfig;
  snapshots?: PortfolioValuationSnapshot[];
  onSaveSnapshot?: () => void;
}

export const HistoricalGrowthChart: React.FC<HistoricalGrowthChartProps> = ({
  transactions,
  rates,
  inflationRate,
  fxConfig,
  snapshots,
  onSaveSnapshot,
}) => {
  const [selectedTicker, setSelectedTicker] = useState<string>('ALL');
  const [chartRange, setChartRange] = useState<ChartRange>('ALL');
  const [portfolioMode, setPortfolioMode] = useState<'value' | 'profit'>('value');
  const [tickerMode, setTickerMode] = useState<'price' | 'value'>('price');
  const [activePointIndex, setActivePointIndex] = useState<number | null>(null);

  const todayISO = getTodayISODate();

  // Unique tickers for quick selector
  const uniqueTickers = useMemo(() => {
    const map = new Map<string, { ticker: string; name: string; count: number }>();
    transactions.forEach((tx) => {
      const t = (tx.ticker || '').trim().toUpperCase();
      if (!t) return;
      const existing = map.get(t);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(t, { ticker: t, name: tx.name || t, count: 1 });
      }
    });
    return Array.from(map.values());
  }, [transactions]);

  // Reset selected ticker if removed
  const effectiveSelectedTicker =
    selectedTicker === 'ALL' || uniqueTickers.some((u) => u.ticker === selectedTicker)
      ? selectedTicker
      : 'ALL';

  const fullPortfolioTimeline = useMemo(
    () =>
      generateHistoricalPortfolioTimeline(
        transactions,
        rates,
        inflationRate,
        todayISO,
        fxConfig,
        snapshots
      ),
    [transactions, rates, inflationRate, todayISO, fxConfig, snapshots]
  );

  const fullTickerTimeline = useMemo(() => {
    if (effectiveSelectedTicker === 'ALL') return null;
    return generateTickerTimeline(
      transactions,
      effectiveSelectedTicker,
      rates,
      inflationRate,
      todayISO,
      fxConfig
    );
  }, [transactions, effectiveSelectedTicker, rates, inflationRate, todayISO, fxConfig]);

  // Filter any date-ordered array by selected ChartRange while ensuring >= 2 points when available
  const filterByRange = <T extends { date: string }>(items: T[]): T[] => {
    if (chartRange === 'ALL' || items.length <= 2) return items;
    const latestDateStr = items[items.length - 1].date;
    const endDt = parseSafeDate(latestDateStr, todayISO);
    const cutoff = new Date(endDt);

    if (chartRange === '1M') cutoff.setMonth(cutoff.getMonth() - 1);
    else if (chartRange === '3M') cutoff.setMonth(cutoff.getMonth() - 3);
    else if (chartRange === '6M') cutoff.setMonth(cutoff.getMonth() - 6);
    else if (chartRange === 'YTD') {
      cutoff.setMonth(0);
      cutoff.setDate(1);
    } else if (chartRange === '1R') cutoff.setFullYear(cutoff.getFullYear() - 1);

    const cutoffIso = cutoff.toISOString().split('T')[0];
    const filtered = items.filter((p) => p.date >= cutoffIso);
    if (filtered.length >= 2) return filtered;
    return items.slice(Math.max(0, items.length - Math.min(items.length, 4)));
  };

  const portfolioTimeline = useMemo(
    () => filterByRange(fullPortfolioTimeline),
    [fullPortfolioTimeline, chartRange]
  );

  const tickerPoints = useMemo(() => {
    if (!fullTickerTimeline) return [];
    return filterByRange(fullTickerTimeline.points);
  }, [fullTickerTimeline, chartRange]);

  const isTickerView = effectiveSelectedTicker !== 'ALL' && fullTickerTimeline !== null;

  type BuyListItem = {
    pointIdx: number;
    date: string;
    title: string;
    detail: string;
    vsAvg?: number;
  };

  // Compute all buy events visible on current chart for interactive pills below
  const buyListItems = useMemo<BuyListItem[]>(() => {
    const list: BuyListItem[] = [];
    if (isTickerView) {
      tickerPoints.forEach((pt, idx) => {
        pt.buyMarkers.forEach((m) => {
          list.push({
            pointIdx: idx,
            date: m.date,
            title: `${m.quantity} × ${safeFixed(m.purchasePrice, 2)} ${m.currency}`,
            detail: formatPLN(m.investedPLN, false),
            vsAvg: m.vsAvgPercent,
          });
        });
      });
    } else {
      portfolioTimeline.forEach((pt, idx) => {
        pt.buyEvents.forEach((ev) => {
          list.push({
            pointIdx: idx,
            date: pt.date,
            title: `${ev.ticker} · ${ev.quantity} szt.`,
            detail: `${safeFixed(ev.purchasePrice, 2)} ${ev.currency} (${formatPLN(ev.investedPLN, false)})`,
          });
        });
      });
    }
    return list;
  }, [isTickerView, tickerPoints, portfolioTimeline]);

  if (!isTickerView && portfolioTimeline.length === 0) return null;

  // SVG dimensions & geometry
  const width = 800;
  const height = 250;
  const padLeft = 64;
  const padRight = 28;
  const padTop = 22;
  const padBottom = 34;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const activeLen = isTickerView ? tickerPoints.length : portfolioTimeline.length;
  const clampedActiveIdx =
    activePointIndex !== null && activePointIndex < activeLen
      ? activePointIndex
      : activeLen - 1;

  const getX = (index: number) => {
    if (activeLen <= 1) return padLeft + chartW / 2;
    return padLeft + (index / (activeLen - 1)) * chartW;
  };

  // Compute min/max Y depending on view & mode
  let minVal = 0;
  let maxVal = 1000;

  if (isTickerView && fullTickerTimeline) {
    if (tickerMode === 'price') {
      const vals = tickerPoints.flatMap((p) => [
        p.marketPrice,
        p.avgPurchasePrice,
        ...p.buyMarkers.map((b) => b.purchasePrice),
      ]);
      const rawMin = Math.min(...vals);
      const rawMax = Math.max(...vals);
      const span = Math.max(1, rawMax - rawMin);
      minVal = Math.max(0, rawMin - span * 0.18);
      maxVal = rawMax + span * 0.18;
    } else {
      const vals = tickerPoints.flatMap((p) => [p.positionValuePLN, p.investedPLN]);
      minVal = 0;
      maxVal = Math.max(...vals, 500) * 1.1;
    }
  } else {
    if (portfolioMode === 'value') {
      const vals = portfolioTimeline.flatMap((p) => [p.valueGrossPLN, p.investedPLN]);
      minVal = 0;
      maxVal = Math.max(...vals, 1000) * 1.1;
    } else {
      const vals = portfolioTimeline.map((p) => p.profitPLN);
      const rawMin = Math.min(0, ...vals);
      const rawMax = Math.max(100, ...vals);
      const span = Math.max(100, rawMax - rawMin);
      minVal = rawMin < 0 ? rawMin - span * 0.12 : 0;
      maxVal = rawMax + span * 0.14;
    }
  }

  const getY = (val: number) => {
    const norm = (val - minVal) / (maxVal - minVal || 1);
    return padTop + chartH - norm * chartH;
  };

  const yTicks = [0, 0.25, 0.5, 0.75, 1.0].map((t) => {
    const val = minVal + t * (maxVal - minVal);
    return { val, y: getY(val) };
  });

  // Paths for current view
  let primaryPathStr = '';
  let secondaryPathStr = '';
  let areaPathStr = '';

  if (isTickerView && tickerPoints.length > 0) {
    if (tickerMode === 'price') {
      const marketPts = tickerPoints.map((p, idx) => `${getX(idx)},${getY(p.marketPrice)}`);
      const avgPts = tickerPoints.map((p, idx) => `${getX(idx)},${getY(p.avgPurchasePrice)}`);
      primaryPathStr = `M ${marketPts.join(' L ')}`;
      secondaryPathStr = `M ${avgPts.join(' L ')}`;
      areaPathStr = `M ${getX(0)},${getY(minVal)} L ${marketPts.join(' L ')} L ${getX(
        tickerPoints.length - 1
      )},${getY(minVal)} Z`;
    } else {
      const valPts = tickerPoints.map((p, idx) => `${getX(idx)},${getY(p.positionValuePLN)}`);
      const invPts = tickerPoints.map((p, idx) => `${getX(idx)},${getY(p.investedPLN)}`);
      primaryPathStr = `M ${valPts.join(' L ')}`;
      secondaryPathStr = `M ${invPts.join(' L ')}`;
      areaPathStr = `M ${getX(0)},${getY(0)} L ${valPts.join(' L ')} L ${getX(
        tickerPoints.length - 1
      )},${getY(0)} Z`;
    }
  } else if (portfolioTimeline.length > 0) {
    if (portfolioMode === 'value') {
      const valPts = portfolioTimeline.map((p, idx) => `${getX(idx)},${getY(p.valueGrossPLN)}`);
      const invPts = portfolioTimeline.map((p, idx) => `${getX(idx)},${getY(p.investedPLN)}`);
      primaryPathStr = `M ${valPts.join(' L ')}`;
      secondaryPathStr = `M ${invPts.join(' L ')}`;
      areaPathStr = `M ${getX(0)},${getY(0)} L ${valPts.join(' L ')} L ${getX(
        portfolioTimeline.length - 1
      )},${getY(0)} Z`;
    } else {
      const profPts = portfolioTimeline.map((p, idx) => `${getX(idx)},${getY(p.profitPLN)}`);
      const zeroPts = portfolioTimeline.map((_, idx) => `${getX(idx)},${getY(0)}`);
      primaryPathStr = `M ${profPts.join(' L ')}`;
      secondaryPathStr = `M ${zeroPts.join(' L ')}`;
      areaPathStr = `M ${getX(0)},${getY(0)} L ${profPts.join(' L ')} L ${getX(
        portfolioTimeline.length - 1
      )},${getY(0)} Z`;
    }
  }

  const currentPortfolioPoint = !isTickerView ? portfolioTimeline[clampedActiveIdx] : null;
  const currentTickerPoint = isTickerView ? tickerPoints[clampedActiveIdx] : null;

  const firstDateLabel = isTickerView
    ? tickerPoints[0]?.date || todayISO
    : portfolioTimeline[0]?.date || todayISO;

  return (
    <ExplainedTile
      title="Interaktywny Wykres Portfela, Zakupów i Średniej Ceny"
      purpose="Pokazuje wartość portfela lub wybranego instrumentu w każdym momencie czasu, zaznacza daty Twoich zakupów oraz śledzi średnią cenę zakupu."
      formula="Cały portfel = linia wartości rynkowej vs skumulowany kapitał wpłacony + punkty zakupów. Widok konkretnego aktywa = bieżąca cena rynkowa vs krocząca średnia ważona cena zakupu i pinezki transakcji."
    >
      <div className="p-4 sm:p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
        {/* Header Row */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-950/80 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-bold text-white tracking-tight">
                  {isTickerView
                    ? `${fullTickerTimeline?.ticker}: Cena Rynkowa, Zakupy i Średnia Cena`
                    : 'Wartość Portfela w Czasie & Znaczniki Zakupów'}
                </h2>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-950 text-emerald-300 border border-emerald-800/60">
                  {buyListItems.length} {buyListItems.length === 1 ? 'zakup' : 'zakupów'} na osi
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {isTickerView
                  ? `Krocząca średnia zakupu: ${safeFixed(
                      fullTickerTimeline?.finalAvgPurchasePrice,
                      2
                    )} ${fullTickerTimeline?.currency} · Kurs bieżący: ${safeFixed(
                      fullTickerTimeline?.currentUnitPrice,
                      2
                    )} ${fullTickerTimeline?.currency}`
                  : `Od pierwszej transakcji (${firstDateLabel}) do dziś — kliknij punkt lub znacznik, aby sprawdzić wycenę`}
              </p>
            </div>
          </div>

          {onSaveSnapshot && (
            <button
              type="button"
              onClick={onSaveSnapshot}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 hover:border-emerald-500/50 text-xs font-semibold text-emerald-300 hover:bg-emerald-950/40 transition-colors cursor-pointer"
              title="Zapisz dzisiejszą wartość portfela jako punkt historyczny na wykresie"
            >
              <BookmarkCheck className="w-3.5 h-3.5" />
              <span>Zapisz stan na dziś</span>
            </button>
          )}
        </div>

        {/* Controls Bar: Ticker Selector + Range Tabs + View Mode Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1 border-t border-slate-800/70">
          {/* Asset selector */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full py-1">
            <button
              type="button"
              onClick={() => {
                setSelectedTicker('ALL');
                setActivePointIndex(null);
              }}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer flex items-center gap-1.5 ${
                effectiveSelectedTicker === 'ALL'
                  ? 'bg-emerald-500 text-slate-950 font-bold'
                  : 'bg-slate-950 text-slate-300 border border-slate-800 hover:border-slate-700'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Cały portfel</span>
            </button>
            {uniqueTickers.map((u) => (
              <button
                key={u.ticker}
                type="button"
                onClick={() => {
                  setSelectedTicker(u.ticker);
                  setActivePointIndex(null);
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  effectiveSelectedTicker === u.ticker
                    ? 'bg-amber-400 text-slate-950 font-bold'
                    : 'bg-slate-950 text-slate-300 border border-slate-800 hover:border-amber-500/40 hover:text-amber-200'
                }`}
                title={`${u.name} (${u.count} zak.)`}
              >
                {u.ticker}
                <span className="ml-1 opacity-70 text-[10px]">({u.count})</span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Mode Toggle */}
            {!isTickerView ? (
              <div className="flex items-center p-0.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px]">
                <button
                  type="button"
                  onClick={() => setPortfolioMode('value')}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                    portfolioMode === 'value'
                      ? 'bg-slate-800 text-emerald-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Wartość i Zakupy
                </button>
                <button
                  type="button"
                  onClick={() => setPortfolioMode('profit')}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                    portfolioMode === 'profit'
                      ? 'bg-slate-800 text-cyan-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Zysk netto
                </button>
              </div>
            ) : (
              <div className="flex items-center p-0.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px]">
                <button
                  type="button"
                  onClick={() => setTickerMode('price')}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                    tickerMode === 'price'
                      ? 'bg-slate-800 text-amber-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Cena vs Średnia cena
                </button>
                <button
                  type="button"
                  onClick={() => setTickerMode('value')}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                    tickerMode === 'value'
                      ? 'bg-slate-800 text-emerald-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Wartość pozycji (PLN)
                </button>
              </div>
            )}

            {/* Range Selector */}
            <div className="flex items-center p-0.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] font-mono">
              {(['1M', '3M', '6M', 'YTD', '1R', 'ALL'] as ChartRange[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setChartRange(r);
                    setActivePointIndex(null);
                  }}
                  className={`px-2 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                    chartRange === r
                      ? 'bg-cyan-950 text-cyan-300 border border-cyan-500/40'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {r === 'ALL' ? 'Całość' : r}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Dynamic Hover / Tap KPI Inspector Banner */}
        {!isTickerView && currentPortfolioPoint && (
          <div className="p-3.5 rounded-xl bg-slate-950/85 border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-slate-300">
              <Calendar className="w-4 h-4 text-cyan-400 shrink-0" />
              <span>
                Moment:{' '}
                <strong className="text-white font-mono">
                  {currentPortfolioPoint.date} ({currentPortfolioPoint.label})
                </strong>
              </span>
              {currentPortfolioPoint.isTransactionDate && (
                <span className="px-2 py-0.5 rounded-md bg-cyan-950 text-cyan-300 border border-cyan-700/70 text-[10px] font-bold">
                  Zakup: {currentPortfolioPoint.transactionNotes}
                </span>
              )}
              {currentPortfolioPoint.isSnapshot && (
                <span className="px-2 py-0.5 rounded-md bg-emerald-950 text-emerald-300 border border-emerald-700/70 text-[10px] font-bold">
                  Zapisany stan
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
              <div>
                <span className="text-slate-400">Wpłacono: </span>
                <strong className="text-slate-200">
                  {formatPLN(currentPortfolioPoint.investedPLN, false)}
                </strong>
              </div>
              <div>
                <span className="text-slate-400">Wartość: </span>
                <strong className="text-emerald-400">
                  {formatPLN(currentPortfolioPoint.valueGrossPLN, false)}
                </strong>
              </div>
              <div>
                <span className="text-slate-400">Zysk: </span>
                <strong
                  className={
                    currentPortfolioPoint.profitPLN >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }
                >
                  {currentPortfolioPoint.profitPLN >= 0 ? '+' : ''}
                  {formatPLN(currentPortfolioPoint.profitPLN, false)}
                </strong>
              </div>
            </div>
          </div>
        )}

        {isTickerView && currentTickerPoint && fullTickerTimeline && (
          <div className="p-3.5 rounded-xl bg-slate-950/85 border border-amber-500/30 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-slate-300">
              <Tag className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                Data:{' '}
                <strong className="text-white font-mono">
                  {currentTickerPoint.date} ({currentTickerPoint.label})
                </strong>
              </span>
              {currentTickerPoint.isBuyDate &&
                currentTickerPoint.buyMarkers.map((bm) => (
                  <span
                    key={bm.id}
                    className="px-2 py-0.5 rounded-md bg-amber-950/90 text-amber-300 border border-amber-600/60 text-[10px] font-mono font-bold"
                  >
                    Zakup: {bm.quantity} szt. po {safeFixed(bm.purchasePrice, 2)} {bm.currency} (
                    {bm.vsAvgPercent >= 0 ? '+' : ''}
                    {safeFixed(bm.vsAvgPercent, 1)}% vs śr.)
                  </span>
                ))}
            </div>

            <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
              <div>
                <span className="text-slate-400">Cena rynkowa: </span>
                <strong className="text-emerald-400">
                  {safeFixed(currentTickerPoint.marketPrice, 2)} {fullTickerTimeline.currency}
                </strong>
              </div>
              <div>
                <span className="text-slate-400">Śr. cena zakupu: </span>
                <strong className="text-amber-400">
                  {safeFixed(currentTickerPoint.avgPurchasePrice, 2)} {fullTickerTimeline.currency}
                </strong>
              </div>
              <div>
                <span className="text-slate-400">Wartość pozycji: </span>
                <strong className="text-white">
                  {formatPLN(currentTickerPoint.positionValuePLN, false)}
                </strong>
              </div>
              <div>
                <span className="text-slate-400">Jednostek: </span>
                <strong className="text-cyan-300">{currentTickerPoint.cumulativeUnits}</strong>
              </div>
            </div>
          </div>
        )}

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono text-slate-300">
          {isTickerView && tickerMode === 'price' ? (
            <>
              <div className="flex items-center gap-1.5 text-emerald-400">
                <span className="w-3.5 h-0.5 bg-emerald-400 inline-block" />
                <span>Cena rynkowa ({fullTickerTimeline?.currency})</span>
              </div>
              <div className="flex items-center gap-1.5 text-amber-400">
                <span className="w-3.5 h-0.5 border-t-2 border-dashed border-amber-400 inline-block" />
                <span>
                  Średnia cena zakupu ({safeFixed(fullTickerTimeline?.finalAvgPurchasePrice, 2)}{' '}
                  {fullTickerTimeline?.currency})
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-cyan-300">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400 border border-slate-950 inline-block" />
                <span>Moment zakupu (cena transakcji)</span>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-1.5 text-emerald-400">
                <span className="w-3.5 h-0.5 bg-emerald-400 inline-block" />
                <span>
                  {portfolioMode === 'profit' && !isTickerView
                    ? 'Zysk netto (PLN)'
                    : 'Wartość rynkowa (PLN)'}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-slate-400">
                <span className="w-3.5 h-0.5 border-t border-dashed border-slate-400 inline-block" />
                <span>
                  {portfolioMode === 'profit' && !isTickerView
                    ? 'Poziom zero (0 zł)'
                    : 'Wpłacony kapitał (koszt)'}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-cyan-300">
                <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 inline-block" />
                <span>Moment zakupu (kliknij / najedź)</span>
              </div>
            </>
          )}
        </div>

        {/* SVG Chart */}
        <div className="w-full overflow-x-auto">
          <div className="min-w-[620px] relative">
            <svg
              className="w-full overflow-visible select-none"
              viewBox={`0 0 ${width} ${height}`}
            >
              <defs>
                <linearGradient id="growthAreaGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity="0.28" />
                  <stop offset="65%" stopColor="#06b6d4" stopOpacity="0.06" />
                  <stop offset="100%" stopColor="#0b0f17" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Y Grid lines */}
              {yTicks.map((tick, i) => (
                <g key={i}>
                  <line
                    x1={padLeft}
                    y1={tick.y}
                    x2={width - padRight}
                    y2={tick.y}
                    stroke="#1e293b"
                    strokeDasharray="3 3"
                    strokeWidth="1"
                  />
                  <text
                    x={padLeft - 8}
                    y={tick.y + 3.5}
                    textAnchor="end"
                    fill="#64748b"
                    fontSize="10"
                    fontFamily="monospace"
                  >
                    {isTickerView && tickerMode === 'price'
                      ? `${safeFixed(tick.val, 1)} ${fullTickerTimeline?.currency || ''}`
                      : tick.val >= 1000 || tick.val <= -1000
                      ? `${(tick.val / 1000).toFixed(1)}k`
                      : `${Math.round(tick.val)} zł`}
                  </text>
                </g>
              ))}

              {/* Final Average Price horizontal guide in Single Ticker Price mode */}
              {isTickerView && tickerMode === 'price' && fullTickerTimeline && (
                <g>
                  <line
                    x1={padLeft}
                    y1={getY(fullTickerTimeline.finalAvgPurchasePrice)}
                    x2={width - padRight}
                    y2={getY(fullTickerTimeline.finalAvgPurchasePrice)}
                    stroke="#f59e0b"
                    strokeOpacity="0.35"
                    strokeDasharray="2 4"
                    strokeWidth="1.2"
                  />
                </g>
              )}

              {/* Area fill */}
              {areaPathStr && <path d={areaPathStr} fill="url(#growthAreaGradient)" />}

              {/* Secondary Line (Invested Capital OR Rolling Average Purchase Price) */}
              {secondaryPathStr && (
                <path
                  d={secondaryPathStr}
                  fill="none"
                  stroke={isTickerView && tickerMode === 'price' ? '#f59e0b' : '#64748b'}
                  strokeWidth={isTickerView && tickerMode === 'price' ? '2.5' : '2'}
                  strokeDasharray="5 4"
                />
              )}

              {/* Primary Line */}
              {primaryPathStr && (
                <path
                  d={primaryPathStr}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* Interactive Data Nodes & Buy Pins */}
              {!isTickerView &&
                portfolioTimeline.map((point, idx) => {
                  const cx = getX(idx);
                  const cy = getY(
                    portfolioMode === 'value' ? point.valueGrossPLN : point.profitPLN
                  );
                  const isActive = clampedActiveIdx === idx;

                  return (
                    <g
                      key={point.date + idx}
                      className="cursor-pointer"
                      onMouseEnter={() => setActivePointIndex(idx)}
                      onClick={() => setActivePointIndex(idx)}
                    >
                      <rect
                        x={cx - 10}
                        y={padTop}
                        width="20"
                        height={chartH}
                        fill="transparent"
                      />
                      {isActive && (
                        <line
                          x1={cx}
                          y1={padTop}
                          x2={cx}
                          y2={padTop + chartH}
                          stroke="#06b6d4"
                          strokeWidth="1.5"
                          strokeDasharray="2 2"
                        />
                      )}

                      {point.isTransactionDate ? (
                        <g>
                          <circle
                            cx={cx}
                            cy={cy}
                            r={isActive ? 7 : 5}
                            fill="#06b6d4"
                            stroke="#0f172a"
                            strokeWidth="2"
                          />
                          <circle
                            cx={cx}
                            cy={cy}
                            r={9}
                            fill="none"
                            stroke="#06b6d4"
                            strokeOpacity="0.45"
                          />
                        </g>
                      ) : point.isSnapshot ? (
                        <circle
                          cx={cx}
                          cy={cy}
                          r={isActive ? 6 : 4}
                          fill="#10b981"
                          stroke="#0f172a"
                          strokeWidth="1.5"
                        />
                      ) : (
                        <circle
                          cx={cx}
                          cy={cy}
                          r={isActive ? 5 : 2}
                          fill={isActive ? '#10b981' : '#1e293b'}
                          stroke="#10b981"
                          strokeWidth={isActive ? 2 : 1}
                        />
                      )}
                    </g>
                  );
                })}

              {isTickerView &&
                tickerPoints.map((point, idx) => {
                  const cx = getX(idx);
                  const cy = getY(
                    tickerMode === 'price' ? point.marketPrice : point.positionValuePLN
                  );
                  const isActive = clampedActiveIdx === idx;

                  return (
                    <g
                      key={point.date + idx}
                      className="cursor-pointer"
                      onMouseEnter={() => setActivePointIndex(idx)}
                      onClick={() => setActivePointIndex(idx)}
                    >
                      <rect
                        x={cx - 10}
                        y={padTop}
                        width="20"
                        height={chartH}
                        fill="transparent"
                      />
                      {isActive && (
                        <line
                          x1={cx}
                          y1={padTop}
                          x2={cx}
                          y2={padTop + chartH}
                          stroke="#f59e0b"
                          strokeWidth="1.5"
                          strokeDasharray="2 2"
                        />
                      )}

                      {point.isBuyDate ? (
                        <g>
                          {/* Pin at exact buy price when in price mode */}
                          {tickerMode === 'price' &&
                            point.buyMarkers.map((bm) => (
                              <circle
                                key={bm.id}
                                cx={cx}
                                cy={getY(bm.purchasePrice)}
                                r={isActive ? 7.5 : 5.5}
                                fill="#f59e0b"
                                stroke="#0f172a"
                                strokeWidth="2"
                              />
                            ))}
                          {tickerMode === 'value' && (
                            <circle
                              cx={cx}
                              cy={cy}
                              r={isActive ? 7 : 5}
                              fill="#f59e0b"
                              stroke="#0f172a"
                              strokeWidth="2"
                            />
                          )}
                          <circle
                            cx={cx}
                            cy={
                              tickerMode === 'price' && point.buyMarkers[0]
                                ? getY(point.buyMarkers[0].purchasePrice)
                                : cy
                            }
                            r={10}
                            fill="none"
                            stroke="#f59e0b"
                            strokeOpacity="0.4"
                          />
                        </g>
                      ) : (
                        <circle
                          cx={cx}
                          cy={cy}
                          r={isActive ? 5 : 2}
                          fill={isActive ? '#10b981' : '#1e293b'}
                          stroke="#10b981"
                          strokeWidth={isActive ? 2 : 1}
                        />
                      )}
                    </g>
                  );
                })}

              {/* X-axis Labels */}
              {(isTickerView ? tickerPoints : portfolioTimeline)
                .filter(
                  (_, idx, arr) =>
                    idx === 0 || idx === arr.length - 1 || idx % Math.max(1, Math.ceil(arr.length / 5)) === 0
                )
                .map((point, idx) => {
                  const sourceArr = isTickerView ? tickerPoints : portfolioTimeline;
                  const actualIdx = sourceArr.findIndex((p) => p.date === point.date);
                  const x = getX(actualIdx);
                  return (
                    <text
                      key={point.date + idx}
                      x={x}
                      y={height - 10}
                      textAnchor="middle"
                      fill="#94a3b8"
                      fontSize="10"
                      fontFamily="monospace"
                    >
                      {point.label}
                    </text>
                  );
                })}
            </svg>
          </div>
        </div>

        {/* Clickable Purchase Moments Timeline Strip */}
        {buyListItems.length > 0 && (
          <div className="pt-2 border-t border-slate-800/80 space-y-2">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span className="font-semibold text-slate-300">
                Momenty zakupów na wykresie (kliknij, aby podświetlić):
              </span>
              {isTickerView && fullTickerTimeline && (
                <span className="font-mono text-amber-300 font-bold">
                  Średnia cena zakupu: {safeFixed(fullTickerTimeline.finalAvgPurchasePrice, 2)}{' '}
                  {fullTickerTimeline.currency} ({formatPLN(fullTickerTimeline.finalAvgPurchasePricePLN)})
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
              {buyListItems.map((b, i) => {
                const isSelected = clampedActiveIdx === b.pointIdx;
                return (
                  <button
                    key={`${b.date}-${i}`}
                    type="button"
                    onClick={() => setActivePointIndex(b.pointIdx)}
                    className={`shrink-0 px-2.5 py-1.5 rounded-lg border text-left text-[11px] font-mono transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-cyan-950/90 border-cyan-400 text-white'
                        : 'bg-slate-950/80 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="text-cyan-400 font-bold">{b.date}</span>
                      <span className="text-white font-semibold">{b.title}</span>
                    </div>
                    <div className="text-[10px] text-slate-400 flex items-center gap-1.5">
                      <span>{b.detail}</span>
                      {b.vsAvg !== undefined && (
                        <span className={b.vsAvg <= 0 ? 'text-emerald-400' : 'text-amber-300'}>
                          ({formatPercent(b.vsAvg)} vs śr.)
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </ExplainedTile>
  );
};
