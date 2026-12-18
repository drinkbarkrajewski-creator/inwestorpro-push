import {
  AccountType,
  BondCalculationResult,
  BondDetails,
  Currency,
  CurrencyRates,
  ETFCalculationResult,
  FXValuationConfig,
  MilestoneGoal,
  PortfolioSummary,
  PortfolioValuationSnapshot,
  PPKData,
  RebalanceAssetKey,
  Transaction,
  TransactionType,
  UserGoals,
} from '../types/investment';
import { getHistoryForTicker } from './etfHistoricalPrices';

export const BELKA_TAX_RATE = 0.19;

export function getTodayISODate(): string {
  return new Date().toISOString().split('T')[0];
}

export function safeNum(val: unknown, fallback = 0): number {
  const n = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(n) ? n : fallback;
}

export function safeFixed(val: unknown, digits = 2, fallback = 0): string {
  return safeNum(val, fallback).toFixed(digits);
}

export function parseSafeDate(dateStr?: string | null, fallbackStr?: string): Date {
  if (typeof dateStr === 'string' && dateStr.trim().length > 0) {
    const parsed = new Date(dateStr);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  const fb = fallbackStr ? new Date(fallbackStr) : new Date();
  return Number.isNaN(fb.getTime()) ? new Date() : fb;
}

export function formatSafeISODate(date: Date, fallbackStr?: string): string {
  if (date instanceof Date && !Number.isNaN(date.getTime())) {
    return date.toISOString().split('T')[0];
  }
  return fallbackStr || getTodayISODate();
}

/**
 * Formats a number as Polish currency string (e.g. "12 450,00 zł")
 */
export function formatPLN(amount: number, showDecimals = true): string {
  const safe = safeNum(amount, 0);
  return new Intl.NumberFormat('pl-PL', {
    style: 'currency',
    currency: 'PLN',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(safe);
}

/**
 * Formats percentage with sign (e.g. "+5,40%")
 */
export function formatPercent(percent: number, showSign = true): string {
  const safe = safeNum(percent, 0);
  const sign = showSign && safe > 0 ? '+' : '';
  return `${sign}${safe.toFixed(2).replace('.', ',')}%`;
}

/**
 * Computes exact bond values and interest accrual to given date
 */
export function calculateBondValues(
  bond: BondDetails,
  quantity: number,
  purchaseDateStr: string,
  currentInflationRate: number,
  asOfDateStr: string = getTodayISODate(),
  accountType?: AccountType
): BondCalculationResult {
  const safeQty = Math.max(0, safeNum(quantity, 0));
  const safeInflation = safeNum(currentInflationRate, 0);
  const effectiveAsOf = asOfDateStr || getTodayISODate();
  const purchaseDate = parseSafeDate(purchaseDateStr, effectiveAsOf);
  const asOfDate = parseSafeDate(effectiveAsOf);

  const diffTime = Math.max(0, asOfDate.getTime() - purchaseDate.getTime());
  const daysHeld = Math.floor(diffTime / (1000 * 60 * 60 * 24));
  const yearsHeldFraction = daysHeld / 365.25;

  const nominalInvested = safeQty * (safeNum(bond.faceValue, 100) || 100);
  const durationYears = Math.max(1, safeNum(bond.durationYears, 10));
  const isMatured = yearsHeldFraction >= durationYears;

  // Calculate year index (1-based: year 1, year 2, etc.)
  const currentYearIndex = Math.min(durationYears, Math.floor(yearsHeldFraction) + 1);

  const firstYearRate = safeNum(bond.firstYearRate, 0);
  const margin = safeNum(bond.margin, 0);

  // Determine current active interest rate
  let currentInterestRate = firstYearRate;
  if (currentYearIndex > 1) {
    if (bond.series === 'EDO' || bond.series === 'COI' || bond.series === 'ROD' || bond.series === 'ROS') {
      currentInterestRate = safeInflation + margin;
    } else if (bond.series === 'TOS') {
      currentInterestRate = firstYearRate;
    } else if (bond.series === 'ROR') {
      currentInterestRate = 5.75 + margin; // NBP ref rate + margin
    } else if (bond.series === 'DOR') {
      currentInterestRate = 5.75 + margin;
    }
  }

  // Next anniversary / coupon date
  const nextAnniversary = new Date(purchaseDate);
  nextAnniversary.setFullYear(purchaseDate.getFullYear() + currentYearIndex);

  // Compute accrued interest across all completed and current years
  let principalPerBond = safeNum(bond.faceValue, 100) || 100;
  let totalAccruedInterestGrossPerBond = 0;

  if (bond.capitalization) {
    // EDO / TOS: Annual compound interest
    for (let yr = 1; yr <= Math.min(durationYears, currentYearIndex); yr++) {
      let yrRate = yr === 1 ? firstYearRate : safeInflation + margin;
      if (bond.series === 'TOS') yrRate = firstYearRate;

      if (yr < currentYearIndex) {
        // Full year completed
        const yrInterest = principalPerBond * (yrRate / 100);
        principalPerBond += yrInterest;
        totalAccruedInterestGrossPerBond += yrInterest;
      } else {
        // Current partial year
        const startOfCurrentYear = new Date(purchaseDate);
        startOfCurrentYear.setFullYear(purchaseDate.getFullYear() + yr - 1);
        const daysInCurrentYear = Math.max(
          0,
          Math.min(365, Math.floor((asOfDate.getTime() - startOfCurrentYear.getTime()) / (1000 * 60 * 60 * 24)))
        );
        const fractionOfYear = daysInCurrentYear / 365;
        const partialInterest = principalPerBond * (yrRate / 100) * fractionOfYear;
        totalAccruedInterestGrossPerBond += partialInterest;
      }
    }
  } else {
    // COI / ROR: Coupons are paid out, principal remains nominal 100 PLN
    const face = safeNum(bond.faceValue, 100) || 100;
    for (let yr = 1; yr <= Math.min(durationYears, currentYearIndex); yr++) {
      let yrRate = yr === 1 ? firstYearRate : safeInflation + margin;
      if (bond.series === 'ROR' || bond.series === 'DOR') yrRate = 5.75 + margin;

      if (yr < currentYearIndex) {
        // Past coupon paid
        totalAccruedInterestGrossPerBond += face * (yrRate / 100);
      } else {
        // Partial coupon in progress
        const startOfCurrentYear = new Date(purchaseDate);
        startOfCurrentYear.setFullYear(purchaseDate.getFullYear() + yr - 1);
        const daysInCurrentYear = Math.max(
          0,
          Math.min(365, Math.floor((asOfDate.getTime() - startOfCurrentYear.getTime()) / (1000 * 60 * 60 * 24)))
        );
        const fractionOfYear = daysInCurrentYear / 365;
        totalAccruedInterestGrossPerBond += face * (yrRate / 100) * fractionOfYear;
      }
    }
  }

  const totalAccruedInterestGross = totalAccruedInterestGrossPerBond * safeQty;
  const isTaxSheltered = accountType === 'IKE' || accountType === 'IKZE';
  const taxSavedPLN = isTaxSheltered ? totalAccruedInterestGross * BELKA_TAX_RATE : 0;
  const accruedInterestNet = isTaxSheltered ? totalAccruedInterestGross : totalAccruedInterestGross * (1 - BELKA_TAX_RATE);

  const currentValueGross = nominalInvested + totalAccruedInterestGross;
  const currentValueNet = nominalInvested + accruedInterestNet;

  // Early redemption calculation (in Polish bonds fee is capped by accrued interest)
  const totalFee = safeQty * safeNum(bond.earlyRedemptionFee, 0);
  const feeDeduction = Math.min(totalFee, totalAccruedInterestGross);
  const earlyGainBeforeTax = Math.max(0, totalAccruedInterestGross - feeDeduction);
  const earlyTax = isTaxSheltered ? 0 : earlyGainBeforeTax * BELKA_TAX_RATE;
  const earlyRedemptionValue = nominalInvested + earlyGainBeforeTax - earlyTax;

  const maturityDate = new Date(purchaseDate);
  maturityDate.setFullYear(purchaseDate.getFullYear() + durationYears);

  return {
    nominalInvested,
    currentValueGross,
    currentValueNet,
    accruedInterestGross: totalAccruedInterestGross,
    accruedInterestNet,
    currentYear: currentYearIndex,
    currentInterestRate,
    nextRateChangeDate: formatSafeISODate(nextAnniversary, asOfDateStr),
    maturityDate: formatSafeISODate(maturityDate, asOfDateStr),
    daysHeld,
    earlyRedemptionValue,
    isMatured,
    isAccruing: daysHeld > 0,
    isTaxSheltered,
    taxSavedPLN,
  };
}

/**
 * Computes ETF values, profits, and currency conversions (with optional XTB FX conversion fee)
 */
export function calculateETFValues(
  tx: Transaction,
  rates: CurrencyRates,
  fxConfig?: FXValuationConfig
): ETFCalculationResult {
  const safeQty = Math.max(0, safeNum(tx.quantity, 0));
  const safePurchasePrice = Math.max(0, safeNum(tx.purchasePrice, 0));
  const currentPrice = Math.max(0, safeNum(tx.etfDetails?.currentPrice, safePurchasePrice));
  const currency = tx.currency || 'PLN';
  const exchangeRate = safeNum(rates[currency], 1.0) || 1.0;
  const purchaseExchangeRate = safeNum(tx.exchangeRateAtPurchase, exchangeRate) || exchangeRate;

  const nominalInvestedPLN = safeQty * safePurchasePrice * purchaseExchangeRate + safeNum(tx.commission, 0);
  const currentValueInCurrency = safeQty * currentPrice;
  const rawCurrentValuePLN = currentValueInCurrency * exchangeRate;
  const fxFeePct = currency !== 'PLN' ? Math.max(0, Math.min(20, safeNum(fxConfig?.fxFeePercent, 0))) : 0;
  const fxFeePLN = rawCurrentValuePLN * (fxFeePct / 100);
  const currentValuePLN = Math.max(0, rawCurrentValuePLN - fxFeePLN);

  const profitPLN = currentValuePLN - nominalInvestedPLN;
  const profitPercent = nominalInvestedPLN > 0 ? (profitPLN / nominalInvestedPLN) * 100 : 0;

  // Tax sheltering check (IKE / IKZE exempt from 19% Belka tax)
  const isTaxSheltered = tx.accountType === 'IKE' || tx.accountType === 'IKZE';
  const taxSavedPLN = (isTaxSheltered && profitPLN > 0) ? profitPLN * BELKA_TAX_RATE : 0;
  const profitNetPLN = profitPLN > 0 ? (isTaxSheltered ? profitPLN : profitPLN * (1 - BELKA_TAX_RATE)) : profitPLN;

  return {
    nominalInvestedPLN,
    currentValuePLN,
    rawCurrentValuePLN,
    fxFeePLN,
    profitPLN,
    profitPercent,
    profitNetPLN,
    currentPriceInCurrency: currentPrice,
    purchasePriceInCurrency: safePurchasePrice,
    currency,
    exchangeRate,
    isTaxSheltered,
    taxSavedPLN,
  };
}

/**
 * Computes total portfolio metrics, real purchasing power and allocation
 */
export function calculatePortfolioSummary(
  transactions: Transaction[],
  rates: CurrencyRates,
  inflationRate: number,
  fxConfig?: FXValuationConfig
): PortfolioSummary {
  let totalInvestedPLN = 0;
  let currentValueGrossPLN = 0;
  let currentValueNetPLN = 0;

  let bondsValueGrossPLN = 0;
  let bondsInvestedPLN = 0;
  let bondsProfitNetPLN = 0;

  let etfValueGrossPLN = 0;
  let etfInvestedPLN = 0;
  let etfProfitNetPLN = 0;

  let goldValueGrossPLN = 0;
  let goldInvestedPLN = 0;
  let goldProfitNetPLN = 0;

  let annualPassiveCashflowNetPLN = 0;
  let weightedHoldingDays = 0;

  let ikeValueGrossPLN = 0;
  let ikeInvestedPLN = 0;
  let ikeProfitNetPLN = 0;
  let ikzeValueGrossPLN = 0;
  let ikzeInvestedPLN = 0;
  let ikzeProfitNetPLN = 0;
  let standardValueGrossPLN = 0;
  let standardInvestedPLN = 0;
  let standardProfitNetPLN = 0;
  let totalTaxSavedPLN = 0;

  const today = getTodayISODate();

  let etfIkeGrossPLN = 0;
  let etfIkzeGrossPLN = 0;
  let etfStandardGrossPLN = 0;

  transactions.forEach((tx) => {
    let itemInvested = 0;
    let itemValGross = 0;
    let itemValNet = 0;
    let itemProfitNet = 0;
    let itemTaxSaved = 0;

    if (tx.type === 'bond' && tx.bondDetails) {
      const res = calculateBondValues(tx.bondDetails, tx.quantity, tx.date, inflationRate, today, tx.accountType);
      itemInvested = res.nominalInvested;
      itemValGross = res.currentValueGross;
      itemValNet = res.currentValueNet;
      itemProfitNet = res.accruedInterestNet;
      itemTaxSaved = res.taxSavedPLN || 0;

      totalInvestedPLN += res.nominalInvested;
      currentValueGrossPLN += res.currentValueGross;
      currentValueNetPLN += res.currentValueNet;

      bondsValueGrossPLN += res.currentValueGross;
      bondsInvestedPLN += res.nominalInvested;
      bondsProfitNetPLN += res.accruedInterestNet;

      // Annual estimated coupon/interest
      const estAnnualCoupon = res.currentValueGross * (res.currentInterestRate / 100);
      const isTaxSheltered = tx.accountType === 'IKE' || tx.accountType === 'IKZE';
      const estAnnualNetCoupon = isTaxSheltered ? estAnnualCoupon : estAnnualCoupon * (1 - BELKA_TAX_RATE);
      annualPassiveCashflowNetPLN += estAnnualNetCoupon;

      weightedHoldingDays += res.daysHeld * res.nominalInvested;
    } else if (tx.type === 'etf') {
      const res = calculateETFValues(tx, rates, fxConfig);
      itemInvested = res.nominalInvestedPLN;
      itemValGross = res.currentValuePLN;
      itemValNet = res.nominalInvestedPLN + res.profitNetPLN;
      itemProfitNet = res.profitNetPLN;
      itemTaxSaved = res.taxSavedPLN || 0;

      totalInvestedPLN += res.nominalInvestedPLN;
      currentValueGrossPLN += res.currentValuePLN;
      currentValueNetPLN += res.nominalInvestedPLN + res.profitNetPLN;

      etfValueGrossPLN += res.currentValuePLN;
      etfInvestedPLN += res.nominalInvestedPLN;
      etfProfitNetPLN += res.profitNetPLN;

      const etfAcc = tx.accountType || 'STANDARD';
      if (etfAcc === 'IKE') etfIkeGrossPLN += res.currentValuePLN;
      else if (etfAcc === 'IKZE') etfIkzeGrossPLN += res.currentValuePLN;
      else etfStandardGrossPLN += res.currentValuePLN;

      // Approximate ETF dividend/dist yield (e.g. 1.2% net)
      annualPassiveCashflowNetPLN += res.currentValuePLN * 0.012;

      const pDate = parseSafeDate(tx.date, today);
      const days = Math.max(0, Math.floor((parseSafeDate(today).getTime() - pDate.getTime()) / (1000 * 60 * 60 * 24)));
      weightedHoldingDays += days * res.nominalInvestedPLN;
    } else if (tx.type === 'gold') {
      const safeQty = Math.max(0, safeNum(tx.quantity, 0));
      const safePurchasePrice = Math.max(0, safeNum(tx.purchasePrice, 0));
      const exchangeRate = safeNum(rates[tx.currency], 1.0) || 1.0;
      const purchaseExRate = safeNum(tx.exchangeRateAtPurchase, exchangeRate) || exchangeRate;
      const nominalInvested = safeQty * safePurchasePrice * purchaseExRate + safeNum(tx.commission, 0);
      const currentPrice = Math.max(0, safeNum(tx.etfDetails?.currentPrice, safePurchasePrice));
      const rawCurrentVal = safeQty * currentPrice * exchangeRate;
      const fxFeePct = tx.currency !== 'PLN' ? Math.max(0, Math.min(20, safeNum(fxConfig?.fxFeePercent, 0))) : 0;
      const currentVal = Math.max(0, rawCurrentVal * (1 - fxFeePct / 100));
      const profitGross = currentVal - nominalInvested;
      const isTaxSheltered = tx.accountType === 'IKE' || tx.accountType === 'IKZE';
      const taxSaved = (isTaxSheltered && profitGross > 0) ? profitGross * BELKA_TAX_RATE : 0;
      const profitNet = profitGross > 0 ? (isTaxSheltered ? profitGross : profitGross * (1 - BELKA_TAX_RATE)) : profitGross;

      itemInvested = nominalInvested;
      itemValGross = currentVal;
      itemValNet = nominalInvested + profitNet;
      itemProfitNet = profitNet;
      itemTaxSaved = taxSaved;

      totalInvestedPLN += nominalInvested;
      currentValueGrossPLN += currentVal;
      currentValueNetPLN += nominalInvested + profitNet;

      goldValueGrossPLN += currentVal;
      goldInvestedPLN += nominalInvested;
      goldProfitNetPLN += profitNet;

      const pDate = parseSafeDate(tx.date, today);
      const days = Math.max(0, Math.floor((parseSafeDate(today).getTime() - pDate.getTime()) / (1000 * 60 * 60 * 24)));
      weightedHoldingDays += days * nominalInvested;
    }

    // Account allocation tracking
    const acc = tx.accountType || 'STANDARD';
    if (acc === 'IKE') {
      ikeValueGrossPLN += itemValGross;
      ikeInvestedPLN += itemInvested;
      ikeProfitNetPLN += itemProfitNet;
      totalTaxSavedPLN += itemTaxSaved;
    } else if (acc === 'IKZE') {
      ikzeValueGrossPLN += itemValGross;
      ikzeInvestedPLN += itemInvested;
      ikzeProfitNetPLN += itemProfitNet;
      totalTaxSavedPLN += itemTaxSaved;
    } else {
      standardValueGrossPLN += itemValGross;
      standardInvestedPLN += itemInvested;
      standardProfitNetPLN += itemProfitNet;
    }
  });

  // Apply fixed manual PLN calibration offset cleanly across ETF portfolio & account shares
  const manualOffsetPLN = safeNum(fxConfig?.valuationOffsetPLN, 0);
  if (manualOffsetPLN !== 0 && etfValueGrossPLN > 0) {
    const etfTotalBefore = etfValueGrossPLN;
    const ikeShare = etfIkeGrossPLN / etfTotalBefore;
    const ikzeShare = etfIkzeGrossPLN / etfTotalBefore;
    const stdShare = etfStandardGrossPLN / etfTotalBefore;

    const ikeDelta = manualOffsetPLN * ikeShare;
    const ikzeDelta = manualOffsetPLN * ikzeShare;
    const stdDeltaGross = manualOffsetPLN * stdShare;
    const stdDeltaNet =
      etfStandardGrossPLN > etfInvestedPLN * stdShare
        ? stdDeltaGross * (1 - BELKA_TAX_RATE)
        : stdDeltaGross;
    const totalNetDelta = ikeDelta + ikzeDelta + stdDeltaNet;

    etfValueGrossPLN = Math.max(0, etfValueGrossPLN + manualOffsetPLN);
    etfProfitNetPLN += totalNetDelta;
    currentValueGrossPLN = Math.max(0, currentValueGrossPLN + manualOffsetPLN);
    currentValueNetPLN = Math.max(0, currentValueNetPLN + totalNetDelta);

    ikeValueGrossPLN = Math.max(0, ikeValueGrossPLN + ikeDelta);
    ikeProfitNetPLN += ikeDelta;
    ikzeValueGrossPLN = Math.max(0, ikzeValueGrossPLN + ikzeDelta);
    ikzeProfitNetPLN += ikzeDelta;
    standardValueGrossPLN = Math.max(0, standardValueGrossPLN + stdDeltaGross);
    standardProfitNetPLN += stdDeltaNet;
  }

  const totalProfitGrossPLN = currentValueGrossPLN - totalInvestedPLN;
  const totalProfitNetPLN = currentValueNetPLN - totalInvestedPLN;
  const totalProfitPercent = totalInvestedPLN > 0 ? (totalProfitGrossPLN / totalInvestedPLN) * 100 : 0;

  const totalPort = currentValueGrossPLN > 0 ? currentValueGrossPLN : 1;
  const bondsSharePercent = (bondsValueGrossPLN / totalPort) * 100;
  const etfSharePercent = (etfValueGrossPLN / totalPort) * 100;
  const goldSharePercent = (goldValueGrossPLN / totalPort) * 100;

  // Real purchasing power calculation:
  // Average holding duration in years
  const avgHoldingYears = totalInvestedPLN > 0 ? weightedHoldingDays / totalInvestedPLN / 365.25 : 0;
  const cumulativeInflationFactor = Math.pow(1 + inflationRate / 100, Math.max(0, avgHoldingYears));
  const realValuePLN = currentValueGrossPLN / cumulativeInflationFactor;
  const purchasingPowerLossPLN = Math.max(0, currentValueGrossPLN - realValuePLN);

  const xirrPercent = calculatePortfolioXIRR(transactions, currentValueGrossPLN, rates, today);

  return {
    totalInvestedPLN,
    currentValueGrossPLN,
    currentValueNetPLN,
    totalProfitGrossPLN,
    totalProfitNetPLN,
    totalProfitPercent,
    xirrPercent,
    bondsValueGrossPLN,
    bondsInvestedPLN,
    bondsProfitNetPLN,
    etfValueGrossPLN,
    etfInvestedPLN,
    etfProfitNetPLN,
    bondsSharePercent,
    etfSharePercent,
    goldValueGrossPLN,
    goldInvestedPLN,
    goldProfitNetPLN,
    goldSharePercent,
    annualPassiveCashflowNetPLN,
    purchasingPowerLossPLN,
    realValuePLN,
    ikeValueGrossPLN,
    ikeInvestedPLN,
    ikeProfitNetPLN,
    ikzeValueGrossPLN,
    ikzeInvestedPLN,
    ikzeProfitNetPLN,
    standardValueGrossPLN,
    standardInvestedPLN,
    standardProfitNetPLN,
    totalTaxSavedPLN,
  };
}

/**
 * FIRE & Time-to-Financial Freedom Simulation Engine
 */
export interface FIRESimulationPoint {
  year: number;
  nominalValue: number;
  realPurchasingPower: number;
  totalContributions: number;
  nominalProfit: number;
  inflationLoss: number;
  passiveMonthlyIncomeReal: number;
}

export interface FIRESimulationResult {
  nominalYearsToTarget: number | null;
  realYearsToTarget: number | null;
  targetCapitalNominal: number;
  targetCapitalReal: number;
  currentCapital: number;
  gapNominalPLN: number;
  gapRealPLN: number;
  projectedTimeline: FIRESimulationPoint[];
  milestones: {
    title: string;
    targetAmount: number;
    achieved: boolean;
    yearsToAchieve: number | null;
  }[];
}

export function simulateFIRETimeline(
  currentPortfolioValue: number,
  goals: UserGoals,
  bondsSharePercent: number = 60,
  maxYears: number = 25,
  overrideAnnualNominalRate?: number
): FIRESimulationResult {
  const monthlyContrib = goals.monthlyContributionPLN;
  const annualContrib = monthlyContrib * 12;
  const inflation = goals.expectedInflationPercent / 100;

  // Weighted nominal portfolio return or user simulated override
  const etfRate = goals.expectedETFReturnPercent / 100;
  const bondRate = (inflation + 0.02); // EDO/COI typically yield inflation + ~2%
  const internalNominalRate = (etfRate * (100 - bondsSharePercent) + bondRate * bondsSharePercent) / 100;
  const weightedNominalRate = overrideAnnualNominalRate !== undefined ? overrideAnnualNominalRate : internalNominalRate;

  // Real return rate (Fisher formula: (1+r)/(1+i) - 1)
  const weightedRealRate = (1 + weightedNominalRate) / (1 + inflation) - 1;

  // Target FIRE capital based on SWR or user manual target
  const swr = (goals.safeWithdrawalRatePercent || 4.0) / 100;
  const annualExpense = (goals.targetMonthlyExpensePLN || 4500) * 12;
  const calculatedFIRECapital = annualExpense / swr;
  const targetCapital = Math.max(goals.fireTargetCapitalPLN || 500000, calculatedFIRECapital);

  const timeline: FIRESimulationPoint[] = [];

  let currentNominal = currentPortfolioValue;
  let totalContributed = currentPortfolioValue;
  let nominalYearsToTarget: number | null = currentNominal >= targetCapital ? 0 : null;
  let realYearsToTarget: number | null = null;

  // Initial Year 0
  timeline.push({
    year: 0,
    nominalValue: Math.round(currentNominal),
    realPurchasingPower: Math.round(currentNominal),
    totalContributions: Math.round(totalContributed),
    nominalProfit: 0,
    inflationLoss: 0,
    passiveMonthlyIncomeReal: Math.round((currentNominal * swr) / 12),
  });

  for (let y = 1; y <= maxYears; y++) {
    // End of year compounding + monthly contributions
    currentNominal = currentNominal * (1 + weightedNominalRate) + annualContrib * (1 + weightedNominalRate / 2);
    totalContributed += annualContrib;

    const discountFactor = Math.pow(1 + inflation, y);
    const realPurchasingPower = currentNominal / discountFactor;
    const nominalProfit = Math.max(0, currentNominal - totalContributed);
    const inflationLoss = Math.max(0, currentNominal - realPurchasingPower);
    const passiveMonthlyIncomeReal = (realPurchasingPower * swr) / 12;

    timeline.push({
      year: y,
      nominalValue: Math.round(currentNominal),
      realPurchasingPower: Math.round(realPurchasingPower),
      totalContributions: Math.round(totalContributed),
      nominalProfit: Math.round(nominalProfit),
      inflationLoss: Math.round(inflationLoss),
      passiveMonthlyIncomeReal: Math.round(passiveMonthlyIncomeReal),
    });

    if (nominalYearsToTarget === null && currentNominal >= targetCapital) {
      nominalYearsToTarget = y;
    }

    if (realYearsToTarget === null && realPurchasingPower >= targetCapital) {
      realYearsToTarget = y;
    }
  }

  // Milestones
  const emergencyFund = (goals.targetMonthlyExpensePLN || 4500) * 6; // 6 months expenses
  const first100k = 100000;
  const halfway = targetCapital * 0.5;

  const milestones = [
    {
      title: 'Poduszka Bezpieczeństwa (6 m-cy)',
      targetAmount: emergencyFund,
      achieved: currentPortfolioValue >= emergencyFund,
      yearsToAchieve: getYearsToAmount(currentPortfolioValue, emergencyFund, annualContrib, weightedRealRate),
    },
    {
      title: 'Pierwsze 100 000 zł (Efekt Kuli Śnieżnej)',
      targetAmount: first100k,
      achieved: currentPortfolioValue >= first100k,
      yearsToAchieve: getYearsToAmount(currentPortfolioValue, first100k, annualContrib, weightedRealRate),
    },
    {
      title: '50% Wolności Finansowej',
      targetAmount: halfway,
      achieved: currentPortfolioValue >= halfway,
      yearsToAchieve: getYearsToAmount(currentPortfolioValue, halfway, annualContrib, weightedRealRate),
    },
    {
      title: '100% Pełna Wolność Finansowa (FIRE)',
      targetAmount: targetCapital,
      achieved: currentPortfolioValue >= targetCapital,
      yearsToAchieve: realYearsToTarget,
    },
  ];

  return {
    nominalYearsToTarget,
    realYearsToTarget,
    targetCapitalNominal: targetCapital,
    targetCapitalReal: targetCapital,
    currentCapital: currentPortfolioValue,
    gapNominalPLN: Math.max(0, targetCapital - currentPortfolioValue),
    gapRealPLN: Math.max(0, targetCapital - currentPortfolioValue),
    projectedTimeline: timeline,
    milestones,
  };
}

function getYearsToAmount(
  current: number,
  target: number,
  annualContrib: number,
  rate: number
): number | null {
  if (current >= target) return 0;
  let val = current;
  for (let y = 1; y <= 35; y++) {
    val = val * (1 + rate) + annualContrib;
    if (val >= target) return y;
  }
  return null;
}

export interface MilestoneForecast {
  id: string;
  name: string;
  targetAmount: number;
  type: 'capital' | 'profit';
  currentActual: number;
  isAchieved: boolean;
  progressPercent: number;
  gapPLN: number;
  monthsToAchieve: number | null;
  projectedDateText: string;
  timeRemainingText: string;
}

export function calculateMilestoneForecasts(
  currentPortfolioValue: number,
  milestones: MilestoneGoal[],
  monthlyContribution: number,
  weightedAnnualReturnRate: number,
  asOfDateStr: string = getTodayISODate(),
  currentProfitValue: number = 0
): MilestoneForecast[] {
  const effectiveAsOf = asOfDateStr || getTodayISODate();
  const asOfDate = parseSafeDate(effectiveAsOf);
  const safeMonthlyContribution = Math.max(0, safeNum(monthlyContribution, 0));
  const safeWeightedReturn = safeNum(weightedAnnualReturnRate, 0);
  const monthlyRate = Math.pow(1 + Math.max(0, safeWeightedReturn), 1 / 12) - 1;

  // Sort milestones by target amount ascending
  const sorted = [...milestones].sort((a, b) => safeNum(a.targetAmount) - safeNum(b.targetAmount));

  return sorted.map((m) => {
    const isProfitType = m.type === 'profit';
    const currentMetric = safeNum(isProfitType ? currentProfitValue : currentPortfolioValue, 0);
    const targetAmt = Math.max(1, safeNum(m.targetAmount, 1));
    const isAchieved = currentMetric >= targetAmt;
    const progressPercent = Math.min(100, Math.max(0, (currentMetric / targetAmt) * 100));
    const gapPLN = Math.max(0, targetAmt - currentMetric);

    if (isAchieved) {
      return {
        id: m.id,
        name: m.name,
        targetAmount: m.targetAmount,
        type: isProfitType ? 'profit' : 'capital',
        currentActual: currentMetric,
        isAchieved: true,
        progressPercent: 100,
        gapPLN: 0,
        monthsToAchieve: 0,
        projectedDateText: 'Osiągnięty',
        timeRemainingText: isProfitType ? 'Próg zysku osiągnięty!' : 'Próg kapitału osiągnięty!',
      };
    }

    if (safeMonthlyContribution <= 0 && safeWeightedReturn <= 0) {
      return {
        id: m.id,
        name: m.name,
        targetAmount: targetAmt,
        type: isProfitType ? 'profit' : 'capital',
        currentActual: currentMetric,
        isAchieved: false,
        progressPercent,
        gapPLN,
        monthsToAchieve: null,
        projectedDateText: 'Wymaga dopłat',
        timeRemainingText: 'Brak dopłat',
      };
    }

    // Month-by-month compound projection
    let futureVal = Math.max(0, safeNum(currentPortfolioValue, 0));
    let accumulatedProfit = safeNum(currentProfitValue, 0);
    let months = 0;
    const maxMonths = 12 * 45; // 45 years cap

    const targetVal = targetAmt;

    while (months < maxMonths) {
      if (isProfitType) {
        if (accumulatedProfit >= targetVal) break;
      } else {
        if (futureVal >= targetVal) break;
      }

      months++;
      const monthGain = futureVal * monthlyRate;
      accumulatedProfit += monthGain * (1 - BELKA_TAX_RATE);
      futureVal = futureVal * (1 + monthlyRate) + safeMonthlyContribution;
    }

    const achievedInSim = isProfitType ? accumulatedProfit >= targetVal : futureVal >= targetVal;

    if (achievedInSim) {
      const targetDate = new Date(asOfDate);
      targetDate.setMonth(asOfDate.getMonth() + months);
      const monthNames = [
        'styczeń', 'luty', 'marzec', 'kwiecień', 'maj', 'czerwiec',
        'lipiec', 'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień'
      ];
      const projectedDateText = `${monthNames[targetDate.getMonth()]} ${targetDate.getFullYear()} r.`;

      const years = Math.floor(months / 12);
      const remMonths = months % 12;
      let timeRemainingText = '';
      if (years > 0 && remMonths > 0) {
        timeRemainingText = `za ${years} ${years === 1 ? 'rok' : years < 5 ? 'lata' : 'lat'} i ${remMonths} ${remMonths === 1 ? 'miesiąc' : remMonths < 5 ? 'miesiące' : 'miesięcy'}`;
      } else if (years > 0) {
        timeRemainingText = `za ${years} ${years === 1 ? 'rok' : years < 5 ? 'lata' : 'lat'}`;
      } else {
        timeRemainingText = `za ${months} ${months === 1 ? 'miesiąc' : months < 5 ? 'miesiące' : 'miesięcy'}`;
      }

      return {
        id: m.id,
        name: m.name,
        targetAmount: m.targetAmount,
        type: isProfitType ? 'profit' : 'capital',
        currentActual: currentMetric,
        isAchieved: false,
        progressPercent,
        gapPLN,
        monthsToAchieve: months,
        projectedDateText,
        timeRemainingText,
      };
    }

    return {
      id: m.id,
      name: m.name,
      targetAmount: m.targetAmount,
      type: isProfitType ? 'profit' : 'capital',
      currentActual: currentMetric,
      isAchieved: false,
      progressPercent,
      gapPLN,
      monthsToAchieve: null,
      projectedDateText: '> 45 lat',
      timeRemainingText: 'Ponad 45 lat',
    };
  });
}

export interface RebalanceRecommendation {
  currentBondsPLN: number;
  currentETFPLN: number;
  currentBondsPercent: number;
  currentETFPercent: number;
  targetBondsPercent: number;
  targetETFPercent: number;
  budgetPLN: number;
  addBondsPLN: number;
  addETFPLN: number;
  newBondsPLN: number;
  newETFPLN: number;
  newBondsPercent: number;
  newETFPercent: number;
  deviationBeforePercent: number;
  deviationAfterPercent: number;
  explanation: string;
}

export function calculateRebalanceRecommendation(
  currentBondsPLN: number,
  currentETFPLN: number,
  targetBondsPercent: number, // e.g. 60
  targetETFPercent: number, // e.g. 40
  budgetPLN: number // e.g. 2500
): RebalanceRecommendation {
  const currentTotal = currentBondsPLN + currentETFPLN;
  const currentBondsPercent = currentTotal > 0 ? (currentBondsPLN / currentTotal) * 100 : 0;
  const currentETFPercent = currentTotal > 0 ? (currentETFPLN / currentTotal) * 100 : 0;

  const targetBondsRatio = targetBondsPercent / 100;
  const targetETFRatio = targetETFPercent / 100;

  const newTotal = currentTotal + budgetPLN;
  const idealNewBonds = newTotal * targetBondsRatio;
  const idealNewETF = newTotal * targetETFRatio;

  const bondsDeficit = idealNewBonds - currentBondsPLN;
  const etfDeficit = idealNewETF - currentETFPLN;

  let addBondsPLN = 0;
  let addETFPLN = 0;

  if (budgetPLN <= 0) {
    addBondsPLN = 0;
    addETFPLN = 0;
  } else if (bondsDeficit > 0 && etfDeficit > 0) {
    const totalDeficit = bondsDeficit + etfDeficit;
    addBondsPLN = Math.round((bondsDeficit / totalDeficit) * budgetPLN);
    addETFPLN = budgetPLN - addBondsPLN;
  } else if (bondsDeficit > 0 && etfDeficit <= 0) {
    addBondsPLN = budgetPLN;
    addETFPLN = 0;
  } else if (etfDeficit > 0 && bondsDeficit <= 0) {
    addBondsPLN = 0;
    addETFPLN = budgetPLN;
  } else {
    addBondsPLN = Math.round(budgetPLN * targetBondsRatio);
    addETFPLN = budgetPLN - addBondsPLN;
  }

  const newBondsPLN = currentBondsPLN + addBondsPLN;
  const newETFPLN = currentETFPLN + addETFPLN;
  const finalTotal = newBondsPLN + newETFPLN || 1;
  const newBondsPercent = (newBondsPLN / finalTotal) * 100;
  const newETFPercent = (newETFPLN / finalTotal) * 100;

  const deviationBeforePercent = Math.abs(currentBondsPercent - targetBondsPercent);
  const deviationAfterPercent = Math.abs(newBondsPercent - targetBondsPercent);

  let explanation = '';
  if (addETFPLN > 0 && addBondsPLN > 0) {
    explanation = `Rozdziel budżet: ${formatPLN(addETFPLN, false)} w ETF oraz ${formatPLN(addBondsPLN, false)} w Obligacje Skarbowe.`;
  } else if (addETFPLN > 0) {
    explanation = `Skieruj całe ${formatPLN(addETFPLN, false)} w fundusze ETF, aby uzupełnić niedoważoną część akcyjną portfela.`;
  } else {
    explanation = `Skieruj całe ${formatPLN(addBondsPLN, false)} w obligacje skarbowe, aby uzupełnić bezpieczny filar portfela.`;
  }

  return {
    currentBondsPLN,
    currentETFPLN,
    currentBondsPercent,
    currentETFPercent,
    targetBondsPercent,
    targetETFPercent,
    budgetPLN,
    addBondsPLN,
    addETFPLN,
    newBondsPLN,
    newETFPLN,
    newBondsPercent,
    newETFPercent,
    deviationBeforePercent,
    deviationAfterPercent,
    explanation,
  };
}

export function calculateTransactionInvestedPLN(tx: Transaction, rates: CurrencyRates): number {
  if (tx.type === 'bond' && tx.bondDetails) {
    return Math.max(0, safeNum(tx.quantity, 0)) * (safeNum(tx.bondDetails.faceValue, 100) || 100);
  }
  const qty = Math.max(0, safeNum(tx.quantity, 0));
  const price = Math.max(0, safeNum(tx.purchasePrice, 0));
  const curRate = safeNum(rates[tx.currency], 1.0) || 1.0;
  const buyRate = safeNum(tx.exchangeRateAtPurchase, curRate) || curRate;
  return qty * price * buyRate + safeNum(tx.commission, 0);
}

/**
 * Numerical XIRR solver (bisection over annualized rate -95% .. +500%)
 * Guards against < 30 days holding distortion.
 */
export function calculateXIRR(
  cashFlows: Array<{ date: string; amount: number }>,
  asOfDateStr: string = getTodayISODate()
): number | null {
  const valid = cashFlows.filter((cf) => Number.isFinite(cf.amount) && Math.abs(cf.amount) > 0.01);
  if (valid.length < 2) return null;

  const hasNeg = valid.some((c) => c.amount < 0);
  const hasPos = valid.some((c) => c.amount > 0);
  if (!hasNeg || !hasPos) return null;

  const msList = valid.map((c) => parseSafeDate(c.date, asOfDateStr).getTime());
  const minMs = Math.min(...msList);
  const maxMs = Math.max(...msList, parseSafeDate(asOfDateStr).getTime());
  const spanDays = (maxMs - minMs) / (1000 * 60 * 60 * 24);
  if (spanDays < 30) return null;

  const npv = (rate: number) => {
    let sum = 0;
    for (let i = 0; i < valid.length; i++) {
      const years = (msList[i] - minMs) / (1000 * 60 * 60 * 24 * 365.25);
      sum += valid[i].amount / Math.pow(1 + rate, years);
    }
    return sum;
  };

  let low = -0.95;
  let high = 5.0;
  let fLow = npv(low);
  let fHigh = npv(high);
  if (fLow * fHigh > 0) return null;

  for (let iter = 0; iter < 64; iter++) {
    const mid = (low + high) / 2;
    const fMid = npv(mid);
    if (Math.abs(fMid) < 1e-4) {
      return Number((mid * 100).toFixed(2));
    }
    if (fLow * fMid <= 0) {
      high = mid;
      fHigh = fMid;
    } else {
      low = mid;
      fLow = fMid;
    }
  }
  return Number((((low + high) / 2) * 100).toFixed(2));
}

export function calculatePortfolioXIRR(
  transactions: Transaction[],
  currentValuePLN: number,
  rates: CurrencyRates,
  asOfDateStr: string = getTodayISODate()
): number | null {
  if (transactions.length === 0 || currentValuePLN <= 0) return null;
  const maxTxDate = transactions.reduce(
    (latest, tx) => (tx.date > latest ? tx.date : latest),
    asOfDateStr
  );
  const terminalDate = maxTxDate > asOfDateStr ? maxTxDate : asOfDateStr;
  const flows = transactions.map((tx) => ({
    date: tx.date,
    amount: -calculateTransactionInvestedPLN(tx, rates),
  }));
  flows.push({ date: terminalDate, amount: currentValuePLN });
  return calculateXIRR(flows, terminalDate);
}

export interface TaxAccountLimitStatus {
  accountType: 'IKE' | 'IKZE';
  year: number;
  usedPLN: number;
  limitPLN: number;
  remainingPLN: number;
  percentUsed: number;
  txCount: number;
}

export interface AnnualTaxLimitsSummary {
  year: number;
  ike: TaxAccountLimitStatus;
  ikze: TaxAccountLimitStatus;
  ikzePit12SavingPLN: number;
  ikzePit32SavingPLN: number;
}

export function calculateAnnualTaxLimits(
  transactions: Transaction[],
  goals: UserGoals,
  rates: CurrencyRates,
  year: number = new Date().getFullYear()
): AnnualTaxLimitsSummary {
  const yearPrefix = `${year}-`;
  let ikeUsed = 0;
  let ikeCount = 0;
  let ikzeUsed = 0;
  let ikzeCount = 0;

  transactions.forEach((tx) => {
    if (!tx.date || !tx.date.startsWith(yearPrefix)) return;
    const invested = calculateTransactionInvestedPLN(tx, rates);
    if (tx.accountType === 'IKE') {
      ikeUsed += invested;
      ikeCount += 1;
    } else if (tx.accountType === 'IKZE') {
      ikzeUsed += invested;
      ikzeCount += 1;
    }
  });

  const ikeLimit = Math.max(1, safeNum(goals.ikeAnnualLimitPLN, 28260));
  const ikzeLimit = Math.max(1, safeNum(goals.ikzeAnnualLimitPLN, 11304));

  return {
    year,
    ike: {
      accountType: 'IKE',
      year,
      usedPLN: ikeUsed,
      limitPLN: ikeLimit,
      remainingPLN: Math.max(0, ikeLimit - ikeUsed),
      percentUsed: Math.min(100, (ikeUsed / ikeLimit) * 100),
      txCount: ikeCount,
    },
    ikze: {
      accountType: 'IKZE',
      year,
      usedPLN: ikzeUsed,
      limitPLN: ikzeLimit,
      remainingPLN: Math.max(0, ikzeLimit - ikzeUsed),
      percentUsed: Math.min(100, (ikzeUsed / ikzeLimit) * 100),
      txCount: ikzeCount,
    },
    ikzePit12SavingPLN: ikzeUsed * 0.12,
    ikzePit32SavingPLN: ikzeUsed * 0.32,
  };
}

export interface BondCalendarEvent {
  id: string;
  txId: string;
  ticker: string;
  series: string;
  eventDate: string;
  daysRemaining: number;
  eventType: 'rate_reset' | 'coupon' | 'maturity';
  eventLabel: string;
  nominalPLN: number;
  currentRatePercent: number;
}

export function getUpcomingBondEvents(
  transactions: Transaction[],
  inflationRate: number,
  asOfDateStr: string = getTodayISODate()
): BondCalendarEvent[] {
  const today = parseSafeDate(asOfDateStr);
  const events: BondCalendarEvent[] = [];

  transactions.forEach((tx) => {
    if (tx.type !== 'bond' || !tx.bondDetails) return;
    const b = tx.bondDetails;
    const res = calculateBondValues(
      b,
      tx.quantity,
      tx.date,
      inflationRate,
      asOfDateStr,
      tx.accountType
    );
    if (res.isMatured) return;

    const nextDate = parseSafeDate(res.nextRateChangeDate, asOfDateStr);
    const nextDays = Math.ceil((nextDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (nextDays >= 0 && res.nextRateChangeDate !== res.maturityDate) {
      events.push({
        id: `${tx.id}-reset`,
        txId: tx.id,
        ticker: tx.ticker,
        series: b.series,
        eventDate: res.nextRateChangeDate,
        daysRemaining: nextDays,
        eventType: b.capitalization ? 'rate_reset' : 'coupon',
        eventLabel: b.capitalization
          ? 'Rocznica i kapitalizacja (nowy %)'
          : 'Wypłata kuponu / nowy okres',
        nominalPLN: res.nominalInvested,
        currentRatePercent: res.currentInterestRate,
      });
    }

    const matDate = parseSafeDate(res.maturityDate, asOfDateStr);
    const matDays = Math.ceil((matDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (matDays >= 0) {
      events.push({
        id: `${tx.id}-maturity`,
        txId: tx.id,
        ticker: tx.ticker,
        series: b.series,
        eventDate: res.maturityDate,
        daysRemaining: matDays,
        eventType: 'maturity',
        eventLabel: 'Wykup całkowity obligacji',
        nominalPLN: res.nominalInvested,
        currentRatePercent: res.currentInterestRate,
      });
    }
  });

  return events.sort((a, b) => a.daysRemaining - b.daysRemaining);
}

export interface PortfolioBuyEvent {
  id: string;
  ticker: string;
  name: string;
  type: TransactionType;
  quantity: number;
  purchasePrice: number;
  currency: Currency;
  investedPLN: number;
}

export interface HistoricalDataPoint {
  date: string;
  label: string;
  investedPLN: number;
  valueGrossPLN: number;
  valueNetPLN: number;
  profitPLN: number;
  isTransactionDate: boolean;
  isSnapshot?: boolean;
  transactionNotes?: string;
  buyEvents: PortfolioBuyEvent[];
}

export function generateHistoricalPortfolioTimeline(
  transactions: Transaction[],
  rates: CurrencyRates,
  inflationRate: number,
  asOfDateStr: string = getTodayISODate(),
  fxConfig?: FXValuationConfig,
  snapshots?: PortfolioValuationSnapshot[]
): HistoricalDataPoint[] {
  const effectiveToday = asOfDateStr || getTodayISODate();
  if (transactions.length === 0) {
    return [
      {
        date: effectiveToday,
        label: 'Dziś',
        investedPLN: 0,
        valueGrossPLN: 0,
        valueNetPLN: 0,
        profitPLN: 0,
        isTransactionDate: false,
        buyEvents: [],
      },
    ];
  }

  // Sort transactions by date ascending using safe date parsing
  const sortedTx = [...transactions].sort(
    (a, b) => parseSafeDate(a.date, effectiveToday).getTime() - parseSafeDate(b.date, effectiveToday).getTime()
  );

  const startDate = parseSafeDate(sortedTx[0].date, effectiveToday);
  const rawEndDate = parseSafeDate(effectiveToday);
  const latestTxDate = parseSafeDate(sortedTx[sortedTx.length - 1].date, effectiveToday);
  const endDate = latestTxDate > rawEndDate ? latestTxDate : rawEndDate;
  const endDateStr = formatSafeISODate(endDate, effectiveToday);

  // Build snapshot lookup map
  const snapshotMap = new Map<string, PortfolioValuationSnapshot>();
  if (Array.isArray(snapshots)) {
    snapshots.forEach((s) => {
      if (s && s.date && Number.isFinite(s.totalValueGrossPLN)) {
        snapshotMap.set(s.date.slice(0, 10), s);
      }
    });
  }

  // Generate monthly sampling intervals from start date to endDate
  const sampleDates: Date[] = [];
  const curr = new Date(startDate);
  curr.setDate(1);

  let guardLoops = 0;
  while (curr <= endDate && guardLoops < 600) {
    guardLoops++;
    sampleDates.push(new Date(curr));
    curr.setMonth(curr.getMonth() + 1);
  }
  sampleDates.push(new Date(endDate));

  // Merge transaction dates and snapshot dates as explicit points
  sortedTx.forEach((tx) => {
    sampleDates.push(parseSafeDate(tx.date, endDateStr));
  });
  snapshotMap.forEach((snap) => {
    const sd = parseSafeDate(snap.date, endDateStr);
    if (sd >= startDate && sd <= endDate) {
      sampleDates.push(sd);
    }
  });

  // Deduplicate by ISO date string and sort ascending
  const dateMap = new Map<string, Date>();
  sampleDates.forEach((d) => {
    const iso = formatSafeISODate(d, endDateStr);
    if (d.getTime() <= endDate.getTime() && !dateMap.has(iso)) {
      dateMap.set(iso, d);
    }
  });
  const sortedDates = Array.from(dateMap.values()).sort((a, b) => a.getTime() - b.getTime());

  const monthNames = [
    'sty', 'lut', 'mar', 'kwi', 'maj', 'cze',
    'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'
  ];

  return sortedDates.map((dateObj) => {
    const dateStr = formatSafeISODate(dateObj, endDateStr);
    const txOnDate = sortedTx.filter(
      (t) => formatSafeISODate(parseSafeDate(t.date, endDateStr), endDateStr) === dateStr
    );
    const isTxDate = txOnDate.length > 0;
    const buyEvents: PortfolioBuyEvent[] = txOnDate.map((t) => ({
      id: t.id,
      ticker: t.ticker,
      name: t.name,
      type: t.type,
      quantity: safeNum(t.quantity),
      purchasePrice: safeNum(t.purchasePrice),
      currency: t.currency || 'PLN',
      investedPLN: Math.round(calculateTransactionInvestedPLN(t, rates)),
    }));
    const txNote = isTxDate
      ? txOnDate.map((t) => `${t.ticker} (${safeNum(t.quantity)} szt.)`).join(', ')
      : undefined;

    // Filter transactions on or before dateObj
    const activeTx = sortedTx.filter(
      (t) => formatSafeISODate(parseSafeDate(t.date, endDateStr), endDateStr) <= dateStr
    );

    let invested = 0;
    let grossVal = 0;
    let netVal = 0;

    activeTx.forEach((tx) => {
      if (tx.type === 'bond' && tx.bondDetails) {
        const bRes = calculateBondValues(tx.bondDetails, tx.quantity, tx.date, inflationRate, dateStr, tx.accountType);
        invested += bRes.nominalInvested;
        grossVal += bRes.currentValueGross;
        netVal += bRes.currentValueNet;
      } else {
        // ETF or Gold
        const fullCalc = calculateETFValues(tx, rates, fxConfig);
        const pDate = parseSafeDate(tx.date, endDateStr).getTime();
        const curDate = dateObj.getTime();
        const totalDuration = Math.max(1, endDate.getTime() - pDate);
        const elapsed = Math.max(0, curDate - pDate);
        const progress = totalDuration <= 1 ? 1 : Math.min(1, elapsed / totalDuration);

        const currentP = fullCalc.currentPriceInCurrency;
        const purchaseP = fullCalc.purchasePriceInCurrency;
        const interpPrice = purchaseP + (currentP - purchaseP) * progress;

        const fxMultiplier =
          tx.currency !== 'PLN'
            ? 1 - Math.max(0, Math.min(20, safeNum(fxConfig?.fxFeePercent, 0))) / 100
            : 1;
        const valCurrency = safeNum(tx.quantity) * interpPrice;
        const valPLN = valCurrency * fullCalc.exchangeRate * fxMultiplier;

        invested += fullCalc.nominalInvestedPLN;
        grossVal += valPLN;
        const gain = valPLN - fullCalc.nominalInvestedPLN;
        const isTaxSheltered = tx.accountType === 'IKE' || tx.accountType === 'IKZE';
        netVal +=
          fullCalc.nominalInvestedPLN +
          (gain > 0 ? (isTaxSheltered ? gain : gain * (1 - BELKA_TAX_RATE)) : gain);
      }
    });

    const recordedSnap = snapshotMap.get(dateStr);
    const isSnapshot = Boolean(recordedSnap && dateStr !== endDateStr);
    if (isSnapshot && recordedSnap) {
      grossVal = recordedSnap.totalValueGrossPLN;
      netVal = Math.max(netVal, recordedSnap.totalValueGrossPLN);
    }

    const profit = grossVal - invested;
    const label = `${monthNames[dateObj.getMonth()] || 'paź'} ${dateObj.getFullYear()}`;

    return {
      date: dateStr,
      label,
      investedPLN: Math.round(safeNum(invested)),
      valueGrossPLN: Math.round(safeNum(grossVal)),
      valueNetPLN: Math.round(safeNum(netVal)),
      profitPLN: Math.round(safeNum(profit)),
      isTransactionDate: isTxDate,
      isSnapshot,
      transactionNotes: txNote,
      buyEvents,
    };
  });
}

export interface TickerBuyMarker {
  id: string;
  date: string;
  quantity: number;
  purchasePrice: number;
  currency: Currency;
  investedPLN: number;
  vsAvgPercent: number;
}

export interface TickerTimelinePoint {
  date: string;
  label: string;
  marketPrice: number;
  marketPricePLN: number;
  avgPurchasePrice: number;
  avgPurchasePricePLN: number;
  cumulativeUnits: number;
  investedPLN: number;
  positionValuePLN: number;
  buyMarkers: TickerBuyMarker[];
  isBuyDate: boolean;
}

export interface TickerTimelineResult {
  ticker: string;
  name: string;
  currency: Currency;
  finalAvgPurchasePrice: number;
  finalAvgPurchasePricePLN: number;
  currentUnitPrice: number;
  currentUnitPricePLN: number;
  totalUnits: number;
  totalInvestedPLN: number;
  currentValuePLN: number;
  points: TickerTimelinePoint[];
}

export function generateTickerTimeline(
  transactions: Transaction[],
  targetTicker: string,
  rates: CurrencyRates,
  inflationRate: number,
  asOfDateStr: string = getTodayISODate(),
  fxConfig?: FXValuationConfig
): TickerTimelineResult | null {
  const normTarget = targetTicker.trim().toUpperCase();
  const matching = transactions
    .filter((t) => (t.ticker || '').trim().toUpperCase() === normTarget)
    .sort((a, b) => parseSafeDate(a.date).getTime() - parseSafeDate(b.date).getTime());

  if (matching.length === 0) return null;

  const firstTx = matching[0];
  const latestTx = matching[matching.length - 1];
  const currency: Currency = latestTx.currency || 'PLN';
  const exRate = safeNum(rates[currency], 1.0) || 1.0;
  const fxMultiplier =
    currency !== 'PLN'
      ? 1 - Math.max(0, Math.min(20, safeNum(fxConfig?.fxFeePercent, 0))) / 100
      : 1;

  const effectiveToday = asOfDateStr || getTodayISODate();
  const rawEndDate = parseSafeDate(effectiveToday);
  const latestTxDate = parseSafeDate(latestTx.date, effectiveToday);
  const endDate = latestTxDate > rawEndDate ? latestTxDate : rawEndDate;
  const endDateStr = formatSafeISODate(endDate, effectiveToday);
  const startDate = parseSafeDate(firstTx.date, endDateStr);

  // Final weighted average purchase price across all buys of this ticker
  let finalTotalUnits = 0;
  let finalWeightedCurrencyCost = 0;
  let finalTotalInvestedPLN = 0;

  matching.forEach((tx) => {
    const qty = Math.max(0, safeNum(tx.quantity, 0));
    finalTotalUnits += qty;
    finalWeightedCurrencyCost += qty * safeNum(tx.purchasePrice, 0);
    finalTotalInvestedPLN += calculateTransactionInvestedPLN(tx, rates);
  });

  const finalAvgPurchasePrice = finalTotalUnits > 0 ? finalWeightedCurrencyCost / finalTotalUnits : 0;
  const finalAvgPurchasePricePLN = finalTotalUnits > 0 ? finalTotalInvestedPLN / finalTotalUnits : 0;

  let currentUnitPrice = safeNum(latestTx.purchasePrice, 100);
  if (latestTx.type === 'bond' && latestTx.bondDetails) {
    const bRes = calculateBondValues(
      latestTx.bondDetails,
      finalTotalUnits || 1,
      firstTx.date,
      inflationRate,
      endDateStr,
      latestTx.accountType
    );
    currentUnitPrice = finalTotalUnits > 0 ? bRes.currentValueGross / finalTotalUnits : 100;
  } else {
    currentUnitPrice = safeNum(latestTx.etfDetails?.currentPrice, latestTx.purchasePrice);
  }
  const currentUnitPricePLN = currentUnitPrice * exRate * fxMultiplier;

  // Build price anchor map (date -> price in native currency)
  const anchorMap = new Map<string, number>();
  if (latestTx.type !== 'bond') {
    const hist = getHistoryForTicker(normTarget);
    if (hist && hist.currency === currency) {
      hist.quotes.forEach((q) => {
        if (q.date >= firstTx.date && q.date <= endDateStr && q.price > 0) {
          anchorMap.set(q.date, q.price);
        }
      });
    }
    matching.forEach((tx) => {
      if (tx.purchasePrice > 0) {
        anchorMap.set(tx.date.slice(0, 10), tx.purchasePrice);
      }
    });
    anchorMap.set(endDateStr, currentUnitPrice);
  }

  const anchors = Array.from(anchorMap.entries())
    .map(([d, p]) => ({ date: d, ms: parseSafeDate(d).getTime(), price: p }))
    .sort((a, b) => a.ms - b.ms);

  // Collect sample dates (monthly + every buy date + anchor dates + endDate)
  const sampleDateStrings = new Set<string>();
  const curr = new Date(startDate);
  curr.setDate(1);
  let guard = 0;
  while (curr <= endDate && guard < 360) {
    guard++;
    const iso = formatSafeISODate(curr, endDateStr);
    if (iso >= firstTx.date.slice(0, 10) && iso <= endDateStr) {
      sampleDateStrings.add(iso);
    }
    curr.setMonth(curr.getMonth() + 1);
  }
  matching.forEach((tx) => sampleDateStrings.add(tx.date.slice(0, 10)));
  anchors.forEach((a) => sampleDateStrings.add(a.date));
  sampleDateStrings.add(endDateStr);

  const sortedDateStrs = Array.from(sampleDateStrings).sort();
  const monthNames = [
    'sty', 'lut', 'mar', 'kwi', 'maj', 'cze',
    'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'
  ];

  const interpPrice = (dateStr: string): number => {
    if (latestTx.type === 'bond') {
      // Weighted bond unit value at dateStr
      const active = matching.filter((t) => t.date.slice(0, 10) <= dateStr);
      let units = 0;
      let val = 0;
      active.forEach((t) => {
        if (t.bondDetails) {
          const b = calculateBondValues(t.bondDetails, t.quantity, t.date, inflationRate, dateStr, t.accountType);
          units += t.quantity;
          val += b.currentValueGross;
        }
      });
      return units > 0 ? val / units : 100;
    }
    if (anchors.length === 0) return currentUnitPrice;
    const tMs = parseSafeDate(dateStr).getTime();
    if (tMs <= anchors[0].ms) return anchors[0].price;
    if (tMs >= anchors[anchors.length - 1].ms) return anchors[anchors.length - 1].price;
    for (let i = 0; i < anchors.length - 1; i++) {
      const a = anchors[i];
      const b = anchors[i + 1];
      if (tMs >= a.ms && tMs <= b.ms) {
        const span = Math.max(1, b.ms - a.ms);
        const ratio = (tMs - a.ms) / span;
        return a.price + (b.price - a.price) * ratio;
      }
    }
    return currentUnitPrice;
  };

  const points: TickerTimelinePoint[] = sortedDateStrs.map((dStr) => {
    const active = matching.filter((t) => t.date.slice(0, 10) <= dStr);
    const onDate = matching.filter((t) => t.date.slice(0, 10) === dStr);

    let cumUnits = 0;
    let cumCostCurr = 0;
    let cumInvestedPLN = 0;
    active.forEach((t) => {
      const q = Math.max(0, safeNum(t.quantity, 0));
      cumUnits += q;
      cumCostCurr += q * safeNum(t.purchasePrice, 0);
      cumInvestedPLN += calculateTransactionInvestedPLN(t, rates);
    });

    const avgPrice = cumUnits > 0 ? cumCostCurr / cumUnits : 0;
    const avgPricePLN = cumUnits > 0 ? cumInvestedPLN / cumUnits : 0;
    const mktPrice = interpPrice(dStr);
    const mktPricePLN = mktPrice * exRate * fxMultiplier;

    let positionValuePLN = cumUnits * mktPricePLN;
    if (latestTx.type === 'bond') {
      positionValuePLN = cumUnits * mktPrice;
    }

    const buyMarkers: TickerBuyMarker[] = onDate.map((t) => ({
      id: t.id,
      date: t.date,
      quantity: safeNum(t.quantity, 0),
      purchasePrice: safeNum(t.purchasePrice, 0),
      currency: t.currency || 'PLN',
      investedPLN: Math.round(calculateTransactionInvestedPLN(t, rates)),
      vsAvgPercent:
        finalAvgPurchasePrice > 0
          ? ((safeNum(t.purchasePrice, 0) - finalAvgPurchasePrice) / finalAvgPurchasePrice) * 100
          : 0,
    }));

    const dObj = parseSafeDate(dStr);
    return {
      date: dStr,
      label: `${monthNames[dObj.getMonth()] || 'paź'} ${dObj.getFullYear()}`,
      marketPrice: Number(mktPrice.toFixed(2)),
      marketPricePLN: Number(mktPricePLN.toFixed(2)),
      avgPurchasePrice: Number(avgPrice.toFixed(2)),
      avgPurchasePricePLN: Number(avgPricePLN.toFixed(2)),
      cumulativeUnits: Number(cumUnits.toFixed(4)),
      investedPLN: Math.round(cumInvestedPLN),
      positionValuePLN: Math.round(positionValuePLN),
      buyMarkers,
      isBuyDate: buyMarkers.length > 0,
    };
  });

  return {
    ticker: normTarget,
    name: latestTx.name,
    currency,
    finalAvgPurchasePrice: Number(finalAvgPurchasePrice.toFixed(2)),
    finalAvgPurchasePricePLN: Number(finalAvgPurchasePricePLN.toFixed(2)),
    currentUnitPrice: Number(currentUnitPrice.toFixed(2)),
    currentUnitPricePLN: Number(currentUnitPricePLN.toFixed(2)),
    totalUnits: Number(finalTotalUnits.toFixed(4)),
    totalInvestedPLN: Math.round(finalTotalInvestedPLN),
    currentValuePLN: Math.round(
      latestTx.type === 'bond'
        ? finalTotalUnits * currentUnitPrice
        : finalTotalUnits * currentUnitPricePLN
    ),
    points,
  };
}

export interface XtbCalibrationAnalysis {
  diffPLN: number;
  impliedFxFeePercent: number;
  diffPercentOfRawProfit: number;
  recommendedOffsetPLN: number;
}

/**
 * Analyzes discrepancy between app valuation/profit and live XTB numbers (e.g. 616.10 vs 595.25 PLN)
 * and computes implied currency conversion commission % and exact PLN offset.
 */
export function analyzeXtbCalibration(params: {
  rawForeignMarketValuePLN: number;
  rawTotalETFProfitPLN: number;
  rawTotalETFValuePLN: number;
  xtbInputValuePLN: number;
  mode: 'profit' | 'value';
}): XtbCalibrationAnalysis {
  const {
    rawForeignMarketValuePLN,
    rawTotalETFProfitPLN,
    rawTotalETFValuePLN,
    xtbInputValuePLN,
    mode,
  } = params;

  const appBaseline = mode === 'profit' ? rawTotalETFProfitPLN : rawTotalETFValuePLN;
  const diffPLN = appBaseline - xtbInputValuePLN;
  const impliedFxFeePercent =
    rawForeignMarketValuePLN > 0
      ? Math.max(0, Math.min(20, (diffPLN / rawForeignMarketValuePLN) * 100))
      : 0;
  const diffPercentOfRawProfit =
    rawTotalETFProfitPLN !== 0 ? (diffPLN / Math.abs(rawTotalETFProfitPLN)) * 100 : 0;
  const recommendedOffsetPLN = -diffPLN;

  return {
    diffPLN,
    impliedFxFeePercent,
    diffPercentOfRawProfit,
    recommendedOffsetPLN,
  };
}

export interface Rebalance4Item {
  key: RebalanceAssetKey;
  name: string;
  currentPLN: number;
  currentPercent: number;
  targetPercent: number;
  normalizedTargetPercent: number;
  isIncluded: boolean;
  isManualLocked: boolean;
  addPLN: number;
  newPLN: number;
  newPercent: number;
}

export interface RebalanceRecommendation4Assets {
  budgetPLN: number;
  manualLockedTotalPLN: number;
  autoDistributedTotalPLN: number;
  unallocatedPLN: number;
  overBudgetPLN: number;
  items: Rebalance4Item[];
  deviationBeforePercent: number;
  deviationAfterPercent: number;
  explanation: string;
}

export interface Rebalance4Options {
  includedKeys?: RebalanceAssetKey[];
  manualAmounts?: Partial<Record<RebalanceAssetKey, number>>;
}

export function calculateRebalanceRecommendation4Assets(
  currents: { etf1PLN: number; etf2PLN: number; bondsPLN: number; goldPLN: number },
  targets: { etf1Percent: number; etf2Percent: number; bondsPercent: number; goldPercent: number },
  names: { etf1Name: string; etf2Name: string; bondsName: string; goldName: string },
  budgetPLN: number,
  options?: Rebalance4Options
): RebalanceRecommendation4Assets {
  const safeBudget = Math.max(0, safeNum(budgetPLN, 0));
  const rawKeys: RebalanceAssetKey[] = ['etf1', 'etf2', 'bonds', 'gold'];

  const includedSet = new Set<RebalanceAssetKey>(
    options?.includedKeys && options.includedKeys.length >= 0
      ? options.includedKeys
      : rawKeys
  );
  const manualMap = options?.manualAmounts || {};

  const allocations: Record<RebalanceAssetKey, number> = {
    etf1: 0,
    etf2: 0,
    bonds: 0,
    gold: 0,
  };
  const lockedFlags: Record<RebalanceAssetKey, boolean> = {
    etf1: false,
    etf2: false,
    bonds: false,
    gold: false,
  };

  let manualLockedTotalPLN = 0;

  rawKeys.forEach((key) => {
    const rawManual = manualMap[key];
    const hasManual =
      rawManual !== undefined &&
      rawManual !== null &&
      Number.isFinite(Number(rawManual)) &&
      Number(rawManual) >= 0;

    if (includedSet.has(key) && hasManual) {
      const manualVal = Math.round(Math.max(0, Number(rawManual)));
      allocations[key] = manualVal;
      lockedFlags[key] = true;
      manualLockedTotalPLN += manualVal;
    }
  });

  const remainingBudget = Math.max(0, Math.round(safeBudget - manualLockedTotalPLN));
  const overBudgetPLN = Math.max(0, Math.round(manualLockedTotalPLN - safeBudget));

  // Unlocked & included assets eligible for automatic proportional rebalancing
  const unlockedKeys = rawKeys.filter((k) => includedSet.has(k) && !lockedFlags[k]);

  let autoDistributedTotalPLN = 0;
  let unallocatedPLN = 0;

  const targetValMap: Record<RebalanceAssetKey, number> = {
    etf1: Math.max(0, safeNum(targets.etf1Percent, 0)),
    etf2: Math.max(0, safeNum(targets.etf2Percent, 0)),
    bonds: Math.max(0, safeNum(targets.bondsPercent, 0)),
    gold: Math.max(0, safeNum(targets.goldPercent, 0)),
  };

  const currentValMap: Record<RebalanceAssetKey, number> = {
    etf1: Math.max(0, safeNum(currents.etf1PLN, 0)),
    etf2: Math.max(0, safeNum(currents.etf2PLN, 0)),
    bonds: Math.max(0, safeNum(currents.bondsPLN, 0)),
    gold: Math.max(0, safeNum(currents.goldPLN, 0)),
  };

  const unlockedTargetSum = unlockedKeys.reduce((acc, k) => acc + targetValMap[k], 0);
  const unlockedCurrentSum = unlockedKeys.reduce((acc, k) => acc + currentValMap[k], 0);

  if (remainingBudget > 0 && unlockedKeys.length > 0) {
    const groupTotalAfter = unlockedCurrentSum + remainingBudget;

    // Normalize targets inside the unlocked selected subset so ratios between selected assets match user's plan
    const normalizedWeights: Record<string, number> = {};
    unlockedKeys.forEach((k) => {
      normalizedWeights[k] =
        unlockedTargetSum > 0
          ? targetValMap[k] / unlockedTargetSum
          : 1 / unlockedKeys.length;
    });

    const deficits = unlockedKeys.map((k) => {
      const idealInGroup = groupTotalAfter * normalizedWeights[k];
      const deficitPLN = Math.max(0, idealInGroup - currentValMap[k]);
      return {
        key: k,
        weight: normalizedWeights[k],
        deficitPLN,
      };
    });

    const totalDeficit = deficits.reduce((acc, d) => acc + d.deficitPLN, 0);

    if (totalDeficit > 0) {
      deficits.forEach((d) => {
        const share = d.deficitPLN / totalDeficit;
        allocations[d.key] = Math.round(remainingBudget * share);
      });
    } else {
      deficits.forEach((d) => {
        allocations[d.key] = Math.round(remainingBudget * d.weight);
      });
    }

    // Reconcile rounding remainder so allocated matches remainingBudget to the 1 PLN
    const allocatedAuto = unlockedKeys.reduce((acc, k) => acc + allocations[k], 0);
    const diff = remainingBudget - allocatedAuto;
    if (diff !== 0) {
      const topTarget = [...deficits].sort(
        (a, b) => (totalDeficit > 0 ? b.deficitPLN - a.deficitPLN : b.weight - a.weight)
      )[0];
      if (topTarget) {
        allocations[topTarget.key] = Math.max(0, allocations[topTarget.key] + diff);
      }
    }

    autoDistributedTotalPLN = unlockedKeys.reduce((acc, k) => acc + allocations[k], 0);
  } else if (remainingBudget > 0 && unlockedKeys.length === 0) {
    unallocatedPLN = remainingBudget;
  }

  const currentTotal = currents.etf1PLN + currents.etf2PLN + currents.bondsPLN + currents.goldPLN;
  const totalAdded = rawKeys.reduce((acc, k) => acc + allocations[k], 0);
  const newTotal = currentTotal + totalAdded;

  const items: Rebalance4Item[] = rawKeys.map((key) => {
    const cur = currentValMap[key];
    const add = allocations[key] || 0;
    const newAmount = cur + add;
    const curPct = currentTotal > 0 ? (cur / currentTotal) * 100 : 0;
    const newPct = newTotal > 0 ? (newAmount / newTotal) * 100 : 0;
    const name = names[`${key}Name` as keyof typeof names];
    const isIncluded = includedSet.has(key);
    const isManualLocked = lockedFlags[key];

    const normalizedTargetPercent =
      isIncluded && !isManualLocked
        ? unlockedTargetSum > 0
          ? (targetValMap[key] / unlockedTargetSum) * 100
          : unlockedKeys.length > 0
          ? 100 / unlockedKeys.length
          : 0
        : targetValMap[key];

    return {
      key,
      name,
      currentPLN: cur,
      currentPercent: curPct,
      targetPercent: targetValMap[key],
      normalizedTargetPercent,
      isIncluded,
      isManualLocked,
      addPLN: add,
      newPLN: newAmount,
      newPercent: newPct,
    };
  });

  // Calculate deviations against global targets
  const devBefore =
    items.reduce((acc, item) => acc + Math.abs(item.currentPercent - item.targetPercent), 0) / 2;
  const devAfter =
    items.reduce((acc, item) => acc + Math.abs(item.newPercent - item.targetPercent), 0) / 2;

  // Build textual explanation
  const activeAdds = [...items].filter((i) => i.addPLN > 0).sort((a, b) => b.addPLN - a.addPLN);
  const includedCount = items.filter((i) => i.isIncluded).length;
  let explanation = '';

  if (safeBudget <= 0) {
    explanation = 'Wpisz kwotę budżetu powyżej 0 zł, aby zobaczyć plan podziału wpłaty.';
  } else if (includedCount === 0) {
    explanation = 'Wszystkie produkty są odznaczone — zaznacz co najmniej jeden produkt poniżej, aby rozdysponować budżet.';
  } else if (overBudgetPLN > 0) {
    explanation = `Suma ręcznie wpisanych kwot (${formatPLN(manualLockedTotalPLN, false)}) przekracza budżet o ${formatPLN(overBudgetPLN, false)}. Zwiększ budżet lub zmniejsz kwoty ręczne.`;
  } else if (activeAdds.length === 0) {
    explanation = 'Zaznaczone produkty mają 0 zł do rozdzielenia.';
  } else {
    const manualParts = activeAdds
      .filter((i) => i.isManualLocked)
      .map((i) => `${i.name}: ${formatPLN(i.addPLN, false)} (ręcznie)`);
    const autoParts = activeAdds
      .filter((i) => !i.isManualLocked)
      .map((i) => `${i.name}: +${formatPLN(i.addPLN, false)}`);

    if (manualParts.length > 0 && autoParts.length > 0) {
      explanation = `Ręcznie przypisano: ${manualParts.join(', ')}. Pozostałe ${formatPLN(autoDistributedTotalPLN, false)} rozdzielono automatycznie: ${autoParts.join(', ')}.`;
    } else if (autoParts.length > 0) {
      explanation = `Rozdziel dopłatę (${formatPLN(autoDistributedTotalPLN, false)}) pomiędzy zaznaczone pozycje: ${autoParts.join(', ')}, aby wyrównać ich docelowe proporcje.`;
    } else {
      explanation = `Przypisano ręcznie: ${manualParts.join(', ')}.${
        unallocatedPLN > 0
          ? ` Pozostałe ${formatPLN(unallocatedPLN, false)} czeka na zaznaczenie produktu bez blokady kwoty.`
          : ''
      }`;
    }
  }

  return {
    budgetPLN: safeBudget,
    manualLockedTotalPLN,
    autoDistributedTotalPLN,
    unallocatedPLN,
    overBudgetPLN,
    items,
    deviationBeforePercent: devBefore,
    deviationAfterPercent: devAfter,
    explanation,
  };
}

// ============================================================================
// ACCUMULATED DIVIDENDS ENGINE (HISTORY, PERIODS, YEAR-END & MULTI-YEAR FORECAST)
// ============================================================================

export type DividendPeriodPreset =
  | 'ALL'
  | 'YTD'
  | 'LAST_3M'
  | 'LAST_6M'
  | 'LAST_12M'
  | 'YEAR'
  | 'CUSTOM';

export interface CurrentYearMonthlyDividendPoint {
  monthIndex: number; // 0..11
  label: string; // 'Sty'..'Gru'
  status: 'past' | 'current' | 'forecast';
  dividendsNoDepositsPLN: number;
  dividendsWithDepositsPLN: number;
  cumulativeNoDepositsPLN: number;
  cumulativeWithDepositsPLN: number;
}

export interface TickerDividendBreakdown {
  ticker: string;
  name: string;
  currency: Currency;
  currentValuePLN: number;
  investedPLN: number;
  yieldPercent: number;
  isCustomYield: boolean;
  accumulatedDividendsAllTimePLN: number;
  accumulatedDividendsPeriodPLN: number;
  currentYearYtdPLN: number;
  currentYearRemainingPLN: number;
  currentYearFullEstimatedPLN: number;
}

export interface YearlyAccumulatedDividendRow {
  year: number;
  isCurrentYear: boolean;
  isPartialYear: boolean;
  daysHeld: number;
  avgCapitalPLN: number;
  endCapitalPLN: number;
  rawDividendsAccruedPLN: number;
  compoundingOnPriorDividendsPLN: number;
  totalDividendCapitalGainPLN: number;
  cumulativeRawDividendsPLN: number;
  cumulativeDividendCapitalPLN: number;
  // Current-year forecast fields (populated for isCurrentYear === true)
  remainingYearNoDepositsPLN?: number;
  remainingYearWithDepositsPLN?: number;
  fullYearNoDepositsPLN?: number;
  fullYearWithDepositsPLN?: number;
}

export interface CurrentYearDividendForecast {
  year: number;
  asOfDate: string;
  daysElapsed: number;
  daysInYear: number;
  daysRemaining: number;
  progressPercent: number;
  ytdRawDividendsPLN: number;
  ytdCompoundingGainPLN: number;
  ytdTotalDividendGainPLN: number;
  remainingRawDividendsNoDepositsPLN: number;
  remainingTotalGainNoDepositsPLN: number;
  remainingRawDividendsWithDepositsPLN: number;
  remainingTotalGainWithDepositsPLN: number;
  fullYearRawNoDepositsPLN: number;
  fullYearTotalGainNoDepositsPLN: number;
  fullYearRawWithDepositsPLN: number;
  fullYearTotalGainWithDepositsPLN: number;
  monthlyAvgNoDepositsPLN: number;
  monthlyAvgWithDepositsPLN: number;
}

export interface PeriodDividendSummary {
  preset: DividendPeriodPreset;
  label: string;
  startDate: string;
  endDate: string;
  daysInPeriod: number;
  avgCapitalPLN: number;
  rawDividendsAccruedPLN: number;
  compoundingOnPriorDividendsPLN: number;
  totalDividendCapitalGainPLN: number;
  monthlyEquivalentPLN: number;
  effectiveAnnualizedYieldPercent: number;
}

export interface FutureDividendScenarioMetrics {
  totalCapitalPLN: number;
  totalContributedPLN: number;
  annualRawDividendPLN: number;
  monthlyRawDividendPLN: number;
  annualDividendCapitalGainPLN: number;
  cumulativeRawDividendsPLN: number;
  cumulativeDividendCapitalPLN: number;
  dividendShareOfPortfolioPercent: number;
}

export interface FutureDividendProjectionYear {
  calendarYear: number;
  yearOffset: number; // 1 = next calendar year after currentYear
  withDeposits: FutureDividendScenarioMetrics;
  withoutDeposits: FutureDividendScenarioMetrics;
  advantageAnnualDividendPLN: number;
  advantageCumulativeDividendCapitalPLN: number;
  advantageTotalCapitalPLN: number;
}

export interface AccumulatedDividendsAnalytics {
  hasETFs: boolean;
  asOfDate: string;
  currentYear: number;
  currentETFValuePLN: number;
  currentETFInvestedPLN: number;
  weightedDividendYieldPercent: number;
  annualTotalReturnPercent: number;
  monthlyDepositPLN: number;
  horizonYears: number;
  availableYears: number[];
  allTimeRawDividendsPLN: number;
  allTimeCompoundingGainPLN: number;
  allTimeTotalDividendCapitalPLN: number;
  dividendShareOfCurrentETFPercent: number;
  periodSummary: PeriodDividendSummary;
  currentYearForecast: CurrentYearDividendForecast;
  currentYearMonthlyBreakdown: CurrentYearMonthlyDividendPoint[];
  yearlyBreakdown: YearlyAccumulatedDividendRow[];
  perTickerBreakdown: TickerDividendBreakdown[];
  futureProjections: FutureDividendProjectionYear[];
}

export interface AccumulatedDividendsOptions {
  periodPreset?: DividendPeriodPreset;
  selectedYear?: number;
  customStartDate?: string;
  customEndDate?: string;
  horizonYears?: number;
  monthlyDepositPLN?: number;
  annualTotalReturnPercent?: number;
  yieldOverrides?: Record<string, number>;
  fallbackStartingCapitalPLN?: number;
  asOfDateStr?: string;
}

const BUILTIN_ETF_DIVIDEND_YIELDS: Record<string, number> = {
  SWDA: 1.75,
  IWDA: 1.75,
  EUNL: 1.75,
  EIMI: 2.65,
  IS3N: 2.65,
  VWCE: 1.95,
  VWRL: 1.95,
  ISAC: 1.90,
  IUSQ: 1.90,
  CSPX: 1.35,
  SXR8: 1.35,
  SPYL: 1.35,
  VUSA: 1.35,
  VUAA: 1.35,
  VOO: 1.35,
  VTI: 1.40,
  EQQQ: 0.65,
  CNDX: 0.65,
  SXRV: 0.65,
  BETAETFSP500: 1.35,
  BETAW40TR: 3.20,
  BETAW20TR: 3.80,
  VHYL: 3.40,
  FUSD: 2.40,
  TDIV: 3.90,
  EXSA: 3.10,
  MEUD: 3.05,
};

function normalizeTickerCore(ticker: string): string {
  const upper = (ticker || '').trim().toUpperCase();
  const dotIdx = upper.indexOf('.');
  return dotIdx > 0 ? upper.slice(0, dotIdx) : upper;
}

export function getDividendYieldForTicker(
  ticker: string,
  customYields?: Record<string, number>,
  fallbackYield = 1.8
): { yieldPercent: number; isCustom: boolean } {
  const upper = (ticker || '').trim().toUpperCase();
  const core = normalizeTickerCore(upper);

  if (customYields) {
    const exact = customYields[upper];
    if (exact !== undefined && Number.isFinite(exact) && exact >= 0) {
      return { yieldPercent: Math.min(15, Math.max(0, exact)), isCustom: true };
    }
    const coreMatch = customYields[core];
    if (coreMatch !== undefined && Number.isFinite(coreMatch) && coreMatch >= 0) {
      return { yieldPercent: Math.min(15, Math.max(0, coreMatch)), isCustom: true };
    }
  }

  if (BUILTIN_ETF_DIVIDEND_YIELDS[core] !== undefined) {
    return { yieldPercent: BUILTIN_ETF_DIVIDEND_YIELDS[core], isCustom: false };
  }

  return {
    yieldPercent: Math.min(15, Math.max(0, safeNum(fallbackYield, 1.8))),
    isCustom: false,
  };
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInCalendarYear(year: number): number {
  return isLeapYear(year) ? 366 : 365;
}

function interpolateHistoricalQuotePrice(
  quotes: Array<{ date: string; price: number }>,
  targetMs: number
): number | null {
  if (!Array.isArray(quotes) || quotes.length === 0) return null;
  let prev: { ms: number; price: number } | null = null;
  let next: { ms: number; price: number } | null = null;

  for (let i = 0; i < quotes.length; i++) {
    const q = quotes[i];
    const ms = parseSafeDate(q.date).getTime();
    if (!Number.isFinite(q.price) || q.price <= 0) continue;
    if (ms <= targetMs) {
      if (!prev || ms >= prev.ms) prev = { ms, price: q.price };
    }
    if (ms >= targetMs) {
      if (!next || ms <= next.ms) next = { ms, price: q.price };
    }
  }

  if (prev && next) {
    if (next.ms === prev.ms) return prev.price;
    const t = (targetMs - prev.ms) / (next.ms - prev.ms);
    return prev.price + (next.price - prev.price) * t;
  }
  return prev?.price ?? next?.price ?? null;
}

function estimateETFLotValueAtDatePLN(
  tx: Transaction,
  targetDate: Date,
  asOfDate: Date,
  rates: CurrencyRates,
  fxConfig?: FXValuationConfig
): number {
  const buyDate = parseSafeDate(tx.date, formatSafeISODate(asOfDate));
  if (targetDate.getTime() < buyDate.getTime()) return 0;

  const evalNow = calculateETFValues(tx, rates, fxConfig);
  const startValPLN = evalNow.nominalInvestedPLN;
  const endValPLN = evalNow.currentValuePLN;

  const totalSpanMs = Math.max(1, asOfDate.getTime() - buyDate.getTime());
  const progress = Math.max(0, Math.min(1, (targetDate.getTime() - buyDate.getTime()) / totalSpanMs));

  const hist = getHistoryForTicker(tx.ticker);

  if (hist && hist.quotes.length > 0) {
    // Anchor historical price trajectory smoothly to actual purchase price and current live price
    const histBuy = interpolateHistoricalQuotePrice(hist.quotes, buyDate.getTime());
    const histTarget = interpolateHistoricalQuotePrice(hist.quotes, targetDate.getTime());
    const histEnd = interpolateHistoricalQuotePrice(hist.quotes, asOfDate.getTime());

    if (histBuy && histTarget && histEnd && histBuy > 0 && histEnd > 0) {
      const rawRatio = histTarget / histBuy;
      const rawEndRatio = histEnd / histBuy;
      const actualEndRatio = startValPLN > 0 ? endValPLN / startValPLN : 1;
      const anchorScale =
        rawEndRatio > 0 ? Math.pow(actualEndRatio / rawEndRatio, progress) : 1;
      return Math.max(0, startValPLN * rawRatio * anchorScale);
    }
  }

  return Math.max(0, startValPLN + (endValPLN - startValPLN) * progress);
}

/**
 * Simulates fractional or full months of ETF compounding with reinvested dividends.
 * Tracks exact capital attributable to accumulated dividends (raw dividends + price compounding on prior dividends).
 */
function simulateDividendMonths(params: {
  startTotalCapitalPLN: number;
  startCumulativeRawDividendsPLN: number;
  startCumulativeDividendCapitalPLN: number;
  startTotalContributedPLN: number;
  monthsExact: number;
  monthlyDepositPLN: number;
  annualTotalReturn: number;
  annualDividendYield: number;
}): {
  endTotalCapitalPLN: number;
  endCumulativeRawDividendsPLN: number;
  endCumulativeDividendCapitalPLN: number;
  endTotalContributedPLN: number;
  periodRawDividendsPLN: number;
  periodCompoundingGainPLN: number;
  periodTotalDividendCapitalGainPLN: number;
} {
  const {
    monthlyDepositPLN,
    annualTotalReturn,
    annualDividendYield,
  } = params;

  let totalCapital = Math.max(0, params.startTotalCapitalPLN);
  let cumRawDiv = Math.max(0, params.startCumulativeRawDividendsPLN);
  let cumDivCap = Math.max(0, params.startCumulativeDividendCapitalPLN);
  let totalContributed = Math.max(0, params.startTotalContributedPLN);

  let periodRawDiv = 0;
  let periodCompGain = 0;

  const safeMonths = Math.max(0, params.monthsExact);
  const fullMonths = Math.floor(safeMonths);
  const fracMonth = safeMonths - fullMonths;

  const monthlyTotalRate = Math.pow(1 + Math.max(-0.5, annualTotalReturn), 1 / 12) - 1;
  const monthlyDivYield = Math.max(0, annualDividendYield) / 12;
  const monthlyPriceRate = monthlyTotalRate - monthlyDivYield;

  const runStep = (fraction: number) => {
    if (fraction <= 0) return;
    const deposit = Math.max(0, monthlyDepositPLN) * fraction;
    const avgCapital = totalCapital + deposit * 0.5;

    // Dividends generated this step across the entire ETF balance (principal + prior reinvested dividends)
    const rawDivStep = avgCapital * monthlyDivYield * fraction;
    // Price appreciation on previously accumulated dividend capital
    const compGainStep = cumDivCap * monthlyPriceRate * fraction;

    periodRawDiv += rawDivStep;
    periodCompGain += compGainStep;

    cumRawDiv += rawDivStep;
    cumDivCap = Math.max(0, cumDivCap + rawDivStep + compGainStep);

    // Total portfolio grows by total return (price + reinvested dividends) plus new deposits
    totalCapital = Math.max(
      0,
      totalCapital * (1 + monthlyTotalRate * fraction) + deposit * (1 + (monthlyTotalRate * fraction) / 2)
    );
    totalContributed += deposit;
  };

  for (let m = 0; m < fullMonths; m++) {
    runStep(1);
  }
  if (fracMonth > 0.0001) {
    runStep(fracMonth);
  }

  return {
    endTotalCapitalPLN: totalCapital,
    endCumulativeRawDividendsPLN: cumRawDiv,
    endCumulativeDividendCapitalPLN: Math.min(cumDivCap, totalCapital),
    endTotalContributedPLN: totalContributed,
    periodRawDividendsPLN: periodRawDiv,
    periodCompoundingGainPLN: periodCompGain,
    periodTotalDividendCapitalGainPLN: periodRawDiv + periodCompGain,
  };
}

/**
 * Full accumulated dividends analytics engine:
 * 1. Historical monthly simulation across all held ETF lots (with compounding on reinvested dividends).
 * 2. Flexible period summary (ALL, YTD, LAST_12M, or any specific calendar year).
 * 3. Current-year breakdown: YTD accrued + estimated remaining until Dec 31 (with & without deposits).
 * 4. Multi-year future projection comparing Scenario A (with regular monthly deposits) vs Scenario B (no deposits).
 */
export function calculateAccumulatedDividendsAnalytics(
  transactions: Transaction[],
  rates: CurrencyRates,
  goals: UserGoals,
  fxConfig?: FXValuationConfig,
  options?: AccumulatedDividendsOptions
): AccumulatedDividendsAnalytics {
  const effectiveAsOfStr = options?.asOfDateStr || getTodayISODate();
  const asOfDate = parseSafeDate(effectiveAsOfStr);
  const currentYear = asOfDate.getFullYear();

  const horizonYears = Math.max(1, Math.min(35, Math.round(safeNum(options?.horizonYears, 15))));
  const monthlyDepositPLN = Math.max(
    0,
    safeNum(options?.monthlyDepositPLN, safeNum(goals.monthlyContributionPLN, 2000))
  );
  const annualTotalReturnPercent = Math.max(
    0,
    Math.min(25, safeNum(options?.annualTotalReturnPercent, safeNum(goals.expectedETFReturnPercent, 8.0)))
  );
  const annualTotalReturn = annualTotalReturnPercent / 100;
  const customYields = options?.yieldOverrides ?? goals.etfDividendYields;
  const fallbackYield = safeNum(goals.defaultDividendYieldPercent, 1.8);

  const etfTxs = transactions
    .filter((tx) => tx.type === 'etf')
    .sort(
      (a, b) =>
        parseSafeDate(a.date, effectiveAsOfStr).getTime() -
        parseSafeDate(b.date, effectiveAsOfStr).getTime()
    );

  const hasETFs = etfTxs.length > 0;

  // Current ETF valuation & weighted yield
  let currentETFValuePLN = 0;
  let currentETFInvestedPLN = 0;
  let weightedYieldNumerator = 0;

  const tickerGroups = new Map<
    string,
    {
      ticker: string;
      name: string;
      currency: Currency;
      txs: Transaction[];
      currentValuePLN: number;
      investedPLN: number;
      yieldPercent: number;
      isCustomYield: boolean;
      allTimeRawDivPLN: number;
      periodRawDivPLN: number;
      currentYearYtdPLN: number;
    }
  >();

  etfTxs.forEach((tx) => {
    const res = calculateETFValues(tx, rates, fxConfig);
    const tickerKey = (tx.ticker || 'ETF').trim().toUpperCase();
    const { yieldPercent, isCustom } = getDividendYieldForTicker(
      tickerKey,
      customYields,
      fallbackYield
    );

    currentETFValuePLN += res.currentValuePLN;
    currentETFInvestedPLN += res.nominalInvestedPLN;
    weightedYieldNumerator += res.currentValuePLN * yieldPercent;

    const existing = tickerGroups.get(tickerKey);
    if (existing) {
      existing.txs.push(tx);
      existing.currentValuePLN += res.currentValuePLN;
      existing.investedPLN += res.nominalInvestedPLN;
    } else {
      tickerGroups.set(tickerKey, {
        ticker: tickerKey,
        name: tx.name || tickerKey,
        currency: tx.currency || 'USD',
        txs: [tx],
        currentValuePLN: res.currentValuePLN,
        investedPLN: res.nominalInvestedPLN,
        yieldPercent,
        isCustomYield: isCustom,
        allTimeRawDivPLN: 0,
        periodRawDivPLN: 0,
        currentYearYtdPLN: 0,
      });
    }
  });

  // Apply manual calibration offset proportionally if present
  const manualOffset = safeNum(fxConfig?.valuationOffsetPLN, 0);
  if (hasETFs && manualOffset !== 0 && currentETFValuePLN > 0) {
    const scale = Math.max(0, (currentETFValuePLN + manualOffset) / currentETFValuePLN);
    currentETFValuePLN = Math.max(0, currentETFValuePLN + manualOffset);
    weightedYieldNumerator *= scale;
    tickerGroups.forEach((g) => {
      g.currentValuePLN *= scale;
    });
  }

  const effectiveStartingCapitalPLN = hasETFs
    ? currentETFValuePLN
    : Math.max(0, safeNum(options?.fallbackStartingCapitalPLN, 0));

  const weightedDividendYieldPercent =
    currentETFValuePLN > 0
      ? weightedYieldNumerator / currentETFValuePLN
      : fallbackYield;
  const weightedYieldRate = weightedDividendYieldPercent / 100;

  // Determine available historical years
  const firstPurchaseDate = hasETFs
    ? parseSafeDate(etfTxs[0].date, effectiveAsOfStr)
    : new Date(currentYear, 0, 1);
  const firstYear = Math.min(currentYear, firstPurchaseDate.getFullYear());
  const availableYears: number[] = [];
  for (let y = firstYear; y <= currentYear; y++) {
    availableYears.push(y);
  }

  // Determine selected period window [periodStart, periodEnd]
  const periodPreset: DividendPeriodPreset = options?.periodPreset || 'ALL';
  const selectedYear =
    options?.selectedYear && availableYears.includes(options.selectedYear)
      ? options.selectedYear
      : currentYear;

  let periodStartDate: Date;
  let periodEndDate: Date = new Date(asOfDate);
  let periodLabel = 'Od początku inwestycji';

  if (periodPreset === 'YTD') {
    periodStartDate = new Date(currentYear, 0, 1);
    periodLabel = `Bieżący rok ${currentYear} (YTD)`;
  } else if (periodPreset === 'LAST_3M') {
    periodStartDate = new Date(asOfDate);
    periodStartDate.setMonth(periodStartDate.getMonth() - 3);
    periodLabel = 'Ostatnie 3 miesiące';
  } else if (periodPreset === 'LAST_6M') {
    periodStartDate = new Date(asOfDate);
    periodStartDate.setMonth(periodStartDate.getMonth() - 6);
    periodLabel = 'Ostatnie 6 miesięcy';
  } else if (periodPreset === 'LAST_12M') {
    periodStartDate = new Date(asOfDate);
    periodStartDate.setFullYear(periodStartDate.getFullYear() - 1);
    periodLabel = 'Ostatnie 12 miesięcy';
  } else if (periodPreset === 'YEAR') {
    periodStartDate = new Date(selectedYear, 0, 1);
    periodEndDate =
      selectedYear === currentYear
        ? new Date(asOfDate)
        : new Date(selectedYear, 11, 31, 23, 59, 59);
    periodLabel =
      selectedYear === currentYear
        ? `Rok ${selectedYear} (do dziś)`
        : `Cały rok ${selectedYear}`;
  } else if (periodPreset === 'CUSTOM') {
    const rawStart = parseSafeDate(
      options?.customStartDate,
      formatSafeISODate(firstPurchaseDate, effectiveAsOfStr)
    );
    const rawEnd = parseSafeDate(options?.customEndDate, effectiveAsOfStr);
    periodStartDate = rawStart.getTime() <= rawEnd.getTime() ? rawStart : rawEnd;
    periodEndDate = rawStart.getTime() <= rawEnd.getTime() ? rawEnd : rawStart;
    if (periodEndDate.getTime() > asOfDate.getTime()) {
      periodEndDate = new Date(asOfDate);
    }
    periodLabel = `Własny (${formatSafeISODate(periodStartDate)} – ${formatSafeISODate(periodEndDate)})`;
  } else {
    periodStartDate = new Date(firstPurchaseDate);
    periodLabel = 'Od początku inwestycji';
  }

  // Monthly historical simulation from firstPurchaseDate to asOfDate
  interface MonthlyBucket {
    year: number;
    monthIndex: number; // 0..11
    startDate: Date;
    endDate: Date;
    days: number;
    avgCapitalPLN: number;
    endCapitalPLN: number;
    rawDividendsPLN: number;
    compoundingGainPLN: number;
    totalDividendGainPLN: number;
  }

  const monthlyBuckets: MonthlyBucket[] = [];
  let runningCumRawDividends = 0;
  let runningCumDividendCapital = 0;

  if (hasETFs) {
    // Walk calendar months from firstPurchaseDate's month to asOfDate's month
    let cursorYear = firstPurchaseDate.getFullYear();
    let cursorMonth = firstPurchaseDate.getMonth();
    const endYear = asOfDate.getFullYear();
    const endMonth = asOfDate.getMonth();

    let prevTotalPortfolioEnd = 0;
    let guard = 0;

    while (
      (cursorYear < endYear || (cursorYear === endYear && cursorMonth <= endMonth)) &&
      guard < 600
    ) {
      guard++;
      const monthFirst = new Date(cursorYear, cursorMonth, 1);
      const monthLast = new Date(cursorYear, cursorMonth + 1, 0);
      const sliceStart =
        monthFirst.getTime() < firstPurchaseDate.getTime() ? firstPurchaseDate : monthFirst;
      const sliceEnd =
        monthLast.getTime() > asOfDate.getTime() ? asOfDate : monthLast;

      const sliceDays = Math.max(
        0,
        Math.round((sliceEnd.getTime() - sliceStart.getTime()) / (1000 * 60 * 60 * 24)) + 1
      );
      const daysInYr = daysInCalendarYear(cursorYear);

      let monthStartVal = 0;
      let monthEndVal = 0;
      let newDepositsInMonth = 0;
      let monthRawDividends = 0;

      // Overlap with selected period for per-ticker attribution
      const pOverlapStart = Math.max(sliceStart.getTime(), periodStartDate.getTime());
      const pOverlapEnd = Math.min(sliceEnd.getTime(), periodEndDate.getTime());
      const periodOverlapRatio =
        sliceDays > 0 && pOverlapEnd >= pOverlapStart
          ? Math.min(
              1,
              (Math.round((pOverlapEnd - pOverlapStart) / (1000 * 60 * 60 * 24)) + 1) / sliceDays
            )
          : 0;

      tickerGroups.forEach((group) => {
        const yRate = group.yieldPercent / 100;
        let groupRawDivThisMonth = 0;

        group.txs.forEach((tx) => {
          const buyDate = parseSafeDate(tx.date, effectiveAsOfStr);
          if (buyDate.getTime() > sliceEnd.getTime()) return;

          const lotStart = buyDate.getTime() > sliceStart.getTime() ? buyDate : sliceStart;
          const lotDays = Math.max(
            0,
            Math.round((sliceEnd.getTime() - lotStart.getTime()) / (1000 * 60 * 60 * 24)) + 1
          );
          if (lotDays <= 0) return;

          const valAtLotStart = estimateETFLotValueAtDatePLN(
            tx,
            lotStart,
            asOfDate,
            rates,
            fxConfig
          );
          const valAtSliceEnd = estimateETFLotValueAtDatePLN(
            tx,
            sliceEnd,
            asOfDate,
            rates,
            fxConfig
          );

          if (buyDate.getTime() >= sliceStart.getTime() && buyDate.getTime() <= sliceEnd.getTime()) {
            newDepositsInMonth += valAtLotStart;
          } else {
            monthStartVal += valAtLotStart;
          }
          monthEndVal += valAtSliceEnd;

          const avgLotVal = (valAtLotStart + valAtSliceEnd) / 2;
          const lotDiv = avgLotVal * yRate * (lotDays / daysInYr);
          groupRawDivThisMonth += lotDiv;
        });

        monthRawDividends += groupRawDivThisMonth;
        group.allTimeRawDivPLN += groupRawDivThisMonth;
        if (periodOverlapRatio > 0) {
          group.periodRawDivPLN += groupRawDivThisMonth * periodOverlapRatio;
        }
        if (cursorYear === currentYear) {
          group.currentYearYtdPLN += groupRawDivThisMonth;
        }
      });

      const avgMonthCapital =
        monthStartVal + newDepositsInMonth * 0.5 > 0
          ? (monthStartVal + newDepositsInMonth * 0.5 + monthEndVal) / 2
          : monthEndVal;

      // Implied total monthly return on existing capital (excluding fresh deposits)
      const baseForReturn = prevTotalPortfolioEnd > 0 ? prevTotalPortfolioEnd : monthStartVal;
      let impliedTotalReturn = 0;
      if (baseForReturn > 0) {
        const endExclDeposits = monthEndVal - newDepositsInMonth;
        impliedTotalReturn = (endExclDeposits - baseForReturn) / baseForReturn;
        impliedTotalReturn = Math.max(-0.25, Math.min(0.25, impliedTotalReturn));
      }

      const monthEffectiveYield = avgMonthCapital > 0 ? monthRawDividends / avgMonthCapital : 0;
      const impliedPriceReturn = impliedTotalReturn - monthEffectiveYield;

      // Price compounding earned on already-accumulated dividend pool
      const compoundingGain = runningCumDividendCapital * impliedPriceReturn;

      runningCumRawDividends += monthRawDividends;
      runningCumDividendCapital = Math.max(
        0,
        runningCumDividendCapital + monthRawDividends + compoundingGain
      );
      prevTotalPortfolioEnd = monthEndVal;

      monthlyBuckets.push({
        year: cursorYear,
        monthIndex: cursorMonth,
        startDate: sliceStart,
        endDate: sliceEnd,
        days: sliceDays,
        avgCapitalPLN: avgMonthCapital,
        endCapitalPLN: monthEndVal,
        rawDividendsPLN: monthRawDividends,
        compoundingGainPLN: compoundingGain,
        totalDividendGainPLN: monthRawDividends + compoundingGain,
      });

      cursorMonth += 1;
      if (cursorMonth > 11) {
        cursorMonth = 0;
        cursorYear += 1;
      }
    }
  }

  // Current year calendar progress & remaining year forecast (today -> Dec 31)
  const startOfCurrentYear = new Date(currentYear, 0, 1);
  const daysInYear = daysInCalendarYear(currentYear);
  const daysElapsed = Math.max(
    1,
    Math.min(
      daysInYear,
      Math.floor((asOfDate.getTime() - startOfCurrentYear.getTime()) / (1000 * 60 * 60 * 24)) + 1
    )
  );
  const daysRemaining = Math.max(0, daysInYear - daysElapsed);
  const remainingMonthsExact = (daysRemaining / daysInYear) * 12;

  const ytdBuckets = monthlyBuckets.filter((b) => b.year === currentYear);
  const ytdRawDividendsPLN = ytdBuckets.reduce((acc, b) => acc + b.rawDividendsPLN, 0);
  const ytdCompoundingGainPLN = ytdBuckets.reduce((acc, b) => acc + b.compoundingGainPLN, 0);
  const ytdTotalDividendGainPLN = ytdRawDividendsPLN + ytdCompoundingGainPLN;

  // Remaining-year simulation from TODAY to Dec 31 (both scenarios: without deposits & with deposits)
  const remNoDepSim = simulateDividendMonths({
    startTotalCapitalPLN: effectiveStartingCapitalPLN,
    startCumulativeRawDividendsPLN: runningCumRawDividends,
    startCumulativeDividendCapitalPLN: runningCumDividendCapital,
    startTotalContributedPLN: currentETFInvestedPLN || effectiveStartingCapitalPLN,
    monthsExact: remainingMonthsExact,
    monthlyDepositPLN: 0,
    annualTotalReturn,
    annualDividendYield: weightedYieldRate,
  });

  const remWithDepSim = simulateDividendMonths({
    startTotalCapitalPLN: effectiveStartingCapitalPLN,
    startCumulativeRawDividendsPLN: runningCumRawDividends,
    startCumulativeDividendCapitalPLN: runningCumDividendCapital,
    startTotalContributedPLN: currentETFInvestedPLN || effectiveStartingCapitalPLN,
    monthsExact: remainingMonthsExact,
    monthlyDepositPLN,
    annualTotalReturn,
    annualDividendYield: weightedYieldRate,
  });

  const currentYearForecast: CurrentYearDividendForecast = {
    year: currentYear,
    asOfDate: effectiveAsOfStr,
    daysElapsed,
    daysInYear,
    daysRemaining,
    progressPercent: (daysElapsed / daysInYear) * 100,
    ytdRawDividendsPLN,
    ytdCompoundingGainPLN,
    ytdTotalDividendGainPLN,
    remainingRawDividendsNoDepositsPLN: remNoDepSim.periodRawDividendsPLN,
    remainingTotalGainNoDepositsPLN: remNoDepSim.periodTotalDividendCapitalGainPLN,
    remainingRawDividendsWithDepositsPLN: remWithDepSim.periodRawDividendsPLN,
    remainingTotalGainWithDepositsPLN: remWithDepSim.periodTotalDividendCapitalGainPLN,
    fullYearRawNoDepositsPLN: ytdRawDividendsPLN + remNoDepSim.periodRawDividendsPLN,
    fullYearTotalGainNoDepositsPLN:
      ytdTotalDividendGainPLN + remNoDepSim.periodTotalDividendCapitalGainPLN,
    fullYearRawWithDepositsPLN: ytdRawDividendsPLN + remWithDepSim.periodRawDividendsPLN,
    fullYearTotalGainWithDepositsPLN:
      ytdTotalDividendGainPLN + remWithDepSim.periodTotalDividendCapitalGainPLN,
    monthlyAvgNoDepositsPLN: (ytdRawDividendsPLN + remNoDepSim.periodRawDividendsPLN) / 12,
    monthlyAvgWithDepositsPLN: (ytdRawDividendsPLN + remWithDepSim.periodRawDividendsPLN) / 12,
  };

  // Build Yearly Historical Breakdown
  const yearlyBreakdown: YearlyAccumulatedDividendRow[] = [];
  let runCumRaw = 0;
  let runCumCap = 0;

  availableYears.forEach((yr) => {
    const yrBuckets = monthlyBuckets.filter((b) => b.year === yr);
    const daysHeld = yrBuckets.reduce((acc, b) => acc + b.days, 0);
    const weightedAvgCap =
      daysHeld > 0
        ? yrBuckets.reduce((acc, b) => acc + b.avgCapitalPLN * b.days, 0) / daysHeld
        : 0;
    const endCap =
      yrBuckets.length > 0 ? yrBuckets[yrBuckets.length - 1].endCapitalPLN : 0;
    const rawDiv = yrBuckets.reduce((acc, b) => acc + b.rawDividendsPLN, 0);
    const compGain = yrBuckets.reduce((acc, b) => acc + b.compoundingGainPLN, 0);
    const totalGain = rawDiv + compGain;

    runCumRaw += rawDiv;
    runCumCap = Math.max(0, runCumCap + totalGain);

    const isCurr = yr === currentYear;
    const isPartial = isCurr || daysHeld < daysInCalendarYear(yr) - 5;

    yearlyBreakdown.push({
      year: yr,
      isCurrentYear: isCurr,
      isPartialYear: isPartial,
      daysHeld,
      avgCapitalPLN: weightedAvgCap,
      endCapitalPLN: isCurr && hasETFs ? currentETFValuePLN : endCap,
      rawDividendsAccruedPLN: rawDiv,
      compoundingOnPriorDividendsPLN: compGain,
      totalDividendCapitalGainPLN: totalGain,
      cumulativeRawDividendsPLN: runCumRaw,
      cumulativeDividendCapitalPLN: runCumCap,
      ...(isCurr
        ? {
            remainingYearNoDepositsPLN: remNoDepSim.periodRawDividendsPLN,
            remainingYearWithDepositsPLN: remWithDepSim.periodRawDividendsPLN,
            fullYearNoDepositsPLN: currentYearForecast.fullYearRawNoDepositsPLN,
            fullYearWithDepositsPLN: currentYearForecast.fullYearRawWithDepositsPLN,
          }
        : {}),
    });
  });

  // Build Period Summary for chosen preset/year
  let periodRawDiv = 0;
  let periodCompGain = 0;
  let periodDaysWeightedCap = 0;
  let periodTotalDays = 0;

  monthlyBuckets.forEach((b) => {
    const oStart = Math.max(b.startDate.getTime(), periodStartDate.getTime());
    const oEnd = Math.min(b.endDate.getTime(), periodEndDate.getTime());
    if (oEnd < oStart || b.days <= 0) return;

    const overlapDays = Math.min(
      b.days,
      Math.round((oEnd - oStart) / (1000 * 60 * 60 * 24)) + 1
    );
    const ratio = overlapDays / b.days;

    periodRawDiv += b.rawDividendsPLN * ratio;
    periodCompGain += b.compoundingGainPLN * ratio;
    periodDaysWeightedCap += b.avgCapitalPLN * overlapDays;
    periodTotalDays += overlapDays;
  });

  const periodAvgCap = periodTotalDays > 0 ? periodDaysWeightedCap / periodTotalDays : effectiveStartingCapitalPLN;
  const periodMonthsSpan = Math.max(1 / 30, periodTotalDays / 30.4375);
  const periodTotalGain = periodRawDiv + periodCompGain;
  const periodEffectiveAnnualizedYield =
    periodAvgCap > 0 && periodTotalDays > 0
      ? (periodRawDiv / periodAvgCap) * (365.25 / periodTotalDays) * 100
      : weightedDividendYieldPercent;

  const periodSummary: PeriodDividendSummary = {
    preset: periodPreset,
    label: periodLabel,
    startDate: formatSafeISODate(periodStartDate, effectiveAsOfStr),
    endDate: formatSafeISODate(periodEndDate, effectiveAsOfStr),
    daysInPeriod: periodTotalDays,
    avgCapitalPLN: periodAvgCap,
    rawDividendsAccruedPLN: periodRawDiv,
    compoundingOnPriorDividendsPLN: periodCompGain,
    totalDividendCapitalGainPLN: periodTotalGain,
    monthlyEquivalentPLN: periodTotalDays > 0 ? periodTotalGain / periodMonthsSpan : 0,
    effectiveAnnualizedYieldPercent: periodEffectiveAnnualizedYield,
  };

  // Per-ticker breakdown with current-year remaining estimate
  const perTickerBreakdown: TickerDividendBreakdown[] = Array.from(tickerGroups.values())
    .map((g) => {
      const remTickerSim = simulateDividendMonths({
        startTotalCapitalPLN: g.currentValuePLN,
        startCumulativeRawDividendsPLN: g.allTimeRawDivPLN,
        startCumulativeDividendCapitalPLN: g.allTimeRawDivPLN,
        startTotalContributedPLN: g.investedPLN,
        monthsExact: remainingMonthsExact,
        monthlyDepositPLN: 0,
        annualTotalReturn,
        annualDividendYield: g.yieldPercent / 100,
      });
      return {
        ticker: g.ticker,
        name: g.name,
        currency: g.currency,
        currentValuePLN: g.currentValuePLN,
        investedPLN: g.investedPLN,
        yieldPercent: g.yieldPercent,
        isCustomYield: g.isCustomYield,
        accumulatedDividendsAllTimePLN: g.allTimeRawDivPLN,
        accumulatedDividendsPeriodPLN: g.periodRawDivPLN,
        currentYearYtdPLN: g.currentYearYtdPLN,
        currentYearRemainingPLN: remTickerSim.periodRawDividendsPLN,
        currentYearFullEstimatedPLN: g.currentYearYtdPLN + remTickerSim.periodRawDividendsPLN,
      };
    })
    .sort((a, b) => b.currentValuePLN - a.currentValuePLN);

  // Multi-Year Future Projections (starting seamlessly from Dec 31 of currentYear!)
  const futureProjections: FutureDividendProjectionYear[] = [];

  let withCap = remWithDepSim.endTotalCapitalPLN;
  let withCumRaw = remWithDepSim.endCumulativeRawDividendsPLN;
  let withCumDivCap = remWithDepSim.endCumulativeDividendCapitalPLN;
  let withContrib = remWithDepSim.endTotalContributedPLN;

  let noCap = remNoDepSim.endTotalCapitalPLN;
  let noCumRaw = remNoDepSim.endCumulativeRawDividendsPLN;
  let noCumDivCap = remNoDepSim.endCumulativeDividendCapitalPLN;
  let noContrib = remNoDepSim.endTotalContributedPLN;

  for (let offset = 1; offset <= horizonYears; offset++) {
    const stepWith = simulateDividendMonths({
      startTotalCapitalPLN: withCap,
      startCumulativeRawDividendsPLN: withCumRaw,
      startCumulativeDividendCapitalPLN: withCumDivCap,
      startTotalContributedPLN: withContrib,
      monthsExact: 12,
      monthlyDepositPLN,
      annualTotalReturn,
      annualDividendYield: weightedYieldRate,
    });

    const stepNo = simulateDividendMonths({
      startTotalCapitalPLN: noCap,
      startCumulativeRawDividendsPLN: noCumRaw,
      startCumulativeDividendCapitalPLN: noCumDivCap,
      startTotalContributedPLN: noContrib,
      monthsExact: 12,
      monthlyDepositPLN: 0,
      annualTotalReturn,
      annualDividendYield: weightedYieldRate,
    });

    withCap = stepWith.endTotalCapitalPLN;
    withCumRaw = stepWith.endCumulativeRawDividendsPLN;
    withCumDivCap = stepWith.endCumulativeDividendCapitalPLN;
    withContrib = stepWith.endTotalContributedPLN;

    noCap = stepNo.endTotalCapitalPLN;
    noCumRaw = stepNo.endCumulativeRawDividendsPLN;
    noCumDivCap = stepNo.endCumulativeDividendCapitalPLN;
    noContrib = stepNo.endTotalContributedPLN;

    futureProjections.push({
      calendarYear: currentYear + offset,
      yearOffset: offset,
      withDeposits: {
        totalCapitalPLN: withCap,
        totalContributedPLN: withContrib,
        annualRawDividendPLN: stepWith.periodRawDividendsPLN,
        monthlyRawDividendPLN: stepWith.periodRawDividendsPLN / 12,
        annualDividendCapitalGainPLN: stepWith.periodTotalDividendCapitalGainPLN,
        cumulativeRawDividendsPLN: withCumRaw,
        cumulativeDividendCapitalPLN: withCumDivCap,
        dividendShareOfPortfolioPercent:
          withCap > 0 ? (withCumDivCap / withCap) * 100 : 0,
      },
      withoutDeposits: {
        totalCapitalPLN: noCap,
        totalContributedPLN: noContrib,
        annualRawDividendPLN: stepNo.periodRawDividendsPLN,
        monthlyRawDividendPLN: stepNo.periodRawDividendsPLN / 12,
        annualDividendCapitalGainPLN: stepNo.periodTotalDividendCapitalGainPLN,
        cumulativeRawDividendsPLN: noCumRaw,
        cumulativeDividendCapitalPLN: noCumDivCap,
        dividendShareOfPortfolioPercent:
          noCap > 0 ? (noCumDivCap / noCap) * 100 : 0,
      },
      advantageAnnualDividendPLN:
        stepWith.periodRawDividendsPLN - stepNo.periodRawDividendsPLN,
      advantageCumulativeDividendCapitalPLN: withCumDivCap - noCumDivCap,
      advantageTotalCapitalPLN: withCap - noCap,
    });
  }

  // Build 12-month Jan-Dec breakdown for current calendar year (past YTD + remaining forecast to Dec 31)
  const PL_MONTH_SHORT = [
    'Sty', 'Lut', 'Mar', 'Kwi', 'Maj', 'Cze',
    'Lip', 'Sie', 'Wrz', 'Paź', 'Lis', 'Gru',
  ];
  const currentMonthIdx = asOfDate.getMonth();
  const currentYearMonthlyBreakdown: CurrentYearMonthlyDividendPoint[] = [];

  let mNoCap = effectiveStartingCapitalPLN;
  let mNoCumRaw = runningCumRawDividends;
  let mNoCumDivCap = runningCumDividendCapital;
  let mNoContrib = currentETFInvestedPLN || effectiveStartingCapitalPLN;

  let mWithCap = effectiveStartingCapitalPLN;
  let mWithCumRaw = runningCumRawDividends;
  let mWithCumDivCap = runningCumDividendCapital;
  let mWithContrib = currentETFInvestedPLN || effectiveStartingCapitalPLN;

  let cumYearNo = 0;
  let cumYearWith = 0;

  for (let mIdx = 0; mIdx < 12; mIdx++) {
    const pastBucket = ytdBuckets.find((b) => b.monthIndex === mIdx);
    const pastDiv = pastBucket ? pastBucket.rawDividendsPLN : 0;

    if (mIdx < currentMonthIdx) {
      cumYearNo += pastDiv;
      cumYearWith += pastDiv;
      currentYearMonthlyBreakdown.push({
        monthIndex: mIdx,
        label: PL_MONTH_SHORT[mIdx],
        status: 'past',
        dividendsNoDepositsPLN: pastDiv,
        dividendsWithDepositsPLN: pastDiv,
        cumulativeNoDepositsPLN: cumYearNo,
        cumulativeWithDepositsPLN: cumYearWith,
      });
    } else if (mIdx === currentMonthIdx) {
      const daysInThisMonth = new Date(currentYear, mIdx + 1, 0).getDate();
      const remDaysThisMonth = Math.max(0, daysInThisMonth - asOfDate.getDate());
      const remFrac = remDaysThisMonth / daysInThisMonth;

      const stepNo = simulateDividendMonths({
        startTotalCapitalPLN: mNoCap,
        startCumulativeRawDividendsPLN: mNoCumRaw,
        startCumulativeDividendCapitalPLN: mNoCumDivCap,
        startTotalContributedPLN: mNoContrib,
        monthsExact: remFrac,
        monthlyDepositPLN: 0,
        annualTotalReturn,
        annualDividendYield: weightedYieldRate,
      });
      const stepWith = simulateDividendMonths({
        startTotalCapitalPLN: mWithCap,
        startCumulativeRawDividendsPLN: mWithCumRaw,
        startCumulativeDividendCapitalPLN: mWithCumDivCap,
        startTotalContributedPLN: mWithContrib,
        monthsExact: remFrac,
        monthlyDepositPLN,
        annualTotalReturn,
        annualDividendYield: weightedYieldRate,
      });

      mNoCap = stepNo.endTotalCapitalPLN;
      mNoCumRaw = stepNo.endCumulativeRawDividendsPLN;
      mNoCumDivCap = stepNo.endCumulativeDividendCapitalPLN;
      mNoContrib = stepNo.endTotalContributedPLN;

      mWithCap = stepWith.endTotalCapitalPLN;
      mWithCumRaw = stepWith.endCumulativeRawDividendsPLN;
      mWithCumDivCap = stepWith.endCumulativeDividendCapitalPLN;
      mWithContrib = stepWith.endTotalContributedPLN;

      const totalThisMonthNo = pastDiv + stepNo.periodRawDividendsPLN;
      const totalThisMonthWith = pastDiv + stepWith.periodRawDividendsPLN;
      cumYearNo += totalThisMonthNo;
      cumYearWith += totalThisMonthWith;

      currentYearMonthlyBreakdown.push({
        monthIndex: mIdx,
        label: PL_MONTH_SHORT[mIdx],
        status: 'current',
        dividendsNoDepositsPLN: totalThisMonthNo,
        dividendsWithDepositsPLN: totalThisMonthWith,
        cumulativeNoDepositsPLN: cumYearNo,
        cumulativeWithDepositsPLN: cumYearWith,
      });
    } else {
      const stepNo = simulateDividendMonths({
        startTotalCapitalPLN: mNoCap,
        startCumulativeRawDividendsPLN: mNoCumRaw,
        startCumulativeDividendCapitalPLN: mNoCumDivCap,
        startTotalContributedPLN: mNoContrib,
        monthsExact: 1,
        monthlyDepositPLN: 0,
        annualTotalReturn,
        annualDividendYield: weightedYieldRate,
      });
      const stepWith = simulateDividendMonths({
        startTotalCapitalPLN: mWithCap,
        startCumulativeRawDividendsPLN: mWithCumRaw,
        startCumulativeDividendCapitalPLN: mWithCumDivCap,
        startTotalContributedPLN: mWithContrib,
        monthsExact: 1,
        monthlyDepositPLN,
        annualTotalReturn,
        annualDividendYield: weightedYieldRate,
      });

      mNoCap = stepNo.endTotalCapitalPLN;
      mNoCumRaw = stepNo.endCumulativeRawDividendsPLN;
      mNoCumDivCap = stepNo.endCumulativeDividendCapitalPLN;
      mNoContrib = stepNo.endTotalContributedPLN;

      mWithCap = stepWith.endTotalCapitalPLN;
      mWithCumRaw = stepWith.endCumulativeRawDividendsPLN;
      mWithCumDivCap = stepWith.endCumulativeDividendCapitalPLN;
      mWithContrib = stepWith.endTotalContributedPLN;

      cumYearNo += stepNo.periodRawDividendsPLN;
      cumYearWith += stepWith.periodRawDividendsPLN;

      currentYearMonthlyBreakdown.push({
        monthIndex: mIdx,
        label: PL_MONTH_SHORT[mIdx],
        status: 'forecast',
        dividendsNoDepositsPLN: stepNo.periodRawDividendsPLN,
        dividendsWithDepositsPLN: stepWith.periodRawDividendsPLN,
        cumulativeNoDepositsPLN: cumYearNo,
        cumulativeWithDepositsPLN: cumYearWith,
      });
    }
  }

  return {
    hasETFs,
    asOfDate: effectiveAsOfStr,
    currentYear,
    currentETFValuePLN,
    currentETFInvestedPLN,
    weightedDividendYieldPercent,
    annualTotalReturnPercent,
    monthlyDepositPLN,
    horizonYears,
    availableYears,
    allTimeRawDividendsPLN: runningCumRawDividends,
    allTimeCompoundingGainPLN: Math.max(0, runningCumDividendCapital - runningCumRawDividends),
    allTimeTotalDividendCapitalPLN: runningCumDividendCapital,
    dividendShareOfCurrentETFPercent:
      currentETFValuePLN > 0 ? (runningCumDividendCapital / currentETFValuePLN) * 100 : 0,
    periodSummary,
    currentYearForecast,
    currentYearMonthlyBreakdown,
    yearlyBreakdown,
    perTickerBreakdown,
    futureProjections,
  };
}

// ============================================================================
// DETAILED MULTI-PURCHASE ETF PRICE BREAKDOWN & HIGHEST-BUY TARGET SCENARIO
// ============================================================================

export interface GroupedETFLotDetail {
  tx: Transaction;
  date: string;
  quantity: number;
  purchasePrice: number;
  exchangeRateAtPurchase: number;
  investedPLN: number;
  currentValuePLN: number;
  profitNetPLN: number;
  profitPercent: number;
  diffVsAvgPricePercent: number;
  valueAtMaxBuyPLN: number;
  isMinPrice: boolean;
  isMaxPrice: boolean;
}

export interface GroupedETFBreakdown {
  ticker: string;
  name: string;
  currency: Currency;
  exchange: string;
  exchangeRate: number;
  fxFeePercent: number;
  purchaseCount: number;
  totalUnits: number;
  totalInvestedPLN: number;
  totalInvestedInCurrency: number;
  currentPrice: number;
  currentPricePLN: number;
  currentValuePLN: number;
  currentProfitGrossPLN: number;
  currentProfitNetPLN: number;
  currentProfitPercent: number;
  minBuyPrice: number;
  minBuyPricePLN: number;
  minBuyDate: string;
  maxBuyPrice: number;
  maxBuyPricePLN: number;
  maxBuyDate: string;
  avgBuyPrice: number;
  avgBuyPricePLN: number;
  currentVsAvgPricePercent: number;
  // Scenario: portfolio value if ETF reaches highest purchase price (maxBuyPrice) with our weighted avg buy price
  valueAtMaxBuyPriceInCurrency: number;
  valueAtMaxBuyPricePLN: number;
  profitAtMaxBuyVsInvestedPLN: number;
  profitAtMaxBuyVsInvestedPercent: number;
  gainFromAvgToMaxPricePercent: number;
  deltaFromCurrentToMaxBuyPLN: number;
  deltaFromCurrentToMaxBuyPercent: number;
  isCurrentAboveMaxBuy: boolean;
  lots: GroupedETFLotDetail[];
}

export function calculateGroupedETFStats(
  transactions: Transaction[],
  rates: CurrencyRates,
  fxConfig?: FXValuationConfig
): GroupedETFBreakdown[] {
  const etfTxs = transactions.filter((t) => t.type === 'etf');
  if (etfTxs.length === 0) return [];

  const groupsMap = new Map<string, Transaction[]>();
  etfTxs.forEach((tx) => {
    const key = (tx.ticker || 'ETF').trim().toUpperCase();
    const list = groupsMap.get(key);
    if (list) list.push(tx);
    else groupsMap.set(key, [tx]);
  });

  const results: GroupedETFBreakdown[] = [];

  groupsMap.forEach((txList, tickerKey) => {
    const sorted = [...txList].sort(
      (a, b) => parseSafeDate(b.date).getTime() - parseSafeDate(a.date).getTime()
    );
    const refTx = sorted[0];
    const currency: Currency = refTx.currency || 'USD';
    const exchange = refTx.etfDetails?.exchange || 'Giełda';
    const exchangeRate = safeNum(rates[currency], 1.0) || 1.0;
    const fxFeePercent =
      currency !== 'PLN' ? Math.max(0, Math.min(20, safeNum(fxConfig?.fxFeePercent, 0))) : 0;
    const fxNetFactor = 1 - fxFeePercent / 100;

    let totalUnits = 0;
    let totalInvestedPLN = 0;
    let totalInvestedInCurrency = 0;
    let currentValuePLN = 0;
    let currentProfitNetPLN = 0;

    let minBuyPrice = Infinity;
    let minBuyDate = refTx.date;
    let maxBuyPrice = -Infinity;
    let maxBuyDate = refTx.date;

    const perLotCalc = sorted.map((tx) => {
      const calc = calculateETFValues(tx, rates, fxConfig);
      const qty = Math.max(0, safeNum(tx.quantity, 0));
      const buyPrice = Math.max(0, safeNum(tx.purchasePrice, 0));

      totalUnits += qty;
      totalInvestedPLN += calc.nominalInvestedPLN;
      totalInvestedInCurrency += qty * buyPrice;
      currentValuePLN += calc.currentValuePLN;
      currentProfitNetPLN += calc.profitNetPLN;

      if (buyPrice < minBuyPrice) {
        minBuyPrice = buyPrice;
        minBuyDate = tx.date;
      }
      if (buyPrice > maxBuyPrice) {
        maxBuyPrice = buyPrice;
        maxBuyDate = tx.date;
      }

      return { tx, calc, qty, buyPrice };
    });

    if (!Number.isFinite(minBuyPrice)) minBuyPrice = 0;
    if (!Number.isFinite(maxBuyPrice)) maxBuyPrice = 0;

    const currentPrice = Math.max(
      0,
      safeNum(refTx.etfDetails?.currentPrice, safeNum(refTx.purchasePrice, 0))
    );
    const currentPricePLN = currentPrice * exchangeRate * fxNetFactor;
    const avgBuyPrice = totalUnits > 0 ? totalInvestedInCurrency / totalUnits : 0;
    const avgBuyPricePLN = totalUnits > 0 ? totalInvestedPLN / totalUnits : 0;
    const minBuyPricePLN = minBuyPrice * exchangeRate * fxNetFactor;
    const maxBuyPricePLN = maxBuyPrice * exchangeRate * fxNetFactor;

    const currentProfitGrossPLN = currentValuePLN - totalInvestedPLN;
    const currentProfitPercent =
      totalInvestedPLN > 0 ? (currentProfitGrossPLN / totalInvestedPLN) * 100 : 0;
    const currentVsAvgPricePercent =
      avgBuyPrice > 0 ? ((currentPrice - avgBuyPrice) / avgBuyPrice) * 100 : 0;

    // Target scenario: all units valued at the highest purchase price (maxBuyPrice)
    const valueAtMaxBuyPriceInCurrency = totalUnits * maxBuyPrice;
    const valueAtMaxBuyPricePLN = valueAtMaxBuyPriceInCurrency * exchangeRate * fxNetFactor;
    const profitAtMaxBuyVsInvestedPLN = valueAtMaxBuyPricePLN - totalInvestedPLN;
    const profitAtMaxBuyVsInvestedPercent =
      totalInvestedPLN > 0 ? (profitAtMaxBuyVsInvestedPLN / totalInvestedPLN) * 100 : 0;
    const gainFromAvgToMaxPricePercent =
      avgBuyPrice > 0 ? ((maxBuyPrice - avgBuyPrice) / avgBuyPrice) * 100 : 0;
    const deltaFromCurrentToMaxBuyPLN = valueAtMaxBuyPricePLN - currentValuePLN;
    const deltaFromCurrentToMaxBuyPercent =
      currentPrice > 0 ? ((maxBuyPrice - currentPrice) / currentPrice) * 100 : 0;
    const isCurrentAboveMaxBuy = currentPrice >= maxBuyPrice - 1e-6;

    const lots: GroupedETFLotDetail[] = perLotCalc.map(({ tx, calc, qty, buyPrice }) => ({
      tx,
      date: tx.date,
      quantity: qty,
      purchasePrice: buyPrice,
      exchangeRateAtPurchase: safeNum(tx.exchangeRateAtPurchase, exchangeRate) || exchangeRate,
      investedPLN: calc.nominalInvestedPLN,
      currentValuePLN: calc.currentValuePLN,
      profitNetPLN: calc.profitNetPLN,
      profitPercent: calc.profitPercent,
      diffVsAvgPricePercent: avgBuyPrice > 0 ? ((buyPrice - avgBuyPrice) / avgBuyPrice) * 100 : 0,
      valueAtMaxBuyPLN: qty * maxBuyPrice * exchangeRate * fxNetFactor,
      isMinPrice: sorted.length > 1 && Math.abs(buyPrice - minBuyPrice) < 1e-6,
      isMaxPrice: sorted.length > 1 && Math.abs(buyPrice - maxBuyPrice) < 1e-6,
    }));

    results.push({
      ticker: tickerKey,
      name: refTx.name || tickerKey,
      currency,
      exchange,
      exchangeRate,
      fxFeePercent,
      purchaseCount: sorted.length,
      totalUnits,
      totalInvestedPLN,
      totalInvestedInCurrency,
      currentPrice,
      currentPricePLN,
      currentValuePLN,
      currentProfitGrossPLN,
      currentProfitNetPLN,
      currentProfitPercent,
      minBuyPrice,
      minBuyPricePLN,
      minBuyDate,
      maxBuyPrice,
      maxBuyPricePLN,
      maxBuyDate,
      avgBuyPrice,
      avgBuyPricePLN,
      currentVsAvgPricePercent,
      valueAtMaxBuyPriceInCurrency,
      valueAtMaxBuyPricePLN,
      profitAtMaxBuyVsInvestedPLN,
      profitAtMaxBuyVsInvestedPercent,
      gainFromAvgToMaxPricePercent,
      deltaFromCurrentToMaxBuyPLN,
      deltaFromCurrentToMaxBuyPercent,
      isCurrentAboveMaxBuy,
      lots,
    });
  });

  return results.sort((a, b) => b.currentValuePLN - a.currentValuePLN);
}

// ============================================================================
// ETF ADDITIONAL DEPOSIT ("WHAT-IF" DCA) SIMULATOR TO HIGHEST BUY PRICE
// ============================================================================

export interface ETFDepositSimulationInput {
  totalUnits: number;
  totalInvestedPLN: number;
  avgBuyPrice: number;
  currentPrice: number;
  maxBuyPrice: number;
  exchangeRate: number;
  fxFeePercent: number;
  currentValuePLN: number;
  depositPLN: number;
  customBuyPrice?: number;
}

export interface ETFDepositSimulationResult {
  depositPLN: number;
  assumedBuyPrice: number;
  addedUnits: number;
  newTotalUnits: number;
  newTotalInvestedPLN: number;
  newAvgBuyPrice: number;
  avgBuyPriceChange: number;
  avgBuyPriceChangePercent: number;
  targetMaxPrice: number;
  newCurrentValuePLN: number;
  oldValueAtMaxPLN: number;
  newValueAtMaxPLN: number;
  newValueAtMaxInCurrency: number;
  newProfitAtMaxPLN: number;
  newProfitAtMaxPercent: number;
  newGainFromAvgToMaxPercent: number;
  depositValueAtMaxPLN: number;
  depositProfitAtMaxPLN: number;
  depositProfitAtMaxPercent: number;
  additionalGainAtMaxVsNoDepositPLN: number;
}

export function simulateETFDepositToMaxBuy(
  input: ETFDepositSimulationInput
): ETFDepositSimulationResult {
  const totalUnits = Math.max(0, safeNum(input.totalUnits, 0));
  const totalInvestedPLN = Math.max(0, safeNum(input.totalInvestedPLN, 0));
  const avgBuyPrice = Math.max(0, safeNum(input.avgBuyPrice, 0));
  const currentPrice = Math.max(0, safeNum(input.currentPrice, 0));
  const maxBuyPrice = Math.max(0, safeNum(input.maxBuyPrice, 0));
  const exchangeRate = safeNum(input.exchangeRate, 1) || 1;
  const fxFeePercent = Math.max(0, Math.min(20, safeNum(input.fxFeePercent, 0)));
  const fxNetFactor = 1 - fxFeePercent / 100;
  const currentValuePLN = Math.max(0, safeNum(input.currentValuePLN, 0));
  const depositPLN = Math.max(0, safeNum(input.depositPLN, 0));

  const customPrice = safeNum(input.customBuyPrice, 0);
  const assumedBuyPrice =
    customPrice > 0 ? customPrice : currentPrice > 0 ? currentPrice : avgBuyPrice;

  const addedUnits =
    depositPLN > 0 && assumedBuyPrice > 0 && exchangeRate > 0
      ? (depositPLN * fxNetFactor) / (assumedBuyPrice * exchangeRate)
      : 0;

  const newTotalUnits = totalUnits + addedUnits;
  const newTotalInvestedPLN = totalInvestedPLN + depositPLN;

  const newAvgBuyPrice =
    newTotalUnits > 0
      ? (totalUnits * avgBuyPrice + addedUnits * assumedBuyPrice) / newTotalUnits
      : avgBuyPrice;

  const avgBuyPriceChange = newAvgBuyPrice - avgBuyPrice;
  const avgBuyPriceChangePercent =
    avgBuyPrice > 0 ? (avgBuyPriceChange / avgBuyPrice) * 100 : 0;

  const targetMaxPrice = Math.max(maxBuyPrice, assumedBuyPrice);

  const oldValueAtMaxPLN = totalUnits * maxBuyPrice * exchangeRate * fxNetFactor;
  const newCurrentValuePLN =
    currentValuePLN + addedUnits * currentPrice * exchangeRate * fxNetFactor;

  const newValueAtMaxInCurrency = newTotalUnits * targetMaxPrice;
  const newValueAtMaxPLN = newValueAtMaxInCurrency * exchangeRate * fxNetFactor;

  const newProfitAtMaxPLN = newValueAtMaxPLN - newTotalInvestedPLN;
  const newProfitAtMaxPercent =
    newTotalInvestedPLN > 0 ? (newProfitAtMaxPLN / newTotalInvestedPLN) * 100 : 0;

  const newGainFromAvgToMaxPercent =
    newAvgBuyPrice > 0 ? ((targetMaxPrice - newAvgBuyPrice) / newAvgBuyPrice) * 100 : 0;

  const depositValueAtMaxPLN = addedUnits * targetMaxPrice * exchangeRate * fxNetFactor;
  const depositProfitAtMaxPLN = depositValueAtMaxPLN - depositPLN;
  const depositProfitAtMaxPercent =
    depositPLN > 0 ? (depositProfitAtMaxPLN / depositPLN) * 100 : 0;

  const additionalGainAtMaxVsNoDepositPLN = newValueAtMaxPLN - oldValueAtMaxPLN;

  return {
    depositPLN,
    assumedBuyPrice,
    addedUnits,
    newTotalUnits,
    newTotalInvestedPLN,
    newAvgBuyPrice,
    avgBuyPriceChange,
    avgBuyPriceChangePercent,
    targetMaxPrice,
    newCurrentValuePLN,
    oldValueAtMaxPLN,
    newValueAtMaxPLN,
    newValueAtMaxInCurrency,
    newProfitAtMaxPLN,
    newProfitAtMaxPercent,
    newGainFromAvgToMaxPercent,
    depositValueAtMaxPLN,
    depositProfitAtMaxPLN,
    depositProfitAtMaxPercent,
    additionalGainAtMaxVsNoDepositPLN,
  };
}

// ============================================================================
// PPK (PRACOWNICZE PLANY KAPITAŁOWE) CALCULATION & FORECAST ENGINE
// ============================================================================

export interface PPKProjectionPoint {
  years: number;
  projectedValuePLN: number;
  projectedEmployeePLN: number;
  projectedEmployerPLN: number;
  projectedStatePLN: number;
  projectedFundProfitPLN: number;
}

export interface PPKCalculationSummary {
  currentValuePLN: number;
  employeeContributionsPLN: number;
  employerContributionsPLN: number;
  stateSubsidiesPLN: number;
  totalContributionsPLN: number;
  freeMoneyReceivedPLN: number; // employer + state
  fundProfitPLN: number;
  fundProfitPercent: number;
  totalGainOverEmployeePLN: number; // currentValue - employeeContributions
  personalReturnPercent: number; // how much employee's own zloty multiplied
  hasComponentBreakdown: boolean;
  // Share percentages of current value / contributions
  employeeSharePercent: number;
  employerSharePercent: number;
  stateSharePercent: number;
  fundProfitSharePercent: number;
  // Monthly salary contribution breakdown
  grossSalaryPLN: number;
  employeeRatePercent: number;
  employerRatePercent: number;
  pitRatePercent: 12 | 32;
  monthlyEmployeePLN: number;
  monthlyEmployerPLN: number;
  monthlyPitOnEmployerPLN: number;
  monthlyNetSalaryCostPLN: number; // real drop in take-home pay
  monthlyTotalAddedToPPKPLN: number;
  monthlyInstantGainPLN: number;
  monthlyInstantBonusPercent: number;
  // Early withdrawal (zwrot przed 60 r.ż. wg Ustawy o PPK)
  stateForfeitedPLN: number; // 100% wartości jednostek za dopłaty państwa -> Fundusz Pracy
  employerToZusPLN: number; // 30% wartości jednostek za wpłaty pracodawcy -> ZUS
  belkaTaxPLN: number; // 19% zysku od zachowanej części (100% pracownik + 70% pracodawca)
  earlyWithdrawalNetPLN: number; // realna kwota na rękę przy wypłacie przed 60 r.ż.
  earlyWithdrawalLossVsGrossPLN: number;
  earlyWithdrawalProfitVsEmployeeCostPLN: number;
  // Multi-year forecast
  expectedReturnPercent: number;
  projections: PPKProjectionPoint[];
}

export function calculatePPKStats(ppk?: Partial<PPKData>): PPKCalculationSummary {
  const currentValuePLN = Math.max(0, safeNum(ppk?.currentValuePLN, 0));
  const employeeContributionsPLN = Math.max(0, safeNum(ppk?.employeeContributionsPLN, 0));
  const employerContributionsPLN = Math.max(0, safeNum(ppk?.employerContributionsPLN, 0));
  const stateSubsidiesPLN = Math.max(0, safeNum(ppk?.stateSubsidiesPLN, 0));

  const totalContributionsPLN =
    employeeContributionsPLN + employerContributionsPLN + stateSubsidiesPLN;
  const hasComponentBreakdown = totalContributionsPLN > 0;
  const freeMoneyReceivedPLN = employerContributionsPLN + stateSubsidiesPLN;

  // If user entered only total balance without breakdown, fund profit is 0 until breakdown is known
  const fundProfitPLN = hasComponentBreakdown ? currentValuePLN - totalContributionsPLN : 0;
  const fundProfitPercent =
    totalContributionsPLN > 0 ? (fundProfitPLN / totalContributionsPLN) * 100 : 0;

  const totalGainOverEmployeePLN = hasComponentBreakdown
    ? currentValuePLN - employeeContributionsPLN
    : 0;
  const personalReturnPercent =
    employeeContributionsPLN > 0
      ? (totalGainOverEmployeePLN / employeeContributionsPLN) * 100
      : 0;

  // Share percentages
  const baseForShare =
    currentValuePLN > 0
      ? Math.max(currentValuePLN, totalContributionsPLN)
      : totalContributionsPLN > 0
        ? totalContributionsPLN
        : 1;
  const employeeSharePercent = hasComponentBreakdown
    ? Math.max(0, (employeeContributionsPLN / baseForShare) * 100)
    : 100;
  const employerSharePercent = hasComponentBreakdown
    ? Math.max(0, (employerContributionsPLN / baseForShare) * 100)
    : 0;
  const stateSharePercent = hasComponentBreakdown
    ? Math.max(0, (stateSubsidiesPLN / baseForShare) * 100)
    : 0;
  const fundProfitSharePercent =
    hasComponentBreakdown && fundProfitPLN > 0
      ? Math.max(0, (fundProfitPLN / baseForShare) * 100)
      : 0;

  // Monthly salary math
  const grossSalaryPLN = Math.max(0, safeNum(ppk?.grossSalaryPLN, 7000));
  const employeeRatePercent = Math.max(0.5, Math.min(4.0, safeNum(ppk?.employeeRatePercent, 2.0)));
  const employerRatePercent = Math.max(1.5, Math.min(4.0, safeNum(ppk?.employerRatePercent, 1.5)));
  const pitRatePercent: 12 | 32 = ppk?.pitRatePercent === 32 ? 32 : 12;

  const monthlyEmployeePLN = Number(((grossSalaryPLN * employeeRatePercent) / 100).toFixed(2));
  const monthlyEmployerPLN = Number(((grossSalaryPLN * employerRatePercent) / 100).toFixed(2));
  const monthlyPitOnEmployerPLN = Number(((monthlyEmployerPLN * pitRatePercent) / 100).toFixed(2));
  const monthlyNetSalaryCostPLN = Number((monthlyEmployeePLN + monthlyPitOnEmployerPLN).toFixed(2));
  const monthlyTotalAddedToPPKPLN = Number((monthlyEmployeePLN + monthlyEmployerPLN).toFixed(2));
  const monthlyInstantGainPLN = Number((monthlyTotalAddedToPPKPLN - monthlyNetSalaryCostPLN).toFixed(2));
  const monthlyInstantBonusPercent =
    monthlyNetSalaryCostPLN > 0 ? (monthlyInstantGainPLN / monthlyNetSalaryCostPLN) * 100 : 0;

  // Early withdrawal rules under Polish PPK Act (Art. 105):
  // - 100% of units bought with state subsidies go back to Labor Fund
  // - 30% of units bought with employer contributions go to ZUS subaccount
  // - 19% Belka tax applies only on capital gains of the remaining part (100% employee + 70% employer)
  let stateForfeitedPLN = 0;
  let employerToZusPLN = 0;
  let belkaTaxPLN = 0;
  let earlyWithdrawalNetPLN = currentValuePLN;

  if (currentValuePLN > 0 && hasComponentBreakdown && totalContributionsPLN > 0) {
    const growthFactor = currentValuePLN / totalContributionsPLN;
    stateForfeitedPLN = stateSubsidiesPLN * growthFactor;
    employerToZusPLN = employerContributionsPLN * 0.3 * growthFactor;
    const keptPrincipalPLN = employeeContributionsPLN + employerContributionsPLN * 0.7;
    const keptGrossValuePLN = keptPrincipalPLN * growthFactor;
    const keptProfitPLN = Math.max(0, keptGrossValuePLN - keptPrincipalPLN);
    belkaTaxPLN = keptProfitPLN * BELKA_TAX_RATE;
    earlyWithdrawalNetPLN = Math.max(0, keptGrossValuePLN - belkaTaxPLN);
  }

  const earlyWithdrawalLossVsGrossPLN = Math.max(0, currentValuePLN - earlyWithdrawalNetPLN);
  const personalNetOutflowPLN =
    employeeContributionsPLN + employerContributionsPLN * (pitRatePercent / 100);
  const earlyWithdrawalProfitVsEmployeeCostPLN = hasComponentBreakdown
    ? earlyWithdrawalNetPLN - personalNetOutflowPLN
    : 0;

  // Multi-year forecast (with annual 240 PLN state subsidy + monthly salary contributions)
  const expectedReturnPercent = Math.max(0, Math.min(20, safeNum(ppk?.expectedReturnPercent, 6.5)));
  const monthlyRate = Math.pow(1 + expectedReturnPercent / 100, 1 / 12) - 1;
  const horizons = [5, 10, 15, 20, 25, 30];
  const maxYear = 30;
  const projections: PPKProjectionPoint[] = [];

  let simVal = currentValuePLN;
  let simEmployee = employeeContributionsPLN;
  let simEmployer = employerContributionsPLN;
  let simState = stateSubsidiesPLN;
  const annualStateBonus = grossSalaryPLN > 0 ? 240 : 0;

  for (let yr = 1; yr <= maxYear; yr++) {
    for (let m = 1; m <= 12; m++) {
      simVal = simVal * (1 + monthlyRate) + monthlyTotalAddedToPPKPLN;
      simEmployee += monthlyEmployeePLN;
      simEmployer += monthlyEmployerPLN;
      if (m === 3 && annualStateBonus > 0) {
        // Dopłata roczna państwa wpływa zazwyczaj do końca marca / kwietnia
        simVal += annualStateBonus;
        simState += annualStateBonus;
      }
    }

    if (horizons.includes(yr)) {
      const sumContrib = simEmployee + simEmployer + simState;
      projections.push({
        years: yr,
        projectedValuePLN: Math.round(simVal),
        projectedEmployeePLN: Math.round(simEmployee),
        projectedEmployerPLN: Math.round(simEmployer),
        projectedStatePLN: Math.round(simState),
        projectedFundProfitPLN: Math.round(Math.max(0, simVal - sumContrib)),
      });
    }
  }

  return {
    currentValuePLN,
    employeeContributionsPLN,
    employerContributionsPLN,
    stateSubsidiesPLN,
    totalContributionsPLN,
    freeMoneyReceivedPLN,
    fundProfitPLN,
    fundProfitPercent,
    totalGainOverEmployeePLN,
    personalReturnPercent,
    hasComponentBreakdown,
    employeeSharePercent,
    employerSharePercent,
    stateSharePercent,
    fundProfitSharePercent,
    grossSalaryPLN,
    employeeRatePercent,
    employerRatePercent,
    pitRatePercent,
    monthlyEmployeePLN,
    monthlyEmployerPLN,
    monthlyPitOnEmployerPLN,
    monthlyNetSalaryCostPLN,
    monthlyTotalAddedToPPKPLN,
    monthlyInstantGainPLN,
    monthlyInstantBonusPercent,
    stateForfeitedPLN,
    employerToZusPLN,
    belkaTaxPLN,
    earlyWithdrawalNetPLN,
    earlyWithdrawalLossVsGrossPLN,
    earlyWithdrawalProfitVsEmployeeCostPLN,
    expectedReturnPercent,
    projections,
  };
}
