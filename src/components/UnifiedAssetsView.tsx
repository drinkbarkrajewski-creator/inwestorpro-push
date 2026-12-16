import React, { useState, useMemo } from 'react';
import {
  Shield,
  Layers,
  Coins,
  Calendar,
  Calculator,
  DollarSign,
  TrendingUp,
  Clock,
  Filter,
  Plus,
  Edit2,
  Trash2,
  Search,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Percent,
  CheckCircle2,
  BarChart3,
  ArrowUpRight,
  Info,
  RotateCcw,
} from 'lucide-react';
import {
  AccountType,
  CurrencyRates,
  PortfolioSummary,
  Transaction,
  UserGoals,
} from '../types/investment';
import {
  calculateBondValues,
  calculateETFValues,
  calculatePortfolioXIRR,
  formatPercent,
  formatPLN,
  getTodayISODate,
  parseSafeDate,
  safeFixed,
  safeNum,
  simulateETFDepositToMaxBuy,
} from '../utils/calculations';
import { ExplainedTile } from './TileHelp';
import { ETFDepositSimulator } from './ETFDepositSimulator';

interface UnifiedAssetsViewProps {
  transactions: Transaction[];
  rates: CurrencyRates;
  goals: UserGoals;
  summary: PortfolioSummary;
  onOpenAddModal: (type?: 'bond' | 'etf' | 'gold') => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
  onOpenScreenshotScanner?: () => void;
}

interface CalculatedAssetItem {
  tx: Transaction;
  type: 'bond' | 'etf' | 'gold';
  ticker: string;
  name: string;
  date: string;
  daysHeld: number;
  tenureText: string;
  quantity: number;
  quantityUnit: string;
  purchasePrice: number;
  currency: string;
  exchangeRateAtPurchase: number;
  commissionPLN: number;
  investedPLN: number;
  currentUnitPrice: number;
  currentValueGrossPLN: number;
  currentValueNetPLN: number;
  profitGrossPLN: number;
  profitNetPLN: number;
  profitPercent: number;
  notes?: string;
  accountType: AccountType;
  bondInfo?: {
    series: string;
    durationYears: number;
    currentInterestRate: number;
    firstYearRate: number;
    margin: number;
    capitalization: boolean;
    maturityDate: string;
    nextRateChangeDate: string;
    earlyRedemptionFee: number;
    accruedInterestNet: number;
  };
  etfInfo?: {
    exchange?: string;
    ter?: number;
    currentPriceInCurrency: number;
  };
}

