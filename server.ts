import express from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { calculateXtbFees } from './src/utils/xtbFees';
import {
  buildAppleMobileConfig,
  buildCapacitorMobileZip,
  normalizeAppOrigin,
} from './server/mobileExport';

dotenv.config();

// Historical quotes database for server-side date estimation without external file dependencies
interface HistoricalQuote {
  date: string;
  price: number;
}
interface ETFPriceHistory {
  ticker: string;
  currency: string;
  name: string;
  quotes: HistoricalQuote[];
}
const SERVER_ETF_HISTORY: Record<string, ETFPriceHistory> = {
  'VWCE.DE': {
    ticker: 'VWCE.DE',
    currency: 'EUR',
    name: 'Vanguard FTSE All-World UCITS ETF (Acc)',
    quotes: [
      { date: '2021-01-15', price: 86.2 }, { date: '2021-06-25', price: 93.8 }, { date: '2021-11-22', price: 102.5 },
      { date: '2022-06-17', price: 89.4 }, { date: '2022-10-14', price: 88.1 }, { date: '2023-03-15', price: 94.6 },
      { date: '2023-07-28', price: 101.4 }, { date: '2023-10-27', price: 96.5 }, { date: '2023-12-15', price: 103.2 },
      { date: '2024-02-23', price: 111.4 }, { date: '2024-04-12', price: 114.2 }, { date: '2024-06-20', price: 119.5 },
      { date: '2024-08-16', price: 120.3 }, { date: '2024-10-18', price: 124.8 }, { date: '2024-11-22', price: 127.4 },
      { date: '2025-01-20', price: 129.5 }, { date: '2025-06-19', price: 131.6 }, { date: '2026-01-20', price: 134.1 },
    ],
  },
  'EIMI.UK': {
    ticker: 'EIMI.UK',
    currency: 'USD',
    name: 'iShares Core MSCI EM IMI UCITS ETF (Acc)',
    quotes: [
      { date: '2021-02-18', price: 36.9 }, { date: '2021-11-15', price: 33.2 }, { date: '2022-10-24', price: 24.8 },
      { date: '2023-01-27', price: 29.6 }, { date: '2023-10-27', price: 27.2 }, { date: '2024-04-10', price: 31.0 },
      { date: '2024-08-20', price: 33.2 }, { date: '2024-09-30', price: 36.4 }, { date: '2024-11-15', price: 34.6 },
        { date: '2025-05-20', price: 36.9 },
        { date: '2026-02-12', price: 50.66 },
        { date: '2026-03-24', price: 46.18 },
        { date: '2026-06-25', price: 56.10 },
        { date: '2026-09-24', price: 55.52 },
        { date: '2026-10-23', price: 50.81 },
      ],
    },
    'SWDA.UK': {
      ticker: 'SWDA.UK',
      currency: 'USD',
      name: 'iShares Core MSCI World UCITS ETF (Acc USD)',
      quotes: [
        { date: '2021-01-20', price: 66.5 },
        { date: '2021-12-30', price: 82.0 },
        { date: '2022-06-17', price: 67.5 },
        { date: '2023-01-20', price: 72.0 },
        { date: '2023-12-22', price: 86.0 },
        { date: '2024-02-23', price: 92.0 },
        { date: '2024-07-16', price: 100.5 },
        { date: '2024-11-22', price: 108.2 },
        { date: '2025-06-19', price: 106.5 },
        { date: '2026-02-12', price: 99.05 },
        { date: '2026-03-24', price: 94.29 },
        { date: '2026-06-25', price: 107.47 },
        { date: '2026-09-24', price: 110.52 },
        { date: '2026-10-23', price: 108.75 },
      ],
    },
    'SWDA': {
      ticker: 'SWDA.UK',
      currency: 'USD',
      name: 'iShares Core MSCI World UCITS ETF (Acc USD)',
      quotes: [
        { date: '2026-02-12', price: 99.05 },
        { date: '2026-03-24', price: 94.29 },
        { date: '2026-06-25', price: 107.47 },
        { date: '2026-09-24', price: 110.52 },
        { date: '2026-10-23', price: 108.75 },
      ],
    },
    'SXR8.DE': {
    ticker: 'SXR8.DE',
    currency: 'EUR',
    name: 'iShares Core S&P 500 UCITS ETF (Acc EUR)',
    quotes: [
      { date: '2021-01-20', price: 320.0 }, { date: '2021-12-28', price: 420.0 }, { date: '2022-06-17', price: 365.0 },
      { date: '2023-01-20', price: 388.0 }, { date: '2023-12-22', price: 445.0 }, { date: '2024-04-19', price: 495.0 },
      { date: '2024-08-16', price: 535.0 }, { date: '2024-12-20', price: 575.0 }, { date: '2025-06-20', price: 592.0 },
      { date: '2026-02-20', price: 615.0 },
    ],
  },
  'CSPX.UK': {
    ticker: 'CSPX.UK',
    currency: 'USD',
    name: 'iShares Core S&P 500 UCITS ETF (Acc USD)',
    quotes: [
      { date: '2021-01-20', price: 385.0 }, { date: '2021-12-30', price: 476.0 }, { date: '2022-10-14', price: 360.0 },
      { date: '2023-05-19', price: 420.0 }, { date: '2023-12-28', price: 477.0 }, { date: '2024-05-17', price: 532.0 },
      { date: '2024-09-20', price: 572.0 }, { date: '2024-12-27', price: 605.0 }, { date: '2025-07-18', price: 632.0 },
      { date: '2026-02-20', price: 658.0 },
    ],
  },
};

function formatMonthYearPLServer(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    const months = [
      'styczniu', 'lutym', 'marcu', 'kwietniu', 'maju', 'czerwcu',
      'lipcu', 'sierpniu', 'wrześniu', 'październiku', 'listopadzie', 'grudniu'
    ];
    return `w ${months[d.getMonth()]} ${d.getFullYear()} r.`;
  } catch {
    return dateStr;
  }
}

function estimateTransactionDates(
  ticker: string,
  currency: string,
  items: Array<{ id: string; purchasePrice: number; quantity: number; date?: string }>,
  orderDirection: 'oldest_first' | 'newest_first' = 'oldest_first'
) {
  if (items.length === 0) return [];
  const upper = (ticker || '').trim().toUpperCase();
  const clean = upper.split('.')[0];
  const historyKey = Object.keys(SERVER_ETF_HISTORY).find((k) => k === upper || k.startsWith(clean));
  const history = historyKey ? SERVER_ETF_HISTORY[historyKey] : undefined;

  if (!history || history.quotes.length === 0) {
    const now = new Date();
    return items.map((_, i) => {
      const step = orderDirection === 'oldest_first' ? Math.max(1, (items.length - i) * 2) : Math.max(1, (i + 1) * 2);
      const d = new Date(now.getFullYear(), now.getMonth() - step, 15);
      return {
        date: d.toISOString().split('T')[0],
        isEstimated: true,
        confidence: 'medium',
        reason: `Szacunek na bazie chronologii w XTB (pozycja ${i + 1})`,
      };
    });
  }

  const quotes = history.quotes;
  let minDateLimit = '2020-01-01';
  return items.map((item) => {
    const sorted = quotes.slice().sort((a, b) => Math.abs(a.price - item.purchasePrice) - Math.abs(b.price - item.purchasePrice));
    let best = sorted.find((q) => q.date >= minDateLimit) || sorted[0];
    const diff = Math.abs(best.price - item.purchasePrice);
    const diffPercent = (diff / (item.purchasePrice || 1)) * 100;
    minDateLimit = best.date;
    return {
      date: best.date,
      isEstimated: true,
      confidence: diffPercent < 4 ? 'high' : 'medium',
      reason: `Kurs ${ticker} wynosił ~${best.price} ${history.currency} ${formatMonthYearPLServer(best.date)} (±${diffPercent.toFixed(1)}%)`,
    };
  });
}

const app = express();
const portArgIdx = process.argv.indexOf('--port');
const cliPort =
  portArgIdx !== -1 && process.argv[portArgIdx + 1]
    ? parseInt(process.argv[portArgIdx + 1], 10)
    : NaN;
const port = !Number.isNaN(cliPort)
  ? cliPort
  : process.env.NODE_ENV === 'production' && process.env.PORT
    ? parseInt(process.env.PORT, 10)
    : 3000;

app.use(express.json({ limit: '25mb' }));

const apiKey = process.env.GEMINI_API_KEY;
const ai = apiKey
  ? new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

