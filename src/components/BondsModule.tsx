import React, { useState } from 'react';
import {
  Shield,
  Plus,
  TrendingUp,
  Info,
  Calendar,
  Layers,
  Percent,
  Sliders,
  Trash2,
  Edit2,
  AlertCircle,
  HelpCircle,
} from 'lucide-react';
import { BondCalculationResult, Transaction, UserGoals } from '../types/investment';
import {
  calculateBondValues,
  formatPLN,
  getTodayISODate,
  getUpcomingBondEvents,
  safeFixed,
} from '../utils/calculations';
import { ExplainedTile } from './TileHelp';

interface BondsModuleProps {
  transactions: Transaction[];
  goals: UserGoals;
  onOpenNewBond: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
  onUpdateInflation: (rate: number) => void;
}

export const BondsModule: React.FC<BondsModuleProps> = ({
  transactions,
  goals,
  onOpenNewBond,
  onEditTransaction,
  onDeleteTransaction,
  onUpdateInflation,
}) => {
  const [selectedBondDetails, setSelectedBondDetails] = useState<string | null>(null);

  const bondTransactions = transactions.filter((t) => t.type === 'bond' && t.bondDetails);

  const todayISO = getTodayISODate();

  // Compute calculated metrics for each bond
  const calculatedBonds = bondTransactions.map((tx) => {
    const calc = calculateBondValues(
      tx.bondDetails!,
      tx.quantity,
      tx.date,
      goals.expectedInflationPercent,
      todayISO,
      tx.accountType
    );
    return {
      tx,
      calc,
    };
  });

  const upcomingEvents = getUpcomingBondEvents(
    bondTransactions,
    goals.expectedInflationPercent,
    todayISO
  ).slice(0, 6);

  const totalBondInvested = calculatedBonds.reduce((acc, b) => acc + b.calc.nominalInvested, 0);
  const totalBondValueGross = calculatedBonds.reduce((acc, b) => acc + b.calc.currentValueGross, 0);
  const totalBondValueNet = calculatedBonds.reduce((acc, b) => acc + b.calc.currentValueNet, 0);
  const totalAccruedNet = calculatedBonds.reduce((acc, b) => acc + b.calc.accruedInterestNet, 0);

  return (
    <div className="space-y-6">
      {/* Top Banner: Bonds Overview & Inflation Controller */}
      <div className="p-5 sm:p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-950/80 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white tracking-tight">
                Polskie Detaliczne Obligacje Skarbowe
              </h1>
              <p className="text-xs text-slate-400">
                Serie antyinflacyjne (EDO, ROD, ROS, COI) oraz stałe i zmienne (TOS, ROR, OTS)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onOpenNewBond}
              className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-all shadow-sm shadow-emerald-500/20 cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Dodaj serię obligacji (np. ROD / EDO)</span>
            </button>
          </div>
        </div>

        {/* Inflation Sensitivity Controller */}
        <ExplainedTile
          title="Symulator Inflacji GUS (CPI)"
          purpose="Pozwala sprawdzić, ile będą zarabiać Twoje obligacje indeksowane inflacją (EDO, ROD, ROS, COI) w 2. i kolejnych latach."
          formula="Oprocentowanie w roku 2+ = Wskaźnik inflacji GUS + Marża zapisana w liście emisyjnym obligacji."
        >
          <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                <span>Wskaźnik Inflacji GUS (CPI) do Kalkulacji Kolejnych Lat:</span>
                <span className="font-mono tabular-nums text-emerald-400 text-sm font-bold">
                  {safeFixed(goals.expectedInflationPercent, 1)}%
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                W obligacjach EDO, ROD, ROS i COI oprocentowanie od 2. roku wynosi: <strong className="text-slate-200">marża + wskaźnik inflacji GUS</strong>. Zmiana suwaka natychmiast przelicza wycenę portfela.
              </p>
            </div>

            <div className="flex items-center gap-3 w-full sm:w-72 pr-4">
              <input
                type="range"
                min="2.0"
                max="8.0"
                step="0.1"
                value={goals.expectedInflationPercent}
                onChange={(e) => onUpdateInflation(Number(e.target.value))}
                className="w-full accent-emerald-400 cursor-pointer"
              />
              <span className="text-xs font-mono font-bold text-white w-12 text-right">
                {safeFixed(goals.expectedInflationPercent, 1)}%
              </span>
            </div>
          </div>
        </ExplainedTile>

        {/* Summary Badges */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <ExplainedTile
            title="Zainwestowano w Obligacje"
            purpose="Łączny nominał zakupionych obligacji skarbowych (każda sztuka ma wartość nominalną 100 zł)."
            formula="Suma (Liczba obligacji × 100 zł nominału) dla wszystkich aktywnych transz."
          >
            <div className="p-3 rounded-lg bg-slate-950/50 border border-slate-800/80">
              <span className="text-[11px] text-slate-400 uppercase font-mono">Zainwestowano</span>
              <div className="text-lg font-bold font-mono tabular-nums text-white mt-0.5">
                {formatPLN(totalBondInvested, false)}
              </div>
            </div>
          </ExplainedTile>

          <ExplainedTile
            title="Wycena Brutto Obligacji"
            purpose="Nominał powiększony o wszystkie odsetki naliczone do dnia dzisiejszego przed opodatkowaniem."
            formula="Nominał + Narosłe odsetki brutto (z kapitalizacją roczną dla EDO/ROD/TOS)."
          >
            <div className="p-3 rounded-lg bg-slate-950/50 border border-slate-800/80">
              <span className="text-[11px] text-slate-400 uppercase font-mono">Wycena Brutto</span>
              <div className="text-lg font-bold font-mono tabular-nums text-emerald-400 mt-0.5">
                {formatPLN(totalBondValueGross, false)}
              </div>
            </div>
          </ExplainedTile>

          <ExplainedTile
            title="Wycena Netto Obligacji"
            purpose="Wartość obligacji „na rękę” po potrąceniu 19% podatku Belki (lub 0% dla konta IKE/IKZE)."
            formula="Nominał + (Narosłe odsetki brutto × 0,81 lub × 1,00 dla IKE/IKZE)."
          >
            <div className="p-3 rounded-lg bg-slate-950/50 border border-slate-800/80">
              <span className="text-[11px] text-slate-400 uppercase font-mono">Wycena Netto (Belka 19%)</span>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-200 mt-0.5">
                {formatPLN(totalBondValueNet, false)}
              </div>
            </div>
          </ExplainedTile>

          <ExplainedTile
            title="Narosłe Odsetki Netto"
            purpose="Czysty zysk odsetkowy naliczony od dnia zakupu każdej transzy obligacji."
            formula="Wycena Netto − Zainwestowany nominał (uwzględnia procent składany i okres trwania)."
          >
            <div className="p-3 rounded-lg bg-slate-950/50 border border-slate-800/80">
              <span className="text-[11px] text-slate-400 uppercase font-mono">Narosłe Odsetki Netto</span>
              <div className="text-lg font-bold font-mono tabular-nums text-cyan-400 mt-0.5">
                +{formatPLN(totalAccruedNet, false)}
              </div>
            </div>
          </ExplainedTile>
        </div>
      </div>

      {/* Upcoming Bond Calendar Events */}
      {upcomingEvents.length > 0 && (
        <div className="p-4 sm:p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-cyan-400" />
              <span>Najbliższe Terminy Odsetkowe i Wykupy Obligacji</span>
            </h2>
            <span className="text-[11px] font-mono text-slate-400">
              Wg dat zakupu
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {upcomingEvents.map((ev) => (
              <div
                key={ev.id}
                className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-mono font-bold text-white flex items-center gap-1.5">
                    <span>{ev.ticker}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                      {ev.series}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 truncate mt-0.5">{ev.eventLabel}</div>
                </div>
                <div className="text-right font-mono shrink-0">
                  <div className="text-emerald-400 font-bold">{ev.eventDate}</div>
                  <div className="text-[10px] text-slate-400">
                    {ev.daysRemaining === 0 ? 'Dziś' : `za ${ev.daysRemaining} dni`}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bond Holdings Table */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Posiadane Transze Obligacji Skarbowych</h2>
          <span className="text-xs font-mono text-slate-400">
            Liczba transz: {calculatedBonds.length}
          </span>
        </div>

        {calculatedBonds.length === 0 ? (
          <div key="bonds-empty-state" className="p-8 text-center space-y-3">
            <p className="text-sm text-slate-400">Brak zarejestrowanych obligacji skarbowych.</p>
            <button
              type="button"
              onClick={onOpenNewBond}
              className="px-4 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 rounded-lg hover:bg-emerald-300 transition-colors cursor-pointer"
            >
              Dodaj pierwszą obligację (np. EDO lub COI)
            </button>
          </div>
        ) : (
          <div key="bonds-table-state" className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-950/80 text-slate-400 font-mono uppercase text-[11px] border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4">Seria & Kod</th>
                  <th className="py-3 px-3">Data Zakupu / Wykupu</th>
                  <th className="py-3 px-3 text-right">Liczba Sztuk</th>
                  <th className="py-3 px-3 text-right">Nominał</th>
                  <th className="py-3 px-3 text-center">Bieżący %</th>
                  <th className="py-3 px-3 text-right">Odsetki Narosłe</th>
                  <th className="py-3 px-3 text-right text-emerald-400">Wycena Netto</th>
                  <th className="py-3 px-3 text-right">Przedwczesny Wykup</th>
                  <th className="py-3 px-3 text-center">Akcje</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                {calculatedBonds.map(({ tx, calc }) => {
                  const b = tx.bondDetails!;
                  const isEdo = b.series === 'EDO';
                  const isCoi = b.series === 'COI';

                  return (
                    <tr key={tx.id} className="hover:bg-slate-800/40 transition-colors">
                      {/* Series / Code */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wide ${
                              isEdo
                                ? 'bg-emerald-950 border border-emerald-500/40 text-emerald-300'
                                : isCoi
                                ? 'bg-cyan-950 border border-cyan-500/40 text-cyan-300'
                                : 'bg-slate-800 border border-slate-700 text-slate-300'
                            }`}
                          >
                            {b.series}
                          </span>
                          <div>
                            <div className="font-bold text-white flex items-center gap-1.5">
                              <span>{tx.ticker}</span>
                              <span
                                className={`px-1.5 py-0.2 rounded text-[9px] font-bold font-mono ${
                                  (tx.accountType || 'STANDARD') === 'IKE'
                                    ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/50'
                                    : (tx.accountType || 'STANDARD') === 'IKZE'
                                    ? 'bg-sky-950 text-sky-300 border border-sky-500/50'
                                    : 'bg-slate-800 text-slate-300 border border-slate-700'
                                }`}
                                title={
                                  (tx.accountType || 'STANDARD') === 'IKE'
                                    ? 'Rachunek IKE-Obligacje (0% podatku Belki)'
                                    : (tx.accountType || 'STANDARD') === 'IKZE'
                                    ? 'Rachunek IKZE (Ulga w PIT)'
                                    : 'Rejestr standardowy'
                                }
                              >
                                {tx.accountType || 'STANDARD'}
                                {(tx.accountType || 'STANDARD') === 'IKE' && ' · 0% Belka'}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-400 font-sans">
                              {b.capitalization ? 'Kapitalizacja roczna' : 'Coroczna wypłata kuponu'}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Dates */}
                      <td className="py-3 px-3 text-slate-300">
                        <div>{tx.date}</div>
                        <div className="text-[10px] text-slate-500">Wykup: {calc.maturityDate}</div>
                      </td>

                      {/* Quantity */}
                      <td className="py-3 px-3 text-right text-slate-200 font-semibold">
                        {tx.quantity} szt.
                      </td>

                      {/* Nominal */}
                      <td className="py-3 px-3 text-right text-slate-200">
                        {formatPLN(calc.nominalInvested, false)}
                      </td>

                      {/* Current Rate */}
                      <td className="py-3 px-3 text-center">
                        <span className="font-bold text-emerald-400">
                          {safeFixed(calc.currentInterestRate, 2)}%
                        </span>
                        <div className="text-[10px] text-slate-500 font-sans">
                          Rok {calc.currentYear}/{b.durationYears}
                        </div>
                      </td>

                      {/* Accrued Interest */}
                      <td className="py-3 px-3 text-right">
                        <div className="text-cyan-400 font-semibold">
                          +{formatPLN(calc.accruedInterestNet)}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          brutto: +{formatPLN(calc.accruedInterestGross)}
                        </div>
                      </td>

                      {/* Net Current Value */}
                      <td className="py-3 px-3 text-right font-bold text-white">
                        {formatPLN(calc.currentValueNet)}
                      </td>

                      {/* Early Redemption Value */}
                      <td className="py-3 px-3 text-right text-slate-300">
                        <div title={`Po potrąceniu opłaty ${safeFixed(b.earlyRedemptionFee, 2)} zł/szt. i podatku Belki`}>
                          {formatPLN(calc.earlyRedemptionValue)}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          opłata: -{formatPLN(Math.min(tx.quantity * b.earlyRedemptionFee, calc.accruedInterestGross))}
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-3 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onEditTransaction(tx);
                            }}
                            className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition-colors cursor-pointer"
                            title="Edytuj"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteTransaction(tx.id);
                            }}
                            className="p-1 text-slate-400 hover:text-rose-400 rounded hover:bg-slate-800 transition-colors cursor-pointer"
                            title="Usuń"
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
        )}
      </div>

      {/* Polish Treasury Bonds Mechanics Explainer */}
      <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-cyan-400" />
          Jak działają polskie detaliczne obligacje skarbowe?
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-300">
          <ExplainedTile
            title="Obligacje EDO (10-letnie)"
            purpose="Długoterminowa ochrona kapitału przed inflacją z automatyczną kapitalizacją odsetek."
            formula="Rok 1: stała stopa · Lata 2–10: Inflacja GUS + marża · Podatek Belki odroczony do wykupu."
          >
            <div className="h-full p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1.5">
              <div className="font-bold text-emerald-400 text-sm">EDO (10-letnie emerytalne)</div>
              <p className="text-slate-400 leading-relaxed">
                Najlepszy filar długoterminowy. W 1. roku stałe oprocentowanie (np. 6.80%). Od 2. roku: <strong className="text-slate-200">inflacja GUS + marża 2.00%</strong>.
              </p>
              <p className="text-slate-400 leading-relaxed">
                <strong className="text-slate-200">Magia procentu składanego:</strong> Odsetki są corocznie kapitalizowane (dopisane do nominału i procentują dalej). Podatek Belki (19%) pobierany jest dopiero na samym końcu przy wykupie!
              </p>
            </div>
          </ExplainedTile>

          <ExplainedTile
            title="Obligacje COI (4-letnie)"
            purpose="Średnioterminowa ochrona antyinflacyjna z coroczną wypłatą gotówki (kuponu)."
            formula="Rok 1: stała stopa · Lata 2–4: Inflacja GUS + marża · Odsetki wypłacane co roku (nie kapitalizują się)."
          >
            <div className="h-full p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1.5">
              <div className="font-bold text-cyan-400 text-sm">COI (4-letnie indeksowane)</div>
              <p className="text-slate-400 leading-relaxed">
                Horyzont średnioterminowy. W 1. roku stałe (np. 6.55%), od 2. roku: <strong className="text-slate-200">inflacja GUS + marża 1.25%</strong>.
              </p>
              <p className="text-slate-400 leading-relaxed">
                <strong className="text-slate-200">Pasywny cashflow:</strong> Kupon odsetkowy jest co roku wypłacany na rachunek pieniężny (po odcięciu Belki), a nominał 100 zł pozostaje niezmieniony do końca 4. roku.
              </p>
            </div>
          </ExplainedTile>

          <ExplainedTile
            title="Obligacje TOS / ROR / DOR"
            purpose="Krótsze obligacje o stałym oprocentowaniu (TOS) lub zależnym od stopy NBP (ROR/DOR)."
            formula="TOS: stały % przez 3 lata z kapitalizacją · ROR/DOR: Stopa ref. NBP + marża co miesiąc."
          >
            <div className="h-full p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1.5">
              <div className="font-bold text-indigo-400 text-sm">TOS & ROR / DOR</div>
              <p className="text-slate-400 leading-relaxed">
                <strong className="text-slate-200">TOS (3-letnie):</strong> Stałe oprocentowanie gwarantowane na 3 lata z coroczną kapitalizacją.
              </p>
              <p className="text-slate-400 leading-relaxed">
                <strong className="text-slate-200">ROR (1-roczne) / DOR (2-letnie):</strong> Oparte na stopie referencyjnej NBP z miesięczną wypłatą odsetek. Idealne na poduszkę finansową.
              </p>
            </div>
          </ExplainedTile>
        </div>
      </div>
    </div>
  );
};
