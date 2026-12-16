import React, { useState } from 'react';
import {
  Layers,
  Plus,
  Edit2,
  Trash2,
  Globe,
  Camera,
  Shield,
  Sparkles,
  Scale,
  RefreshCw,
} from 'lucide-react';
import { CurrencyRates, Transaction, UserGoals } from '../types/investment';
import { calculateETFValues, formatPercent, formatPLN, safeFixed, safeNum } from '../utils/calculations';
import { NumericDraftInput, parsePolishNumber } from './NumericDraftInput';
import { ExplainedTile } from './TileHelp';
import { XtbCalibrationPanel } from './XtbCalibrationPanel';
import { AccumulatedDividendsView } from './AccumulatedDividendsView';
import { ETFPriceBreakdownPanel } from './ETFPriceBreakdownPanel';

interface ETFModuleProps {
  transactions: Transaction[];
  rates: CurrencyRates;
  goals: UserGoals;
  onUpdateGoals: (partial: Partial<UserGoals>) => void;
  onOpenNewETF: () => void;
  onOpenScreenshotScanner?: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
  onUpdateETFPrice: (id: string, newPrice: number) => void;
  onUpdateRates: (rates: CurrencyRates) => void;
  onRefreshMarketData?: () => void;
  isRefreshingMarket?: boolean;
}