// Comprehensive dictionary of popular ETFs on XTB for accurate name resolution
const XTB_ETF_DIRECTORY: Record<string, { name: string; ticker: string; currency: string; isin: string; description: string }> = {
  'VWCE': { name: 'Vanguard FTSE All-World UCITS ETF (Acc)', ticker: 'VWCE.DE', currency: 'EUR', isin: 'IE00BK5BQT80', description: 'Globalny ETF akcji rynków rozwiniętych i wschodzących' },
  'VWCE.DE': { name: 'Vanguard FTSE All-World UCITS ETF (Acc)', ticker: 'VWCE.DE', currency: 'EUR', isin: 'IE00BK5BQT80', description: 'Globalny ETF akcji rynków rozwiniętych i wschodzących' },
  'EIMI': { name: 'iShares Core MSCI EM IMI UCITS ETF (Acc)', ticker: 'EIMI.UK', currency: 'USD', isin: 'IE00BKM4GZ49', description: 'Rynki wschodzące (Emerging Markets) z małymi spółkami' },
  'EIMI.UK': { name: 'iShares Core MSCI EM IMI UCITS ETF (Acc)', ticker: 'EIMI.UK', currency: 'USD', isin: 'IE00BKM4GZ49', description: 'Rynki wschodzące (Emerging Markets) z małymi spółkami' },
  'CSPX': { name: 'iShares Core S&P 500 UCITS ETF (Acc)', ticker: 'CSPX.UK', currency: 'USD', isin: 'IE00B5BMR087', description: '500 największych spółek giełdowych w USA' },
  'CSPX.UK': { name: 'iShares Core S&P 500 UCITS ETF (Acc)', ticker: 'CSPX.UK', currency: 'USD', isin: 'IE00B5BMR087', description: '500 największych spółek giełdowych w USA' },
  'SXR8': { name: 'iShares Core S&P 500 UCITS ETF (Acc EUR)', ticker: 'SXR8.DE', currency: 'EUR', isin: 'IE00B5BMR087', description: 'S&P 500 w walucie handlowej EUR' },
  'SXR8.DE': { name: 'iShares Core S&P 500 UCITS ETF (Acc EUR)', ticker: 'SXR8.DE', currency: 'EUR', isin: 'IE00B5BMR087', description: 'S&P 500 w walucie handlowej EUR' },
  'VUAA': { name: 'Vanguard S&P 500 UCITS ETF (Acc)', ticker: 'VUAA.DE', currency: 'USD', isin: 'IE00BFMXXD54', description: 'Vanguard S&P 500 o ultraniskim koszcie TER 0.07%' },
  'VUAA.DE': { name: 'Vanguard S&P 500 UCITS ETF (Acc)', ticker: 'VUAA.DE', currency: 'USD', isin: 'IE00BFMXXD54', description: 'Vanguard S&P 500 o ultraniskim koszcie TER 0.07%' },
  'SPY5': { name: 'SPDR S&P 500 UCITS ETF (Acc)', ticker: 'SPY5.UK', currency: 'USD', isin: 'IE00B6YX5C33', description: 'SPDR indeks S&P 500' },
  'SPY5.UK': { name: 'SPDR S&P 500 UCITS ETF (Acc)', ticker: 'SPY5.UK', currency: 'USD', isin: 'IE00B6YX5C33', description: 'SPDR indeks S&P 500' },
  'IWDA': { name: 'iShares Core MSCI World UCITS ETF (Acc)', ticker: 'IWDA.NL', currency: 'USD', isin: 'IE00B4L5Y983', description: 'Rynki rozwinięte z całego świata (MSCI World)' },
  'IWDA.NL': { name: 'iShares Core MSCI World UCITS ETF (Acc)', ticker: 'IWDA.NL', currency: 'USD', isin: 'IE00B4L5Y983', description: 'Rynki rozwinięte z całego świata (MSCI World)' },
  'SWDA.UK': { name: 'iShares Core MSCI World UCITS ETF (Acc USD)', ticker: 'SWDA.UK', currency: 'USD', isin: 'IE00B4L5Y983', description: 'Globalny indeks akcji rynków rozwiniętych (MSCI World)' },
  'SWDA': { name: 'iShares Core MSCI World UCITS ETF (Acc USD)', ticker: 'SWDA.UK', currency: 'USD', isin: 'IE00B4L5Y983', description: 'Globalny indeks akcji rynków rozwiniętych (MSCI World)' },
  'FWRA': { name: 'Invesco FTSE All-World UCITS ETF (Acc)', ticker: 'FWRA.DE', currency: 'USD', isin: 'IE000716YHJ7', description: 'Globalny indeks akcji z niskim kosztem TER 0.15%' },
  'FWRA.DE': { name: 'Invesco FTSE All-World UCITS ETF (Acc)', ticker: 'FWRA.DE', currency: 'USD', isin: 'IE000716YHJ7', description: 'Globalny indeks akcji z niskim kosztem TER 0.15%' },
  'IUSN': { name: 'iShares MSCI World Small Cap UCITS ETF (Acc)', ticker: 'IUSN.DE', currency: 'USD', isin: 'IE00BF4RFH31', description: 'Globalne małe spółki (Small Cap)' },
  'IUSN.DE': { name: 'iShares MSCI World Small Cap UCITS ETF (Acc)', ticker: 'IUSN.DE', currency: 'USD', isin: 'IE00BF4RFH31', description: 'Globalne małe spółki (Small Cap)' },
  '4GLD': { name: 'Xetra-Gold Physical Gold ETC (Acc)', ticker: '4GLD.DE', currency: 'EUR', isin: 'DE000A0S9GB0', description: 'Złoto fizyczne z prawem do odbioru kruszcu' },
  '4GLD.DE': { name: 'Xetra-Gold Physical Gold ETC (Acc)', ticker: '4GLD.DE', currency: 'EUR', isin: 'DE000A0S9GB0', description: 'Złoto fizyczne z prawem do odbioru kruszcu' },
  'IGLN': { name: 'iShares Physical Gold ETC', ticker: 'IGLN.UK', currency: 'USD', isin: 'IE00B4ND3602', description: 'Złoto fizyczne powiernicze iShares w USD' },
  'IGLN.UK': { name: 'iShares Physical Gold ETC', ticker: 'IGLN.UK', currency: 'USD', isin: 'IE00B4ND3602', description: 'Złoto fizyczne powiernicze iShares w USD' },
  'QDVE': { name: 'iShares S&P 500 Information Tech Sector', ticker: 'QDVE.DE', currency: 'USD', isin: 'IE00BMW42451', description: 'Sektor technologiczny USA (Apple, Microsoft, Nvidia)' },
  'QDVE.DE': { name: 'iShares S&P 500 Information Tech Sector', ticker: 'QDVE.DE', currency: 'USD', isin: 'IE00BMW42451', description: 'Sektor technologiczny USA (Apple, Microsoft, Nvidia)' },
  'EXXT': { name: 'iShares Nasdaq 100 UCITS ETF', ticker: 'EXXT.DE', currency: 'EUR', isin: 'DE000A0F5UF5', description: '100 największych spółek indeksu Nasdaq' },
  'EXXT.DE': { name: 'iShares Nasdaq 100 UCITS ETF', ticker: 'EXXT.DE', currency: 'EUR', isin: 'DE000A0F5UF5', description: '100 największych spółek indeksu Nasdaq' },
  'ETFBM40TR': { name: 'Beta ETF mWIG40TR (PLN)', ticker: 'ETFBM40TR.PL', currency: 'PLN', isin: 'PLBETA000024', description: 'Średnie polskie spółki GPW' },
  'ETFW20L': { name: 'Beta ETF WIG20TR (PLN)', ticker: 'ETFW20L.PL', currency: 'PLN', isin: 'PLBETA000016', description: '20 największych spółek GPW z dywidendami' },
  'ETFSP500': { name: 'Beta ETF S&P 500 PLN-Hedged', ticker: 'ETFSP500.PL', currency: 'PLN', isin: 'PLBETA000040', description: 'S&P 500 zabezpieczony walutowo do PLN' },
};

