import React, { useMemo, useState } from 'react';
import { Scale, Check, RotateCcw, Calculator, X, Info } from 'lucide-react';
import { CurrencyRates, Transaction, UserGoals } from '../types/investment';
import {
  analyzeXtbCalibration,
  calculateETFValues,
  formatPLN,
  safeFixed,
  safeNum,
} from '../utils/calculations';
import { NumericDraftInput, parsePolishNumber } from './NumericDraftInput';

interface XtbCalibrationPanelProps {
  transactions: Transaction[];
  rates: CurrencyRates;
  goals: UserGoals;
  onUpdateGoals: (partial: Partial<UserGoals>) => void;
  compact?: boolean;
  onClose?: () => void;
}

export const XtbCalibrationPanel: React.FC<XtbCalibrationPanelProps> = ({
  transactions,
  rates,
  goals,
  onUpdateGoals,
  compact = false,
  onClose,
}) => {
  const activeFxFee = safeNum(goals.xtbFxFeePercent, 0);
  const activeOffsetPLN = safeNum(goals.xtbValuationOffsetPLN, 0);

  const [xtbInputStr, setXtbInputStr] = useState<string>('595.25');
  const [compareMode, setCompareMode] = useState<'profit' | 'value'>('profit');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const metrics = useMemo(() => {
    const etfs = transactions.filter((t) => t.type === 'etf');
    let rawTotalETFValuePLN = 0;
    let rawTotalETFInvestedPLN = 0;
    let rawForeignMarketValuePLN = 0;
    let afterFeeValuePLN = 0;

    etfs.forEach((tx) => {
      const rawRes = calculateETFValues(tx, rates, { fxFeePercent: 0 });
      const activeRes = calculateETFValues(tx, rates, { fxFeePercent: activeFxFee });

      rawTotalETFValuePLN += rawRes.currentValuePLN;
      rawTotalETFInvestedPLN += rawRes.nominalInvestedPLN;
      if (tx.currency !== 'PLN') {
        rawForeignMarketValuePLN += rawRes.currentValuePLN;
      }
      afterFeeValuePLN += activeRes.currentValuePLN;
    });

    const rawTotalETFProfitPLN = rawTotalETFValuePLN - rawTotalETFInvestedPLN;
    const currentCalibratedValuePLN = Math.max(0, afterFeeValuePLN + activeOffsetPLN);
    const currentCalibratedProfitPLN = currentCalibratedValuePLN - rawTotalETFInvestedPLN;

    return {
      etfCount: etfs.length,
      rawTotalETFValuePLN,
      rawTotalETFInvestedPLN,
      rawTotalETFProfitPLN,
      rawForeignMarketValuePLN,
      currentCalibratedValuePLN,
      currentCalibratedProfitPLN,
    };
  }, [transactions, rates, activeFxFee, activeOffsetPLN]);

  const parsedXtbInput = parsePolishNumber(xtbInputStr);
  const analysis = useMemo(() => {
    if (parsedXtbInput === null) return null;
    return analyzeXtbCalibration({
      rawForeignMarketValuePLN: metrics.rawForeignMarketValuePLN,
      rawTotalETFProfitPLN: metrics.rawTotalETFProfitPLN,
      rawTotalETFValuePLN: metrics.rawTotalETFValuePLN,
      xtbInputValuePLN: parsedXtbInput,
      mode: compareMode,
    });
  }, [parsedXtbInput, metrics, compareMode]);

  const handleApplyImpliedFxPercent = () => {
    if (!analysis) return;
    const roundedPct = Number(analysis.impliedFxFeePercent.toFixed(4));
    onUpdateGoals({
      xtbFxFeePercent: roundedPct,
      xtbValuationOffsetPLN: 0,
    });
    setFeedbackMsg(
      `Ustawiono stałą prowizję przewalutowania XTB na ${roundedPct.toFixed(3).replace('.', ',')}% (korekta PLN: 0,00 zł).`
    );
  };

  const handleApplyStandard050WithOffset = () => {
    if (parsedXtbInput === null) return;
    const stdPct = 0.5;
    const afterStdFee = metrics.rawTotalETFValuePLN - metrics.rawForeignMarketValuePLN * (stdPct / 100);
    const targetValue =
      compareMode === 'profit'
        ? metrics.rawTotalETFInvestedPLN + parsedXtbInput
        : parsedXtbInput;
    const residualOffset = Number((targetValue - afterStdFee).toFixed(2));
    onUpdateGoals({
      xtbFxFeePercent: stdPct,
      xtbValuationOffsetPLN: residualOffset,
    });
    setFeedbackMsg(
      `Ustawiono prowizję XTB 0,50% oraz stałą korektę ${residualOffset >= 0 ? '+' : ''}${residualOffset.toFixed(2).replace('.', ',')} zł.`
    );
  };

  const handleApplyExactOffsetOnly = () => {
    if (!analysis) return;
    const offset = Number(analysis.recommendedOffsetPLN.toFixed(2));
    onUpdateGoals({
      xtbFxFeePercent: 0,
      xtbValuationOffsetPLN: offset,
    });
    setFeedbackMsg(
      `Ustawiono stałą korektę wyrównującą: ${offset >= 0 ? '+' : ''}${offset.toFixed(2).replace('.', ',')} zł.`
    );
  };

  const handleResetCalibration = () => {
    onUpdateGoals({
      xtbFxFeePercent: 0,
      xtbValuationOffsetPLN: 0,
    });
    setFeedbackMsg('Zresetowano prowizję przewalutowania i korektę do 0.');
  };

  return (
    <div className="p-4 sm:p-5 rounded-xl bg-slate-950/90 border border-slate-800 space-y-4 text-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-950/80 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0 mt-0.5">
            <Scale className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">
              Stały Punkt Odniesienia XTB (Prowizja Przewalutowania & Wyrównanie)
            </h3>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              XTB pobiera <strong className="text-slate-200">0,50% opłaty za przewalutowanie</strong> (oraz spread FX) przy konwersji walut obcych (GBP/USD/EUR) na PLN. Ustal stały procent lub korektę, aby wycena w aplikacji zgadzała się z ekranem XTB.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {(activeFxFee > 0 || activeOffsetPLN !== 0) && (
            <button
              type="button"
              onClick={handleResetCalibration}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 flex items-center gap-1 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Wyzeruj</span>
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              aria-label="Zamknij panel kalibracji"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Live parameters row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {/* Field 1: FX Fee % */}
        <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-[11px] font-semibold text-slate-300">
              Prowizja / spread FX XTB (%)
            </label>
            <span className="font-mono text-amber-300 font-bold">
              {safeFixed(activeFxFee, 3)}%
            </span>
          </div>
          <div className="flex items-center gap-2">
            <NumericDraftInput
              value={activeFxFee}
              min={0}
              max={10}
              fallbackOnEmpty={0}
              formatDecimals={3}
              onValueChange={(val) => onUpdateGoals({ xtbFxFeePercent: val })}
              ariaLabel="Prowizja przewalutowania XTB w procentach"
              className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-white font-mono text-right font-bold focus:border-amber-400 focus:outline-hidden"
            />
            <span className="text-slate-500 font-mono">%</span>
          </div>
          <div className="flex flex-wrap gap-1 pt-0.5">
            {[
              { label: '0%', val: 0 },
              { label: '0,25%', val: 0.25 },
              { label: '0,50% (XTB)', val: 0.5 },
            ].map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => onUpdateGoals({ xtbFxFeePercent: preset.val })}
                className={`px-2 py-0.5 rounded text-[10px] font-mono cursor-pointer transition-colors ${
                  Math.abs(activeFxFee - preset.val) < 0.001
                    ? 'bg-amber-400 text-slate-950 font-bold'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Field 2: Manual PLN Offset */}
        <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-[11px] font-semibold text-slate-300">
              Stała korekta wyrównująca (PLN)
            </label>
            <span
              className={`font-mono font-bold ${
                activeOffsetPLN < 0 ? 'text-rose-400' : activeOffsetPLN > 0 ? 'text-emerald-400' : 'text-slate-400'
              }`}
            >
              {activeOffsetPLN >= 0 ? '+' : ''}
              {formatPLN(activeOffsetPLN)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <NumericDraftInput
              value={activeOffsetPLN}
              fallbackOnEmpty={0}
              formatDecimals={2}
              onValueChange={(val) => onUpdateGoals({ xtbValuationOffsetPLN: val })}
              ariaLabel="Stała korekta wyrównująca w PLN"
              className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-white font-mono text-right font-bold focus:border-cyan-400 focus:outline-hidden"
            />
            <span className="text-slate-500 font-mono">zł</span>
          </div>
          <p className="text-[10px] text-slate-500">
            Dodatkowe stałe wyrównanie w PLN do wyceny i zysku portfela ETF (np. -20,85 zł).
          </p>
        </div>

        {/* Field 3: Live Comparison Preview */}
        <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800 space-y-1.5 font-mono">
          <span className="text-[11px] font-sans font-semibold text-slate-300 block">
            Aktualny wynik ETF w aplikacji:
          </span>
          <div className="flex justify-between text-[11px]">
            <span className="text-slate-400">Surowy (0% FX):</span>
            <span className="text-slate-300">{formatPLN(metrics.rawTotalETFProfitPLN)}</span>
          </div>
          <div className="flex justify-between text-[11px] border-t border-slate-800 pt-1">
            <span className="text-slate-300 font-bold">Po kalibracji:</span>
            <strong
              className={
                metrics.currentCalibratedProfitPLN >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }
            >
              {metrics.currentCalibratedProfitPLN >= 0 ? '+' : ''}
              {formatPLN(metrics.currentCalibratedProfitPLN)}
            </strong>
          </div>
          <div className="flex justify-between text-[10px] text-slate-500">
            <span>Wycena ETF:</span>
            <span>{formatPLN(metrics.currentCalibratedValuePLN)}</span>
          </div>
        </div>
      </div>

      {/* Interactive Discrepancy Calculator ("Ile pokazuje teraz XTB?") */}
      {!compact && (
        <div className="p-3.5 rounded-lg bg-slate-900/70 border border-cyan-800/40 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calculator className="w-4 h-4 text-cyan-400 shrink-0" />
              <span className="font-bold text-white">
                Kalkulator Różnicy i Auto-Kalibrator XTB
              </span>
            </div>

            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-950 border border-slate-800">
              <button
                type="button"
                onClick={() => setCompareMode('profit')}
                className={`px-2 py-1 rounded text-[11px] font-medium cursor-pointer ${
                  compareMode === 'profit' ? 'bg-slate-800 text-cyan-300 font-bold' : 'text-slate-400'
                }`}
              >
                Porównuję Zysk (np. 595,25 zł)
              </button>
              <button
                type="button"
                onClick={() => setCompareMode('value')}
                className={`px-2 py-1 rounded text-[11px] font-medium cursor-pointer ${
                  compareMode === 'value' ? 'bg-slate-800 text-cyan-300 font-bold' : 'text-slate-400'
                }`}
              >
                Porównuję Wartość ETF
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-4 space-y-1">
              <label className="text-[11px] text-slate-300 block">
                {compareMode === 'profit'
                  ? 'Ile zysku pokazuje teraz XTB? (zł)'
                  : 'Jaką wartość ETF pokazuje teraz XTB? (zł)'}
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={xtbInputStr}
                onChange={(e) => {
                  if (/^-?[0-9.,\s]*$/.test(e.target.value)) {
                    setXtbInputStr(e.target.value);
                  }
                }}
                placeholder="np. 595,25"
                className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-cyan-500/50 text-white font-mono text-right font-bold focus:border-cyan-400 focus:outline-hidden"
              />
            </div>

            <div className="md:col-span-8 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!analysis || metrics.rawForeignMarketValuePLN <= 0}
                onClick={handleApplyImpliedFxPercent}
                className="px-3 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 disabled:opacity-40 text-slate-950 font-bold cursor-pointer transition-colors"
              >
                {analysis
                  ? `Ustaw stałe ${analysis.impliedFxFeePercent.toFixed(3).replace('.', ',')}% FX i wyrównaj`
                  : 'Wpisz kwotę XTB'}
              </button>

              <button
                type="button"
                disabled={parsedXtbInput === null}
                onClick={handleApplyStandard050WithOffset}
                className="px-3 py-1.5 rounded-lg bg-amber-950/80 hover:bg-amber-900/70 disabled:opacity-40 border border-amber-600/50 text-amber-200 font-semibold cursor-pointer transition-colors"
              >
                Ustaw 0,50% XTB + korekta PLN
              </button>

              <button
                type="button"
                disabled={!analysis}
                onClick={handleApplyExactOffsetOnly}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-slate-700 text-slate-200 font-medium cursor-pointer transition-colors"
              >
                Sama korekta PLN
              </button>
            </div>
          </div>

          {analysis && (
            <div className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] font-mono">
              <div>
                <span className="text-slate-400">Różnica (Aplikacja − XTB): </span>
                <strong className={analysis.diffPLN > 0 ? 'text-amber-300' : 'text-emerald-300'}>
                  {analysis.diffPLN >= 0 ? '+' : ''}
                  {formatPLN(analysis.diffPLN)}
                </strong>
              </div>
              <div>
                <span className="text-slate-400">Procent od portfela walutowego: </span>
                <strong className="text-cyan-300">
                  {analysis.impliedFxFeePercent.toFixed(3).replace('.', ',')}%
                </strong>
              </div>
              <div>
                <span className="text-slate-400">% samego zysku: </span>
                <strong className="text-slate-200">
                  {analysis.diffPercentOfRawProfit.toFixed(2).replace('.', ',')}%
                </strong>
              </div>
            </div>
          )}

          {feedbackMsg && (
            <div className="p-2 rounded-lg bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 flex items-center gap-1.5 text-[11px]">
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>{feedbackMsg}</span>
            </div>
          )}

          <div className="flex items-start gap-1.5 text-[11px] text-slate-400">
            <Info className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
            <span>
              Zapisany procent lub korekta zapisuje się na stałe w chmurze oraz lokalnie i automatycznie przelicza cały pulpit, wykres historyczny oraz tabelę ETF.
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