export const ETFModule: React.FC<ETFModuleProps> = ({
  transactions,
  rates,
  goals,
  onUpdateGoals,
  onOpenNewETF,
  onOpenScreenshotScanner,
  onEditTransaction,
  onDeleteTransaction,
  onUpdateETFPrice,
  onUpdateRates,
  onRefreshMarketData,
  isRefreshingMarket,
}) => {
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [tempPrice, setTempPrice] = useState<string>('');
  const [showCalibrator, setShowCalibrator] = useState<boolean>(false);

  const fxFeePct = safeNum(goals.xtbFxFeePercent, 0);
  const valuationOffsetPLN = safeNum(goals.xtbValuationOffsetPLN, 0);
  const fxConfig = { fxFeePercent: fxFeePct, valuationOffsetPLN };

  const etfTransactions = transactions.filter((t) => t.type === 'etf');

  const calculatedETFs = etfTransactions.map((tx) => ({
    tx,
    calc: calculateETFValues(tx, rates, fxConfig),
  }));

  const totalETFInvested = calculatedETFs.reduce((acc, e) => acc + e.calc.nominalInvestedPLN, 0);
  const totalETFRawMarket = calculatedETFs.reduce((acc, e) => acc + e.calc.currentValuePLN, 0);
  const totalETFCurrentValue =
    etfTransactions.length > 0 ? Math.max(0, totalETFRawMarket + valuationOffsetPLN) : 0;
  const totalETFGain = totalETFCurrentValue - totalETFInvested;
  const totalETFGainPercent = totalETFInvested > 0 ? (totalETFGain / totalETFInvested) * 100 : 0;
  const rawNetSum = calculatedETFs.reduce((acc, e) => acc + e.calc.profitNetPLN, 0);
  const hasOnlyTaxSheltered =
    etfTransactions.length > 0 &&
    etfTransactions.every((t) => t.accountType === 'IKE' || t.accountType === 'IKZE');
  const totalETFGainNet =
    etfTransactions.length > 0
      ? rawNetSum + (hasOnlyTaxSheltered ? valuationOffsetPLN : valuationOffsetPLN * 0.81)
      : 0;

  const fxActiveNote =
    fxFeePct > 0 || valuationOffsetPLN !== 0
      ? `Aktywny punkt XTB: ${fxFeePct > 0 ? `prowizja FX -${safeFixed(fxFeePct, 3)}%` : ''}${
          fxFeePct > 0 && valuationOffsetPLN !== 0 ? ' · ' : ''
        }${
          valuationOffsetPLN !== 0
            ? `korekta ${valuationOffsetPLN >= 0 ? '+' : ''}${formatPLN(valuationOffsetPLN)}`
            : ''
        }`
      : undefined;

  const handleStartEditPrice = (tx: Transaction) => {
    setEditingPriceId(tx.id);
    const currPrice = tx.etfDetails?.currentPrice ?? tx.purchasePrice ?? 0;
    setTempPrice(String(currPrice));
  };

  const handleSavePrice = (id: string) => {
    const p = parsePolishNumber(tempPrice);
    if (p !== null && p > 0) {
      onUpdateETFPrice(id, p);
    }
    setEditingPriceId(null);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="p-5 sm:p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-950/80 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white tracking-tight">
                Globalne Fundusze ETF (Giełda)
              </h1>
              <p className="text-xs text-slate-400">
                Filar wzrostowy: rynki akcji światowych, S&P 500, MSCI World oraz GPW
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setShowCalibrator((prev) => !prev)}
              className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                showCalibrator || fxFeePct > 0 || valuationOffsetPLN !== 0
                  ? 'bg-amber-950/80 border-amber-500/50 text-amber-200 hover:bg-amber-900/60'
                  : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
              }`}
              title="Ustaw stałą prowizję przewalutowania XTB lub wyrównaj różnicę w PLN"
            >
              <Scale className="w-3.5 h-3.5 text-amber-400" />
              <span>
                {fxFeePct > 0 || valuationOffsetPLN !== 0
                  ? `Punkt XTB (${safeFixed(fxFeePct, 2)}% / ${valuationOffsetPLN >= 0 ? '+' : ''}${safeFixed(valuationOffsetPLN, 2)} zł)`
                  : 'Punkt odniesienia XTB'}
              </span>
            </button>

            {onOpenScreenshotScanner && (
              <button
                type="button"
                onClick={onOpenScreenshotScanner}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-cyan-300 bg-cyan-950/80 border border-cyan-700/60 hover:bg-cyan-900/60 rounded-lg transition-colors cursor-pointer"
                title="Wczytaj transakcje ze zrzutu ekranu XTB"
              >
                <Camera className="w-3.5 h-3.5 text-cyan-400" />
                <span>Zczytaj z XTB</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenNewETF}
              className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg transition-all shadow-sm shadow-cyan-500/20 cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Dodaj pozycję ETF</span>
            </button>
          </div>
        </div>

        {/* Currency Rates & Conversion Strip */}
        <ExplainedTile
          title="Aktualne Kursy Walutowe FX"
          purpose="Pozwala przeliczać wyceny funduszy notowanych w EUR, USD i GBP (np. LSE, XETRA) na polskie złote."
          formula="Wycena PLN pozycji = Ilość × Aktualna cena ETF × Kurs waluty × (1 − Prowizja FX %)."
          activeNote={fxActiveNote}
        >
          <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-2 text-slate-300">
              <Globe className="w-4 h-4 text-cyan-400" />
              <span>Aktualne kursy walutowe do przeliczeń:</span>
            </div>

            <div className="flex flex-wrap items-center gap-4 font-mono pr-4">
              <div className="flex items-center gap-1.5">
                <span className="text-slate-400">EUR/PLN:</span>
                <NumericDraftInput
                  value={rates.EUR}
                  min={0.01}
                  fallbackOnEmpty={4.28}
                  formatDecimals={4}
                  onValueChange={(val) => onUpdateRates({ ...rates, EUR: val })}
                  ariaLabel="Kurs EUR/PLN"
                  className="w-20 px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-200 text-right font-bold focus:border-cyan-500 focus:outline-hidden"
                />
                <span className="text-slate-500">zł</span>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-slate-400">USD/PLN:</span>
                <NumericDraftInput
                  value={rates.USD}
                  min={0.01}
                  fallbackOnEmpty={3.95}
                  formatDecimals={4}
                  onValueChange={(val) => onUpdateRates({ ...rates, USD: val })}
                  ariaLabel="Kurs USD/PLN"
                  className="w-20 px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-200 text-right font-bold focus:border-cyan-500 focus:outline-hidden"
                />
                <span className="text-slate-500">zł</span>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-emerald-400 font-bold">GBP/PLN:</span>
                <NumericDraftInput
                  value={rates.GBP || 5.2019}
                  min={0.01}
                  fallbackOnEmpty={5.2019}
                  formatDecimals={4}
                  onValueChange={(val) => onUpdateRates({ ...rates, GBP: val })}
                  ariaLabel="Kurs GBP/PLN"
                  className="w-20 px-1.5 py-0.5 rounded bg-slate-900 border border-emerald-500/50 text-emerald-300 text-right font-bold focus:border-emerald-400 focus:outline-hidden"
                />
                <span className="text-slate-500">zł</span>
              </div>

              {onRefreshMarketData && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRefreshMarketData();
                  }}
                  disabled={isRefreshingMarket}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-950/80 border border-cyan-500/50 text-cyan-300 hover:bg-cyan-900/60 disabled:opacity-60 font-sans font-semibold text-xs transition-colors cursor-pointer"
                  title="Pobierz aktualne ceny ETF-ów z giełdy oraz oficjalne kursy walut NBP"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 text-cyan-400 ${isRefreshingMarket ? 'animate-spin' : ''}`}
                  />
                  <span>{isRefreshingMarket ? 'Pobieram...' : 'Pobierz z giełdy i NBP'}</span>
                </button>
              )}
            </div>
          </div>
        </ExplainedTile>

        {/* Interactive XTB FX Commission & Reference Calibration Panel */}
        {showCalibrator && (
          <XtbCalibrationPanel
            transactions={transactions}
            rates={rates}
            goals={goals}
            onUpdateGoals={onUpdateGoals}
            onClose={() => setShowCalibrator(false)}
          />
        )}

        {/* Summary Badges */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <ExplainedTile
            title="Zainwestowano w ETF"
            purpose="Łączny koszt historycznego zakupu Twoich jednostek ETF po kursach z dnia zakupu."
            formula="Suma (ilość × cena zakupu × kurs FX zakupu + prowizje) dla wszystkich pozycji ETF."
          >
            <div className="p-3 rounded-lg bg-slate-950/50 border border-slate-800/80">
              <span className="text-[11px] text-slate-400 uppercase font-mono">Zainwestowano (PLN)</span>
              <div className="text-lg font-bold font-mono tabular-nums text-white mt-0.5">
                {formatPLN(totalETFInvested)}
              </div>
            </div>
          </ExplainedTile>

          <ExplainedTile
            title="Wycena Rynkowa ETF"
            purpose="Ile dziś warte są Twoje fundusze ETF po przeliczeniu na złotówki według aktualnych kursów."
            formula="Suma (ilość × aktualna cena × kurs FX) pomniejszona o ustawioną prowizję FX XTB i korektę."
            activeNote={fxActiveNote}
          >
            <div className="p-3 rounded-lg bg-slate-950/50 border border-slate-800/80">
              <span className="text-[11px] text-slate-400 uppercase font-mono">Wycena Rynkowa (PLN)</span>
              <div className="text-lg font-bold font-mono tabular-nums text-cyan-400 mt-0.5">
                {formatPLN(totalETFCurrentValue)}
              </div>
            </div>
          </ExplainedTile>

          <ExplainedTile
            title="Wynik Brutto ETF"
            purpose="Zysk lub strata przed podatkiem Belki — ten wynik porównujesz bezpośrednio z ekranem IKE w XTB."
            formula="Wycena Rynkowa (PLN) − Zainwestowano (PLN) oraz % zwrotu od wpłaconego kapitału."
            activeNote={fxActiveNote}
          >
            <div className="p-3 rounded-lg bg-slate-950/50 border border-slate-800/80">
              <span className="text-[11px] text-slate-400 uppercase font-mono">Wynik Brutto</span>
              <div
                className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${
                  totalETFGain >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {formatPLN(totalETFGain)} ({formatPercent(totalETFGainPercent)})
              </div>
            </div>
          </ExplainedTile>

          <ExplainedTile
            title="Zysk Netto ETF"
            purpose="Czysty zysk „na rękę” uwzględniający zwolnienie IKE/IKZE (0% Belki) lub 19% podatku na koncie zwykłym."
            formula={
              hasOnlyTaxSheltered
                ? 'Pozycje na IKE/IKZE: 0% podatku Belki (Zysk Netto = Wynik Brutto).'
                : 'Dla IKE/IKZE 0% podatku; dla konta zwykłego 19% podatku od zysku.'
            }
            activeNote={fxActiveNote}
          >
            <div className="p-3 rounded-lg bg-slate-950/50 border border-slate-800/80">
              <span className="text-[11px] text-slate-400 uppercase font-mono">
                {hasOnlyTaxSheltered ? 'Zysk Netto (IKE 0% Belki)' : 'Zysk Netto (po Belce)'}
              </span>
              <div
                className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${
                  totalETFGainNet >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {formatPLN(totalETFGainNet)}
              </div>
            </div>
          </ExplainedTile>
        </div>
      </div>

      {/* Detailed Multi-Purchase ETF Price Breakdown & Highest-Buy Target Scenario */}
      <ETFPriceBreakdownPanel
        transactions={transactions}
        rates={rates}
        fxConfig={fxConfig}
        onEditTransaction={onEditTransaction}
        onDeleteTransaction={onDeleteTransaction}
      />

      {/* ETF Positions Table */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Posiadane Pozycje ETF</h2>
          <span className="text-xs font-mono text-slate-400">
            Liczba pozycji: {calculatedETFs.length}
          </span>
        </div>

        {calculatedETFs.length === 0 ? (
          <div key="etf-empty-state" className="p-8 text-center space-y-3">
            <p className="text-sm text-slate-400">Brak zarejestrowanych funduszy ETF.</p>
            <button
              type="button"
              onClick={onOpenNewETF}
              className="px-4 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 rounded-lg hover:bg-cyan-300 transition-colors cursor-pointer"
            >
              Dodaj pierwszy ETF (np. VWCE lub CSPX)
            </button>
          </div>
        ) : (
          <div key="etf-table-state" className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-950/80 text-slate-400 font-mono uppercase text-[11px] border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4">Ticker & Nazwa</th>
                  <th className="py-3 px-3">Giełda & Waluta</th>
                  <th className="py-3 px-3 text-right">Liczba Jednostek</th>
                  <th className="py-3 px-3 text-right">Cena Zakupu</th>
                  <th className="py-3 px-3 text-right">Aktualna Cena</th>
                  <th className="py-3 px-3 text-right">Zainwestowano (PLN)</th>
                  <th className="py-3 px-3 text-right text-cyan-400">Wycena (PLN)</th>
                  <th className="py-3 px-3 text-right">Wynik (Netto)</th>
                  <th className="py-3 px-3 text-center">Akcje</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                {calculatedETFs.map(({ tx, calc }) => {
                  const isGain = calc.profitPLN >= 0;
                  const isEditing = editingPriceId === tx.id;
                  const currentPrice = tx.etfDetails?.currentPrice ?? tx.purchasePrice;

                  return (
                    <tr key={tx.id} className="hover:bg-slate-800/40 transition-colors">
                      {/* Ticker & Name */}
                      <td className="py-3 px-4">
                        <div className="font-bold text-white flex items-center gap-1.5 flex-wrap">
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
                                ? 'Rachunek IKE - 0% podatku Belki'
                                : (tx.accountType || 'STANDARD') === 'IKZE'
                                ? 'Rachunek IKZE - Ulga w PIT'
                                : 'Konto zwykłe'
                            }
                          >
                            {tx.accountType || 'STANDARD'}
                            {(tx.accountType || 'STANDARD') === 'IKE' && ' · 0% Belka'}
                          </span>
                          {(tx.source === 'xtb_scan' || tx.isLocked) && (
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-mono bg-cyan-950 text-cyan-300 border border-cyan-800/80 flex items-center gap-1" title="Wpis zaimportowany z XTB i zabezpieczony">
                              <Shield className="w-2.5 h-2.5 text-cyan-400" />
                              <span>Zapisany wpis XTB</span>
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 font-sans truncate max-w-xs">
                          {tx.name}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono flex items-center gap-1.5 flex-wrap">
                          <span>Kupiono: {tx.date}</span>
                          {tx.isDateEstimated && (
                            <span
                              className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded bg-cyan-950/80 text-cyan-300 border border-cyan-800 text-[9px] font-sans"
                              title={tx.estimatedDateReason || 'Data zakupu oszacowana na podstawie kursu giełdowego i kolejności w XTB'}
                            >
                              <Sparkles className="w-2.5 h-2.5 text-cyan-400" />
                              <span>Szac. z kursu</span>
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Exchange & Currency */}
                      <td className="py-3 px-3 text-slate-300">
                        <div>{tx.etfDetails?.exchange || 'GPW'}</div>
                        <span className="inline-block px-1.5 py-0.2 rounded bg-slate-800 text-[10px] font-bold text-slate-400">
                          {tx.currency} (kurs: {safeFixed(calc.exchangeRate, 2)})
                        </span>
                      </td>

                      {/* Quantity */}
                      <td className="py-3 px-3 text-right text-slate-200 font-semibold">
                        {tx.quantity} szt.
                      </td>

                      {/* Purchase Price */}
                      <td className="py-3 px-3 text-right text-slate-300">
                        {safeFixed(tx.purchasePrice, 2)} {tx.currency}
                      </td>

                      {/* Current Price (Editable) */}
                      <td className="py-3 px-3 text-right">
                        {isEditing ? (
                          <div className="flex items-center justify-end gap-1">
                            <input
                              type="text"
                              inputMode="decimal"
                              value={tempPrice}
                              onChange={(e) => {
                                if (/^[0-9.,\s]*$/.test(e.target.value)) {
                                  setTempPrice(e.target.value);
                                }
                              }}
                              className="w-20 px-1.5 py-0.5 rounded bg-slate-950 border border-cyan-500 text-white font-mono text-right text-xs focus:outline-hidden"
                              autoFocus
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSavePrice(tx.id);
                                if (e.key === 'Escape') setEditingPriceId(null);
                              }}
                            />
                            <button
                              type="button"
                              onClick={() => handleSavePrice(tx.id)}
                              className="px-1.5 py-0.5 rounded bg-cyan-500 text-slate-950 text-[10px] font-bold cursor-pointer"
                            >
                              OK
                            </button>
                          </div>
                        ) : (
                          <div
                            onClick={() => handleStartEditPrice(tx)}
                            className="cursor-pointer group flex items-center justify-end gap-1 text-slate-200 hover:text-cyan-400"
                            title="Kliknij, aby zmienić wycenę rynkową"
                          >
                            <span className="font-bold">{safeFixed(currentPrice, 2)} {tx.currency}</span>
                            <Edit2 className="w-3 h-3 text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                          </div>
                        )}
                      </td>

                      {/* Total Invested PLN */}
                      <td className="py-3 px-3 text-right text-slate-300">
                        {formatPLN(calc.nominalInvestedPLN, false)}
                      </td>

                      {/* Current Value PLN */}
                      <td className="py-3 px-3 text-right font-bold text-white">
                        {formatPLN(calc.currentValuePLN, false)}
                      </td>

                      {/* Profit PLN & % */}
                      <td className="py-3 px-3 text-right">
                        <div className={`font-bold ${isGain ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {formatPLN(calc.profitNetPLN, false)}
                        </div>
                        <div className={`text-[10px] ${isGain ? 'text-emerald-500' : 'text-rose-500'}`}>
                          {formatPercent(calc.profitPercent)}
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

      {/* Akumulowane Dywidendy ETF — Historia, Koniec Roku i Prognoza */}
      <AccumulatedDividendsView
        transactions={transactions}
        rates={rates}
        goals={goals}
        fxConfig={fxConfig}
        onUpdateGoals={onUpdateGoals}
        onOpenAddETF={onOpenNewETF}
      />
    </div>
  );
};