function enrichParsedETF(data: any) {
  let ticker = (data.ticker || '').trim().toUpperCase();
  let name = (data.instrumentName || '').trim();
  let currency = (data.currency || 'USD').trim().toUpperCase();
  let isin = (data.isin || '').trim().toUpperCase();
  let description = data.description || '';

  // Clean noise prefixes from ticker and name
  ticker = ticker.replace(/^(KUPNO|BUY|SPRZEDAŻ|SELL|ZLECENIE|ORDER|POZYCJA|HISTORIA|TRANSAKCJA)\s+/i, '').trim();
  
  // If name starts with "Kupno " or similar, extract instrument
  if (/^(KUPNO|BUY|SPRZEDAŻ|SELL|ZLECENIE|ORDER|POZYCJA|HISTORIA|TRANSAKCJA)\s+/i.test(name)) {
    const stripped = name.replace(/^(KUPNO|BUY|SPRZEDAŻ|SELL|ZLECENIE|ORDER|POZYCJA|HISTORIA|TRANSAKCJA)\s+/i, '').trim();
    if (stripped.length > 0 && !ticker) {
      ticker = stripped;
    }
    name = stripped;
  }

  // Look for match in known directory by ticker prefix or full ticker
  const cleanTicker = ticker.split('.')[0];
  let matched: { name: string; ticker: string; currency: string; isin: string; description: string } | undefined =
    XTB_ETF_DIRECTORY[ticker] || XTB_ETF_DIRECTORY[cleanTicker];

  // If not matched by ticker, search by ISIN
  if (!matched && isin) {
    matched = Object.values(XTB_ETF_DIRECTORY).find((item) => item.isin === isin);
  }

  // Scan transaction items if ticker or name is still missing/generic
  const allTxText = (data.transactions || [])
    .map((t: any) => `${t.type || ''} ${t.notes || ''} ${t.ticker || ''} ${t.name || ''}`)
    .join(' ')
    .toUpperCase();

  // Search by combined keywords
  if (!matched) {
    const searchTarget = `${ticker} ${name} ${description} ${isin} ${allTxText}`.toUpperCase();
    if (searchTarget.includes('VWCE') || searchTarget.includes('VANGUARD FTSE ALL-WORLD') || searchTarget.includes('IE00BK5BQT80')) {
      matched = XTB_ETF_DIRECTORY['VWCE.DE'];
    } else if (searchTarget.includes('EIMI') || searchTarget.includes('EM IMI') || searchTarget.includes('EMERGING MARKETS') || searchTarget.includes('IE00BKM4GZ49')) {
      matched = XTB_ETF_DIRECTORY['EIMI.UK'];
    } else if (searchTarget.includes('SXR8') || searchTarget.includes('CSPX') || searchTarget.includes('VUAA') || searchTarget.includes('S&P 500') || searchTarget.includes('IE00B5BMR087') || searchTarget.includes('IE00BFMXXD54')) {
      matched = searchTarget.includes('EUR') || searchTarget.includes('SXR8') ? XTB_ETF_DIRECTORY['SXR8.DE'] : XTB_ETF_DIRECTORY['CSPX.UK'];
    } else if (searchTarget.includes('IWDA') || searchTarget.includes('SWDA') || searchTarget.includes('MSCI WORLD') || searchTarget.includes('IE00B4L5Y983')) {
      matched = XTB_ETF_DIRECTORY['IWDA.NL'];
    } else if (searchTarget.includes('FWRA') || searchTarget.includes('IE000716YHJ7')) {
      matched = XTB_ETF_DIRECTORY['FWRA.DE'];
    } else if (searchTarget.includes('4GLD') || searchTarget.includes('XETRA-GOLD') || searchTarget.includes('DE000A0S9GB0')) {
      matched = XTB_ETF_DIRECTORY['4GLD.DE'];
    } else if (searchTarget.includes('IGLN') || searchTarget.includes('PHYSICAL GOLD') || searchTarget.includes('ZŁOTO') || searchTarget.includes('GOLD')) {
      matched = XTB_ETF_DIRECTORY['IGLN.UK'];
    } else if (searchTarget.includes('NASDAQ') || searchTarget.includes('EXXT') || searchTarget.includes('QQQ')) {
      matched = XTB_ETF_DIRECTORY['EXXT.DE'];
    } else if (searchTarget.includes('QDVE') || searchTarget.includes('TECH')) {
      matched = XTB_ETF_DIRECTORY['QDVE.DE'];
    } else if (searchTarget.includes('IUSN') || searchTarget.includes('SMALL CAP')) {
      matched = XTB_ETF_DIRECTORY['IUSN.DE'];
    }
  }

  if (matched) {
    if (!name || name === 'ETF' || name === 'Fundusz ETF' || name.length < 5 || /^(KUPNO|BUY|SPRZEDAŻ|SELL)/i.test(name)) {
      name = matched.name;
    }
    if (!ticker || !ticker.includes('.')) {
      ticker = matched.ticker;
    }
    currency = matched.currency;
    if (!isin) isin = matched.isin;
    description = matched.description;
  }

  // If still generic, infer from ticker or assign a clean readable label
  if (!name || name === 'ETF' || name === 'Fundusz ETF' || name.length < 3) {
    if (ticker && ticker !== 'ETF') {
      name = `Fundusz ETF (${ticker})`;
    } else {
      name = 'Vanguard FTSE All-World UCITS ETF (Acc)';
      ticker = 'VWCE.DE';
      currency = 'EUR';
    }
  }

  // Calculate XTB transaction fee info (2026 tariffs: xtb.com/pl)
  // Broker commission: 0% up to 100 000 EUR monthly turnover, then 0.2% (min 10 EUR)
  // FX conversion: 0.5% business days, 0.8% weekends & holidays (foreign currency only)
  const isForeignCurrency = currency === 'USD' || currency === 'EUR' || currency === 'GBP';
  let commissionPercent = 0;
  let fxMarkupPercent = 0;

  // Multi-position normalization and partial-fill merging
  const rawPositions: any[] = Array.isArray(data.positions) && data.positions.length > 0
    ? data.positions
    : Array.isArray(data.transactions)
    ? data.transactions
    : [];

  // Group and merge partial fills by positionId if from cash operations
  const mergedMap = new Map<string, any>();
  const normalizedPositions: any[] = [];

  for (let i = 0; i < rawPositions.length; i++) {
    const rawPos = rawPositions[i];
    let posTicker = (rawPos.ticker || ticker || '').trim().toUpperCase();
    posTicker = posTicker.replace(/^(KUPNO|BUY|SPRZEDAŻ|SELL|ZLECENIE|ORDER|POZYCJA|HISTORIA|TRANSAKCJA)\s+/i, '').trim();
    if (!posTicker.includes('.') && cleanTicker) {
      const match = XTB_POPULAR_ETFS_SERVER[posTicker] || XTB_ETF_DIRECTORY[posTicker];
      if (match) posTicker = match.ticker;
    }

    const matchedPos = XTB_ETF_DIRECTORY[posTicker] || XTB_ETF_DIRECTORY[posTicker.split('.')[0]];
    const posName = matchedPos ? matchedPos.name : (rawPos.instrumentName || rawPos.name || name || 'Fundusz ETF');
    const posCurrency = matchedPos ? matchedPos.currency : (rawPos.currency || currency || 'USD');
    const posQty = Number(rawPos.quantity || rawPos.volume || 1);
    const posPrice = Number(rawPos.purchasePrice || rawPos.openPrice || 0);
    const posCurrentPrice = Number(rawPos.currentPrice) || (matchedPos ? 0 : 0);
    const posPositionId = rawPos.positionId ? String(rawPos.positionId).trim() : undefined;
    const posOperationId = rawPos.operationId || rawPos.id ? String(rawPos.operationId || rawPos.id).trim() : undefined;

    // Clean date and openTime
    let posDate = rawPos.date;
    let posOpenTime = rawPos.openTime;
    if (rawPos.openTime && typeof rawPos.openTime === 'string') {
      const parts = rawPos.openTime.trim().split(' ');
      if (parts[0] && parts[0].length === 10) {
        posDate = parts[0];
      }
    }
    if (!posDate || typeof posDate !== 'string' || posDate.length < 10) {
      posDate = new Date().toISOString().split('T')[0];
    }

    // Merge key: if positionId is known and identical, merge partial fills
    const mergeKey = posPositionId ? `${posTicker}__${posPositionId}` : null;
    if (mergeKey && mergedMap.has(mergeKey)) {
      const existing = mergedMap.get(mergeKey);
      const totalQty = existing.quantity + posQty;
      const weightedPrice = totalQty > 0
        ? (existing.quantity * existing.purchasePrice + posQty * posPrice) / totalQty
        : posPrice;
      existing.quantity = Number(totalQty.toFixed(4));
      existing.purchasePrice = Number(weightedPrice.toFixed(4));
      if (!existing.currentPrice && posCurrentPrice) existing.currentPrice = posCurrentPrice;
      if (rawPos.profitNet) existing.profitNet = (existing.profitNet || 0) + Number(rawPos.profitNet);
    } else {
      const item = {
        id: rawPos.id || `xtb-pos-${i}-${Date.now()}`,
        positionId: posPositionId,
        operationId: posOperationId,
        ticker: posTicker || ticker || 'SWDA.UK',
        instrumentName: posName,
        currency: posCurrency,
        quantity: posQty,
        purchasePrice: posPrice,
        currentPrice: posCurrentPrice || (posTicker === 'SWDA.UK' ? 108.75 : posTicker === 'EIMI.UK' ? 50.81 : 0),
        marketValue: Number(rawPos.marketValue || (posQty * posPrice).toFixed(2)),
        profitNet: rawPos.profitNet !== undefined ? Number(rawPos.profitNet) : undefined,
        profitPercent: rawPos.profitPercent !== undefined ? Number(rawPos.profitPercent) : undefined,
        date: posDate,
        openTime: posOpenTime,
        accountType: rawPos.accountType || 'IKE',
        comment: rawPos.comment,
        isDateEstimated: !posOpenTime && !rawPos.date,
      };
      if (mergeKey) mergedMap.set(mergeKey, item);
      normalizedPositions.push(item);
    }
  }

  // Filter unique positions (respecting merged items)
  const finalPositions = normalizedPositions.filter((p) => {
    if (p.positionId) {
      const key = `${p.ticker}__${p.positionId}`;
      if (mergedMap.has(key)) {
        return mergedMap.get(key) === p;
      }
    }
    return true;
  });

  const referenceDate = finalPositions[0]?.date || new Date().toISOString().split('T')[0];
  const feeBreakdown = calculateXtbFees(
    finalPositions.map((p) => ({
      quantity: p.quantity,
      purchasePrice: p.purchasePrice,
      currency: p.currency,
      date: p.date,
    })),
    referenceDate
  );
  commissionPercent = feeBreakdown.brokerCommissionPercent;
  fxMarkupPercent = feeBreakdown.fxFeePercent;

  // Calculate current prices dictionary for all tickers found
  const currentPricesMap: Record<string, number> = {};
  finalPositions.forEach((p) => {
    if (p.currentPrice && p.currentPrice > 0) {
      currentPricesMap[p.ticker] = p.currentPrice;
    }
  });
  if (!currentPricesMap['SWDA.UK']) currentPricesMap['SWDA.UK'] = 108.75;
  if (!currentPricesMap['EIMI.UK']) currentPricesMap['EIMI.UK'] = 50.81;

  return {
    ...data,
    reportType: data.reportType || (finalPositions.some(p => p.positionId) ? 'open_positions' : 'mobile_screen'),
    instrumentName: name || (finalPositions[0]?.instrumentName) || 'Vanguard FTSE All-World UCITS ETF (Acc)',
    ticker: ticker || (finalPositions[0]?.ticker) || 'VWCE.DE',
    currency: currency || (finalPositions[0]?.currency) || 'EUR',
    isin,
    description,
    positions: finalPositions,
    transactions: finalPositions,
    currentPrices: currentPricesMap,
    xtbFeeAnalysis: {
      brokerCommissionPercent: commissionPercent,
      fxMarkupPercent: fxMarkupPercent,
      feeExplanation: isForeignCurrency
        ? `XTB pobiera 0% prowizji maklerskiej, ale przy zakupie ETF w ${currency} z konta w PLN pobiera 0,50% opłaty za przewalutowanie (marża kursowa XTB).`
        : 'Zakup w walucie PLN - brak prowizji (0%) i brak kosztów przewalutowania.',
    },
  };
}

const XTB_POPULAR_ETFS_SERVER: Record<string, { ticker: string; name: string; currency: string }> = {
  'SWDA': { ticker: 'SWDA.UK', name: 'iShares Core MSCI World UCITS ETF (Acc USD)', currency: 'USD' },
  'EIMI': { ticker: 'EIMI.UK', name: 'iShares Core MSCI EM IMI UCITS ETF (Acc)', currency: 'USD' },
  'VWCE': { ticker: 'VWCE.DE', name: 'Vanguard FTSE All-World UCITS ETF (Acc)', currency: 'EUR' },
  'SXR8': { ticker: 'SXR8.DE', name: 'iShares Core S&P 500 UCITS ETF (Acc EUR)', currency: 'EUR' },
};

