import React from 'react';
import { ShieldCheck, Calendar, Sliders, Plus } from 'lucide-react';
import { CurrencyRates, Transaction, UserGoals } from '../types/investment';
import {
  calculateAnnualTaxLimits,
  formatPLN,
  getTodayISODate,
  getUpcomingBondEvents,
  safeFixed,
} from '../utils/calculations';
import { ExplainedTile } from './TileHelp';

interface LimitsAndBondCalendarProps {
  transactions: Transaction[];
  goals: UserGoals;
  rates: CurrencyRates;
  onOpenSettings?: () => void;
  onAddBond?: () => void;
}

export const LimitsAndBondCalendar: React.FC<LimitsAndBondCalendarProps> = ({
  transactions,
  goals,
  rates,
  onOpenSettings,
  onAddBond,
}) => {
  const currentYear = new Date().getFullYear();
  const todayStr = getTodayISODate();
  const limits = calculateAnnualTaxLimits(transactions, goals, rates, currentYear);
  const bondEvents = getUpcomingBondEvents(transactions, goals.expectedInflationPercent, todayStr).slice(0, 6);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* 1. Annual IKE & IKZE Tax Limits */}
      <ExplainedTile
        title={`Limity Podatkowe IKE i IKZE (${limits.year})`}
        purpose="Monitoruje ile rocznego limitu wpłat IKE i IKZE już wykorzystałeś w tym roku kalendarzowym oraz ile wolnego miejsca zostało przed 31 grudnia."
        formula="Suma wpłat (transakcji IKE / IKZE) z bieżącego roku vs ustawiony limit roczny. Dla IKZE wyliczamy też orientacyjną ulgę PIT (12% lub 32%)."
      >
        <div className="h-full p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-950/80 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">
                  Limity Podatkowe IKE &amp; IKZE ({limits.year})
                </h3>
                <p className="text-xs text-slate-400">
                  Wykorzystanie tarczy 0% Belki i ulgi PIT w tym roku
                </p>
              </div>
            </div>
            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="px-2.5 py-1 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[11px] font-medium text-slate-300 flex items-center gap-1 cursor-pointer transition-colors"
                title="Zmień roczne limity IKE / IKZE w ustawieniach"
              >
                <Sliders className="w-3 h-3" />
                <span>Limity</span>
              </button>
            )}
          </div>

          <div className="space-y-3 text-xs">
            {/* IKE Progress */}
            <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-emerald-400">
                  IKE · 0% podatku Belki
                </span>
                <span className="font-mono tabular-nums text-slate-300">
                  <strong className="text-white">{formatPLN(limits.ike.usedPLN, false)}</strong>
                  <span className="text-slate-500"> / {formatPLN(limits.ike.limitPLN, false)}</span>
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{ width: `${Math.min(100, limits.ike.percentUsed)}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                <span>Wykorzystano: {safeFixed(limits.ike.percentUsed, 1)}%</span>
                <span>
                  Wolne miejsce:{' '}
                  <strong className="text-emerald-300">{formatPLN(limits.ike.remainingPLN, false)}</strong>
                </span>
              </div>
            </div>

            {/* IKZE Progress */}
            <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sky-400">
                  IKZE · Odliczenie od PIT
                </span>
                <span className="font-mono tabular-nums text-slate-300">
                  <strong className="text-white">{formatPLN(limits.ikze.usedPLN, false)}</strong>
                  <span className="text-slate-500"> / {formatPLN(limits.ikze.limitPLN, false)}</span>
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-sky-500 transition-all"
                  style={{ width: `${Math.min(100, limits.ikze.percentUsed)}%` }}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
                <span>
                  Wolne miejsce:{' '}
                  <strong className="text-sky-300">{formatPLN(limits.ikze.remainingPLN, false)}</strong>
                </span>
                <span>
                  Ulga PIT:{' '}
                  <strong className="text-slate-200">
                    {formatPLN(limits.ikzePit12SavingPLN, false)}
                  </strong>{' '}
                  <span className="text-slate-500">(12%)</span> ·{' '}
                  <strong className="text-slate-200">
                    {formatPLN(limits.ikzePit32SavingPLN, false)}
                  </strong>{' '}
                  <span className="text-slate-500">(32%)</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </ExplainedTile>

      {/* 2. Upcoming Bond Events Calendar */}
      <ExplainedTile
        title="Kalendarz Obligacji i Wykupów"
        purpose="Lista najbliższych rocznic obligacji (zmiana oprocentowania na inflacja + marża), wypłat kuponów oraz terminów wykupu."
        formula="Oblicza na podstawie daty zakupu i długości serii każdą kolejną rocznicę lub wykup posortowane od najbliższego terminu."
      >
        <div className="h-full p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-cyan-950/80 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0">
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">
                  Kalendarz Zdarzeń Obligacji
                </h3>
                <p className="text-xs text-slate-400">
                  Nadchodzące rocznice oprocentowania, kupony i wykupy
                </p>
              </div>
            </div>
            {onAddBond && (
              <button
                type="button"
                onClick={onAddBond}
                className="px-2.5 py-1 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[11px] font-medium text-emerald-300 flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Plus className="w-3 h-3" />
                <span>Dodaj obligację</span>
              </button>
            )}
          </div>

          {bondEvents.length === 0 ? (
            <div className="p-6 rounded-xl bg-slate-950/60 border border-slate-800/80 text-center space-y-2">
              <p className="text-xs text-slate-400">
                Brak aktywnych obligacji skarbowych (np. EDO, COI, ROD, TOS) w portfelu.
              </p>
              {onAddBond && (
                <button
                  type="button"
                  onClick={onAddBond}
                  className="px-3 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-bold cursor-pointer transition-colors"
                >
                  Dodaj obligację skarbową
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-800/80 rounded-xl bg-slate-950/60 border border-slate-800 overflow-hidden">
              {bondEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs hover:bg-slate-900/60 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 font-mono">
                      <span className="font-bold text-white">{ev.ticker}</span>
                      <span className="text-[11px] text-slate-400">{ev.eventDate}</span>
                    </div>
                    <p className="text-[11px] text-slate-400 truncate">
                      {ev.eventLabel} · {formatPLN(ev.nominalPLN, false)} ({safeFixed(ev.currentRatePercent, 2)}%)
                    </p>
                  </div>
                  <span
                    className={`font-mono tabular-nums text-[11px] font-semibold shrink-0 ${
                      ev.daysRemaining <= 30
                        ? 'text-amber-300'
                        : ev.eventType === 'maturity'
                        ? 'text-cyan-300'
                        : 'text-emerald-400'
                    }`}
                  >
                    {ev.daysRemaining === 0 ? 'Dziś' : `za ${ev.daysRemaining} dni`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </ExplainedTile>
    </div>
  );
};
