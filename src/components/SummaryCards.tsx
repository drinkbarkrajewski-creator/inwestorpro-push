import React, { useState } from 'react';
import {
  Wallet,
  TrendingUp,
  Coins,
  ShieldCheck,
  ArrowUpRight,
  ArrowDownRight,
  Info,
  Scale,
  RefreshCw,
  PiggyBank,
  ArrowRight,
} from 'lucide-react';
import { CurrencyRates, PortfolioSummary, Transaction, UserGoals } from '../types/investment';
import { calculatePPKStats, formatPercent, formatPLN, safeFixed, safeNum } from '../utils/calculations';
import { ExplainedTile } from './TileHelp';
import { XtbCalibrationPanel } from './XtbCalibrationPanel';

interface SummaryCardsProps {
  summary: PortfolioSummary;
  goals: UserGoals;
  onToggleRealMode: () => void;
  transactions?: Transaction[];
  rates?: CurrencyRates;
  onUpdateGoals?: (partial: Partial<UserGoals>) => void;
  onRefreshMarketData?: () => void;
  isRefreshingMarket?: boolean;
  onOpenPPK?: () => void;
}

export const SummaryCards: React.FC<SummaryCardsProps> = ({
  summary,
  goals,
  onToggleRealMode,
  transactions = [],
  rates,
  onUpdateGoals,
  onRefreshMarketData,
  isRefreshingMarket,
  onOpenPPK,
}) => {
  const [showCalibrationModal, setShowCalibrationModal] = useState(false);
  const ppkStats = calculatePPKStats(goals.ppk);
  const hasPPKActive = Boolean(goals.ppk?.enabled || ppkStats.currentValuePLN > 0);
  const includePpkInWealth = goals.ppk?.includeInTotalNetWorth !== false;
  const portfolioWithCashPLN = summary.currentValueGrossPLN + safeNum(goals.freeCashPLN, 0);
  const totalWealthWithPPKPLN = portfolioWithCashPLN + ppkStats.currentValuePLN;
  const isProfit = summary.totalProfitNetPLN >= 0;
  const activeFxFee = safeNum(goals.xtbFxFeePercent, 0);
  const activeOffsetPLN = safeNum(goals.xtbValuationOffsetPLN, 0);
  const hasFxCalibration = activeFxFee > 0 || activeOffsetPLN !== 0;

  const fxActiveNote = hasFxCalibration
    ? `Uwzględnia punkt odniesienia XTB: ${
        activeFxFee > 0 ? `prowizja FX -${safeFixed(activeFxFee, 3)}%` : ''
      }${activeFxFee > 0 && activeOffsetPLN !== 0 ? ' oraz ' : ''}${
        activeOffsetPLN !== 0
          ? `korekta ${activeOffsetPLN >= 0 ? '+' : ''}${formatPLN(activeOffsetPLN)}`
          : ''
      }`
    : undefined;

  return (
    <div className="space-y-3">
      {/* Real vs Nominal Mode Banner / Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-slate-900/90 border border-slate-800 text-xs">
        <div className="flex flex-wrap items-center gap-2 text-slate-300">
          <Info className="w-4 h-4 text-cyan-400 shrink-0" />
          <span>
            Założona stopa inflacji GUS:{' '}
            <strong className="text-white font-mono tabular-nums">
              {safeFixed(goals.expectedInflationPercent, 1)}%
            </strong>{' '}
            · Podatek Belki:{' '}
            <strong className="text-white font-mono tabular-nums">19%</strong>
          </span>
          {onUpdateGoals && rates && (
            <button
              type="button"
              onClick={() => setShowCalibrationModal(true)}
              className={`ml-1 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-mono text-[11px] font-semibold transition-colors cursor-pointer ${
                hasFxCalibration
                  ? 'bg-amber-950/70 border-amber-500/40 text-amber-300 hover:bg-amber-900/50'
                  : 'bg-slate-950 border-slate-700 text-slate-300 hover:text-cyan-300 hover:border-cyan-500/40'
              }`}
              title="Ustaw stałą prowizję przewalutowania XTB lub wyrównaj wynik z XTB"
            >
              <Scale className="w-3 h-3" />
              <span>
                {hasFxCalibration
                  ? `Punkt XTB: ${activeFxFee > 0 ? `${safeFixed(activeFxFee, 2)}% FX` : ''}${
                      activeFxFee > 0 && activeOffsetPLN !== 0 ? ' / ' : ''
                    }${activeOffsetPLN !== 0 ? `${activeOffsetPLN >= 0 ? '+' : ''}${safeFixed(activeOffsetPLN, 2)} zł` : ''}`
                  : 'Kalibruj prowizję XTB'}
              </span>
            </button>
          )}
          {onRefreshMarketData && (
            <button
              type="button"
              onClick={onRefreshMarketData}
              disabled={isRefreshingMarket}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-950/80 border border-cyan-500/45 text-cyan-300 hover:bg-cyan-900/60 disabled:opacity-60 font-semibold text-[11px] transition-colors cursor-pointer"
              title="Pobierz z Internetu aktualne kursy akcji/ETF (Yahoo Finance) oraz średnie kursy walut NBP (Tabela A)"
            >
              <RefreshCw className={`w-3 h-3 text-cyan-400 ${isRefreshingMarket ? 'animate-spin' : ''}`} />
              <span>
                {isRefreshingMarket ? 'Pobieranie cen i kursów...' : 'Odśwież ceny i NBP'}
              </span>
              {goals.lastMarketSyncAt && !isRefreshingMarket && (
                <span className="text-[10px] font-mono text-cyan-400/80 border-l border-cyan-700/60 pl-1.5">
                  {new Date(goals.lastMarketSyncAt).toLocaleTimeString('pl-PL', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              )}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-slate-400">Widok kwot:</span>
          <div className="flex items-center p-0.5 rounded-lg bg-slate-950 border border-slate-800">
            <button
              type="button"
              onClick={() => goals.viewModeReal && onToggleRealMode()}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                !goals.viewModeReal
                  ? 'bg-slate-800 text-white shadow-xs'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Nominalne (PLN)
            </button>
            <button
              type="button"
              onClick={() => !goals.viewModeReal && onToggleRealMode()}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                goals.viewModeReal
                  ? 'bg-cyan-950/80 border border-cyan-500/40 text-cyan-300 shadow-xs'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Realna siła nabywcza
            </button>
          </div>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Card 1: Total Invested */}
        <ExplainedTile
          title="Zainwestowany Kapitał"
          purpose="Pokazuje łączną kwotę własnych pieniędzy, jaką wpłaciłeś na zakup wszystkich aktywów w portfelu."
          formula="Suma (ilość × cena zakupu × kurs FX zakupu + prowizja) dla obligacji, ETF-ów i złota."
        >
          <div className="h-full p-4 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition-colors">
            <div className="flex items-center justify-between text-slate-400 mb-2">
              <span className="text-xs font-medium uppercase tracking-wider">Zainwestowany Kapitał</span>
              <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center text-slate-300">
                <Wallet className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-bold font-mono tabular-nums text-white">
              {formatPLN(summary.totalInvestedPLN)}
            </div>
            <div className="mt-2 text-xs text-slate-400 flex items-center gap-2">
              <span>Obligacje: <strong className="text-slate-300 font-mono tabular-nums">{formatPLN(summary.bondsInvestedPLN, false)}</strong></span>
              <span className="text-slate-600">·</span>
              <span>ETF: <strong className="text-slate-300 font-mono tabular-nums">{formatPLN(summary.etfInvestedPLN, false)}</strong></span>
            </div>
          </div>
        </ExplainedTile>

        {/* Card 2: Current Portfolio Value */}
        <ExplainedTile
          title={goals.viewModeReal ? 'Realna Wartość Rynkowa' : 'Aktualna Wartość Portfela'}
          purpose="Informuje ile łącznie warte są dziś Twoje inwestycje (przed oraz po ewentualnym podatku Belki)."
          formula={
            goals.viewModeReal
              ? 'Wartość brutto zdyskontowana o skumulowaną inflację GUS od średniej daty zakupu.'
              : 'Suma bieżącej wyceny ETF/złota (ilość × cena × aktualny kurs FX) + kapitał i odsetki obligacji.'
          }
          activeNote={fxActiveNote}
        >
          <div className="h-full p-4 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition-colors">
            <div className="flex items-center justify-between text-slate-400 mb-2">
              <span className="text-xs font-medium uppercase tracking-wider">
                {goals.viewModeReal ? 'Realna Wartość Rynkowa' : 'Aktualna Wartość Portfela'}
              </span>
              <div className="w-8 h-8 rounded-lg bg-emerald-950/80 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <TrendingUp className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-bold font-mono tabular-nums text-emerald-400">
              {formatPLN(goals.viewModeReal ? summary.realValuePLN : summary.currentValueGrossPLN)}
            </div>
            <div className="mt-2 text-xs text-slate-400 flex items-center justify-between">
              <span>Netto (po Belce):</span>
              <span className="text-slate-300 font-mono tabular-nums font-medium">
                {formatPLN(summary.currentValueNetPLN)}
              </span>
            </div>
            {Boolean(goals.freeCashPLN && goals.freeCashPLN > 0) && (
              <div
                key="free-cash-strip"
                className="mt-1 pt-1 border-t border-slate-800/80 text-[11px] text-slate-400 flex items-center justify-between font-mono"
              >
                <span>+ Wolne środki IKE:</span>
                <span className="text-emerald-300 font-bold">
                  {safeFixed(goals.freeCashPLN, 2)} zł (Razem: {formatPLN(summary.currentValueGrossPLN + (goals.freeCashPLN || 0), false)})
                </span>
              </div>
            )}
          </div>
        </ExplainedTile>

        {/* Card 3: Total Profit/Loss */}
        <ExplainedTile
          title="Wynik Całkowity (Netto)"
          purpose="Pokazuje Twój czysty zysk lub stratę „na rękę” wypracowaną przez portfel ponad wpłacony kapitał."
          formula="Wartość aktualna − Zainwestowany kapitał − 19% podatku Belki (dla IKE/IKZE podatek = 0%)."
          activeNote={fxActiveNote}
        >
          <div className="h-full p-4 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition-colors">
            <div className="flex items-center justify-between text-slate-400 mb-2">
              <span className="text-xs font-medium uppercase tracking-wider">Wynik Całkowity (Netto)</span>
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                  isProfit
                    ? 'bg-emerald-950/80 border border-emerald-500/30 text-emerald-400'
                    : 'bg-rose-950/80 border border-rose-500/30 text-rose-400'
                }`}
              >
                {isProfit ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
              </div>
            </div>
            <div
              className={`text-2xl font-bold font-mono tabular-nums flex items-baseline gap-2 ${
                isProfit ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              <span>{formatPLN(summary.totalProfitNetPLN)}</span>
              <span className="text-sm font-medium">({formatPercent(summary.totalProfitPercent)})</span>
            </div>
            <div className="mt-2 text-xs text-slate-400 space-y-1">
              <div className="flex items-center justify-between">
                <span>Zysk brutto przed 19% podatku:</span>
                <span className="text-slate-300 font-mono tabular-nums">
                  {formatPLN(summary.totalProfitGrossPLN)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-slate-800/70">
                <span>Zwrot roczny (XIRR):</span>
                <span
                  className={`font-mono tabular-nums font-semibold ${
                    summary.xirrPercent !== undefined && summary.xirrPercent !== null
                      ? summary.xirrPercent >= 0
                        ? 'text-cyan-400'
                        : 'text-rose-400'
                      : 'text-slate-500'
                  }`}
                >
                  {summary.xirrPercent !== undefined && summary.xirrPercent !== null
                    ? `${formatPercent(summary.xirrPercent)} / rok`
                    : summary.totalInvestedPLN > 0
                    ? 'Min. 30 dni'
                    : '—'}
                </span>
              </div>
            </div>
          </div>
        </ExplainedTile>

        {/* Card 4: Passive Cashflow & Anti-Inflation */}
        <ExplainedTile
          title="Pasywny Cashflow (Rocznie)"
          purpose="Szacuje ile dochodu rocznie (i miesięcznie) generuje Twój obecny portfel z odsetek i dywidend."
          formula="Roczne odsetki netto obligacji (bieżący %) + szacowana stopa dywidendowa ~1,2% wartości ETF."
        >
          <div className="h-full p-4 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition-colors">
            <div className="flex items-center justify-between text-slate-400 mb-2">
              <span className="text-xs font-medium uppercase tracking-wider">Pasywny Cashflow (Rocznie)</span>
              <div className="w-8 h-8 rounded-lg bg-cyan-950/80 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                <Coins className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-bold font-mono tabular-nums text-cyan-400">
              {formatPLN(summary.annualPassiveCashflowNetPLN)}
              <span className="text-xs text-slate-400 font-sans font-normal ml-1">/rok</span>
            </div>
            <div className="mt-2 text-xs text-slate-400 flex items-center justify-between">
              <span>Miesięcznie z odsetek:</span>
              <span className="text-slate-300 font-mono tabular-nums font-semibold">
                ~{formatPLN(summary.annualPassiveCashflowNetPLN / 12)}
              </span>
            </div>
          </div>
        </ExplainedTile>
      </div>

      {/* Account Type Allocation & Tax Shelter Strip (IKE / IKZE / Zwykłe) */}
      <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-950/30 via-slate-900 to-sky-950/30 border border-emerald-500/30 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
              <h3 className="text-sm font-bold text-white flex items-center gap-2 flex-wrap">
                <span>Podział według kont (Tarcza podatkowa IKE / IKZE)</span>
                {(summary.totalTaxSavedPLN || 0) > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                    +{formatPLN(summary.totalTaxSavedPLN || 0)} zaoszczędzone na podatku Belki!
                  </span>
                )}
              </h3>
            </div>
            <p className="text-xs text-slate-400">
              Zyski na kontach IKE i IKZE są w 100% zwolnione z 19% podatku od zysków kapitałowych.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 text-xs">
            {/* IKE */}
            <ExplainedTile
              title="Konto IKE (0% Belki)"
              purpose="Indywidualne Konto Emerytalne — Twoje zyski na IKE (np. w XTB) nie podlegają 19% podatkowi Belki."
              formula="Suma wyceny i zysku pozycji przypisanych do rejestru IKE (zysk netto = zysk brutto)."
              activeNote={fxActiveNote}
            >
              <div className="p-2.5 rounded-lg bg-slate-950/80 border border-emerald-500/40 flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-1.5 font-bold text-emerald-400">
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    <span>IKE</span>
                    <span className="text-[10px] font-normal text-emerald-300/80">(0% Belka)</span>
                  </div>
                  <div className="text-sm font-bold font-mono tabular-nums text-white mt-0.5">
                    {formatPLN(summary.ikeValueGrossPLN || 0)}
                  </div>
                </div>
                <div className="text-right text-[11px] text-slate-400 pr-4">
                  <div>Wkład: <strong className="text-slate-200 font-mono">{formatPLN(summary.ikeInvestedPLN || 0, false)}</strong></div>
                  <div className="text-emerald-400 font-mono">
                    {(summary.ikeProfitNetPLN || 0) >= 0 ? '+' : ''}{formatPLN(summary.ikeProfitNetPLN || 0, false)}
                  </div>
                </div>
              </div>
            </ExplainedTile>

            {/* IKZE */}
            <ExplainedTile
              title="Konto IKZE (Ulga PIT)"
              purpose="Indywidualne Konto Zabezpieczenia Emerytalnego — wpłaty odliczasz w PIT, a zyski są bez 19% Belki."
              formula="Suma wartości rynkowej, wpłat oraz zysku netto pozycji przypisanych do rachunku IKZE."
            >
              <div className="p-2.5 rounded-lg bg-slate-950/80 border border-sky-500/40 flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-1.5 font-bold text-sky-400">
                    <span className="w-2 h-2 rounded-full bg-sky-400" />
                    <span>IKZE</span>
                    <span className="text-[10px] font-normal text-sky-300/80">(Ulga PIT)</span>
                  </div>
                  <div className="text-sm font-bold font-mono tabular-nums text-white mt-0.5">
                    {formatPLN(summary.ikzeValueGrossPLN || 0)}
                  </div>
                </div>
                <div className="text-right text-[11px] text-slate-400 pr-4">
                  <div>Wkład: <strong className="text-slate-200 font-mono">{formatPLN(summary.ikzeInvestedPLN || 0, false)}</strong></div>
                  <div className="text-sky-400 font-mono">
                    {(summary.ikzeProfitNetPLN || 0) >= 0 ? '+' : ''}{formatPLN(summary.ikzeProfitNetPLN || 0, false)}
                  </div>
                </div>
              </div>
            </ExplainedTile>

            {/* Zwykłe (Standard) */}
            <ExplainedTile
              title="Konto Zwykłe (19% Belki)"
              purpose="Standardowy rachunek maklerski lub obligacyjny bez tarczy emerytalnej — od zysku potrącane jest 19%."
              formula="Wartość i zysk netto = (Wycena brutto − Wkład) × 0,81 + Wkład dla pozycji STANDARD."
            >
              <div className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-1.5 font-bold text-slate-300">
                    <span className="w-2 h-2 rounded-full bg-slate-400" />
                    <span>Konto Zwykłe</span>
                    <span className="text-[10px] font-normal text-slate-400">(19% Belka)</span>
                  </div>
                  <div className="text-sm font-bold font-mono tabular-nums text-white mt-0.5">
                    {formatPLN(summary.standardValueGrossPLN || 0)}
                  </div>
                </div>
                <div className="text-right text-[11px] text-slate-400 pr-4">
                  <div>Wkład: <strong className="text-slate-200 font-mono">{formatPLN(summary.standardInvestedPLN || 0, false)}</strong></div>
                  <div className="text-slate-300 font-mono">
                    {(summary.standardProfitNetPLN || 0) >= 0 ? '+' : ''}{formatPLN(summary.standardProfitNetPLN || 0, false)}
                  </div>
                </div>
              </div>
            </ExplainedTile>
          </div>
        </div>
      </div>

      {/* PPK & Total Wealth Strip */}
      {hasPPKActive ? (
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-950/80 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
              <PiggyBank className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-white">
                  {includePpkInWealth
                    ? 'Łączny Majątek z PPK (Cała Twoja kasa)'
                    : 'Twoje PPK (poza sumą portfela)'}
                </h3>
                {goals.ppk?.institutionName && (
                  <span className="text-[11px] font-mono text-slate-400">
                    · {goals.ppk.institutionName}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Na rękę przed 60 r.ż.:{' '}
                <strong className="text-amber-300 font-mono tabular-nums">
                  {formatPLN(ppkStats.earlyWithdrawalNetPLN)}
                </strong>
                {ppkStats.employeeContributionsPLN > 0 && (
                  <span>
                    {' '}
                    · Zwrot z Twoich wpłat:{' '}
                    <strong className="text-emerald-400 font-mono tabular-nums">
                      {formatPercent(ppkStats.personalReturnPercent)}
                    </strong>
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:gap-4 font-mono tabular-nums text-xs">
            <div className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800">
              <span className="text-[10px] text-slate-400 font-sans block">Portfel IKE/Obligacje</span>
              <strong className="text-slate-200 text-sm">{formatPLN(portfolioWithCashPLN)}</strong>
            </div>
            <span className="text-slate-600 font-bold">+</span>
            <div className="px-3 py-2 rounded-lg bg-slate-950 border border-emerald-500/30">
              <span className="text-[10px] text-emerald-300 font-sans block">Kasa na PPK</span>
              <strong className="text-emerald-400 text-sm">{formatPLN(ppkStats.currentValuePLN)}</strong>
            </div>
            {includePpkInWealth && (
              <>
                <span className="text-slate-600 font-bold">=</span>
                <div className="px-3 py-2 rounded-lg bg-emerald-950/40 border border-emerald-500/40">
                  <span className="text-[10px] text-emerald-300 font-sans block">Razem łącznie</span>
                  <strong className="text-white text-sm">{formatPLN(totalWealthWithPPKPLN)}</strong>
                </div>
              </>
            )}
            {onOpenPPK && (
              <button
                type="button"
                onClick={onOpenPPK}
                className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 font-sans font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer min-h-[40px]"
              >
                <span>Zarządzaj PPK</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      ) : (
        onOpenPPK && (
          <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-slate-300">
              <div className="w-8 h-8 rounded-lg bg-emerald-950/70 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                <PiggyBank className="w-4 h-4" />
              </div>
              <div>
                <strong className="text-white">Masz PPK w pracy?</strong>{' '}
                <span className="text-slate-400">
                  Dodaj stan konta PPK (ze zrzutu ekranu MojePPK, z pensji lub ręcznie), aby widzieć całą swoją kasę w jednym miejscu.
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenPPK}
              className="px-3.5 py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 min-h-[40px]"
            >
              <span>Dodaj Moje PPK</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )
      )}

      {/* XTB Calibration Modal */}
      {showCalibrationModal && onUpdateGoals && rates && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowCalibrationModal(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto"
        >
          <div
            className="w-full max-w-2xl rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <XtbCalibrationPanel
              transactions={transactions}
              rates={rates}
              goals={goals}
              onUpdateGoals={onUpdateGoals}
              onClose={() => setShowCalibrationModal(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
};