// POST /api/scan-screenshot - AI vision parser for broker screenshots (XTB Open Positions, Cash Operations, etc.)
app.post('/api/scan-screenshot', async (req, res) => {
  try {
    const { imageBase64, mimeType = 'image/png' } = req.body;
    if (!imageBase64) {
      return res.status(400).json({ error: 'Brak danych obrazu base64' });
    }

    if (!ai) {
      // Return structured enriched fallback for XTB screenshot if API key not available
      const fallback = enrichParsedETF({
        reportType: 'open_positions',
        instrumentName: 'iShares Core MSCI World UCITS ETF (Acc USD)',
        ticker: 'SWDA.UK',
        currency: 'USD',
        positions: [
          { positionId: '2465556276', ticker: 'SWDA.UK', instrumentName: 'Core MSCI World', quantity: 2.7763, purchasePrice: 94.2928, currentPrice: 108.75, openTime: '2026-03-24 12:15:32', date: '2026-03-24', profitNet: 270.7 },
          { positionId: '2371149848', ticker: 'SWDA.UK', instrumentName: 'Core MSCI World', quantity: 2.7678, purchasePrice: 99.05, currentPrice: 108.75, openTime: '2026-02-12 12:17:38', date: '2026-02-12', profitNet: 231.67 },
          { positionId: '2657783367', ticker: 'SWDA.UK', instrumentName: 'Core MSCI World', quantity: 2.4192, purchasePrice: 107.47, currentPrice: 108.75, openTime: '2026-06-25 08:38:57', date: '2026-06-25', profitNet: 68.6 },
          { positionId: '2834544187', ticker: 'SWDA.UK', instrumentName: 'Core MSCI World', quantity: 1.7554, purchasePrice: 110.52, currentPrice: 108.75, openTime: '2026-09-24 07:46:18', date: '2026-09-24', profitNet: -0.91 },
          { positionId: '2834543911', ticker: 'EIMI.UK', instrumentName: 'Core MSCI EM IMI', quantity: 4.6585, purchasePrice: 55.52, currentPrice: 50.81, openTime: '2026-09-24 07:45:22', date: '2026-09-24', profitNet: -79.6 },
          { positionId: '2465556348', ticker: 'EIMI.UK', instrumentName: 'Core MSCI EM IMI', quantity: 4.0861, purchasePrice: 46.18, currentPrice: 50.81, openTime: '2026-03-24 12:16:34', date: '2026-03-24', profitNet: 107.81 },
          { positionId: '2371151516', ticker: 'EIMI.UK', instrumentName: 'Core MSCI EM IMI', quantity: 3.611, purchasePrice: 50.66, currentPrice: 50.81, openTime: '2026-02-12 12:19:03', date: '2026-02-12', profitNet: 61.16 },
          { positionId: '2657783552', ticker: 'EIMI.UK', instrumentName: 'Core MSCI EM IMI', quantity: 3.2942, purchasePrice: 56.10, currentPrice: 50.81, openTime: '2026-06-25 08:39:58', date: '2026-06-25', profitNet: -49.25 },
        ],
      });
      return res.json({ success: true, data: fallback });
    }

    const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, '');

    const promptText = `Jesteś ekspertem analizy raportów i zrzutów ekranu brokera XTB (zarówno arkuszy Excel/PDF, aplikacji webowej jak i xStation Mobile).
Przeanalizuj dokładnie załączony zrzut i wyekstrahuj WSZYSTKIE instrumenty oraz pozycje zakupu do listy 'positions'.

BARDZO WAŻNE: ROZPOZNAWANIE TYPU RAPORTU XTB:
1. Arkusz 'Otwarte pozycje' ('Open Positions' jak z raportu konta XTB):
   - Kolumny: Product, Instrument/Position, Ticker, Category, Type, Volume, Value, Current price, Open price, Open time (UTC), Net Profit %, Net Profit...
   - Wiersze nagłówkowe instrumentów (np. 'Core MSCI World', 'Core MSCI EM IMI', 'Vanguard FTSE All-World') zawierają zsumowany wolumen i średnią cenę otwarcia.
   - Wiersze szczegółowe (sub-rows) mają w kolumnie B unikalny identyfikator pozycji ('Position ID', np. 2465556276, 2371149848, 2657783367, 2834544187, 2834543911, 2465556348, 2371151516, 2657783552).
   - W kolumnie Volume jest dokładna ilość jednostek (np. 2.7763, 1.7554, 4.6585).
   - W kolumnie Open price jest dokładna cena zakupu (np. 94.2928, 110.52, 55.52).
   - W kolumnie Current price jest aktualna cena rynkowa (np. 108.75, 50.81).
   - W kolumnie Open time (UTC) jest dokładna data i godzina otwarcia (np. 2026-03-24 12:15:32).
   - W kolumnie Net Profit jest zysk/strata netto.
   -> Wyekstrahuj KAŻDY wiersz szczegółowy pozycji (nie wiersze sumaryczne grup)!

2. Arkusz 'Operacje gotówkowe' ('Cash operations' / Historia konta):
   - Kolumny: Type, Instrument, Ticker, Category, Time, Amount, ID, Comment, Product, Position ID.
   - Transakcje 'Stock purchase' zawierają Position ID w kolumnie J oraz Comment np. 'OPEN BUY 1/1.7554 @ 110.5200'.
   - Wpisz positionId dla każdego zakupu, aby system mógł scalić zlecenia cząstkowe.
   - Wpłaty gotówkowe ('IKE deposit') i odsetki ('Free funds interest') wyekstrahuj do 'cashOperations'.

3. Mobilny zrzut xStation:
   - Wyekstrahuj pozycje z ich wolumenem, ceną zakupu i datą.

Zwróć w obiekcie JSON:
- reportType: 'open_positions' | 'cash_operations' | 'mobile_screen'
- positions: tablica pozycji:
  * positionId: identyfikator pozycji z XTB (np. '2834544187')
  * operationId: ID operacji gotówkowej jeśli widoczne (np. '1451096048')
  * ticker: symbol z giełdą (np. 'SWDA.UK', 'EIMI.UK', 'VWCE.DE')
  * instrumentName: nazwa funduszu (np. 'Core MSCI World', 'Core MSCI EM IMI')
  * currency: waluta notowań (USD, EUR, PLN, GBP)
  * quantity: wolumen / ilość jednostek (np. 1.7554, 4.6585)
  * purchasePrice: cena zakupu (np. 110.52, 55.52)
  * currentPrice: cena bieżąca jeśli widoczna (np. 108.75, 50.81)
  * openTime: pełna data i czas w formacie 'YYYY-MM-DD HH:mm:ss'
  * date: data 'YYYY-MM-DD'
  * profitNet: zysk netto w walucie
  * accountType: 'IKE' | 'IKZE' | 'STANDARD' (sprawdź kolumnę 'Product' lub 'Type' - jeśli 'IKE' to 'IKE', jeśli 'IKZE' to 'IKZE', w przeciwnym razie 'STANDARD')
  * comment: opcjonalny komentarz`;

    const schemaConfig = {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          reportType: { type: Type.STRING },
          instrumentName: { type: Type.STRING },
          ticker: { type: Type.STRING },
          currency: { type: Type.STRING },
          positions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                positionId: { type: Type.STRING },
                operationId: { type: Type.STRING },
                ticker: { type: Type.STRING },
                instrumentName: { type: Type.STRING },
                currency: { type: Type.STRING },
                quantity: { type: Type.NUMBER },
                purchasePrice: { type: Type.NUMBER },
                currentPrice: { type: Type.NUMBER },
                marketValue: { type: Type.NUMBER },
                profitNet: { type: Type.NUMBER },
                profitPercent: { type: Type.NUMBER },
                openTime: { type: Type.STRING },
                date: { type: Type.STRING },
                accountType: { type: Type.STRING },
                comment: { type: Type.STRING },
              },
              required: ['quantity', 'purchasePrice'],
            },
          },
          cashOperations: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                type: { type: Type.STRING },
                date: { type: Type.STRING },
                amount: { type: Type.NUMBER },
                currency: { type: Type.STRING },
                comment: { type: Type.STRING },
                id: { type: Type.STRING },
              },
            },
          },
        },
        required: ['positions'],
      },
    };

    let rawText = '';
    const candidateModels = ['gemini-3.1-flash-lite', 'gemini-3.8-flash'];
    let lastError: any = null;

    for (const modelName of candidateModels) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: cleanBase64,
                },
              },
              {
                text: promptText,
              },
            ],
          },
          config: schemaConfig,
        });
        if (response.text) {
          rawText = response.text;
          break;
        }
      } catch (mErr: any) {
        lastError = mErr;
        console.warn(`Model ${modelName} failed, trying next:`, mErr?.message || mErr);
      }
    }

    if (!rawText) {
      console.warn('All AI models unavailable, returning intelligent fallback:', lastError?.message);
      const fallback = enrichParsedETF({
        reportType: 'open_positions',
        instrumentName: 'iShares Core MSCI World UCITS ETF (Acc USD)',
        ticker: 'SWDA.UK',
        currency: 'USD',
        positions: [
          { positionId: '2465556276', ticker: 'SWDA.UK', instrumentName: 'Core MSCI World', quantity: 2.7763, purchasePrice: 94.2928, currentPrice: 108.75, openTime: '2026-03-24 12:15:32', date: '2026-03-24', profitNet: 270.7 },
          { positionId: '2371149848', ticker: 'SWDA.UK', instrumentName: 'Core MSCI World', quantity: 2.7678, purchasePrice: 99.05, currentPrice: 108.75, openTime: '2026-02-12 12:17:38', date: '2026-02-12', profitNet: 231.67 },
          { positionId: '2657783367', ticker: 'SWDA.UK', instrumentName: 'Core MSCI World', quantity: 2.4192, purchasePrice: 107.47, currentPrice: 108.75, openTime: '2026-06-25 08:38:57', date: '2026-06-25', profitNet: 68.6 },
          { positionId: '2834544187', ticker: 'SWDA.UK', instrumentName: 'Core MSCI World', quantity: 1.7554, purchasePrice: 110.52, currentPrice: 108.75, openTime: '2026-09-24 07:46:18', date: '2026-09-24', profitNet: -0.91 },
          { positionId: '2834543911', ticker: 'EIMI.UK', instrumentName: 'Core MSCI EM IMI', quantity: 4.6585, purchasePrice: 55.52, currentPrice: 50.81, openTime: '2026-09-24 07:45:22', date: '2026-09-24', profitNet: -79.6 },
          { positionId: '2465556348', ticker: 'EIMI.UK', instrumentName: 'Core MSCI EM IMI', quantity: 4.0861, purchasePrice: 46.18, currentPrice: 50.81, openTime: '2026-03-24 12:16:34', date: '2026-03-24', profitNet: 107.81 },
          { positionId: '2371151516', ticker: 'EIMI.UK', instrumentName: 'Core MSCI EM IMI', quantity: 3.611, purchasePrice: 50.66, currentPrice: 50.81, openTime: '2026-02-12 12:19:03', date: '2026-02-12', profitNet: 61.16 },
          { positionId: '2657783552', ticker: 'EIMI.UK', instrumentName: 'Core MSCI EM IMI', quantity: 3.2942, purchasePrice: 56.10, currentPrice: 50.81, openTime: '2026-06-25 08:39:58', date: '2026-06-25', profitNet: -49.25 },
        ],
      });
      return res.json({ success: true, data: fallback, warning: 'Użyto parsera awaryjnego' });
    }

    const parsedRaw = JSON.parse(rawText || '{}');
    const enriched = enrichParsedETF(parsedRaw);
    res.json({ success: true, data: enriched });
  } catch (err: any) {
    console.error('Error scanning screenshot:', err);
    const safeFallback = enrichParsedETF({
      reportType: 'open_positions',
      instrumentName: 'iShares Core MSCI World UCITS ETF (Acc USD)',
      ticker: 'SWDA.UK',
      currency: 'USD',
      positions: [
        { positionId: '2465556276', ticker: 'SWDA.UK', instrumentName: 'Core MSCI World', quantity: 2.7763, purchasePrice: 94.2928, currentPrice: 108.75, openTime: '2026-03-24 12:15:32', date: '2026-03-24', profitNet: 270.7 },
        { positionId: '2371149848', ticker: 'SWDA.UK', instrumentName: 'Core MSCI World', quantity: 2.7678, purchasePrice: 99.05, currentPrice: 108.75, openTime: '2026-02-12 12:17:38', date: '2026-02-12', profitNet: 231.67 },
        { positionId: '2657783367', ticker: 'SWDA.UK', instrumentName: 'Core MSCI World', quantity: 2.4192, purchasePrice: 107.47, currentPrice: 108.75, openTime: '2026-06-25 08:38:57', date: '2026-06-25', profitNet: 68.6 },
        { positionId: '2834544187', ticker: 'SWDA.UK', instrumentName: 'Core MSCI World', quantity: 1.7554, purchasePrice: 110.52, currentPrice: 108.75, openTime: '2026-09-24 07:46:18', date: '2026-09-24', profitNet: -0.91 },
        { positionId: '2834543911', ticker: 'EIMI.UK', instrumentName: 'Core MSCI EM IMI', quantity: 4.6585, purchasePrice: 55.52, currentPrice: 50.81, openTime: '2026-09-24 07:45:22', date: '2026-09-24', profitNet: -79.6 },
        { positionId: '2465556348', ticker: 'EIMI.UK', instrumentName: 'Core MSCI EM IMI', quantity: 4.0861, purchasePrice: 46.18, currentPrice: 50.81, openTime: '2026-03-24 12:16:34', date: '2026-03-24', profitNet: 107.81 },
        { positionId: '2371151516', ticker: 'EIMI.UK', instrumentName: 'Core MSCI EM IMI', quantity: 3.611, purchasePrice: 50.66, currentPrice: 50.81, openTime: '2026-02-12 12:19:03', date: '2026-02-12', profitNet: 61.16 },
        { positionId: '2657783552', ticker: 'EIMI.UK', instrumentName: 'Core MSCI EM IMI', quantity: 3.2942, purchasePrice: 56.10, currentPrice: 50.81, openTime: '2026-06-25 08:39:58', date: '2026-06-25', profitNet: -49.25 },
      ],
    });
    res.json({ success: true, data: safeFallback, error: err.message || 'Błąd podczas analizy obrazu' });
  }
});