export const UnifiedAssetsView: React.FC<UnifiedAssetsViewProps> = ({
  transactions,
  rates,
  goals,
  summary,
  onOpenAddModal,
  onEditTransaction,
  onDeleteTransaction,
  onOpenScreenshotScanner,
}) => {
  const [filterType, setFilterType] = useState<'all' | 'bond' | 'etf' | 'gold'>('all');
  const [filterAccount, setFilterAccount] = useState<'all' | 'IKE' | 'IKZE' | 'STANDARD'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'date-desc' | 'date-asc' | 'val-desc' | 'profit-desc'>('date-desc');
  const [viewMode, setViewMode] = useState<'grouped' | 'lots'>('grouped');
  const [expandedAssetId, setExpandedAssetId] = useState<string | null>(null);
  const [expandedGroupKey, setExpandedGroupKey] = useState<string | null>(null);
  const [simulatedDeposits, setSimulatedDeposits] = useState<
    Record<string, { depositPLN: number; customBuyPrice?: number }>
  >({});

  const asOfDateStr = getTodayISODate();
  const asOfDate = parseSafeDate(asOfDateStr);
  const fxConfig = useMemo(
    () => ({
      fxFeePercent: safeNum(goals.xtbFxFeePercent, 0),
      valuationOffsetPLN: safeNum(goals.xtbValuationOffsetPLN, 0),
    }),
    [goals.xtbFxFeePercent, goals.xtbValuationOffsetPLN]
  );

  // Calculate detailed performance for every single asset
  const calculatedItems = useMemo<CalculatedAssetItem[]>(() => {
    return transactions.map((t) => {
      const pDate = parseSafeDate(t.date, asOfDateStr);
      const diffMs = Math.max(0, asOfDate.getTime() - pDate.getTime());
      const daysHeld = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      const years = Math.floor(daysHeld / 365.25);
      const months = Math.floor((daysHeld % 365.25) / 30.4);

      let tenureText = '';
      if (years > 0 && months > 0) {
        tenureText = `${years} ${years === 1 ? 'rok' : years < 5 ? 'lata' : 'lat'} i ${months} m-cy`;
      } else if (years > 0) {
        tenureText = `${years} ${years === 1 ? 'rok' : years < 5 ? 'lata' : 'lat'}`;
      } else if (months > 0) {
        tenureText = `${months} ${months === 1 ? 'miesiąc' : 'miesięcy'}`;
      } else {
        tenureText = `${daysHeld} dni`;
      }

      if (t.type === 'bond' && t.bondDetails) {
        const bRes = calculateBondValues(
          t.bondDetails,
          t.quantity,
          t.date,
          goals.expectedInflationPercent,
          asOfDateStr,
          t.accountType
        );

        return {
          tx: t,
          type: 'bond',
          ticker: t.ticker,
          name: t.name,
          date: t.date,
          daysHeld,
          tenureText,
          quantity: t.quantity,
          quantityUnit: 'szt.',
          purchasePrice: t.purchasePrice,
          currency: 'PLN',
          exchangeRateAtPurchase: 1.0,
          commissionPLN: t.commission || 0,
          investedPLN: bRes.nominalInvested,
          currentUnitPrice: bRes.currentValueGross / Math.max(1, t.quantity),
          currentValueGrossPLN: bRes.currentValueGross,
          currentValueNetPLN: bRes.currentValueNet,
          profitGrossPLN: bRes.accruedInterestGross,
          profitNetPLN: bRes.accruedInterestNet,
          profitPercent: bRes.nominalInvested > 0 ? (bRes.accruedInterestNet / bRes.nominalInvested) * 100 : 0,
          notes: t.notes,
          accountType: t.accountType || 'STANDARD',
          bondInfo: {
            series: t.bondDetails.series,
            durationYears: t.bondDetails.durationYears,
            currentInterestRate: bRes.currentInterestRate,
            firstYearRate: t.bondDetails.firstYearRate,
            margin: t.bondDetails.margin,
            capitalization: t.bondDetails.capitalization,
            maturityDate: bRes.maturityDate,
            nextRateChangeDate: bRes.nextRateChangeDate,
            earlyRedemptionFee: t.bondDetails.earlyRedemptionFee,
            accruedInterestNet: bRes.accruedInterestNet,
          },
        };
      } else if (t.type === 'etf') {
        const eRes = calculateETFValues(t, rates, fxConfig);
        const cValNet = eRes.nominalInvestedPLN + eRes.profitNetPLN;

        return {
          tx: t,
          type: 'etf',
          ticker: t.ticker,
          name: t.name,
          date: t.date,
          daysHeld,
          tenureText,
          quantity: t.quantity,
          quantityUnit: 'j.',
          purchasePrice: t.purchasePrice,
          currency: t.currency,
          exchangeRateAtPurchase: t.exchangeRateAtPurchase || rates[t.currency] || 1.0,
          commissionPLN: t.commission || 0,
          investedPLN: eRes.nominalInvestedPLN,
          currentUnitPrice: eRes.currentPriceInCurrency,
          currentValueGrossPLN: eRes.currentValuePLN,
          currentValueNetPLN: cValNet,
          profitGrossPLN: eRes.profitPLN,
          profitNetPLN: eRes.profitNetPLN,
          profitPercent: eRes.profitPercent,
          notes: t.notes,
          accountType: t.accountType || 'STANDARD',
          etfInfo: {
            exchange: t.etfDetails?.exchange,
            ter: t.etfDetails?.ter,
            currentPriceInCurrency: eRes.currentPriceInCurrency,
          },
        };
      } else {
        // Gold / Kruszce
        const exRate = rates[t.currency] || 1.0;
        const pExRate = t.exchangeRateAtPurchase || exRate;
        const invested = t.quantity * t.purchasePrice * pExRate + (t.commission || 0);
        const curPrice = t.etfDetails?.currentPrice ?? t.purchasePrice;
        const fxFeePct = t.currency !== 'PLN' ? safeNum(fxConfig.fxFeePercent, 0) : 0;
        const grossVal = t.quantity * curPrice * exRate * (1 - fxFeePct / 100);
        const profitGross = grossVal - invested;
        const isTaxSheltered = t.accountType === 'IKE' || t.accountType === 'IKZE';
        const profitNet = profitGross > 0 ? (isTaxSheltered ? profitGross : profitGross * 0.81) : profitGross;

        return {
          tx: t,
          type: 'gold',
          ticker: t.ticker,
          name: t.name,
          date: t.date,
          daysHeld,
          tenureText,
          quantity: t.quantity,
          quantityUnit: 'uncji / g',
          purchasePrice: t.purchasePrice,
          currency: t.currency,
          exchangeRateAtPurchase: pExRate,
          commissionPLN: t.commission || 0,
          investedPLN: invested,
          currentUnitPrice: curPrice,
          currentValueGrossPLN: grossVal,
          currentValueNetPLN: invested + profitNet,
          profitGrossPLN: profitGross,
          profitNetPLN: profitNet,
          profitPercent: invested > 0 ? (profitGross / invested) * 100 : 0,
          notes: t.notes,
          accountType: t.accountType || 'STANDARD',
        };
      }
    });
  }, [transactions, rates, goals.expectedInflationPercent, fxConfig]);

  // Filtered and sorted list
  const filteredItems = useMemo(() => {
    return calculatedItems
      .filter((item) => {
        if (filterType !== 'all' && item.type !== filterType) return false;
        if (filterAccount !== 'all') {
          const itemAcc = item.tx.accountType || 'STANDARD';
          if (itemAcc !== filterAccount) return false;
        }
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchTicker = item.ticker.toLowerCase().includes(q);
          const matchName = item.name.toLowerCase().includes(q);
          const matchNotes = item.notes?.toLowerCase().includes(q) || false;
          if (!matchTicker && !matchName && !matchNotes) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'date-desc') return parseSafeDate(b.date).getTime() - parseSafeDate(a.date).getTime();
        if (sortBy === 'date-asc') return parseSafeDate(a.date).getTime() - parseSafeDate(b.date).getTime();
        if (sortBy === 'val-desc') return b.currentValueNetPLN - a.currentValueNetPLN;
        if (sortBy === 'profit-desc') return b.profitNetPLN - a.profitNetPLN;
        return 0;
      });
  }, [calculatedItems, filterType, filterAccount, searchQuery, sortBy]);

  // Aggregate stats for filtered view
  const totalFilteredInvested = filteredItems.reduce((acc, i) => acc + i.investedPLN, 0);
  const totalFilteredNetVal = filteredItems.reduce((acc, i) => acc + i.currentValueNetPLN, 0);
  const totalFilteredProfitNet = filteredItems.reduce((acc, i) => acc + i.profitNetPLN, 0);
  const totalFilteredProfitPct = totalFilteredInvested > 0 ? (totalFilteredProfitNet / totalFilteredInvested) * 100 : 0;

  // Grouped view by ticker/type (shows weighted average purchase price + XIRR + expandable lots)
  const groupedItems = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        type: 'bond' | 'etf' | 'gold';
        ticker: string;
        name: string;
        currency: string;
        quantityUnit: string;
        lots: CalculatedAssetItem[];
      }
    >();

    filteredItems.forEach((item) => {
      const k = `${item.type}::${item.ticker.trim().toUpperCase()}`;
      const existing = map.get(k);
      if (existing) {
        existing.lots.push(item);
      } else {
        map.set(k, {
          key: k,
          type: item.type,
          ticker: item.ticker.trim().toUpperCase(),
          name: item.name,
          currency: item.currency,
          quantityUnit: item.quantityUnit,
          lots: [item],
        });
      }
    });

    return Array.from(map.values())
      .map((g) => {
        const sortedLots = [...g.lots].sort(
          (a, b) => parseSafeDate(b.date).getTime() - parseSafeDate(a.date).getTime()
        );
        const totalQty = sortedLots.reduce((acc, l) => acc + l.quantity, 0);
        const weightedCostCurr = sortedLots.reduce(
          (acc, l) => acc + l.quantity * l.purchasePrice,
          0
        );
        const totalInvestedPLN = sortedLots.reduce((acc, l) => acc + l.investedPLN, 0);
        const totalValGrossPLN = sortedLots.reduce((acc, l) => acc + l.currentValueGrossPLN, 0);
        const totalValNetPLN = sortedLots.reduce((acc, l) => acc + l.currentValueNetPLN, 0);
        const totalProfitNetPLN = sortedLots.reduce((acc, l) => acc + l.profitNetPLN, 0);
        const avgPurchasePrice = totalQty > 0 ? weightedCostCurr / totalQty : 0;
        const avgPurchasePricePLN = totalQty > 0 ? totalInvestedPLN / totalQty : 0;
        const currentUnitPrice = sortedLots[0]?.currentUnitPrice ?? 0;
        const profitPercent =
          totalInvestedPLN > 0 ? (totalProfitNetPLN / totalInvestedPLN) * 100 : 0;
        const xirrPercent = calculatePortfolioXIRR(
          sortedLots.map((l) => l.tx),
          totalValGrossPLN,
          rates,
          asOfDateStr
        );

        // Min / Max buy prices & target value when price reaches highest purchased unit price
        let minBuyPrice = Infinity;
        let minBuyDate = sortedLots[0]?.date || '';
        let maxBuyPrice = -Infinity;
        let maxBuyDate = sortedLots[0]?.date || '';
        sortedLots.forEach((l) => {
          if (l.purchasePrice < minBuyPrice) {
            minBuyPrice = l.purchasePrice;
            minBuyDate = l.date;
          }
          if (l.purchasePrice > maxBuyPrice) {
            maxBuyPrice = l.purchasePrice;
            maxBuyDate = l.date;
          }
        });
        if (!Number.isFinite(minBuyPrice)) minBuyPrice = 0;
        if (!Number.isFinite(maxBuyPrice)) maxBuyPrice = 0;

        const currRate =
          g.currency === 'PLN'
            ? 1
            : safeNum(rates[g.currency as keyof CurrencyRates], 1) || 1;
        const fxFeePct =
          g.type === 'etf' && g.currency !== 'PLN'
            ? Math.max(0, Math.min(20, safeNum(fxConfig?.fxFeePercent, 0)))
            : 0;
        const fxNetFactor = 1 - fxFeePct / 100;

        const valueAtMaxBuyPriceInCurrency = totalQty * maxBuyPrice;
        const valueAtMaxBuyPricePLN = valueAtMaxBuyPriceInCurrency * currRate * fxNetFactor;
        const profitAtMaxBuyVsInvestedPLN = valueAtMaxBuyPricePLN - totalInvestedPLN;
        const profitAtMaxBuyVsInvestedPercent =
          totalInvestedPLN > 0 ? (profitAtMaxBuyVsInvestedPLN / totalInvestedPLN) * 100 : 0;
        const gainFromAvgToMaxPricePercent =
          avgPurchasePrice > 0 ? ((maxBuyPrice - avgPurchasePrice) / avgPurchasePrice) * 100 : 0;
        const deltaFromCurrentToMaxBuyPLN = valueAtMaxBuyPricePLN - totalValGrossPLN;
        const deltaFromCurrentToMaxBuyPercent =
          currentUnitPrice > 0 ? ((maxBuyPrice - currentUnitPrice) / currentUnitPrice) * 100 : 0;
        const isCurrentAboveMaxBuy = currentUnitPrice >= maxBuyPrice - 1e-6;

        return {
          ...g,
          lots: sortedLots,
          totalQty,
          avgPurchasePrice,
          avgPurchasePricePLN,
          currentUnitPrice,
          exchangeRate: currRate,
          fxFeePercent: fxFeePct,
          minBuyPrice,
          minBuyDate,
          maxBuyPrice,
          maxBuyDate,
          valueAtMaxBuyPriceInCurrency,
          valueAtMaxBuyPricePLN,
          profitAtMaxBuyVsInvestedPLN,
          profitAtMaxBuyVsInvestedPercent,
          gainFromAvgToMaxPricePercent,
          deltaFromCurrentToMaxBuyPLN,
          deltaFromCurrentToMaxBuyPercent,
          isCurrentAboveMaxBuy,
          totalInvestedPLN,
          totalValGrossPLN,
          totalValNetPLN,
          totalProfitNetPLN,
          profitPercent,
          xirrPercent,
        };
      })
      .sort((a, b) => b.totalValNetPLN - a.totalValNetPLN);
  }, [filteredItems, rates, asOfDateStr, fxConfig]);

  // Portfolio-wide simulation impact when user enters deposit amount(s) on ETFs
  const portfolioDepositSummary = useMemo(() => {
    let totalDepositPLN = 0;
    let totalInvestedBeforePLN = 0;
    let totalCurrentBeforePLN = 0;
    let totalCurrentAfterPLN = 0;
    let totalAtMaxBeforePLN = 0;
    let totalAtMaxAfterPLN = 0;
    let totalDepositProfitAtMaxPLN = 0;
    let activeSimCount = 0;

    groupedItems.forEach((g) => {
      totalInvestedBeforePLN += g.totalInvestedPLN;
      totalCurrentBeforePLN += g.totalValNetPLN;

      if (g.type === 'etf') {
        const entry = simulatedDeposits[g.key];
        const dep = entry && entry.depositPLN > 0 ? entry.depositPLN : 0;
        const baseAtMax = g.valueAtMaxBuyPricePLN;
        totalAtMaxBeforePLN += baseAtMax;

        if (dep > 0) {
          activeSimCount += 1;
          totalDepositPLN += dep;
          const sim = simulateETFDepositToMaxBuy({
            totalUnits: g.totalQty,
            totalInvestedPLN: g.totalInvestedPLN,
            avgBuyPrice: g.avgPurchasePrice,
            currentPrice: g.currentUnitPrice,
            maxBuyPrice: g.maxBuyPrice,
            exchangeRate: g.exchangeRate,
            fxFeePercent: g.fxFeePercent,
            currentValuePLN: g.totalValNetPLN,
            depositPLN: dep,
            customBuyPrice: entry?.customBuyPrice,
          });
          totalCurrentAfterPLN += sim.newCurrentValuePLN;
          totalAtMaxAfterPLN += sim.newValueAtMaxPLN;
          totalDepositProfitAtMaxPLN += sim.depositProfitAtMaxPLN;
        } else {
          totalCurrentAfterPLN += g.totalValNetPLN;
          totalAtMaxAfterPLN += baseAtMax;
        }
      } else {
        totalCurrentAfterPLN += g.totalValNetPLN;
        totalAtMaxBeforePLN += g.totalValNetPLN;
        totalAtMaxAfterPLN += g.totalValNetPLN;
      }
    });

    const totalInvestedAfterPLN = totalInvestedBeforePLN + totalDepositPLN;
    const totalProfitAtMaxAfterPLN = totalAtMaxAfterPLN - totalInvestedAfterPLN;
    const totalProfitAtMaxAfterPct =
      totalInvestedAfterPLN > 0 ? (totalProfitAtMaxAfterPLN / totalInvestedAfterPLN) * 100 : 0;

    return {
      activeSimCount,
      totalDepositPLN,
      totalCurrentBeforePLN,
      totalCurrentAfterPLN,
      totalAtMaxBeforePLN,
      totalAtMaxAfterPLN,
      totalProfitAtMaxAfterPLN,
      totalProfitAtMaxAfterPct,
      totalDepositProfitAtMaxPLN,
    };
  }, [groupedItems, simulatedDeposits]);

  // Trajectory timeline points for chart
  const timelinePoints = useMemo(() => {
    if (calculatedItems.length === 0) return [];

    // Chronological order
    const chrono = [...calculatedItems].sort((a, b) => parseSafeDate(a.date).getTime() - parseSafeDate(b.date).getTime());
    let runningInvested = 0;
    let runningValueNet = 0;

    return chrono.map((item, idx) => {
      runningInvested += item.investedPLN;
      runningValueNet += item.currentValueNetPLN;

      return {
        step: idx + 1,
        date: item.date,
        ticker: item.ticker,
        type: item.type,
        invested: runningInvested,
        currentNet: runningValueNet,
        profitNet: runningValueNet - runningInvested,
      };
    });
  }, [calculatedItems]);

  const maxTimelineVal = timelinePoints.length > 0
    ? Math.max(...timelinePoints.map((p) => Math.max(p.invested, p.currentNet)), 1000)
    : 1000;

  return (
    <div className="space-y-6">
      {/* Top Banner / Hero */}
      <div className="p-5 sm:p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-500/20 via-cyan-500/20 to-amber-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-white tracking-tight">
                  Wszystkie Moje Aktywa i Historia Wzrostu
                </h1>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-800 text-slate-300 border border-slate-700">
                  {transactions.length} pozycji
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Czytelna lista obligacji skarbowych (ROD, EDO, COI, TOS), funduszy ETF oraz złota: kiedy i jak kupiłeś, ile zyskały i jak rosną
              </p>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex flex-wrap items-center gap-2">
            {onOpenScreenshotScanner && (
              <button
                onClick={onOpenScreenshotScanner}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-cyan-300 bg-cyan-950/80 border border-cyan-700/60 hover:bg-cyan-900/60 rounded-xl transition-colors cursor-pointer"
                title="Zczytaj zakupy ze zrzutu ekranu XTB"
              >
                <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                <span>Zczytaj z XTB</span>
              </button>
            )}

            <button
              onClick={() => onOpenAddModal('bond')}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-300 bg-emerald-950/60 border border-emerald-700/60 hover:bg-emerald-900/50 rounded-xl transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ Obligacja (ROD / EDO)</span>
            </button>

            <button
              onClick={() => onOpenAddModal('etf')}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-cyan-300 bg-cyan-950/60 border border-cyan-700/60 hover:bg-cyan-900/50 rounded-xl transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ Fundusz ETF</span>
            </button>
          </div>
        </div>

        {/* Global Summary Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          {/* Total Net Value */}
          <ExplainedTile
            title="Łączna Wycena Netto (filtr)"
            purpose="Aktualna wartość netto wyłącznie tych pozycji, które pasują do wybranych powyżej filtrów (typ aktywa / konto / szukaj)."
            formula="Suma bieżącej wyceny rynkowej (z prowizją FX jeśli ustawiona) pomniejszona o 19% podatek Belki od zysku na kontach zwykłych. Pozycje IKE i IKZE mają 0% podatku Belki."
            activeNote={
              fxConfig.fxFeePercent > 0
                ? `Uwzględniono prowizję FX XTB -${safeFixed(fxConfig.fxFeePercent, 2)}% na pozycjach walutowych.`
                : undefined
            }
            className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800"
          >
            <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block">
              Łączna Wycena Netto
            </span>
            <div className="text-lg sm:text-xl font-bold font-mono text-white mt-0.5 tabular-nums">
              {formatPLN(totalFilteredNetVal)}
            </div>
            <span className="text-[10px] text-slate-500 font-mono">po ew. podatku Belki</span>
          </ExplainedTile>

          {/* Invested */}
          <ExplainedTile
            title="Wpłacony Kapitał (filtr)"
            purpose="Suma historycznych kosztów zakupu dla przefiltrowanych pozycji z Twojego portfela."
            formula="Suma (Ilość × Cena zakupu × Kurs FX zakupu + Prowizja) dla widocznych pozycji. Przy obligacjach jest to nominał 100 zł × liczba sztuk."
            className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800"
          >
            <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block">
              Wpłacony Kapitał
            </span>
            <div className="text-lg sm:text-xl font-bold font-mono text-slate-200 mt-0.5 tabular-nums">
              {formatPLN(totalFilteredInvested)}
            </div>
            <span className="text-[10px] text-slate-500 font-mono">łączny koszt zakupu z prowizjami</span>
          </ExplainedTile>

          {/* Net Profit */}
          <ExplainedTile
            title="Wygenerowany Zysk Netto"
            purpose="Czysty zarobek przefiltrowanych aktywów ponad wpłacony kapitał."
            formula="Wycena Netto − Wpłacony Kapitał. Stopa zwrotu (%) = (Zysk Netto / Wpłacony Kapitał) × 100%."
            className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800"
          >
            <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block">
              Wygenerowany Zysk Netto
            </span>
            <div className={`text-lg sm:text-xl font-bold font-mono mt-0.5 tabular-nums ${totalFilteredProfitNet >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {totalFilteredProfitNet >= 0 ? '+' : ''}{formatPLN(totalFilteredProfitNet)}
            </div>
            <span className="text-[10px] text-emerald-400 font-mono font-semibold">
              Stopa zwrotu: {formatPercent(totalFilteredProfitPct)}
            </span>
          </ExplainedTile>

          {/* Passive Annual Cashflow */}
          <ExplainedTile
            title="Szacowany Kupon / Przepływ"
            purpose="Roczny pasywny dochód odsetkowy z obligacji w portfelu."
            formula="Suma rocznych odsetek (Nominał × Aktualne oprocentowanie%) po uwzględnieniu tarczy IKE/IKZE lub 19% Belki."
            className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800"
          >
            <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block">
              Szacowany Kupon / Przepływ
            </span>
            <div className="text-lg sm:text-xl font-bold font-mono text-cyan-400 mt-0.5 tabular-nums">
              {formatPLN(summary.annualPassiveCashflowNetPLN)}
            </div>
            <span className="text-[10px] text-slate-500 font-mono">roczny strumień odsetkowy</span>
          </ExplainedTile>
        </div>
      </div>

      {/* Visual Growth Trajectory Chart ("Jak Rosną Twoje Aktywa") */}
      {timelinePoints.length > 0 && (
        <ExplainedTile
          title="Wykres Kolejnych Transakcji (Narastająco)"
          purpose="Pokazuje krok po kroku, jak każda kolejna transakcja powiększała skumulowany wkład (słupek szary) oraz obecną wartość netto tej części portfela (słupek kolorowy)."
          formula="Pozycje są posortowane chronologicznie od najstarszej daty. Wysokość kolorowego słupka ponad szarym reprezentuje zysk wypracowany na dotychczasowych zakupach."
          className="p-5 sm:p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-emerald-400" />
              <h2 className="text-sm sm:text-base font-bold text-white">
                Wykres Wzrostu Wartości Twoich Aktywów w Czasie
              </h2>
            </div>
            <span className="text-xs text-slate-400 font-mono">
              Wpłaty w datach transakcji vs narastająca wycena netto z odsetkami
            </span>
          </div>

          {/* SVG Trajectory Chart */}
          <div className="p-4 rounded-xl bg-slate-950/90 border border-slate-800/80 space-y-4">
            <div className="h-44 w-full flex items-end gap-2 pt-6 pb-2 px-2 relative">
              {timelinePoints.map((pt, idx) => {
                const investedHeightPercent = Math.min(100, (pt.invested / maxTimelineVal) * 100);
                const currentHeightPercent = Math.min(100, (pt.currentNet / maxTimelineVal) * 100);

                return (
                  <div key={idx} className="flex-1 flex flex-col items-center h-full justify-end group relative">
                    {/* Tooltip on Hover */}
                    <div className="absolute -top-16 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-900 border border-slate-700 p-2 rounded-lg text-[10px] font-mono shadow-xl pointer-events-none z-20 whitespace-nowrap">
                      <div className="font-bold text-white">{pt.ticker} ({pt.date})</div>
                      <div className="text-slate-400">Wpłacono łącznie: {formatPLN(pt.invested, false)}</div>
                      <div className="text-emerald-400 font-bold">Wycena netto: {formatPLN(pt.currentNet, false)}</div>
                      <div className="text-cyan-300">Zysk: +{formatPLN(pt.profitNet, false)}</div>
                    </div>

                    {/* Bars Container */}
                    <div className="w-full max-w-[42px] flex items-end justify-center gap-1 h-full">
                      {/* Invested bar */}
                      <div
                        className="w-1/2 bg-slate-700/80 group-hover:bg-slate-600 rounded-t-sm transition-all"
                        style={{ height: `${investedHeightPercent}%` }}
                        title={`Wpłacono: ${formatPLN(pt.invested, false)}`}
                      />
                      {/* Current Value Net bar */}
                      <div
                        className={`w-1/2 rounded-t-sm transition-all shadow-sm ${
                          pt.type === 'bond'
                            ? 'bg-emerald-500 group-hover:bg-emerald-400 shadow-emerald-500/30'
                            : pt.type === 'gold'
                            ? 'bg-amber-500 group-hover:bg-amber-400 shadow-amber-500/30'
                            : 'bg-cyan-500 group-hover:bg-cyan-400 shadow-cyan-500/30'
                        }`}
                        style={{ height: `${currentHeightPercent}%` }}
                        title={`Wycena: ${formatPLN(pt.currentNet, false)}`}
                      />
                    </div>

                    {/* X-axis Label */}
                    <div className="mt-2 text-center">
                      <span className="text-[10px] font-mono text-slate-300 font-bold block truncate max-w-[50px]">
                        {pt.ticker}
                      </span>
                      <span className="text-[9px] font-mono text-slate-500 block">
                        {pt.date.slice(5)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Legend */}
            <div className="flex flex-wrap items-center justify-between text-xs font-mono text-slate-400 pt-2 border-t border-slate-800 gap-2">
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-xs bg-slate-700" />
                  <span>Skumulowany kapitał wpłacony</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-xs bg-emerald-500" />
                  <span>Obligacje (ROD / EDO)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-xs bg-cyan-500" />
                  <span>Fundusze ETF</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-xs bg-amber-500" />
                  <span>Złoto & Kruszce</span>
                </div>
              </div>
              <span className="text-emerald-400 font-bold">
                Wypracowany zysk: +{formatPLN(summary.totalProfitNetPLN, false)}
              </span>
            </div>
          </div>
        </ExplainedTile>
      )}

      {/* Filter, Search & Controls Bar */}
      <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Type Filter Buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setFilterType('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                filterType === 'all'
                  ? 'bg-slate-700 text-white shadow-sm'
                  : 'bg-slate-950 text-slate-400 hover:text-white'
              }`}
            >
              Wszystkie typy ({calculatedItems.length})
            </button>
            <button
              onClick={() => setFilterType('bond')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                filterType === 'bond'
                  ? 'bg-emerald-950 border border-emerald-500 text-emerald-300 font-bold'
                  : 'bg-slate-950 text-slate-400 hover:text-emerald-300'
              }`}
            >
              <Shield className="w-3.5 h-3.5 text-emerald-400" />
              <span>Obligacje ({calculatedItems.filter((i) => i.type === 'bond').length})</span>
            </button>
            <button
              onClick={() => setFilterType('etf')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                filterType === 'etf'
                  ? 'bg-cyan-950 border border-cyan-500 text-cyan-300 font-bold'
                  : 'bg-slate-950 text-slate-400 hover:text-cyan-300'
              }`}
            >
              <Layers className="w-3.5 h-3.5 text-cyan-400" />
              <span>ETF-y ({calculatedItems.filter((i) => i.type === 'etf').length})</span>
            </button>
            <button
              onClick={() => setFilterType('gold')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                filterType === 'gold'
                  ? 'bg-amber-950 border border-amber-500 text-amber-300 font-bold'
                  : 'bg-slate-950 text-slate-400 hover:text-amber-300'
              }`}
            >
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              <span>Złoto ({calculatedItems.filter((i) => i.type === 'gold').length})</span>
            </button>
          </div>

          {/* Search & Sort */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {/* Search Input */}
            <div className="relative w-44 sm:w-56">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-500" />
              <input
                type="text"
                placeholder="Szukaj (np. SWDA, EIMI, EDO)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-hidden text-xs"
              />
            </div>

            {/* Sort Select */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 text-xs font-medium cursor-pointer"
            >
              <option value="date-desc">Data zakupu: najnowsze</option>
              <option value="date-asc">Data zakupu: najstarsze</option>
              <option value="val-desc">Wycena: od największej</option>
              <option value="profit-desc">Zysk: od największego</option>
            </select>
          </div>
        </div>

        {/* Account Filter Sub-Bar (IKE / IKZE / Zwykłe) + Grouped vs Lots toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-slate-400 font-medium flex items-center gap-1">
              <Shield className="w-3.5 h-3.5 text-emerald-400" />
              <span>Rachunek / Rejestr:</span>
            </span>
            <div className="flex flex-wrap items-center gap-1">
              <button
                onClick={() => setFilterAccount('all')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                  filterAccount === 'all'
                    ? 'bg-slate-700 text-white font-bold'
                    : 'bg-slate-950 text-slate-400 hover:text-slate-200'
                }`}
              >
                Wszystkie ({calculatedItems.length})
              </button>
              <button
                onClick={() => setFilterAccount('IKE')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1 transition-all cursor-pointer ${
                  filterAccount === 'IKE'
                    ? 'bg-emerald-950 border border-emerald-500 text-emerald-300 font-bold shadow-xs'
                    : 'bg-slate-950 text-slate-400 hover:text-emerald-300'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span>IKE (0% Belka) ({calculatedItems.filter((i) => (i.tx.accountType || 'STANDARD') === 'IKE').length})</span>
              </button>
              <button
                onClick={() => setFilterAccount('IKZE')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1 transition-all cursor-pointer ${
                  filterAccount === 'IKZE'
                    ? 'bg-sky-950 border border-sky-500 text-sky-300 font-bold shadow-xs'
                    : 'bg-slate-950 text-slate-400 hover:text-sky-300'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-sky-400" />
                <span>IKZE (Ulga PIT) ({calculatedItems.filter((i) => (i.tx.accountType || 'STANDARD') === 'IKZE').length})</span>
              </button>
              <button
                onClick={() => setFilterAccount('STANDARD')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1 transition-all cursor-pointer ${
                  filterAccount === 'STANDARD'
                    ? 'bg-slate-800 border border-slate-600 text-slate-200 font-bold shadow-xs'
                    : 'bg-slate-950 text-slate-400 hover:text-slate-200'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-slate-400" />
                <span>Konto Zwykłe ({calculatedItems.filter((i) => (i.tx.accountType || 'STANDARD') === 'STANDARD').length})</span>
              </button>
            </div>
          </div>

          <div className="flex items-center p-0.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px]">
            <button
              type="button"
              onClick={() => setViewMode('grouped')}
              className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                viewMode === 'grouped'
                  ? 'bg-cyan-950 text-cyan-300 border border-cyan-500/40'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Zbiorczo po aktywie ({groupedItems.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('lots')}
              className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                viewMode === 'lots'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Wszystkie transze ({filteredItems.length})
            </button>
          </div>
        </div>
      </div>

      {/* Main Asset Cards Matrix ("Kiedy i jak kupiłem") */}
      <div className="space-y-4">
        {filteredItems.length === 0 ? (
          <div key="unified-empty-state" className="p-12 text-center rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
            <p className="text-sm text-slate-400">Brak pozycji spełniających wybrane kryteria.</p>
            <button
              type="button"
              onClick={() => {
                setFilterType('all');
                setFilterAccount('all');
                setSearchQuery('');
              }}
              className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold cursor-pointer"
            >
              Wyczyść filtry
            </button>
          </div>
        ) : viewMode === 'grouped' ? (
          <div key="unified-grouped-list" className="space-y-3">
            {/* Portfolio-wide Deposit Projection Summary (shown whenever user enters any simulated deposit) */}
            {portfolioDepositSummary.totalDepositPLN > 0 && (
              <div className="p-4 sm:p-5 rounded-2xl bg-slate-900 border border-cyan-500/40 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Calculator className="w-4 h-4 text-cyan-400 shrink-0" />
                    <h3 className="text-sm font-bold text-white">
                      Symulacja całego portfela po dopłacie{' '}
                      <span className="font-mono text-cyan-300">
                        +{formatPLN(portfolioDepositSummary.totalDepositPLN, false)}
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
                      Portfel dziś po dopłacie
                    </div>
                    <div className="text-lg font-bold text-white mt-0.5">
                      {formatPLN(portfolioDepositSummary.totalCurrentAfterPLN)}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      teraz: {formatPLN(portfolioDepositSummary.totalCurrentBeforePLN, false)}
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-950/70 border border-cyan-500/35">
                    <div className="text-[11px] font-sans text-cyan-300">
                      Portfel, gdy ETF-y dojdą do max ceny
                    </div>
                    <div className="text-lg font-bold text-cyan-300 mt-0.5">
                      {formatPLN(portfolioDepositSummary.totalAtMaxAfterPLN)}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      bez dopłaty: {formatPLN(portfolioDepositSummary.totalAtMaxBeforePLN, false)}
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                    <div className="text-[11px] font-sans text-slate-400">
                      Przyszły zysk portfela przy max
                    </div>
                    <div
                      className={`text-lg font-bold mt-0.5 ${
                        portfolioDepositSummary.totalProfitAtMaxAfterPLN >= 0
                          ? 'text-emerald-400'
                          : 'text-rose-400'
                      }`}
                    >
                      {portfolioDepositSummary.totalProfitAtMaxAfterPLN >= 0 ? '+' : ''}
                      {formatPLN(portfolioDepositSummary.totalProfitAtMaxAfterPLN)}
                    </div>
                    <div className="text-[11px] text-emerald-400 mt-0.5">
                      Z samej dopłaty:{' '}
                      {portfolioDepositSummary.totalDepositProfitAtMaxPLN >= 0 ? '+' : ''}
                      {formatPLN(portfolioDepositSummary.totalDepositProfitAtMaxPLN, false)} (
                      {formatPercent(portfolioDepositSummary.totalProfitAtMaxAfterPct)} łącznie)
                    </div>
                  </div>
                </div>
              </div>
            )}

            {groupedItems.map((group) => {
              const isOpen = expandedGroupKey === group.key;
              const simEntry = simulatedDeposits[group.key];
              const groupDepositPLN = simEntry?.depositPLN || 0;
              return (
                <div
                  key={group.key}
                  className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden hover:border-slate-700/80 transition-all shadow-md"
                >
                  <div
                    onClick={() => setExpandedGroupKey(isOpen ? null : group.key)}
                    className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 bg-slate-950/60 cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold shrink-0 ${
                          group.type === 'bond'
                            ? 'bg-emerald-950 border border-emerald-500/40 text-emerald-400'
                            : group.type === 'gold'
                            ? 'bg-amber-950 border border-amber-500/40 text-amber-400'
                            : 'bg-cyan-950 border border-cyan-500/40 text-cyan-400'
                        }`}
                      >
                        {group.type === 'bond' ? (
                          <Shield className="w-5 h-5" />
                        ) : group.type === 'gold' ? (
                          <Coins className="w-5 h-5" />
                        ) : (
                          <Layers className="w-5 h-5" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-base font-bold font-mono text-white">
                            {group.ticker}
                          </span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-800 text-slate-300 border border-slate-700">
                            {group.lots.length} {group.lots.length === 1 ? 'transza' : 'transz'} · {safeFixed(group.totalQty, 2)} {group.quantityUnit}
                          </span>
                          {group.xirrPercent !== null && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-950 text-cyan-300 border border-cyan-800/60">
                              XIRR: {formatPercent(group.xirrPercent)}/rok
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">{group.name}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 sm:gap-6 font-mono tabular-nums">
                      <div className="text-right">
                        <div className="text-[10px] text-slate-400 uppercase font-sans">Śr. cena zakupu</div>
                        <div className="text-xs font-bold text-amber-300">
                          {safeFixed(group.avgPurchasePrice, 2)} {group.currency}
                        </div>
                        {group.type === 'etf' && group.lots.length > 1 && (
                          <div className="text-[10px] text-slate-400">
                            {safeFixed(group.minBuyPrice, 2)} – {safeFixed(group.maxBuyPrice, 2)}
                          </div>
                        )}
                      </div>
                      <div className="text-right">
                        <div className="text-[10px] text-slate-400 uppercase font-sans">Bieżąca cena</div>
                        <div className="text-xs font-bold text-slate-200">
                          {safeFixed(group.currentUnitPrice, 2)} {group.currency}
                        </div>
                        {group.type === 'etf' && group.lots.length > 1 && (
                          <div className="text-[10px] text-violet-300">
                            Przy max: {formatPLN(group.valueAtMaxBuyPricePLN, false)}
                          </div>
                        )}
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-bold text-white">
                          {formatPLN(group.totalValNetPLN)}
                        </div>
                        <div
                          className={`text-xs font-semibold ${
                            group.totalProfitNetPLN >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {group.totalProfitNetPLN >= 0 ? '+' : ''}
                          {formatPLN(group.totalProfitNetPLN, false)} ({formatPercent(group.profitPercent)})
                        </div>
                      </div>
                      <button
                        type="button"
                        className="p-1.5 text-slate-400 hover:text-cyan-400 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                        title={isOpen ? 'Zwiń transze' : 'Rozwiń poszczególne zakupy'}
                      >
                        {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Interactive Deposit Simulator directly on every ETF card */}
                  {group.type === 'etf' && (
                    <ETFDepositSimulator
                      compact
                      ticker={group.ticker}
                      currency={group.currency}
                      totalUnits={group.totalQty}
                      totalInvestedPLN={group.totalInvestedPLN}
                      avgBuyPrice={group.avgPurchasePrice}
                      currentPrice={group.currentUnitPrice}
                      maxBuyPrice={group.maxBuyPrice}
                      exchangeRate={group.exchangeRate}
                      fxFeePercent={group.fxFeePercent}
                      currentValuePLN={group.totalValNetPLN}
                      depositPLN={groupDepositPLN}
                      customBuyPrice={simEntry?.customBuyPrice}
                      onDepositChange={(amountPLN) =>
                        setSimulatedDeposits((prev) => {
                          if (amountPLN <= 0) {
                            const next = { ...prev };
                            delete next[group.key];
                            return next;
                          }
                          return {
                            ...prev,
                            [group.key]: {
                              ...prev[group.key],
                              depositPLN: amountPLN,
                            },
                          };
                        })
                      }
                      onCustomBuyPriceChange={(price) =>
                        setSimulatedDeposits((prev) => ({
                          ...prev,
                          [group.key]: {
                            depositPLN: prev[group.key]?.depositPLN || 0,
                            customBuyPrice: price,
                          },
                        }))
                      }
                    />
                  )}

                  {isOpen && (
                    <div className="border-t border-slate-800/80 bg-slate-950/30">
                      {group.type === 'etf' && (
                        <div className="p-4 border-b border-slate-800/80 bg-slate-950/60 space-y-3">
                          <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 font-mono tabular-nums">
                            <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                              <div className="text-[10px] font-sans uppercase text-slate-400">
                                Aktualna cena
                              </div>
                              <div className="text-sm font-bold text-cyan-400 mt-0.5">
                                {safeFixed(group.currentUnitPrice, 2)} {group.currency}
                              </div>
                            </div>
                            <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                              <div className="text-[10px] font-sans uppercase text-slate-400">
                                Najniższa zakupu
                              </div>
                              <div className="text-sm font-bold text-emerald-400 mt-0.5">
                                {safeFixed(group.minBuyPrice, 2)} {group.currency}
                              </div>
                              <div className="text-[10px] text-slate-500">{group.minBuyDate}</div>
                            </div>
                            <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                              <div className="text-[10px] font-sans uppercase text-slate-400">
                                Średnia zakupu
                              </div>
                              <div className="text-sm font-bold text-amber-300 mt-0.5">
                                {safeFixed(group.avgPurchasePrice, 2)} {group.currency}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                {formatPLN(group.avgPurchasePricePLN)} / szt.
                              </div>
                            </div>
                            <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                              <div className="text-[10px] font-sans uppercase text-slate-400">
                                Najwyższa zakupu
                              </div>
                              <div className="text-sm font-bold text-violet-300 mt-0.5">
                                {safeFixed(group.maxBuyPrice, 2)} {group.currency}
                              </div>
                              <div className="text-[10px] text-slate-500">{group.maxBuyDate}</div>
                            </div>
                            <div className="col-span-2 lg:col-span-1 p-2.5 rounded-lg bg-slate-900 border border-cyan-500/35">
                              <div className="text-[10px] font-sans uppercase text-cyan-300">
                                Wartość przy cenie max
                              </div>
                              <div className="text-sm font-bold text-white mt-0.5">
                                {formatPLN(group.valueAtMaxBuyPricePLN)}
                              </div>
                              <div
                                className={`text-[10px] font-semibold ${
                                  group.profitAtMaxBuyVsInvestedPLN >= 0
                                    ? 'text-emerald-400'
                                    : 'text-rose-400'
                                }`}
                              >
                                {group.profitAtMaxBuyVsInvestedPLN >= 0 ? '+' : ''}
                                {formatPLN(group.profitAtMaxBuyVsInvestedPLN, false)} (
                                +{safeFixed(group.gainFromAvgToMaxPricePercent, 2)}% vs śr.)
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                      <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-slate-950/70 text-slate-400 font-mono uppercase text-[10px] border-b border-slate-800/70">
                          <tr>
                            <th className="py-2 px-4">Data zakupu</th>
                            <th className="py-2 px-3">Rachunek</th>
                            <th className="py-2 px-3 text-right">Ilość</th>
                            <th className="py-2 px-3 text-right">Cena zakupu</th>
                            <th className="py-2 px-3 text-right">Koszt (PLN)</th>
                            <th className="py-2 px-3 text-right">Wycena netto</th>
                            <th className="py-2 px-3 text-right">Zysk</th>
                            <th className="py-2 px-3 text-center">Akcje</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/50 font-mono tabular-nums">
                          {group.lots.map((lot) => {
                            const isMinLot =
                              group.lots.length > 1 &&
                              Math.abs(lot.purchasePrice - group.minBuyPrice) < 1e-6;
                            const isMaxLot =
                              group.lots.length > 1 &&
                              Math.abs(lot.purchasePrice - group.maxBuyPrice) < 1e-6;
                            return (
                            <tr key={lot.tx.id} className="hover:bg-slate-800/40 transition-colors">
                              <td className="py-2.5 px-4 text-slate-200">{lot.date}</td>
                              <td className="py-2.5 px-3 text-slate-400">{lot.accountType}</td>
                              <td className="py-2.5 px-3 text-right text-slate-200">
                                {lot.quantity} {lot.quantityUnit}
                              </td>
                              <td className="py-2.5 px-3 text-right text-slate-300">
                                <span
                                  className={
                                    isMinLot
                                      ? 'text-emerald-400 font-semibold'
                                      : isMaxLot
                                      ? 'text-violet-300 font-semibold'
                                      : ''
                                  }
                                >
                                  {safeFixed(lot.purchasePrice, 2)} {lot.currency}
                                </span>
                                {isMinLot && (
                                  <span className="ml-1 text-[10px] font-sans text-emerald-400">
                                    (Min)
                                  </span>
                                )}
                                {isMaxLot && (
                                  <span className="ml-1 text-[10px] font-sans text-violet-300">
                                    (Max)
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-right text-slate-300">
                                {formatPLN(lot.investedPLN, false)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-white">
                                {formatPLN(lot.currentValueNetPLN, false)}
                              </td>
                              <td
                                className={`py-2.5 px-3 text-right font-semibold ${
                                  lot.profitNetPLN >= 0 ? 'text-emerald-400' : 'text-rose-400'
                                }`}
                              >
                                {lot.profitNetPLN >= 0 ? '+' : ''}
                                {formatPLN(lot.profitNetPLN, false)}
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                <div className="flex items-center justify-center gap-1">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onEditTransaction(lot.tx);
                                    }}
                                    className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition-colors cursor-pointer"
                                    title="Edytuj transzę"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onDeleteTransaction(lot.tx.id);
                                    }}
                                    className="p-1 text-slate-400 hover:text-rose-400 rounded hover:bg-slate-800 transition-colors cursor-pointer"
                                    title="Usuń transzę"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                            );
                          })}
                        </tbody>
                      </table>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div key="unified-items-list" className="space-y-4">
          {filteredItems.map((item) => {
            const isExpanded = expandedAssetId === item.tx.id;

            return (
              <div
                key={item.tx.id}
                className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden hover:border-slate-700/80 transition-all shadow-md"
              >
                {/* Header Strip of Asset */}
                <div className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 bg-slate-950/60 border-b border-slate-800/80">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold shrink-0 ${
                        item.type === 'bond'
                          ? 'bg-emerald-950 border border-emerald-500/40 text-emerald-400'
                          : item.type === 'gold'
                          ? 'bg-amber-950 border border-amber-500/40 text-amber-400'
                          : 'bg-cyan-950 border border-cyan-500/40 text-cyan-400'
                      }`}
                    >
                      {item.type === 'bond' ? (
                        <Shield className="w-5 h-5" />
                      ) : item.type === 'gold' ? (
                        <Coins className="w-5 h-5" />
                      ) : (
                        <Layers className="w-5 h-5" />
                      )}
                    </div>

                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-base font-bold font-mono text-white">
                          {item.ticker}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase font-mono ${
                            item.type === 'bond'
                              ? 'bg-emerald-950 text-emerald-300 border border-emerald-800/60'
                              : item.type === 'gold'
                              ? 'bg-amber-950 text-amber-300 border border-amber-800/60'
                              : 'bg-cyan-950 text-cyan-300 border border-cyan-800/60'
                          }`}
                        >
                          {item.type === 'bond'
                            ? `Obligacja ${item.bondInfo?.series || ''}`
                            : item.type === 'gold'
                            ? 'Złoto / Kruszec'
                            : 'Fundusz ETF'}
                        </span>
                        {/* Account Type Badge (IKE / IKZE / Zwykłe) */}
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono flex items-center gap-1 ${
                            (item.tx.accountType || 'STANDARD') === 'IKE'
                              ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/50'
                              : (item.tx.accountType || 'STANDARD') === 'IKZE'
                              ? 'bg-sky-950 text-sky-300 border border-sky-500/50'
                              : 'bg-slate-800 text-slate-300 border border-slate-700'
                          }`}
                          title={
                            (item.tx.accountType || 'STANDARD') === 'IKE'
                              ? 'Rachunek IKE - 0% podatku Belki'
                              : (item.tx.accountType || 'STANDARD') === 'IKZE'
                              ? 'Rachunek IKZE - Ulga w podatku PIT'
                              : 'Konto zwykłe - standardowe opodatkowanie 19%'
                          }
                        >
                          {(item.tx.accountType || 'STANDARD') === 'IKE' && <Shield className="w-3 h-3 text-emerald-400" />}
                          {(item.tx.accountType || 'STANDARD') === 'IKZE' && <Shield className="w-3 h-3 text-sky-400" />}
                          <span>{item.tx.accountType || 'STANDARD'}</span>
                          <span className="opacity-70 font-normal">
                            {(item.tx.accountType || 'STANDARD') === 'IKE'
                              ? '(0% Belka)'
                              : (item.tx.accountType || 'STANDARD') === 'IKZE'
                              ? '(Ulga PIT)'
                              : '(19%)'}
                          </span>
                        </span>
                        {(item.tx.source === 'xtb_scan' || item.tx.isLocked) && (
                          <span
                            className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-emerald-950 text-emerald-300 border border-emerald-700/80 flex items-center gap-1 shadow-sm"
                            title="Wpis zaimportowany ze zrzutu ekranu XTB i zabezpieczony przed nadpisaniem"
                          >
                            <Shield className="w-3 h-3 text-emerald-400" />
                            <span>Zabezpieczony wpis XTB</span>
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-300 font-sans mt-0.5">
                        {item.name}
                      </p>
                    </div>
                  </div>

                  {/* Profit Pill & Actions */}
                  <div className="flex items-center gap-2 sm:gap-3">
                    <div className="text-right font-mono">
                      <div className="text-sm font-bold text-white tabular-nums">
                        {formatPLN(item.currentValueNetPLN)}
                      </div>
                      <div
                        className={`text-xs font-semibold tabular-nums ${
                          item.profitNetPLN >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {item.profitNetPLN >= 0 ? '+' : ''}
                        {formatPLN(item.profitNetPLN, false)} ({formatPercent(item.profitPercent)})
                      </div>
                    </div>

                    <div className="flex items-center gap-1 border-l border-slate-800 pl-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditTransaction(item.tx);
                        }}
                        className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                        title="Edytuj pozycję"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteTransaction(item.tx.id);
                        }}
                        className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                        title="Usuń pozycję"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setExpandedAssetId(isExpanded ? null : item.tx.id)}
                        className="p-1.5 text-slate-400 hover:text-cyan-400 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer ml-1"
                        title="Pokaż szczegóły i warunki"
                      >
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Core 2-Column Info Grid: 1. KIEDY I JAK KUPIŁEM vs 2. STAN BIEŻĄCY I ZYSK */}
                <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono">
                  {/* Column 1: Kiedy i jak kupiłem */}
                  <ExplainedTile
                    title="Warunki Zakupu Pozycji"
                    purpose="Historyczny zapis zakupu tej konkretnej partii aktywa: kiedy kupiłeś, ile sztuk i po jakim kursie walutowym."
                    formula="Koszt zakupu = Ilość × Cena zakupu × Kurs walutowy zakupu + Prowizja brokera (dla obligacji nominał 100 zł/szt.)."
                    className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800/80 space-y-2"
                  >
                    <span className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1.5 font-sans">
                      <Calendar className="w-3.5 h-3.5 text-cyan-400" />
                      Kiedy i jak kupiłem (Warunki Zakupu)
                    </span>

                    <div className="space-y-1.5 pt-1 divide-y divide-slate-800/60">
                      <div className="flex justify-between py-1 items-center">
                        <span className="text-slate-400">Data transakcji:</span>
                        <div className="flex items-center gap-1.5 flex-wrap justify-end">
                          <strong className="text-white">{item.date}</strong>
                          {item.tx.isDateEstimated && (
                            <span
                              className="px-1.5 py-0.2 rounded bg-cyan-950 text-cyan-300 border border-cyan-800 text-[9px] font-sans flex items-center gap-1"
                              title={item.tx.estimatedDateReason || 'Data zakupu oszacowana na podstawie kursu i kolejności w XTB'}
                            >
                              <Sparkles className="w-2.5 h-2.5 text-cyan-400" />
                              <span>Szac. z kursu</span>
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex justify-between py-1">
                        <span className="text-slate-400">Czas posiadania (staż):</span>
                        <span className="text-slate-200">{item.tenureText} ({item.daysHeld} dni)</span>
                      </div>

                      <div className="flex justify-between py-1">
                        <span className="text-slate-400">Wolumen (ilość):</span>
                        <strong className="text-white">{item.quantity} {item.quantityUnit}</strong>
                      </div>

                      <div className="flex justify-between py-1">
                        <span className="text-slate-400">Cena zakupu za sztukę:</span>
                        <span className="text-slate-200">
                          {safeFixed(item.purchasePrice, 2)} {item.currency}
                          {item.currency !== 'PLN' && (
                            <span className="text-slate-500 text-[11px] ml-1">
                              (kurs: {safeFixed(item.exchangeRateAtPurchase, 3)})
                            </span>
                          )}
                        </span>
                      </div>

                      <div className="flex justify-between py-1 pt-1.5">
                        <span className="text-slate-400 font-sans">Koszt zakupu (zainwestowano):</span>
                        <strong className="text-white font-bold">{formatPLN(item.investedPLN)}</strong>
                      </div>

                      {item.notes && (
                        <div className="py-1 text-[11px] text-slate-400 font-sans flex items-start gap-1">
                          <span className="text-slate-500 font-bold shrink-0">Notatka:</span>
                          <span className="italic text-slate-300">{item.notes}</span>
                        </div>
                      )}
                    </div>
                  </ExplainedTile>

                  {/* Column 2: Aktualna wycena i zyski */}
                  <ExplainedTile
                    title="Aktualna Wycena i Zysk Pozycji"
                    purpose="Bieżąca wartość tej pozycji przeliczona na PLN z uwzględnieniem typu rachunku (IKE / IKZE / Zwykłe)."
                    formula={
                      item.type === 'bond'
                        ? 'Wartość obligacji = Nominał + Narosłe odsetki (z kapitalizacją roczną lub wypłatą kuponu) minus ew. 19% podatek Belki na koncie zwykłym.'
                        : 'Wartość ETF = Ilość × Bieżąca cena × Bieżący kurs walutowy × (1 − prowizja FX%), pomniejszona o 19% podatek Belki tylko jeśli konto jest Zwykłe.'
                    }
                    className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800/80 space-y-2"
                  >
                    <span className="text-[11px] font-semibold text-emerald-300 uppercase tracking-wider flex items-center gap-1.5 font-sans">
                      <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                      Aktualna Wycena & Naliczone Zyski
                    </span>

                    <div className="space-y-1.5 pt-1 divide-y divide-slate-800/60">
                      <div className="flex justify-between py-1">
                        <span className="text-slate-400">Bieżąca cena jednostkowa:</span>
                        <strong className="text-white">
                          {safeFixed(item.currentUnitPrice, 2)} {item.currency}
                        </strong>
                      </div>

                      <div className="flex justify-between py-1">
                        <span className="text-slate-400">Wartość brutto (PLN):</span>
                        <span className="text-slate-200">{formatPLN(item.currentValueGrossPLN)}</span>
                      </div>

                      <div className="flex justify-between py-1">
                        <span className="text-slate-400">Zysk brutto / odsetki:</span>
                        <span className="text-slate-300">+{formatPLN(item.profitGrossPLN)}</span>
                      </div>

                      <div className="flex justify-between py-1">
                        <span className="text-slate-400">
                          {(item.tx.accountType || 'STANDARD') === 'IKE'
                            ? 'Podatek Belki (IKE — zwolnione):'
                            : (item.tx.accountType || 'STANDARD') === 'IKZE'
                            ? 'Podatek Belki (IKZE — zwolnione):'
                            : 'Podatek Belki (19%):'}
                        </span>
                        <span className="text-rose-400 font-medium">
                          -{formatPLN(item.profitGrossPLN - item.profitNetPLN)}
                        </span>
                      </div>

                      <div className="flex justify-between py-1 pt-1.5">
                        <span className="text-slate-300 font-sans font-bold">Wycena Netto po Podatku:</span>
                        <strong className="text-emerald-400 font-bold text-sm">
                          {formatPLN(item.currentValueNetPLN)}
                        </strong>
                      </div>
                    </div>
                  </ExplainedTile>
                </div>

                {/* Expanded Details Panel: Bond terms or ETF parameters */}
                {isExpanded && (
                  <div className="px-4 pb-4 sm:px-5 sm:pb-5 pt-1 border-t border-slate-800/80 bg-slate-950/40 space-y-3">
                    {item.bondInfo && (
                      <div className="p-3 rounded-xl bg-emerald-950/20 border border-emerald-500/30 text-xs font-mono space-y-2">
                        <span className="font-bold text-emerald-400 font-sans flex items-center gap-1.5">
                          <Shield className="w-4 h-4 text-emerald-400" />
                          Warunki Emisji i Oprocentowania Obligacji ({item.bondInfo.series}):
                        </span>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] pt-1">
                          <div>
                            <span className="text-slate-500 block">Aktualne oprocentowanie:</span>
                            <strong className="text-emerald-400">{safeFixed(item.bondInfo.currentInterestRate, 2)}%</strong>
                          </div>
                          <div>
                            <span className="text-slate-500 block">Wzór oprocentowania:</span>
                            <span className="text-slate-300">
                              {item.bondInfo.margin > 0
                                ? `inflacja + ${safeFixed(item.bondInfo.margin, 2)}% marży`
                                : `${item.bondInfo.firstYearRate}% stałe`}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500 block">Horyzont / Wykup:</span>
                            <span className="text-white">{item.bondInfo.maturityDate}</span>
                          </div>
                          <div>
                            <span className="text-slate-500 block">Opłata przedterminowa:</span>
                            <span className="text-slate-300">{safeFixed(item.bondInfo.earlyRedemptionFee, 2)} zł/szt.</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {item.etfInfo && (
                      <div className="p-3 rounded-xl bg-cyan-950/20 border border-cyan-500/30 text-xs font-mono space-y-2">
                        <span className="font-bold text-cyan-400 font-sans flex items-center gap-1.5">
                          <Layers className="w-4 h-4 text-cyan-400" />
                          Parametry Rynkowe Funduszu ETF:
                        </span>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] pt-1">
                          <div>
                            <span className="text-slate-500 block">Giełda notowań:</span>
                            <span className="text-white">{item.etfInfo.exchange || 'GPW / XETRA'}</span>
                          </div>
                          <div>
                            <span className="text-slate-500 block">Wskaźnik kosztów TER:</span>
                            <span className="text-slate-300">{item.etfInfo.ter ? `${item.etfInfo.ter}% / rok` : 'Niski'}</span>
                          </div>
                          <div>
                            <span className="text-slate-500 block">Bieżący kurs walutowy:</span>
                            <span className="text-white">
                              1 {item.currency} = {rates[item.currency as keyof CurrencyRates] || 1.0} PLN
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          </div>
        )}
      </div>
    </div>
  );
};
