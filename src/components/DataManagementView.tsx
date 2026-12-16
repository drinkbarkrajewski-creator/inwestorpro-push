import React, { useRef, useState } from 'react';
import {
  Download,
  Upload,
  RotateCcw,
  Trash2,
  FileSpreadsheet,
  FileCode,
  ShieldCheck,
  Database,
  CheckCircle,
  AlertTriangle,
  Globe,
  Smartphone,
  Copy,
  ExternalLink,
  Calendar,
  WifiOff,
} from 'lucide-react';
import { CurrencyRates, Transaction, UserGoals } from '../types/investment';
import {
  calculateBondValues,
  calculateETFValues,
  getTodayISODate,
  safeFixed,
} from '../utils/calculations';
import { generateXtbTemplateCsv } from '../utils/xtbParser';
import { useServiceWorkerStatus } from '../utils/pwaOffline';
import { usePWAInstall } from '../utils/usePWAInstall';
import { IPhoneInstallModal } from './PWAInstallButton';

interface DataManagementViewProps {
  transactions: Transaction[];
  goals: UserGoals;
  rates: CurrencyRates;
  onImportData: (data: { transactions: Transaction[]; goals?: UserGoals; rates?: CurrencyRates }) => void;
  onResetToDefault: () => void;
  onClearAll: () => void;
  onDeleteByDateRange: (fromDate: string, toDate: string) => number;
  onOpenXtbImporter?: () => void;
}