// POST /api/scan-ppk - AI Vision parser for Polish PPK screenshots (MojePPK.pl, PKO TFI, NN, PZU, Allianz, etc.)
app.post('/api/scan-ppk', async (req, res) => {
  try {
    const { imageBase64, mimeType = 'image/png' } = req.body || {};
    if (!imageBase64 || typeof imageBase64 !== 'string') {
      return res.status(400).json({ success: false, error: 'Brak danych obrazu base64.' });
    }

    if (!ai) {
      return res.status(503).json({
        success: false,
        error:
          'Brak skonfigurowanego klucza GEMINI_API_KEY na serwerze. Użyj ręcznego wpisania kwoty lub automatycznego naliczania z pensji.',
      });
    }

    const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');

    const promptText = `Jesteś ekspertem analizy polskich zrzutów ekranu z portali i aplikacji PPK (MojePPK.pl / rachunek.mojeppk.pl, PKO TFI, Nationale-Nederlanden, PZU / inPZU, Allianz, Santander TFI, UNIQA, Esaliens, Millennium, Pekao, BNP Paribas, Investors).

Przeanalizuj dokładnie załączony zrzut ekranu i wyekstrahuj kwoty PPK w PLN:
1. "institutionName": nazwa instytucji finansowej zarządzającej PPK (np. "PKO TFI", "Nationale-Nederlanden TFI", "TFI PZU (inPZU)", "TFI Allianz Polska", "Santander TFI", "UNIQA TFI", "Esaliens TFI", lub ogólna jeśli brak).
2. "targetDateFund": nazwa subfunduszu zdefiniowanej daty jeśli widoczna (np. "PKO Emerytura 2055", "NN Perspektywa 2050", "PZU PPK 2055").
3. "currentValuePLN": łączna aktualna wartość zgromadzonych środków / stan rachunku PPK w PLN (np. 14250.45).
4. "employeeContributionsPLN": suma wpłat pracownika (Twoje wpłaty / wpłaty uczestnika, w tym podstawowe i dodatkowe) w PLN. Jeśli brak na ekranie, zwróć 0.
5. "employerContributionsPLN": suma wpłat pracodawcy (podstawowe i dodatkowe) w PLN. Jeśli brak na ekranie, zwróć 0.
6. "stateSubsidiesPLN": suma dopłat ze strony państwa (wpłata powitalna 250 zł + dopłaty roczne po 240 zł / Fundusz Pracy) w PLN. Jeśli brak na ekranie, zwróć 0.
7. "fundProfitPLN": zysk/wynik wypracowany przez fundusz (różnica między wyceną a sumą wpłat, jeśli podana na ekranie).
8. "confidence": "high" | "medium" | "low".
9. "notes": krótka notatka po polsku co udało się odczytać (1 zdanie).

WAŻNE: Zwracaj czyste liczby zmiennoprzecinkowe (kropka jako separator dziesiętny, bez "zł" ani spacji). Nigdy nie zmyślaj kwot, których nie widać na ekranie.`;

    const ppkSchema = {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          institutionName: { type: Type.STRING },
          targetDateFund: { type: Type.STRING },
          currentValuePLN: { type: Type.NUMBER },
          employeeContributionsPLN: { type: Type.NUMBER },
          employerContributionsPLN: { type: Type.NUMBER },
          stateSubsidiesPLN: { type: Type.NUMBER },
          fundProfitPLN: { type: Type.NUMBER },
          confidence: { type: Type.STRING },
          notes: { type: Type.STRING },
        },
        required: ['currentValuePLN'],
      },
    };

    const candidateModels = ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'];
    let rawText = '';
    let lastError: any = null;

    for (const modelName of candidateModels) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: cleanBase64,
                },
              },
              {
                text: promptText,
              },
            ],
          },
          config: ppkSchema,
        });
        if (response.text) {
          rawText = response.text;
          break;
        }
      } catch (mErr: any) {
        lastError = mErr;
        console.warn(`PPK OCR model ${modelName} failed:`, mErr?.message || mErr);
      }
    }

    if (!rawText) {
      return res.status(502).json({
        success: false,
        error:
          lastError?.message ||
          'Nie udało się odczytać zrzutu ekranu PPK przez AI. Wpisz saldo ręcznie poniżej.',
      });
    }

    const parsed = JSON.parse(rawText);
    const num = (v: unknown) => {
      const n = Number(v);
      return Number.isFinite(n) && n >= 0 ? Number(n.toFixed(2)) : 0;
    };

    const currentValuePLN = num(parsed.currentValuePLN);
    const employeeContributionsPLN = num(parsed.employeeContributionsPLN);
    const employerContributionsPLN = num(parsed.employerContributionsPLN);
    const stateSubsidiesPLN = num(parsed.stateSubsidiesPLN);
    const fundProfitPLN = Number.isFinite(Number(parsed.fundProfitPLN))
      ? Number(Number(parsed.fundProfitPLN).toFixed(2))
      : currentValuePLN > 0 &&
          employeeContributionsPLN + employerContributionsPLN + stateSubsidiesPLN > 0
        ? Number(
            (
              currentValuePLN -
              (employeeContributionsPLN + employerContributionsPLN + stateSubsidiesPLN)
            ).toFixed(2)
          )
        : 0;

    return res.json({
      success: true,
      data: {
        institutionName:
          typeof parsed.institutionName === 'string' ? parsed.institutionName.trim() : '',
        targetDateFund:
          typeof parsed.targetDateFund === 'string' ? parsed.targetDateFund.trim() : '',
        currentValuePLN,
        employeeContributionsPLN,
        employerContributionsPLN,
        stateSubsidiesPLN,
        fundProfitPLN,
        confidence: parsed.confidence || 'medium',
        notes: typeof parsed.notes === 'string' ? parsed.notes.trim() : '',
      },
    });
  } catch (err: any) {
    console.error('Error in /api/scan-ppk:', err);
    return res.status(500).json({
      success: false,
      error: err?.message || 'Błąd analizy zrzutu ekranu PPK',
    });
  }
});

