import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CurrencyRates,
  FXValuationConfig,
  Transaction,
  UserGoals,
} from '../types/investment';
import {
  calculateAccumulatedDividendsAnalytics,
  DividendPeriodPreset,
  formatPLN,
  getTodayISODate,
  safeFixed,
  safeNum,
} from '../utils/calculations';
import { ExplainedTile } from './TileHelp';
import { NumericDraftInput } from './NumericDraftInput';
import {
  TrendingUp,
  Calendar,
  SlidersHorizontal,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Layers,
  Plus,
  Check,
} from 'lucide-react';

interface AccumulatedDividendsViewProps {
  transactions: Transaction[];
  rates: CurrencyRates;
  goals: UserGoals;
  fxConfig?: FXValuationConfig;
  onUpdateGoals: (partial: Partial<UserGoals>) => void;
  onOpenAddETF?: () => void;
}

type ForecastChartMetric = 'cumDividendCapital' | 'annualDividend' | 'totalCapital';

const HORIZON_OPTIONS = [5, 10, 15, 20] as const;

export const AccumulatedDividendsView: React.FC<AccumulatedDividendsViewProps> = ({
  transactions,
  rates,
  goals,
  fxConfig,
  onUpdateGoals,
  onOpenAddETF,
}) => {
  const todayISO = getTodayISODate();
  const earliestETFDate = useMemo(() => {
    const dates = transactions
      .filter((t) => t.type === 'etf' && t.date)
      .map((t) => t.date.slice(0, 10))
      .sort();
    return dates[0] || `${new Date().getFullYear()}-01-01`;
  }, [transactions]);

  const [periodPreset, setPeriodPreset] = useState<DividendPeriodPreset>('ALL');
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [customStartDate, setCustomStartDate] = useState<string>(earliestETFDate);
  const [customEndDate, setCustomEndDate] = useState<string>(todayISO);
  const [horizonYears, setHorizonYears] = useState<number>(15);

  const [simMonthlyDepositPLN, setSimMonthlyDepositPLN] = useState<number>(
    Math.max(0, safeNum(goals.monthlyContributionPLN, 2000))
  );
  const [simAnnualReturnPercent, setSimAnnualReturnPercent] = useState<number>(
    Math.max(1, safeNum(goals.expectedETFReturnPercent, 8.0))
  );
  const hasUserEditedDepositRef = useRef(false);
  const hasUserEditedReturnRef = useRef(false);

  // Sync automatically when Firestore finishes hydrating user's saved goals
  useEffect(() => {
    if (!hasUserEditedDepositRef.current) {
      setSimMonthlyDepositPLN(Math.max(0, safeNum(goals.monthlyContributionPLN, 2000)));
    }
  }, [goals.monthlyContributionPLN]);

  useEffect(() => {
    if (!hasUserEditedReturnRef.current) {
      setSimAnnualReturnPercent(Math.max(1, safeNum(goals.expectedETFReturnPercent, 8.0)));
    }
  }, [goals.expectedETFReturnPercent]);

  const [chartMetric, setChartMetric] = useState<ForecastChartMetric>('cumDividendCapital');
  const [showYieldEditor, setShowYieldEditor] = useState<boolean>(false);
  const [showFullProjectionTable, setShowFullProjectionTable] = useState<boolean>(false);
  const [activeProjectionIdx, setActiveProjectionIdx] = useState<number | null>(null);
  const [activeMonthIdx, setActiveMonthIdx] = useState<number>(new Date().getMonth());

  const analytics = useMemo(
    () =>
      calculateAccumulatedDividendsAnalytics(transactions, rates, goals, fxConfig, {
        periodPreset,
        selectedYear,
        customStartDate,
        customEndDate,
        horizonYears,
        monthlyDepositPLN: simMonthlyDepositPLN,
        annualTotalReturnPercent: simAnnualReturnPercent,
        fallbackStartingCapitalPLN: 10000,
      }),
    [
      transactions,
      rates,
      goals,
      fxConfig,
      periodPreset,
      selectedYear,
      customStartDate,
      customEndDate,
      horizonYears,
      simMonthlyDepositPLN,
      simAnnualReturnPercent,
    ]
  );

  const handleUpdateTickerYield = (ticker: string, nextYield: number) => {
    const clamped = Math.max(0, Math.min(15, Number(nextYield.toFixed(2))));
    onUpdateGoals({
      etfDividendYields: {
        ...(goals.etfDividendYields || {}),
        [ticker]: clamped,
      },
    });
  };

  const handleResetYields = () => {
    onUpdateGoals({
      etfDividendYields: {},
      defaultDividendYieldPercent: 1.8,
    });
  };

  const hasCustomYields = Boolean(
    goals.etfDividendYields && Object.keys(goals.etfDividendYields).length > 0
  );

  const isDepositDifferentFromGoals =
    Math.round(simMonthlyDepositPLN) !== Math.round(safeNum(goals.monthlyContributionPLN, 2000));

  const finalYearProj =
    analytics.futureProjections[analytics.futureProjections.length - 1] || null;

  const inspectedIdx =
    activeProjectionIdx !== null && activeProjectionIdx < analytics.futureProjections.length
      ? activeProjectionIdx
      : analytics.futureProjections.length - 1;
  const inspectedRow =
    inspectedIdx >= 0 ? analytics.futureProjections[inspectedIdx] : null;

  // Chart geometry
  const svgW = 860;
  const svgH = 260;
  const padL = 70;
  const padR = 20;
  const padT = 22;
  const padB = 34;
  const innerW = svgW - padL - padR;
  const innerH = svgH - padT - padB;

  const getMetricValue = (
    row: (typeof analytics.futureProjections)[number],
    scenario: 'withDeposits' | 'withoutDeposits'
  ) => {
    const s = row[scenario];
    if (chartMetric === 'annualDividend') return s.annualRawDividendPLN;
    if (chartMetric === 'totalCapital') return s.totalCapitalPLN;
    return s.cumulativeDividendCapitalPLN;
  };

  const maxChartVal = useMemo(() => {
    if (analytics.futureProjections.length === 0) return 1000;
    const rawMax = Math.max(
      ...analytics.futureProjections.map((r) =>
        Math.max(getMetricValue(r, 'withDeposits'), getMetricValue(r, 'withoutDeposits'))
      ),
      100
    );
    return rawMax * 1.12;
  }, [analytics.futureProjections, chartMetric]);

  const toX = (idx: number) => {
    const count = analytics.futureProjections.length;
    if (count <= 1) return padL + innerW / 2;
    return padL + (idx / (count - 1)) * innerW;
  };

  const toY = (val: number) => {
    const clamped = Math.max(0, val);
    return padT + innerH - (clamped / maxChartVal) * innerH;
  };

  const withDepositsPath = useMemo(() => {
    if (analytics.futureProjections.length === 0) return '';
    return analytics.futureProjections
      .map(
        (r, i) =>
          `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(getMetricValue(r, 'withDeposits')).toFixed(1)}`
      )
      .join(' ');
  }, [analytics.futureProjections, chartMetric, maxChartVal]);

  const withoutDepositsPath = useMemo(() => {
    if (analytics.futureProjections.length === 0) return '';
    return analytics.futureProjections
      .map(
        (r, i) =>
          `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(getMetricValue(r, 'withoutDeposits')).toFixed(1)}`
      )
      .join(' ');
  }, [analytics.futureProjections, chartMetric, maxChartVal]);

  const withDepositsAreaPath = useMemo(() => {
    if (!withDepositsPath || analytics.futureProjections.length === 0) return '';
    const lastIdx = analytics.futureProjections.length - 1;
    return `${withDepositsPath} L ${toX(lastIdx).toFixed(1)} ${(padT + innerH).toFixed(1)} L ${toX(0).toFixed(1)} ${(padT + innerH).toFixed(1)} Z`;
  }, [withDepositsPath, analytics.futureProjections.length]);

  const yGridTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
    val: maxChartVal * t,
    y: padT + innerH * (1 - t),
  }));

  const formatCompactPLN = (v: number) => {
    if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1).replace('.', ',')} mln`;
    if (v >= 10_000) return `${Math.round(v / 1000)} tys.`;
    return `${Math.round(v).toLocaleString('pl-PL')} zł`;
  };

  const visibleProjectionRows = showFullProjectionTable
    ? analytics.futureProjections
    : analytics.futureProjections.filter(
        (r, idx) =>
          r.yearOffset <= 3 ||
          r.yearOffset === 5 ||
          r.yearOffset === 10 ||
          r.yearOffset === 15 ||
          idx === analytics.futureProjections.length - 1
      );

  const cyf = analytics.currentYearForecast;
  const ps = analytics.periodSummary;

  const maxMonthlyVal = Math.max(
    ...analytics.currentYearMonthlyBreakdown.map((m) =>
      Math.max(m.dividendsWithDepositsPLN, m.dividendsNoDepositsPLN)
    ),
    1
  );
  const activeMonthPoint =
    analytics.currentYearMonthlyBreakdown[activeMonthIdx] ||
    analytics.currentYearMonthlyBreakdown[0];

  return (
    <section
      id="accumulated-dividends-section"
      className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden"
    >
      {/* Header Bar */}
      <div className="p-5 border-b border-slate-800 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-400 shrink-0" />
              <h2 className="text-base font-bold text-white tracking-tight">
                Akumulowane Dywidendy ETF — Historia, Koniec Roku i Prognoza
              </h2>
            </div>
            <p className="text-xs text-slate-400">
              Reinwestowane dywidendy w funduszach Acc · Średnia ważona stopa dywidendy:{' '}
              <span className="font-mono tabular-nums text-emerald-400 font-semibold">
                {safeFixed(analytics.weightedDividendYieldPercent, 2)}%
              </span>{' '}
              rocznie · Portfel ETF:{' '}
              <span className="font-mono tabular-nums text-slate-200 font-semibold">
                {formatPLN(analytics.currentETFValuePLN, false)}
              </span>
            </p>
          </div>

          {/* Period Selector */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'ALL', label: 'Cały okres' },
                { id: 'YTD', label: `Ten rok (${analytics.currentYear})` },
                { id: 'LAST_3M', label: 'Ost. 3 m-ce' },
                { id: 'LAST_6M', label: 'Ost. 6 m-cy' },
                { id: 'LAST_12M', label: 'Ost. 12 m-cy' },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setPeriodPreset(btn.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  periodPreset === btn.id
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40'
                    : 'bg-slate-950/70 text-slate-400 border border-slate-800 hover:text-slate-200'
                }`}
              >
                {btn.label}
              </button>
            ))}

            {analytics.availableYears.map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => {
                  setSelectedYear(yr);
                  setPeriodPreset('YEAR');
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-mono tabular-nums transition-colors cursor-pointer ${
                  periodPreset === 'YEAR' && selectedYear === yr
                    ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/40'
                    : 'bg-slate-950/70 text-slate-400 border border-slate-800 hover:text-slate-200'
                }`}
              >
                {yr}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setPeriodPreset('CUSTOM')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                periodPreset === 'CUSTOM'
                  ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/40'
                  : 'bg-slate-950/70 text-slate-400 border border-slate-800 hover:text-slate-200'
              }`}
            >
              Własny okres
            </button>
          </div>
        </div>

        {/* Custom Date Range Picker (shown when CUSTOM is active) */}
        {periodPreset === 'CUSTOM' && (
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-800/70 text-xs">
            <span className="text-slate-400 font-medium">Zakres analizy:</span>
            <label className="flex items-center gap-1.5 text-slate-400">
              <span>Od</span>
              <input
                type="date"
                value={customStartDate}
                max={todayISO}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-slate-100 font-mono text-xs focus:border-cyan-400 focus:outline-hidden"
              />
            </label>
            <label className="flex items-center gap-1.5 text-slate-400">
              <span>Do</span>
              <input
                type="date"
                value={customEndDate}
                max={todayISO}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-slate-100 font-mono text-xs focus:border-cyan-400 focus:outline-hidden"
              />
            </label>
            <span className="text-[11px] font-mono text-slate-500">
              ({ps.daysInPeriod} dni z kapitałem ETF)
            </span>
          </div>
        )}
      </div>

      {/* Empty State Banner if no ETFs in portfolio */}
      {!analytics.hasETFs && (
        <div className="px-5 py-4 bg-slate-950/60 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-slate-300">
            Brak pozycji ETF w portfelu — historia akumulowanych dywidend wynosi 0 zł. Poniższa prognoza wieloletnia pokazuje symulację dla startowego kapitału{' '}
            <span className="font-mono text-white font-semibold">10 000 zł</span>.
          </div>
          {onOpenAddETF && (
            <button
              type="button"
              onClick={onOpenAddETF}
              className="px-3 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-xs flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Dodaj pierwszy ETF
            </button>
          )}
        </div>
      )}

      {/* KPI Strip — 4 Clear Financial Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-800 border-b border-slate-800">
        {/* KPI 1: Period Growth from Accumulated Dividends */}
        <ExplainedTile
          title="Wzrost Kapitału z Dywidend (Okres)"
          purpose="Pokazuje, o ile wzrósł Twój kapitał w wybranym okresie wyłącznie dzięki reinwestowanym dywidendom wewnątrz ETF-ów akumulujących (Acc)."
          formula="Nowe dywidendy w okresie (średni kapitał × stopa dywidendy × czas) + wzrost cenowy na wcześniej zakumulowanych dywidendach."
          activeNote={`Okres: ${ps.label} (${ps.startDate} – ${ps.endDate})`}
          className="p-4 sm:p-5 bg-slate-900/80"
        >
          <div className="text-[11px] uppercase tracking-wider text-slate-400 font-medium">
            Wzrost z dywidend · {ps.label}
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-400">
            +{formatPLN(ps.totalDividendCapitalGainPLN)}
          </div>
          <div className="mt-2 space-y-0.5 text-[11px] text-slate-400 font-mono tabular-nums">
            <div className="flex items-center justify-between gap-2">
              <span className="font-sans text-slate-500">Same dywidendy (Acc):</span>
              <span className="text-slate-200">+{formatPLN(ps.rawDividendsAccruedPLN)}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-sans text-slate-500">Procent składany z dyw.:</span>
              <span
                className={
                  ps.compoundingOnPriorDividendsPLN >= 0 ? 'text-emerald-300' : 'text-rose-400'
                }
              >
                {ps.compoundingOnPriorDividendsPLN >= 0 ? '+' : ''}
                {formatPLN(ps.compoundingOnPriorDividendsPLN)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-sans text-slate-500">Średnio miesięcznie:</span>
              <span className="text-slate-300">{formatPLN(ps.monthlyEquivalentPLN)}/mc</span>
            </div>
          </div>
        </ExplainedTile>

        {/* KPI 2: Current Year YTD */}
        <ExplainedTile
          title={`Narosło w ${cyf.year} roku (YTD)`}
          purpose="Szacuje sumę dywidend, które spółki z Twoich ETF-ów wypracowały i automatycznie reinwestowały od 1 stycznia do dzisiaj."
          formula="Suma miesięcznych naliczeń od 01.01 do dziś dla każdej partii ETF z uwzględnieniem daty zakupu i stopy dywidendy."
          activeNote={`Minęło ${cyf.daysElapsed} z ${cyf.daysInYear} dni roku (${safeFixed(cyf.progressPercent, 0)}%)`}
          className="p-4 sm:p-5 bg-slate-900/80"
        >
          <div className="text-[11px] uppercase tracking-wider text-slate-400 font-medium">
            Narosło od 01.01.{cyf.year} (YTD)
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-white">
            +{formatPLN(cyf.ytdRawDividendsPLN)}
          </div>
          <div className="mt-2 space-y-1 text-[11px]">
            <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-emerald-400 rounded-full"
                style={{ width: `${Math.min(100, Math.max(2, cyf.progressPercent))}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-slate-400 font-mono tabular-nums">
              <span>
                {cyf.daysElapsed}/{cyf.daysInYear} dni roku
              </span>
              <span>zostało {cyf.daysRemaining} dni</span>
            </div>
            <div className="text-slate-500 font-mono tabular-nums">
              Łącznie od początku:{' '}
              <span className="text-emerald-300">
                +{formatPLN(analytics.allTimeTotalDividendCapitalPLN)}
              </span>
            </div>
          </div>
        </ExplainedTile>

        {/* KPI 3: Remaining Until Dec 31 & Full Current Year Forecast */}
        <ExplainedTile
          title={`Szacunek do końca ${cyf.year} r.`}
          purpose="Prognozuje, ile dywidend jeszcze zakumuluje się od dziś do 31 grudnia oraz ile wyniesie cały bieżący rok — bez dopłat i z planowanymi dopłatami."
          formula="Pozostałe dni roku × (obecny kapitał ETF + ewentualne dopłaty miesięczne) × ważona stopa dywidendy."
          activeNote={`Z dopłatami ${formatPLN(simMonthlyDepositPLN, false)}/mc vs bez dopłat (0 zł/mc)`}
          className="p-4 sm:p-5 bg-slate-900/80"
        >
          <div className="text-[11px] uppercase tracking-wider text-slate-400 font-medium">
            Szacunek do 31.12.{cyf.year}
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-cyan-400">
            +{formatPLN(cyf.remainingRawDividendsNoDepositsPLN)}
            <span className="text-xs font-normal text-slate-400 ml-1.5">jeszcze</span>
          </div>
          <div className="mt-2 space-y-0.5 text-[11px] font-mono tabular-nums">
            <div className="flex items-center justify-between gap-2">
              <span className="font-sans text-slate-500">Cały {cyf.year} (bez dopłat):</span>
              <span className="text-slate-200 font-semibold">
                {formatPLN(cyf.fullYearRawNoDepositsPLN)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-sans text-slate-500">Cały {cyf.year} (z dopłatami):</span>
              <span className="text-emerald-400 font-semibold">
                {formatPLN(cyf.fullYearRawWithDepositsPLN)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-sans text-slate-500">Śr. miesięcznie w {cyf.year}:</span>
              <span className="text-slate-400">{formatPLN(cyf.monthlyAvgWithDepositsPLN)}/mc</span>
            </div>
          </div>
        </ExplainedTile>

        {/* KPI 4: Horizon Year Projection Comparison */}
        <ExplainedTile
          title={`Prognoza za ${horizonYears} lat (${finalYearProj?.calendarYear || analytics.currentYear + horizonYears})`}
          purpose="Porównuje skumulowany kapitał powstały z reinwestowanych dywidend oraz roczne dywidendy w scenariuszu z regularnymi dopłatami i bez dopłat."
          formula="Miesięczna kapitalizacja: stopa całkowita podzielona na wzrost kursu + reinwestowaną dywidendę (bez podatku Belki wewnątrz Acc)."
          activeNote={`Założenia: ${safeFixed(simAnnualReturnPercent, 1)}%/rok łącznie · ${safeFixed(analytics.weightedDividendYieldPercent, 2)}% dywidendy · ${formatPLN(simMonthlyDepositPLN, false)}/mc`}
          className="p-4 sm:p-5 bg-slate-900/80"
        >
          <div className="text-[11px] uppercase tracking-wider text-slate-400 font-medium">
            Kapitał z dywidend w {finalYearProj?.calendarYear} r.
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-400">
            {formatPLN(finalYearProj?.withDeposits.cumulativeDividendCapitalPLN || 0, false)}
          </div>
          <div className="mt-2 space-y-0.5 text-[11px] font-mono tabular-nums">
            <div className="flex items-center justify-between gap-2">
              <span className="font-sans text-slate-500">Z dopłatami (dyw./rok):</span>
              <span className="text-emerald-300 font-semibold">
                {formatPLN(finalYearProj?.withDeposits.annualRawDividendPLN || 0, false)}/rok
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-sans text-slate-500">Bez dopłat (kapitał z dyw.):</span>
              <span className="text-cyan-300">
                {formatPLN(finalYearProj?.withoutDeposits.cumulativeDividendCapitalPLN || 0, false)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-sans text-slate-500">Bez dopłat (dyw./rok):</span>
              <span className="text-slate-300">
                {formatPLN(finalYearProj?.withoutDeposits.annualRawDividendPLN || 0, false)}/rok
              </span>
            </div>
          </div>
        </ExplainedTile>
      </div>

      {/* SECTION 1.5: Current Year Month-by-Month Strip (Sty - Gru) */}
      <div className="p-5 border-b border-slate-800 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold text-white uppercase tracking-wider">
              Bieżący rok {cyf.year} miesiąc po miesiącu (YTD + prognoza do 31.12)
            </h3>
            <p className="text-[11px] text-slate-400">
              Kliknij lub najedź na miesiąc, aby zobaczyć naliczone i prognozowane dywidendy
            </p>
          </div>
          {activeMonthPoint && (
            <div className="text-xs font-mono tabular-nums flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-300">
              <span className="text-white font-semibold">
                {activeMonthPoint.label} {cyf.year}
              </span>
              <span className="text-slate-500">·</span>
              <span className="text-cyan-300">
                Bez dopłat: +{formatPLN(activeMonthPoint.dividendsNoDepositsPLN)}
              </span>
              {simMonthlyDepositPLN > 0 && (
                <span className="text-emerald-400">
                  Z dopłatami: +{formatPLN(activeMonthPoint.dividendsWithDepositsPLN)}
                </span>
              )}
              <span className="text-slate-400">
                Narastająco w {cyf.year}: {formatPLN(activeMonthPoint.cumulativeWithDepositsPLN)}
              </span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-12 gap-1.5 sm:gap-2 items-end h-24 pt-2 px-2 rounded-xl bg-slate-950/60 border border-slate-800/90">
          {analytics.currentYearMonthlyBreakdown.map((m) => {
            const val = Math.max(m.dividendsWithDepositsPLN, m.dividendsNoDepositsPLN);
            const heightPct = Math.max(8, Math.round((val / maxMonthlyVal) * 100));
            const isSelected = m.monthIndex === activeMonthIdx;
            const barClass =
              m.status === 'past'
                ? 'bg-emerald-500/80 hover:bg-emerald-400'
                : m.status === 'current'
                ? 'bg-gradient-to-t from-emerald-500 to-cyan-400'
                : 'bg-cyan-500/35 border border-dashed border-cyan-400/60 hover:bg-cyan-500/50';

            return (
              <button
                key={m.monthIndex}
                type="button"
                onMouseEnter={() => setActiveMonthIdx(m.monthIndex)}
                onClick={() => setActiveMonthIdx(m.monthIndex)}
                className="flex flex-col items-center justify-end h-full gap-1.5 pb-1.5 cursor-pointer group"
                title={`${m.label} ${cyf.year}: ${formatPLN(m.dividendsWithDepositsPLN)}`}
              >
                <div className="w-full flex-1 flex items-end justify-center">
                  <div
                    className={`w-full max-w-[26px] rounded-t-sm transition-all ${barClass} ${
                      isSelected ? 'ring-1 ring-white/80' : ''
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
                <span
                  className={`text-[10px] font-mono ${
                    isSelected
                      ? 'text-white font-bold'
                      : m.status === 'forecast'
                      ? 'text-cyan-400/75'
                      : 'text-slate-400'
                  }`}
                >
                  {m.label}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-400">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500/80 inline-block" />
            Narosło (YTD)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-gradient-to-t from-emerald-500 to-cyan-400 inline-block" />
            Bieżący miesiąc
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-cyan-500/35 border border-dashed border-cyan-400/70 inline-block" />
            Prognoza do 31.12.{cyf.year}
          </span>
        </div>
      </div>

      {/* SECTION 2: Historical Year-by-Year Breakdown + Per-ETF Yield Settings */}
      <div className="p-5 border-b border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-cyan-400 shrink-0" />
            <div>
              <h3 className="text-sm font-semibold text-white">
                Rozbicie roczne — jak rosły akumulowane dywidendy rok po roku
              </h3>
              <p className="text-xs text-slate-400">
                Przeliczenie na bazie dat Twoich zakupów ETF, szacowanej wyceny w danym roku oraz stóp dywidendy poszczególnych funduszy
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowYieldEditor((v) => !v)}
            className="px-3 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-300 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-cyan-400" />
            <span>Stopy dywidendy ETF ({analytics.perTickerBreakdown.length})</span>
            {showYieldEditor ? (
              <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            )}
          </button>
        </div>

        {/* Collapsible Per-ETF Dividend Yield Configurator */}
        {showYieldEditor && (
          <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-white">
                  Szacunkowe roczne stopy dywidendy (Acc) dla Twoich ETF-ów
                </div>
                <div className="text-[11px] text-slate-400">
                  Domyślne wartości pochodzą ze średnich stóp indeksów (np. MSCI World ~1,75%, MSCI EM ~2,65%). Możesz je dostosować — zapisują się automatycznie.
                </div>
              </div>
              {hasCustomYields && (
                <button
                  type="button"
                  onClick={handleResetYields}
                  className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-300 flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Przywróć domyślne
                </button>
              )}
            </div>

            {analytics.perTickerBreakdown.length === 0 ? (
              <div className="text-xs text-slate-500">
                Dodaj pozycje ETF, aby edytować indywidualne stopy dywidendy.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="text-[11px] font-mono uppercase text-slate-500 border-b border-slate-800">
                    <tr>
                      <th className="py-2 pr-3">ETF</th>
                      <th className="py-2 px-3 text-right">Wartość obecna</th>
                      <th className="py-2 px-3 text-right">Stopa dyw. (%/rok)</th>
                      <th className="py-2 px-3 text-right">Wybrany okres</th>
                      <th className="py-2 px-3 text-right">{cyf.year} YTD</th>
                      <th className="py-2 pl-3 text-right">Szac. cały {cyf.year}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                    {analytics.perTickerBreakdown.map((item) => (
                      <tr key={item.ticker} className="hover:bg-slate-900/60">
                        <td className="py-2.5 pr-3">
                          <div className="font-bold text-white">{item.ticker}</div>
                          <div className="text-[11px] font-sans text-slate-400 truncate max-w-[220px]">
                            {item.name}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-200">
                          {formatPLN(item.currentValuePLN, false)}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="inline-flex items-center gap-1 justify-end">
                            <NumericDraftInput
                              value={item.yieldPercent}
                              onValueChange={(v) => handleUpdateTickerYield(item.ticker, v)}
                              min={0}
                              max={15}
                              formatDecimals={2}
                              ariaLabel={`Stopa dywidendy dla ${item.ticker}`}
                              className="w-16 px-2 py-1 rounded-md bg-slate-900 border border-slate-700 focus:border-emerald-400 text-right text-emerald-300 text-xs font-mono focus:outline-hidden"
                            />
                            <span className="text-slate-500">%</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-200">
                          +{formatPLN(item.accumulatedDividendsPeriodPLN)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-300">
                          +{formatPLN(item.currentYearYtdPLN)}
                        </td>
                        <td className="py-2.5 pl-3 text-right font-semibold text-emerald-400">
                          +{formatPLN(item.currentYearFullEstimatedPLN)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Yearly Breakdown Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-800">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-950/80 text-slate-400 font-mono uppercase text-[11px] border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-3">Rok</th>
                <th className="py-2.5 px-3 text-right">Średni kapitał ETF</th>
                <th className="py-2.5 px-3 text-right">Dywidendy w roku</th>
                <th className="py-2.5 px-3 text-right">Procent składany z dyw.</th>
                <th className="py-2.5 px-3 text-right">Przyrost kapitału z dyw.</th>
                <th className="py-2.5 px-3 text-right">Skumulowane (narastająco)</th>
                <th className="py-2.5 px-3 text-right">Szacunek do 31.12</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
              {analytics.yearlyBreakdown.map((row) => {
                const isSelectedYearRow = periodPreset === 'YEAR' && selectedYear === row.year;
                return (
                  <tr
                    key={row.year}
                    onClick={() => {
                      setSelectedYear(row.year);
                      setPeriodPreset('YEAR');
                    }}
                    className={`cursor-pointer transition-colors ${
                      isSelectedYearRow ? 'bg-emerald-950/25' : 'hover:bg-slate-800/40'
                    }`}
                    title={`Kliknij, aby wybrać rok ${row.year}`}
                  >
                    <td className="py-2.5 px-3">
                      <div className="font-bold text-white flex items-center gap-1.5">
                        <span>{row.year}</span>
                        {row.isCurrentYear && (
                          <span className="text-[10px] font-sans font-medium text-cyan-400">
                            · bieżący (YTD)
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-500 font-sans">
                        {row.daysHeld} dni w portfelu
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-300">
                      {formatPLN(row.avgCapitalPLN, false)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-200 font-semibold">
                      +{formatPLN(row.rawDividendsAccruedPLN)}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right ${
                        row.compoundingOnPriorDividendsPLN >= 0
                          ? 'text-emerald-300'
                          : 'text-rose-400'
                      }`}
                    >
                      {row.compoundingOnPriorDividendsPLN >= 0 ? '+' : ''}
                      {formatPLN(row.compoundingOnPriorDividendsPLN)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-emerald-400">
                      +{formatPLN(row.totalDividendCapitalGainPLN)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-white font-semibold">
                      {formatPLN(row.cumulativeDividendCapitalPLN)}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {row.isCurrentYear && row.fullYearNoDepositsPLN !== undefined ? (
                        <div className="space-y-0.5">
                          <div className="text-cyan-300 font-semibold">
                            {formatPLN(row.fullYearNoDepositsPLN)}{' '}
                            <span className="text-[10px] font-sans text-slate-500">bez dopłat</span>
                          </div>
                          {simMonthlyDepositPLN > 0 && row.fullYearWithDepositsPLN !== undefined && (
                            <div className="text-emerald-400 text-[11px]">
                              {formatPLN(row.fullYearWithDepositsPLN)}{' '}
                              <span className="text-[10px] font-sans text-slate-500">z dopłatami</span>
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-600">rok zamknięty</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECTION 3: Multi-Year Future Forecast (With Deposits vs Without Deposits) */}
      <div className="p-5 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-emerald-400 shrink-0" />
              <h3 className="text-sm font-semibold text-white">
                Przewidywania na przyszłe lata: Z dopłatami vs Bez dopłat
              </h3>
            </div>
            <p className="text-xs text-slate-400">
              Porównanie kuli śnieżnej akumulowanych dywidend od {analytics.currentYear + 1} r. do{' '}
              {analytics.currentYear + horizonYears} r. przy założeniu reinwestycji 100% dywidend (ETF Acc / IKE 0% Belki)
            </p>
          </div>

          {/* Interactive Forecast Controls */}
          <div className="flex flex-wrap items-end gap-3">
            {/* Monthly deposit control */}
            <div className="space-y-1">
              <label className="block text-[10px] uppercase tracking-wider text-slate-400 font-mono">
                Miesięczna dopłata (PLN)
              </label>
              <div className="flex items-center gap-1.5">
                <NumericDraftInput
                  value={simMonthlyDepositPLN}
                  onValueChange={(v) => {
                    hasUserEditedDepositRef.current = true;
                    setSimMonthlyDepositPLN(Math.max(0, Math.round(v)));
                  }}
                  min={0}
                  max={200000}
                  formatDecimals={0}
                  ariaLabel="Miesięczna dopłata do ETF w PLN"
                  className="w-24 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 focus:border-emerald-400 text-right text-white font-mono tabular-nums text-xs focus:outline-hidden"
                />
                <span className="text-xs text-slate-500 font-mono">zł/mc</span>
                {isDepositDifferentFromGoals && (
                  <button
                    type="button"
                    onClick={() => {
                      hasUserEditedDepositRef.current = false;
                      onUpdateGoals({ monthlyContributionPLN: Math.round(simMonthlyDepositPLN) });
                    }}
                    className="px-2 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-[11px] font-medium flex items-center gap-1 cursor-pointer"
                    title="Zapisz tę kwotę jako domyślną miesięczną dopłatę w aplikacji"
                  >
                    <Check className="w-3 h-3" />
                    Zapisz
                  </button>
                )}
              </div>
            </div>

            {/* Annual expected return */}
            <div className="space-y-1">
              <label className="block text-[10px] uppercase tracking-wider text-slate-400 font-mono">
                Zwrot ETF (%/rok)
              </label>
              <div className="flex items-center gap-1">
                <NumericDraftInput
                  value={simAnnualReturnPercent}
                  onValueChange={(v) => {
                    hasUserEditedReturnRef.current = true;
                    setSimAnnualReturnPercent(Math.max(1, Math.min(20, v)));
                  }}
                  min={1}
                  max={20}
                  formatDecimals={1}
                  ariaLabel="Oczekiwana roczna stopa zwrotu ETF"
                  className="w-16 px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-700 focus:border-cyan-400 text-right text-white font-mono tabular-nums text-xs focus:outline-hidden"
                />
                <span className="text-xs text-slate-500 font-mono">%</span>
              </div>
            </div>

            {/* Horizon selector */}
            <div className="space-y-1">
              <span className="block text-[10px] uppercase tracking-wider text-slate-400 font-mono">
                Horyzont
              </span>
              <div className="flex items-center gap-1">
                {HORIZON_OPTIONS.map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => {
                      setHorizonYears(h);
                      setActiveProjectionIdx(null);
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-mono tabular-nums transition-colors cursor-pointer ${
                      horizonYears === h
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40'
                        : 'bg-slate-950 text-slate-400 border border-slate-800 hover:text-slate-200'
                    }`}
                  >
                    {h}L
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Chart Metric Selector & Active Point Readout Strip */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setChartMetric('cumDividendCapital')}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                chartMetric === 'cumDividendCapital'
                  ? 'bg-slate-800 text-white border border-slate-700'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              Kapitał z dywidend (narastająco)
            </button>
            <button
              type="button"
              onClick={() => setChartMetric('annualDividend')}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                chartMetric === 'annualDividend'
                  ? 'bg-slate-800 text-white border border-slate-700'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              Roczne dywidendy (PLN/rok)
            </button>
            <button
              type="button"
              onClick={() => setChartMetric('totalCapital')}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                chartMetric === 'totalCapital'
                  ? 'bg-slate-800 text-white border border-slate-700'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              Cały portfel ETF
            </button>
          </div>

          {/* Interactive Legend + Inspected Year Summary */}
          {inspectedRow && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums">
              <span className="text-slate-400 font-sans">
                Rok <strong className="text-white font-mono">{inspectedRow.calendarYear}</strong>:
              </span>
              <span className="flex items-center gap-1.5 text-emerald-400 font-semibold">
                <span className="w-2.5 h-0.5 bg-emerald-400 inline-block" />
                Z dopłatami: {formatPLN(getMetricValue(inspectedRow, 'withDeposits'), false)}
              </span>
              <span className="flex items-center gap-1.5 text-cyan-400 font-semibold">
                <span className="w-2.5 h-0.5 bg-cyan-400 inline-block" />
                Bez dopłat: {formatPLN(getMetricValue(inspectedRow, 'withoutDeposits'), false)}
              </span>
            </div>
          )}
        </div>

        {/* Dual-Scenario SVG Chart */}
        <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3">
          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full min-w-[540px] h-auto select-none"
              role="img"
              aria-label="Wykres prognozy akumulowanych dywidend z dopłatami i bez dopłat"
            >
              <defs>
                <linearGradient id="divWithDepGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#10b981" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {/* Horizontal Gridlines & Y-Axis Labels */}
              {yGridTicks.map((tick, idx) => (
                <g key={idx}>
                  <line
                    x1={padL}
                    y1={tick.y}
                    x2={svgW - padR}
                    y2={tick.y}
                    stroke="#1e293b"
                    strokeDasharray={idx === 0 ? undefined : '3 3'}
                    strokeWidth="1"
                  />
                  <text
                    x={padL - 8}
                    y={tick.y + 4}
                    textAnchor="end"
                    className="fill-slate-500 text-[10px] font-mono"
                  >
                    {formatCompactPLN(tick.val)}
                  </text>
                </g>
              ))}

              {/* Area under With-Deposits Curve */}
              {withDepositsAreaPath && (
                <path d={withDepositsAreaPath} fill="url(#divWithDepGrad)" />
              )}

              {/* Scenario B: Without Deposits (Dashed Cyan) */}
              {withoutDepositsPath && (
                <path
                  d={withoutDepositsPath}
                  fill="none"
                  stroke="#06b6d4"
                  strokeWidth="2.2"
                  strokeDasharray="6 4"
                />
              )}

              {/* Scenario A: With Deposits (Solid Emerald) */}
              {withDepositsPath && (
                <path
                  d={withDepositsPath}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="2.6"
                />
              )}

              {/* Active Vertical Guide */}
              {inspectedRow && inspectedIdx >= 0 && (
                <line
                  x1={toX(inspectedIdx)}
                  y1={padT}
                  x2={toX(inspectedIdx)}
                  y2={padT + innerH}
                  stroke="#475569"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
              )}

              {/* Interactive Data Points & X-Axis Labels */}
              {analytics.futureProjections.map((r, i) => {
                const cx = toX(i);
                const cyWith = toY(getMetricValue(r, 'withDeposits'));
                const cyNo = toY(getMetricValue(r, 'withoutDeposits'));
                const isSelected = i === inspectedIdx;
                const showXLabel =
                  analytics.futureProjections.length <= 10 ||
                  i === 0 ||
                  i === analytics.futureProjections.length - 1 ||
                  i % Math.ceil(analytics.futureProjections.length / 7) === 0;

                const sliceWidth =
                  analytics.futureProjections.length > 1
                    ? innerW / (analytics.futureProjections.length - 1)
                    : innerW;

                return (
                  <g key={r.calendarYear}>
                    {showXLabel && (
                      <text
                        x={cx}
                        y={svgH - 10}
                        textAnchor="middle"
                        className={`text-[10px] font-mono ${
                          isSelected ? 'fill-white font-bold' : 'fill-slate-500'
                        }`}
                      >
                        {r.calendarYear}
                      </text>
                    )}

                    <circle
                      cx={cx}
                      cy={cyNo}
                      r={isSelected ? 4.5 : 2.5}
                      fill="#06b6d4"
                      stroke="#0f172a"
                      strokeWidth="1.5"
                    />
                    <circle
                      cx={cx}
                      cy={cyWith}
                      r={isSelected ? 5 : 3}
                      fill="#10b981"
                      stroke="#0f172a"
                      strokeWidth="1.5"
                    />

                    {/* Wide Invisible Hit Target for Hover & Mobile Tap */}
                    <rect
                      x={cx - sliceWidth / 2}
                      y={padT}
                      width={sliceWidth}
                      height={innerH}
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setActiveProjectionIdx(i)}
                      onClick={() => setActiveProjectionIdx(i)}
                    />
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Detailed Readout for Selected Year on Chart */}
          {inspectedRow && (
            <div className="mt-3 pt-3 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono tabular-nums">
              <div className="space-y-0.5">
                <div className="font-sans text-[11px] text-emerald-400 font-semibold">
                  Z dopłatami ({formatPLN(simMonthlyDepositPLN, false)}/mc) ·{' '}
                  {inspectedRow.calendarYear}
                </div>
                <div className="text-slate-200">
                  Dywidendy w roku:{' '}
                  <strong>{formatPLN(inspectedRow.withDeposits.annualRawDividendPLN, false)}</strong>{' '}
                  <span className="text-slate-500">
                    ({formatPLN(inspectedRow.withDeposits.monthlyRawDividendPLN, false)}/mc)
                  </span>
                </div>
                <div className="text-slate-400">
                  Kapitał z dywidend:{' '}
                  <span className="text-emerald-300">
                    {formatPLN(inspectedRow.withDeposits.cumulativeDividendCapitalPLN, false)}
                  </span>{' '}
                  · Portfel: {formatPLN(inspectedRow.withDeposits.totalCapitalPLN, false)}
                </div>
              </div>

              <div className="space-y-0.5">
                <div className="font-sans text-[11px] text-cyan-400 font-semibold">
                  Bez dopłat (0 zł/mc) · {inspectedRow.calendarYear}
                </div>
                <div className="text-slate-200">
                  Dywidendy w roku:{' '}
                  <strong>
                    {formatPLN(inspectedRow.withoutDeposits.annualRawDividendPLN, false)}
                  </strong>{' '}
                  <span className="text-slate-500">
                    ({formatPLN(inspectedRow.withoutDeposits.monthlyRawDividendPLN, false)}/mc)
                  </span>
                </div>
                <div className="text-slate-400">
                  Kapitał z dywidend:{' '}
                  <span className="text-cyan-300">
                    {formatPLN(inspectedRow.withoutDeposits.cumulativeDividendCapitalPLN, false)}
                  </span>{' '}
                  · Portfel: {formatPLN(inspectedRow.withoutDeposits.totalCapitalPLN, false)}
                </div>
              </div>

              <div className="space-y-0.5">
                <div className="font-sans text-[11px] text-slate-300 font-semibold">
                  Przewaga regularnych dopłat w {inspectedRow.calendarYear} r.
                </div>
                <div className="text-emerald-400">
                  +{formatPLN(inspectedRow.advantageAnnualDividendPLN, false)}/rok więcej dywidend
                </div>
                <div className="text-slate-400">
                  +{formatPLN(inspectedRow.advantageCumulativeDividendCapitalPLN, false)} więcej
                  kapitału z dywidend
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Multi-Year Side-by-Side Table */}
        <div className="space-y-2.5">
          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-950/80 text-slate-400 font-mono uppercase text-[11px] border-b border-slate-800">
                <tr>
                  <th className="py-2.5 px-3">Rok</th>
                  <th className="py-2.5 px-3 text-right text-cyan-400">Bez dopłat: dyw./rok</th>
                  <th className="py-2.5 px-3 text-right text-cyan-400">
                    Bez dopłat: kapitał z dyw.
                  </th>
                  <th className="py-2.5 px-3 text-right text-emerald-400">
                    Z dopłatami: dyw./rok
                  </th>
                  <th className="py-2.5 px-3 text-right text-emerald-400">
                    Z dopłatami: kapitał z dyw.
                  </th>
                  <th className="py-2.5 px-3 text-right">Portfel (z / bez dopłat)</th>
                  <th className="py-2.5 px-3 text-right">Przewaga dopłat (dyw.)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                {visibleProjectionRows.map((row) => (
                  <tr
                    key={row.calendarYear}
                    onClick={() => setActiveProjectionIdx(row.yearOffset - 1)}
                    className={`cursor-pointer transition-colors ${
                      inspectedRow?.calendarYear === row.calendarYear
                        ? 'bg-emerald-950/20'
                        : 'hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="py-2.5 px-3 font-bold text-white">
                      {row.calendarYear}
                      <span className="text-[10px] font-normal text-slate-500 ml-1">
                        (+{row.yearOffset}L)
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-300">
                      <div>{formatPLN(row.withoutDeposits.annualRawDividendPLN, false)}</div>
                      <div className="text-[10px] text-slate-500">
                        {formatPLN(row.withoutDeposits.monthlyRawDividendPLN, false)}/mc
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right text-cyan-300 font-semibold">
                      {formatPLN(row.withoutDeposits.cumulativeDividendCapitalPLN, false)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-100 font-semibold">
                      <div>{formatPLN(row.withDeposits.annualRawDividendPLN, false)}</div>
                      <div className="text-[10px] text-emerald-400/80">
                        {formatPLN(row.withDeposits.monthlyRawDividendPLN, false)}/mc
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right text-emerald-400 font-bold">
                      {formatPLN(row.withDeposits.cumulativeDividendCapitalPLN, false)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-300">
                      <span>{formatPLN(row.withDeposits.totalCapitalPLN, false)}</span>
                      <span className="text-slate-600 mx-1">/</span>
                      <span className="text-slate-400">
                        {formatPLN(row.withoutDeposits.totalCapitalPLN, false)}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right text-emerald-300 font-semibold">
                      +{formatPLN(row.advantageCumulativeDividendCapitalPLN, false)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {analytics.futureProjections.length > visibleProjectionRows.length && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setShowFullProjectionTable(true)}
                className="px-3 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 transition-colors cursor-pointer"
              >
                Pokaż wszystkie {analytics.futureProjections.length} lat rok po roku
              </button>
            </div>
          )}
          {showFullProjectionTable && analytics.futureProjections.length > 6 && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setShowFullProjectionTable(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
              >
                Zwiń do kluczowych lat
              </button>
            </div>
          )}
        </div>

        {/* Concise Methodology Footer */}
        <div className="text-[11px] text-slate-500 leading-relaxed pt-1 border-t border-slate-800/80">
          Metodologia: ETF-y akumulujące (Acc, np. SWDA, EIMI, VWCE) reinwestują dywidendy automatycznie w wycenę jednostki bez wypłaty gotówki i bez 19% podatku Belki po drodze (szczególnie na IKE/IKZE). Obliczenia historyczne rozdzielają część kapitału pochodzącą z dywidend oraz jej dalszy procent składany na bazie dat Twoich zakupów.
        </div>
      </div>
    </section>
  );
};
