import React, { useState } from 'react';
import {
  PieChart,
  Shield,
  Layers,
  Sparkles,
  ArrowRight,
  TrendingUp,
  Sliders,
  CheckCircle2,
  AlertCircle,
  Coins,
  Edit2,
  Save,
  RotateCcw,
  Check,
  Lock,
  X,
} from 'lucide-react';
import {
  CurrencyRates,
  PortfolioSummary,
  RebalanceAssetKey,
  TargetAssetAllocation,
  Transaction,
  UserGoals,
} from '../types/investment';
import {
  calculateETFValues,
  calculateRebalanceRecommendation4Assets,
  formatPercent,
  formatPLN,
  safeFixed,
  safeNum,
} from '../utils/calculations';
import { NumericDraftInput, parsePolishNumber } from './NumericDraftInput';
import { ExplainedTile } from './TileHelp';

const ALL_REBALANCE_KEYS: RebalanceAssetKey[] = ['etf1', 'etf2', 'bonds', 'gold'];

interface OptionalManualInputProps {
  value: number | undefined;
  onChangeValue: (nextVal: number | null) => void;
  ariaLabel: string;
}

const OptionalManualInput: React.FC<OptionalManualInputProps> = ({
  value,
  onChangeValue,
  ariaLabel,
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [draft, setDraft] = useState<string>(() =>
    value !== undefined && Number.isFinite(value) ? String(value) : ''
  );

  React.useEffect(() => {
    if (!isFocused) {
      setDraft(value !== undefined && Number.isFinite(value) ? String(value) : '');
    }
  }, [value, isFocused]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextRaw = e.target.value;
    if (!/^[0-9.,\s]*$/.test(nextRaw)) return;
    setDraft(nextRaw);

    if (nextRaw.trim() === '') {
      onChangeValue(null);
      return;
    }
    const parsed = parsePolishNumber(nextRaw);
    if (parsed !== null) {
      onChangeValue(Math.max(0, Math.round(parsed)));
    }
  };

  const handleBlur = () => {
    setIsFocused(false);
    if (draft.trim() === '') {
      onChangeValue(null);
      setDraft('');
      return;
    }
    const parsed = parsePolishNumber(draft);
    if (parsed === null) {
      onChangeValue(null);
      setDraft('');
      return;
    }
    const finalVal = Math.max(0, Math.round(parsed));
    onChangeValue(finalVal);
    setDraft(String(finalVal));
  };

  return (
    <input
      type="text"
      inputMode="decimal"
      value={draft}
      placeholder="Auto"
      aria-label={ariaLabel}
      onFocus={(e) => {
        setIsFocused(true);
        e.target.select();
      }}
      onBlur={handleBlur}
      onChange={handleChange}
      className="w-full px-2 py-1 pr-6 rounded-md bg-slate-950/90 border border-slate-700/80 text-white placeholder-slate-500 font-mono text-xs text-right font-semibold focus:border-indigo-400 focus:outline-hidden"
    />
  );
};

interface TargetAllocationWidgetProps {
  summary: PortfolioSummary;
  goals: UserGoals;
  onUpdateGoals: (partial: Partial<UserGoals>) => void;
  transactions?: Transaction[];
  rates?: CurrencyRates;
}

const DEFAULT_ALLOCATION: TargetAssetAllocation = {
  etf1Name: 'ETF 1: Rynki Rozwinięte / All-World (np. VWCE)',
  etf1Ticker: 'VWCE.DE',
  etf1Percent: 25,

  etf2Name: 'ETF 2: Rynki Wschodzące / S&P500 (np. EIMI)',
  etf2Ticker: 'EIMI.UK',
  etf2Percent: 15,

  bondsName: 'Polskie Obligacje Skarbowe (ROD / EDO / COI)',
  bondsPercent: 50,

  goldName: 'Złoto Fizyczne / Kruszce / ETC',
  goldPercent: 10,
};

export const TargetAllocationWidget: React.FC<TargetAllocationWidgetProps> = ({
  summary,
  goals,
  onUpdateGoals,
  transactions = [],
  rates = { PLN: 1, USD: 3.95, EUR: 4.28, GBP: 5.12 },
}) => {
  const [isEditingAllocation, setIsEditingAllocation] = useState(false);

  const alloc = goals.customAllocation || DEFAULT_ALLOCATION;
  const budget = goals.rebalanceBudgetPLN ?? 2500;

  // Local draft states when editing
  const [etf1Name, setEtf1Name] = useState(alloc.etf1Name);
  const [etf1Percent, setEtf1Percent] = useState(alloc.etf1Percent);

  const [etf2Name, setEtf2Name] = useState(alloc.etf2Name);
  const [etf2Percent, setEtf2Percent] = useState(alloc.etf2Percent);

  const [bondsName, setBondsName] = useState(alloc.bondsName);
  const [bondsPercent, setBondsPercent] = useState(alloc.bondsPercent);

  const [goldName, setGoldName] = useState(alloc.goldName);
  const [goldPercent, setGoldPercent] = useState(alloc.goldPercent);

  const sumPercent = etf1Percent + etf2Percent + bondsPercent + goldPercent;

  const handleSaveCustomAllocation = () => {
    onUpdateGoals({
      customAllocation: {
        etf1Name,
        etf1Ticker: alloc.etf1Ticker || 'ETF1',
        etf1Percent: Math.max(0, etf1Percent),

        etf2Name,
        etf2Ticker: alloc.etf2Ticker || 'ETF2',
        etf2Percent: Math.max(0, etf2Percent),

        bondsName,
        bondsPercent: Math.max(0, bondsPercent),

        goldName,
        goldPercent: Math.max(0, goldPercent),
      },
      targetBondsPercent: bondsPercent,
      targetETFPercent: etf1Percent + etf2Percent,
    });
    setIsEditingAllocation(false);
  };

  const handleAutoNormalize = () => {
    if (sumPercent <= 0) return;
    const factor = 100 / sumPercent;
    const b = Math.round(bondsPercent * factor);
    const e1 = Math.round(etf1Percent * factor);
    const e2 = Math.round(etf2Percent * factor);
    const g = 100 - (b + e1 + e2);
    setBondsPercent(b);
    setEtf1Percent(e1);
    setEtf2Percent(e2);
    setGoldPercent(Math.max(0, g));
  };

  // Compute current actual values mapped to the 4 categories
  const currentBondsPLN = summary.bondsValueGrossPLN || 0;
  const currentGoldPLN = summary.goldValueGrossPLN || 0;

  // Calculate real ETF 1 and ETF 2 current values from transactions if present
  let currentETF1PLN = 0;
  let currentETF2PLN = 0;
  let hasMatchedRealETFs = false;

  const fxConfig = {
    fxFeePercent: safeNum(goals.xtbFxFeePercent, 0),
    valuationOffsetPLN: safeNum(goals.xtbValuationOffsetPLN, 0),
  };

  const etfTransactions = transactions.filter((t) => t.type === 'etf');
  if (etfTransactions.length > 0) {
    const t1Prefix = (alloc.etf1Ticker || 'VWCE').split('.')[0].toUpperCase();
    const t2Prefix = (alloc.etf2Ticker || 'EIMI').split('.')[0].toUpperCase();

    let val1 = 0;
    let val2 = 0;
    let matchCount = 0;

    etfTransactions.forEach((tx) => {
      const txValueGrossPLN = calculateETFValues(tx, rates, fxConfig).currentValuePLN;
      const upTicker = tx.ticker.toUpperCase();
      const upName = tx.name.toUpperCase();

      if (upTicker.includes(t1Prefix) || (t1Prefix.length >= 3 && upName.includes(t1Prefix))) {
        val1 += txValueGrossPLN;
        matchCount++;
      } else if (upTicker.includes(t2Prefix) || (t2Prefix.length >= 3 && upName.includes(t2Prefix))) {
        val2 += txValueGrossPLN;
        matchCount++;
      } else {
        // Distribute unassigned ETF between the two
        val1 += txValueGrossPLN * 0.5;
        val2 += txValueGrossPLN * 0.5;
      }
    });

    if (matchCount > 0) {
      currentETF1PLN = val1;
      currentETF2PLN = val2;
      hasMatchedRealETFs = true;
    }
  }

  if (!hasMatchedRealETFs) {
    const totalETFVal = summary.etfValueGrossPLN || 0;
    const targetETF1Ratio = alloc.etf1Percent / Math.max(1, alloc.etf1Percent + alloc.etf2Percent);
    currentETF1PLN = totalETFVal * targetETF1Ratio;
    currentETF2PLN = totalETFVal * (1 - targetETF1Ratio);
  }

  const currentTotal = currentBondsPLN + currentGoldPLN + currentETF1PLN + currentETF2PLN;

  const currents = {
    etf1PLN: currentETF1PLN,
    etf2PLN: currentETF2PLN,
    bondsPLN: currentBondsPLN,
    goldPLN: currentGoldPLN,
  };

  const targets = {
    etf1Percent: alloc.etf1Percent,
    etf2Percent: alloc.etf2Percent,
    bondsPercent: alloc.bondsPercent,
    goldPercent: alloc.goldPercent,
  };

  const names = {
    etf1Name: alloc.etf1Name,
    etf2Name: alloc.etf2Name,
    bondsName: alloc.bondsName,
    goldName: alloc.goldName,
  };

  const selectedKeys: RebalanceAssetKey[] = Array.isArray(goals.rebalanceSelectedKeys)
    ? goals.rebalanceSelectedKeys
    : ALL_REBALANCE_KEYS;

  const manualAmounts: Partial<Record<RebalanceAssetKey, number>> =
    goals.rebalanceManualAmounts || {};

  const rebalance4 = calculateRebalanceRecommendation4Assets(
    currents,
    targets,
    names,
    budget,
    {
      includedKeys: selectedKeys,
      manualAmounts,
    }
  );

  const getEstimatedUnitPricePLN = (key: RebalanceAssetKey): number => {
    if (key === 'bonds') return 100;
    if (key === 'gold') {
      const goldTx = transactions.find((t) => t.type === 'gold');
      if (!goldTx) return 0;
      const ex = safeNum(rates[goldTx.currency], 1.0) || 1.0;
      return safeNum(goldTx.etfDetails?.currentPrice, goldTx.purchasePrice) * ex;
    }
    const prefix = (
      key === 'etf1' ? alloc.etf1Ticker || 'VWCE' : alloc.etf2Ticker || 'EIMI'
    )
      .split('.')[0]
      .toUpperCase();
    const matched =
      etfTransactions.find(
        (tx) =>
          tx.ticker.toUpperCase().includes(prefix) ||
          (prefix.length >= 3 && tx.name.toUpperCase().includes(prefix))
      ) || etfTransactions[key === 'etf1' ? 0 : 1];
    if (!matched) return 0;
    const ex = safeNum(rates[matched.currency], 1.0) || 1.0;
    return safeNum(matched.etfDetails?.currentPrice, matched.purchasePrice) * ex;
  };

  // SVG Donut calculation helpers
  const r = 38;
  const circumference = 2 * Math.PI * r;

  // Target donut offsets
  const tBondsDash = (safeNum(alloc.bondsPercent) / 100) * circumference;
  const tEtf1Dash = (safeNum(alloc.etf1Percent) / 100) * circumference;
  const tEtf2Dash = (safeNum(alloc.etf2Percent) / 100) * circumference;
  const tGoldDash = (safeNum(alloc.goldPercent) / 100) * circumference;

  // Current actual percentages
  const curBondsPct = currentTotal > 0 ? (currentBondsPLN / currentTotal) * 100 : 0;
  const curEtf1Pct = currentTotal > 0 ? (currentETF1PLN / currentTotal) * 100 : 0;
  const curEtf2Pct = currentTotal > 0 ? (currentETF2PLN / currentTotal) * 100 : 0;
  const curGoldPct = currentTotal > 0 ? (currentGoldPLN / currentTotal) * 100 : 0;

  const cBondsDash = (safeNum(curBondsPct) / 100) * circumference;
  const cEtf1Dash = (safeNum(curEtf1Pct) / 100) * circumference;
  const cEtf2Dash = (safeNum(curEtf2Pct) / 100) * circumference;
  const cGoldDash = (safeNum(curGoldPct) / 100) * circumference;

  const handleBudgetChange = (newBudget: number) => {
    onUpdateGoals({ rebalanceBudgetPLN: Math.max(0, newBudget) });
  };

  const handleToggleAsset = (key: RebalanceAssetKey) => {
    const isCurrentlySelected = selectedKeys.includes(key);
    const nextSelected = isCurrentlySelected
      ? selectedKeys.filter((k) => k !== key)
      : ALL_REBALANCE_KEYS.filter((k) => k === key || selectedKeys.includes(k));

    const nextManual = { ...manualAmounts };
    if (isCurrentlySelected) {
      delete nextManual[key];
    }

    onUpdateGoals({
      rebalanceSelectedKeys: nextSelected,
      rebalanceManualAmounts: nextManual,
    });
  };

  const handleManualAmountChange = (key: RebalanceAssetKey, nextVal: number | null) => {
    const nextManual: Partial<Record<RebalanceAssetKey, number>> = { ...manualAmounts };
    let nextSelected = selectedKeys;

    if (nextVal === null) {
      delete nextManual[key];
    } else {
      nextManual[key] = Math.max(0, Math.round(nextVal));
      if (!selectedKeys.includes(key)) {
        nextSelected = ALL_REBALANCE_KEYS.filter((k) => k === key || selectedKeys.includes(k));
      }
    }

    onUpdateGoals({
      rebalanceSelectedKeys: nextSelected,
      rebalanceManualAmounts: nextManual,
    });
  };

  const handleApplySelectionPreset = (keys: RebalanceAssetKey[]) => {
    const nextManual: Partial<Record<RebalanceAssetKey, number>> = {};
    keys.forEach((k) => {
      if (manualAmounts[k] !== undefined) {
        nextManual[k] = manualAmounts[k];
      }
    });
    onUpdateGoals({
      rebalanceSelectedKeys: keys,
      rebalanceManualAmounts: nextManual,
    });
  };

  const handleClearManualOverrides = () => {
    onUpdateGoals({
      rebalanceManualAmounts: {},
    });
  };

  const hasAnyManualOverride = Object.keys(manualAmounts).some(
    (k) => manualAmounts[k as RebalanceAssetKey] !== undefined
  );

  return (
    <div className="p-5 sm:p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-6">
      {/* Title & Edit Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-950/80 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
            <PieChart className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-white tracking-tight">
                Alokacja Docelowa: 2x ETF + Obligacje + Złoto
              </h2>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-indigo-950 text-indigo-300 border border-indigo-800">
                4 Składniki
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Twój własny skład portfela z ręcznie wpisanymi procentami i asystentem dopłat
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsEditingAllocation(!isEditingAllocation)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              isEditingAllocation
                ? 'bg-slate-700 text-white'
                : 'bg-slate-800 text-indigo-300 hover:text-white hover:bg-slate-700'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>{isEditingAllocation ? 'Anuluj edycję' : 'Zmień skład i procenty'}</span>
          </button>
        </div>
      </div>

      {/* Manual Percentage & Composition Editor */}
      {isEditingAllocation && (
        <div className="p-4 sm:p-5 rounded-xl bg-slate-950 border border-indigo-500/40 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                <Edit2 className="w-3.5 h-3.5 text-indigo-400" />
                Ręczna Konfiguracja Docelowego Składu i Udziałów %
              </h3>
              <p className="text-[11px] text-slate-400">
                Wpisz własne nazwy dla 2 ETF-ów, obligacji i złota oraz ustal ich procentowy udział
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`text-xs font-mono font-bold px-2 py-1 rounded ${
                  sumPercent === 100
                    ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                    : 'bg-rose-950 text-rose-300 border border-rose-800'
                }`}
              >
                Suma: {sumPercent}% / 100%
              </span>
              {sumPercent !== 100 && (
                <button
                  type="button"
                  onClick={handleAutoNormalize}
                  className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 text-xs font-medium cursor-pointer"
                >
                  Wyrównaj do 100%
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {/* Asset 1: Bonds */}
            <div className="p-3 rounded-lg bg-emerald-950/30 border border-emerald-500/40 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-emerald-400 flex items-center gap-1">
                  <Shield className="w-3.5 h-3.5" />
                  Obligacje Skarbowe
                </span>
                <span className="font-mono text-emerald-300 font-bold">{bondsPercent}%</span>
              </div>
              <input
                type="text"
                value={bondsName}
                onChange={(e) => setBondsName(e.target.value)}
                placeholder="np. Obligacje ROD / EDO / COI"
                className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white text-xs"
              />
              <div className="flex items-center gap-2">
                <NumericDraftInput
                  value={bondsPercent}
                  min={0}
                  max={100}
                  fallbackOnEmpty={0}
                  onValueChange={(val) => setBondsPercent(val)}
                  ariaLabel="Udział obligacji (%)"
                  className="w-20 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white font-mono font-bold text-right text-xs focus:border-emerald-500 focus:outline-hidden"
                />
                <span className="text-slate-400">% portfela</span>
              </div>
            </div>

            {/* Asset 2: ETF 1 */}
            <div className="p-3 rounded-lg bg-cyan-950/30 border border-cyan-500/40 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-cyan-400 flex items-center gap-1">
                  <Layers className="w-3.5 h-3.5" />
                  ETF 1 (Globalny)
                </span>
                <span className="font-mono text-cyan-300 font-bold">{etf1Percent}%</span>
              </div>
              <input
                type="text"
                value={etf1Name}
                onChange={(e) => setEtf1Name(e.target.value)}
                placeholder="np. Vanguard All-World (VWCE)"
                className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white text-xs"
              />
              <div className="flex items-center gap-2">
                <NumericDraftInput
                  value={etf1Percent}
                  min={0}
                  max={100}
                  fallbackOnEmpty={0}
                  onValueChange={(val) => setEtf1Percent(val)}
                  ariaLabel="Udział ETF 1 (%)"
                  className="w-20 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white font-mono font-bold text-right text-xs focus:border-cyan-500 focus:outline-hidden"
                />
                <span className="text-slate-400">% portfela</span>
              </div>
            </div>

            {/* Asset 3: ETF 2 */}
            <div className="p-3 rounded-lg bg-indigo-950/30 border border-indigo-500/40 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-indigo-400 flex items-center gap-1">
                  <Layers className="w-3.5 h-3.5" />
                  ETF 2 (Wschodzący / S&P500)
                </span>
                <span className="font-mono text-indigo-300 font-bold">{etf2Percent}%</span>
              </div>
              <input
                type="text"
                value={etf2Name}
                onChange={(e) => setEtf2Name(e.target.value)}
                placeholder="np. iShares EM IMI (EIMI) / S&P500"
                className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white text-xs"
              />
              <div className="flex items-center gap-2">
                <NumericDraftInput
                  value={etf2Percent}
                  min={0}
                  max={100}
                  fallbackOnEmpty={0}
                  onValueChange={(val) => setEtf2Percent(val)}
                  ariaLabel="Udział ETF 2 (%)"
                  className="w-20 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white font-mono font-bold text-right text-xs focus:border-indigo-500 focus:outline-hidden"
                />
                <span className="text-slate-400">% portfela</span>
              </div>
            </div>

            {/* Asset 4: Gold */}
            <div className="p-3 rounded-lg bg-amber-950/30 border border-amber-500/40 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-amber-400 flex items-center gap-1">
                  <Coins className="w-3.5 h-3.5" />
                  Złoto & Kruszce
                </span>
                <span className="font-mono text-amber-300 font-bold">{goldPercent}%</span>
              </div>
              <input
                type="text"
                value={goldName}
                onChange={(e) => setGoldName(e.target.value)}
                placeholder="np. Złoto Fizyczne / 4GLD / Krugerrand"
                className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white text-xs"
              />
              <div className="flex items-center gap-2">
                <NumericDraftInput
                  value={goldPercent}
                  min={0}
                  max={100}
                  fallbackOnEmpty={0}
                  onValueChange={(val) => setGoldPercent(val)}
                  ariaLabel="Udział Złota (%)"
                  className="w-20 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white font-mono font-bold text-right text-xs focus:border-amber-500 focus:outline-hidden"
                />
                <span className="text-slate-400">% portfela</span>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={handleSaveCustomAllocation}
              className="px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-md cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Zapisz mój plan docelowy</span>
            </button>
          </div>
        </div>
      )}

      {/* Two Donut Charts Side-by-Side: TARGET vs CURRENT */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-1">
        {/* Chart 1: Target Allocation (CEL) */}
        <ExplainedTile
          title="1. Twój Docelowy Plan (Alokacja %)"
          purpose="Pokazuje modelowe proporcje portfela, do których dążysz pomiędzy obligacjami, ETF-ami i złotem."
          formula="Procenty zdefiniowane w 'Zmień skład i procenty' (suma = 100%). Służą jako punkt odniesienia dla asystenta dopłat."
          className="p-4 rounded-xl bg-slate-950/70 border border-slate-800/80 space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-indigo-300 uppercase tracking-wider flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-indigo-400" />
              1. Twój Docelowy Plan (Cel)
            </span>
            <span className="text-xs font-mono text-slate-400 font-bold">
              100%
            </span>
          </div>

          <div className="flex items-center justify-center gap-6 py-2">
            {/* SVG Donut Target */}
            <div className="relative w-36 h-36 flex items-center justify-center shrink-0">
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r={r} fill="transparent" stroke="#1e293b" strokeWidth="12" />
                {/* Bonds */}
                <circle
                  cx="50"
                  cy="50"
                  r={r}
                  fill="transparent"
                  stroke="#10b981"
                  strokeWidth="12"
                  strokeDasharray={`${tBondsDash} ${circumference}`}
                  strokeDashoffset="0"
                />
                {/* ETF 1 */}
                <circle
                  cx="50"
                  cy="50"
                  r={r}
                  fill="transparent"
                  stroke="#06b6d4"
                  strokeWidth="12"
                  strokeDasharray={`${tEtf1Dash} ${circumference}`}
                  strokeDashoffset={-tBondsDash}
                />
                {/* ETF 2 */}
                <circle
                  cx="50"
                  cy="50"
                  r={r}
                  fill="transparent"
                  stroke="#818cf8"
                  strokeWidth="12"
                  strokeDasharray={`${tEtf2Dash} ${circumference}`}
                  strokeDashoffset={-(tBondsDash + tEtf1Dash)}
                />
                {/* Gold */}
                <circle
                  cx="50"
                  cy="50"
                  r={r}
                  fill="transparent"
                  stroke="#f59e0b"
                  strokeWidth="12"
                  strokeDasharray={`${tGoldDash} ${circumference}`}
                  strokeDashoffset={-(tBondsDash + tEtf1Dash + tEtf2Dash)}
                />
              </svg>
              <div className="absolute text-center">
                <span className="text-[10px] text-slate-400 font-mono">DOCELOWO</span>
                <div className="text-xs font-bold font-mono text-white">
                  {alloc.bondsPercent}/{alloc.etf1Percent}/{alloc.etf2Percent}/{alloc.goldPercent}
                </div>
              </div>
            </div>

            {/* Target Legend */}
            <div className="space-y-1.5 text-xs font-mono">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-400 shrink-0" />
                <span className="text-slate-300 truncate max-w-[150px]">Obligacje:</span>
                <strong className="text-emerald-400">{alloc.bondsPercent}%</strong>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-xs bg-cyan-400 shrink-0" />
                <span className="text-slate-300 truncate max-w-[150px]">ETF 1:</span>
                <strong className="text-cyan-400">{alloc.etf1Percent}%</strong>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-xs bg-indigo-400 shrink-0" />
                <span className="text-slate-300 truncate max-w-[150px]">ETF 2:</span>
                <strong className="text-indigo-400">{alloc.etf2Percent}%</strong>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-xs bg-amber-400 shrink-0" />
                <span className="text-slate-300 truncate max-w-[150px]">Złoto:</span>
                <strong className="text-amber-400">{alloc.goldPercent}%</strong>
              </div>
            </div>
          </div>
        </ExplainedTile>

        {/* Chart 2: Current Actual Allocation (STAN FAKTYCZNY) */}
        <ExplainedTile
          title="2. Aktualny Stan Portfela (%)"
          purpose="Rzeczywisty podział Twojego obecnego kapitału pomiędzy 4 klasy aktywów."
          formula="(Wartość danej klasy w PLN / Łączna wycena aktywów) × 100%. Odchylenie od wykresu po lewej pokazuje, czego masz obecnie za mało lub za dużo."
          className="p-4 rounded-xl bg-slate-950/70 border border-slate-800/80 space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              2. Aktualny Stan Portfela
            </span>
            <span className="text-xs font-mono text-slate-400 font-bold">
              Łącznie: {formatPLN(currentTotal, false)}
            </span>
          </div>

          <div className="flex items-center justify-center gap-6 py-2">
            {/* SVG Donut Current */}
            <div className="relative w-36 h-36 flex items-center justify-center shrink-0">
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r={r} fill="transparent" stroke="#1e293b" strokeWidth="12" />
                <circle
                  cx="50"
                  cy="50"
                  r={r}
                  fill="transparent"
                  stroke="#10b981"
                  strokeWidth="12"
                  strokeDasharray={`${cBondsDash} ${circumference}`}
                  strokeDashoffset="0"
                />
                <circle
                  cx="50"
                  cy="50"
                  r={r}
                  fill="transparent"
                  stroke="#06b6d4"
                  strokeWidth="12"
                  strokeDasharray={`${cEtf1Dash} ${circumference}`}
                  strokeDashoffset={-cBondsDash}
                />
                <circle
                  cx="50"
                  cy="50"
                  r={r}
                  fill="transparent"
                  stroke="#818cf8"
                  strokeWidth="12"
                  strokeDasharray={`${cEtf2Dash} ${circumference}`}
                  strokeDashoffset={-(cBondsDash + cEtf1Dash)}
                />
                <circle
                  cx="50"
                  cy="50"
                  r={r}
                  fill="transparent"
                  stroke="#f59e0b"
                  strokeWidth="12"
                  strokeDasharray={`${cGoldDash} ${circumference}`}
                  strokeDashoffset={-(cBondsDash + cEtf1Dash + cEtf2Dash)}
                />
              </svg>
              <div className="absolute text-center">
                <span className="text-[10px] text-slate-400 font-mono">AKTUALNIE</span>
                <div className="text-xs font-bold font-mono text-emerald-400">
                  {safeFixed(curBondsPct, 0)}/{safeFixed(curEtf1Pct, 0)}/{safeFixed(curEtf2Pct, 0)}/{safeFixed(curGoldPct, 0)}
                </div>
              </div>
            </div>

            {/* Current Details */}
            <div className="space-y-1.5 text-xs font-mono">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-400 shrink-0" />
                <span className="text-slate-300">Obligacje:</span>
                <strong className="text-emerald-400">{safeFixed(curBondsPct, 1)}%</strong>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-xs bg-cyan-400 shrink-0" />
                <span className="text-slate-300">ETF 1:</span>
                <strong className="text-cyan-400">{safeFixed(curEtf1Pct, 1)}%</strong>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-xs bg-indigo-400 shrink-0" />
                <span className="text-slate-300">ETF 2:</span>
                <strong className="text-indigo-400">{safeFixed(curEtf2Pct, 1)}%</strong>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-xs bg-amber-400 shrink-0" />
                <span className="text-slate-300">Złoto:</span>
                <strong className="text-amber-400">{safeFixed(curGoldPct, 1)}%</strong>
              </div>
            </div>
          </div>
        </ExplainedTile>
      </div>

      {/* SMART 4-ASSET REBALANCING & CONTRIBUTION ADVISOR */}
      <div className="p-4 sm:p-5 rounded-xl bg-gradient-to-br from-slate-950 via-slate-950 to-indigo-950/30 border border-indigo-500/30 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-indigo-400 shrink-0" />
            <h3 className="text-sm font-bold text-white">
              Asystent Dopłat dla 4 Składników (Jak podzielić kolejną wpłatę?)
            </h3>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-400">Budżet na dopłatę:</span>
            <div className="relative w-32">
              <NumericDraftInput
                value={budget}
                min={0}
                fallbackOnEmpty={0}
                onValueChange={handleBudgetChange}
                ariaLabel="Budżet na dopłatę (PLN)"
                className="w-full px-2.5 py-1 pr-6 rounded-lg bg-slate-900 border border-indigo-500/50 text-white font-mono text-xs text-right font-bold focus:outline-hidden"
              />
              <span className="absolute right-2 top-1 text-xs text-slate-500 font-mono">zł</span>
            </div>
          </div>
        </div>

        {/* Selection filter & quick presets bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-slate-900/70 border border-slate-800/80 rounded-xl px-3 py-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-slate-400 mr-1">Aktywne produkty:</span>
            <button
              type="button"
              onClick={() => handleApplySelectionPreset(['etf1', 'etf2', 'bonds', 'gold'])}
              className={`px-2 py-0.5 rounded-md font-medium transition-colors cursor-pointer ${
                selectedKeys.length === 4
                  ? 'bg-indigo-500/30 text-indigo-200 border border-indigo-400/50'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              Wszystkie (4)
            </button>
            <button
              type="button"
              onClick={() => handleApplySelectionPreset(['etf1', 'etf2'])}
              className={`px-2 py-0.5 rounded-md font-medium transition-colors cursor-pointer ${
                selectedKeys.length === 2 &&
                selectedKeys.includes('etf1') &&
                selectedKeys.includes('etf2')
                  ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/50'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              Tylko ETF-y
            </button>
            <button
              type="button"
              onClick={() => handleApplySelectionPreset(['bonds', 'gold'])}
              className={`px-2 py-0.5 rounded-md font-medium transition-colors cursor-pointer ${
                selectedKeys.length === 2 &&
                selectedKeys.includes('bonds') &&
                selectedKeys.includes('gold')
                  ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/50'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              Obligacje + Złoto
            </button>

            {hasAnyManualOverride && (
              <button
                type="button"
                onClick={handleClearManualOverrides}
                className="px-2 py-0.5 rounded-md font-medium bg-amber-950/60 text-amber-300 border border-amber-500/40 hover:bg-amber-900/60 transition-colors flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Wyczyść kwoty ręczne</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            {rebalance4.manualLockedTotalPLN > 0 && (
              <span className="text-amber-300">
                Ręcznie: <strong>{formatPLN(rebalance4.manualLockedTotalPLN, false)}</strong>
              </span>
            )}
            <span className="text-slate-300">
              Auto wg %:{' '}
              <strong className="text-emerald-400">
                {formatPLN(rebalance4.autoDistributedTotalPLN, false)}
              </strong>
            </span>
          </div>
        </div>

        {/* Suggestion Card */}
        <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3">
          <div className="text-xs text-slate-300 leading-relaxed font-sans flex items-start gap-2">
            {rebalance4.overBudgetPLN > 0 || rebalance4.unallocatedPLN > 0 ? (
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1">
              <div>
                <strong className="text-white">
                  Rekomendacja dla kwoty {formatPLN(budget, false)}:{' '}
                </strong>
                <span>{rebalance4.explanation}</span>
              </div>
              {rebalance4.overBudgetPLN > 0 && (
                <p className="text-[11px] text-amber-300">
                  Uwaga: suma kwot ręcznych ({formatPLN(rebalance4.manualLockedTotalPLN, false)}) przekracza budżet o{' '}
                  <strong>{formatPLN(rebalance4.overBudgetPLN, false)}</strong>.
                </p>
              )}
              {rebalance4.unallocatedPLN > 0 && rebalance4.overBudgetPLN === 0 && (
                <p className="text-[11px] text-amber-300">
                  Pozostało <strong>{formatPLN(rebalance4.unallocatedPLN, false)}</strong> — zaznacz przynajmniej jeden produkt bez wpisanej kwoty ręcznej, aby system sam go podzielił.
                </p>
              )}
            </div>
          </div>

          {/* Action Boxes for 4 Assets */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            {rebalance4.items.map((it) => {
              const activeBorder =
                it.key === 'bonds'
                  ? 'border-emerald-500/40 text-emerald-400 bg-emerald-950/30'
                  : it.key === 'etf1'
                  ? 'border-cyan-500/40 text-cyan-400 bg-cyan-950/30'
                  : it.key === 'etf2'
                  ? 'border-indigo-500/40 text-indigo-400 bg-indigo-950/30'
                  : 'border-amber-500/40 text-amber-400 bg-amber-950/30';

              const checkboxActiveBg =
                it.key === 'bonds'
                  ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                  : it.key === 'etf1'
                  ? 'bg-cyan-400 border-cyan-300 text-slate-950'
                  : it.key === 'etf2'
                  ? 'bg-indigo-400 border-indigo-300 text-slate-950'
                  : 'bg-amber-400 border-amber-300 text-slate-950';

              const manualVal = manualAmounts[it.key];

              return (
                <ExplainedTile
                  key={it.key}
                  title={`Dopłata: ${it.name}`}
                  purpose="Pozwala zaznaczyć czy ten produkt ma uczestniczyć w podziale budżetu albo wpisać własną stałą kwotę (reszta budżetu zostanie rozdzielona automatycznie na pozostałe zaznaczone pozycje)."
                  formula={
                    it.isManualLocked
                      ? `Zablokowano ręcznie ${formatPLN(it.addPLN, false)}. Pozostałe ${formatPLN(rebalance4.autoDistributedTotalPLN, false)} z budżetu trafia do innych zaznaczonych pozycji bez blokady.`
                      : it.isIncluded
                      ? `Z pozostałego budżetu wylicza dopłatę dążącą do docelowych proporcji (Cel w portfelu: ${it.targetPercent}%, w aktywnej grupie: ${safeFixed(it.normalizedTargetPercent, 0)}%).`
                      : 'Produkt odznaczony — nie otrzymuje żadnej kwoty z tej dopłaty (0 zł).'
                  }
                  badgePosition="top-right-offset"
                  className={`p-3 rounded-xl border flex flex-col justify-between gap-2.5 transition-all ${
                    it.isIncluded
                      ? activeBorder
                      : 'border-slate-800/80 bg-slate-950/40 text-slate-500 opacity-70'
                  }`}
                >
                  {/* Top row: Interactive checkbox + asset title (pr-6 keeps clear of ? icon) */}
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleAsset(it.key);
                      }}
                      className="flex items-start gap-2 w-full text-left pr-6 cursor-pointer group"
                      title={
                        it.isIncluded
                          ? 'Kliknij, aby odznaczyć i pominąć w tym podziale'
                          : 'Kliknij, aby uwzględnić w podziale budżetu'
                      }
                    >
                      <span
                        className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                          it.isIncluded
                            ? checkboxActiveBg
                            : 'border-slate-600 bg-slate-900 text-transparent group-hover:border-slate-400'
                        }`}
                      >
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                      <span
                        className={`text-[11px] uppercase font-mono font-bold leading-tight break-words ${
                          it.isIncluded ? '' : 'text-slate-400 line-through'
                        }`}
                      >
                        {it.name}
                      </span>
                    </button>

                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-400 font-sans">
                        {!it.isIncluded
                          ? 'Pominięty w podziale'
                          : it.isManualLocked
                          ? 'Wpisano ręcznie:'
                          : 'Dokup za (Auto):'}
                      </span>
                      {it.isManualLocked && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-mono font-bold text-amber-300">
                          <Lock className="w-2.5 h-2.5" />
                          <span>Stała</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Hero amount & after-deposit share */}
                  <div className="space-y-0.5">
                    <div
                      className={`text-lg font-bold font-mono tabular-nums ${
                        !it.isIncluded ? 'text-slate-500' : ''
                      }`}
                    >
                      +{formatPLN(it.addPLN, false)}
                    </div>
                    {(() => {
                      const unitPricePLN = getEstimatedUnitPricePLN(it.key);
                      if (!it.isIncluded || it.addPLN <= 0 || unitPricePLN <= 0) return null;
                      const estQty = it.addPLN / unitPricePLN;
                      const qtyText =
                        it.key === 'bonds'
                          ? `~${Math.floor(estQty)} szt. (po 100 zł)`
                          : it.key === 'gold'
                          ? `~${safeFixed(estQty, 2)} j./g`
                          : `~${safeFixed(estQty, 2)} szt.`;
                      return (
                        <div className="text-[10px] font-mono text-cyan-300/90">
                          {qtyText}
                        </div>
                      );
                    })()}
                    <div className="text-[10px] font-mono text-slate-400 flex items-center justify-between">
                      <span>Po wpłacie: {safeFixed(it.newPercent, 1)}%</span>
                      <span>Cel: {it.targetPercent}%</span>
                    </div>
                  </div>

                  {/* Optional manual override input */}
                  <div
                    className="pt-2 border-t border-slate-800/70 space-y-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-between text-[10px] text-slate-400 font-sans">
                      <span>Ręczna kwota (opcjonalnie):</span>
                      {manualVal !== undefined && (
                        <button
                          type="button"
                          onClick={() => handleManualAmountChange(it.key, null)}
                          className="text-amber-300 hover:text-white flex items-center gap-0.5 font-semibold cursor-pointer"
                          title="Usuń blokadę ręczną i wróć do Auto"
                        >
                          <X className="w-3 h-3" />
                          <span>Auto</span>
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <OptionalManualInput
                        value={manualVal}
                        onChangeValue={(val) => handleManualAmountChange(it.key, val)}
                        ariaLabel={`Ręczna kwota dla ${it.name} (PLN)`}
                      />
                      <span className="absolute right-2 top-1 text-[11px] text-slate-500 font-mono pointer-events-none">
                        zł
                      </span>
                    </div>
                  </div>
                </ExplainedTile>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