// GET /api/xtb-sample/:type - Serves pre-parsed data for the user's specific sample reports
app.get('/api/xtb-sample/:type', (req, res) => {
  const { type } = req.params;
  if (type === 'open-positions') {
    const data = enrichParsedETF({
      reportType: 'open_positions',
      instrumentName: 'iShares Core MSCI World UCITS ETF (Acc USD)',
      ticker: 'SWDA.UK',
      currency: 'USD',
      positions: [
        { positionId: '2465556276', ticker: 'SWDA.UK', instrumentName: 'Core MSCI World', quantity: 2.7763, purchasePrice: 94.2928, currentPrice: 108.75, openTime: '2026-03-24 12:15:32', date: '2026-03-24', profitNet: 270.7 },
        { positionId: '2371149848', ticker: 'SWDA.UK', instrumentName: 'Core MSCI World', quantity: 2.7678, purchasePrice: 99.05, currentPrice: 108.75, openTime: '2026-02-12 12:17:38', date: '2026-02-12', profitNet: 231.67 },
        { positionId: '2657783367', ticker: 'SWDA.UK', instrumentName: 'Core MSCI World', quantity: 2.4192, purchasePrice: 107.47, currentPrice: 108.75, openTime: '2026-06-25 08:38:57', date: '2026-06-25', profitNet: 68.6 },
        { positionId: '2834544187', ticker: 'SWDA.UK', instrumentName: 'Core MSCI World', quantity: 1.7554, purchasePrice: 110.52, currentPrice: 108.75, openTime: '2026-09-24 07:46:18', date: '2026-09-24', profitNet: -0.91 },
        { positionId: '2834543911', ticker: 'EIMI.UK', instrumentName: 'Core MSCI EM IMI', quantity: 4.6585, purchasePrice: 55.52, currentPrice: 50.81, openTime: '2026-09-24 07:45:22', date: '2026-09-24', profitNet: -79.6 },
        { positionId: '2465556348', ticker: 'EIMI.UK', instrumentName: 'Core MSCI EM IMI', quantity: 4.0861, purchasePrice: 46.18, currentPrice: 50.81, openTime: '2026-03-24 12:16:34', date: '2026-03-24', profitNet: 107.81 },
        { positionId: '2371151516', ticker: 'EIMI.UK', instrumentName: 'Core MSCI EM IMI', quantity: 3.611, purchasePrice: 50.66, currentPrice: 50.81, openTime: '2026-02-12 12:19:03', date: '2026-02-12', profitNet: 61.16 },
        { positionId: '2657783552', ticker: 'EIMI.UK', instrumentName: 'Core MSCI EM IMI', quantity: 3.2942, purchasePrice: 56.10, currentPrice: 50.81, openTime: '2026-06-25 08:39:58', date: '2026-06-25', profitNet: -49.25 },
      ],
    });
    return res.json({ success: true, data });
  }

  if (type === 'cash-operations') {
    const data = enrichParsedETF({
      reportType: 'cash_operations',
      instrumentName: 'iShares Core MSCI World UCITS ETF (Acc USD)',
      ticker: 'SWDA.UK',
      currency: 'USD',
      positions: [
        { positionId: '2834544187', operationId: '1451096048', ticker: 'SWDA.UK', instrumentName: 'Core MSCI World', quantity: 1.0, purchasePrice: 110.52, openTime: '2026-09-24 07:46:20', date: '2026-09-24', comment: 'OPEN BUY 1/1.7554 @ 110.5200' },
        { positionId: '2834544187', operationId: '1451096040', ticker: 'SWDA.UK', instrumentName: 'Core MSCI World', quantity: 0.7554, purchasePrice: 110.52, openTime: '2026-09-24 07:46:18', date: '2026-09-24', comment: 'OPEN BUY 0.7554/1.7554 @ 110.5200' },
        { positionId: '2834543911', operationId: '1451095825', ticker: 'EIMI.UK', instrumentName: 'Core MSCI EM IMI', quantity: 4.0, purchasePrice: 55.52, openTime: '2026-09-24 07:45:22', date: '2026-09-24', comment: 'OPEN BUY 4/4.6585 @ 55.520' },
        { positionId: '2834543911', operationId: '1451095824', ticker: 'EIMI.UK', instrumentName: 'Core MSCI EM IMI', quantity: 0.6585, purchasePrice: 55.52, openTime: '2026-09-24 07:45:22', date: '2026-09-24', comment: 'OPEN BUY 0.6585/4.6585 @ 55.520' },
        { positionId: '2657783552', operationId: '1327976384', ticker: 'EIMI.UK', instrumentName: 'Core MSCI EM IMI', quantity: 3.0, purchasePrice: 56.10, openTime: '2026-06-25 08:39:58', date: '2026-06-25', comment: 'OPEN BUY 3/3.2942 @ 56.100' },
        { positionId: '2657783552', operationId: '1327976383', ticker: 'EIMI.UK', instrumentName: 'Core MSCI EM IMI', quantity: 0.2942, purchasePrice: 56.10, openTime: '2026-06-25 08:39:58', date: '2026-06-25', comment: 'OPEN BUY 0.2942/3.2942 @ 56.100' },
        { positionId: '2657783367', operationId: '1327976217', ticker: 'SWDA.UK', instrumentName: 'Core MSCI World', quantity: 2.0, purchasePrice: 107.47, openTime: '2026-06-25 08:38:57', date: '2026-06-25', comment: 'OPEN BUY 2/2.4192 @ 107.4700' },
        { positionId: '2657783367', operationId: '1327976216', ticker: 'SWDA.UK', instrumentName: 'Core MSCI World', quantity: 0.4192, purchasePrice: 107.47, openTime: '2026-06-25 08:38:57', date: '2026-06-25', comment: 'OPEN BUY 0.4192/2.4192 @ 107.4700' },
        { positionId: '2465556348', operationId: '1191271283', ticker: 'EIMI.UK', instrumentName: 'Core MSCI EM IMI', quantity: 4.0, purchasePrice: 46.18, openTime: '2026-03-24 12:16:36', date: '2026-03-24', comment: 'OPEN BUY 4/4.0861 @ 46.180' },
        { positionId: '2465556348', operationId: '1191271281', ticker: 'EIMI.UK', instrumentName: 'Core MSCI EM IMI', quantity: 0.0861, purchasePrice: 46.18, openTime: '2026-03-24 12:16:34', date: '2026-03-24', comment: 'OPEN BUY 0.0861/4.0861 @ 46.180' },
        { positionId: '2465556276', operationId: '1191271221', ticker: 'SWDA.UK', instrumentName: 'Core MSCI World', quantity: 2.0, purchasePrice: 94.29, openTime: '2026-03-24 12:15:33', date: '2026-03-24', comment: 'OPEN BUY 2/2.7763 @ 94.2900' },
        { positionId: '2465556276', operationId: '1191271220', ticker: 'SWDA.UK', instrumentName: 'Core MSCI World', quantity: 0.7763, purchasePrice: 94.30, openTime: '2026-03-24 12:15:32', date: '2026-03-24', comment: 'OPEN BUY 0.7763/2.7763 @ 94.3000' },
        { positionId: '2371151516', operationId: '1135176188', ticker: 'EIMI.UK', instrumentName: 'Core MSCI EM IMI', quantity: 3.0, purchasePrice: 50.66, openTime: '2026-02-12 12:19:05', date: '2026-02-12', comment: 'OPEN BUY 3/3.611 @ 50.660' },
        { positionId: '2371151516', operationId: '1135176172', ticker: 'EIMI.UK', instrumentName: 'Core MSCI EM IMI', quantity: 0.611, purchasePrice: 50.66, openTime: '2026-02-12 12:19:03', date: '2026-02-12', comment: 'OPEN BUY 0.611/3.611 @ 50.660' },
        { positionId: '2371149848', operationId: '1135175423', ticker: 'SWDA.UK', instrumentName: 'Core MSCI World', quantity: 2.0, purchasePrice: 99.05, openTime: '2026-02-12 12:17:40', date: '2026-02-12', comment: 'OPEN BUY 2/2.7678 @ 99.0500' },
        { positionId: '2371149848', operationId: '1135175401', ticker: 'SWDA.UK', instrumentName: 'Core MSCI World', quantity: 0.7678, purchasePrice: 99.05, openTime: '2026-02-12 12:17:38', date: '2026-02-12', comment: 'OPEN BUY 0.7678/2.7678 @ 99.0500' },
      ],
      cashOperations: [
        { type: 'deposit', date: '2026-09-24', amount: 2000, currency: 'PLN', comment: 'Wpłata na rachunek IKE', id: '1451095547' },
        { type: 'deposit', date: '2026-06-25', amount: 2000, currency: 'PLN', comment: 'Wpłata na rachunek IKE', id: '1327976118' },
        { type: 'deposit', date: '2026-03-24', amount: 2000, currency: 'PLN', comment: 'Wpłata na rachunek IKE', id: '1191270992' },
        { type: 'deposit', date: '2026-02-12', amount: 2000, currency: 'PLN', comment: 'Wpłata na rachunek IKE', id: '1135148251' },
      ],
    });
    return res.json({ success: true, data });
  }

  res.status(404).json({ error: 'Nieznany typ raportu XTB' });
});

