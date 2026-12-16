import React, { useState, useEffect } from 'react';
import { X, Target, Sliders, DollarSign, Percent, TrendingUp, Info } from 'lucide-react';
import { UserGoals } from '../types/investment';
import { NumericDraftInput } from './NumericDraftInput';

interface GoalSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  goals: UserGoals;
  onSave: (goals: UserGoals) => void;
}

export const GoalSettingsModal: React.FC<GoalSettingsModalProps> = ({
  isOpen,
  onClose,
  goals,
  onSave,
}) => {
  const [formData, setFormData] = useState<UserGoals>(goals);

  useEffect(() => {
    setFormData(goals);
  }, [goals, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData);
    onClose();
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto"
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-cyan-500/20 text-cyan-400 flex items-center justify-center">
              <Target className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Ustawienia Celów i Założeń FIRE</h2>
              <p className="text-xs text-slate-400">
                Dostosuj cele finansowe, inflację GUS oraz parametry symulatora
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 text-xs">
          {/* Annual Goal */}
          <div className="space-y-1">
            <label className="font-medium text-slate-300">
              Cel Roczny Oszczędności / Wpłat (PLN)
            </label>
            <NumericDraftInput
              value={formData.annualGoalPLN}
              min={0}
              fallbackOnEmpty={0}
              onValueChange={(val) => setFormData({ ...formData, annualGoalPLN: val })}
              ariaLabel="Cel Roczny Oszczędności (PLN)"
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 font-mono text-right focus:border-cyan-500 focus:outline-hidden"
            />
            <p className="text-[11px] text-slate-500">
              Docelowa kwota zainwestowana w bieżącym roku kalendarzowym.
            </p>
          </div>

          {/* FIRE Target Capital */}
          <div className="space-y-1">
            <label className="font-medium text-slate-300">
              Cel Długoterminowy: Kapitał Wolności Finansowej FIRE (PLN)
            </label>
            <NumericDraftInput
              value={formData.fireTargetCapitalPLN}
              min={0}
              fallbackOnEmpty={0}
              onValueChange={(val) => setFormData({ ...formData, fireTargetCapitalPLN: val })}
              ariaLabel="Kapitał Wolności Finansowej FIRE (PLN)"
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 font-mono text-right focus:border-cyan-500 focus:outline-hidden"
            />
            <p className="text-[11px] text-slate-500">
              Kwota całkowitego portfela, przy której osiągasz niezależność finansową.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Monthly Contribution */}
            <div className="space-y-1">
              <label className="font-medium text-slate-300">Miesięczna dopłata (PLN)</label>
              <NumericDraftInput
                value={formData.monthlyContributionPLN}
                min={0}
                fallbackOnEmpty={0}
                onValueChange={(val) =>
                  setFormData({
                    ...formData,
                    monthlyContributionPLN: val,
                  })
                }
                ariaLabel="Miesięczna dopłata (PLN)"
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 font-mono text-right focus:border-cyan-500 focus:outline-hidden"
              />
            </div>

            {/* Target Monthly Living Expenses */}
            <div className="space-y-1">
              <label className="font-medium text-slate-300">Wydatki w FIRE (PLN/mc)</label>
              <NumericDraftInput
                value={formData.targetMonthlyExpensePLN}
                min={0}
                fallbackOnEmpty={0}
                onValueChange={(val) =>
                  setFormData({
                    ...formData,
                    targetMonthlyExpensePLN: val,
                  })
                }
                ariaLabel="Wydatki w FIRE (PLN/mc)"
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 font-mono text-right focus:border-cyan-500 focus:outline-hidden"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Inflation GUS Rate */}
            <div className="space-y-1">
              <label className="font-medium text-slate-300">Założona inflacja GUS (%)</label>
              <NumericDraftInput
                value={formData.expectedInflationPercent}
                min={0}
                max={30}
                fallbackOnEmpty={0}
                onValueChange={(val) =>
                  setFormData({
                    ...formData,
                    expectedInflationPercent: val,
                  })
                }
                ariaLabel="Założona inflacja GUS (%)"
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-amber-400 font-mono text-right focus:border-cyan-500 focus:outline-hidden"
              />
            </div>

            {/* Expected ETF Return */}
            <div className="space-y-1">
              <label className="font-medium text-slate-300">Średni zwrot z ETF (%)</label>
              <NumericDraftInput
                value={formData.expectedETFReturnPercent}
                min={0}
                max={50}
                fallbackOnEmpty={0}
                onValueChange={(val) =>
                  setFormData({
                    ...formData,
                    expectedETFReturnPercent: val,
                  })
                }
                ariaLabel="Średni zwrot z ETF (%)"
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-emerald-400 font-mono text-right focus:border-cyan-500 focus:outline-hidden"
              />
            </div>
          </div>

          {/* Target Allocation & Rebalancing Budget */}
          <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-3">
            <span className="font-semibold text-slate-200">Docelowa Struktura Portfela & Rebalancing</span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] text-slate-400">Cel: Obligacje (%)</label>
                <NumericDraftInput
                  value={formData.targetBondsPercent ?? 60}
                  min={5}
                  max={95}
                  fallbackOnEmpty={60}
                  onValueChange={(val) => {
                    const b = Math.min(95, Math.max(5, val));
                    setFormData({
                      ...formData,
                      targetBondsPercent: b,
                      targetETFPercent: 100 - b,
                    });
                  }}
                  ariaLabel="Cel: Obligacje (%)"
                  className="w-full px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-emerald-400 font-mono text-right font-bold focus:border-cyan-500 focus:outline-hidden"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-slate-400">Cel: ETF (%)</label>
                <NumericDraftInput
                  value={formData.targetETFPercent ?? 40}
                  min={5}
                  max={95}
                  fallbackOnEmpty={40}
                  onValueChange={(val) => {
                    const etf = Math.min(95, Math.max(5, val));
                    setFormData({
                      ...formData,
                      targetETFPercent: etf,
                      targetBondsPercent: 100 - etf,
                    });
                  }}
                  ariaLabel="Cel: ETF (%)"
                  className="w-full px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-cyan-400 font-mono text-right font-bold focus:border-cyan-500 focus:outline-hidden"
                />
              </div>

              <div className="space-y-1 col-span-2 sm:col-span-1">
                <label className="text-[11px] text-slate-400">Budżet dopłaty (PLN)</label>
                <NumericDraftInput
                  value={formData.rebalanceBudgetPLN ?? 2500}
                  min={0}
                  fallbackOnEmpty={0}
                  onValueChange={(val) =>
                    setFormData({
                      ...formData,
                      rebalanceBudgetPLN: val,
                    })
                  }
                  ariaLabel="Budżet dopłaty (PLN)"
                  className="w-full px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-white font-mono text-right font-bold focus:border-cyan-500 focus:outline-hidden"
                />
              </div>
            </div>
          </div>

          {/* XTB FX Commission & Calibration Point */}
          <div className="p-3.5 rounded-xl bg-amber-950/20 border border-amber-500/30 space-y-2.5">
            <span className="font-semibold text-amber-300 block">
              Punkt odniesienia XTB (Przewalutowanie FX i Korekta)
            </span>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] text-slate-300">Prowizja przewalutowania (%)</label>
                <NumericDraftInput
                  value={formData.xtbFxFeePercent ?? 0}
                  min={0}
                  max={5}
                  fallbackOnEmpty={0}
                  onValueChange={(val) =>
                    setFormData({
                      ...formData,
                      xtbFxFeePercent: val,
                    })
                  }
                  ariaLabel="Prowizja przewalutowania (%)"
                  className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-amber-300 font-mono text-right font-bold focus:border-amber-500 focus:outline-hidden"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-slate-300">Stała korekta XTB (PLN)</label>
                <NumericDraftInput
                  value={formData.xtbValuationOffsetPLN ?? 0}
                  allowNegative
                  fallbackOnEmpty={0}
                  onValueChange={(val) =>
                    setFormData({
                      ...formData,
                      xtbValuationOffsetPLN: val,
                    })
                  }
                  ariaLabel="Stała korekta XTB (PLN)"
                  className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white font-mono text-right font-bold focus:border-amber-500 focus:outline-hidden"
                />
              </div>
            </div>
            <p className="text-[11px] text-slate-400">
              Pozwala wyrównać wycenę ETF-ów walutowych w aplikacji do aktualnego salda w XTB (np. 0,25% lub 0,50% prowizji FX albo stała korekta w zł).
            </p>
          </div>

          {/* Annual IKE/IKZE Tax Shelter Limits & Auto-Sync */}
          <div className="p-3.5 rounded-xl bg-emerald-950/20 border border-emerald-500/30 space-y-3">
            <span className="font-semibold text-emerald-300 block">
              Limity Podatkowe IKE / IKZE i Synchronizacja Cen
            </span>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] text-slate-300">Limit roczny IKE (PLN)</label>
                <NumericDraftInput
                  value={formData.ikeAnnualLimitPLN ?? 28260}
                  min={0}
                  fallbackOnEmpty={28260}
                  onValueChange={(val) =>
                    setFormData({
                      ...formData,
                      ikeAnnualLimitPLN: val,
                    })
                  }
                  ariaLabel="Limit roczny IKE (PLN)"
                  className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-emerald-300 font-mono text-right font-bold focus:border-emerald-500 focus:outline-hidden"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-slate-300">Limit roczny IKZE (PLN)</label>
                <NumericDraftInput
                  value={formData.ikzeAnnualLimitPLN ?? 11304}
                  min={0}
                  fallbackOnEmpty={11304}
                  onValueChange={(val) =>
                    setFormData({
                      ...formData,
                      ikzeAnnualLimitPLN: val,
                    })
                  }
                  ariaLabel="Limit roczny IKZE (PLN)"
                  className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-sky-300 font-mono text-right font-bold focus:border-sky-500 focus:outline-hidden"
                />
              </div>
            </div>

            <label className="flex items-start gap-2.5 pt-1 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={Boolean(formData.autoSyncOnOpen)}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    autoSyncOnOpen: e.target.checked,
                  })
                }
                className="mt-0.5 rounded border-slate-600 bg-slate-900 accent-cyan-400 cursor-pointer"
              />
              <span className="text-[11px] text-slate-300 leading-snug">
                Automatycznie odświeżaj ceny ETF/złota i kursy NBP przy otwarciu aplikacji (gdy online i ostatnia aktualizacja była starsza niż 15 min)
              </span>
            </label>
          </div>

          <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex items-start gap-2 text-slate-400">
            <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Zaktualizowane parametry natychmiast wpłyną na wyliczenie odsetek w kolejnych latach obligacji antyinflacyjnych (EDO i COI), a także na estymację liczby lat do wolności finansowej.
            </p>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 font-medium text-slate-400 hover:text-white rounded-lg transition-colors"
            >
              Anuluj
            </button>
            <button
              type="submit"
              className="px-5 py-2 font-bold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg transition-all shadow-md shadow-cyan-500/20"
            >
              Zapisz ustawienia
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
