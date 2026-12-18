import React, { useState } from 'react';
import {
  TrendingUp,
  Sparkles,
  Calendar,
  AlertCircle,
  Clock,
  ShieldCheck,
  CheckCircle2,
  ChevronRight,
  Zap,
  Sliders,
  RotateCcw,
  BarChart2,
  HelpCircle,
} from 'lucide-react';
import { PortfolioSummary, UserGoals } from '../types/investment';
import {
  calculatePPKStats,
  formatPercent,
  formatPLN,
  safeFixed,
  simulateFIRETimeline,
} from '../utils/calculations';
import { ExplainedTile } from './TileHelp';

interface FinancialFreedomViewProps {
  summary: PortfolioSummary;
  goals: UserGoals;
  onUpdateGoals: (partial: Partial<UserGoals>) => void;
}

export const FinancialFreedomView: React.FC<FinancialFreedomViewProps> = ({
  summary,
  goals,
  onUpdateGoals,
}) => {
  const [selectedHorizonYears, setSelectedHorizonYears] = useState<number>(20);

  // 1. Calculate Internal Historical / Portfolio Prognostic Return Rate
  const etfRate = goals.expectedETFReturnPercent; // e.g. 8.0%
  const bondRate = goals.expectedInflationPercent + 2.0; // e.g. 6.2%
  const internalWeightedRatePercent =
    summary.totalInvestedPLN > 0
      ? (etfRate * summary.etfSharePercent + bondRate * summary.bondsSharePercent) / 100
      : 7.0;

  // 2. Interactive Return Rate Simulator State (User can tweak e.g. from 5% to 8%)
  const [simulatedReturnPercent, setSimulatedReturnPercent] = useState<number>(8.0);
  const [isUsingCustomRate, setIsUsingCustomRate] = useState<boolean>(true);
  const [whatIfShockPct, setWhatIfShockPct] = useState<number>(0);
  const [whatIfDepositPLN, setWhatIfDepositPLN] = useState<number>(0);

  const activeNominalRate = isUsingCustomRate
    ? simulatedReturnPercent / 100
    : internalWeightedRatePercent / 100;

  const ppkStats = calculatePPKStats(goals.ppk);
  const includePpkInFire =
    goals.ppk?.includeInFire !== false &&
    Boolean(goals.ppk?.enabled || ppkStats.currentValuePLN > 0);
  const ppkStartingCapital = includePpkInFire ? ppkStats.currentValuePLN : 0;
  const ppkMonthlyAddon =
    includePpkInFire && ppkStats.grossSalaryPLN > 0
      ? ppkStats.monthlyTotalAddedToPPKPLN
      : 0;
  const effectiveGoalsForFire: UserGoals =
    ppkMonthlyAddon > 0
      ? {
          ...goals,
          monthlyContributionPLN: goals.monthlyContributionPLN + ppkMonthlyAddon,
        }
      : goals;

  // Apply market shock only to volatile assets (ETF + Gold); Bonds remain stable
  const riskyCapital = (summary.etfValueGrossPLN || 0) + (summary.goldValueGrossPLN || 0);
  const safeCapital = (summary.bondsValueGrossPLN || 0) + ppkStartingCapital;
  const shockedStartingCapital = Math.max(
    0,
    safeCapital + riskyCapital * (1 + whatIfShockPct / 100) + whatIfDepositPLN
  );
  const isWhatIfActive = whatIfShockPct !== 0 || whatIfDepositPLN > 0;

  const baseStartCapitalGross = summary.currentValueGrossPLN + ppkStartingCapital;
  const currentCapital =
    (goals.viewModeReal ? summary.realValuePLN : summary.currentValueGrossPLN) + ppkStartingCapital;

  // Run simulation with active selected rate
  const baselineSimulation = simulateFIRETimeline(
    baseStartCapitalGross,
    effectiveGoalsForFire,
    summary.bondsSharePercent,
    selectedHorizonYears,
    activeNominalRate
  );

  const simulation = isWhatIfActive
    ? simulateFIRETimeline(
        shockedStartingCapital,
        effectiveGoalsForFire,
        summary.bondsSharePercent,
        selectedHorizonYears,
        activeNominalRate
      )
    : baselineSimulation;

  // Run baseline simulation with 5.0% for immediate comparison
  const simulationAt5Percent = simulateFIRETimeline(
    baseStartCapitalGross,
    effectiveGoalsForFire,
    summary.bondsSharePercent,
    selectedHorizonYears,
    0.05
  );

  // Run internal prognostic simulation for baseline comparison
  const internalSimulation = simulateFIRETimeline(
    baseStartCapitalGross,
    effectiveGoalsForFire,
    summary.bondsSharePercent,
    selectedHorizonYears,
    internalWeightedRatePercent / 100
  );

  const realYears = simulation.realYearsToTarget;
  const nominalYears = simulation.nominalYearsToTarget;

  // Max value in timeline for chart scaling
  const maxTimelineVal = Math.max(
    ...simulation.projectedTimeline.map((p) => p.nominalValue),
    simulation.targetCapitalNominal * 1.1
  );

  return (
    <div className="space-y-6">
      {/* Hero FIRE Banner: "Odległość do Wolności Finansowej" */}
      <div className="p-6 sm:p-7 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-cyan-950/40 border border-slate-800 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-cyan-950/80 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-white tracking-tight">
                  Droga do Wolności Finansowej (FIRE)
                </h1>
                <p className="text-xs text-slate-400">
                  Symulacja w latach z uwzględnieniem realnej siły nabywczej i stóp zwrotu
                </p>
              </div>
            </div>

            {/* View Mode Toggle */}
            <div className="flex items-center p-1 rounded-lg bg-slate-950 border border-slate-800 text-xs">
              <button
                onClick={() => goals.viewModeReal && onUpdateGoals({ viewModeReal: false })}
                className={`px-3 py-1.5 rounded-md font-medium transition-all ${
                  !goals.viewModeReal
                    ? 'bg-slate-800 text-white shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Wartości Nominalne
              </button>
              <button
                onClick={() => !goals.viewModeReal && onUpdateGoals({ viewModeReal: true })}
                className={`px-3 py-1.5 rounded-md font-medium transition-all ${
                  goals.viewModeReal
                    ? 'bg-cyan-950 border border-cyan-500/50 text-cyan-300 shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Realna Siła Nabywcza (Dziś)
              </button>
            </div>
          </div>

          {/* Key Metrics Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
            {/* 1. Current Baseline */}
            <ExplainedTile
              title="Punkt Startowy (Dziś)"
              purpose="Bieżąca wartość portfela stanowiąca bazę do symulacji osiągnięcia niezależności finansowej."
              formula={
                goals.viewModeReal
                  ? 'Wartość rynkowa portfela skorygowana o siłę nabywczą (CPI).'
                  : 'Aktualna wartość brutto Twoich aktywów (Obligacje + ETF + Złoto).'
              }
              className="p-4 rounded-xl bg-slate-950/80 border border-slate-800/80"
            >
              <span className="text-xs text-slate-400 uppercase font-medium">Punkt Startowy (Dziś)</span>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-white">
                {formatPLN(currentCapital)}
              </div>
              <span className="text-xs text-slate-500">
                {includePpkInFire && ppkStartingCapital > 0
                  ? `Zawiera PPK (+${formatPLN(ppkStartingCapital, false)})`
                  : goals.viewModeReal
                    ? 'W sile nabywczej z 2026 r.'
                    : 'Wycena rynkowa portfela'}
              </span>
            </ExplainedTile>

            {/* 2. Target FIRE Capital */}
            <ExplainedTile
              title="Cel Wolności (Kapitał FIRE)"
              purpose="Kwota kapitału potrzebna do finansowania Twoich miesięcznych wydatków z pasywnych wypłat bez uszczuplania majątku."
              formula="(Wydatki miesięczne × 12) / 0,04 (klasyczna reguła bezpiecznej stopy wypłat 4% rocznie, inaczej × 300 wydatków miesięcznych)."
              className="p-4 rounded-xl bg-slate-950/80 border border-slate-800/80"
            >
              <span className="text-xs text-slate-400 uppercase font-medium">Cel Wolności (FIRE)</span>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-cyan-400">
                {formatPLN(simulation.targetCapitalNominal, false)}
              </div>
              <span className="text-xs text-slate-500">
                Daje ~{formatPLN(goals.targetMonthlyExpensePLN)}/mc wypłaty (reguła 4%)
              </span>
            </ExplainedTile>

            {/* 3. Distance / Gap */}
            <ExplainedTile
              title="Odległość do Celu (Brakuje)"
              purpose="Pokazuje ile kapitału pozostało jeszcze do zgromadzenia, aby osiągnąć docelowy poziom wolności finansowej."
              formula="Cel FIRE − Obecna wartość portfela."
              className="p-4 rounded-xl bg-slate-950/80 border border-slate-800/80"
            >
              <span className="text-xs text-slate-400 uppercase font-medium">Odległość do Celu (Brakuje)</span>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-400">
                {formatPLN(simulation.gapNominalPLN, false)}
              </div>
              <span className="text-xs text-slate-500">
                Zrealizowano już:{' '}
                <strong className="text-slate-300 font-mono tabular-nums">
                  {safeFixed(
                    simulation.targetCapitalNominal > 0
                      ? (currentCapital / simulation.targetCapitalNominal) * 100
                      : 0,
                    1
                  )}
                  %
                </strong>
              </span>
            </ExplainedTile>

            {/* 4. Time in Years */}
            <ExplainedTile
              title="Czas do Wolności (Lata)"
              purpose="Szacowana liczba lat potrzebna na dojście do celu FIRE przy obecnych parametrach symulacji."
              formula="Symulacja rok po roku z dopłatami miesięcznymi, wybraną stopą zwrotu (%) oraz realnym zdyskontowaniem o inflację CPI."
              className="p-4 rounded-xl bg-slate-950/80 border border-cyan-800/40 bg-gradient-to-br from-cyan-950/30 to-slate-950"
            >
              <span className="text-xs text-cyan-300 uppercase font-medium flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                Czas do Wolności
              </span>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-white">
                {realYears !== null ? (
                  <span>~{realYears} <span className="text-base font-sans font-normal text-slate-300">lat(a)</span></span>
                ) : (
                  <span className="text-amber-400 text-lg">&gt; 25 lat</span>
                )}
              </div>
              <span className="text-xs text-slate-400">
                Przy stopie: <strong className="text-emerald-400 font-mono">{(activeNominalRate * 100).toFixed(1)}%</strong> i dopłacie {formatPLN(goals.monthlyContributionPLN, false)}/mc
              </span>
            </ExplainedTile>
          </div>
        </div>
      </div>

      {/* WHAT-IF STRESS TEST & EXTRA DEPOSIT SIMULATOR */}
      <div className="p-4 sm:p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-400" />
              <span>Test Scenariuszy „Co jeśli” (Szok Rynkowy & Jednorazowa Dopłata)</span>
            </h2>
            <p className="text-xs text-slate-400">
              Obligacje pozostają stabilne, a wstrząs dotyczy wyłącznie części akcyjnej (ETF i złoto)
            </p>
          </div>
          {isWhatIfActive && (
            <button
              type="button"
              onClick={() => {
                setWhatIfShockPct(0);
                setWhatIfDepositPLN(0);
              }}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Resetuj test</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center text-xs">
          {/* Shock Preset Buttons */}
          <div className="p-3 rounded-xl bg-slate-950/75 border border-slate-800 space-y-2">
            <span className="text-[11px] text-slate-400 font-semibold block">
              Ruch giełdy (ETF + Złoto):
            </span>
            <div className="flex flex-wrap gap-1.5 font-mono">
              {[-20, -10, 0, 10, 20].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setWhatIfShockPct(pct)}
                  className={`px-2 py-1 rounded-md font-bold transition-colors cursor-pointer ${
                    whatIfShockPct === pct
                      ? pct < 0
                        ? 'bg-rose-500 text-slate-950'
                        : pct > 0
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-slate-700 text-white'
                      : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {pct > 0 ? `+${pct}%` : `${pct}%`}
                </button>
              ))}
            </div>
          </div>

          {/* Extra One-Time Deposit */}
          <div className="p-3 rounded-xl bg-slate-950/75 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-slate-400 font-semibold">
                Jednorazowa dopłata dziś:
              </span>
              <span className="font-mono font-bold text-cyan-400">
                +{formatPLN(whatIfDepositPLN, false)}
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="50000"
              step="1000"
              value={whatIfDepositPLN}
              onChange={(e) => setWhatIfDepositPLN(Number(e.target.value))}
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </div>

          {/* Live Comparison Box */}
          <div className="p-3 rounded-xl bg-slate-950/90 border border-slate-800 space-y-1 font-mono">
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-400">Start po teście:</span>
              <strong className="text-white">{formatPLN(shockedStartingCapital, false)}</strong>
            </div>
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-400">Brakuje do FIRE:</span>
              <strong className="text-emerald-400">{formatPLN(simulation.gapNominalPLN, false)}</strong>
            </div>
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-400">Wpływ na czas FIRE:</span>
              <strong className="text-cyan-300">
                {(() => {
                  const baseY = baselineSimulation.realYearsToTarget;
                  const nextY = simulation.realYearsToTarget;
                  if (baseY === null || nextY === null) return realYears !== null ? `~${realYears} lat` : '> 25 lat';
                  const delta = baseY - nextY;
                  if (delta === 0) return `bez zmian (~${nextY} lat)`;
                  return delta > 0
                    ? `szybciej o ${delta} ${delta === 1 ? 'rok' : 'lata'}`
                    : `dłużej o ${Math.abs(delta)} ${Math.abs(delta) === 1 ? 'rok' : 'lata'}`;
                })()}
              </strong>
            </div>
          </div>
        </div>
      </div>

      {/* NEW: INTERACTIVE ANNUAL RETURN RATE SIMULATOR (WHAT-IF VS INTERNAL PROGNOSTIC) */}
      <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-slate-900 to-indigo-950/40 border border-indigo-500/30 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-950 text-indigo-400 flex items-center justify-center">
              <BarChart2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <span>Interaktywny Symulator Stopy Zwrotu (np. 5% vs 8%)</span>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  Dynamiczny Kalkulator
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Zmieniaj roczną stopę zwrotu i obserwuj natychmiastowe przeliczenie czasu do wolności
              </p>
            </div>
          </div>

          {/* Toggle between Custom Simulation and Internal Prognostic */}
          <div className="flex items-center p-1 rounded-lg bg-slate-950 border border-slate-800 text-xs">
            <button
              onClick={() => setIsUsingCustomRate(false)}
              className={`px-3 py-1.5 rounded-md font-medium transition-all ${
                !isUsingCustomRate
                  ? 'bg-indigo-600 text-white font-bold shadow-xs'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Wewnętrzny Prognostyk ({internalWeightedRatePercent.toFixed(1)}%)
            </button>
            <button
              onClick={() => setIsUsingCustomRate(true)}
              className={`px-3 py-1.5 rounded-md font-medium transition-all ${
                isUsingCustomRate
                  ? 'bg-cyan-500 text-slate-950 font-bold shadow-xs'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Własna Stopa ({simulatedReturnPercent.toFixed(1)}%)
            </button>
          </div>
        </div>

        {/* Interactive Return Rate Slider & Presets */}
        <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800/80 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-300 font-semibold">
              Roczna stopa zwrotu użyta w symulacji:
            </span>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-bold font-mono text-cyan-400">
                {(activeNominalRate * 100).toFixed(1)}%
              </span>
              <span className="text-slate-400 font-mono">rocznie</span>
            </div>
          </div>

          {/* Range Slider */}
          <div className="space-y-1.5">
            <input
              type="range"
              min="3.0"
              max="14.0"
              step="0.25"
              value={isUsingCustomRate ? simulatedReturnPercent : internalWeightedRatePercent}
              onChange={(e) => {
                setIsUsingCustomRate(true);
                setSimulatedReturnPercent(Number(e.target.value));
              }}
              className="w-full accent-cyan-400 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-mono">
              <span>3.0% (Ostrożna)</span>
              <span>5.0%</span>
              <span>8.0% (Średnia giełdowa)</span>
              <span>10.0%</span>
              <span>14.0% (Optymistyczna)</span>
            </div>
          </div>

          {/* Quick Preset Buttons */}
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs font-mono">
            <span className="text-slate-500 text-[11px]">Szybkie scenariusze:</span>
            {[
              { label: '5.0% (Ostrożny)', rate: 5.0 },
              { label: '6.5% (Umiarkowany)', rate: 6.5 },
              { label: '8.0% (Światowe Akcje)', rate: 8.0 },
              { label: '10.0% (S&P 500)', rate: 10.0 },
              { label: '12.0% (Hossa)', rate: 12.0 },
            ].map((p) => (
              <button
                key={p.label}
                onClick={() => {
                  setIsUsingCustomRate(true);
                  setSimulatedReturnPercent(p.rate);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] transition-colors ${
                  isUsingCustomRate && simulatedReturnPercent === p.rate
                    ? 'bg-cyan-400 text-slate-950 font-bold'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {p.label}
              </button>
            ))}

            <button
              onClick={() => setIsUsingCustomRate(false)}
              className="ml-auto px-2.5 py-1 rounded-lg text-[11px] text-indigo-300 bg-indigo-950/60 border border-indigo-700/60 hover:bg-indigo-900/40 flex items-center gap-1 transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset do prognostyka ({internalWeightedRatePercent.toFixed(1)}%)</span>
            </button>
          </div>
        </div>

        {/* Dynamic Return Rate Impact Comparator Card */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {/* Box 1: Internal Portfolio Prognostic */}
          <ExplainedTile
            title="Wewnętrzny Prognostyk Portfela"
            purpose="Realistyczna oczekiwana stopa zwrotu wyliczona automatycznie ze składu Twoich obecnych inwestycji."
            formula="(Udział obligacji × (Inflacja + 2%)) + (Udział ETF × Oczekiwany zwrot ETF)."
            className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-1.5"
          >
            <div className="flex items-center justify-between">
              <span className="font-semibold text-indigo-300 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-indigo-400" />
                Wewnętrzny Prognostyk Portfela (Baza)
              </span>
              <span className="font-mono text-emerald-400 font-bold">
                {internalWeightedRatePercent.toFixed(1)}% rocznie
              </span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed font-sans">
              Wyliczony z Twoich realnych aktywów: {summary.bondsSharePercent.toFixed(0)}% obligacje (marża + inflacja = {(bondRate).toFixed(1)}%) oraz {summary.etfSharePercent.toFixed(0)}% ETF (historyczny zwrot {etfRate.toFixed(1)}%).
            </p>
            <div className="pt-1 text-[11px] font-mono text-slate-300 flex justify-between">
              <span>Czas do celu wg Twojego portfela:</span>
              <strong className="text-white">
                {internalSimulation.realYearsToTarget !== null ? `~${internalSimulation.realYearsToTarget} lat(a)` : '> 25 lat'}
              </strong>
            </div>
          </ExplainedTile>

          {/* Box 2: Current Simulated Outcome & Delta */}
          <ExplainedTile
            title="Efekt Symulacji What-If"
            purpose="Porównuje wybraną na suwaku stopę zwrotu ze scenariuszem ostrożnym (5% rocznie) i pokazuje ile lat zyskujesz lub tracisz."
            formula="Różnica w latach między horyzontem przy 5,0% a wybraną stopą z suwaka + roczny zysk od każdych 100 tys. zł."
            className="p-3.5 rounded-xl bg-slate-950/60 border border-cyan-800/40 space-y-1.5"
          >
            <div className="flex items-center justify-between">
              <span className="font-semibold text-cyan-300 flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-cyan-400" />
                Efekt Symulacji ({((activeNominalRate) * 100).toFixed(1)}%)
              </span>
              <span className="font-mono text-cyan-400 font-bold">
                {realYears !== null ? `~${realYears} lat(a)` : '> 25 lat'}
              </span>
            </div>
            {/* Real comparative delta calculation */}
            {(() => {
              const y5 = simulationAt5Percent.realYearsToTarget ?? 25;
              const ySim = realYears ?? 25;
              const diff = y5 - ySim;

              return (
                <div className="text-[11px] text-slate-300 leading-relaxed font-sans">
                  {diff > 0 ? (
                    <span className="text-emerald-400 font-medium">
                      Zmiana stopy zwrotu z 5.0% na {((activeNominalRate) * 100).toFixed(1)}% przyspiesza wolność o ok.{' '}
                      <strong className="text-white font-bold underline">{diff} {diff === 1 ? 'rok' : diff < 5 ? 'lata' : 'lat'}</strong>!
                    </span>
                  ) : diff < 0 ? (
                    <span className="text-amber-400 font-medium">
                      Niższa stopa zwrotu ({((activeNominalRate) * 100).toFixed(1)}% vs 5.0%) wydłuża drogę o ok.{' '}
                      <strong className="text-white font-bold">{Math.abs(diff)} lat</strong>.
                    </span>
                  ) : (
                    <span className="text-slate-400">
                      Standardowy scenariusz 5.0% rocznie.
                    </span>
                  )}
                </div>
              );
            })()}
            <div className="pt-1 text-[11px] font-mono text-slate-400 flex justify-between">
              <span>Roczny przyrost kapitału od 100k zł:</span>
              <strong className="text-emerald-400 font-bold">
                +{formatPLN(100000 * activeNominalRate, false)}/rok
              </strong>
            </div>
          </ExplainedTile>
        </div>
      </div>

      {/* Interactive Controls & Parameters */}
      <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
        <h2 className="text-sm font-semibold text-white flex items-center gap-2">
          <Sliders className="w-4 h-4 text-emerald-400" />
          Pozostałe Założenia i Parametry Makroekonomiczne
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Monthly Contribution */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-slate-400">Dopłata miesięczna:</span>
              <span className="text-white font-mono tabular-nums font-semibold">
                {formatPLN(goals.monthlyContributionPLN, false)}/mc
              </span>
            </div>
            <input
              type="range"
              min="500"
              max="10000"
              step="250"
              value={goals.monthlyContributionPLN}
              onChange={(e) => onUpdateGoals({ monthlyContributionPLN: Number(e.target.value) })}
              className="w-full accent-cyan-400 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-mono">
              <span>500 zł</span>
              <span>5 000 zł</span>
              <span>10 000 zł</span>
            </div>
          </div>

          {/* Expected Inflation Rate */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-slate-400">Inflacja GUS (CPI):</span>
              <span className="text-amber-400 font-mono tabular-nums font-semibold">
                {goals.expectedInflationPercent.toFixed(1)}%
              </span>
            </div>
            <input
              type="range"
              min="2.0"
              max="8.0"
              step="0.1"
              value={goals.expectedInflationPercent}
              onChange={(e) => onUpdateGoals({ expectedInflationPercent: Number(e.target.value) })}
              className="w-full accent-amber-400 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-mono">
              <span>2.5% (Cel)</span>
              <span>4.2%</span>
              <span>8.0%</span>
            </div>
          </div>

          {/* Target Monthly Living Expenses in FIRE */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-slate-400">Wydatki na wolności:</span>
              <span className="text-cyan-400 font-mono tabular-nums font-semibold">
                {formatPLN(goals.targetMonthlyExpensePLN, false)}/mc
              </span>
            </div>
            <input
              type="range"
              min="2500"
              max="15000"
              step="500"
              value={goals.targetMonthlyExpensePLN}
              onChange={(e) => onUpdateGoals({ targetMonthlyExpensePLN: Number(e.target.value) })}
              className="w-full accent-cyan-400 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-mono">
              <span>2 500 zł</span>
              <span>4 500 zł</span>
              <span>15 000 zł</span>
            </div>
          </div>
        </div>
      </div>

      {/* Visual Milestones Progression */}
      <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
        <h2 className="text-sm font-semibold text-white flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          Kluczowe Kamienie Milowe na Drodze do Wolności
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {simulation.milestones.map((m, idx) => (
            <ExplainedTile
              key={idx}
              title={`Kamień Milowy: ${m.title}`}
              purpose="Pośredni etap drogi do wolności finansowej (FIRE), np. poduszka finansowa lub próg pokrycia rachunków."
              formula="Czas (lata) wyznaczony z momentu, w którym skumulowany kapitał z dopłat i stopy zwrotu osiąga wartość progu."
              className={`p-3.5 rounded-xl border transition-all ${
                m.achieved
                  ? 'bg-emerald-950/30 border-emerald-500/40'
                  : 'bg-slate-950/60 border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold text-slate-300">{m.title}</span>
                {m.achieved ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Clock className="w-4 h-4 text-slate-500" />
                )}
              </div>
              <div className="text-lg font-bold font-mono tabular-nums text-white">
                {formatPLN(m.targetAmount, false)}
              </div>
              <div className="text-xs mt-1 text-slate-400">
                {m.achieved ? (
                  <span className="text-emerald-400 font-medium">Osiągnięty!</span>
                ) : m.yearsToAchieve !== null ? (
                  <span>Za ok. <strong className="text-slate-200">{m.yearsToAchieve} lat(a)</strong></span>
                ) : (
                  <span>W dalszej perspektywie</span>
                )}
              </div>
            </ExplainedTile>
          ))}
        </div>
      </div>

      {/* Interactive Year-by-Year Simulation Chart & Table */}
      <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white">
              Symulacja Wzrostu Portfela vs Erozja Inflacyjna (20 Lat)
            </h2>
            <p className="text-xs text-slate-400">
              Przyjęta stopa: <strong className="text-cyan-400 font-mono">{(activeNominalRate * 100).toFixed(1)}% rocznie</strong> · Porównanie wartości nominalnej oraz realnej siły nabywczej
            </p>
          </div>

          <div className="flex items-center gap-4 text-xs font-mono">
            <div className="flex items-center gap-1.5 text-cyan-400">
              <span className="w-3 h-3 rounded-xs bg-cyan-400 inline-block" />
              <span>Wartość Nominalna</span>
            </div>
            <div className="flex items-center gap-1.5 text-emerald-400">
              <span className="w-3 h-3 rounded-xs bg-emerald-400 inline-block" />
              <span>Realna Siła Nabywcza</span>
            </div>
            <div className="flex items-center gap-1.5 text-slate-500">
              <span className="w-3 h-3 rounded-xs bg-slate-700 inline-block" />
              <span>Suma Wpłat</span>
            </div>
          </div>
        </div>

        {/* Custom Responsive SVG Chart */}
        <div className="w-full overflow-x-auto">
          <div className="min-w-[650px] h-64 relative pt-4 pb-6">
            <svg className="w-full h-full overflow-visible" viewBox="0 0 700 200">
              {/* Grid Lines */}
              {[0, 50, 100, 150].map((y) => (
                <line
                  key={y}
                  x1="40"
                  y1={y}
                  x2="690"
                  y2={y}
                  stroke="#334155"
                  strokeDasharray="3 3"
                  strokeWidth="0.5"
                />
              ))}

              {/* Target FIRE Line */}
              {(() => {
                const targetY = 190 - (simulation.targetCapitalNominal / maxTimelineVal) * 170;
                return (
                  <g>
                    <line
                      x1="40"
                      y1={Math.max(10, targetY)}
                      x2="690"
                      y2={Math.max(10, targetY)}
                      stroke="#06b6d4"
                      strokeDasharray="4 4"
                      strokeWidth="1.5"
                    />
                    <text
                      x="45"
                      y={Math.max(22, targetY - 4)}
                      fill="#06b6d4"
                      fontSize="10"
                      fontFamily="monospace"
                    >
                      Cel FIRE: {formatPLN(simulation.targetCapitalNominal, false)}
                    </text>
                  </g>
                );
              })()}

              {/* Bars for Each 2 Years */}
              {simulation.projectedTimeline
                .filter((_, i) => i % 2 === 0)
                .map((point, index, arr) => {
                  const x = 50 + index * (620 / (arr.length - 1 || 1));
                  const nominalH = (point.nominalValue / maxTimelineVal) * 170;
                  const realH = (point.realPurchasingPower / maxTimelineVal) * 170;
                  const contribH = (point.totalContributions / maxTimelineVal) * 170;

                  return (
                    <g key={point.year} className="group cursor-pointer">
                      {/* Nominal Bar */}
                      <rect
                        x={x - 14}
                        y={190 - nominalH}
                        width="10"
                        height={Math.max(2, nominalH)}
                        fill="#06b6d4"
                        opacity="0.8"
                        rx="2"
                      />
                      {/* Real Bar */}
                      <rect
                        x={x - 2}
                        y={190 - realH}
                        width="10"
                        height={Math.max(2, realH)}
                        fill="#10b981"
                        opacity="0.9"
                        rx="2"
                      />
                      {/* Contribution Bar */}
                      <rect
                        x={x + 10}
                        y={190 - contribH}
                        width="6"
                        height={Math.max(2, contribH)}
                        fill="#475569"
                        opacity="0.6"
                        rx="1"
                      />
                      {/* Year Label */}
                      <text
                        x={x}
                        y="205"
                        textAnchor="middle"
                        fill="#94a3b8"
                        fontSize="10"
                        fontFamily="monospace"
                      >
                        +{point.year} l.
                      </text>
                    </g>
                  );
                })}
            </svg>
          </div>
        </div>

        {/* Milestone Breakdown Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-800">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-950 text-slate-400 font-mono uppercase text-[11px] border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-3">Horyzont</th>
                <th className="py-2.5 px-3">Suma Wpłat</th>
                <th className="py-2.5 px-3 text-cyan-400">Wartość Nominalna</th>
                <th className="py-2.5 px-3 text-emerald-400">Realna Siła Nabywcza</th>
                <th className="py-2.5 px-3 text-rose-400">Utrata z Inflacji</th>
                <th className="py-2.5 px-3 text-right">Pasywna Wypłata (Realnie/mc)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
              {simulation.projectedTimeline
                .filter((p) => [1, 3, 5, 10, 15, 20].includes(p.year))
                .map((row) => (
                  <tr key={row.year} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-2.5 px-3 font-semibold text-white">
                      Za {row.year} {row.year === 1 ? 'rok' : row.year < 5 ? 'lata' : 'lat'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-300">{formatPLN(row.totalContributions, false)}</td>
                    <td className="py-2.5 px-3 font-semibold text-cyan-400">{formatPLN(row.nominalValue, false)}</td>
                    <td className="py-2.5 px-3 font-semibold text-emerald-400">{formatPLN(row.realPurchasingPower, false)}</td>
                    <td className="py-2.5 px-3 text-rose-400/90">-{formatPLN(row.inflationLoss, false)}</td>
                    <td className="py-2.5 px-3 text-right font-semibold text-slate-200">
                      ~{formatPLN(row.passiveMonthlyIncomeReal, false)}/mc
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
