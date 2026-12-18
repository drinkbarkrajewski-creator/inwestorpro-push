import React from 'react';
import { Target, Flag, Edit3, ArrowRight, CheckCircle2 } from 'lucide-react';
import { PortfolioSummary, UserGoals } from '../types/investment';
import { formatPercent, formatPLN, safeFixed } from '../utils/calculations';
import { ExplainedTile } from './TileHelp';

interface GoalProgressProps {
  summary: PortfolioSummary;
  goals: UserGoals;
  onEditGoals: () => void;
  onGoToFIRE: () => void;
}

export const GoalProgress: React.FC<GoalProgressProps> = ({
  summary,
  goals,
  onEditGoals,
  onGoToFIRE,
}) => {
  const currentVal = goals.viewModeReal ? summary.realValuePLN : summary.currentValueGrossPLN;

  // Annual Goal
  const annualTarget = goals.annualGoalPLN || 35000;
  // Estimated progress in current year (based on annual saved so far or portion of current value)
  const annualSaved = goals.annualSavedSoFarPLN ?? Math.min(annualTarget, summary.totalInvestedPLN * 0.4);
  const annualPercent = Math.min(100, Math.max(0, (annualSaved / annualTarget) * 100));
  const annualRemaining = Math.max(0, annualTarget - annualSaved);

  // Long-Term / FIRE Target
  const fireTarget = goals.fireTargetCapitalPLN || 600000;
  const firePercent = Math.min(100, Math.max(0, (currentVal / fireTarget) * 100));
  const fireRemaining = Math.max(0, fireTarget - currentVal);

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Target className="w-5 h-5 text-emerald-400" />
          <h2 className="text-base font-semibold text-white">Cele Finansowe i Postęp Portfela</h2>
          <span className="text-xs text-slate-400">
            {goals.viewModeReal ? '(w realnej sile nabywczej)' : '(wartości rynkowe)'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onEditGoals}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Zmień cele</span>
          </button>
          <button
            onClick={onGoToFIRE}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs text-cyan-400 hover:text-cyan-300 bg-cyan-950/60 border border-cyan-800/60 hover:bg-cyan-900/40 rounded-lg transition-colors"
          >
            <span>Symulacja lat (FIRE)</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
        {/* Goal 1: Annual Target */}
        <ExplainedTile
          title="Cel Roczny Oszczędności"
          purpose="Pokazuje stopień wykonania rocznego planu wpłat na inwestycje."
          formula="Wpłacono w tym roku / Cel roczny × 100%. Brakująca kwota = Cel roczny − Wpłacono w tym roku."
          className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800/80 space-y-2.5"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-md bg-emerald-950 text-emerald-400 flex items-center justify-center">
                <Flag className="w-3.5 h-3.5" />
              </div>
              <span className="text-xs font-semibold text-slate-200">Cel Roczny (2026 r.)</span>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-400">
              Cel: <strong className="text-white">{formatPLN(annualTarget, false)}</strong>
            </span>
          </div>

          {/* Progress bar */}
          <div className="space-y-1">
            <div className="h-2.5 w-full bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-500"
                style={{ width: `${annualPercent}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-xs font-mono tabular-nums">
              <span className="text-emerald-400 font-semibold">{safeFixed(annualPercent, 1)}% zrealizowano</span>
              <span className="text-slate-400">
                {annualRemaining > 0 ? (
                  <>Brakuje: <strong className="text-slate-200">{formatPLN(annualRemaining, false)}</strong></>
                ) : (
                  <span className="text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Osiągnięto!
                  </span>
                )}
              </span>
            </div>
          </div>
        </ExplainedTile>

        {/* Goal 2: Long-term Financial Freedom (FIRE) Target */}
        <ExplainedTile
          title="Cel Długoterminowy (FIRE)"
          purpose="Postęp całego portfela w drodze do docelowego kapitału dającego niezależność finansową."
          formula="Bieżąca wartość portfela / Cel FIRE × 100%. Możesz edytować kwotę docelową w Ustawieniach Celów."
          className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800/80 space-y-2.5"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-md bg-cyan-950 text-cyan-400 flex items-center justify-center">
                <Target className="w-3.5 h-3.5" />
              </div>
              <span className="text-xs font-semibold text-slate-200">Cel Długoterminowy (Wolność Finansowa)</span>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-400">
              Cel: <strong className="text-white">{formatPLN(fireTarget, false)}</strong>
            </span>
          </div>

          {/* Progress bar */}
          <div className="space-y-1">
            <div className="h-2.5 w-full bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-cyan-500 to-indigo-500 rounded-full transition-all duration-500"
                style={{ width: `${firePercent}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-xs font-mono tabular-nums">
              <span className="text-cyan-400 font-semibold">
                {safeFixed(firePercent, 1)}% ({formatPLN(currentVal, false)})
              </span>
              <span className="text-slate-400">
                {fireRemaining > 0 ? (
                  <>Odległość do celu: <strong className="text-slate-200">{formatPLN(fireRemaining, false)}</strong></>
                ) : (
                  <span className="text-cyan-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Wolność osiągnięta!
                  </span>
                )}
              </span>
            </div>
          </div>
        </ExplainedTile>
      </div>
    </div>
  );
};
