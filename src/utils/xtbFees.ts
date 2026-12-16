/**
 * XTB fee & FX calculator (2026 tariffs, sources: xtb.com/pl, marciniwuc.com)
 *
 * Rules:
 * - Broker commission on stocks/ETFs: 0% up to 100 000 EUR monthly turnover,
 *   then 0.2% (minimum 10 EUR) above the threshold.
 * - FX conversion: 0.5% on business days, 0.8% on weekends and holidays.
 * - Belka tax 19% is handled separately in calculations.ts (BELKA_TAX_RATE).
 */

export type XtbInstrumentCategory = 'ETF' | 'STOCK' | 'BOND' | 'CASH';

export interface XtbFeeBreakdown {
  turnoverEUR: number;
  brokerCommissionPercent: number;
  brokerCommissionMinEUR: number;
  brokerCommissionEUR: number;
  fxFeePercent: number;
  fxFeeEUR: number;
  totalFeeEUR: number;
  isWeekendOrHoliday: boolean;
  explanationPL: string;
}

/** Polish public holidays (fixed dates) used for the 0.8% weekend/holiday FX surcharge. */
const POLISH_HOLIDAYS = [
  '01-01', // Nowy Rok
  '01-06', // Trzech Króli
  '05-01', // Święto Pracy
  '05-03', // Święto Konstytucji 3 Maja
  '08-15', // Wniebowzięcie NMP
  '11-01', // Wszystkich Świętych
  '11-11', // Narodowe Święto Niepodległości
  '12-25', // Boże Narodzenie
  '12-26', // Drugi dzień Bożego Narodzenia
];

function isPolishHoliday(dateStr: string): boolean {
  const md = dateStr.slice(5, 7) + '-' + dateStr.slice(8, 10); // MM-DD
  return POLISH_HOLIDAYS.includes(md);
}

function isWeekendOrHoliday(dateStr: string): boolean {
  const d = new Date(dateStr + 'T00:00:00');
  const day = d.getDay();
  if (day === 0 || day === 6) return true; // Saturday / Sunday
  return isPolishHoliday(dateStr);
}

/**
 * Convert an amount in a given currency to EUR using a rough approximation.
 * For fee-tier estimation we only need order-of-magnitude correctness.
 * In production this should use live EUR/PLN, EUR/USD, EUR/GBP rates.
 */
function toEUR(amount: number, currency: string): number {
  const approx: Record<string, number> = {
    EUR: 1,
    USD: 0.93,
    GBP: 0.84,
    PLN: 0.23,
  };
  return amount * (approx[currency] ?? 1);
}

/**
 * Calculate XTB broker + FX fees for a set of positions.
 *
 * @param positions - array of { quantity, purchasePrice, currency, date }
 * @param referenceDate - date used for weekend/holiday FX surcharge determination
 */