export const DataManagementView: React.FC<DataManagementViewProps> = ({
  transactions,
  goals,
  rates,
  onImportData,
  onResetToDefault,
  onClearAll,
  onDeleteByDateRange,
  onOpenXtbImporter,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState<boolean>(false);
  const [confirmClear, setConfirmClear] = useState<boolean>(false);
  const [deleteFromDate, setDeleteFromDate] = useState<string>('');
  const [deleteToDate, setDeleteToDate] = useState<string>('');
  const [confirmRangeDelete, setConfirmRangeDelete] = useState<boolean>(false);
  const [showIPhoneModal, setShowIPhoneModal] = useState<boolean>(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const swStatus = useServiceWorkerStatus();
  const { isInstalled } = usePWAInstall();

  const hasRangeFilter = Boolean(deleteFromDate.trim() || deleteToDate.trim());
  const rangeMatchingTransactions = hasRangeFilter
    ? transactions.filter((t) => {
        const d = (t.date || '').slice(0, 10);
        if (!d) return false;
        if (deleteFromDate.trim() && d < deleteFromDate.trim()) return false;
        if (deleteToDate.trim() && d > deleteToDate.trim()) return false;
        return true;
      })
    : [];

  const showNotification = (text: string, type: 'success' | 'error' = 'success') => {
    setNotification({ text, type });
    setTimeout(() => {
      setNotification(null);
    }, 3500);
  };

  // 1. Export JSON
  const handleExportJSON = () => {
    const dataToExport = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      transactions,
      goals,
      rates,
    };
    const jsonStr = JSON.stringify(dataToExport, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `inwestorpro-kopia-portfela-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showNotification('Pobrano plik kopii zapasowej JSON');
  };

  // 2. Export CSV
  const handleExportCSV = () => {
    const headers = [
      'ID',
      'Typ',
      'Rachunek (IKE/IKZE/Standard)',
      'Data zakupu',
      'Ticker/Kod',
      'Nazwa',
      'Liczba sztuk',
      'Cena zakupu',
      'Waluta',
      'Zainwestowano (PLN)',
      'Aktualna wycena (PLN)',
      'Zysk netto (PLN)',
      'Notatka',
    ];

    const rows = transactions.map((t) => {
      let investedPLN = 0;
      let currentValPLN = 0;
      let netGainPLN = 0;

      if (t.type === 'bond' && t.bondDetails) {
        const res = calculateBondValues(t.bondDetails, t.quantity, t.date, goals.expectedInflationPercent, getTodayISODate(), t.accountType);
        investedPLN = res.nominalInvested;
        currentValPLN = res.currentValueNet;
        netGainPLN = res.accruedInterestNet;
      } else if (t.type === 'etf') {
        const res = calculateETFValues(t, rates);
        investedPLN = res.nominalInvestedPLN;
        currentValPLN = res.currentValuePLN;
        netGainPLN = res.profitNetPLN;
      }

      return [
        `"${t.id}"`,
        `"${t.type === 'bond' ? 'Obligacja Skarbowa' : 'ETF'}"`,
        `"${t.accountType || 'STANDARD'}"`,
        `"${t.date}"`,
        `"${t.ticker}"`,
        `"${t.name.replace(/"/g, '""')}"`,
        t.quantity,
        t.purchasePrice,
        `"${t.currency}"`,
        safeFixed(investedPLN, 2),
        safeFixed(currentValPLN, 2),
        safeFixed(netGainPLN, 2),
        `"${(t.notes || '').replace(/"/g, '""')}"`,
      ].join(';');
    });

    const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `inwestorpro-transakcje-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showNotification('Pobrano plik arkusza CSV');
  };

  // 3. Import JSON
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        const parsed = JSON.parse(content);
        if (Array.isArray(parsed.transactions)) {
          onImportData({
            transactions: parsed.transactions,
            goals: parsed.goals,
            rates: parsed.rates,
          });
          showNotification('Pomyślnie zaimportowano bazę portfela!');
        } else if (Array.isArray(parsed)) {
          onImportData({ transactions: parsed });
          showNotification('Pomyślnie zaimportowano transakcje!');
        } else {
          showNotification('Niepoprawny format pliku JSON.', 'error');
        }
      } catch (err) {
        showNotification('Błąd podczas odczytu pliku JSON.', 'error');
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center text-slate-200">
          <Database className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight">
            Kopia Zapasowa i Zarządzanie Danymi
          </h1>
          <p className="text-xs text-slate-400">
            Eksportuj, importuj oraz synchronizuj swoje dane inwestycyjne w pamięci lokalnej
          </p>
        </div>
      </div>

      {notification && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
            notification.type === 'success'
              ? 'bg-emerald-950/70 border-emerald-500/50 text-emerald-300'
              : 'bg-rose-950/70 border-rose-500/50 text-rose-300'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span>{notification.text}</span>
        </div>
      )}

      {/* DARMOWA DOMENA, LINK I APLIKACJA NA IPHONE OFFLINE (PWA) */}
      <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/30 border border-emerald-500/40 space-y-4 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-white">Aplikacja na iPhone (Tryb Offline) & Adres WWW</h2>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
                    swStatus === 'ready'
                      ? 'bg-emerald-950 text-emerald-300 border-emerald-700/60'
                      : 'bg-cyan-950 text-cyan-300 border-cyan-700/60'
                  }`}
                >
                  {swStatus === 'ready' ? 'GOTOWA OFFLINE ✓' : 'CACHE SW AKTYWNY'}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Instalowana na ekranie głównym iPhone’a bez paska Safari — działa i liczy cały portfel również bez Internetu
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`/api/ios-profile?origin=${encodeURIComponent(
                typeof window !== 'undefined' ? window.location.origin : ''
              )}`}
              download="InwestorPro.mobileconfig"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-400 hover:bg-emerald-300 text-slate-950 transition-colors cursor-pointer shadow-sm"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Pobierz plik na iPhone (.mobileconfig)</span>
            </a>
            <a
              href="/api/mobile-project.zip"
              download="InwestorPro-Mobile-Projekt.zip"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyan-950/90 hover:bg-cyan-900/80 border border-cyan-600/60 text-cyan-200 transition-colors cursor-pointer"
            >
              <FileCode className="w-3.5 h-3.5 text-cyan-400" />
              <span>Paczka .IPA / .APK (.zip)</span>
            </a>
            <button
              type="button"
              onClick={() => setShowIPhoneModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors cursor-pointer"
            >
              <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
              <span>Instrukcja</span>
            </button>
          </div>
        </div>

        {/* Live Offline Readiness Status Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px] font-mono">
          <div className="px-3 py-2 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between">
            <span className="text-slate-400 flex items-center gap-1.5">
              <WifiOff className="w-3.5 h-3.5 text-emerald-400" />
              <span>Tryb Offline (SW):</span>
            </span>
            <span className={swStatus === 'ready' ? 'text-emerald-400 font-bold' : 'text-cyan-300 font-bold'}>
              {swStatus === 'ready' ? 'Zapisano ✓' : 'Przygotowanie...'}
            </span>
          </div>
          <div className="px-3 py-2 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between">
            <span className="text-slate-400">Tryb uruchomienia:</span>
            <span className={isInstalled ? 'text-emerald-400 font-bold' : 'text-slate-200 font-bold'}>
              {isInstalled ? 'Aplikacja iOS ✓' : 'Przeglądarka'}
            </span>
          </div>
          <div className="px-3 py-2 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between">
            <span className="text-slate-400">Dane na urządzeniu:</span>
            <span className="text-emerald-400 font-bold">{transactions.length} poz. lokalnie ✓</span>
          </div>
        </div>

        {/* URL Display Bar */}
        <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-3 text-xs font-mono">
          <div className="flex items-center gap-2 overflow-hidden text-emerald-300 truncate">
            <span className="text-slate-500 select-none">HTTPS://</span>
            <span className="truncate select-all font-semibold">
              {typeof window !== 'undefined' ? window.location.host : 'inwestorpro.app'}
            </span>
          </div>
          <span className="text-[11px] text-slate-500 font-sans shrink-0 hidden sm:inline">
            Otwórz ten adres bezpośrednio w Safari na iPhonie
          </span>
        </div>

        {/* PWA & Mobile Installation Guide */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 text-xs">
          <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-1.5">
            <span className="font-semibold text-slate-200 flex items-center gap-1.5">
              <Smartphone className="w-4 h-4 text-cyan-400" />
              Jak zainstalować jako pełnoprawną aplikację na iPhone:
            </span>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              1. Otwórz ten adres bezpośrednio w systemowym <strong>Safari</strong> (nie w oknie wewnątrz innej aplikacji).<br/>
              2. Stuknij ikonę udostępniania na dole ekranu (kwadrat ze strzałką w górę).<br/>
              3. Wybierz <strong>„Do ekranu początkowego”</strong> i kliknij <strong>„Dodaj”</strong>.<br/>
              Aplikacja zainstaluje się z własną ikoną, uruchamia bez paska Safari i działa również w trybie samolotowym offline!
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-1.5">
            <span className="font-semibold text-slate-200 flex items-center gap-1.5">
              <Globe className="w-4 h-4 text-emerald-400" />
              Synchronizacja Offline ↔ Chmura & Własna domena:
            </span>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              1. Wszystkie obliczenia obligacji, ETF, wykresy i dodawane zakupy działają w pamięci iPhone’a bez dostępu do sieci.<br/>
              2. Po odzyskaniu zasięgu zmiany automatycznie synchronizują się z chmurą Google. Pobieranie nowych kursów NBP i cen giełdy działa online.
            </p>
          </div>
        </div>
      </div>

      <IPhoneInstallModal isOpen={showIPhoneModal} onClose={() => setShowIPhoneModal(false)} />

      {/* SZYBKIE POBIERANIE DANYCH Z XTB / LIBREOFFICE / GOOGLE SHEETS */}
      <div className="p-5 sm:p-6 rounded-2xl bg-slate-900 border border-cyan-500/40 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-cyan-950 border border-cyan-500/40 text-cyan-400 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                Szybkie Pobieranie i Wysyłanie Danych z XTB
              </h2>
              <p className="text-xs text-slate-400">
                Najkrótsza droga do aktualizacji portfela — wybierz formę, która jest dla Ciebie najwygodniejsza
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const csv = generateXtbTemplateCsv();
                const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'szablon-xtb-inwestorpro.csv';
                a.click();
                URL.revokeObjectURL(url);
                showNotification('Pobrano gotowy szablon XTB (.csv) dla LibreOffice i Google Sheets');
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-cyan-400" />
              <span>Pobierz szablon (.csv)</span>
            </button>

            {onOpenXtbImporter && (
              <button
                type="button"
                onClick={onOpenXtbImporter}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-400 hover:bg-emerald-300 text-slate-950 transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Otwórz Importer XTB</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1">
            <span className="font-bold text-emerald-400 block">1. Plik Excel z XTB (.xlsx / .ods)</span>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              W XTB wyeksportuj raport (<strong className="text-slate-200">Otwarte pozycje + Operacje gotówkowe</strong>) i wrzuć cały plik <code>.xlsx</code> lub <code>.ods</code> w „Zczytaj z XTB”. Aplikacja odczyta oba arkusze naraz, pominie duplikaty po Position ID oraz odświeży kursy i wolną gotówkę.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1">
            <span className="font-bold text-cyan-400 block">2. Google Sheets lub LibreOffice (Ctrl+C)</span>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              Wklej link do swojego udostępnionego Google Sheets (zapamiętywany na stałe do 1-klikowej synchronizacji) albo skopiuj wiersze z LibreOffice Calc i kliknij <strong className="text-slate-200">„Wklej ze schowka”</strong>.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1">
            <span className="font-bold text-slate-200 block">3. Szybka wiadomość lub zrzut z telefonu</span>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              Z telefonu najlepiej wysłać zrzut z zakładki <strong className="text-slate-200">Portfel → Otwarte pozycje</strong> (widać tam ticker, wolumen, cenę otwarcia i aktualną wycenę).
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
        {/* Card 1: Export */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
          <div className="flex items-center gap-2">
            <Download className="w-5 h-5 text-emerald-400" />
            <h2 className="text-sm font-semibold text-white">Eksport Danych</h2>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Pobierz pełną kopię bezpieczeństwa swojego portfela na dysk. Możesz otworzyć ją w arkuszu kalkulacyjnym (CSV) lub przywrócić w aplikacji w dowolnym momencie (JSON).
          </p>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              onClick={handleExportJSON}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold transition-colors border border-slate-700 cursor-pointer"
            >
              <FileCode className="w-4 h-4 text-cyan-400" />
              <span>Eksportuj JSON (Pełna kopia)</span>
            </button>
            <button
              onClick={handleExportCSV}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold transition-colors border border-slate-700 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
              <span>Eksportuj CSV (Excel)</span>
            </button>
          </div>
        </div>

        {/* Card 2: Import */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
          <div className="flex items-center gap-2">
            <Upload className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-semibold text-white">Importuj Kopię (JSON)</h2>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Wczytaj wcześniej wyeksportowany plik JSON, aby natychmiast odtworzyć swój portfel, obligacje skarbowe i cele.
          </p>

          <input
            type="file"
            ref={fileInputRef}
            accept=".json"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            onClick={() => fileInputRef.current?.click()}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-950/70 border border-cyan-800/80 hover:bg-cyan-900/50 text-cyan-300 text-xs font-semibold transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>Wybierz plik JSON z dysku</span>
          </button>
        </div>

        {/* Card 3: Sample Data Reset */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
          <div className="flex items-center gap-2">
            <RotateCcw className="w-5 h-5 text-amber-400" />
            <h2 className="text-sm font-semibold text-white">Portfel Bazowy XTB IKE (8 678,81 zł)</h2>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Przywróć czysty portfel XTB IKE (Core MSCI World + Core MSCI EM IMI + gotówka IKE 20,39 zł, zgodny z wyceną 8 678,81 zł).
          </p>

          {confirmReset ? (
            <div className="p-3 rounded-xl bg-cyan-950/50 border border-cyan-800/60 space-y-2">
              <span className="text-xs text-cyan-300 font-semibold block">
                Przywrócić czysty portfel z pozycji XTB (8 678,81 zł)?
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    onResetToDefault();
                    setConfirmReset(false);
                    showNotification('Wczytano portfel XTB IKE (8 678,81 zł)');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors cursor-pointer"
                >
                  Tak, przywróć
                </button>
                <button
                  onClick={() => setConfirmReset(false)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs font-medium transition-colors cursor-pointer"
                >
                  Anuluj
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setConfirmReset(true)}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 text-xs font-semibold transition-colors border border-slate-700 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 text-emerald-400" />
              <span>Przywróć domyślny portfel XTB IKE (8 678,81 zł)</span>
            </button>
          )}
        </div>

        {/* Card 4: Data Deletion (2 Options: Delete All OR Delete by Date Range) */}
        <div className="md:col-span-2 p-5 sm:p-6 rounded-2xl bg-slate-900 border border-rose-500/30 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-rose-950/80 border border-rose-500/40 flex items-center justify-center text-rose-400 shrink-0">
                <Trash2 className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Usuwanie Danych Portfela (2 opcje)
                </h2>
                <p className="text-xs text-slate-400">
                  Usuń wszystkie dane całkowicie (lokalnie i w chmurze) albo wyczyść wyłącznie transakcje z wybranego zakresu dat.
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-[11px] font-mono text-slate-300">
              Aktualnie w portfelu: <strong className="text-white">{transactions.length}</strong> pozycji
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Option 1: Delete ALL Data */}
            <div className="p-4 rounded-xl bg-slate-950/70 border border-rose-900/50 space-y-3 flex flex-col justify-between">
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-800/70 text-[10px] font-mono font-bold uppercase">
                  Opcja 1 · Pełne czyszczenie
                </span>
                <h3 className="text-sm font-bold text-white">Usuń wszystkie dane</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Trwale usuwa wszystkie transakcje, gotówkę IKE, lokalne kopie robocze w przeglądarce oraz czyści zapis portfela w Google Firestore, aby nic nie wróciło po odświeżeniu.
                </p>
              </div>

              {confirmClear ? (
                <div
                  key="confirm-clear-all"
                  className="p-3 rounded-xl bg-rose-950/60 border border-rose-800/80 space-y-2.5"
                >
                  <span className="text-xs text-rose-200 font-semibold block">
                    Czy na pewno trwale usunąć WSZYSTKIE dane ({transactions.length} pozycji i gotówkę)?
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClearAll();
                        setConfirmClear(false);
                        setConfirmRangeDelete(false);
                        showNotification('Usunięto wszystkie dane portfela (pamięć przeglądarki i chmura)');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs transition-colors cursor-pointer"
                    >
                      Tak, usuń wszystkie dane
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition-colors cursor-pointer"
                    >
                      Anuluj
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  key="btn-clear-all"
                  onClick={() => {
                    setConfirmClear(true);
                    setConfirmRangeDelete(false);
                  }}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-950/50 border border-rose-700/70 hover:bg-rose-900/50 text-rose-200 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4 text-rose-400" />
                  <span>Usuń wszystkie dane</span>
                </button>
              )}
            </div>

            {/* Option 2: Delete by Date Range */}
            <div className="p-4 rounded-xl bg-slate-950/70 border border-amber-900/40 space-y-3 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-800/70 text-[10px] font-mono font-bold uppercase">
                    Opcja 2 · Zakres dat
                  </span>
                  <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-amber-400" />
                    <span>Usuń dane z wybranego zakresu dat</span>
                  </h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Podaj datę początkową, końcową lub obie — usunięte zostaną tylko transakcje z tego okresu.
                  </p>
                </div>

                {/* Date inputs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-400 font-medium block">Od daty:</label>
                    <input
                      type="date"
                      value={deleteFromDate}
                      onChange={(e) => {
                        setDeleteFromDate(e.target.value);
                        setConfirmRangeDelete(false);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono text-xs focus:border-amber-500 focus:outline-hidden"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-400 font-medium block">Do daty:</label>
                    <input
                      type="date"
                      value={deleteToDate}
                      onChange={(e) => {
                        setDeleteToDate(e.target.value);
                        setConfirmRangeDelete(false);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono text-xs focus:border-amber-500 focus:outline-hidden"
                    />
                  </div>
                </div>

                {/* Quick presets */}
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-slate-500">Szybkie skróty:</span>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteFromDate('');
                      setDeleteToDate('2024-12-31');
                      setConfirmRangeDelete(false);
                    }}
                    className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 cursor-pointer"
                  >
                    Do końca 2024
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteFromDate('2024-01-01');
                      setDeleteToDate('2024-12-31');
                      setConfirmRangeDelete(false);
                    }}
                    className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 cursor-pointer"
                  >
                    Rok 2024
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteFromDate('2025-01-01');
                      setDeleteToDate('2025-12-31');
                      setConfirmRangeDelete(false);
                    }}
                    className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 cursor-pointer"
                  >
                    Rok 2025
                  </button>
                  {hasRangeFilter && (
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteFromDate('');
                        setDeleteToDate('');
                        setConfirmRangeDelete(false);
                      }}
                      className="px-2 py-0.5 rounded bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                    >
                      Wyczyść pola
                    </button>
                  )}
                </div>

                {hasRangeFilter && (
                  <div className="px-3 py-2 rounded-lg bg-slate-900/90 border border-slate-800 text-xs font-mono flex items-center justify-between">
                    <span className="text-slate-400">Dopasowane pozycje:</span>
                    <span
                      className={
                        rangeMatchingTransactions.length > 0
                          ? 'text-amber-300 font-bold'
                          : 'text-slate-500'
                      }
                    >
                      {rangeMatchingTransactions.length} szt.
                    </span>
                  </div>
                )}
              </div>

              {confirmRangeDelete && rangeMatchingTransactions.length > 0 ? (
                <div
                  key="confirm-clear-range"
                  className="p-3 rounded-xl bg-amber-950/50 border border-amber-700/70 space-y-2.5"
                >
                  <span className="text-xs text-amber-200 font-semibold block">
                    Usunąć {rangeMatchingTransactions.length} pozycji z wybranego zakresu dat?
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const removed = onDeleteByDateRange(deleteFromDate, deleteToDate);
                        setConfirmRangeDelete(false);
                        if (removed > 0) {
                          setDeleteFromDate('');
                          setDeleteToDate('');
                          showNotification(`Usunięto ${removed} pozycji z wybranego zakresu dat`);
                        } else {
                          showNotification('Brak transakcji w podanym zakresie dat', 'error');
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors cursor-pointer"
                    >
                      Tak, usuń ({rangeMatchingTransactions.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmRangeDelete(false)}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition-colors cursor-pointer"
                    >
                      Anuluj
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  key="btn-clear-range"
                  disabled={!hasRangeFilter || rangeMatchingTransactions.length === 0}
                  onClick={() => {
                    setConfirmRangeDelete(true);
                    setConfirmClear(false);
                  }}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-950/40 border border-amber-700/60 hover:bg-amber-900/40 disabled:opacity-40 disabled:cursor-not-allowed text-amber-200 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Calendar className="w-4 h-4 text-amber-400" />
                  <span>
                    {hasRangeFilter
                      ? `Usuń pozycje z zakresu (${rangeMatchingTransactions.length})`
                      : 'Wybierz datę Od / Do powyżej'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
