import React, { useState, useEffect } from 'react';
import {
  X,
  Shield,
  Layers,
  Calendar,
  DollarSign,
  Tag,
  Check,
  Info,
  Trash2,
  Camera,
  AlertTriangle,
} from 'lucide-react';
import {
  AccountType,
  BondDetails,
  BondSeries,
  Currency,
  ETFDetails,
  Transaction,
  TransactionType,
} from '../types/investment';
import { BOND_PRESETS, POPULAR_ETFS } from '../data/defaultData';
import { formatPLN, getTodayISODate, safeNum } from '../utils/calculations';
import { NumericDraftInput } from './NumericDraftInput';

interface TransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (tx: Transaction) => void;
  onDelete?: (id: string) => void;
  onOpenScreenshotScanner?: () => void;
  editTransaction?: Transaction | null;
  initialType?: TransactionType;
}

export const TransactionModal: React.FC<TransactionModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onDelete,
  onOpenScreenshotScanner,
  editTransaction,
  initialType = 'bond',
}) => {
  const [type, setType] = useState<TransactionType>(initialType);
  const [accountType, setAccountType] = useState<AccountType>('IKE');

  // Common fields
  const [date, setDate] = useState<string>(() => getTodayISODate());
  const [ticker, setTicker] = useState<string>('EDO1036');
  const [name, setName] = useState<string>('10-letnie obligacje skarbowe EDO');
  const [quantity, setQuantity] = useState<number>(100);
  const [purchasePrice, setPurchasePrice] = useState<number>(100);
  const [currency, setCurrency] = useState<Currency>('PLN');
  const [exchangeRateAtPurchase, setExchangeRateAtPurchase] = useState<number>(1.0);
  const [commission, setCommission] = useState<number>(0);
  const [notes, setNotes] = useState<string>('');

  // Bond specific fields
  const [bondSeries, setBondSeries] = useState<BondSeries>('EDO');
  const [firstYearRate, setFirstYearRate] = useState<number>(6.8);
  const [margin, setMargin] = useState<number>(2.0);
  const [durationYears, setDurationYears] = useState<number>(10);
  const [capitalization, setCapitalization] = useState<boolean>(true);
  const [earlyRedemptionFee, setEarlyRedemptionFee] = useState<number>(2.0);

  // ETF specific fields
  const [currentETFPrice, setCurrentETFPrice] = useState<number>(131.5);
  const [exchange, setExchange] = useState<string>('XETRA');

  // Delete confirmation state (replaces blocked window.confirm)
  const [isConfirmingDelete, setIsConfirmingDelete] = useState<boolean>(false);

  useEffect(() => {
    setIsConfirmingDelete(false);

    if (editTransaction) {
      setType(editTransaction.type);
      setDate(editTransaction.date);
      setTicker(editTransaction.ticker);
      setName(editTransaction.name);
      setQuantity(editTransaction.quantity);
      setPurchasePrice(editTransaction.purchasePrice);
      setCurrency(editTransaction.currency);
      setExchangeRateAtPurchase(editTransaction.exchangeRateAtPurchase || 1.0);
      setCommission(editTransaction.commission || 0);
      setNotes(editTransaction.notes || '');
      setAccountType(editTransaction.accountType || 'IKE');

      if (editTransaction.type === 'bond' && editTransaction.bondDetails) {
        setBondSeries(editTransaction.bondDetails.series);
        setFirstYearRate(editTransaction.bondDetails.firstYearRate);
        setMargin(editTransaction.bondDetails.margin);
        setDurationYears(editTransaction.bondDetails.durationYears);
        setCapitalization(editTransaction.bondDetails.capitalization);
        setEarlyRedemptionFee(editTransaction.bondDetails.earlyRedemptionFee);
      } else {
        const etfCurr = editTransaction.etfDetails?.currentPrice ?? editTransaction.purchasePrice;
        setCurrentETFPrice(etfCurr);
        setExchange(editTransaction.etfDetails?.exchange || 'GPW');
      }
    } else {
      // New transaction defaults
      const todayStr = new Date().toISOString().split('T')[0];
      setDate(todayStr);
      setAccountType('IKE');

      const targetType = initialType || 'bond';
      setType(targetType);

      if (targetType === 'etf') {
        applyETFPreset(POPULAR_ETFS[0]);
      } else if (targetType === 'gold') {
        handleSwitchToGold();
      } else {
        applyBondPreset('EDO');
      }
    }
  }, [editTransaction, isOpen, initialType]);

  const applyBondPreset = (series: BondSeries) => {
    setBondSeries(series);
    const preset = BOND_PRESETS[series];
    if (preset) {
      setFirstYearRate(preset.firstYearRate);
      setMargin(preset.margin);
      setDurationYears(preset.durationYears);
      setCapitalization(preset.capitalization);
      setEarlyRedemptionFee(preset.earlyRedemptionFee);
      setPurchasePrice(100);
      setCurrency('PLN');
      setExchangeRateAtPurchase(1.0);

      const d = new Date();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const yy = String(d.getFullYear() + Math.floor(preset.durationYears)).slice(-2);
      const autoCode = `${series}${mm}${yy}`;
      setTicker(autoCode);
      setName(`${preset.durationYears}-letnie obligacje skarbowe ${autoCode}`);
      if (quantity === 0 || quantity === 131.5) setQuantity(100);
    }
  };

  const applyETFPreset = (item: (typeof POPULAR_ETFS)[0]) => {
    setTicker(item.ticker);
    setName(item.name);
    setCurrency(item.currency);
    setPurchasePrice(item.currentPrice);
    setCurrentETFPrice(item.currentPrice);
    setExchange(item.exchange);
    setExchangeRateAtPurchase(item.currency === 'EUR' ? 4.28 : item.currency === 'USD' ? 3.95 : 1.0);
    if (quantity === 100 || quantity === 0) setQuantity(10);
  };

  const handleSwitchToGold = () => {
    setType('gold');
    setTicker('4GLD.DE');
    setName('Xetra-Gold / Złoto Fizyczne ETC');
    setCurrency('EUR');
    setPurchasePrice(72.5);
    setCurrentETFPrice(72.5);
    setQuantity(5);
    setExchangeRateAtPurchase(4.28);
  };

  const handleSwitchToETF = () => {
    setType('etf');
    // If current was a bond series or empty, switch to first ETF preset
    if (
      !ticker.includes('.') ||
      ticker.startsWith('EDO') ||
      ticker.startsWith('ROD') ||
      ticker.startsWith('ROS') ||
      ticker.startsWith('COI') ||
      ticker.startsWith('TOS') ||
      ticker.startsWith('ROR')
    ) {
      applyETFPreset(POPULAR_ETFS[0]);
    } else {
      if (currency === 'PLN' && exchangeRateAtPurchase !== 1.0) {
        setExchangeRateAtPurchase(1.0);
      }
    }
  };

  const handleSwitchToBond = () => {
    setType('bond');
    applyBondPreset(bondSeries || 'EDO');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const cleanTicker = (ticker || (type === 'bond' ? 'EDO' : 'ETF')).trim().toUpperCase();
    const cleanName = (name || (type === 'bond' ? 'Obligacje Skarbowe' : 'Fundusz ETF')).trim();
    const qty = Math.max(0.0001, Number(quantity) || 1);
    const pPrice = Math.max(0.0001, Number(purchasePrice) || 1);
    const curr = type === 'bond' ? 'PLN' : currency;
    const exRate = curr === 'PLN' ? 1.0 : Number(exchangeRateAtPurchase) || 1.0;

    const tx: Transaction = {
      id: editTransaction?.id || `tx-${Date.now()}`,
      type,
      date: date || new Date().toISOString().split('T')[0],
      ticker: cleanTicker,
      name: cleanName,
      quantity: qty,
      purchasePrice: pPrice,
      currency: curr,
      exchangeRateAtPurchase: exRate,
      commission: Number(commission) || 0,
      notes: notes || '',
      accountType,
      source: editTransaction?.source || 'manual',
      isLocked: editTransaction?.isLocked,
      xtbPositionId: editTransaction?.xtbPositionId,
      xtbOperationId: editTransaction?.xtbOperationId,
      isDateEstimated: editTransaction?.isDateEstimated,
      estimatedDateReason: editTransaction?.estimatedDateReason,
    };

    if (type === 'bond') {
      tx.bondDetails = {
        series: bondSeries,
        code: cleanTicker,
        faceValue: 100,
        firstYearRate: Number(firstYearRate) || 6.8,
        margin: Number(margin) || 2.0,
        durationYears: Number(durationYears) || 10,
        capitalization,
        couponFrequencyMonths: bondSeries === 'ROR' || bondSeries === 'DOR' ? 1 : 12,
        earlyRedemptionFee: Number(earlyRedemptionFee) || 2.0,
      };
    } else {
      const cPrice = Number(currentETFPrice) > 0 ? Number(currentETFPrice) : pPrice;
      tx.etfDetails = {
        ticker: cleanTicker,
        exchange: exchange || (curr === 'PLN' ? 'GPW' : 'XETRA'),
        currentPrice: cPrice,
        currency: curr,
      };
    }

    onSave(tx);
    onClose();
  };

  const handleExecuteDelete = () => {
    if (!editTransaction || !onDelete) return;
    onDelete(editTransaction.id);
    setIsConfirmingDelete(false);
    onClose();
  };

  if (!isOpen) return null;

  const effectiveRate = currency === 'PLN' ? 1 : Math.max(0.0001, safeNum(exchangeRateAtPurchase, 1));
  const totalCalculatedPLN =
    type === 'bond'
      ? Math.max(0, safeNum(quantity)) * Math.max(0, safeNum(purchasePrice, 100))
      : Math.max(0, safeNum(quantity)) * Math.max(0, safeNum(purchasePrice)) * effectiveRate +
        safeNum(commission, 0);

  const handleDirectTotalOutlayPLN = (targetPLN: number) => {
    const safeTotal = Math.max(0, safeNum(targetPLN, 0));
    if (type === 'bond') {
      const unitNom = Math.max(1, safeNum(purchasePrice, 100));
      setQuantity(Math.max(1, Number((safeTotal / unitNom).toFixed(2))));
      return;
    }
    const qty = Math.max(0, safeNum(quantity, 0));
    if (qty > 0 && effectiveRate > 0) {
      const nextUnitPrice = Math.max(0, (safeTotal - safeNum(commission, 0)) / (qty * effectiveRate));
      setPurchasePrice(Number(nextUnitPrice.toFixed(4)));
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-sm overflow-y-auto"
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden my-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold ${
                type === 'bond'
                  ? 'bg-emerald-500/20 text-emerald-400'
                  : type === 'gold'
                  ? 'bg-amber-500/20 text-amber-400'
                  : 'bg-cyan-500/20 text-cyan-400'
              }`}
            >
              <Tag className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                {editTransaction ? `Edycja pozycji: ${editTransaction.ticker}` : 'Dodaj Nową Transakcję'}
              </h2>
              <p className="text-xs text-slate-400">
                Wybierz typ instrumentu: Obligacja, Fundusz ETF lub Złoto
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onOpenScreenshotScanner && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenScreenshotScanner();
                }}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-cyan-950 text-cyan-300 border border-cyan-700/60 hover:bg-cyan-900/50 transition-colors cursor-pointer"
                title="Wczytaj ze zrzutu ekranu brokera XTB"
              >
                <Camera className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Zczytaj z XTB</span>
              </button>
            )}

            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4">
          {/* Asset Type Switcher (Obligacje vs ETF vs Złoto) */}
          <div className="grid grid-cols-3 gap-2 p-1.5 rounded-xl bg-slate-950 border border-slate-800">
            <button
              type="button"
              onClick={handleSwitchToBond}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                type === 'bond'
                  ? 'bg-emerald-950 border border-emerald-500 text-emerald-300 shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Shield className="w-3.5 h-3.5 text-emerald-400" />
              <span>Obligacja</span>
            </button>
            <button
              type="button"
              onClick={handleSwitchToETF}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                type === 'etf'
                  ? 'bg-cyan-950 border border-cyan-500 text-cyan-300 shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5 text-cyan-400" />
              <span>Fundusz ETF</span>
            </button>
            <button
              type="button"
              onClick={handleSwitchToGold}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                type === 'gold'
                  ? 'bg-amber-950 border border-amber-500 text-amber-300 shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Tag className="w-3.5 h-3.5 text-amber-400" />
              <span>Złoto & Kruszce</span>
            </button>
          </div>

          {/* Account Type Selector (IKE / IKZE / Zwykłe) */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-emerald-400" />
                <span>Rachunek / Rejestr:</span>
              </span>
              <span className="text-[11px] text-slate-400 font-normal">
                {accountType === 'IKE'
                  ? '🛡️ IKE: 0% podatku Belki'
                  : accountType === 'IKZE'
                  ? '🛡️ IKZE: Ulga w podatku PIT'
                  : '💼 Standard: 19% podatku Belki'}
              </span>
            </label>
            <div className="grid grid-cols-3 gap-2 p-1 rounded-xl bg-slate-950 border border-slate-800">
              <button
                type="button"
                onClick={() => setAccountType('IKE')}
                className={`py-2 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                  accountType === 'IKE'
                    ? 'bg-emerald-950 border border-emerald-500 text-emerald-300 shadow-md'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span className="flex items-center gap-1 font-bold">
                  <Shield className="w-3 h-3 text-emerald-400" /> IKE
                </span>
                <span className="text-[10px] font-normal opacity-80">0% Belka</span>
              </button>
              <button
                type="button"
                onClick={() => setAccountType('IKZE')}
                className={`py-2 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                  accountType === 'IKZE'
                    ? 'bg-sky-950 border border-sky-500 text-sky-300 shadow-md'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span className="flex items-center gap-1 font-bold">
                  <Shield className="w-3 h-3 text-sky-400" /> IKZE
                </span>
                <span className="text-[10px] font-normal opacity-80">Ulga PIT</span>
              </button>
              <button
                type="button"
                onClick={() => setAccountType('STANDARD')}
                className={`py-2 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                  accountType === 'STANDARD'
                    ? 'bg-slate-800 border border-slate-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span className="flex items-center gap-1 font-bold">Zwykłe</span>
                <span className="text-[10px] font-normal opacity-80">19% Belka</span>
              </button>
            </div>
          </div>

          {/* Quick Presets Strip */}
          {type === 'bond' ? (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-400">
                Wybierz serię obligacji (w tym rodzinne ROD / ROS):
              </label>
              <div className="flex flex-wrap gap-2">
                {(['EDO', 'ROD', 'ROS', 'COI', 'TOS', 'ROR', 'OTS'] as BondSeries[]).map((series) => (
                  <button
                    key={series}
                    type="button"
                    onClick={() => applyBondPreset(series)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold transition-colors cursor-pointer ${
                      bondSeries === series
                        ? 'bg-emerald-400 text-slate-950 font-bold'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {series}
                  </button>
                ))}
              </div>
            </div>
          ) : type === 'etf' ? (
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">Popularne fundusze ETF (kliknij, aby uzupełnić):</span>
                {onOpenScreenshotScanner && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenScreenshotScanner();
                    }}
                    className="text-cyan-400 hover:underline flex items-center gap-1 cursor-pointer font-semibold"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Zczytaj z XTB</span>
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {POPULAR_ETFS.map((item) => (
                  <button
                    key={item.ticker}
                    type="button"
                    onClick={() => applyETFPreset(item)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono transition-colors cursor-pointer ${
                      ticker === item.ticker
                        ? 'bg-cyan-400 text-slate-950 font-bold'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {item.ticker.split('.')[0]} ({item.currency})
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {/* Core Fields Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Purchase Date */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-300">Data transakcji</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 text-xs font-mono focus:border-cyan-500 focus:outline-hidden"
              />
            </div>

            {/* Ticker / Code */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-300">
                {type === 'bond' ? 'Kod serii (np. EDO1034)' : 'Ticker (np. VWCE.DE, EIMI.UK, CSPX.L)'}
              </label>
              <input
                type="text"
                required
                placeholder={type === 'bond' ? 'EDO1034' : 'VWCE.DE'}
                value={ticker}
                onChange={(e) => setTicker(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 text-xs font-mono uppercase focus:border-cyan-500 focus:outline-hidden font-bold"
              />
            </div>
          </div>

          {/* Name */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-300">Pełna nazwa aktywa</label>
            <input
              type="text"
              required
              placeholder={
                type === 'bond'
                  ? '10-letnie obligacje skarbowe EDO'
                  : 'Vanguard FTSE All-World UCITS ETF'
              }
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 text-xs focus:border-cyan-500 focus:outline-hidden"
            />
          </div>

          {/* Quantity, Price, Currency */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-300">
                {type === 'bond' ? 'Liczba sztuk' : 'Ilość jednostek (np. 3.611)'}
              </label>
              <NumericDraftInput
                value={quantity}
                onValueChange={(val) => setQuantity(val)}
                min={0}
                fallbackOnEmpty={0}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 text-xs font-mono text-right font-bold focus:border-cyan-500 focus:outline-hidden"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-300">
                {type === 'bond' ? 'Cena nominalna (zł)' : 'Cena zakupu @'}
              </label>
              <NumericDraftInput
                value={purchasePrice}
                onValueChange={(val) => {
                  const prevPrice = purchasePrice;
                  setPurchasePrice(val);
                  if (type !== 'bond' && (!currentETFPrice || currentETFPrice === prevPrice)) {
                    setCurrentETFPrice(val);
                  }
                }}
                min={0}
                fallbackOnEmpty={0}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 text-xs font-mono text-right font-bold focus:border-cyan-500 focus:outline-hidden"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-300">Waluta</label>
              <select
                value={currency}
                disabled={type === 'bond'}
                onChange={(e) => {
                  const curr = e.target.value as Currency;
                  setCurrency(curr);
                  setExchangeRateAtPurchase(
                    curr === 'GBP' ? 5.2019 : curr === 'EUR' ? 4.28 : curr === 'USD' ? 3.95 : 1.0
                  );
                }}
                className={`w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 text-xs font-mono font-bold focus:border-cyan-500 focus:outline-hidden ${
                  type === 'bond' ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
                }`}
              >
                <option value="PLN">PLN (złoty)</option>
                <option value="EUR">EUR (euro)</option>
                <option value="USD">USD (dolar)</option>
                <option value="GBP">GBP (funt brytyjski)</option>
              </select>
            </div>
          </div>

          {/* ETF / Gold Specific Price & Exchange Rate Fields */}
          {(type === 'etf' || type === 'gold') && (
            <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-3">
              <span className="text-xs font-semibold text-cyan-400">
                Parametry Rynkowe i Walutowe:
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="space-y-1">
                  <label className="text-slate-400">
                    Bieżąca cena rynkowa ({currency}):
                  </label>
                  <NumericDraftInput
                    value={currentETFPrice}
                    onValueChange={(val) => setCurrentETFPrice(val)}
                    min={0}
                    fallbackOnEmpty={0}
                    className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white font-mono text-right font-bold focus:border-cyan-500 focus:outline-hidden"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-slate-400">
                    {currency === 'PLN'
                      ? 'Giełda notowań:'
                      : `Kurs przeliczenia ${currency}/PLN przy zakupie:`}
                  </label>
                  {currency === 'PLN' ? (
                    <input
                      type="text"
                      value={exchange}
                      onChange={(e) => setExchange(e.target.value)}
                      placeholder="GPW Warszawa"
                      className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white text-xs"
                    />
                  ) : (
                    <NumericDraftInput
                      value={exchangeRateAtPurchase}
                      onValueChange={(val) => setExchangeRateAtPurchase(val)}
                      min={0.01}
                      fallbackOnEmpty={1.0}
                      formatDecimals={4}
                      className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white font-mono text-right font-bold focus:border-cyan-500 focus:outline-hidden"
                    />
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Specific Bond Parameters */}
          {type === 'bond' && (
            <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-3">
              <span className="text-xs font-semibold text-emerald-400">
                Parametry Oprocentowania Obligacji Skarbowej:
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div>
                  <label className="text-[11px] text-slate-400">1. Rok (%)</label>
                  <NumericDraftInput
                    value={firstYearRate}
                    onValueChange={(val) => setFirstYearRate(val)}
                    min={0}
                    fallbackOnEmpty={0}
                    className="w-full mt-1 px-2 py-1 rounded bg-slate-900 border border-slate-800 text-white font-mono text-right font-bold"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400">Marża + inflacja</label>
                  <NumericDraftInput
                    value={margin}
                    onValueChange={(val) => setMargin(val)}
                    min={0}
                    fallbackOnEmpty={0}
                    className="w-full mt-1 px-2 py-1 rounded bg-slate-900 border border-slate-800 text-white font-mono text-right font-bold"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400">Okres (lata)</label>
                  <NumericDraftInput
                    value={durationYears}
                    onValueChange={(val) => setDurationYears(val)}
                    min={1}
                    fallbackOnEmpty={1}
                    className="w-full mt-1 px-2 py-1 rounded bg-slate-900 border border-slate-800 text-white font-mono text-right font-bold"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400">Opłata wykupu (zł)</label>
                  <NumericDraftInput
                    value={earlyRedemptionFee}
                    onValueChange={(val) => setEarlyRedemptionFee(val)}
                    min={0}
                    fallbackOnEmpty={0}
                    className="w-full mt-1 px-2 py-1 rounded bg-slate-900 border border-slate-800 text-white font-mono text-right font-bold"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Notes */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-300">
              Notatka inwestycyjna (opcjonalnie)
            </label>
            <input
              type="text"
              placeholder="np. Zakup w XTB, IKE / IKZE, transza comiesięczna"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 text-xs focus:border-cyan-500 focus:outline-hidden"
            />
          </div>

          {/* Summary Preview + Direct Editable Total Outlay PLN */}
          <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div>
              <span className="text-slate-300 font-semibold block">
                Wysokość zakupu / zainwestowany kapitał (zł):
              </span>
              <span className="text-[11px] text-slate-500">
                Możesz wpisać cenę zakupu wyżej lub bezpośrednio kwotę w zł obok
              </span>
            </div>
            <div className="flex items-center gap-2">
              <NumericDraftInput
                value={Number(totalCalculatedPLN.toFixed(2))}
                onValueChange={handleDirectTotalOutlayPLN}
                min={0}
                fallbackOnEmpty={0}
                formatDecimals={2}
                className="w-32 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-cyan-500/40 focus:border-cyan-400 text-right text-sm font-bold font-mono tabular-nums text-white outline-none"
              />
              <span className="text-slate-400 font-mono font-bold">zł</span>
            </div>
          </div>

          {/* In-Modal Delete Confirmation Box (NO window.confirm) */}
          {isConfirmingDelete && (
            <div className="p-3.5 rounded-xl bg-rose-950/60 border border-rose-800 text-xs space-y-2.5">
              <div className="flex items-center gap-2 text-rose-300 font-semibold">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>Czy na pewno chcesz usunąć tę pozycję z portfela?</span>
              </div>
              <p className="text-[11px] text-slate-300">
                Pozycja zostanie natychmiast wykreślona ze wszystkich wyliczeń i wykresów.
              </p>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleExecuteDelete}
                  className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold transition-colors cursor-pointer"
                >
                  Tak, usuń trwale
                </button>
                <button
                  type="button"
                  onClick={() => setIsConfirmingDelete(false)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium transition-colors cursor-pointer"
                >
                  Anuluj
                </button>
              </div>
            </div>
          )}

          {/* Form Actions */}
          <div className="flex items-center justify-between gap-3 pt-2">
            {editTransaction && onDelete && !isConfirmingDelete ? (
              <button
                type="button"
                onClick={() => setIsConfirmingDelete(true)}
                className="px-3 py-2 text-xs font-bold text-rose-400 hover:text-rose-300 bg-rose-950/40 border border-rose-800/60 hover:bg-rose-900/40 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Usuń pozycję</span>
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer"
              >
                Anuluj
              </button>
              <button
                type="submit"
                className={`px-5 py-2 text-xs font-bold rounded-lg transition-all shadow-md cursor-pointer ${
                  type === 'bond'
                    ? 'text-slate-950 bg-emerald-400 hover:bg-emerald-300 shadow-emerald-500/20'
                    : 'text-slate-950 bg-cyan-400 hover:bg-cyan-300 shadow-cyan-500/20'
                }`}
              >
                {editTransaction ? 'Zapisz zmiany' : 'Dodaj do portfela'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
