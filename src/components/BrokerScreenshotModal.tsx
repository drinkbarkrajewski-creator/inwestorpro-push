import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  X,
  Camera,
  Upload,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Trash2,
  RefreshCw,
  Shield,
  Check,
  FileSpreadsheet,
  ClipboardPaste,
  Tag,
  Info,
  Link2,
  Download,
  Coins,
} from 'lucide-react';
import { AccountType, Currency, CurrencyRates, Transaction } from '../types/investment';
import { formatPLN, safeFixed, safeNum } from '../utils/calculations';
import { NumericDraftInput, parsePolishNumber } from './NumericDraftInput';
import {
  generateXtbTemplateCsv,
  parseXtbSpreadsheetText,
  parseXtbWorkbookBuffer,
  XTB_ETF_PRESETS,
  XtbParseResult,
} from '../utils/xtbParser';

export interface XTBImportItem {
  id: string;
  positionId?: string;
  operationId?: string;
  ticker: string;
  instrumentName: string;
  currency: Currency;
  quantity: number;
  purchasePrice: number;
  currentPrice?: number;
  marketValue?: number;
  profitNet?: number;
  profitPercent?: number;
  date: string; // YYYY-MM-DD
  openTime?: string; // YYYY-MM-DD HH:mm:ss
  comment?: string;
  isDuplicate: boolean;
  duplicateReason?: string;
  selected: boolean;
  isDateEstimated?: boolean;
  estimatedDateReason?: string;
  category?: string;
  accountType?: AccountType;
  customExchangeRate?: number;
  // Original snapshot before user inline edits
  originalTicker?: string;
  originalDate?: string;
  originalQuantity?: number;
  originalPurchasePrice?: number;
  isEdited?: boolean;
}

export interface XtbTransactionUpdate {
  positionId?: string;
  originalTicker: string;
  originalDate: string;
  originalQuantity: number;
  originalPurchasePrice: number;
  quantity: number;
  purchasePrice: number;
  currentPrice?: number;
  currency: Currency;
  exchangeRate: number;
  date: string;
  accountType: AccountType;
}

export interface XtbImportMetadata {
  freeCashPLN?: number;
  annualSavedSoFarPLN?: number;
  exchangeRateOverridesByPosId?: Record<string, { exchangeRate: number; currency: Currency }>;
  transactionUpdates?: XtbTransactionUpdate[];
}

interface BrokerScreenshotModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportTransactions: (
    transactions: Transaction[],
    currentPrices?: Record<string, number>,
    metadata?: XtbImportMetadata
  ) => void;
  existingTransactions?: Transaction[];
  rates?: CurrencyRates;
  existingFreeCashPLN?: number;
  existingAnnualSavedPLN?: number;
}

export interface ProductColorTheme {
  name: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  borderLeft: string;
  cardBg: string;
  dotBg: string;
  accentText: string;
  pillBg: string;
}

export const PRODUCT_COLOR_THEMES: ProductColorTheme[] = [
  {
    name: 'Szmaragdowy / Zielony',
    badgeBg: 'bg-emerald-950/80',
    badgeText: 'text-emerald-300',
    badgeBorder: 'border-emerald-500/50',
    borderLeft: 'border-l-emerald-400',
    cardBg: 'bg-emerald-950/20 hover:bg-emerald-950/30',
    dotBg: 'bg-emerald-400',
    accentText: 'text-emerald-400',
    pillBg: 'bg-emerald-500',
  },
  {
    name: 'Błękitny / Niebieski',
    badgeBg: 'bg-sky-950/80',
    badgeText: 'text-sky-300',
    badgeBorder: 'border-sky-500/50',
    borderLeft: 'border-l-sky-400',
    cardBg: 'bg-sky-950/20 hover:bg-sky-950/30',
    dotBg: 'bg-sky-400',
    accentText: 'text-sky-400',
    pillBg: 'bg-sky-500',
  },
  {
    name: 'Pomarańczowy / Bursztynowy',
    badgeBg: 'bg-amber-950/80',
    badgeText: 'text-amber-300',
    badgeBorder: 'border-amber-500/50',
    borderLeft: 'border-l-amber-400',
    cardBg: 'bg-amber-950/20 hover:bg-amber-950/30',
    dotBg: 'bg-amber-400',
    accentText: 'text-amber-400',
    pillBg: 'bg-amber-500',
  },
  {
    name: 'Fioletowy / Indygo',
    badgeBg: 'bg-purple-950/80',
    badgeText: 'text-purple-300',
    badgeBorder: 'border-purple-500/50',
    borderLeft: 'border-l-purple-400',
    cardBg: 'bg-purple-950/20 hover:bg-purple-950/30',
    dotBg: 'bg-purple-400',
    accentText: 'text-purple-400',
    pillBg: 'bg-purple-500',
  },
  {
    name: 'Złoty / Żółty',
    badgeBg: 'bg-yellow-950/80',
    badgeText: 'text-yellow-300',
    badgeBorder: 'border-yellow-500/50',
    borderLeft: 'border-l-yellow-400',
    cardBg: 'bg-yellow-950/20 hover:bg-yellow-950/30',
    dotBg: 'bg-yellow-400',
    accentText: 'text-yellow-400',
    pillBg: 'bg-yellow-500',
  },
  {
    name: 'Koralowy / Różowy',
    badgeBg: 'bg-rose-950/80',
    badgeText: 'text-rose-300',
    badgeBorder: 'border-rose-500/50',
    borderLeft: 'border-l-rose-400',
    cardBg: 'bg-rose-950/20 hover:bg-rose-950/30',
    dotBg: 'bg-rose-400',
    accentText: 'text-rose-400',
    pillBg: 'bg-rose-500',
  },
];

export const XTB_POPULAR_ETFS = XTB_ETF_PRESETS;

export function parseSpreadsheetText(text: string) {
  return parseXtbSpreadsheetText(text).items;
}

const GOOGLE_SHEET_URL_KEY = 'inwestorpro_google_sheet_url_v1';

const CURRENCY_RATES_FALLBACK: Record<Currency, number> = {
  PLN: 1.0,
  EUR: 4.28,
  USD: 3.9481,
  GBP: 5.238,
};

function checkIsDuplicate(
  item: { positionId?: string; ticker: string; date: string; quantity: number; purchasePrice: number },
  existingList: Transaction[]
): { isDuplicate: boolean; reason?: string } {
  if (item.positionId) {
    const matchId = existingList.find(
      (e) => e.xtbPositionId && String(e.xtbPositionId).trim() === String(item.positionId).trim()
    );
    if (matchId) {
      return {
        isDuplicate: true,
        reason: `Pozycja XTB #${item.positionId} już znajduje się w Twoim portfelu (${matchId.quantity} szt. z ${matchId.date})`,
      };
    }
  }

  const cleanItemTicker = item.ticker.split('.')[0].toUpperCase();
  const matchParams = existingList.find((e) => {
    const cleanExistingTicker = e.ticker.split('.')[0].toUpperCase();
    const tickerMatches =
      cleanExistingTicker === cleanItemTicker ||
      e.ticker.toUpperCase() === item.ticker.toUpperCase();
    const dateMatches = e.date === item.date;
    const qtyMatches = Math.abs(e.quantity - item.quantity) < 0.001;
    const priceMatches = Math.abs(e.purchasePrice - item.purchasePrice) < 0.02;
    return tickerMatches && dateMatches && qtyMatches && priceMatches;
  });

  if (matchParams) {
    return {
      isDuplicate: true,
      reason: `Identyczny zakup w portfelu: ${matchParams.name || matchParams.ticker} (${matchParams.quantity} szt. @ ${matchParams.purchasePrice} z ${matchParams.date})`,
    };
  }

  return { isDuplicate: false };
}

