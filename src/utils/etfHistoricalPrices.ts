import { Currency } from '../types/investment';

export interface HistoricalQuote {
  date: string; // YYYY-MM-DD
  price: number;
}

export interface ETFPriceHistory {
  ticker: string;
  currency: Currency;
  name: string;
  quotes: HistoricalQuote[];
}

/**
 * Curated historical month-end/key milestone quotes for popular XTB ETFs
 * Spanning 2021 to 2026 to enable chronological purchase date estimation.
 */
export const ETF_HISTORICAL_DATABASE: Record<string, ETFPriceHistory> = {
  'VWCE.DE': {
    ticker: 'VWCE.DE',
    currency: 'EUR',
    name: 'Vanguard FTSE All-World UCITS ETF (Acc)',
    quotes: [
      { date: '2021-01-15', price: 86.2 },
      { date: '2021-03-18', price: 89.5 },
      { date: '2021-06-25', price: 93.8 },
      { date: '2021-09-15', price: 97.4 },
      { date: '2021-11-22', price: 102.5 },
      { date: '2022-01-14', price: 98.9 },
      { date: '2022-03-29', price: 97.3 },
      { date: '2022-06-17', price: 89.4 },
      { date: '2022-09-23', price: 91.2 },
      { date: '2022-10-14', price: 88.1 },
      { date: '2022-12-15', price: 93.2 },
      { date: '2023-01-20', price: 95.8 },
      { date: '2023-03-15', price: 94.6 },
      { date: '2023-05-19', price: 98.2 },
      { date: '2023-07-28', price: 101.4 },
      { date: '2023-10-27', price: 96.5 },
      { date: '2023-12-15', price: 103.2 },
      { date: '2024-01-25', price: 107.5 },
      { date: '2024-02-23', price: 111.4 },
      { date: '2024-04-12', price: 114.2 },
      { date: '2024-06-20', price: 119.5 },
      { date: '2024-07-15', price: 122.1 },
      { date: '2024-08-16', price: 120.3 },
      { date: '2024-09-20', price: 123.5 },
      { date: '2024-10-18', price: 124.8 },
      { date: '2024-11-22', price: 127.4 },
      { date: '2024-12-18', price: 128.2 },
      { date: '2025-01-20', price: 129.5 },
      { date: '2025-03-14', price: 130.8 },
      { date: '2025-06-19', price: 131.6 },
      { date: '2025-09-18', price: 132.4 },
      { date: '2025-11-15', price: 133.2 },
      { date: '2026-01-20', price: 134.1 },
      { date: '2026-03-12', price: 135.0 },
    ],
  },
  'EIMI.UK': {
    ticker: 'EIMI.UK',
    currency: 'USD',
    name: 'iShares Core MSCI EM IMI UCITS ETF (Acc)',
    quotes: [
      { date: '2021-02-18', price: 36.9 },
      { date: '2021-06-25', price: 35.1 },
      { date: '2021-11-15', price: 33.2 },
      { date: '2022-03-15', price: 29.8 },
      { date: '2022-06-20', price: 28.5 },
      { date: '2022-10-24', price: 24.8 },
      { date: '2023-01-27', price: 29.6 },
      { date: '2023-05-15', price: 28.1 },
      { date: '2023-07-31', price: 30.5 },
      { date: '2023-10-27', price: 27.2 },
      { date: '2023-12-28', price: 29.4 },
      { date: '2024-02-15', price: 28.6 },
      { date: '2024-04-10', price: 31.0 },
      { date: '2024-05-20', price: 32.5 },
      { date: '2024-08-20', price: 33.2 },
      { date: '2024-09-30', price: 36.4 },
      { date: '2024-11-15', price: 34.6 },
      { date: '2025-02-18', price: 35.8 },
      { date: '2025-05-20', price: 36.9 },
      { date: '2025-08-22', price: 37.4 },
      { date: '2025-11-14', price: 37.9 },
      { date: '2026-02-12', price: 50.66 },
      { date: '2026-03-24', price: 46.18 },
      { date: '2026-06-25', price: 56.10 },
      { date: '2026-09-24', price: 55.52 },
      { date: '2026-10-23', price: 50.81 },
    ],
  },
  'SXR8.DE': {
    ticker: 'SXR8.DE',
    currency: 'EUR',
    name: 'iShares Core S&P 500 UCITS ETF (Acc EUR)',
    quotes: [
      { date: '2021-01-20', price: 320.0 },
      { date: '2021-06-18', price: 355.0 },
      { date: '2021-12-28', price: 420.0 },
      { date: '2022-06-17', price: 365.0 },
      { date: '2022-10-14', price: 375.0 },
      { date: '2023-01-20', price: 388.0 },
      { date: '2023-05-19', price: 405.0 },
      { date: '2023-07-28', price: 425.0 },
      { date: '2023-10-27', price: 412.0 },
      { date: '2023-12-22', price: 445.0 },
      { date: '2024-02-23', price: 480.0 },
      { date: '2024-04-19', price: 495.0 },
      { date: '2024-06-21', price: 520.0 },
      { date: '2024-08-16', price: 535.0 },
      { date: '2024-10-18', price: 555.0 },
      { date: '2024-12-20', price: 575.0 },
      { date: '2025-03-21', price: 585.0 },
      { date: '2025-06-20', price: 592.0 },
      { date: '2025-09-19', price: 602.0 },
      { date: '2026-02-20', price: 615.0 },
    ],
  },
  'CSPX.UK': {
    ticker: 'CSPX.UK',
    currency: 'USD',
    name: 'iShares Core S&P 500 UCITS ETF (Acc USD)',
    quotes: [
      { date: '2021-01-20', price: 385.0 },
      { date: '2021-06-25', price: 428.0 },
      { date: '2021-12-30', price: 476.0 },
      { date: '2022-06-17', price: 370.0 },
      { date: '2022-10-14', price: 360.0 },
      { date: '2023-01-20', price: 400.0 },
      { date: '2023-05-19', price: 420.0 },
      { date: '2023-07-28', price: 458.0 },
      { date: '2023-10-27', price: 415.0 },
      { date: '2023-12-28', price: 477.0 },
      { date: '2024-02-23', price: 510.0 },
      { date: '2024-05-17', price: 532.0 },
      { date: '2024-07-16', price: 565.0 },
      { date: '2024-09-20', price: 572.0 },
      { date: '2024-11-15', price: 590.0 },
      { date: '2024-12-27', price: 605.0 },
      { date: '2025-03-21', price: 618.0 },
      { date: '2025-07-18', price: 632.0 },
      { date: '2025-11-20', price: 645.0 },
      { date: '2026-02-20', price: 658.0 },
    ],
  },
  'VUAA.DE': {
    ticker: 'VUAA.DE',
    currency: 'USD',
    name: 'Vanguard S&P 500 UCITS ETF (Acc)',
    quotes: [
      { date: '2021-01-20', price: 68.0 },
      { date: '2021-06-25', price: 76.0 },
      { date: '2021-12-30', price: 84.5 },
      { date: '2022-06-17', price: 66.0 },
      { date: '2022-10-14', price: 64.0 },
      { date: '2023-01-20', price: 71.0 },
      { date: '2023-06-16', price: 79.5 },
      { date: '2023-12-22', price: 85.0 },
      { date: '2024-02-23', price: 91.0 },
      { date: '2024-05-17', price: 95.0 },
      { date: '2024-07-16', price: 101.0 },
      { date: '2024-10-18', price: 104.5 },
      { date: '2024-12-20', price: 108.0 },
      { date: '2025-04-18', price: 111.0 },
      { date: '2025-09-19', price: 114.5 },
      { date: '2026-02-20', price: 117.0 },
    ],
  },
  'IWDA.NL': {
    ticker: 'IWDA.NL',
    currency: 'USD',
    name: 'iShares Core MSCI World UCITS ETF (Acc)',
    quotes: [
      { date: '2021-01-20', price: 66.5 },
      { date: '2021-06-25', price: 73.2 },
      { date: '2021-12-30', price: 82.0 },
      { date: '2022-06-17', price: 67.5 },
      { date: '2022-10-14', price: 65.0 },
      { date: '2023-01-20', price: 72.0 },
      { date: '2023-06-16', price: 80.0 },
      { date: '2023-12-22', price: 86.0 },
      { date: '2024-02-23', price: 92.0 },
      { date: '2024-05-17', price: 95.5 },
      { date: '2024-07-16', price: 100.5 },
      { date: '2024-10-18', price: 103.0 },
      { date: '2024-12-20', price: 106.5 },
      { date: '2025-04-18', price: 109.5 },
      { date: '2025-09-19', price: 112.5 },
      { date: '2026-02-20', price: 115.0 },
    ],
  },
  'SWDA.UK': {
    ticker: 'SWDA.UK',
    currency: 'USD',
    name: 'iShares Core MSCI World UCITS ETF (Acc USD)',
    quotes: [
      { date: '2021-01-20', price: 66.5 },
      { date: '2021-06-25', price: 73.2 },
      { date: '2021-12-30', price: 82.0 },
      { date: '2022-06-17', price: 67.5 },
      { date: '2022-10-14', price: 65.0 },
      { date: '2023-01-20', price: 72.0 },
      { date: '2023-06-16', price: 80.0 },
      { date: '2023-12-22', price: 86.0 },
      { date: '2024-02-23', price: 92.0 },
      { date: '2024-05-17', price: 95.5 },
      { date: '2024-07-16', price: 100.5 },
      { date: '2024-10-18', price: 103.0 },
      { date: '2024-12-20', price: 106.5 },
      { date: '2025-04-18', price: 109.5 },
      { date: '2025-09-19', price: 112.5 },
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
  '4GLD.DE': {
    ticker: '4GLD.DE',
    currency: 'EUR',
    name: 'Xetra-Gold Physical Gold ETC (Acc)',
    quotes: [
      { date: '2021-03-15', price: 46.5 },
      { date: '2021-11-15', price: 52.0 },
      { date: '2022-03-15', price: 57.5 },
      { date: '2022-10-15', price: 54.0 },
      { date: '2023-04-15', price: 59.5 },
      { date: '2023-10-15', price: 58.0 },
      { date: '2024-02-15', price: 60.5 },
      { date: '2024-04-15', price: 71.0 },
      { date: '2024-07-15', price: 72.5 },
      { date: '2024-10-15', price: 79.0 },
      { date: '2025-03-15', price: 82.5 },
      { date: '2025-08-15', price: 84.0 },
      { date: '2026-02-15', price: 86.5 },
    ],
  },
  'IGLN.UK': {
    ticker: 'IGLN.UK',
    currency: 'USD',
    name: 'iShares Physical Gold ETC',
    quotes: [
      { date: '2021-03-15', price: 33.5 },
      { date: '2021-11-15', price: 36.0 },
      { date: '2022-03-15', price: 38.5 },
      { date: '2022-10-15', price: 32.0 },
      { date: '2023-04-15', price: 37.5 },
      { date: '2023-10-15', price: 35.5 },
      { date: '2024-02-15', price: 38.5 },
      { date: '2024-04-15', price: 44.5 },
      { date: '2024-07-15', price: 46.5 },
      { date: '2024-10-15', price: 51.5 },
      { date: '2025-03-15', price: 54.0 },
      { date: '2025-08-15', price: 55.5 },
      { date: '2026-02-15', price: 57.0 },
    ],
  },
  'QDVE.DE': {
    ticker: 'QDVE.DE',
    currency: 'USD',
    name: 'iShares S&P 500 Information Tech Sector',
    quotes: [
      { date: '2021-06-15', price: 20.5 },
      { date: '2021-12-15', price: 24.2 },
      { date: '2022-06-15', price: 17.5 },
      { date: '2022-10-15', price: 16.2 },
      { date: '2023-03-15', price: 19.5 },
      { date: '2023-07-15', price: 24.8 },
      { date: '2023-10-15', price: 23.0 },
      { date: '2024-01-15', price: 27.5 },
      { date: '2024-03-15', price: 30.5 },
      { date: '2024-06-15', price: 34.0 },
      { date: '2024-10-15', price: 37.5 },
      { date: '2025-03-15', price: 40.5 },
      { date: '2025-08-15', price: 42.5 },
      { date: '2026-02-15', price: 44.8 },
    ],
  },
  'FWRA.DE': {
    ticker: 'FWRA.DE',
    currency: 'USD',
    name: 'Invesco FTSE All-World UCITS ETF (Acc)',
    quotes: [
      { date: '2023-06-25', price: 5.0 },
      { date: '2023-10-25', price: 4.85 },
      { date: '2023-12-20', price: 5.25 },
      { date: '2024-03-20', price: 5.7 },
      { date: '2024-06-20', price: 6.05 },
      { date: '2024-10-20', price: 6.45 },
      { date: '2025-03-20', price: 6.8 },
      { date: '2025-08-20', price: 7.05 },
      { date: '2026-02-20', price: 7.25 },
    ],
  },
};

export interface EstimatedDateResult {
  date: string;
  isEstimated: boolean;
  confidence: 'high' | 'medium' | 'approx';
  reason: string;
  matchedPrice?: number;
  priceDiffPercent?: number;
}

/**
 * Normalizes ticker by stripping exchange suffixes to find historical data
 */
export function getHistoryForTicker(tickerStr: string): ETFPriceHistory | undefined {
  if (!tickerStr) return undefined;
  const upper = tickerStr.trim().toUpperCase();
  if (ETF_HISTORICAL_DATABASE[upper]) {
    return ETF_HISTORICAL_DATABASE[upper];
  }
  const clean = upper.split('.')[0];
  const foundKey = Object.keys(ETF_HISTORICAL_DATABASE).find(
    (k) => k === clean || k.startsWith(clean + '.')
  );
  return foundKey ? ETF_HISTORICAL_DATABASE[foundKey] : undefined;
}

/**
 * Polish month formatter for human-friendly explanation
 */
export function formatMonthYearPL(dateStr: string): string {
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

/**
 * Intelligent Historical Date Matcher respecting:
 * 1. Unit purchase price vs Historical ETF quote
 * 2. Order of rows (oldest first or newest first)
 * 3. Monotonic time consistency across sequential lots/tranches in the screenshot
 */
export function estimateTransactionDates(
  ticker: string,
  currency: Currency,
  items: Array<{ id: string; purchasePrice: number; quantity: number; date?: string }>,
  orderDirection: 'oldest_first' | 'newest_first' = 'oldest_first'
): EstimatedDateResult[] {
  if (items.length === 0) return [];

  const history = getHistoryForTicker(ticker);

  // If no exact history in static DB, synthesize progressive realistic timeline based on prices & order
  if (!history || history.quotes.length === 0) {
    return synthesizeRelativeTimeline(items, orderDirection);
  }

  const quotes = history.quotes;

  // Find candidate quotes for each item sorted by closest price
  const candidateMatchesPerItem = items.map((item, itemIdx) => {
    const candidates = quotes.map((q, qIdx) => {
      const diff = Math.abs(q.price - item.purchasePrice);
      const diffPercent = (diff / (item.purchasePrice || 1)) * 100;
      return {
        quote: q,
        qIdx,
        diffPercent,
      };
    });

    candidates.sort((a, b) => a.diffPercent - b.diffPercent);
    return { item, itemIdx, candidates };
  });

  // Determine chronological best fit respecting orderDirection
  // In XTB order lists:
  // 'oldest_first': lot 0 was bought earliest, lot N was bought latest
  // 'newest_first': lot 0 was bought most recently, lot N was bought earliest
  const assignedDates: EstimatedDateResult[] = [];
  let minDateLimit = '2020-01-01';

  // Work forward or backward based on order
  if (orderDirection === 'oldest_first') {
    for (let i = 0; i < candidateMatchesPerItem.length; i++) {
      const { item, candidates } = candidateMatchesPerItem[i];

      // Find best candidate that is >= minDateLimit (to preserve time order)
      let best = candidates.find((c) => c.quote.date >= minDateLimit);
      if (!best) {
        // Relax constraint if not found
        best = candidates[0];
      }

      const conf: 'high' | 'medium' | 'approx' =
        best.diffPercent < 3 ? 'high' : best.diffPercent < 8 ? 'medium' : 'approx';

      assignedDates.push({
        date: best.quote.date,
        isEstimated: true,
        confidence: conf,
        matchedPrice: best.quote.price,
        priceDiffPercent: Number(best.diffPercent.toFixed(1)),
        reason: `Kurs ${ticker} wynosił ~${best.quote.price} ${history.currency} ${formatMonthYearPL(
          best.quote.date
        )} (zgodność ±${best.diffPercent.toFixed(1)}%)`,
      });

      minDateLimit = best.quote.date;
    }
  } else {
    // Newest first: reverse order
    let maxDateLimit = '2026-12-31';
    for (let i = 0; i < candidateMatchesPerItem.length; i++) {
      const { item, candidates } = candidateMatchesPerItem[i];
      let best = candidates.find((c) => c.quote.date <= maxDateLimit);
      if (!best) {
        best = candidates[0];
      }

      const conf: 'high' | 'medium' | 'approx' =
        best.diffPercent < 3 ? 'high' : best.diffPercent < 8 ? 'medium' : 'approx';

      assignedDates.push({
        date: best.quote.date,
        isEstimated: true,
        confidence: conf,
        matchedPrice: best.quote.price,
        priceDiffPercent: Number(best.diffPercent.toFixed(1)),
        reason: `Kurs ${ticker} wynosił ~${best.quote.price} ${history.currency} ${formatMonthYearPL(
          best.quote.date
        )} (zgodność ±${best.diffPercent.toFixed(1)}%)`,
      });

      maxDateLimit = best.quote.date;
    }
  }

  return assignedDates;
}

/**
 * Fallback synthesizer for generic ETFs:
 * Distributes dates logically across the last 12-24 months preserving sequence.
 */
function synthesizeRelativeTimeline(
  items: Array<{ id: string; purchasePrice: number; quantity: number }>,
  orderDirection: 'oldest_first' | 'newest_first'
): EstimatedDateResult[] {
  const count = items.length;
  const now = new Date();
  const results: EstimatedDateResult[] = [];

  for (let i = 0; i < count; i++) {
    const item = items[i];
    // Spread backward from 1 month ago up to (count * 2) months ago
    const stepMonths = orderDirection === 'oldest_first'
      ? Math.max(1, Math.round((count - i) * 1.8))
      : Math.max(1, Math.round((i + 1) * 1.8));

    const estDate = new Date(now.getFullYear(), now.getMonth() - stepMonths, 15);
    const dateStr = estDate.toISOString().split('T')[0];

    results.push({
      date: dateStr,
      isEstimated: true,
      confidence: 'medium',
      reason: `Szacunek na bazie chronologii wpisów w XTB (pozycja ${i + 1} z ${count})`,
    });
  }

  return results;
}
