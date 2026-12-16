import * as XLSX from 'xlsx';
import { AccountType, Currency } from '../types/investment';
import { categorizeInstrument, type XtbInstrumentCategory } from './xtbFees';

export interface ParsedXtbRow {
  positionId?: string;
  operationId?: string;
  ticker: string;
  instrumentName: string;
  quantity: number;
  purchasePrice: number;
  currentPrice?: number;
  profitNet?: number;
  profitPercent?: number;
  date: string;
  openTime?: string;
  currency: Currency;
  accountType: AccountType;
  category?: string;
  comment?: string;
  isDateEstimated: boolean;
}

export interface XtbParseResult {
  items: ParsedXtbRow[];
  freeCashPLN?: number;
  annualDepositsPLN?: number;
  detectedSheets: string[];
  reportGeneratedAt?: string;
  summaryReportedValuePLN?: number;
  summaryReportedProfitPLN?: number;
}

export const XTB_ETF_PRESETS: Array<{
  ticker: string;
  name: string;
  currency: Currency;
  isin: string;
  currentPrice: number;
  description: string;
}> = [
  {
    ticker: 'SWDA.UK',
    name: 'iShares Core MSCI World UCITS ETF (Acc)',
    currency: 'GBP',
    isin: 'IE00B4L5Y983',
    currentPrice: 109.24,
    description: 'Globalny indeks akcji rynków rozwiniętych (MSCI World) notowany w GBP na LSE',
  },
  {
    ticker: 'EIMI.UK',
    name: 'iShares Core MSCI EM IMI UCITS ETF (Acc)',
    currency: 'USD',
    isin: 'IE00BKM4GZ49',
    currentPrice: 50.13,
    description: 'Rynki wschodzące (Emerging Markets) z uwzględnieniem małych spółek',
  },
  {
    ticker: 'VWCE.DE',
    name: 'Vanguard FTSE All-World UCITS ETF (Acc)',
    currency: 'EUR',
    isin: 'IE00BK5BQT80',
    currentPrice: 132.4,
    description: 'Globalny ETF akcji rynków rozwiniętych i wschodzących (All-World)',
  },
  {
    ticker: 'SXR8.DE',
    name: 'iShares Core S&P 500 UCITS ETF (Acc EUR)',
    currency: 'EUR',
    isin: 'IE00B5BMR087',
    currentPrice: 590.2,
    description: '500 największych spółek USA notowane w walucie EUR',
  },
  {
    ticker: 'CSPX.UK',
    name: 'iShares Core S&P 500 UCITS ETF (Acc USD)',
    currency: 'USD',
    isin: 'IE00B5BMR087',
    currentPrice: 620.5,
    description: '500 największych spółek USA notowane w walucie USD',
  },
  {
    ticker: 'VUAA.DE',
    name: 'Vanguard S&P 500 UCITS ETF (Acc)',
    currency: 'USD',
    isin: 'IE00BFMXXD54',
    currentPrice: 110.8,
    description: 'Vanguard S&P 500 o ultraniskim wskaźniku kosztów TER 0.07%',
  },
  {
    ticker: 'IWDA.NL',
    name: 'iShares Core MSCI World UCITS ETF (Acc)',
    currency: 'USD',
    isin: 'IE00B4L5Y983',
    currentPrice: 98.4,
    description: 'Rynki rozwinięte z całego świata (MSCI World)',
  },
  {
    ticker: '4GLD.DE',
    name: 'Xetra-Gold Physical Gold ETC (Acc)',
    currency: 'EUR',
    isin: 'DE000A0S9GB0',
    currentPrice: 78.5,
    description: 'Złoto fizyczne powiernicze z prawem odbioru kruszcu',
  },
  {
    ticker: 'IGLN.UK',
    name: 'iShares Physical Gold ETC',
    currency: 'USD',
    isin: 'IE00B4ND3602',
    currentPrice: 52.8,
    description: 'Złoto fizyczne powiernicze iShares w USD',
  },
  {
    ticker: 'FWRA.DE',
    name: 'Invesco FTSE All-World UCITS ETF (Acc)',
    currency: 'USD',
    isin: 'IE000716YHJ7',
    currentPrice: 6.8,
    description: 'Globalny indeks akcji z niskim kosztem TER 0.15%',
  },
];