async function compressImageForOCR(file: File): Promise<{ base64: string; mime: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const MAX_DIM = 1600;
        let width = img.width;
        let height = img.height;

        if (width > MAX_DIM || height > MAX_DIM) {
          if (width > height) {
            height = Math.round((height * MAX_DIM) / width);
            width = MAX_DIM;
          } else {
            width = Math.round((width * MAX_DIM) / height);
            height = MAX_DIM;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ base64: e.target?.result as string, mime: file.type || 'image/jpeg' });
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
        resolve({ base64: dataUrl, mime: 'image/jpeg' });
      };
      img.onerror = () => {
        resolve({ base64: e.target?.result as string, mime: file.type || 'image/jpeg' });
      };
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export const BrokerScreenshotModal: React.FC<BrokerScreenshotModalProps> = ({
  isOpen,
  onClose,
  onImportTransactions,
  existingTransactions = [],
  rates,
  existingFreeCashPLN,
  existingAnnualSavedPLN,
}) => {
  const liveRates: Record<Currency, number> = useMemo(
    () => ({
      PLN: 1.0,
      EUR: rates?.EUR || CURRENCY_RATES_FALLBACK.EUR,
      USD: rates?.USD || CURRENCY_RATES_FALLBACK.USD,
      GBP: rates?.GBP || CURRENCY_RATES_FALLBACK.GBP,
    }),
    [rates]
  );

  const [activeImportMode, setActiveImportMode] = useState<'file' | 'paste' | 'sheets' | 'screenshot'>('file');
  const [pastedText, setPastedText] = useState<string>('');
  const [googleSheetUrl, setGoogleSheetUrl] = useState<string>(() => {
    try {
      return localStorage.getItem(GOOGLE_SHEET_URL_KEY) || '';
    } catch {
      return '';
    }
  });
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [items, setItems] = useState<XTBImportItem[]>([]);
  const [parseMeta, setParseMeta] = useState<{
    freeCashPLN?: number;
    annualDepositsPLN?: number;
    detectedSheets?: string[];
  }>({});
  const [syncCashAndDeposits, setSyncCashAndDeposits] = useState<boolean>(true);
  const [userPaidInInput, setUserPaidInInput] = useState<string>('');
  const [reconcileCashInput, setReconcileCashInput] = useState<string>('');
  const [reconcileFeedback, setReconcileFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [autoSkipDuplicates, setAutoSkipDuplicates] = useState<boolean>(true);
  const [showDuplicatesInList, setShowDuplicatesInList] = useState<boolean>(true);
  const [filterTicker, setFilterTicker] = useState<string>('ALL');
  const [includeFXFeeAsCommission, setIncludeFXFeeAsCommission] = useState<boolean>(false);
  const [defaultAccountType, setDefaultAccountType] = useState<AccountType>('IKE');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const spreadsheetFileInputRef = useRef<HTMLInputElement>(null);

  const uniqueTickers = useMemo(() => {
    const set = new Set<string>();
    items.forEach((i) => set.add(i.ticker));
    return Array.from(set);
  }, [items]);

  const visibleItems = useMemo(() => {
    return items.filter((item) => {
      if (!showDuplicatesInList && item.isDuplicate) return false;
      if (filterTicker !== 'ALL' && item.ticker !== filterTicker) return false;
      return true;
    });
  }, [items, showDuplicatesInList, filterTicker]);

  // Reconciliation analytics across all loaded products vs user's declared deposit amount
  const reconciliationStats = useMemo(() => {
    const perTickerMap = new Map<
      string,
      {
        ticker: string;
        currency: Currency;
        costPLN: number;
        rawCostInCurrency: number;
        count: number;
        effectiveRate: number;
      }
    >();

    let totalItemsCostPLN = 0;
    let foreignItemsCostPLN = 0;
    let plnItemsCostPLN = 0;
    let hasCustomFxOverrides = false;

    items.forEach((item) => {
      const rate = safeNum(item.customExchangeRate ?? liveRates[item.currency], 1.0) || 1.0;
      if (item.customExchangeRate !== undefined) {
        hasCustomFxOverrides = true;
      }
      const qty = Math.max(0, safeNum(item.quantity, 0));
      const pPrice = Math.max(0, safeNum(item.purchasePrice, 0));
      const rawInCurr = qty * pPrice;
      const costPLN = rawInCurr * rate;
      totalItemsCostPLN += costPLN;
      if (item.currency === 'PLN') {
        plnItemsCostPLN += costPLN;
      } else {
        foreignItemsCostPLN += costPLN;
      }

      const existing = perTickerMap.get(item.ticker);
      if (existing) {
        existing.costPLN += costPLN;
        existing.rawCostInCurrency += rawInCurr;
        existing.count += 1;
        existing.effectiveRate = existing.rawCostInCurrency > 0 ? existing.costPLN / existing.rawCostInCurrency : rate;
      } else {
        perTickerMap.set(item.ticker, {
          ticker: item.ticker,
          currency: item.currency,
          costPLN,
          rawCostInCurrency: rawInCurr,
          count: 1,
          effectiveRate: rate,
        });
      }
    });

    const parsedFreeCash = parsePolishNumber(reconcileCashInput);
    const freeCashPLN = parsedFreeCash !== null && parsedFreeCash >= 0 ? parsedFreeCash : 0;
    const systemTotalPLN = totalItemsCostPLN + freeCashPLN;

    const parsedUserPaid = parsePolishNumber(userPaidInInput);
    const hasUserPaid = parsedUserPaid !== null && parsedUserPaid > 0;
    const userPaidPLN = hasUserPaid ? parsedUserPaid : 0;
    const diffPLN = hasUserPaid ? userPaidPLN - systemTotalPLN : 0;
    const diffPercent = hasUserPaid && systemTotalPLN > 0 ? (diffPLN / systemTotalPLN) * 100 : 0;

    return {
      totalItemsCostPLN,
      foreignItemsCostPLN,
      plnItemsCostPLN,
      freeCashPLN,
      systemTotalPLN,
      hasUserPaid,
      userPaidPLN,
      diffPLN,
      diffPercent,
      perTicker: Array.from(perTickerMap.values()),
      hasCustomFxOverrides,
    };
  }, [items, liveRates, reconcileCashInput, userPaidInInput]);

  useEffect(() => {
    if (isOpen) {
      setItems([]);
      setParseMeta({});
      setImagePreview(null);
      setErrorMsg(null);
      setSuccessMsg(null);
      setIsLoading(false);
      setAutoSkipDuplicates(true);
      setShowDuplicatesInList(true);
      setFilterTicker('ALL');
      setPastedText('');
      setUserPaidInInput(existingAnnualSavedPLN ? String(existingAnnualSavedPLN) : '');
      setReconcileCashInput(existingFreeCashPLN !== undefined ? String(existingFreeCashPLN) : '');
      setReconcileFeedback(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (spreadsheetFileInputRef.current) spreadsheetFileInputRef.current.value = '';
    }
  }, [isOpen, existingFreeCashPLN, existingAnnualSavedPLN]);

  // Global clipboard paste listener (handles Excel/LibreOffice table paste OR screenshot paste)
  useEffect(() => {
    if (!isOpen) return;
    const handlePaste = async (e: ClipboardEvent) => {
      if (document.activeElement?.tagName === 'TEXTAREA' || document.activeElement?.tagName === 'INPUT') {
        return;
      }

      const clipboardItems = e.clipboardData?.items;
      if (!clipboardItems) return;

      for (let i = 0; i < clipboardItems.length; i++) {
        const item = clipboardItems[i];
        if (item.type.indexOf('image') !== -1) {
          const file = item.getAsFile();
          if (file) {
            setActiveImportMode('screenshot');
            const { base64, mime } = await compressImageForOCR(file);
            setImagePreview(base64);
            handleProcessImageBase64(base64, mime);
            return;
          }
        }
      }

      const text = e.clipboardData?.getData('text/plain');
      if (
        text &&
        (text.includes('\t') ||
          text.includes('BUY') ||
          text.includes('SWDA') ||
          text.includes('EIMI') ||
          text.includes('VWCE'))
      ) {
        setActiveImportMode('paste');
        setPastedText(text);
        handleProcessSpreadsheetText(text);
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [isOpen, existingTransactions]);

  const applyParseResult = (parsed: XtbParseResult) => {
    setParseMeta({
      freeCashPLN: parsed.freeCashPLN,
      annualDepositsPLN: parsed.annualDepositsPLN,
      detectedSheets: parsed.detectedSheets,
    });
    if (parsed.freeCashPLN !== undefined) {
      setReconcileCashInput(String(parsed.freeCashPLN));
    }
    if (parsed.annualDepositsPLN !== undefined && parsed.annualDepositsPLN > 0) {
      setUserPaidInInput(String(parsed.annualDepositsPLN));
    }
    setReconcileFeedback(null);
    processAndSetItems(parsed.items, parsed.detectedSheets);
  };

  const processAndSetItems = (rawList: any[], detectedSheets?: string[]) => {
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!rawList || rawList.length === 0) {
      setErrorMsg(
        'Nie wykryto żadnych transakcji ETF w pliku. Upewnij się, że raport zawiera arkusz „Open Positions” lub „Cash Operations” (albo wklej wiersze z LibreOffice).'
      );
      return;
    }

    const enrichedList: XTBImportItem[] = rawList.map((raw, idx) => {
      let rawTicker = (raw.ticker || 'SWDA.UK').trim().toUpperCase();
      rawTicker = rawTicker
        .replace(/^(KUPNO|BUY|SPRZEDAŻ|SELL|ZLECENIE|ORDER|POZYCJA|HISTORIA|TRANSAKCJA)\s+/i, '')
        .trim();

      const matchedPreset = XTB_ETF_PRESETS.find(
        (e) => e.ticker === rawTicker || e.ticker.split('.')[0] === rawTicker.split('.')[0]
      );
      const instrumentName = raw.instrumentName || matchedPreset?.name || `Fundusz ETF (${rawTicker})`;
      const currency: Currency =
        (raw.currency?.toUpperCase() as Currency) || matchedPreset?.currency || 'USD';
      const quantity = Math.max(0, safeNum(raw.quantity ?? raw.volume, 1));
      const purchasePrice = Math.max(0, safeNum(raw.purchasePrice ?? raw.openPrice, 0));
      const currentPrice = Math.max(
        0,
        safeNum(raw.currentPrice, matchedPreset?.currentPrice ?? purchasePrice)
      );
      const positionId = raw.positionId ? String(raw.positionId).trim() : undefined;
      const date =
        raw.date || (raw.openTime ? raw.openTime.split(' ')[0] : new Date().toISOString().split('T')[0]);
      const accountType: AccountType = raw.accountType || defaultAccountType || 'IKE';

      const dupCheck = checkIsDuplicate(
        { positionId, ticker: rawTicker, date, quantity, purchasePrice },
        existingTransactions
      );

      return {
        id: raw.id || `xtb-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
        positionId,
        operationId: raw.operationId,
        ticker: rawTicker,
        instrumentName,
        currency,
        quantity,
        purchasePrice,
        currentPrice,
        marketValue: Number((quantity * currentPrice).toFixed(2)),
        profitNet: raw.profitNet !== undefined ? Number(raw.profitNet) : undefined,
        profitPercent: raw.profitPercent !== undefined ? Number(raw.profitPercent) : undefined,
        date,
        openTime: raw.openTime,
        comment: raw.comment,
        isDuplicate: dupCheck.isDuplicate,
        duplicateReason: dupCheck.reason,
        selected: !dupCheck.isDuplicate,
        isDateEstimated: raw.isDateEstimated || false,
        estimatedDateReason: raw.estimatedDateReason,
        category: raw.category || 'ETF',
        accountType,
        originalTicker: rawTicker,
        originalDate: date,
        originalQuantity: quantity,
        originalPurchasePrice: purchasePrice,
        isEdited: false,
      };
    });

    setItems(enrichedList);
    const sheetsLabel =
      detectedSheets && detectedSheets.length > 0 ? ` (arkusze: ${detectedSheets.join(', ')})` : '';
    const newCount = enrichedList.filter((i) => !i.isDuplicate).length;
    const dupCount = enrichedList.length - newCount;
    setSuccessMsg(
      `Odczytano ${enrichedList.length} pozycji${sheetsLabel} — nowe: ${newCount}, już w portfelu: ${dupCount}.`
    );
  };

  const handleProcessSpreadsheetText = (text: string) => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const parsed = parseXtbSpreadsheetText(text);
      applyParseResult(parsed);
    } catch (err: any) {
      setErrorMsg(`Błąd przetwarzania tekstu tabeli: ${err?.message || err}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClipboardButtonClick = async () => {
    setErrorMsg(null);
    try {
      const text = await navigator.clipboard.readText();
      if (!text || !text.trim()) {
        setErrorMsg('Schowek jest pusty. Najpierw skopiuj komórki z LibreOffice / Excela (Ctrl+C).');
        return;
      }
      setPastedText(text);
      handleProcessSpreadsheetText(text);
    } catch {
      setErrorMsg('Przeglądarka zablokowała automatyczny odczyt schowka — kliknij pole poniżej i naciśnij Ctrl+V.');
    }
  };

  const processSpreadsheetFile = async (file: File) => {
    setIsLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      if (['xlsx', 'xls', 'ods', 'xlsm', 'xlsb'].includes(ext)) {
        const buffer = await file.arrayBuffer();
        const parsed = parseXtbWorkbookBuffer(buffer, file.name);
        applyParseResult(parsed);
      } else {
        const text = await file.text();
        setPastedText(text);
        const parsed = parseXtbSpreadsheetText(text);
        applyParseResult(parsed);
      }
    } catch (err: any) {
      setErrorMsg(`Nie udało się odczytać pliku ${file.name}: ${err?.message || err}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSpreadsheetFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    processSpreadsheetFile(file);
  };

  const handleFetchGoogleSheet = async () => {
    const trimmedUrl = googleSheetUrl.trim();
    if (!trimmedUrl) {
      setErrorMsg('Wklej link do arkusza Google Sheets.');
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      localStorage.setItem(GOOGLE_SHEET_URL_KEY, trimmedUrl);
    } catch {
      // ignore storage errors
    }

    try {
      const res = await fetch('/api/fetch-google-sheet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: trimmedUrl }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Błąd pobierania arkusza Google Sheets.');
      }

      const parsed = parseXtbSpreadsheetText(json.csvText || '');
      applyParseResult({
        ...parsed,
        detectedSheets: ['Google Sheets'],
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Nie udało się pobrać danych z Google Sheets.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownloadTemplateCsv = () => {
    const csv = generateXtbTemplateCsv();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'szablon-xtb-inwestorpro.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleProcessImageBase64 = async (base64: string, mime: string) => {
    setIsLoading(true);
    setErrorMsg(null);

    try {
      const response = await fetch('/api/scan-screenshot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: base64, mimeType: mime }),
      });

      const resJson = await response.json();
      if (resJson.success && resJson.data) {
        const positions = resJson.data.positions || resJson.data.transactions || [];
        if (positions.length > 0) {
          processAndSetItems(positions, ['Zrzut ekranu OCR']);
        } else {
          setErrorMsg(
            'AI nie znalazło wierszy z transakcjami na tym zrzucie. Zrób wyraźniejszy zrzut ekranu zakładki „Otwarte pozycje” albo wgraj plik .xlsx z XTB.'
          );
        }
      } else {
        throw new Error(resJson.error || 'Nie udało się przetworzyć obrazu');
      }
    } catch (err: any) {
      setErrorMsg(
        `Błąd analizy zrzutu (${err?.message || 'brak odpowiedzi'}). Do 100% pewnego importu użyj pliku .xlsx z XTB lub Kopiuj-Wklej z LibreOffice.`
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleImageFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const { base64, mime } = await compressImageForOCR(file);
    setImagePreview(base64);
    handleProcessImageBase64(base64, mime);
  };

  const handleToggleSelect = (id: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, selected: !item.selected } : item))
    );
  };

  const handleToggleAutoSkipDuplicates = (enabled: boolean) => {
    setAutoSkipDuplicates(enabled);
    if (enabled) {
      setItems((prev) =>
        prev.map((item) => (item.isDuplicate ? { ...item, selected: false } : item))
      );
    }
  };

  const handleSelectAll = (selectNewOnly = false) => {
    setItems((prev) =>
      prev.map((item) => {
        if (selectNewOnly) {
          return { ...item, selected: !item.isDuplicate };
        }
        return { ...item, selected: true };
      })
    );
  };

  const handleDeselectAll = () => {
    setItems((prev) => prev.map((item) => ({ ...item, selected: false })));
  };

  const handleDeleteItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const getETFTheme = (ticker: string): ProductColorTheme => {
    const clean = ticker.split('.')[0].toUpperCase();
    if (clean === 'SWDA' || clean === 'IWDA') return PRODUCT_COLOR_THEMES[0];
    if (clean === 'EIMI') return PRODUCT_COLOR_THEMES[1];
    if (clean === 'SXR8' || clean === 'CSPX' || clean === 'VUAA' || clean.includes('SP500'))
      return PRODUCT_COLOR_THEMES[2];
    if (clean === 'VWCE' || clean === 'FWRA') return PRODUCT_COLOR_THEMES[3];
    if (clean === '4GLD' || clean === 'IGLN') return PRODUCT_COLOR_THEMES[4];
    const idx = uniqueTickers.indexOf(ticker);
    return PRODUCT_COLOR_THEMES[(idx >= 0 ? idx : 0) % PRODUCT_COLOR_THEMES.length];
  };

  const totalItemsCount = items.length;
  const duplicateItemsCount = items.filter((i) => i.isDuplicate).length;
  const newItemsCount = totalItemsCount - duplicateItemsCount;
  const selectedItems = items.filter((i) => i.selected);
  const selectedCount = selectedItems.length;

  const hasRefreshablePrices = useMemo(
    () => items.some((i) => i.currentPrice && i.currentPrice > 0),
    [items]
  );
  const hasEditedItems = useMemo(() => items.some((i) => i.isEdited), [items]);
  const hasSyncableMeta =
    syncCashAndDeposits &&
    (parseMeta.freeCashPLN !== undefined ||
      parseMeta.annualDepositsPLN !== undefined ||
      reconciliationStats.hasCustomFxOverrides ||
      hasEditedItems ||
      reconcileCashInput.trim() !== '' ||
      userPaidInInput.trim() !== '');

  const totalSelectedValuePLNEstimate = selectedItems.reduce((sum, i) => {
    const rate = safeNum(i.customExchangeRate ?? liveRates[i.currency], 1.0) || 1.0;
    return sum + Math.max(0, safeNum(i.quantity)) * Math.max(0, safeNum(i.purchasePrice)) * rate;
  }, 0);

  const handleUpdateItemAccount = (id: string, acc: AccountType) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, accountType: acc, isEdited: true } : item))
    );
  };

  const handleSetAllAccounts = (acc: AccountType) => {
    setDefaultAccountType(acc);
    setItems((prev) => prev.map((item) => ({ ...item, accountType: acc, isEdited: true })));
  };

  // Inline item edit handlers (reactive auto-recalculation across purchase price, quantity, FX rate, PLN outlay)
  const handleUpdateItemField = (
    id: string,
    patch: Partial<
      Pick<
        XTBImportItem,
        'quantity' | 'purchasePrice' | 'customExchangeRate' | 'currentPrice' | 'date' | 'currency'
      >
    >
  ) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const nextQty = patch.quantity !== undefined ? Math.max(0, patch.quantity) : item.quantity;
        const nextPrice =
          patch.purchasePrice !== undefined ? Math.max(0, patch.purchasePrice) : item.purchasePrice;
        const nextCurrPrice =
          patch.currentPrice !== undefined ? Math.max(0, patch.currentPrice) : item.currentPrice;

        return {
          ...item,
          ...patch,
          quantity: nextQty,
          purchasePrice: nextPrice,
          currentPrice: nextCurrPrice,
          marketValue: Number((nextQty * (nextCurrPrice ?? nextPrice)).toFixed(2)),
          isEdited: true,
        };
      })
    );
  };

  // Editing total PLN outlay ("Wkład zł") keeps quantity and recalculates purchasePrice (if currency is PLN or FX rate is fixed)
  // OR recalculates customExchangeRate if user has foreign currency & non-zero price
  const handleUpdateItemOutlayPLN = (id: string, nextOutlayPLN: number) => {
    const safeOutlay = Math.max(0, safeNum(nextOutlayPLN, 0));
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const qty = Math.max(0, safeNum(item.quantity, 0));
        const rate = safeNum(item.customExchangeRate ?? liveRates[item.currency], 1.0) || 1.0;

        if (qty <= 0) {
          return item;
        }

        if (item.currency === 'PLN') {
          const newPrice = Number((safeOutlay / qty).toFixed(4));
          return {
            ...item,
            purchasePrice: newPrice,
            isEdited: true,
          };
        }

        // For foreign currency: if price > 0, adjust customExchangeRate so exact PLN outlay matches;
        // if price was 0, compute price from rate
        if (item.purchasePrice > 0) {
          const newRate = Number((safeOutlay / (qty * item.purchasePrice)).toFixed(4));
          return {
            ...item,
            customExchangeRate: newRate > 0 ? newRate : rate,
            isEdited: true,
          };
        } else {
          const newPrice = Number((safeOutlay / (qty * rate)).toFixed(4));
          return {
            ...item,
            purchasePrice: newPrice,
            isEdited: true,
          };
        }
      })
    );
  };

  // Reconciliation handlers
  const handleChangeTickerCurrency = (ticker: string, newCurrency: Currency) => {
    setItems((prev) =>
      prev.map((item) =>
        item.ticker === ticker
          ? { ...item, currency: newCurrency, customExchangeRate: undefined, isEdited: true }
          : item
      )
    );
    setReconcileFeedback(`Zmieniono walutę dla ${ticker} na ${newCurrency} i przeliczono sumę.`);
  };

  const handleReconcileByFxRates = () => {
    if (!reconciliationStats.hasUserPaid) return;
    const targetInvestedPLN = reconciliationStats.userPaidPLN - reconciliationStats.freeCashPLN;
    if (targetInvestedPLN <= 0 || reconciliationStats.foreignItemsCostPLN <= 0) return;

    const targetForeignPLN = Math.max(1, targetInvestedPLN - reconciliationStats.plnItemsCostPLN);
    const scaleFactor = targetForeignPLN / reconciliationStats.foreignItemsCostPLN;

    setItems((prev) =>
      prev.map((item) => {
        if (item.currency === 'PLN') return item;
        const baseRate = item.customExchangeRate ?? liveRates[item.currency] ?? 1.0;
        return {
          ...item,
          customExchangeRate: Number((baseRate * scaleFactor).toFixed(4)),
          isEdited: true,
        };
      })
    );

    const factorPercent = ((scaleFactor - 1) * 100).toFixed(2);
    setReconcileFeedback(
      `Wyrównano historyczne kursy FX (${Number(factorPercent) >= 0 ? '+' : ''}${factorPercent}%) — koszt zakupów + gotówka wynosi teraz dokładnie ${formatPLN(reconciliationStats.userPaidPLN)}.`
    );
  };

  const handleReconcileAsFreeCash = () => {
    if (!reconciliationStats.hasUserPaid) return;
    const nextCash = Math.max(0, Number((reconciliationStats.freeCashPLN + reconciliationStats.diffPLN).toFixed(2)));
    setReconcileCashInput(String(nextCash));
    setParseMeta((prev) => ({ ...prev, freeCashPLN: nextCash }));
    setSyncCashAndDeposits(true);
    setReconcileFeedback(`Ustawiono wolną gotówkę na koncie na ${formatPLN(nextCash)} — kwoty się zgadzają!`);
  };

  const handleResetReconcile = () => {
    setItems((prev) => prev.map((item) => ({ ...item, customExchangeRate: undefined })));
    setReconcileFeedback('Przywrócono standardowe bieżące kursy walut.');
  };

  const handleConfirmImport = () => {
    if (selectedItems.length === 0 && !hasRefreshablePrices && !hasSyncableMeta) return;

    const currentPricesMap: Record<string, number> = {};
    items.forEach((item) => {
      if (item.currentPrice && item.currentPrice > 0) {
        currentPricesMap[item.ticker] = item.currentPrice;
      }
    });

    const exchangeRateOverridesByPosId: Record<string, { exchangeRate: number; currency: Currency }> = {};
    const transactionUpdates: XtbTransactionUpdate[] = [];
    items.forEach((item) => {
      const rate = safeNum(item.customExchangeRate ?? liveRates[item.currency], 1.0) || 1.0;
      if (item.positionId) {
        exchangeRateOverridesByPosId[item.positionId] = {
          exchangeRate: rate,
          currency: item.currency,
        };
      }
      transactionUpdates.push({
        positionId: item.positionId,
        originalTicker: item.originalTicker || item.ticker,
        originalDate: item.originalDate || item.date,
        originalQuantity: item.originalQuantity ?? item.quantity,
        originalPurchasePrice: item.originalPurchasePrice ?? item.purchasePrice,
        quantity: Math.max(0.0001, safeNum(item.quantity, 0.0001)),
        purchasePrice: Math.max(0.0001, safeNum(item.purchasePrice, 0.0001)),
        currentPrice: item.currentPrice,
        currency: item.currency,
        exchangeRate: rate,
        date: item.date || new Date().toISOString().split('T')[0],
        accountType: item.accountType || defaultAccountType || 'IKE',
      });
    });

    const transactionsToAdd: Transaction[] = selectedItems.map((item, idx) => {
      const exchangeRate = safeNum(item.customExchangeRate ?? liveRates[item.currency], 1.0) || 1.0;
      const safeQty = Math.max(0.0001, safeNum(item.quantity, 1));
      const safePPrice = Math.max(0.0001, safeNum(item.purchasePrice, 1));
      const safeCPrice = Math.max(0.0001, safeNum(item.currentPrice, safePPrice));
      const isForeign =
        item.currency === 'USD' || item.currency === 'EUR' || item.currency === 'GBP';
      const fxFeePLN =
        isForeign && includeFXFeeAsCommission
          ? safeQty * safePPrice * exchangeRate * 0.005
          : 0;
      const finalAccountType: AccountType = item.accountType || defaultAccountType || 'IKE';
      const safeDate = item.date || new Date().toISOString().split('T')[0];

      return {
        id: `xtb_${Date.now()}_${idx}_${Math.random().toString(36).substring(2, 7)}`,
        type: 'etf',
        date: safeDate,
        ticker: item.ticker,
        name: item.instrumentName,
        quantity: safeQty,
        purchasePrice: safePPrice,
        currency: item.currency,
        accountType: finalAccountType,
        exchangeRateAtPurchase: exchangeRate,
        commission: Number(fxFeePLN.toFixed(2)),
        source: 'xtb_scan',
        isLocked: true,
        xtbPositionId: item.positionId,
        xtbOperationId: item.operationId,
        fingerprint: `${item.ticker}_${safeDate}_${safeQty}_${safePPrice}`,
        isDateEstimated: item.isDateEstimated || false,
        notes: `Import raportu XTB ${item.positionId ? `(Pozycja #${item.positionId})` : ''} | ${
          item.openTime || safeDate
        } | ${
          finalAccountType === 'IKE'
            ? 'Rachunek IKE (0% Belka)'
            : finalAccountType === 'IKZE'
            ? 'Rachunek IKZE (Ulga PIT)'
            : 'Konto Zwykłe'
        }`,
        etfDetails: {
          ticker: item.ticker,
          currentPrice: safeCPrice,
          currency: item.currency,
          exchange: item.ticker.endsWith('.UK')
            ? 'LSE'
            : item.ticker.endsWith('.DE')
            ? 'XETRA'
            : 'GPW',
        },
      };
    });

    const parsedCash = parsePolishNumber(reconcileCashInput);
    const resolvedCash =
      reconcileCashInput.trim() !== '' && parsedCash !== null
        ? Number(parsedCash.toFixed(2))
        : parseMeta.freeCashPLN;
    const parsedDeposits = parsePolishNumber(userPaidInInput);
    const resolvedDeposits =
      userPaidInInput.trim() !== '' && parsedDeposits !== null
        ? Number(parsedDeposits.toFixed(2))
        : parseMeta.annualDepositsPLN;

    const metadata: XtbImportMetadata = {
      ...(syncCashAndDeposits && resolvedCash !== undefined ? { freeCashPLN: resolvedCash } : {}),
      ...(syncCashAndDeposits && resolvedDeposits !== undefined ? { annualSavedSoFarPLN: resolvedDeposits } : {}),
      ...(Object.keys(exchangeRateOverridesByPosId).length > 0 ? { exchangeRateOverridesByPosId } : {}),
      ...(transactionUpdates.length > 0 ? { transactionUpdates } : {}),
    };

    onImportTransactions(transactionsToAdd, currentPricesMap, metadata);
    onClose();
  };

  if (!isOpen) return null;

  const canConfirm = selectedCount > 0 || (items.length > 0 && (hasRefreshablePrices || hasSyncableMeta));

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-md overflow-y-auto"
    >
      <div
        className="w-full max-w-4xl rounded-2xl bg-slate-900 border border-slate-700/80 shadow-2xl overflow-hidden my-auto max-h-[95vh] flex flex-col relative z-[101]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-800 shrink-0 bg-slate-950/90">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-950 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white">
                Szybki Importer Danych XTB
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Plik Excel/LibreOffice (.xlsx / .ods), Kopiuj-Wklej, Google Sheets lub zrzut ekranu — z detekcją duplikatów
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            title="Zamknij"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 4 Import Method Tabs */}
        <div className="bg-slate-950/80 border-b border-slate-800 px-4 py-2.5 sm:px-6 flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
          <button
            type="button"
            onClick={() => setActiveImportMode('file')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeImportMode === 'file'
                ? 'bg-emerald-500 text-slate-950 font-bold'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>1. Plik z XTB (.xlsx / .ods / .csv)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveImportMode('paste')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeImportMode === 'paste'
                ? 'bg-emerald-500 text-slate-950 font-bold'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800'
            }`}
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
            <span>2. Wklej z LibreOffice / Excela</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveImportMode('sheets')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeImportMode === 'sheets'
                ? 'bg-emerald-500 text-slate-950 font-bold'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>3. Google Sheets (Link)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveImportMode('screenshot')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeImportMode === 'screenshot'
                ? 'bg-cyan-500 text-slate-950 font-bold'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>4. Zrzut ekranu (OCR)</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1 min-h-0 bg-slate-900/40">
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-amber-950/40 border border-amber-600/40 text-xs text-amber-300 flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-600/40 text-xs text-emerald-300 flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {isLoading && (
            <div className="p-8 rounded-2xl bg-slate-950/90 border border-emerald-500/40 text-center space-y-3">
              <div className="w-10 h-10 rounded-full border-3 border-emerald-500/30 border-t-emerald-400 animate-spin mx-auto" />
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-white">Przetwarzanie raportu XTB...</h3>
                <p className="text-xs text-slate-400">
                  Wykrywanie arkuszy Open Positions / Cash Operations, kursów i duplikatów
                </p>
              </div>
            </div>
          )}

          {/* MODE 1: Direct File Upload (.xlsx / .xls / .ods / .csv) */}
          {activeImportMode === 'file' && items.length === 0 && !isLoading && (
            <div className="space-y-4">
              <div
                onClick={() => spreadsheetFileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const file = e.dataTransfer.files?.[0];
                  if (file) processSpreadsheetFile(file);
                }}
                className="border-2 border-dashed border-slate-700 hover:border-emerald-500/80 rounded-2xl p-6 sm:p-8 text-center cursor-pointer transition-all bg-slate-950/70 hover:bg-slate-950 space-y-3"
              >
                <input
                  type="file"
                  ref={spreadsheetFileInputRef}
                  accept=".xlsx,.xls,.ods,.csv,.tsv,.txt"
                  onChange={handleSpreadsheetFileSelect}
                  className="hidden"
                />
                <div className="w-14 h-14 rounded-2xl bg-emerald-950 border border-emerald-500/30 text-emerald-400 mx-auto flex items-center justify-center">
                  <FileSpreadsheet className="w-7 h-7" />
                </div>
                <div className="max-w-lg mx-auto space-y-1">
                  <h3 className="text-sm font-bold text-white">
                    Przeciągnij plik Excela z XTB (.xlsx) lub LibreOffice (.ods / .csv)
                  </h3>
                  <p className="text-xs text-slate-400">
                    Najszybsza metoda (100% precyzji): w XTB wybierz{' '}
                    <strong className="text-slate-200">Historia / Otwarte pozycje → Eksportuj (Excel)</strong> i wrzuć pobrany plik tutaj.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    spreadsheetFileInputRef.current?.click();
                  }}
                  className="px-5 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs transition-colors cursor-pointer"
                >
                  Wybierz plik z dysku (.xlsx, .ods, .csv)
                </button>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-400 space-y-1.5">
                <p className="font-semibold text-slate-200">Co odczyta aplikacja z jednego pliku XTB?</p>
                <p>
                  • Arkusz <span className="font-mono text-emerald-300">Open Positions</span>: dokładne zakupy z datami, ilością, ceną otwarcia, aktualnym kursem, zyskiem oraz typem konta (<span className="text-slate-200">IKE / IKZE</span>).
                </p>
                <p>
                  • Arkusz <span className="font-mono text-cyan-300">Cash Operations</span>: wolne środki (gotówka na koncie) oraz sumę wpłat IKE w tym roku — automatycznie bez ręcznego wpisywania.
                </p>
              </div>
            </div>
          )}

          {/* MODE 2: Copy-Paste from LibreOffice / Excel / Google Sheets */}
          {activeImportMode === 'paste' && items.length === 0 && !isLoading && (
            <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Wklej wiersze prosto z LibreOffice Calc, Excela lub Google Sheets
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Zaznacz wiersze tabeli (z nagłówkiem lub bez), skopiuj (<kbd className="px-1 rounded bg-slate-800 font-mono text-cyan-300">Ctrl+C</kbd>) i kliknij przycisk obok lub wklej poniżej.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleClipboardButtonClick}
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5"
                >
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  <span>Wklej ze schowka (1 klik)</span>
                </button>
              </div>

              <textarea
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder="Wklej tutaj skopiowane wiersze z LibreOffice Calc / Excela (Ctrl+V)...&#10;Obsługuje pełną tabelę XTB (Product, Instrument/Position, Ticker, Category, Type, Volume, Value, Current price, Open price, Open time) oraz arkusz Cash Operations."
                rows={7}
                className="w-full p-3.5 rounded-xl bg-slate-900 border border-slate-700 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 text-xs font-mono text-slate-200 placeholder:text-slate-600 outline-none resize-y"
              />

              <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleDownloadTemplateCsv}
                  className="w-full sm:w-auto px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Pobierz wzór tabeli (.csv)</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleProcessSpreadsheetText(pastedText)}
                  disabled={!pastedText.trim()}
                  className={`w-full sm:w-auto px-5 py-2 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-2 ${
                    pastedText.trim()
                      ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 cursor-pointer'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <Check className="w-4 h-4" />
                  <span>Przetwórz wklejone dane</span>
                </button>
              </div>
            </div>
          )}

          {/* MODE 3: Google Sheets Link */}
          {activeImportMode === 'sheets' && items.length === 0 && !isLoading && (
            <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-white">
                  Pobierz dane bezpośrednio ze swojego Google Sheets
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Wklej tabelę z XTB do swojego Google Sheets, włącz{' '}
                  <strong className="text-slate-200">Udostępnij → Każdy mający link (Przeglądający)</strong> i wklej link tutaj. Aplikacja zapamięta ten link — przy kolejnym otwarciu wystarczy 1 kliknięcie!
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="url"
                  value={googleSheetUrl}
                  onChange={(e) => setGoogleSheetUrl(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 focus:border-emerald-500 text-xs font-mono text-white placeholder:text-slate-600 outline-none"
                />
                <button
                  type="button"
                  onClick={handleFetchGoogleSheet}
                  disabled={!googleSheetUrl.trim()}
                  className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-2 ${
                    googleSheetUrl.trim()
                      ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 cursor-pointer'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Pobierz z Google Sheets</span>
                </button>
              </div>

              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-900/70 border border-slate-800 text-xs">
                <div className="text-slate-400">
                  Nie masz jeszcze własnego arkusza? Pobierz gotowy plik wzorcowy i zaimportuj go do Google Drive → Google Sheets.
                </div>
                <button
                  type="button"
                  onClick={handleDownloadTemplateCsv}
                  className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Pobierz szablon XTB (.csv)</span>
                </button>
              </div>
            </div>
          )}

          {/* MODE 4: Screenshot OCR */}
          {activeImportMode === 'screenshot' && items.length === 0 && !isLoading && (
            <div className="space-y-4">
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={async (e) => {
                  e.preventDefault();
                  const file = e.dataTransfer.files?.[0];
                  if (!file) return;
                  const { base64, mime } = await compressImageForOCR(file);
                  setImagePreview(base64);
                  handleProcessImageBase64(base64, mime);
                }}
                className="border-2 border-dashed border-slate-700 hover:border-cyan-500/80 rounded-2xl p-6 sm:p-8 text-center cursor-pointer transition-all bg-slate-950/70 hover:bg-slate-950 space-y-3"
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/*"
                  onChange={handleImageFileSelect}
                  className="hidden"
                />
                <div className="w-14 h-14 rounded-2xl bg-slate-800 text-cyan-400 mx-auto flex items-center justify-center">
                  <Camera className="w-7 h-7" />
                </div>
                <div>
                  <p className="text-sm font-bold text-white">
                    Upuść zrzut ekranu z telefonu (xStation Mobile) lub kliknij, aby wybrać obraz
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    Najlepiej sprawdza się zrzut z zakładki <strong className="text-slate-200">Portfel → Otwarte pozycje</strong> (możesz też wkleić przez <kbd className="px-1.5 py-0.5 rounded bg-slate-800 font-mono text-[10px] text-cyan-300 border border-slate-700">Ctrl+V</kbd>).
                  </p>
                </div>
              </div>
              {imagePreview && (
                <div className="rounded-xl overflow-hidden border border-slate-800 max-h-48 flex justify-center bg-slate-950 p-2">
                  <img src={imagePreview} alt="Podgląd zrzutu XTB" className="max-h-44 object-contain" />
                </div>
              )}
            </div>
          )}

          {/* PARSED POSITIONS PREVIEW */}
          {items.length > 0 && (
            <div className="space-y-4">
              {/* Detected Cash & Deposits Banner if present in XTB Workbook */}
              {(parseMeta.freeCashPLN !== undefined || parseMeta.annualDepositsPLN !== undefined) && (
                <div className="p-3.5 rounded-xl bg-emerald-950/30 border border-emerald-500/40 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 text-emerald-200 flex-wrap">
                    <Coins className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Wykryto dane z arkusza operacji gotówkowych:</span>
                    {parseMeta.freeCashPLN !== undefined && (
                      <strong className="font-mono text-white">
                        Wolna gotówka: {formatPLN(parseMeta.freeCashPLN)}
                      </strong>
                    )}
                    {parseMeta.annualDepositsPLN !== undefined && (
                      <strong className="font-mono text-cyan-300">
                        · Wpłaty w tym roku: {formatPLN(parseMeta.annualDepositsPLN)}
                      </strong>
                    )}
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer text-emerald-300 font-semibold">
                    <input
                      type="checkbox"
                      checked={syncCashAndDeposits}
                      onChange={(e) => setSyncCashAndDeposits(e.target.checked)}
                      className="w-4 h-4 rounded text-emerald-500 border-slate-700 bg-slate-900"
                    />
                    <span>Zaktualizuj gotówkę i limit IKE</span>
                  </label>
                </div>
              )}

              {/* Product Color Legend & Stats */}
              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <Tag className="w-4 h-4 text-cyan-400" />
                    <span className="text-xs font-bold text-white">
                      Rozpoznane ETF w raporcie (kliknij aby filtrować):
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFilterTicker('ALL')}
                    className={`px-2 py-0.5 rounded text-[11px] font-mono transition-colors cursor-pointer ${
                      filterTicker === 'ALL'
                        ? 'bg-slate-700 text-white font-bold'
                        : 'bg-slate-900 text-slate-400 hover:text-white'
                    }`}
                  >
                    Wszystkie ({items.length})
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                  {uniqueTickers.map((t, idx) => {
                    const theme = getETFTheme(t);
                    const prodItems = items.filter((i) => i.ticker === t);
                    const totalQty = prodItems.reduce((sum, i) => sum + i.quantity, 0);
                    const totalVal = prodItems.reduce(
                      (sum, i) => sum + i.quantity * i.purchasePrice,
                      0
                    );
                    const curr = prodItems[0]?.currency || 'USD';
                    const isFiltered = filterTicker === t;

                    return (
                      <div
                        key={t}
                        onClick={() => setFilterTicker(filterTicker === t ? 'ALL' : t)}
                        className={`p-2.5 rounded-xl border transition-all cursor-pointer ${theme.badgeBg} ${theme.badgeBorder} ${
                          isFiltered ? 'ring-2 ring-cyan-400' : 'opacity-90 hover:opacity-100'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-white font-mono">{t}</span>
                          <span className={`text-[10px] font-bold px-1.5 rounded ${theme.badgeText}`}>
                            ETF {idx + 1}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[11px] text-slate-300 font-mono tabular-nums">
                          <span>{prodItems.length} poz. ({safeFixed(totalQty, 4)} szt.)</span>
                          <strong className={theme.accentText}>
                            {safeFixed(totalVal, 2)} {curr}
                          </strong>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Deduplication & Action Controls */}
              <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 flex-wrap text-xs">
                  <div className="px-2.5 py-1 rounded-lg bg-emerald-950/70 border border-emerald-500/40 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-300">Nowe:</span>
                    <strong className="text-white font-mono tabular-nums">{newItemsCount}</strong>
                  </div>

                  {duplicateItemsCount > 0 && (
                    <div className="px-2.5 py-1 rounded-lg bg-amber-950/70 border border-amber-500/40 flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 text-amber-400" />
                      <span className="text-amber-300">Duplikaty:</span>
                      <strong className="text-white font-mono tabular-nums">{duplicateItemsCount}</strong>
                    </div>
                  )}

                  <div className="px-2.5 py-1 rounded-lg bg-cyan-950/70 border border-cyan-500/40 flex items-center gap-1.5">
                    <span className="text-cyan-300">Do dodania:</span>
                    <strong className="text-white font-mono tabular-nums">{selectedCount}</strong>
                  </div>
                </div>

                <div className="flex items-center gap-3 flex-wrap text-xs">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={autoSkipDuplicates}
                      onChange={(e) => handleToggleAutoSkipDuplicates(e.target.checked)}
                      className="w-4 h-4 rounded text-emerald-500 border-slate-700 bg-slate-900"
                    />
                    <span className="font-bold text-emerald-400">Pomiń duplikaty</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => handleSelectAll(true)}
                    className="text-slate-300 hover:text-white underline cursor-pointer"
                  >
                    Zaznacz nowe
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeselectAll()}
                    className="text-slate-400 hover:text-slate-200 underline cursor-pointer"
                  >
                    Odznacz
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setItems([]);
                      setParseMeta({});
                      setPastedText('');
                    }}
                    className="text-cyan-400 hover:text-cyan-300 underline cursor-pointer flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3" /> Wczytaj inny
                  </button>
                </div>
              </div>

              {/* Account Allocation Batch Bar */}
              <div className="p-3 rounded-xl bg-slate-900/90 border border-emerald-500/20 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 text-slate-300">
                  <Shield className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="font-semibold text-white">Rachunek maklerski:</span>
                  <span className="text-slate-400 hidden sm:inline">
                    Wykryto automatycznie z kolumny Product (możesz nadpisać zbiorczo)
                  </span>
                </div>
                <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-lg border border-slate-800">
                  <button
                    type="button"
                    onClick={() => handleSetAllAccounts('IKE')}
                    className={`px-2.5 py-1 rounded text-xs font-bold transition-colors cursor-pointer ${
                      defaultAccountType === 'IKE'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-400 hover:text-emerald-300'
                    }`}
                  >
                    IKE (0% Belka)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetAllAccounts('IKZE')}
                    className={`px-2.5 py-1 rounded text-xs font-bold transition-colors cursor-pointer ${
                      defaultAccountType === 'IKZE'
                        ? 'bg-sky-500 text-slate-950'
                        : 'text-slate-400 hover:text-sky-300'
                    }`}
                  >
                    IKZE (Ulga PIT)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetAllAccounts('STANDARD')}
                    className={`px-2.5 py-1 rounded text-xs font-bold transition-colors cursor-pointer ${
                      defaultAccountType === 'STANDARD'
                        ? 'bg-slate-200 text-slate-950'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Zwykłe (19% Belka)
                  </button>
                </div>
              </div>

              {/* Positions List */}
              <div className="space-y-2.5">
                {visibleItems.map((item) => {
                  const theme = getETFTheme(item.ticker);
                  const rate = safeNum(item.customExchangeRate ?? liveRates[item.currency], 1.0) || 1.0;
                  const valuePLN = Math.max(0, safeNum(item.quantity)) * Math.max(0, safeNum(item.purchasePrice)) * rate;
                  const currentItemAcc: AccountType = item.accountType || defaultAccountType || 'IKE';

                  return (
                    <div
                      key={item.id}
                      className={`p-3.5 rounded-xl border border-l-4 transition-all ${theme.borderLeft} ${
                        item.isDuplicate && !item.isEdited
                          ? 'bg-slate-950/65 border-slate-800'
                          : item.selected || item.isEdited
                          ? 'bg-slate-950/90 border-slate-700'
                          : 'bg-slate-950/40 border-slate-800'
                      }`}
                    >
                      <div className="flex flex-col gap-3">
                        {/* Top row: checkbox, ticker, badges, account selector, delete */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={item.selected}
                              onChange={() => handleToggleSelect(item.id)}
                              className="w-4 h-4 rounded text-emerald-500 border-slate-700 bg-slate-900 mt-1 cursor-pointer shrink-0"
                            />

                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-xs font-bold border ${theme.badgeBg} ${theme.badgeText} ${theme.badgeBorder}`}
                                >
                                  <span className="font-mono">{item.ticker}</span>
                                  <span className="text-slate-300 font-sans font-medium">
                                    · {item.instrumentName}
                                  </span>
                                </span>

                                <div className="flex items-center gap-0.5 bg-slate-900 p-0.5 rounded-lg border border-slate-800">
                                  {(['IKE', 'IKZE', 'STANDARD'] as AccountType[]).map((acc) => (
                                    <button
                                      key={acc}
                                      type="button"
                                      onClick={() => handleUpdateItemAccount(item.id, acc)}
                                      className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors cursor-pointer ${
                                        currentItemAcc === acc
                                          ? acc === 'IKE'
                                            ? 'bg-emerald-500 text-slate-950'
                                            : acc === 'IKZE'
                                            ? 'bg-sky-500 text-slate-950'
                                            : 'bg-slate-300 text-slate-950'
                                          : 'text-slate-400 hover:text-white'
                                      }`}
                                    >
                                      {acc === 'STANDARD' ? 'Zwykłe' : acc}
                                    </button>
                                  ))}
                                </div>

                                {item.isDuplicate ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-amber-950 text-amber-300 border border-amber-700/60">
                                    <Shield className="w-3 h-3" />{' '}
                                    {item.isEdited ? 'ZMIENIONO (ZAPISZE ZMIANY)' : 'DUPLIKAT (ODŚWIEŻY KURS)'}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-950 text-emerald-300 border border-emerald-700/60">
                                    <Check className="w-3 h-3" /> NOWA POZYCJA
                                  </span>
                                )}

                                {item.positionId && (
                                  <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-slate-800 text-slate-400">
                                    #{item.positionId}
                                  </span>
                                )}
                              </div>

                              {item.isDuplicate && item.duplicateReason && (
                                <p className="text-[11px] text-amber-400 mt-1 flex items-center gap-1">
                                  <Info className="w-3 h-3 shrink-0" />
                                  {item.duplicateReason}
                                </p>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleDeleteItem(item.id)}
                            className="p-1.5 text-slate-500 hover:text-rose-400 rounded hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                            title="Usuń wiersz z listy importu"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        {/* Inline Editable Purchase Fields Grid */}
                        <div className="pl-0 sm:pl-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-[11px] font-mono tabular-nums">
                          {/* Data zakupu */}
                          <div className="space-y-1">
                            <label className="text-[10px] text-slate-400 font-sans block">
                              Data zakupu
                            </label>
                            <input
                              type="date"
                              value={item.date || ''}
                              onChange={(e) =>
                                handleUpdateItemField(item.id, { date: e.target.value })
                              }
                              className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 focus:border-cyan-500 text-cyan-300 font-bold outline-none text-[11px]"
                            />
                          </div>

                          {/* Ilość */}
                          <div className="space-y-1">
                            <label className="text-[10px] text-slate-400 font-sans block">
                              Ilość (szt.)
                            </label>
                            <NumericDraftInput
                              value={item.quantity}
                              onValueChange={(val) =>
                                handleUpdateItemField(item.id, { quantity: val })
                              }
                              min={0}
                              fallbackOnEmpty={0}
                              className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 focus:border-cyan-500 text-white text-right font-bold outline-none"
                            />
                          </div>

                          {/* Cena zakupu w walucie */}
                          <div className="space-y-1">
                            <label className="text-[10px] text-emerald-300 font-sans font-semibold block">
                              Cena zakupu ({item.currency})
                            </label>
                            <NumericDraftInput
                              value={item.purchasePrice}
                              onValueChange={(val) =>
                                handleUpdateItemField(item.id, { purchasePrice: val })
                              }
                              min={0}
                              fallbackOnEmpty={0}
                              title="Wpisz cenę zakupu — wkład PLN i sumy przeliczą się automatycznie"
                              className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-emerald-500/50 focus:border-emerald-400 text-emerald-300 text-right font-bold outline-none"
                            />
                          </div>

                          {/* Kurs FX */}
                          <div className="space-y-1">
                            <label className="text-[10px] text-slate-400 font-sans block">
                              Kurs {item.currency}/PLN
                            </label>
                            {item.currency === 'PLN' ? (
                              <div className="w-full px-2 py-1.5 rounded-lg bg-slate-900/50 border border-slate-800 text-slate-500 text-right font-bold">
                                1.0000
                              </div>
                            ) : (
                              <NumericDraftInput
                                value={rate}
                                onValueChange={(val) =>
                                  handleUpdateItemField(item.id, {
                                    customExchangeRate: val > 0 ? val : undefined,
                                  })
                                }
                                min={0.01}
                                fallbackOnEmpty={liveRates[item.currency] || 1.0}
                                formatDecimals={4}
                                title="Kurs przeliczenia waluty przy zakupie"
                                className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 focus:border-cyan-500 text-slate-200 text-right font-bold outline-none"
                              />
                            )}
                          </div>

                          {/* Wysokość / Wkład zakupu (PLN) */}
                          <div className="space-y-1">
                            <label className="text-[10px] text-cyan-300 font-sans font-semibold block">
                              Wkład / Zakup (zł)
                            </label>
                            <NumericDraftInput
                              value={Number(valuePLN.toFixed(2))}
                              onValueChange={(val) => handleUpdateItemOutlayPLN(item.id, val)}
                              min={0}
                              fallbackOnEmpty={0}
                              formatDecimals={2}
                              title="Wysokość zakupu w PLN — zmiana automatycznie dopasuje kurs FX (lub cenę dla PLN)"
                              className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-cyan-500/40 focus:border-cyan-400 text-white text-right font-bold outline-none"
                            />
                          </div>

                          {/* Aktualna cena rynkowa */}
                          <div className="space-y-1">
                            <label className="text-[10px] text-slate-400 font-sans block">
                              Kurs akt. ({item.currency})
                            </label>
                            <NumericDraftInput
                              value={item.currentPrice ?? item.purchasePrice}
                              onValueChange={(val) =>
                                handleUpdateItemField(item.id, { currentPrice: val })
                              }
                              min={0}
                              fallbackOnEmpty={0}
                              className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 focus:border-cyan-500 text-slate-200 text-right font-bold outline-none"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-[11px] text-slate-400 flex items-center justify-between flex-wrap gap-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeFXFeeAsCommission}
                    onChange={(e) => setIncludeFXFeeAsCommission(e.target.checked)}
                    className="w-3.5 h-3.5 rounded text-cyan-500 border-slate-700 bg-slate-900"
                  />
                  <span>
                    Dolicz 0,5% opłaty za przewalutowanie XTB jako prowizję przy imporcie nowych pozycji
                  </span>
                </label>
                <span className="font-mono text-cyan-400">Prowizja ETF XTB: 0,00 zł</span>
              </div>

              {/* DEPOSIT RECONCILIATION & DISCREPANCY ANALYZER PANEL */}
              <div className="p-4 sm:p-5 rounded-2xl bg-slate-950 border border-cyan-500/40 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <Coins className="w-4 h-4 text-cyan-400" />
                      <span>Weryfikacja wpłaconego kapitału (Porównanie z Twoją wpłatą)</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Wpisz ile łącznie wpłaciłeś (np. 8000 zł) — system sprawdzi, skąd wynika ewentualna różnica i podpowie jak wyrównać
                    </p>
                  </div>
                  {reconciliationStats.hasCustomFxOverrides && (
                    <button
                      type="button"
                      onClick={handleResetReconcile}
                      className="text-xs text-slate-400 hover:text-white underline cursor-pointer self-start sm:self-center"
                    >
                      Cofnij wyrównanie kursów
                    </button>
                  )}
                </div>

                {/* Comparison Numbers Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {/* Box 1: System Parsed Purchases */}
                  <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                    <span className="text-[11px] text-slate-400 block">
                      System zaczytał zakupy ETF ({items.length} poz.)
                    </span>
                    <strong className="text-lg font-bold font-mono tabular-nums text-white block">
                      {formatPLN(reconciliationStats.totalItemsCostPLN)}
                    </strong>
                    <span className="text-[11px] text-slate-500 block">
                      {reconciliationStats.hasCustomFxOverrides
                        ? 'Zastosowano wyrównane historyczne kursy FX'
                        : 'Przeliczone wg bieżących kursów walut'}
                    </span>
                  </div>

                  {/* Box 2: Free Cash Input */}
                  <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
                    <label className="text-[11px] text-slate-400 block">
                      Wolna gotówka na koncie XTB (zł)
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={reconcileCashInput}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (!/^[0-9.,\s]*$/.test(raw)) return;
                        setReconcileCashInput(raw);
                        setSyncCashAndDeposits(true);
                      }}
                      placeholder="np. 20.39"
                      className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 focus:border-cyan-500 text-sm font-mono tabular-nums text-emerald-300 outline-none"
                    />
                    <span className="text-[11px] text-slate-400 font-mono tabular-nums block">
                      Razem w systemie: <strong className="text-white">{formatPLN(reconciliationStats.systemTotalPLN)}</strong>
                    </span>
                  </div>

                  {/* Box 3: User Actual Deposit Input */}
                  <div className="p-3.5 rounded-xl bg-slate-900 border border-cyan-500/40 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-[11px] font-semibold text-cyan-300 block">
                        Ile faktycznie wpłaciłeś (PLN)?
                      </label>
                      <div className="flex items-center gap-1">
                        {[4000, 6000, 8000, 10000].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setUserPaidInInput(String(preset))}
                            className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-mono text-slate-300 cursor-pointer"
                          >
                            {preset / 1000}k
                          </button>
                        ))}
                      </div>
                    </div>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={userPaidInInput}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (!/^[0-9.,\s]*$/.test(raw)) return;
                        setUserPaidInInput(raw);
                      }}
                      placeholder="Wpisz wpłaconą kwotę, np. 8000"
                      className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-cyan-500/50 focus:border-emerald-400 text-sm font-bold font-mono tabular-nums text-white outline-none"
                    />
                    <span className="text-[11px] text-slate-400 block">
                      Porówna wpłatę z sumą zakupów i gotówki
                    </span>
                  </div>
                </div>

                {/* Per-ETF Cost Breakdown & Quick Currency Switcher */}
                <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 space-y-2">
                  <div className="text-[11px] font-semibold text-slate-300">
                    Rozbicie kosztu na produkty (sprawdź czy waluta każdego ETF się zgadza):
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {reconciliationStats.perTicker.map((row) => (
                      <div
                        key={row.ticker}
                        className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-mono">
                            <strong className="text-white">{row.ticker}</strong>
                            <span className="text-slate-400 text-[11px]">
                              ({safeFixed(row.rawCostInCurrency, 2)} {row.currency})
                            </span>
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-cyan-300 mt-0.5">
                            = {formatPLN(row.costPLN)}{' '}
                            <span className="text-slate-500">
                              (kurs {safeFixed(row.effectiveRate, 4)})
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-0.5 bg-slate-900 p-0.5 rounded border border-slate-800 shrink-0">
                          {(['GBP', 'USD', 'EUR', 'PLN'] as Currency[]).map((curr) => (
                            <button
                              key={curr}
                              type="button"
                              onClick={() => handleChangeTickerCurrency(row.ticker, curr)}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold cursor-pointer transition-colors ${
                                row.currency === curr
                                  ? 'bg-emerald-500 text-slate-950'
                                  : 'text-slate-400 hover:text-white'
                              }`}
                            >
                              {curr}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Live Discrepancy Diagnosis & 1-Click Fix Suggestions */}
                {reconcileFeedback && (
                  <div className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-xs text-emerald-300 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{reconcileFeedback}</span>
                  </div>
                )}

                {reconciliationStats.hasUserPaid && (
                  <div
                    className={`p-4 rounded-xl border space-y-3 text-xs ${
                      Math.abs(reconciliationStats.diffPLN) <= 5
                        ? 'bg-emerald-950/30 border-emerald-500/40'
                        : Math.abs(reconciliationStats.diffPercent) <= 10
                        ? 'bg-amber-950/25 border-amber-500/40'
                        : 'bg-rose-950/25 border-rose-500/40'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {Math.abs(reconciliationStats.diffPLN) <= 5 ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        ) : (
                          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                        )}
                        <span className="font-bold text-white">
                          {Math.abs(reconciliationStats.diffPLN) <= 5
                            ? 'Kwoty zgadzają się idealnie!'
                            : `Rozbieżność: ${reconciliationStats.diffPLN > 0 ? '+' : ''}${formatPLN(reconciliationStats.diffPLN)} (${reconciliationStats.diffPercent > 0 ? '+' : ''}${reconciliationStats.diffPercent.toFixed(2)}%)`}
                        </span>
                      </div>
                      <span className="font-mono tabular-nums text-slate-300">
                        Wpłata {formatPLN(reconciliationStats.userPaidPLN)} vs System {formatPLN(reconciliationStats.systemTotalPLN)}
                      </span>
                    </div>

                    {Math.abs(reconciliationStats.diffPLN) > 5 && (
                      <>
                        <div className="space-y-1.5 text-slate-300 leading-relaxed">
                          <p className="font-semibold text-white">Gdzie prawdopodobnie się rozjechało?</p>
                          {Math.abs(reconciliationStats.diffPercent) <= 12 &&
                            reconciliationStats.foreignItemsCostPLN > 0 && (
                              <p>
                                • <strong className="text-amber-300">Historyczne kursy walut w dniu zakupu (+0,5% przewalutowanie XTB):</strong>{' '}
                                Raport XTB zawiera ceny zakupu w walutach obcych (GBP/USD/EUR), bez historycznego kursu PLN z momentu zawarcia transakcji. Różnica{' '}
                                <strong className="font-mono">{reconciliationStats.diffPercent.toFixed(2)}%</strong> oznacza, że faktyczne średnie kursy walut podczas Twoich zakupów były{' '}
                                {reconciliationStats.diffPLN < 0 ? 'niższe' : 'wyższe'} od dzisiejszych.
                              </p>
                            )}
                          {reconciliationStats.diffPLN > 10 && reconciliationStats.freeCashPLN === 0 && (
                            <p>
                              • <strong className="text-cyan-300">Wolna gotówka na koncie:</strong> Możliwe, że część wpłaty (np.{' '}
                              <strong className="font-mono">{formatPLN(Math.min(reconciliationStats.diffPLN, 500))}</strong>) została na rachunku jako niezainwestowana gotówka.
                            </p>
                          )}
                          {Math.abs(reconciliationStats.diffPercent) > 12 && (
                            <p>
                              • <strong className="text-rose-300">Sprawdź walutę ETF powyżej lub brakujące transakcje:</strong> Różnica przekracza 12% ({formatPLN(Math.abs(reconciliationStats.diffPLN))}). Zobacz sekcję produktów wyżej — np. czy <code className="text-white">SWDA.UK</code> ma ustawione <strong className="text-emerald-300">GBP</strong> zamiast USD, albo czy na liście znajdują się wszystkie pozycje (sprawdź niezaznaczone wiersze lub zamknięte pozycje).
                            </p>
                          )}
                        </div>

                        {/* Actionable 1-Click Reconciliation Suggestions */}
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {reconciliationStats.foreignItemsCostPLN > 0 &&
                            reconciliationStats.userPaidPLN - reconciliationStats.freeCashPLN > 0 && (
                              <button
                                type="button"
                                onClick={handleReconcileByFxRates}
                                className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors cursor-pointer"
                              >
                                Wyrównaj historyczne kursy FX do {formatPLN(reconciliationStats.userPaidPLN, false)} zł
                              </button>
                            )}

                          {reconciliationStats.diffPLN > 0 && (
                            <button
                              type="button"
                              onClick={handleReconcileAsFreeCash}
                              className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-cyan-500/40 font-semibold text-xs transition-colors cursor-pointer"
                            >
                              Dodaj różnicę ({formatPLN(reconciliationStats.diffPLN)}) jako wolną gotówkę
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 border-t border-slate-800 bg-slate-950/95 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-slate-400 text-center sm:text-left">
            {selectedCount > 0 ? (
              <span>
                Nowe do dodania:{' '}
                <strong className="text-white font-bold">{selectedCount} pozycji</strong>{' '}
                (~{formatPLN(totalSelectedValuePLNEstimate)}) + aktualizacja bieżących kursów
              </span>
            ) : items.length > 0 && (hasRefreshablePrices || hasSyncableMeta) ? (
              <span className="text-emerald-300">
                Brak nowych zakupów — możesz odświeżyć bieżące kursy ETF i gotówkę z tego raportu.
              </span>
            ) : (
              <span>Wybierz źródło danych XTB u góry (plik, wklejenie, Google Sheets lub zrzut)</span>
            )}
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs transition-colors cursor-pointer"
            >
              Anuluj
            </button>

            <button
              type="button"
              onClick={handleConfirmImport}
              disabled={!canConfirm}
              className={`flex-1 sm:flex-none px-5 py-2.5 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-2 ${
                canConfirm
                  ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 cursor-pointer'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {selectedCount > 0
                  ? `Zaimportuj (${selectedCount}) i zapisz zmiany`
                  : hasEditedItems
                  ? 'Zapisz zmodyfikowane zakupy i kursy'
                  : 'Odśwież wyceny i gotówkę z raportu'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