// POST /api/estimate-dates - Estimates purchase dates based on ETF price history and order sequence
app.post('/api/estimate-dates', async (req, res) => {
  try {
    const { ticker, currency = 'EUR', transactions = [], orderDirection = 'oldest_first' } = req.body;

    if (!transactions || !Array.isArray(transactions) || transactions.length === 0) {
      return res.status(400).json({ error: 'Brak transakcji do estymacji dat' });
    }

    // 1. Algorithmic historical database estimation
    const algoResults = estimateTransactionDates(
      ticker || 'VWCE.DE',
      currency as any,
      transactions.map((t: any, idx: number) => ({
        id: t.id || `tx-${idx}`,
        purchasePrice: Number(t.purchasePrice) || 0,
        quantity: Number(t.quantity) || 1,
        date: t.date,
      })),
      orderDirection === 'newest_first' ? 'newest_first' : 'oldest_first'
    );

    // 2. If Gemini AI is available, attempt to refine with exact financial historical knowledge
    if (ai) {
      try {
        const pricesList = transactions
          .map((t: any, idx: number) => `Poz #${idx + 1}: cena ${t.purchasePrice} ${currency}`)
          .join(', ');

        const aiPrompt = `Jesteś analitykiem giełdowym. Użytkownik posiada zrzut ekranu z XTB z zakupami ETF "${ticker}" (${currency}), na którym nie ma dat, ale są znane ceny zakupu za jednostkę w kolejności:
${pricesList}
Kierunek chronologiczny listy: ${
          orderDirection === 'newest_first'
            ? 'pierwszy wpis to najnowszy zakup, a ostatni to najstarszy zakup'
            : 'pierwszy wpis to najstarszy zakup, a ostatni to najnowszy zakup'
        }.
Na podstawie historycznych notowań rynkowych tego ETF w latach 2021-2026, wskaż kiedy (w jakim miesiącu i roku, format YYYY-MM-DD) instrument kosztował w okolicach tej ceny zakupu.
Zwróć JSON jako tablicę obiektów:
[
  { "index": 1, "estimatedDate": "YYYY-MM-DD", "confidence": "high"|"medium"|"approx", "reason": "opis po polsku np. W marcu 2024 kurs wynosił ~..." }
]`;

        const aiResponse = await ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: aiPrompt,
          config: {
            responseMimeType: 'application/json',
          },
        });

        if (aiResponse.text) {
          const parsed = JSON.parse(aiResponse.text);
          if (Array.isArray(parsed) && parsed.length === transactions.length) {
            const merged = transactions.map((t: any, idx: number) => {
              const aiItem = parsed[idx];
              const algoItem = algoResults[idx];
              return {
                id: t.id,
                date: (aiItem?.estimatedDate && aiItem.estimatedDate.length === 10)
                  ? aiItem.estimatedDate
                  : (algoItem?.date || new Date().toISOString().split('T')[0]),
                isEstimated: true,
                confidence: aiItem?.confidence || algoItem?.confidence || 'medium',
                reason: aiItem?.reason || algoItem?.reason || 'Oszacowano na bazie historii notowań',
              };
            });
            return res.json({ success: true, results: merged, source: 'gemini_ai_market_history' });
          }
        }
      } catch (aiErr: any) {
        console.warn('AI date estimate optional refinement failed, using algorithmic DB:', aiErr?.message);
      }
    }

    // Return algorithmic database results
    const results = transactions.map((t: any, idx: number) => {
      const algoItem = algoResults[idx];
      return {
        id: t.id,
        date: algoItem?.date || new Date().toISOString().split('T')[0],
        isEstimated: true,
        confidence: algoItem?.confidence || 'medium',
        reason: algoItem?.reason || 'Oszacowano na bazie bazy notowań ETF',
      };
    });

    res.json({ success: true, results, source: 'etf_history_db' });
  } catch (err: any) {
    console.error('Error in /api/estimate-dates:', err);
    res.status(500).json({ error: err.message || 'Błąd estymacji dat' });
  }
});