function parseNumericCell(val: unknown): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : NaN;
  if (val === null || val === undefined) return NaN;
  const raw = String(val)
    .trim()
    .replace(/\u00A0/g, '')
    .replace(/\s+/g, '')
    .replace(/zł|PLN|USD|EUR|GBP|%/gi, '');
  if (!raw) return NaN;

  // Handle European format like 1.570,57 or 2,7763
  let normalized = raw;
  if (raw.includes(',') && raw.includes('.')) {
    if (raw.lastIndexOf(',') > raw.lastIndexOf('.')) {
      normalized = raw.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = raw.replace(/,/g, '');
    }
  } else if (raw.includes(',')) {
    normalized = raw.replace(',', '.');
  }
  const parsed = parseFloat(normalized);
  return Number.isFinite(parsed) ? parsed : NaN;
}

function normalizeDateCell(val: unknown): { date: string; openTime?: string } | null {
  if (val === null || val === undefined) return null;

  if (val instanceof Date && !isNaN(val.getTime())) {
    const iso = val.toISOString();
    return { date: iso.slice(0, 10), openTime: `${iso.slice(0, 10)} ${iso.slice(11, 19)}` };
  }

  // Excel serial date number (approx 30000 - 70000)
  if (typeof val === 'number' && val > 35000 && val < 75000) {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      const mm = String(parsed.m).padStart(2, '0');
      const dd = String(parsed.d).padStart(2, '0');
      const hh = String(parsed.H || 0).padStart(2, '0');
      const mi = String(parsed.M || 0).padStart(2, '0');
      const ss = String(Math.floor(parsed.S || 0)).padStart(2, '0');
      const dateStr = `${parsed.y}-${mm}-${dd}`;
      return { date: dateStr, openTime: `${dateStr} ${hh}:${mi}:${ss}` };
    }
  }

  const str = String(val).trim();
  // Match YYYY-MM-DD HH:mm:ss or YYYY-MM-DD
  const isoMatch = str.match(/(\d{4}-\d{2}-\d{2})(?:[T\s](\d{2}:\d{2}(?::\d{2})?))?/);
  if (isoMatch) {
    return {
      date: isoMatch[1],
      openTime: isoMatch[2] ? `${isoMatch[1]} ${isoMatch[2]}` : isoMatch[1],
    };
  }

  // Match DD.MM.YYYY or DD/MM/YYYY
  const euMatch = str.match(/(\d{2})[./](\d{2})[./](\d{4})(?:\s+(\d{2}:\d{2}(?::\d{2})?))?/);
  if (euMatch) {
    const dateStr = `${euMatch[3]}-${euMatch[2]}-${euMatch[1]}`;
    return {
      date: dateStr,
      openTime: euMatch[4] ? `${dateStr} ${euMatch[4]}` : dateStr,
    };
  }

  return null;
}

function detectAccountTypeFromText(text: string): AccountType {
  const upper = text.toUpperCase();
  if (upper.includes('IKZE')) return 'IKZE';
  if (upper.includes('IKE')) return 'IKE';
  if (upper.includes('STANDARD') || upper.includes('ZWYKŁE') || upper.includes('TAXABLE')) return 'STANDARD';
  return 'IKE';
}

function resolveCurrencyAndName(ticker: string, rawName?: string): { currency: Currency; instrumentName: string } {
  const upperTicker = ticker.toUpperCase();
  const baseTicker = upperTicker.split('.')[0];
  const preset = XTB_ETF_PRESETS.find(
    (e) => e.ticker === upperTicker || e.ticker.split('.')[0] === baseTicker
  );

  let currency: Currency = preset?.currency || 'USD';
  if (!preset) {
    if (upperTicker.endsWith('.DE') || upperTicker.endsWith('.NL') || upperTicker.endsWith('.AS')) currency = 'EUR';
    else if (upperTicker.endsWith('.WA') || upperTicker.endsWith('.PL')) currency = 'PLN';
    else if (upperTicker.endsWith('.UK') || upperTicker.endsWith('.L')) currency = 'USD';
  }

  const cleanRawName = rawName && !/^\d{6,12}$/.test(rawName.trim()) ? rawName.trim() : '';
  return {
    currency,
    instrumentName: preset?.name || cleanRawName || `Fundusz ETF (${upperTicker})`,
  };
}

