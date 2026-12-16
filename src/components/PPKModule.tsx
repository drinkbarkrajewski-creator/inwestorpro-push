import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Briefcase,
  Building2,
  Calculator,
  Camera,
  CheckCircle2,
  Coins,
  ExternalLink,
  Gift,
  History,
  Info,
  Landmark,
  Loader2,
  PiggyBank,
  Plus,
  ShieldAlert,
  Sparkles,
  Trash2,
  TrendingUp,
  Upload,
  Wallet,
} from 'lucide-react';
import { DEFAULT_PPK_DATA, PPK_INSTITUTIONS } from '../data/defaultData';
import { PPKData, PPKEntryType, PPKHistoryEntry, UserGoals } from '../types/investment';
import {
  calculatePPKStats,
  formatPercent,
  formatPLN,
  getTodayISODate,
  safeFixed,
  safeNum,
} from '../utils/calculations';
import { ExplainedTile } from './TileHelp';

interface PPKModuleProps {
  goals: UserGoals;
  onUpdateGoals: (partial: Partial<UserGoals>, options?: { immediate?: boolean }) => void;
  onNotify?: (message: string) => void;
}

type InputMode = 'scan' | 'salary' | 'manual';

interface ScannedPPKPreview {
  institutionName: string;
  targetDateFund: string;
  currentValuePLN: number;
  employeeContributionsPLN: number;
  employerContributionsPLN: number;
  stateSubsidiesPLN: number;
  fundProfitPLN: number;
  confidence: string;
  notes: string;
}