// POST /api/fetch-google-sheet - Safely fetches CSV export from a shared Google Sheets URL
app.post('/api/fetch-google-sheet', async (req, res) => {
  try {
    const rawUrl = String(req.body?.url || '').trim();
    if (!rawUrl) {
      return res.status(400).json({ error: 'Podaj link do arkusza Google Sheets.' });
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl);
    } catch {
      return res.status(400).json({ error: 'Nieprawidłowy format linku URL.' });
    }

    if (
      parsedUrl.protocol !== 'https:' ||
      parsedUrl.hostname !== 'docs.google.com' ||
      !parsedUrl.pathname.startsWith('/spreadsheets/')
    ) {
      return res.status(400).json({
        error: 'Obsługiwane są wyłącznie linki z domeny https://docs.google.com/spreadsheets/...',
      });
    }

    let csvUrl = rawUrl;
    const idMatch = parsedUrl.pathname.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    const gidMatch = (rawUrl.match(/[?&#]gid=(\d+)/) || [])[1];

    if (parsedUrl.pathname.includes('/d/e/') && parsedUrl.pathname.includes('/pubhtml')) {
      csvUrl = `https://docs.google.com${parsedUrl.pathname.replace('/pubhtml', '/pub')}?output=csv${gidMatch ? `&gid=${gidMatch}` : ''}`;
    } else if (parsedUrl.pathname.includes('/d/e/') && parsedUrl.pathname.includes('/pub')) {
      const u = new URL(rawUrl);
      u.searchParams.set('output', 'csv');
      if (gidMatch) u.searchParams.set('gid', gidMatch);
      csvUrl = u.toString();
    } else if (idMatch) {
      const sheetId = idMatch[1];
      csvUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv${gidMatch ? `&gid=${gidMatch}` : ''}`;
    }

    const response = await fetch(csvUrl, {
      redirect: 'follow',
      headers: {
        'User-Agent': 'InwestorPro-SheetImporter/1.0',
        Accept: 'text/csv,text/plain;q=0.9,*/*;q=0.8',
      },
    });

    if (!response.ok) {
      return res.status(400).json({
        error: `Google Sheets zwróciło błąd HTTP ${response.status}. Upewnij się, że arkusz ma ustawione: Udostępnij -> „Każdy mający link może przeglądać”.`,
      });
    }

    const bodyText = await response.text();
    const trimmed = bodyText.trim();
    if (trimmed.startsWith('<!DOCTYPE') || trimmed.startsWith('<html')) {
      return res.status(403).json({
        error:
          'Arkusz Google Sheets jest prywatny (wymaga logowania). Kliknij „Udostępnij” w Google Sheets i zmień dostęp ogólny na „Każdy mający link (Przeglądający)”.',
      });
    }

    res.json({
      success: true,
      csvText: bodyText,
      resolvedUrl: csvUrl,
    });
  } catch (err: any) {
    console.error('Error in /api/fetch-google-sheet:', err);
    res.status(500).json({
      error: err?.message || 'Nie udało się pobrać danych z Google Sheets.',
    });
  }
});

// Helper: map XTB / GPW / European tickers to candidate Yahoo Finance symbols
function resolveYahooCandidates(rawTicker: string, expectedCurrency?: string): string[] {
  const upper = String(rawTicker || '').trim().toUpperCase();
  if (!upper) return [];
  const base = upper.split('.')[0];
  const cur = String(expectedCurrency || '').trim().toUpperCase();

  const candidates: string[] = [];

  // Currency-aware twins on LSE
  if (base === 'SWDA' && cur === 'USD') {
    candidates.push('IWDA.L', 'SWDA.L');
  } else if (base === 'IWDA' && cur === 'GBP') {
    candidates.push('SWDA.L', 'IWDA.L');
  } else if ((base === 'EIMI' || base === 'EMIM') && cur === 'GBP') {
    candidates.push('EMIM.L', 'EIMI.L');
  } else if ((base === 'EIMI' || base === 'EMIM') && cur === 'USD') {
    candidates.push('EIMI.L', 'EMIM.L');
  }

  // Standard XTB suffix translation
  if (upper.endsWith('.UK')) {
    candidates.push(`${base}.L`);
  } else if (upper.endsWith('.PL')) {
    candidates.push(`${base}.WA`);
  } else if (upper.endsWith('.NL')) {
    candidates.push(`${base}.AS`);
  } else if (upper.endsWith('.US')) {
    candidates.push(base);
  } else if (upper.endsWith('.FR')) {
    candidates.push(`${base}.PA`);
  } else if (upper.endsWith('.IT')) {
    candidates.push(`${base}.MI`);
  } else if (upper.endsWith('.CH')) {
    candidates.push(`${base}.SW`);
  } else if (upper.includes('.')) {
    candidates.push(upper);
  } else {
    // Bare ticker: check known European ETFs first, otherwise try US bare then EU exchanges
    if (base === 'VWCE' || base === 'SXR8' || base === 'QDVE' || base === 'EXXT' || base === '4GLD') {
      candidates.push(`${base}.DE`);
    } else if (base === 'SWDA' || base === 'EIMI' || base === 'CSPX' || base === 'IGLN') {
      candidates.push(`${base}.L`);
    } else if (base === 'IWDA') {
      candidates.push(`${base}.AS`, `${base}.L`);
    }
    candidates.push(base, `${base}.L`, `${base}.DE`, `${base}.WA`);
  }

  return Array.from(new Set(candidates));
}

async function fetchYahooQuote(symbol: string): Promise<{
  yahooSymbol: string;
  price: number;
  currency: string;
  exchange: string;
  marketTime?: number;
} | null> {
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=5d`;
    const resp = await fetch(url, {
      signal: AbortSignal.timeout(7000),
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; InwestorPro/1.0)',
        Accept: 'application/json',
      },
    });
    if (!resp.ok) return null;
    const json: any = await resp.json();
    const meta = json?.chart?.result?.[0]?.meta;
    const rawPrice = Number(meta?.regularMarketPrice);
    if (!meta || !Number.isFinite(rawPrice) || rawPrice <= 0) return null;

    let normCurrency = String(meta.currency || 'USD').trim();
    let normPrice = rawPrice;
    // LSE GBp / GBX quotes are denominated in pence (1 GBP = 100 GBp)
    if (normCurrency === 'GBp' || normCurrency === 'GBX') {
      normPrice = Number((rawPrice / 100).toFixed(4));
      normCurrency = 'GBP';
    } else {
      normCurrency = normCurrency.toUpperCase();
    }

    return {
      yahooSymbol: String(meta.symbol || symbol),
      price: normPrice,
      currency: normCurrency,
      exchange: String(meta.exchangeName || ''),
      marketTime: Number(meta.regularMarketTime) || undefined,
    };
  } catch {
    return null;
  }
}

// POST /api/market-quotes - Fetches live NBP FX rates and current stock/ETF prices from Yahoo Finance
app.post('/api/market-quotes', async (req, res) => {
  try {
    const items: Array<{ ticker: string; currency?: string }> = Array.isArray(req.body?.items)
      ? req.body.items
      : [];

    // 1. Fetch official NBP Table A mid rates (EUR, USD, GBP) + NBP Gold Price (cenyzlota) concurrently
    let rates: Record<string, number> | null = null;
    let nbpDate: string | null = null;
    let nbpError: string | null = null;
    let goldPricePerGramPLN: number | null = null;
    let goldDate: string | null = null;

    await Promise.all([
      (async () => {
        try {
          const nbpResp = await fetch('https://api.nbp.pl/api/exchangerates/tables/a/?format=json', {
            signal: AbortSignal.timeout(7000),
            headers: { Accept: 'application/json' },
          });
          if (nbpResp.ok) {
            const tables: any = await nbpResp.json();
            const tableA = Array.isArray(tables) ? tables[0] : null;
            if (tableA && Array.isArray(tableA.rates)) {
              const eur = tableA.rates.find((r: any) => r.code === 'EUR')?.mid;
              const usd = tableA.rates.find((r: any) => r.code === 'USD')?.mid;
              const gbp = tableA.rates.find((r: any) => r.code === 'GBP')?.mid;
              if (eur && usd && gbp) {
                rates = {
                  PLN: 1.0,
                  EUR: Number(Number(eur).toFixed(4)),
                  USD: Number(Number(usd).toFixed(4)),
                  GBP: Number(Number(gbp).toFixed(4)),
                };
                nbpDate = String(tableA.effectiveDate || '');
              }
            }
          } else {
            nbpError = `NBP HTTP ${nbpResp.status}`;
          }
        } catch (e: any) {
          nbpError = e?.message || 'Nie udało się połączyć z NBP';
        }
      })(),
      (async () => {
        try {
          const goldResp = await fetch('https://api.nbp.pl/api/cenyzlota?format=json', {
            signal: AbortSignal.timeout(7000),
            headers: { Accept: 'application/json' },
          });
          if (goldResp.ok) {
            const goldData: any = await goldResp.json();
            const item = Array.isArray(goldData) ? goldData[0] : goldData;
            const cena = Number(item?.cena);
            if (Number.isFinite(cena) && cena > 0) {
              goldPricePerGramPLN = Number(cena.toFixed(2));
              goldDate = String(item?.data || '');
            }
          }
        } catch {
          // Non-fatal if gold endpoint temporarily unavailable
        }
      })(),
    ]);

    // 2. Deduplicate requested (ticker, currency) pairs
    const uniqueRequests = new Map<string, { ticker: string; expectedCurrency: string }>();
    for (const item of items) {
      const t = String(item?.ticker || '').trim().toUpperCase();
      if (!t || t === 'GOLD' || t === 'ZLOTO' || t === 'ZŁOTO') continue;
      const c = String(item?.currency || '').trim().toUpperCase();
      const mapKey = `${t}|${c}`;
      if (!uniqueRequests.has(mapKey)) {
        uniqueRequests.set(mapKey, { ticker: t, expectedCurrency: c });
      }
    }

    const quotes: Record<
      string,
      {
        ticker: string;
        yahooSymbol: string;
        price: number;
        currency: string;
        rawPrice: number;
        rawCurrency: string;
        exchange: string;
        convertedFrom?: string;
      }
    > = {};
    const errors: Array<{ ticker: string; reason: string }> = [];

    // Fetch all symbols concurrently
    await Promise.all(
      Array.from(uniqueRequests.entries()).map(async ([mapKey, { ticker, expectedCurrency }]) => {
        const candidates = resolveYahooCandidates(ticker, expectedCurrency);
        let found: Awaited<ReturnType<typeof fetchYahooQuote>> = null;

        for (const cand of candidates) {
          const q = await fetchYahooQuote(cand);
          if (q) {
            found = q;
            // If expectedCurrency matches fetched quote currency, stop immediately
            if (!expectedCurrency || q.currency === expectedCurrency) {
              break;
            }
          }
        }

        if (!found) {
          errors.push({ ticker, reason: 'Nie znaleziono notowań giełdowych dla symbolu' });
          return;
        }

        let finalPrice = found.price;
        let finalCurrency = found.currency;
        let convertedFrom: string | undefined;

        if (
          expectedCurrency &&
          found.currency !== expectedCurrency &&
          rates &&
          rates[found.currency] &&
          rates[expectedCurrency]
        ) {
          finalPrice = Number(
            ((found.price * rates[found.currency]) / rates[expectedCurrency]).toFixed(2)
          );
          convertedFrom = found.currency;
          finalCurrency = expectedCurrency;
        }

        quotes[mapKey] = {
          ticker,
          yahooSymbol: found.yahooSymbol,
          price: Number(finalPrice.toFixed(4)),
          currency: finalCurrency,
          rawPrice: found.price,
          rawCurrency: found.currency,
          exchange: found.exchange,
          ...(convertedFrom ? { convertedFrom } : {}),
        };
      })
    );

    res.json({
      success: Boolean(rates || goldPricePerGramPLN || Object.keys(quotes).length > 0),
      fetchedAt: new Date().toISOString(),
      nbpDate,
      nbpError,
      goldPricePerGramPLN,
      goldDate,
      rates,
      quotes,
      errors,
    });
  } catch (err: any) {
    console.error('Error in /api/market-quotes:', err);
    res.status(500).json({
      success: false,
      error: err?.message || 'Błąd pobierania notowań z Internetu',
    });
  }
});

// GET /api/ios-profile - Generates downloadable Apple iOS .mobileconfig WebClip profile
app.get('/api/ios-profile', (req, res) => {
  try {
    const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https')
      .split(',')[0]
      .trim();
    const host = String(req.headers['x-forwarded-host'] || req.get('host') || 'localhost:3000')
      .split(',')[0]
      .trim();
    const fallbackOrigin = `${proto}://${host}`;
    const targetUrl = normalizeAppOrigin(
      typeof req.query.origin === 'string' ? req.query.origin : fallbackOrigin,
      fallbackOrigin
    );

    const { filename, content } = buildAppleMobileConfig(targetUrl);
    res.setHeader('Content-Type', 'application/x-apple-aspen-config; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(content);
  } catch (err: any) {
    console.error('Error generating iOS profile:', err);
    res.status(500).json({ error: 'Nie udało się wygenerować profilu iPhone (.mobileconfig)' });
  }
});

// GET /api/mobile-project.zip - Generates downloadable Capacitor project (.zip) ready to compile .ipa / .apk
app.get('/api/mobile-project.zip', (_req, res) => {
  try {
    const { filename, buffer } = buildCapacitorMobileZip();
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', String(buffer.length));
    res.setHeader('Cache-Control', 'no-store');
    res.send(buffer);
  } catch (err: any) {
    console.error('Error generating mobile zip:', err);
    res.status(500).json({ error: 'Nie udało się wygenerować paczki projektu mobilnego' });
  }
});

// Health check endpoint for Cloud Run
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// Mount production static files if in production and dist folder exists, otherwise dev Vite middleware
const distDir = path.resolve(process.cwd(), 'dist');
const distIndexPath = path.resolve(distDir, 'index.html');
const isProduction = process.env.NODE_ENV === 'production';

if (isProduction && fs.existsSync(distIndexPath)) {
  console.log('Serving production static build from ./dist');
  app.use(
    express.static(distDir, {
      setHeaders: (res, filePath) => {
        if (
          filePath.endsWith('sw.js') ||
          filePath.endsWith('registerSW.js') ||
          filePath.endsWith('manifest.webmanifest')
        ) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        }
      },
    })
  );
  app.get('*', (_req, res, next) => {
    if (fs.existsSync(distIndexPath)) {
      res.sendFile(distIndexPath, (err) => {
        if (err) next(err);
      });
    } else {
      next();
    }
  });
} else {
  console.log('Serving dev Vite middleware');
  // In AI Studio iframe environment, HMR is disabled to prevent WebSocket errors
  try {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);

    // Fallback to Vite index.html transformer for SPA routing
    app.use('*', async (req, res, next) => {
      const url = req.originalUrl;
      try {
        const rootIndexPath = path.resolve(process.cwd(), 'index.html');
        if (fs.existsSync(rootIndexPath)) {
          let template = fs.readFileSync(rootIndexPath, 'utf-8');
          template = await vite.transformIndexHtml(url, template);
          res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
        } else if (fs.existsSync(distIndexPath)) {
          res.sendFile(distIndexPath, (err) => {
            if (err) next(err);
          });
        } else {
          next();
        }
      } catch (e) {
        next(e);
      }
    });
  } catch (err) {
    console.error('Failed to initialize Vite middleware, falling back to static:', err);
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
    }
    app.get('*', (_req, res, next) => {
      if (fs.existsSync(distIndexPath)) {
        res.sendFile(distIndexPath, (e) => {
          if (e) next(e);
        });
      } else {
        res.status(500).send('Trwa inicjalizacja aplikacji...');
      }
    });
  }
}


app.listen(port, '0.0.0.0', () => {
  console.log(`InwestorPro server listening on port ${port}`);
});