function findTickerInCols(cols: string[]): { ticker: string; index: number } | null {
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i].trim().toUpperCase();
    if (!c) continue;
    if (/^[A-Z0-9]{2,8}\.[A-Z]{2}$/.test(c)) {
      return { ticker: c, index: i };
    }
    if (
      XTB_ETF_PRESETS.some((p) => p.ticker.split('.')[0] === c)
    ) {
      const preset = XTB_ETF_PRESETS.find((p) => p.ticker.split('.')[0] === c)!;
      return { ticker: preset.ticker, index: i };
    }
  }
  return null;
}

/**
 * Splits a CSV/TSV line honoring quotes cleanly
 */
function splitSpreadsheetLine(line: string): string[] {
  if (line.includes('\t')) {
    return line.split('\t').map((c) => c.trim().replace(/^["']|["']$/g, ''));
  }
  if (line.includes(';')) {
    return line.split(';').map((c) => c.trim().replace(/^["']|["']$/g, ''));
  }

  // Careful CSV comma split (keeps commas inside quotes like "2,7763")
  if (line.includes(',')) {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    // If splitting on comma produced tiny fragments like "2" and "7763" (unquoted European decimals), fallback to whitespace split
    if (result.length > 2) {
      return result.map((c) => c.replace(/^["']|["']$/g, ''));
    }
  }

  return line.split(/\s{2,}/).map((c) => c.trim().replace(/^["']|["']$/g, ''));
}

/**
 * Core 2D matrix parser (shared by Excel/ODS SheetJS reader and pasted/CSV text reader)
 */
export function parseXtbRowsMatrix(rows: unknown[][], sheetName = 'Arkusz'): XtbParseResult {
  const items: ParsedXtbRow[] = [];
  const mergedCashMap = new Map<string, ParsedXtbRow>();

  let headerMap: Record<string, number> | null = null;
  let sheetMode: 'open_positions' | 'cash_operations' | 'unknown' = 'unknown';

  const sheetLower = sheetName.toLowerCase();
  if (sheetLower.includes('open') || sheetLower.includes('otwarte') || sheetLower.includes('pozycj')) {
    sheetMode = 'open_positions';
  } else if (sheetLower.includes('cash') || sheetLower.includes('gotówk') || sheetLower.includes('operacj')) {
    sheetMode = 'cash_operations';
  }

  let freeCashPLN: number | undefined;
  let annualDepositsPLN = 0;
  let hasDeposits = false;
  let reportGeneratedAt: string | undefined;
  let summaryReportedValuePLN: number | undefined;
  let summaryReportedProfitPLN: number | undefined;

  const currentYear = String(new Date().getFullYear());

  for (const rawRow of rows) {
    if (!Array.isArray(rawRow)) continue;
    const cols = rawRow.map((cell) => (cell === null || cell === undefined ? '' : String(cell).trim()));
    if (cols.every((c) => !c)) continue;

    const rowJoined = cols.join(' ');
    const rowUpper = rowJoined.toUpperCase();

    // Detect report summary metadata lines
    if (rowUpper.includes('DATA AS OF REPORT GENERATED')) {
      const dt = cols.find((c) => /\d{4}-\d{2}-\d{2}/.test(c));
      if (dt) reportGeneratedAt = dt;
      continue;
    }
    if (rowUpper.includes('OPEN POSITION VALUE')) {
      const val = cols.map(parseNumericCell).find((n) => !isNaN(n) && n > 0);
      if (val !== undefined) summaryReportedValuePLN = val;
      continue;
    }
    if (rowUpper.includes('OPEN POSITION PROFIT')) {
      const val = cols.map(parseNumericCell).find((n) => !isNaN(n));
      if (val !== undefined) summaryReportedProfitPLN = val;
      continue;
    }
    if (rowUpper.startsWith('TOTAL')) {
      const val = cols.map(parseNumericCell).find((n) => !isNaN(n) && Math.abs(n) < 500000);
      if (val !== undefined && val >= 0) {
        freeCashPLN = Number(val.toFixed(2));
      }
      continue;
    }

    // Detect column header row dynamically
    const isOpenPosHeader =
      (rowUpper.includes('INSTRUMENT/POSITION') || rowUpper.includes('POSITION') || rowUpper.includes('TICKER')) &&
      (rowUpper.includes('VOLUME') || rowUpper.includes('OPEN PRICE') || rowUpper.includes('CURRENT PRICE'));
    const isCashOpsHeader =
      rowUpper.includes('TYPE') && rowUpper.includes('AMOUNT') && (rowUpper.includes('TIME') || rowUpper.includes('COMMENT'));

    if (isOpenPosHeader || isCashOpsHeader) {
      headerMap = {};
      cols.forEach((h, idx) => {
        const key = h.toLowerCase().trim();
        if (key) headerMap![key] = idx;
      });
      if (isOpenPosHeader) sheetMode = 'open_positions';
      if (isCashOpsHeader) sheetMode = 'cash_operations';
      continue;
    }

    if (
      rowUpper.startsWith('ACCOUNT NUMBER') ||
      rowUpper.startsWith('PRODUCT METRIC') ||
      rowUpper.includes('SUMMARY VALUES AND OPEN POSITIONS') ||
      rowUpper.startsWith('DATE TO (UTC)')
    ) {
      continue;
    }

    // Track IKE / IKZE deposits in Cash Operations
    if (rowUpper.includes('DEPOSIT') && !rowUpper.includes('WITHDRAW')) {
      const amtCol = headerMap?.['amount'] !== undefined
        ? parseNumericCell(rawRow[headerMap['amount']])
        : cols.map(parseNumericCell).find((n) => !isNaN(n) && n > 0 && n < 200000);
      const timeCol = headerMap?.['time'] !== undefined ? cols[headerMap['time']] : cols.find((c) => /^\d{4}-\d{2}-\d{2}/.test(c));
      if (amtCol && amtCol > 0 && (!timeCol || timeCol.startsWith(currentYear) || timeCol.startsWith('202'))) {
        annualDepositsPLN += amtCol;
        hasDeposits = true;
      }
      continue;
    }

    // Skip non-buy informational Cash Operations rows
    if (
      rowUpper.includes('FREE FUNDS INTEREST') ||
      rowUpper.includes('FREE-FUNDS INTEREST') ||
      rowUpper.includes('CORRECTION')
    ) {
      continue;
    }

    // Check Account Type on this row
    const productColText =
      headerMap?.['product'] !== undefined ? cols[headerMap['product']] : rowJoined;
    const accountType = detectAccountTypeFromText(productColText || rowJoined);

    // 1. CASH OPERATIONS: Stock purchase / OPEN BUY
    if (
      sheetMode === 'cash_operations' ||
      rowUpper.includes('STOCK PURCHASE') ||
      rowUpper.includes('OPEN BUY')
    ) {
      if (!rowUpper.includes('STOCK PURCHASE') && !rowUpper.includes('OPEN BUY')) {
        continue;
      }

      const commentCol =
        (headerMap?.['comment'] !== undefined ? cols[headerMap['comment']] : '') ||
        cols.find((c) => /OPEN BUY/i.test(c)) ||
        '';
      const commentMatch = commentCol.match(/OPEN BUY (?:(\d+(?:[.,]\d+)?)\/)?(\d+(?:[.,]\d+)?) @ (\d+(?:[.,]\d+)?)/i);

      const posId =
        (headerMap?.['position id'] !== undefined ? cols[headerMap['position id']] : '') ||
        cols.slice().reverse().find((c) => /^\d{7,12}$/.test(c));
      const opId =
        headerMap?.['id'] !== undefined ? cols[headerMap['id']] : undefined;

      const tickerInfo =
        headerMap?.['ticker'] !== undefined && cols[headerMap['ticker']]
          ? { ticker: cols[headerMap['ticker']].toUpperCase(), index: headerMap['ticker'] }
          : findTickerInCols(cols);

      if (!tickerInfo) continue;

      const timeVal =
        headerMap?.['time'] !== undefined
          ? normalizeDateCell(rawRow[headerMap['time']])
          : cols.map((c) => normalizeDateCell(c)).find(Boolean) || null;

      const date = timeVal?.date || new Date().toISOString().split('T')[0];
      const openTime = timeVal?.openTime || date;

      let qty = 1;
      let price = 0;
      if (commentMatch) {
        const partial = parseNumericCell(commentMatch[1]);
        const full = parseNumericCell(commentMatch[2]);
        qty = !isNaN(partial) ? partial : full;
        price = parseNumericCell(commentMatch[3]);
      }

      if (!price || price <= 0) continue;

      const rawInstr =
        headerMap?.['instrument'] !== undefined ? cols[headerMap['instrument']] : undefined;
      const { currency, instrumentName } = resolveCurrencyAndName(tickerInfo.ticker, rawInstr);

      const mergeKey = posId ? `${tickerInfo.ticker}__${posId}` : `${tickerInfo.ticker}__${date}__${price}`;
      if (mergedCashMap.has(mergeKey)) {
        const existing = mergedCashMap.get(mergeKey)!;
        existing.quantity = Number((existing.quantity + qty).toFixed(4));
      } else {
        const preset = XTB_ETF_PRESETS.find((e) => e.ticker === tickerInfo.ticker);
        const item: ParsedXtbRow = {
          positionId: posId || undefined,
          operationId: opId || undefined,
          ticker: tickerInfo.ticker,
          instrumentName,
          quantity: qty,
          purchasePrice: price,
          currentPrice: preset?.currentPrice || price,
          date,
          openTime,
          currency,
          accountType,
          category: categorizeInstrument(tickerInfo.ticker, instrumentName),
          comment: commentCol,
          isDateEstimated: false,
        };
        mergedCashMap.set(mergeKey, item);
        items.push(item);
      }
      continue;
    }

    // 2. OPEN POSITIONS ROW
    const tickerInfo =
      headerMap?.['ticker'] !== undefined && cols[headerMap['ticker']]
        ? { ticker: cols[headerMap['ticker']].toUpperCase(), index: headerMap['ticker'] }
        : findTickerInCols(cols);

    if (!tickerInfo) continue;

    // Position ID check (XTB Open Positions summary rows have NO positionId and Type column is empty)
    const instrOrPosCell =
      headerMap?.['instrument/position'] !== undefined
        ? cols[headerMap['instrument/position']]
        : undefined;
    const positionIdMatch =
      (instrOrPosCell && /^\d{7,12}$/.test(instrOrPosCell) ? instrOrPosCell : undefined) ||
      cols.find((c) => /^\d{7,12}$/.test(c));

    // Skip aggregated ETF summary rows in Open Positions (e.g. "IKE | Core MSCI World | SWDA.UK | ETF | | 9,7187 | 5497,93")
    const categoryCol = headerMap?.['category'] !== undefined ? cols[headerMap['category']].toUpperCase() : '';
    const typeCol = headerMap?.['type'] !== undefined ? cols[headerMap['type']].toUpperCase() : '';
    if (!positionIdMatch && (categoryCol === 'ETF' || (!typeCol.includes('BUY') && !rowUpper.includes('BUY')))) {
      continue;
    }

    let volume = NaN;
    let currentPrice = NaN;
    let purchasePrice = NaN;
    let profitNet: number | undefined;
    let profitPercent: number | undefined;
    let dateInfo: { date: string; openTime?: string } | null = null;

    // Header-mapped extraction (100% deterministic!)
    if (headerMap) {
      if (headerMap['volume'] !== undefined) volume = parseNumericCell(rawRow[headerMap['volume']]);
      if (headerMap['current price'] !== undefined) currentPrice = parseNumericCell(rawRow[headerMap['current price']]);
      if (headerMap['open price'] !== undefined) purchasePrice = parseNumericCell(rawRow[headerMap['open price']]);
      if (headerMap['net profit'] !== undefined) {
        const np = parseNumericCell(rawRow[headerMap['net profit']]);
        if (!isNaN(np)) profitNet = np;
      }
      if (headerMap['net profit %'] !== undefined) {
        const npp = parseNumericCell(rawRow[headerMap['net profit %']]);
        if (!isNaN(npp)) profitPercent = npp;
      }
      const timeColIdx =
        headerMap['open time (utc)'] ?? headerMap['open time'] ?? headerMap['time'];
      if (timeColIdx !== undefined) {
        dateInfo = normalizeDateCell(rawRow[timeColIdx]);
      }
    }

    // Smart positional extraction (handles both LibreOffice pasted rows with empty Category column AND shortened rows without Category!)
    if (isNaN(volume) || isNaN(purchasePrice)) {
      const afterTicker = cols.slice(tickerInfo.index + 1);
      const buyIdxInSlice = afterTicker.findIndex((c) => /^(BUY|SELL)$/i.test(c));
      const numericStartOffset = buyIdxInSlice >= 0 ? buyIdxInSlice + 1 : 0;
      const postBuyCols = afterTicker.slice(numericStartOffset);

      // Standard XTB order after BUY: [Volume, Value, Current price, Open price, Open time (UTC), SL, TP, Net Profit %, Net Profit, Gross Profit]
      const openTimeIdx = postBuyCols.findIndex((c) => /^\d{4}-\d{2}-\d{2}/.test(c) || /^\d{2}[./]\d{2}[./]\d{4}/.test(c));
      const preDateNums = (openTimeIdx >= 0 ? postBuyCols.slice(0, openTimeIdx) : postBuyCols)
        .map(parseNumericCell)
        .filter((n) => !isNaN(n));

      if (preDateNums.length >= 4) {
        // Volume, Value, Current price, Open price
        volume = preDateNums[0];
        currentPrice = preDateNums[2];
        purchasePrice = preDateNums[3];
      } else if (preDateNums.length === 3) {
        // Volume, Current price, Open price (without Value)
        volume = preDateNums[0];
        currentPrice = preDateNums[1];
        purchasePrice = preDateNums[2];
      } else if (preDateNums.length === 2) {
        volume = preDateNums[0];
        purchasePrice = preDateNums[1];
      }

      if (openTimeIdx >= 0) {
        dateInfo = normalizeDateCell(postBuyCols[openTimeIdx]);
        const postDateNums = postBuyCols
          .slice(openTimeIdx + 1)
          .map(parseNumericCell)
          .filter((n) => !isNaN(n));
        if (postDateNums.length >= 2) {
          profitPercent = postDateNums[0];
          profitNet = postDateNums[1];
        } else if (postDateNums.length === 1) {
          profitNet = postDateNums[0];
        }
      }
    }

    if (!dateInfo) {
      dateInfo =
        rawRow.map((c) => normalizeDateCell(c)).find(Boolean) ||
        cols.map((c) => normalizeDateCell(c)).find(Boolean) ||
        null;
    }

    if (isNaN(volume) || volume <= 0 || isNaN(purchasePrice) || purchasePrice <= 0) {
      continue;
    }

    const { currency, instrumentName } = resolveCurrencyAndName(tickerInfo.ticker, instrOrPosCell);
    const preset = XTB_ETF_PRESETS.find((e) => e.ticker === tickerInfo.ticker);
    const finalDate = dateInfo?.date || new Date().toISOString().split('T')[0];

    items.push({
      positionId: positionIdMatch,
      ticker: tickerInfo.ticker,
      instrumentName,
      quantity: volume,
      purchasePrice,
      currentPrice: !isNaN(currentPrice) && currentPrice > 0 ? currentPrice : preset?.currentPrice || purchasePrice,
      profitNet,
      profitPercent,
      date: finalDate,
      openTime: dateInfo?.openTime || finalDate,
      currency,
      accountType,
      category: categorizeInstrument(tickerInfo.ticker, instrumentName, categoryCol),
      isDateEstimated: !dateInfo,
    });
  }

  return {
    items,
    freeCashPLN,
    annualDepositsPLN: hasDeposits ? Number(annualDepositsPLN.toFixed(2)) : undefined,
    detectedSheets: [sheetName],
    reportGeneratedAt,
    summaryReportedValuePLN,
    summaryReportedProfitPLN,
  };
}

/**
 * Parse text copied from LibreOffice Calc / Excel / Google Sheets or loaded from .csv/.tsv
 */
export function parseXtbSpreadsheetText(text: string): XtbParseResult {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter((l) => l.trim().length > 0);
  const matrix = lines.map(splitSpreadsheetLine);
  return parseXtbRowsMatrix(matrix, 'Wklejona tabela / CSV');
}

/**
 * Parse binary Excel (.xlsx, .xls) or LibreOffice (.ods) or CSV file buffer
 */
export function parseXtbWorkbookBuffer(buffer: ArrayBuffer, fileName = 'raport.xlsx'): XtbParseResult {
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  const detectedSheets: string[] = [];

  let openPosItems: ParsedXtbRow[] = [];
  let cashOpsItems: ParsedXtbRow[] = [];
  let freeCashPLN: number | undefined;
  let annualDepositsPLN: number | undefined;
  let reportGeneratedAt: string | undefined;
  let summaryReportedValuePLN: number | undefined;
  let summaryReportedProfitPLN: number | undefined;

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
    if (!matrix || matrix.length === 0) continue;

    const parsed = parseXtbRowsMatrix(matrix, sheetName);
    detectedSheets.push(sheetName);

    if (parsed.freeCashPLN !== undefined) freeCashPLN = parsed.freeCashPLN;
    if (parsed.annualDepositsPLN !== undefined) annualDepositsPLN = parsed.annualDepositsPLN;
    if (parsed.reportGeneratedAt) reportGeneratedAt = parsed.reportGeneratedAt;
    if (parsed.summaryReportedValuePLN !== undefined) summaryReportedValuePLN = parsed.summaryReportedValuePLN;
    if (parsed.summaryReportedProfitPLN !== undefined) summaryReportedProfitPLN = parsed.summaryReportedProfitPLN;

    const isCashSheet = sheetName.toLowerCase().includes('cash') || sheetName.toLowerCase().includes('operacj');
    if (isCashSheet) {
      cashOpsItems = cashOpsItems.concat(parsed.items);
    } else if (parsed.items.length > 0) {
      openPosItems = openPosItems.concat(parsed.items);
    }
  }

  // Prefer Open Positions (has live Current Price + exact Position IDs); enrich from Cash Operations if needed
  const items = openPosItems.length > 0 ? openPosItems : cashOpsItems;

  return {
    items,
    freeCashPLN,
    annualDepositsPLN,
    detectedSheets: detectedSheets.length > 0 ? detectedSheets : [fileName],
    reportGeneratedAt,
    summaryReportedValuePLN,
    summaryReportedProfitPLN,
  };
}

/**
 * Generates a ready-to-use CSV template matching XTB columns for Google Sheets / LibreOffice Calc
 */
export function generateXtbTemplateCsv(): string {
  const headers = [
    'Product',
    'Instrument/Position',
    'Ticker',
    'Category',
    'Type',
    'Volume',
    'Value',
    'Current price',
    'Open price',
    'Open time (UTC)',
    'Net Profit %',
    'Net Profit',
  ];
  const sampleRow1 = [
    'IKE',
    '2465556276',
    'SWDA.UK',
    '',
    'BUY',
    '2,7763',
    '1570,57',
    '108,75',
    '94,2928',
    '2026-03-24 12:15:32',
    '20,83',
    '270,7',
  ];
  const sampleRow2 = [
    'IKE',
    '2834543911',
    'EIMI.UK',
    '',
    'BUY',
    '4,6585',
    '920,43',
    '50,81',
    '55,52',
    '2026-09-24 07:45:22',
    '-7,96',
    '-79,6',
  ];

  return '\uFEFF' + [headers.join(';'), sampleRow1.join(';'), sampleRow2.join(';')].join('\r\n');
}