export const PPKModule: React.FC<PPKModuleProps> = ({
  goals,
  onUpdateGoals,
  onNotify,
}) => {
  const ppk: PPKData = useMemo(
    () => ({
      ...DEFAULT_PPK_DATA,
      ...(goals.ppk || {}),
      history: Array.isArray(goals.ppk?.history) ? goals.ppk!.history : [],
    }),
    [goals.ppk]
  );

  const stats = useMemo(() => calculatePPKStats(ppk), [ppk]);

  const [inputMode, setInputMode] = useState<InputMode>(
    ppk.currentValuePLN > 0 ? 'manual' : 'scan'
  );

  // Manual balance / components form state (synced when ppk updates externally)
  const [manualValue, setManualValue] = useState<string>(
    ppk.currentValuePLN > 0 ? String(ppk.currentValuePLN) : ''
  );
  const [manualEmployee, setManualEmployee] = useState<string>(
    ppk.employeeContributionsPLN > 0 ? String(ppk.employeeContributionsPLN) : ''
  );
  const [manualEmployer, setManualEmployer] = useState<string>(
    ppk.employerContributionsPLN > 0 ? String(ppk.employerContributionsPLN) : ''
  );
  const [manualState, setManualState] = useState<string>(
    ppk.stateSubsidiesPLN > 0 ? String(ppk.stateSubsidiesPLN) : ''
  );
  const [manualNote, setManualNote] = useState<string>('');

  // Quick sync-only current balance input for fast check-ins
  const [quickBalanceInput, setQuickBalanceInput] = useState<string>(
    ppk.currentValuePLN > 0 ? String(ppk.currentValuePLN) : ''
  );

  // Salary form state
  const [salaryGross, setSalaryGross] = useState<string>(String(ppk.grossSalaryPLN || 7000));
  const [employeePct, setEmployeePct] = useState<number>(ppk.employeeRatePercent || 2.0);
  const [employerPct, setEmployerPct] = useState<number>(ppk.employerRatePercent || 1.5);
  const [pitRate, setPitRate] = useState<12 | 32>(ppk.pitRatePercent === 32 ? 32 : 12);

  // AI OCR state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanPreview, setScanPreview] = useState<ScannedPPKPreview | null>(null);
  const [previewImgUrl, setPreviewImgUrl] = useState<string | null>(null);

  // Sync local inputs when ppk changes from cloud/import
  useEffect(() => {
    setManualValue(ppk.currentValuePLN > 0 ? String(ppk.currentValuePLN) : '');
    setManualEmployee(ppk.employeeContributionsPLN > 0 ? String(ppk.employeeContributionsPLN) : '');
    setManualEmployer(ppk.employerContributionsPLN > 0 ? String(ppk.employerContributionsPLN) : '');
    setManualState(ppk.stateSubsidiesPLN > 0 ? String(ppk.stateSubsidiesPLN) : '');
    setQuickBalanceInput(ppk.currentValuePLN > 0 ? String(ppk.currentValuePLN) : '');
    setSalaryGross(String(ppk.grossSalaryPLN || 7000));
    setEmployeePct(ppk.employeeRatePercent || 2.0);
    setEmployerPct(ppk.employerRatePercent || 1.5);
    setPitRate(ppk.pitRatePercent === 32 ? 32 : 12);
  }, [
    ppk.currentValuePLN,
    ppk.employeeContributionsPLN,
    ppk.employerContributionsPLN,
    ppk.stateSubsidiesPLN,
    ppk.grossSalaryPLN,
    ppk.employeeRatePercent,
    ppk.employerRatePercent,
    ppk.pitRatePercent,
  ]);

  const commitPPK = (nextPPK: PPKData, toastMsg?: string) => {
    onUpdateGoals(
      {
        ppk: {
          ...nextPPK,
          lastUpdatedAt: new Date().toISOString(),
        },
      },
      { immediate: true }
    );
    if (toastMsg && onNotify) {
      onNotify(toastMsg);
    }
  };

  const makeHistoryEntry = (
    type: PPKEntryType,
    empDelta: number,
    emplrDelta: number,
    stateDelta: number,
    newVal: number,
    note?: string
  ): PPKHistoryEntry => ({
    id: `ppk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    date: getTodayISODate(),
    type,
    employeeDeltaPLN: Number(empDelta.toFixed(2)),
    employerDeltaPLN: Number(emplrDelta.toFixed(2)),
    stateDeltaPLN: Number(stateDelta.toFixed(2)),
    currentValuePLN: Number(newVal.toFixed(2)),
    note,
  });

  // Handler 1: Quick balance sync (keeps contributions breakdown intact and updates market value!)
  const handleQuickBalanceUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Math.max(0, Number(String(quickBalanceInput).replace(',', '.')));
    if (!Number.isFinite(parsed)) return;

    const entry = makeHistoryEntry(
      'balance_sync',
      0,
      0,
      0,
      parsed,
      `Aktualizacja stanu rachunku PPK (${formatPLN(parsed)})`
    );

    commitPPK(
      {
        ...ppk,
        enabled: true,
        currentValuePLN: Number(parsed.toFixed(2)),
        history: [entry, ...ppk.history].slice(0, 120),
      },
      `Zaktualizowano stan PPK: ${formatPLN(parsed)}`
    );
  };

  // Handler 2: Full manual edit (total value + breakdown)
  const handleSaveManualFull = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Math.max(0, safeNum(String(manualValue).replace(',', '.'), 0));
    const emp = Math.max(0, safeNum(String(manualEmployee).replace(',', '.'), 0));
    const emplr = Math.max(0, safeNum(String(manualEmployer).replace(',', '.'), 0));
    const st = Math.max(0, safeNum(String(manualState).replace(',', '.'), 0));

    const entry = makeHistoryEntry(
      'adjustment',
      emp - ppk.employeeContributionsPLN,
      emplr - ppk.employerContributionsPLN,
      st - ppk.stateSubsidiesPLN,
      val,
      manualNote.trim() || 'Ręczna aktualizacja salda i składowych PPK'
    );

    commitPPK(
      {
        ...ppk,
        enabled: true,
        currentValuePLN: Number(val.toFixed(2)),
        employeeContributionsPLN: Number(emp.toFixed(2)),
        employerContributionsPLN: Number(emplr.toFixed(2)),
        stateSubsidiesPLN: Number(st.toFixed(2)),
        history: [entry, ...ppk.history].slice(0, 120),
      },
      `Zapisano stan PPK (${formatPLN(val)})`
    );
    setManualNote('');
  };

  // Handler 3: Salary automation settings + 1-click booking
  const liveSalaryPreview = useMemo(
    () =>
      calculatePPKStats({
        ...ppk,
        grossSalaryPLN: Math.max(0, safeNum(String(salaryGross).replace(',', '.'), 0)),
        employeeRatePercent: employeePct,
        employerRatePercent: employerPct,
        pitRatePercent: pitRate,
      }),
    [ppk, salaryGross, employeePct, employerPct, pitRate]
  );

  const handleSaveSalaryConfig = () => {
    const gross = Math.max(0, safeNum(String(salaryGross).replace(',', '.'), 7000));
    commitPPK(
      {
        ...ppk,
        enabled: true,
        grossSalaryPLN: Number(gross.toFixed(2)),
        employeeRatePercent: employeePct,
        employerRatePercent: employerPct,
        pitRatePercent: pitRate,
      },
      'Zapisano ustawienia pensji i stawek PPK'
    );
  };

  const handleBookMonthlySalaryContribution = () => {
    const gross = Math.max(0, safeNum(String(salaryGross).replace(',', '.'), 0));
    if (gross <= 0) return;

    const addEmp = liveSalaryPreview.monthlyEmployeePLN;
    const addEmplr = liveSalaryPreview.monthlyEmployerPLN;
    const nextEmp = Number((ppk.employeeContributionsPLN + addEmp).toFixed(2));
    const nextEmplr = Number((ppk.employerContributionsPLN + addEmplr).toFixed(2));
    const nextVal = Number((ppk.currentValuePLN + addEmp + addEmplr).toFixed(2));

    const entry = makeHistoryEntry(
      'salary',
      addEmp,
      addEmplr,
      0,
      nextVal,
      `Składka z pensji (${employeePct}% + ${employerPct}% od ${formatPLN(gross, false)})`
    );

    commitPPK(
      {
        ...ppk,
        enabled: true,
        grossSalaryPLN: Number(gross.toFixed(2)),
        employeeRatePercent: employeePct,
        employerRatePercent: employerPct,
        pitRatePercent: pitRate,
        employeeContributionsPLN: nextEmp,
        employerContributionsPLN: nextEmplr,
        currentValuePLN: nextVal,
        history: [entry, ...ppk.history].slice(0, 120),
      },
      `Zaksięgowano składkę miesięczną PPK: +${formatPLN(addEmp + addEmplr)}`
    );
  };

  const handleAddStateBonus = (amount: number, label: string) => {
    const nextState = Number((ppk.stateSubsidiesPLN + amount).toFixed(2));
    const nextVal = Number((ppk.currentValuePLN + amount).toFixed(2));
    const entry = makeHistoryEntry('state_bonus', 0, 0, amount, nextVal, label);

    commitPPK(
      {
        ...ppk,
        enabled: true,
        stateSubsidiesPLN: nextState,
        currentValuePLN: nextVal,
        history: [entry, ...ppk.history].slice(0, 120),
      },
      `Dopisano ${label}: +${formatPLN(amount, false)}`
    );
  };

  // Handler 4: AI OCR Screenshot scan (/api/scan-ppk)
  const scanImageFile = async (file: File) => {
    setScanError(null);
    setScanPreview(null);
    setIsScanning(true);

    try {
      const dataUrl: string = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Nie udało się odczytać pliku obrazu'));
        reader.readAsDataURL(file);
      });

      setPreviewImgUrl(dataUrl);

      const resp = await fetch('/api/scan-ppk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType: file.type || 'image/png',
        }),
      });

      const json = await resp.json().catch(() => ({}));
      if (!resp.ok || !json?.success || !json?.data) {
        throw new Error(
          json?.error ||
            'Nie udało się przeanalizować zrzutu PPK. Wpisz saldo ręcznie w zakładce obok.'
        );
      }

      setScanPreview({
        institutionName: json.data.institutionName || ppk.institutionName || 'PKO TFI',
        targetDateFund: json.data.targetDateFund || ppk.targetDateFund || '',
        currentValuePLN: safeNum(json.data.currentValuePLN, 0),
        employeeContributionsPLN: safeNum(json.data.employeeContributionsPLN, 0),
        employerContributionsPLN: safeNum(json.data.employerContributionsPLN, 0),
        stateSubsidiesPLN: safeNum(json.data.stateSubsidiesPLN, 0),
        fundProfitPLN: safeNum(json.data.fundProfitPLN, 0),
        confidence: json.data.confidence || 'medium',
        notes: json.data.notes || '',
      });
    } catch (err: any) {
      setScanError(err?.message || 'Błąd skanowania zrzutu PPK');
    } finally {
      setIsScanning(false);
    }
  };

  const handlePasteScreenshot = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith('image/')) {
        const file = items[i].getAsFile();
        if (file) {
          void scanImageFile(file);
          break;
        }
      }
    }
  };

  const handleApplyScannedPPK = () => {
    if (!scanPreview) return;
    const emp =
      scanPreview.employeeContributionsPLN > 0
        ? scanPreview.employeeContributionsPLN
        : ppk.employeeContributionsPLN;
    const emplr =
      scanPreview.employerContributionsPLN > 0
        ? scanPreview.employerContributionsPLN
        : ppk.employerContributionsPLN;
    const st =
      scanPreview.stateSubsidiesPLN > 0
        ? scanPreview.stateSubsidiesPLN
        : ppk.stateSubsidiesPLN;
    const val = scanPreview.currentValuePLN;

    const entry = makeHistoryEntry(
      'balance_sync',
      emp - ppk.employeeContributionsPLN,
      emplr - ppk.employerContributionsPLN,
      st - ppk.stateSubsidiesPLN,
      val,
      `Skan ekranu (${scanPreview.institutionName || 'MojePPK'})`
    );

    commitPPK(
      {
        ...ppk,
        enabled: true,
        institutionName: scanPreview.institutionName || ppk.institutionName,
        targetDateFund: scanPreview.targetDateFund || ppk.targetDateFund,
        currentValuePLN: Number(val.toFixed(2)),
        employeeContributionsPLN: Number(emp.toFixed(2)),
        employerContributionsPLN: Number(emplr.toFixed(2)),
        stateSubsidiesPLN: Number(st.toFixed(2)),
        history: [entry, ...ppk.history].slice(0, 120),
      },
      `Zastosowano dane PPK ze zrzutu ekranu (${formatPLN(val)})`
    );
    setScanPreview(null);
    setPreviewImgUrl(null);
  };

  const handleDeleteHistoryEntry = (id: string) => {
    commitPPK(
      {
        ...ppk,
        history: ppk.history.filter((h) => h.id !== id),
      },
      'Usunięto wpis z historii PPK'
    );
  };

  const includeInNetWorth = ppk.includeInTotalNetWorth !== false;
  const includeInFire = ppk.includeInFire !== false;

  return (
    <div className="space-y-6" onPaste={handlePasteScreenshot}>
      {/* HERO HEADER & SETTINGS BAR */}
      <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/30 border border-slate-800 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-emerald-950/80 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
              <PiggyBank className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white tracking-tight">
                PPK — Pracownicze Plany Kapitałowe
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                Pełny wgląd w zgromadzone środki, dopłaty pracodawcy i państwa oraz realną kwotę „na rękę” przed 60 r.ż.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="https://rachunek.mojeppk.pl"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-cyan-300 transition-colors min-h-[40px]"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Sprawdź stan na MojePPK.pl</span>
            </a>

            <button
              type="button"
              onClick={() =>
                commitPPK(
                  { ...ppk, includeInTotalNetWorth: !includeInNetWorth },
                  !includeInNetWorth
                    ? 'PPK jest wliczane do łącznego majątku na Przeglądzie'
                    : 'Ukryto sumowanie PPK w karcie majątku na Przeglądzie'
                )
              }
              className={`px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer min-h-[40px] ${
                includeInNetWorth
                  ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-300'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {includeInNetWorth ? 'Wliczaj do Majątku: TAK' : 'Wliczaj do Majątku: NIE'}
            </button>

            <button
              type="button"
              onClick={() =>
                commitPPK(
                  { ...ppk, includeInFire: !includeInFire },
                  !includeInFire
                    ? 'PPK wliczane do celu Wolności FIRE'
                    : 'PPK wyłączone z kalkulacji FIRE'
                )
              }
              className={`px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer min-h-[40px] ${
                includeInFire
                  ? 'bg-cyan-950/70 border-cyan-500/40 text-cyan-300'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {includeInFire ? 'Wliczaj do FIRE: TAK' : 'Wliczaj do FIRE: NIE'}
            </button>
          </div>
        </div>

        {/* Institution & Fund Selector */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-800/80 text-xs">
          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1">
              Instytucja prowadząca Twoje PPK
            </label>
            <select
              value={ppk.institutionName || 'PKO TFI'}
              onChange={(e) => commitPPK({ ...ppk, enabled: true, institutionName: e.target.value })}
              className="w-full h-10 px-3 rounded-lg bg-slate-950 border border-slate-800 text-slate-100 focus:outline-none focus:border-emerald-500"
            >
              {PPK_INSTITUTIONS.map((inst) => (
                <option key={inst} value={inst}>
                  {inst}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1">
              Nazwa subfunduszu (opcjonalnie)
            </label>
            <input
              type="text"
              value={ppk.targetDateFund || ''}
              onChange={(e) =>
                onUpdateGoals({ ppk: { ...ppk, enabled: true, targetDateFund: e.target.value } })
              }
              placeholder="np. PKO Emerytura 2055"
              className="w-full h-10 px-3 rounded-lg bg-slate-950 border border-slate-800 text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Quick 1-field Current Balance Sync */}
          <form onSubmit={handleQuickBalanceUpdate}>
            <label className="block text-[11px] font-medium text-emerald-300 mb-1">
              Szybka aktualizacja obecnego salda (PLN)
            </label>
            <div className="flex gap-2">
              <input
                type="number"
                step="0.01"
                min="0"
                value={quickBalanceInput}
                onChange={(e) => setQuickBalanceInput(e.target.value)}
                placeholder="np. 14250.00"
                className="flex-1 min-w-0 h-10 px-3 rounded-lg bg-slate-950 border border-slate-700 text-white font-mono tabular-nums focus:outline-none focus:border-emerald-400"
              />
              <button
                type="submit"
                className="px-3.5 h-10 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs transition-colors cursor-pointer shrink-0"
              >
                Zapisz stan
              </button>
            </div>
          </form>
        </div>

        {/* Info helper explaining why portals don't allow automatic API sync & how this solves it */}
        <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 flex items-start gap-2.5 text-xs text-slate-300">
          <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
          <div>
            <strong className="text-white">Jak utrzymywać prawidłowe wyniki PPK bez ręcznego liczenia?</strong>{' '}
            Portale MojePPK i TFI wymagają logowania Profilem Zaufanym / mObywatelem i nie udostępniają otwartego API.
            Dlatego poniżej masz <strong>3 wygodne sposoby</strong>:{' '}
            <span className="text-cyan-300">1) wklej lub wgraj zrzut ekranu z MojePPK / banku (AI odczyta kwoty za Ciebie)</span>,{' '}
            <span className="text-emerald-300">2) kliknij raz w miesiącu „Zaksięguj z pensji”</span>, albo{' '}
            <span className="text-slate-200">3) wpisz samo bieżące saldo raz na miesiąc</span>.
          </div>
        </div>
      </div>

      {/* 4 KPI SUMMARY CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Card 1: Total PPK Balance */}
        <ExplainedTile
          title="Łączna Kasa na PPK (Brutto)"
          purpose="Pokazuje całkowitą aktualną wartość Twojego rachunku PPK (Twoje wpłaty + dopłaty pracodawcy + państwo + wypracowany zysk)."
          formula="Aktualna wycena jednostek na koncie PPK (po 60. roku życia całość bez podatku Belki przy wypłacie ratalnej)."
        >
          <div className="h-full p-4 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition-colors">
            <div className="flex items-center justify-between text-slate-400 mb-2">
              <span className="text-xs font-medium uppercase tracking-wider">Łącznie na PPK</span>
              <div className="w-8 h-8 rounded-lg bg-emerald-950/80 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <Wallet className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-bold font-mono tabular-nums text-emerald-400">
              {formatPLN(stats.currentValuePLN)}
            </div>
            <div className="mt-2 text-xs text-slate-400 flex items-center justify-between">
              <span>Zwrot z Twojej 1 zł:</span>
              <span className="font-mono tabular-nums font-bold text-white">
                {stats.employeeContributionsPLN > 0
                  ? `${formatPercent(stats.personalReturnPercent)}`
                  : '—'}
              </span>
            </div>
          </div>
        </ExplainedTile>

        {/* Card 2: Free Money Received */}
        <ExplainedTile
          title="Darmowe Dopłaty (Pracodawca + Państwo)"
          purpose="Suma pieniędzy, których nie musiałeś wyjmować ze swojej pensji — dostałeś je ekstra od pracodawcy oraz z Funduszu Pracy."
          formula="Wpłaty pracodawcy (min. 1,5% pensji) + wpłata powitalna (250 zł) + dopłaty roczne (240 zł/rok)."
        >
          <div className="h-full p-4 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition-colors">
            <div className="flex items-center justify-between text-slate-400 mb-2">
              <span className="text-xs font-medium uppercase tracking-wider">Darmowe Dopłaty</span>
              <div className="w-8 h-8 rounded-lg bg-cyan-950/80 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                <Gift className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-bold font-mono tabular-nums text-cyan-400">
              +{formatPLN(stats.freeMoneyReceivedPLN)}
            </div>
            <div className="mt-2 text-[11px] text-slate-400 flex items-center justify-between font-mono tabular-nums">
              <span>Pracodawca: {formatPLN(stats.employerContributionsPLN, false)}</span>
              <span>Państwo: {formatPLN(stats.stateSubsidiesPLN, false)}</span>
            </div>
          </div>
        </ExplainedTile>

        {/* Card 3: Fund Investment Profit */}
        <ExplainedTile
          title="Zysk Wypracowany przez Fundusz"
          purpose="Pokazuje ile zarobiły same rynki finansowe (akcje i obligacje w TFI) ponad wszystkie wpłacone składki."
          formula="Aktualne saldo PPK − (Wpłaty pracownika + Wpłaty pracodawcy + Dopłaty państwa)."
        >
          <div className="h-full p-4 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition-colors">
            <div className="flex items-center justify-between text-slate-400 mb-2">
              <span className="text-xs font-medium uppercase tracking-wider">Zysk Funduszu TFI</span>
              <div className="w-8 h-8 rounded-lg bg-indigo-950/80 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                <TrendingUp className="w-4 h-4" />
              </div>
            </div>
            <div
              className={`text-2xl font-bold font-mono tabular-nums ${
                stats.fundProfitPLN >= 0 ? 'text-white' : 'text-rose-400'
              }`}
            >
              {stats.fundProfitPLN >= 0 ? '+' : ''}
              {formatPLN(stats.fundProfitPLN)}
            </div>
            <div className="mt-2 text-xs text-slate-400 flex items-center justify-between">
              <span>Wynik ponad wpłaty:</span>
              <span
                className={`font-mono tabular-nums font-semibold ${
                  stats.fundProfitPLN >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {stats.hasComponentBreakdown ? formatPercent(stats.fundProfitPercent) : 'Brak rozbicia'}
              </span>
            </div>
          </div>
        </ExplainedTile>

        {/* Card 4: Real Early Withdrawal Net Value */}
        <ExplainedTile
          title="Wypłata „Na Rękę” przed 60 r.ż."
          purpose="Tyle dokładnie dostaniesz przelewem na konto bankowe, jeśli zdecydujesz się na wcześniejszy zwrot środków z PPK przed 60. rokiem życia."
          formula="Saldo PPK − 100% wartości jednostek z dopłat państwa − 30% wartości jednostek z wpłat pracodawcy (idą na Twój ZUS) − 19% Belki od zysku z pozostałej części."
        >
          <div className="h-full p-4 rounded-xl bg-slate-900 border border-amber-500/30 hover:border-amber-500/50 transition-colors">
            <div className="flex items-center justify-between text-slate-400 mb-2">
              <span className="text-xs font-medium uppercase tracking-wider">Na rękę przed 60 r.ż.</span>
              <div className="w-8 h-8 rounded-lg bg-amber-950/80 border border-amber-500/30 flex items-center justify-center text-amber-400">
                <Coins className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-bold font-mono tabular-nums text-amber-300">
              {formatPLN(stats.earlyWithdrawalNetPLN)}
            </div>
            <div className="mt-2 text-[11px] text-slate-400 flex items-center justify-between">
              <span>Twój czysty zysk netto:</span>
              <span
                className={`font-mono tabular-nums font-bold ${
                  stats.earlyWithdrawalProfitVsEmployeeCostPLN >= 0
                    ? 'text-emerald-400'
                    : 'text-rose-400'
                }`}
              >
                {stats.hasComponentBreakdown
                  ? `${stats.earlyWithdrawalProfitVsEmployeeCostPLN >= 0 ? '+' : ''}${formatPLN(
                      stats.earlyWithdrawalProfitVsEmployeeCostPLN,
                      false
                    )}`
                  : 'Uzupełnij składowe'}
              </span>
            </div>
          </div>
        </ExplainedTile>
      </div>

      {/* CAPITAL SOURCE BAR & EARLY WITHDRAWAL BREAKDOWN */}
      {stats.currentValuePLN > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Capital Breakdown Bar */}
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Landmark className="w-4 h-4 text-emerald-400" />
                <span>Skąd pochodzą pieniądze na Twoim PPK?</span>
              </h2>
              <span className="text-xs font-mono text-slate-400">
                Suma: <strong className="text-white">{formatPLN(stats.currentValuePLN)}</strong>
              </span>
            </div>

            {stats.hasComponentBreakdown ? (
              <>
                <div className="h-3.5 w-full rounded-full overflow-hidden bg-slate-950 border border-slate-800 flex">
                  <div
                    style={{ width: `${stats.employeeSharePercent}%` }}
                    className="bg-sky-400 h-full transition-all"
                    title={`Twoje wpłaty: ${formatPLN(stats.employeeContributionsPLN)}`}
                  />
                  <div
                    style={{ width: `${stats.employerSharePercent}%` }}
                    className="bg-emerald-400 h-full transition-all"
                    title={`Wpłaty pracodawcy: ${formatPLN(stats.employerContributionsPLN)}`}
                  />
                  <div
                    style={{ width: `${stats.stateSharePercent}%` }}
                    className="bg-amber-400 h-full transition-all"
                    title={`Dopłaty państwa: ${formatPLN(stats.stateSubsidiesPLN)}`}
                  />
                  <div
                    style={{ width: `${stats.fundProfitSharePercent}%` }}
                    className="bg-indigo-400 h-full transition-all"
                    title={`Zysk funduszu: ${formatPLN(stats.fundProfitPLN)}`}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums pt-1">
                  <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-slate-300 font-sans">
                      <span className="w-2.5 h-2.5 rounded-xs bg-sky-400 shrink-0" />
                      Twoje wpłaty
                    </span>
                    <span className="text-white font-bold">
                      {formatPLN(stats.employeeContributionsPLN, false)} ({safeFixed(stats.employeeSharePercent, 0)}%)
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-slate-300 font-sans">
                      <span className="w-2.5 h-2.5 rounded-xs bg-emerald-400 shrink-0" />
                      Pracodawca
                    </span>
                    <span className="text-emerald-300 font-bold">
                      {formatPLN(stats.employerContributionsPLN, false)} ({safeFixed(stats.employerSharePercent, 0)}%)
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-slate-300 font-sans">
                      <span className="w-2.5 h-2.5 rounded-xs bg-amber-400 shrink-0" />
                      Państwo
                    </span>
                    <span className="text-amber-300 font-bold">
                      {formatPLN(stats.stateSubsidiesPLN, false)} ({safeFixed(stats.stateSharePercent, 0)}%)
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-slate-300 font-sans">
                      <span className="w-2.5 h-2.5 rounded-xs bg-indigo-400 shrink-0" />
                      Zysk TFI
                    </span>
                    <span className="text-indigo-300 font-bold">
                      {stats.fundProfitPLN >= 0 ? '+' : ''}
                      {formatPLN(stats.fundProfitPLN, false)} ({safeFixed(stats.fundProfitSharePercent, 0)}%)
                    </span>
                  </div>
                </div>
              </>
            ) : (
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-400">
                Wpisałeś tylko łączną kwotę salda ({formatPLN(stats.currentValuePLN)}). Zeskanuj zrzut ekranu z MojePPK albo wpisz składowe w zakładce „Edycja ręczna”, aby zobaczyć dokładny podział zysku i wypłatę przed 60 r.ż.
              </div>
            )}
          </div>

          {/* Early Withdrawal Rules Transparency Card */}
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-400" />
                <span>Symulacja wcześniejszej wypłaty (przed 60 r.ż.)</span>
              </h2>
              <span className="text-xs font-mono text-amber-300 font-bold">
                Do ręki: {formatPLN(stats.earlyWithdrawalNetPLN)}
              </span>
            </div>

            {stats.hasComponentBreakdown ? (
              <div className="space-y-1.5 text-xs font-mono tabular-nums">
                <div className="flex justify-between p-2 rounded-lg bg-slate-950 border border-slate-800">
                  <span className="text-slate-300 font-sans">Saldo brutto na koncie PPK</span>
                  <span className="text-white font-bold">{formatPLN(stats.currentValuePLN)}</span>
                </div>
                <div className="flex justify-between p-2 rounded-lg bg-slate-950 border border-slate-800">
                  <span className="text-slate-400 font-sans">− 100% dopłat państwa (wraca do Funduszu Pracy)</span>
                  <span className="text-rose-400">−{formatPLN(stats.stateForfeitedPLN)}</span>
                </div>
                <div className="flex justify-between p-2 rounded-lg bg-slate-950 border border-slate-800">
                  <span className="text-slate-400 font-sans">− 30% wpłat pracodawcy (trafia na Twoje konto ZUS)</span>
                  <span className="text-amber-300">−{formatPLN(stats.employerToZusPLN)}</span>
                </div>
                <div className="flex justify-between p-2 rounded-lg bg-slate-950 border border-slate-800">
                  <span className="text-slate-400 font-sans">− 19% podatek Belki od wypracowanego zysku</span>
                  <span className="text-rose-400">−{formatPLN(stats.belkaTaxPLN)}</span>
                </div>
                <div className="flex justify-between p-2.5 rounded-lg bg-emerald-950/40 border border-emerald-500/40">
                  <span className="text-emerald-300 font-sans font-bold">
                    Kwota wypłacana na konto bankowe + ekstra w ZUS:
                  </span>
                  <span className="text-emerald-300 font-bold">
                    {formatPLN(stats.earlyWithdrawalNetPLN)}
                  </span>
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-400">
                Uzupełnij wpłaty pracownika, pracodawcy i państwa (np. wklejając screen z MojePPK), aby automatycznie wyliczyć potrącenia ZUS, dopłat i podatku Belki.
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3 WAYS TO UPDATE PPK PANEL */}
      <div className="p-5 sm:p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-400" />
              <span>Aktualizuj i księguj swoje PPK</span>
            </h2>
            <p className="text-xs text-slate-400">
              Wybierz najwygodniejszy dla siebie sposób wpisywania danych PPK
            </p>
          </div>

          <div className="grid grid-cols-3 p-1 rounded-xl bg-slate-950 border border-slate-800 text-xs">
            <button
              type="button"
              onClick={() => setInputMode('scan')}
              className={`px-3 py-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer min-h-[40px] ${
                inputMode === 'scan'
                  ? 'bg-cyan-500 text-slate-950 font-bold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Zrzut (AI)</span>
            </button>

            <button
              type="button"
              onClick={() => setInputMode('salary')}
              className={`px-3 py-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer min-h-[40px] ${
                inputMode === 'salary'
                  ? 'bg-emerald-400 text-slate-950 font-bold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>Z pensji</span>
            </button>

            <button
              type="button"
              onClick={() => setInputMode('manual')}
              className={`px-3 py-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer min-h-[40px] ${
                inputMode === 'manual'
                  ? 'bg-slate-800 text-white font-bold border border-slate-700'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Briefcase className="w-3.5 h-3.5" />
              <span>Ręcznie</span>
            </button>
          </div>
        </div>

        {/* MODE 1: AI OCR SCREENSHOT SCANNER */}
        {inputMode === 'scan' && (
          <div className="space-y-4">
            <div className="p-5 rounded-xl bg-slate-950/90 border border-dashed border-cyan-500/40 text-center space-y-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void scanImageFile(file);
                  e.target.value = '';
                }}
              />

              <div className="w-12 h-12 rounded-xl bg-cyan-950/80 border border-cyan-500/30 text-cyan-400 flex items-center justify-center mx-auto">
                {isScanning ? (
                  <Loader2 className="w-6 h-6 animate-spin" />
                ) : (
                  <Upload className="w-6 h-6" />
                )}
              </div>

              <div>
                <p className="text-sm font-semibold text-white">
                  {isScanning
                    ? 'Analizuję zrzut ekranu z Twojego PPK...'
                    : 'Wgraj zrzut ekranu z MojePPK, PKO TFI, NN, PZU, Allianz albo wklej (Ctrl+V)'}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Sztuczna inteligencja automatycznie odczyta stan konta, wpłaty pracownika, wpłaty pracodawcy, dopłaty państwa i nazwę funduszu.
                </p>
              </div>

              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  disabled={isScanning}
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 text-slate-950 font-bold text-xs flex items-center gap-2 cursor-pointer min-h-[44px]"
                >
                  <Camera className="w-4 h-4" />
                  <span>{isScanning ? 'Odczytuję...' : 'Wybierz zdjęcie / screen z telefonu'}</span>
                </button>
              </div>
            </div>

            {scanError && (
              <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/40 text-xs text-rose-200">
                {scanError}
              </div>
            )}

            {scanPreview && (
              <div className="p-4 rounded-xl bg-slate-950 border border-emerald-500/40 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span className="text-sm font-bold text-white">
                      Odczytano dane ze zrzutu — sprawdź przed zapisem
                    </span>
                  </div>
                  {scanPreview.notes && (
                    <span className="text-xs text-slate-400">{scanPreview.notes}</span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">Instytucja</label>
                    <input
                      type="text"
                      value={scanPreview.institutionName}
                      onChange={(e) =>
                        setScanPreview({ ...scanPreview, institutionName: e.target.value })
                      }
                      className="w-full h-9 px-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-emerald-300 block mb-1">
                      Stan rachunku PPK (PLN)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={scanPreview.currentValuePLN}
                      onChange={(e) =>
                        setScanPreview({
                          ...scanPreview,
                          currentValuePLN: safeNum(e.target.value, 0),
                        })
                      }
                      className="w-full h-9 px-2.5 rounded-lg bg-slate-900 border border-emerald-500/50 text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-sky-300 block mb-1">
                      Wpłaty pracownika (PLN)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={scanPreview.employeeContributionsPLN}
                      onChange={(e) =>
                        setScanPreview({
                          ...scanPreview,
                          employeeContributionsPLN: safeNum(e.target.value, 0),
                        })
                      }
                      className="w-full h-9 px-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-emerald-300 block mb-1">
                      Wpłaty pracodawcy (PLN)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={scanPreview.employerContributionsPLN}
                      onChange={(e) =>
                        setScanPreview({
                          ...scanPreview,
                          employerContributionsPLN: safeNum(e.target.value, 0),
                        })
                      }
                      className="w-full h-9 px-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-amber-300 block mb-1">
                      Dopłaty państwa (PLN)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={scanPreview.stateSubsidiesPLN}
                      onChange={(e) =>
                        setScanPreview({
                          ...scanPreview,
                          stateSubsidiesPLN: safeNum(e.target.value, 0),
                        })
                      }
                      className="w-full h-9 px-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
                  {previewImgUrl && (
                    <img
                      src={previewImgUrl}
                      alt="Podgląd zrzutu PPK"
                      className="h-14 rounded-lg border border-slate-700 object-cover"
                    />
                  )}
                  <div className="flex items-center gap-2 ml-auto">
                    <button
                      type="button"
                      onClick={() => {
                        setScanPreview(null);
                        setPreviewImgUrl(null);
                      }}
                      className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
                    >
                      Odrzuć
                    </button>
                    <button
                      type="button"
                      onClick={handleApplyScannedPPK}
                      className="px-4 py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-bold cursor-pointer min-h-[40px]"
                    >
                      Zastosuj dane do mojego PPK
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* MODE 2: SALARY CALCULATOR & 1-CLICK MONTHLY BOOKING */}
        {inputMode === 'salary' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Twoje wynagrodzenie brutto (PLN)
                </label>
                <input
                  type="number"
                  min="0"
                  step="50"
                  value={salaryGross}
                  onChange={(e) => setSalaryGross(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-slate-950 border border-slate-700 text-white font-mono tabular-nums focus:outline-none focus:border-emerald-400"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Stawka pracownika: <strong className="text-sky-300 font-mono">{employeePct.toFixed(1)}%</strong>
                </label>
                <div className="flex gap-1.5">
                  {[0.5, 2.0, 2.5, 4.0].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setEmployeePct(v)}
                      className={`flex-1 h-10 rounded-lg font-mono font-bold text-xs cursor-pointer transition-colors ${
                        Math.abs(employeePct - v) < 0.05
                          ? 'bg-sky-400 text-slate-950'
                          : 'bg-slate-950 border border-slate-800 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {v}%
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Stawka pracodawcy: <strong className="text-emerald-300 font-mono">{employerPct.toFixed(1)}%</strong>
                </label>
                <div className="flex gap-1.5">
                  {[1.5, 2.0, 2.5, 4.0].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setEmployerPct(v)}
                      className={`flex-1 h-10 rounded-lg font-mono font-bold text-xs cursor-pointer transition-colors ${
                        Math.abs(employerPct - v) < 0.05
                          ? 'bg-emerald-400 text-slate-950'
                          : 'bg-slate-950 border border-slate-800 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {v}%
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Twój próg podatkowy PIT
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {([12, 32] as const).map((rate) => (
                    <button
                      key={rate}
                      type="button"
                      onClick={() => setPitRate(rate)}
                      className={`h-10 rounded-lg font-mono font-bold text-xs cursor-pointer transition-colors ${
                        pitRate === rate
                          ? 'bg-cyan-400 text-slate-950'
                          : 'bg-slate-950 border border-slate-800 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      PIT {rate}%
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Monthly Cashflow Preview Strip */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs font-mono tabular-nums">
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                <span className="text-[11px] text-slate-400 font-sans block">
                  Realny koszt z Twojej pensji netto:
                </span>
                <div className="text-lg font-bold text-white">
                  −{formatPLN(liveSalaryPreview.monthlyNetSalaryCostPLN)} / mc
                </div>
                <span className="text-[11px] text-slate-500 font-sans block">
                  ({formatPLN(liveSalaryPreview.monthlyEmployeePLN)} składka + {formatPLN(liveSalaryPreview.monthlyPitOnEmployerPLN)} PIT od pracodawcy)
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950 border border-emerald-500/30 space-y-1">
                <span className="text-[11px] text-emerald-300 font-sans block">
                  Co miesiąc wpływa na PPK:
                </span>
                <div className="text-lg font-bold text-emerald-400">
                  +{formatPLN(liveSalaryPreview.monthlyTotalAddedToPPKPLN)} / mc
                </div>
                <span className="text-[11px] text-slate-400 font-sans block">
                  (Twoje {formatPLN(liveSalaryPreview.monthlyEmployeePLN)} + Pracodawca {formatPLN(liveSalaryPreview.monthlyEmployerPLN)})
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950 border border-cyan-500/30 space-y-1">
                <span className="text-[11px] text-cyan-300 font-sans block">
                  Natychmiastowy zysk w dniu wypłaty:
                </span>
                <div className="text-lg font-bold text-cyan-400">
                  +{formatPLN(liveSalaryPreview.monthlyInstantGainPLN)} ({formatPercent(liveSalaryPreview.monthlyInstantBonusPercent)})
                </div>
                <span className="text-[11px] text-slate-400 font-sans block">
                  +240 zł od państwa raz w roku
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleBookMonthlySalaryContribution}
                className="px-4 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs flex items-center gap-2 cursor-pointer min-h-[44px]"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>
                  Zaksięguj składkę za miesiąc (+{formatPLN(liveSalaryPreview.monthlyTotalAddedToPPKPLN)})
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleAddStateBonus(240, 'Dopłata roczna od państwa (+240 zł)')}
                className="px-3.5 py-2.5 rounded-xl bg-amber-950/70 hover:bg-amber-900/60 border border-amber-500/40 text-amber-200 font-semibold text-xs cursor-pointer min-h-[44px]"
              >
                + Dopłata roczna (240 zł)
              </button>

              <button
                type="button"
                onClick={() => handleAddStateBonus(250, 'Wpłata powitalna od państwa (+250 zł)')}
                className="px-3.5 py-2.5 rounded-xl bg-amber-950/70 hover:bg-amber-900/60 border border-amber-500/40 text-amber-200 font-semibold text-xs cursor-pointer min-h-[44px]"
              >
                + Wpłata powitalna (250 zł)
              </button>

              <button
                type="button"
                onClick={handleSaveSalaryConfig}
                className="ml-auto px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs cursor-pointer min-h-[44px]"
              >
                Zapisz same stawki pensji
              </button>
            </div>
          </div>
        )}

        {/* MODE 3: MANUAL FULL EDIT */}
        {inputMode === 'manual' && (
          <form onSubmit={handleSaveManualFull} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-emerald-300 mb-1">
                  Aktualna wartość rachunku PPK (PLN)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={manualValue}
                  onChange={(e) => setManualValue(e.target.value)}
                  placeholder="np. 15420.50"
                  className="w-full h-10 px-3 rounded-lg bg-slate-950 border border-emerald-500/40 text-white font-mono tabular-nums focus:outline-none focus:border-emerald-400"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-sky-300 mb-1">
                  Suma wpłat pracownika (PLN)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={manualEmployee}
                  onChange={(e) => setManualEmployee(e.target.value)}
                  placeholder="np. 7200.00"
                  className="w-full h-10 px-3 rounded-lg bg-slate-950 border border-slate-700 text-white font-mono tabular-nums focus:outline-none focus:border-sky-400"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-emerald-300 mb-1">
                  Suma wpłat pracodawcy (PLN)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={manualEmployer}
                  onChange={(e) => setManualEmployer(e.target.value)}
                  placeholder="np. 5400.00"
                  className="w-full h-10 px-3 rounded-lg bg-slate-950 border border-slate-700 text-white font-mono tabular-nums focus:outline-none focus:border-emerald-400"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-amber-300 mb-1">
                  Dopłaty od państwa (PLN)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={manualState}
                  onChange={(e) => setManualState(e.target.value)}
                  placeholder="np. 970.00 (250 + 3×240)"
                  className="w-full h-10 px-3 rounded-lg bg-slate-950 border border-slate-700 text-white font-mono tabular-nums focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end text-xs">
              <div className="flex-1">
                <label className="block text-[11px] text-slate-400 mb-1">
                  Notatka do wpisu (opcjonalnie)
                </label>
                <input
                  type="text"
                  value={manualNote}
                  onChange={(e) => setManualNote(e.target.value)}
                  placeholder="np. Stan z MojePPK po wypłacie za ten miesiąc"
                  className="w-full h-10 px-3 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 focus:outline-none focus:border-slate-600"
                />
              </div>

              <button
                type="submit"
                className="px-5 h-10 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs cursor-pointer shrink-0 min-h-[44px]"
              >
                Zapisz i zaktualizuj PPK
              </button>
            </div>
          </form>
        )}
      </div>

      {/* MULTI-YEAR PPK PROJECTION */}
      <div className="p-5 sm:p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Building2 className="w-4 h-4 text-cyan-400" />
              <span>Prognoza wzrostu Twojego PPK (z pensją {formatPLN(stats.grossSalaryPLN, false)} brutto)</span>
            </h2>
            <p className="text-xs text-slate-400">
              Uwzględnia bieżący kapitał ({formatPLN(stats.currentValuePLN)}), comiesięczne wpłaty ({formatPLN(stats.monthlyTotalAddedToPPKPLN)}/mc) oraz +240 zł rocznie od państwa.
            </p>
          </div>

          <div className="flex items-center gap-3 text-xs bg-slate-950 px-3 py-2 rounded-xl border border-slate-800">
            <span className="text-slate-400 whitespace-nowrap">Zwrot funduszu:</span>
            <input
              type="range"
              min="3"
              max="10"
              step="0.5"
              value={stats.expectedReturnPercent}
              onChange={(e) =>
                onUpdateGoals({
                  ppk: { ...ppk, expectedReturnPercent: Number(e.target.value) },
                })
              }
              className="w-28 accent-cyan-400 cursor-pointer"
            />
            <span className="font-mono font-bold text-cyan-400 w-12 text-right">
              {stats.expectedReturnPercent.toFixed(1)}%
            </span>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-800">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-950 text-slate-400 font-mono uppercase text-[11px] border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-3">Za ile lat</th>
                <th className="py-2.5 px-3 text-right">Twoje wpłaty</th>
                <th className="py-2.5 px-3 text-right text-emerald-300">Pracodawca</th>
                <th className="py-2.5 px-3 text-right text-amber-300">Państwo</th>
                <th className="py-2.5 px-3 text-right text-indigo-300">Zysk TFI</th>
                <th className="py-2.5 px-3 text-right text-white">Prognoza Łącznie</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
              {stats.projections.map((row) => (
                <tr key={row.years} className="hover:bg-slate-800/40 transition-colors">
                  <td className="py-2.5 px-3 font-bold text-slate-200">Za {row.years} lat</td>
                  <td className="py-2.5 px-3 text-right text-sky-300">
                    {formatPLN(row.projectedEmployeePLN, false)}
                  </td>
                  <td className="py-2.5 px-3 text-right text-emerald-300">
                    {formatPLN(row.projectedEmployerPLN, false)}
                  </td>
                  <td className="py-2.5 px-3 text-right text-amber-300">
                    {formatPLN(row.projectedStatePLN, false)}
                  </td>
                  <td className="py-2.5 px-3 text-right text-indigo-300">
                    +{formatPLN(row.projectedFundProfitPLN, false)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-bold text-emerald-400">
                    {formatPLN(row.projectedValuePLN, false)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* PPK HISTORY LOG */}
      <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <History className="w-4 h-4 text-slate-400" />
            <span>Historia aktualizacji i wpłat PPK ({ppk.history.length})</span>
          </h2>
          {ppk.lastUpdatedAt && (
            <span className="text-[11px] font-mono text-slate-500">
              Ostatnia zmiana: {new Date(ppk.lastUpdatedAt).toLocaleString('pl-PL')}
            </span>
          )}
        </div>

        {ppk.history.length === 0 ? (
          <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 text-xs text-slate-400 text-center">
            Brak zapisanych wpisów PPK. Wgraj screen z MojePPK, zaksięguj pensję lub wpisz aktualne saldo powyżej.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-950 text-slate-400 font-mono uppercase text-[11px] border-b border-slate-800">
                <tr>
                  <th className="py-2 px-3">Data</th>
                  <th className="py-2 px-3">Typ</th>
                  <th className="py-2 px-3">Opis</th>
                  <th className="py-2 px-3 text-right">Zmiana wpłat</th>
                  <th className="py-2 px-3 text-right">Stan PPK po wpisie</th>
                  <th className="py-2 px-3 text-center">Usuń</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                {ppk.history.map((item) => {
                  const totalDelta =
                    item.employeeDeltaPLN + item.employerDeltaPLN + item.stateDeltaPLN;
                  return (
                    <tr key={item.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-2 px-3 text-slate-400">{item.date}</td>
                      <td className="py-2 px-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            item.type === 'salary'
                              ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/30'
                              : item.type === 'state_bonus'
                                ? 'bg-amber-950 text-amber-300 border border-amber-500/30'
                                : 'bg-cyan-950 text-cyan-300 border border-cyan-500/30'
                          }`}
                        >
                          {item.type === 'salary'
                            ? 'Pensja'
                            : item.type === 'state_bonus'
                              ? 'Państwo'
                              : item.type === 'balance_sync'
                                ? 'Stan konta'
                                : 'Korekta'}
                        </span>
                      </td>
                      <td className="py-2 px-3 font-sans text-slate-300">{item.note || '—'}</td>
                      <td className="py-2 px-3 text-right text-slate-300">
                        {totalDelta !== 0
                          ? `${totalDelta > 0 ? '+' : ''}${formatPLN(totalDelta)}`
                          : 'Synchronizacja'}
                      </td>
                      <td className="py-2 px-3 text-right font-bold text-white">
                        {formatPLN(item.currentValuePLN)}
                      </td>
                      <td className="py-2 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleDeleteHistoryEntry(item.id)}
                          className="p-1.5 rounded text-slate-500 hover:text-rose-400 hover:bg-slate-800 transition-colors cursor-pointer"
                          title="Usuń wpis z historii"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