export function calculateXtbFees(
  positions: Array<{ quantity: number; purchasePrice: number; currency: string; date?: string }>,
  referenceDate?: string
): XtbFeeBreakdown {
  const refDate = referenceDate ?? new Date().toISOString().split('T')[0];
  const isWeekendOrHolidayFlag = isWeekendOrHoliday(refDate);

  let turnoverEUR = 0;
  for (const p of positions) {
    const cur = (p.currency || 'USD').toUpperCase();
    const isForeign = cur !== 'PLN';
    turnoverEUR += toEUR(p.quantity * p.purchasePrice, cur);
    // Non-PLN positions also incur FX conversion on the whole notional
  }

  // Broker commission: 0% up to 100k EUR/month, then 0.2% (min 10 EUR)
  const brokerCommissionPercent = turnoverEUR <= 100000 ? 0 : 0.2;
  const brokerCommissionMinEUR = 10;
  let brokerCommissionEUR = turnoverEUR * (brokerCommissionPercent / 100);
  if (brokerCommissionPercent > 0 && brokerCommissionEUR < brokerCommissionMinEUR) {
    brokerCommissionEUR = brokerCommissionMinEUR;
  }

  // FX conversion: 0.5% business days, 0.8% weekends/holidays (only on foreign currency notional)
  const foreignTurnoverEUR = positions.reduce((sum, p) => {
    const cur = (p.currency || 'USD').toUpperCase();
    return sum + (cur !== 'PLN' ? toEUR(p.quantity * p.purchasePrice, cur) : 0);
  }, 0);
  const fxFeePercent = isForeignCurrencyFee(foreignTurnoverEUR > 0)
    ? isWeekendOrHolidayFlag
      ? 0.8
      : 0.5
    : 0;
  const fxFeeEUR = foreignTurnoverEUR * (fxFeePercent / 100);

  const totalFeeEUR = brokerCommissionEUR + fxFeeEUR;

  let explanationPL = '';
  if (turnoverEUR <= 100000) {
    explanationPL += `Prowizja brokera: 0% (obrót miesięczny ${turnoverEUR.toFixed(0)} EUR ≤ 100 000 EUR). `;
  } else {
    explanationPL += `Prowizja brokera: 0,2% (obrót miesięczny ${turnoverEUR.toFixed(0)} EUR > 100 000 EUR, min. 10 EUR). `;
  }
  if (foreignTurnoverEUR > 0) {
    explanationPL += `Przewalutowanie FX: ${fxFeePercent}%${isWeekendOrHolidayFlag ? ' (weekend/święto)' : ''} od ${foreignTurnoverEUR.toFixed(0)} EUR.`;
  } else {
    explanationPL += 'Brak kosztów przewalutowania (waluta PLN).';
  }

  return {
    turnoverEUR: Number(turnoverEUR.toFixed(2)),
    brokerCommissionPercent,
    brokerCommissionMinEUR,
    brokerCommissionEUR: Number(brokerCommissionEUR.toFixed(2)),
    fxFeePercent,
    fxFeeEUR: Number(fxFeeEUR.toFixed(2)),
    totalFeeEUR: Number(totalFeeEUR.toFixed(2)),
    isWeekendOrHoliday: isWeekendOrHolidayFlag,
    explanationPL: explanationPL.trim(),
  };
}

function isForeignCurrencyFee(hasForeign: boolean): boolean {
  return hasForeign;
}

/**
 * Categorize an instrument imported from XTB into ETF / STOCK / BOND / CASH.
 * Uses the XTB report Category column when available, otherwise deduces from
 * ticker symbol / instrument name / known ETF presets.
 */
export function categorizeInstrument(
  ticker: string,
  instrumentName: string,
  categoryCol?: string
): XtbInstrumentCategory {
  const cat = (categoryCol || '').toUpperCase();
  const upperTicker = (ticker || '').toUpperCase();
  const upperName = (instrumentName || '').toUpperCase();

  if (
    cat.includes('CASH') ||
    cat.includes('GOTÓWKA') ||
    cat.includes('DEPOSIT') ||
    cat.includes('WPLATA') ||
    cat.includes('DEPOZYT') ||
    cat.includes('ODSETKI')
  ) {
    return 'CASH';
  }
  if (cat.includes('BOND') || cat.includes('OBLIGACJA')) {
    return 'BOND';
  }
  if (cat.includes('STOCK') || cat.includes('AKCJA') || cat.includes('AKCJE')) {
    return 'STOCK';
  }
  if (cat.includes('ETF')) {
    return 'ETF';
  }

  // Polish retail bonds (detailable inflation-linked): EDO, COI, TOS, ROR, DOR, OTS, ROD, ROS
  if (
    /^(EDO|COI|TOS|ROR|DOR|OTS|ROD|ROS)/.test(upperTicker) ||
    upperName.includes('OBLIGACJ') ||
    upperName.includes('EDO') ||
    upperName.includes('COI') ||
    upperName.includes('ROD')
  ) {
    return 'BOND';
  }

  // Known ETF / ETC presets
  return 'ETF';
}
