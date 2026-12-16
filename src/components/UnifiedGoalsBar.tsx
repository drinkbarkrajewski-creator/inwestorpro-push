import React, { useState } from 'react';
import {
  Target,
  CheckCircle2,
  Clock,
  Plus,
  Trash2,
  Calendar,
  Sparkles,
  Edit2,
  Sliders,
  ArrowRight,
  TrendingUp,
  DollarSign,
  Coins,
  Award,
} from 'lucide-react';
import { MilestoneGoal, MilestoneType, PortfolioSummary, UserGoals } from '../types/investment';
import {
  calculateMilestoneForecasts,
  formatPercent,
  formatPLN,
  getTodayISODate,
  safeFixed,
} from '../utils/calculations';
import { NumericDraftInput, parsePolishNumber } from './NumericDraftInput';
import { ExplainedTile } from './TileHelp';

interface UnifiedGoalsBarProps {
  summary: PortfolioSummary;
  goals: UserGoals;
  onUpdateGoals: (partial: Partial<UserGoals>) => void;
}

export const UnifiedGoalsBar: React.FC<UnifiedGoalsBarProps> = ({
  summary,
  goals,
  onUpdateGoals,
}) => {
  const [isEditingMilestones, setIsEditingMilestones] = useState(false);
  const [filterMode, setFilterMode] = useState<'all' | 'capital' | 'profit'>('all');

  // Form states for adding milestone
  const [newMilestoneName, setNewMilestoneName] = useState('');
  const [newMilestoneAmount, setNewMilestoneAmount] = useState('');
  const [newMilestoneType, setNewMilestoneType] = useState<MilestoneType>('capital');

  const currentCapital = goals.viewModeReal ? summary.realValuePLN : summary.currentValueGrossPLN;
  const currentProfit = summary.totalProfitNetPLN;

  // Weighted annual return calculation (weighted by asset allocation)
  const weightedRate =
    (goals.expectedETFReturnPercent * (summary.etfSharePercent / 100) +
      (goals.expectedInflationPercent + 2.0) * (summary.bondsSharePercent / 100)) /
    100;

  const milestonesList = goals.milestones || [];
  const forecasts = calculateMilestoneForecasts(
    currentCapital,
    milestonesList,
    goals.monthlyContributionPLN,
    weightedRate,
    getTodayISODate(),
    currentProfit
  );

  // Filtered forecasts
  const displayedForecasts = forecasts.filter((f) => {
    if (filterMode === 'all') return true;
    return f.type === filterMode;
  });

  // Highest capital milestone for bar scale
  const capitalMilestones = forecasts.filter((f) => f.type === 'capital');
  const maxTarget = capitalMilestones.length > 0
    ? Math.max(...capitalMilestones.map((f) => f.targetAmount), 1000000)
    : 1000000;
  const currentOverallProgressPercent = Math.min(100, (currentCapital / maxTarget) * 100);

  // Handle synchronizing monthly / quarterly / annual contributions
  const handleMonthlyChange = (monthly: number) => {
    onUpdateGoals({ monthlyContributionPLN: Math.max(0, monthly) });
  };

  const handleQuarterlyChange = (quarterly: number) => {
    onUpdateGoals({ monthlyContributionPLN: Math.max(0, Math.round(quarterly / 3)) });
  };

  const handleAnnualChange = (annual: number) => {
    onUpdateGoals({ monthlyContributionPLN: Math.max(0, Math.round(annual / 12)) });
  };

  const handleAddMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parsePolishNumber(newMilestoneAmount);
    if (!newMilestoneName.trim() || amount === null || amount <= 0) return;

    const newM: MilestoneGoal = {
      id: `m-${Date.now()}`,
      name: newMilestoneName.trim(),
      targetAmount: amount,
      type: newMilestoneType,
    };

    const updated = [...milestonesList, newM].sort((a, b) => a.targetAmount - b.targetAmount);
    onUpdateGoals({ milestones: updated });
    setNewMilestoneName('');
    setNewMilestoneAmount('');
  };

  const handleDeleteMilestone = (id: string) => {
    const updated = milestonesList.filter((m) => m.id !== id);
    onUpdateGoals({ milestones: updated });
  };

  return (
    <div className="p-5 sm:p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-6">
      {/* Header & Quick Contribution Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-950/80 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
            <Target className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-white tracking-tight">
                Twoje Cele & Progi Finansowe
              </h2>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-950 text-cyan-300 border border-cyan-800/60">
                Stan Kasy & Zyski
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Wycena portfela: <strong className="text-white font-mono tabular-nums">{formatPLN(currentCapital)}</strong> · Wypracowany zysk: <strong className="text-emerald-400 font-mono tabular-nums">+{formatPLN(currentProfit)}</strong>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Filter tabs */}
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs font-medium">
            <button
              onClick={() => setFilterMode('all')}
              className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                filterMode === 'all' ? 'bg-slate-800 text-white font-bold' : 'text-slate-400 hover:text-white'
              }`}
            >
              Wszystkie ({forecasts.length})
            </button>
            <button
              onClick={() => setFilterMode('capital')}
              className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                filterMode === 'capital' ? 'bg-cyan-950 text-cyan-300 font-bold border border-cyan-800/50' : 'text-slate-400 hover:text-cyan-300'
              }`}
            >
              Stan Kasy ({forecasts.filter((f) => f.type === 'capital').length})
            </button>
            <button
              onClick={() => setFilterMode('profit')}
              className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                filterMode === 'profit' ? 'bg-emerald-950 text-emerald-300 font-bold border border-emerald-800/50' : 'text-slate-400 hover:text-emerald-300'
              }`}
            >
              Zyski ({forecasts.filter((f) => f.type === 'profit').length})
            </button>
          </div>

          <button
            onClick={() => setIsEditingMilestones(!isEditingMilestones)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              isEditingMilestones
                ? 'bg-slate-700 text-white'
                : 'bg-cyan-950 text-cyan-300 border border-cyan-700/60 hover:bg-cyan-900/50'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isEditingMilestones ? 'Zakończ dodawanie' : '+ Dodaj / Zarządzaj progami'}</span>
          </button>
        </div>
      </div>

      {/* Synchronized Contribution Pace Inputs */}
      <ExplainedTile
        title="Założenia Twoich Wpłat"
        purpose="Szybko synchronizuje Twoje miesięczne, kwartalne i roczne tempo dopłat, aby prognozować daty osiągnięcia progów finansowych."
        formula="Kwartalna = Miesięczna × 3, Roczna = Miesięczna × 12. Zmiana jednego pola natychmiast przelicza daty na kafelkach poniżej z uwzględnieniem procentu składanego."
        className="p-4 rounded-xl bg-slate-950/80 border border-slate-800/80 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-300 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-emerald-400" />
            Założenia Twoich Wpłat (Miesięczne / Kwartalne / Roczne)
          </span>
          <span className="text-slate-400 font-mono text-[11px]">
            Średnia ważona stopa wzrostu: <strong className="text-emerald-400 font-bold">{safeFixed(weightedRate * 100, 1)}% rocznie</strong>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Monthly */}
          <div className="space-y-1">
            <label className="text-[11px] text-slate-400">Dopłata Miesięczna</label>
            <div className="relative">
              <NumericDraftInput
                value={goals.monthlyContributionPLN}
                min={0}
                fallbackOnEmpty={0}
                onValueChange={handleMonthlyChange}
                ariaLabel="Dopłata Miesięczna (PLN)"
                className="w-full px-3 py-1.5 pr-8 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono text-xs text-right font-bold focus:border-cyan-500 focus:outline-hidden"
              />
              <span className="absolute right-2.5 top-1.5 text-xs text-slate-500 font-mono">zł</span>
            </div>
          </div>

          {/* Quarterly */}
          <div className="space-y-1">
            <label className="text-[11px] text-slate-400">Dopłata Kwartalna (3 m-ce)</label>
            <div className="relative">
              <NumericDraftInput
                value={goals.monthlyContributionPLN * 3}
                min={0}
                fallbackOnEmpty={0}
                onValueChange={handleQuarterlyChange}
                ariaLabel="Dopłata Kwartalna (PLN)"
                className="w-full px-3 py-1.5 pr-8 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 font-mono text-xs text-right font-bold focus:border-cyan-500 focus:outline-hidden"
              />
              <span className="absolute right-2.5 top-1.5 text-xs text-slate-500 font-mono">zł</span>
            </div>
          </div>

          {/* Annual */}
          <div className="space-y-1">
            <label className="text-[11px] text-slate-400">Dopłata Roczna (12 m-cy)</label>
            <div className="relative">
              <NumericDraftInput
                value={goals.monthlyContributionPLN * 12}
                min={0}
                fallbackOnEmpty={0}
                onValueChange={handleAnnualChange}
                ariaLabel="Dopłata Roczna (PLN)"
                className="w-full px-3 py-1.5 pr-8 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 font-mono text-xs text-right font-bold focus:border-cyan-500 focus:outline-hidden"
              />
              <span className="absolute right-2.5 top-1.5 text-xs text-slate-500 font-mono">zł</span>
            </div>
          </div>
        </div>
      </ExplainedTile>

      {/* RĘCZNE DODAWANIE NOWYCH PROGÓW: STAN KASY LUB PROGI ZYSKÓW */}
      {isEditingMilestones && (
        <div className="p-4 sm:p-5 rounded-xl bg-slate-950 border border-cyan-500/40 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5 text-cyan-400" />
                Dodaj Nowy Własny Próg Finansowy (Stan Kasy lub Zysk)
              </h3>
              <p className="text-[11px] text-slate-400">
                Możesz swobodnie dodawać progi całkowitej wartości portfela lub kwoty wygenerowanego czystego zysku
              </p>
            </div>
          </div>

          <form onSubmit={handleAddMilestone} className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs items-end">
            {/* Type selector */}
            <div className="sm:col-span-3 space-y-1">
              <label className="text-slate-400">Typ Progu</label>
              <select
                value={newMilestoneType}
                onChange={(e) => setNewMilestoneType(e.target.value as MilestoneType)}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white font-semibold cursor-pointer"
              >
                <option value="capital">🏦 Stan Kasy (Wartość)</option>
                <option value="profit">📈 Próg Zysku (Czysty zysk)</option>
              </select>
            </div>

            {/* Name */}
            <div className="sm:col-span-4 space-y-1">
              <label className="text-slate-400">Nazwa Progu</label>
              <input
                type="text"
                required
                placeholder={
                  newMilestoneType === 'profit'
                    ? 'np. Pierwsze 20 tys. czystego zysku'
                    : 'np. Moje 150 tysięcy, Wkład na mieszkanie'
                }
                value={newMilestoneName}
                onChange={(e) => setNewMilestoneName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white focus:border-cyan-500 focus:outline-hidden"
              />
            </div>

            {/* Target Amount */}
            <div className="sm:col-span-3 space-y-1">
              <label className="text-slate-400">
                Wysokość Progu (PLN)
              </label>
              <input
                type="text"
                inputMode="decimal"
                required
                placeholder={newMilestoneType === 'profit' ? '20000' : '150000'}
                value={newMilestoneAmount}
                onChange={(e) => {
                  if (/^[0-9.,\s]*$/.test(e.target.value)) {
                    setNewMilestoneAmount(e.target.value);
                  }
                }}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono text-right font-bold focus:border-cyan-500 focus:outline-hidden"
              />
            </div>

            {/* Submit button */}
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="w-full py-2 px-3 rounded-lg bg-cyan-400 text-slate-950 font-bold hover:bg-cyan-300 transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-cyan-500/20"
              >
                <Plus className="w-4 h-4" />
                <span>Zapisz próg</span>
              </button>
            </div>
          </form>

          {/* List of existing milestones with Delete action */}
          <div className="pt-2 border-t border-slate-800 space-y-2">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
              Zarządzaj zapisanymi progami (kliknij kosz, aby usunąć):
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {milestonesList.map((m) => (
                <div
                  key={m.id}
                  className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between text-xs"
                >
                  <div className="space-y-0.5 truncate pr-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`px-1.5 py-0.2 rounded text-[9px] font-mono font-bold uppercase ${
                          m.type === 'profit'
                            ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                            : 'bg-cyan-950 text-cyan-300 border border-cyan-800'
                        }`}
                      >
                        {m.type === 'profit' ? 'Zysk' : 'Kapitał'}
                      </span>
                      <span className="font-semibold text-white truncate">{m.name}</span>
                    </div>
                    <div className="font-mono text-slate-300 font-bold">
                      {formatPLN(m.targetAmount, false)}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteMilestone(m.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-400 rounded hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                    title="Usuń ten próg"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* THE PROGRESS BAR (Capital Scale) */}
      <div className="space-y-4 pt-1">
        <div className="relative py-2">
          {/* Base Track */}
          <div className="h-3 w-full bg-slate-800 rounded-full overflow-hidden relative">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-400 rounded-full transition-all duration-700"
              style={{ width: `${currentOverallProgressPercent}%` }}
            />
          </div>

          {/* Markers along the track */}
          <div className="relative w-full h-8 mt-1">
            {capitalMilestones.map((m) => {
              const posPercent = Math.min(98, Math.max(2, (m.targetAmount / maxTarget) * 100));
              return (
                <div
                  key={m.id}
                  className="absolute top-0 transform -translate-x-1/2 flex flex-col items-center"
                  style={{ left: `${posPercent}%` }}
                >
                  <div
                    className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center transition-all ${
                      m.isAchieved
                        ? 'bg-emerald-500 border-emerald-300 text-slate-950 scale-110'
                        : currentCapital >= m.targetAmount * 0.75
                        ? 'bg-cyan-500 border-cyan-200 animate-pulse'
                        : 'bg-slate-900 border-slate-600'
                    }`}
                  >
                    {m.isAchieved && <span className="text-[8px] font-bold">✓</span>}
                  </div>
                  <span className="text-[9px] font-mono font-bold mt-1 text-slate-400 whitespace-nowrap">
                    {formatPLN(m.targetAmount, false)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Milestone Cards Matrix (Grid of goals with exact dates & forecast) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 pt-2">
          {displayedForecasts.map((m) => {
            const isProfit = m.type === 'profit';

            return (
              <ExplainedTile
                key={m.id}
                title={`Próg: ${m.name}`}
                purpose={
                  isProfit
                    ? 'Kamień milowy mierzący łączny czysty zysk wypracowany przez Twoje inwestycje.'
                    : 'Kamień milowy mierzący łączną wartość całego portfela (kapitał + zysk).'
                }
                formula={
                  isProfit
                    ? 'Aktualny Zysk Netto / Kwota Progu. Czas wyliczany z przyrostu kapitału przy stopie ważonej portfela.'
                    : 'Aktualny Portfel / Kwota Progu. Prognoza daty symuluje miesięczne dopłaty oraz procent składany wg wagi ETF/Obligacje.'
                }
                className={`p-3.5 rounded-xl border transition-all ${
                  m.isAchieved
                    ? 'bg-emerald-950/40 border-emerald-500/50'
                    : isProfit
                    ? 'bg-emerald-950/20 border-emerald-500/30'
                    : 'bg-slate-950/60 border-slate-800'
                }`}
              >
                {/* Header */}
                <div className="flex items-center justify-between gap-1 mb-1.5">
                  <div className="flex items-center gap-1.5 truncate">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold font-mono uppercase ${
                        isProfit
                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                          : 'bg-cyan-950 text-cyan-300 border border-cyan-700'
                      }`}
                    >
                      {isProfit ? 'Zysk' : 'Kapitał'}
                    </span>
                    <span className="text-xs font-bold text-white truncate">{m.name}</span>
                  </div>

                  {m.isAchieved ? (
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-400 flex items-center gap-1 shrink-0">
                      <CheckCircle2 className="w-3 h-3" />
                      Zrealizowany
                    </span>
                  ) : (
                    <span className={`text-[10px] font-mono font-bold shrink-0 ${isProfit ? 'text-emerald-400' : 'text-cyan-400'}`}>
                      {safeFixed(m.progressPercent, 0)}%
                    </span>
                  )}
                </div>

                {/* Target Amount */}
                <div className="text-base font-bold font-mono tabular-nums text-white">
                  {formatPLN(m.targetAmount, false)}
                </div>

                {/* Progress bar */}
                <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden my-2">
                  <div
                    className={`h-full rounded-full transition-all ${
                      m.isAchieved
                        ? 'bg-emerald-400'
                        : isProfit
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                        : 'bg-gradient-to-r from-cyan-500 to-indigo-500'
                    }`}
                    style={{ width: `${m.progressPercent}%` }}
                  />
                </div>

                {/* Details */}
                <div className="space-y-1 text-[11px] font-mono">
                  <div className="text-slate-400 flex items-center justify-between">
                    <span className="text-slate-500">Obecnie:</span>
                    <strong className="text-white">{formatPLN(m.currentActual, false)}</strong>
                  </div>

                  {m.isAchieved ? (
                    <div className="text-emerald-400 flex items-center gap-1 pt-0.5">
                      <span>✓ Próg osiągnięty!</span>
                    </div>
                  ) : (
                    <>
                      <div className="text-slate-300 flex items-center justify-between">
                        <span className="text-slate-500">Przewidywana data:</span>
                        <strong className="text-cyan-300 font-semibold">{m.projectedDateText}</strong>
                      </div>
                      <div className="text-slate-400 flex items-center justify-between">
                        <span className="text-slate-500">Tempo:</span>
                        <span className="text-slate-200">{m.timeRemainingText}</span>
                      </div>
                      <div className="text-slate-400 flex items-center justify-between pt-0.5 border-t border-slate-800/80">
                        <span className="text-slate-500">Brakuje:</span>
                        <strong className="text-slate-200">{formatPLN(m.gapPLN, false)}</strong>
                      </div>
                    </>
                  )}
                </div>
              </ExplainedTile>
            );
          })}
        </div>
      </div>
    </div>
  );
};
