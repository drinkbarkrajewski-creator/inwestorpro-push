import { BondDetails, CurrencyRates, PPKData, Transaction, UserGoals } from '../types/investment';

export const DEFAULT_CURRENCY_RATES: CurrencyRates = {
  PLN: 1.0,
  EUR: 4.28,
  USD: 3.9481,
  GBP: 5.2380,
};

export const PPK_INSTITUTIONS: string[] = [
  'PKO TFI',
  'Nationale-Nederlanden TFI',
  'TFI PZU (inPZU)',
  'TFI Allianz Polska',
  'Santander TFI',
  'UNIQA TFI',
  'Esaliens TFI',
  'Pekao TFI',
  'Goldman Sachs TFI',
  'Investors TFI',
  'Millennium TFI',
  'BNP Paribas TFI',
  'Generali Investments TFI',
  'Skarbiec TFI',
  'Inna instytucja PPK',
];

export const DEFAULT_PPK_DATA: PPKData = {
  enabled: false,
  institutionName: 'PKO TFI',
  targetDateFund: 'PPK 2055',
  currentValuePLN: 0,
  employeeContributionsPLN: 0,
  employerContributionsPLN: 0,
  stateSubsidiesPLN: 0,
  grossSalaryPLN: 7000,
  employeeRatePercent: 2.0,
  employerRatePercent: 1.5,
  pitRatePercent: 12,
  expectedReturnPercent: 6.5,
  includeInTotalNetWorth: true,
  includeInFire: true,
  history: [],
};

export const DEFAULT_USER_GOALS: UserGoals = {
  annualGoalPLN: 23472, // Roczny limit wpłat na IKE (2024 / 2026)
  annualSavedSoFarPLN: 8000, // Dotychczasowe wpłaty (4 x 2000 zł)
  fireTargetCapitalPLN: 600000,
  monthlyContributionPLN: 2000,
  targetMonthlyExpensePLN: 4500,
  safeWithdrawalRatePercent: 4.0,
  expectedETFReturnPercent: 8.0,
  expectedInflationPercent: 4.2, // GUS CPI inflation estimate
  viewModeReal: false,
  ikeAnnualLimitPLN: 28260, // Limit IKE 2026
  ikzeAnnualLimitPLN: 11304, // Limit IKZE 2026
  autoSyncOnOpen: false,
  portfolioSnapshots: [],
  targetBondsPercent: 0,
  targetETFPercent: 100,
  freeCashPLN: 20.39, // Wolne środki na rachunku IKE w XTB
  xtbFxFeePercent: 0, // Stały % opłaty przewalutowania / spreadu XTB (konfigurowalny w panelu kalibracji)
  xtbValuationOffsetPLN: 0, // Opcjonalna stała korekta wyrównująca w PLN
  defaultDividendYieldPercent: 1.8, // Domyślna szacunkowa stopa akumulowanych dywidend dla ETF-ów bez mapowania
  customAllocation: {
    etf1Name: 'Core MSCI World (SWDA)',
    etf1Ticker: 'SWDA.UK',
    etf1Percent: 65,
    etf2Name: 'Core MSCI EM IMI (EIMI)',
    etf2Ticker: 'EIMI.UK',
    etf2Percent: 35,
    bondsName: 'Obligacje Skarbowe',
    bondsPercent: 0,
    goldName: 'Złoto',
    goldPercent: 0,
  },
  rebalanceBudgetPLN: 2000,
  milestones: [
    { id: 'm-1', name: 'Poduszka Bezpieczeństwa', targetAmount: 50000, type: 'capital' },
    { id: 'm-p1', name: 'Pierwsze 10 000 zł Czystego Zysku', targetAmount: 10000, type: 'profit' },
    { id: 'm-2', name: 'Pierwsze 100 tysięcy', targetAmount: 100000, type: 'capital' },
    { id: 'm-p2', name: '25 000 zł Zysków z Portfela', targetAmount: 25000, type: 'profit' },
    { id: 'm-3', name: 'Ćwierć Miliona', targetAmount: 250000, type: 'capital' },
    { id: 'm-4', name: 'Pół Miliona (Baza FIRE)', targetAmount: 500000, type: 'capital' },
    { id: 'm-5', name: 'Milion Złotych', targetAmount: 1000000, type: 'capital' },
  ],
  ppk: DEFAULT_PPK_DATA,
};

export const BOND_PRESETS: Record<string, Omit<BondDetails, 'code'>> = {
  EDO: {
    series: 'EDO',
    faceValue: 100,
    firstYearRate: 6.80,
    margin: 2.00,
    durationYears: 10,
    capitalization: true,
    couponFrequencyMonths: 12,
    earlyRedemptionFee: 2.00,
  },
  ROD: {
    series: 'ROD',
    faceValue: 100,
    firstYearRate: 7.05,
    margin: 2.50,
    durationYears: 12,
    capitalization: true,
    couponFrequencyMonths: 12,
    earlyRedemptionFee: 2.00,
  },
  ROS: {
    series: 'ROS',
    faceValue: 100,
    firstYearRate: 6.75,
    margin: 2.00,
    durationYears: 6,
    capitalization: true,
    couponFrequencyMonths: 12,
    earlyRedemptionFee: 0.70,
  },
  COI: {
    series: 'COI',
    faceValue: 100,
    firstYearRate: 6.55,
    margin: 1.25,
    durationYears: 4,
    capitalization: false,
    couponFrequencyMonths: 12,
    earlyRedemptionFee: 0.70,
  },
  TOS: {
    series: 'TOS',
    faceValue: 100,
    firstYearRate: 6.40,
    margin: 0.00,
    durationYears: 3,
    capitalization: true,
    couponFrequencyMonths: 12,
    earlyRedemptionFee: 0.70,
  },
  ROR: {
    series: 'ROR',
    faceValue: 100,
    firstYearRate: 5.75, // Stopa referencyjna NBP
    margin: 0.00,
    durationYears: 1,
    capitalization: false,
    couponFrequencyMonths: 1,
    earlyRedemptionFee: 0.50,
  },
  DOR: {
    series: 'DOR',
    faceValue: 100,
    firstYearRate: 5.90, // Stopa referencyjna NBP + 0.15%
    margin: 0.15,
    durationYears: 2,
    capitalization: false,
    couponFrequencyMonths: 1,
    earlyRedemptionFee: 0.70,
  },
  OTS: {
    series: 'OTS',
    faceValue: 100,
    firstYearRate: 3.00,
    margin: 0.00,
    durationYears: 0.25,
    capitalization: false,
    couponFrequencyMonths: 3,
    earlyRedemptionFee: 0.00,
  },
};

export const POPULAR_ETFS = [
  {
    ticker: 'VWCE.DE',
    name: 'Vanguard FTSE All-World UCITS ETF (Acc)',
    exchange: 'XETRA',
    currency: 'EUR' as const,
    currentPrice: 131.50,
    ter: 0.22,
  },
  {
    ticker: 'IWDA.AS',
    name: 'iShares Core MSCI World UCITS ETF (Acc)',
    exchange: 'Euronext Amsterdam',
    currency: 'EUR' as const,
    currentPrice: 97.40,
    ter: 0.20,
  },
  {
    ticker: 'CSPX.L',
    name: 'iShares Core S&P 500 UCITS ETF (Acc)',
    exchange: 'London Stock Exchange',
    currency: 'USD' as const,
    currentPrice: 574.80,
    ter: 0.07,
  },
  {
    ticker: 'BETAETFSP500.WA',
    name: 'BETA ETF S&P 500 PLN Hedged',
    exchange: 'GPW Warszawa',
    currency: 'PLN' as const,
    currentPrice: 148.20,
    ter: 0.40,
  },
  {
    ticker: 'BETAW40TR.WA',
    name: 'BETA ETF mWIG40 Total Return',
    exchange: 'GPW Warszawa',
    currency: 'PLN' as const,
    currentPrice: 72.50,
    ter: 0.80,
  },
];

/**
 * Szacunkowe roczne stopy dywidendy (netto po podatku u źródła w Irlandii/UE, reinwestowane w ETF Acc)
 * Klucz: znormalizowany rdzeń tickera bez sufiksu giełdy (np. SWDA, EIMI, VWCE).
 */
export const DEFAULT_ETF_DIVIDEND_YIELDS: Record<string, number> = {
  SWDA: 1.75, // iShares Core MSCI World (Acc)
  IWDA: 1.75, // iShares Core MSCI World (Acc)
  EUNL: 1.75, // iShares Core MSCI World (Acc, XETRA)
  EIMI: 2.65, // iShares Core MSCI EM IMI (Acc)
  IS3N: 2.65, // iShares Core MSCI EM IMI (Acc, XETRA)
  VWCE: 1.95, // Vanguard FTSE All-World (Acc)
  VWRL: 1.95, // Vanguard FTSE All-World
  ISAC: 1.90, // iShares MSCI ACWI (Acc)
  IUSQ: 1.90, // iShares MSCI ACWI (Acc)
  CSPX: 1.35, // iShares Core S&P 500 (Acc)
  SXR8: 1.35, // iShares Core S&P 500 (Acc, XETRA)
  SPYL: 1.35, // SPDR S&P 500 (Acc)
  VUSA: 1.35, // Vanguard S&P 500
  VUAA: 1.35, // Vanguard S&P 500 (Acc)
  VOO: 1.35,
  VTI: 1.40,
  EQQQ: 0.65, // Invesco Nasdaq-100
  CNDX: 0.65, // iShares Nasdaq-100 (Acc)
  SXRV: 0.65, // iShares Nasdaq-100 (Acc, XETRA)
  BETAETFSP500: 1.35,
  BETAW40TR: 3.20, // mWIG40 TR
  BETAW20TR: 3.80, // WIG20 TR
  VHYL: 3.40, // Vanguard FTSE All-World High Dividend Yield
  FUSD: 2.40, // Fidelity US Quality Income
  TDIV: 3.90, // VanEck Morningstar Developed Markets Dividend Leaders
  EXSA: 3.10, // iShares STOXX Europe 600
  MEUD: 3.05, // Amundi STOXX Europe 600
};

// Rzeczywisty portfel XTB IKE (zgodny co do grosza z aplikacją XTB: 8 678,81 PLN)
export const DEFAULT_TRANSACTIONS: Transaction[] = [
  // 1. Core MSCI World (SWDA.UK) - 4 transakcje (łącznie 9,7187 szt., wycena: 5 561,05 PLN)
  {
    id: 'xtb-pos-2465556276',
    type: 'etf',
    date: '2024-03-24',
    ticker: 'SWDA.UK',
    name: 'iShares Core MSCI World UCITS ETF (Acc)',
    quantity: 2.7763,
    purchasePrice: 94.2928,
    currency: 'GBP',
    exchangeRateAtPurchase: 5.2380,
    commission: 0,
    accountType: 'IKE',
    xtbPositionId: '2465556276',
    notes: 'Transakcja IKE w XTB (#2465556276) | 0% podatek Belki',
    etfDetails: {
      ticker: 'SWDA.UK',
      exchange: 'LSE',
      currentPrice: 109.24,
      currency: 'GBP',
      isin: 'IE00B4L5Y983',
      ter: 0.20,
    },
  },
  {
    id: 'xtb-pos-2371149848',
    type: 'etf',
    date: '2024-02-12',
    ticker: 'SWDA.UK',
    name: 'iShares Core MSCI World UCITS ETF (Acc)',
    quantity: 2.7678,
    purchasePrice: 99.05,
    currency: 'GBP',
    exchangeRateAtPurchase: 5.2380,
    commission: 0,
    accountType: 'IKE',
    xtbPositionId: '2371149848',
    notes: 'Transakcja IKE w XTB (#2371149848) | 0% podatek Belki',
    etfDetails: {
      ticker: 'SWDA.UK',
      exchange: 'LSE',
      currentPrice: 109.24,
      currency: 'GBP',
      isin: 'IE00B4L5Y983',
      ter: 0.20,
    },
  },
  {
    id: 'xtb-pos-2657783367',
    type: 'etf',
    date: '2024-06-25',
    ticker: 'SWDA.UK',
    name: 'iShares Core MSCI World UCITS ETF (Acc)',
    quantity: 2.4192,
    purchasePrice: 107.47,
    currency: 'GBP',
    exchangeRateAtPurchase: 5.2380,
    commission: 0,
    accountType: 'IKE',
    xtbPositionId: '2657783367',
    notes: 'Transakcja IKE w XTB (#2657783367) | 0% podatek Belki',
    etfDetails: {
      ticker: 'SWDA.UK',
      exchange: 'LSE',
      currentPrice: 109.24,
      currency: 'GBP',
      isin: 'IE00B4L5Y983',
      ter: 0.20,
    },
  },
  {
    id: 'xtb-pos-2834544187',
    type: 'etf',
    date: '2024-09-24',
    ticker: 'SWDA.UK',
    name: 'iShares Core MSCI World UCITS ETF (Acc)',
    quantity: 1.7554,
    purchasePrice: 110.52,
    currency: 'GBP',
    exchangeRateAtPurchase: 5.2380,
    commission: 0,
    accountType: 'IKE',
    xtbPositionId: '2834544187',
    notes: 'Transakcja IKE w XTB (#2834544187) | 0% podatek Belki',
    etfDetails: {
      ticker: 'SWDA.UK',
      exchange: 'LSE',
      currentPrice: 109.24,
      currency: 'GBP',
      isin: 'IE00B4L5Y983',
      ter: 0.20,
    },
  },

  // 2. Core MSCI EM IMI (EIMI.UK) - 4 transakcje (łącznie 15,6498 szt., wycena: 3 097,37 PLN)
  {
    id: 'xtb-pos-2834543911',
    type: 'etf',
    date: '2024-09-24',
    ticker: 'EIMI.UK',
    name: 'iShares Core MSCI EM IMI UCITS ETF (Acc)',
    quantity: 4.6585,
    purchasePrice: 55.52,
    currency: 'USD',
    exchangeRateAtPurchase: 3.9481,
    commission: 0,
    accountType: 'IKE',
    xtbPositionId: '2834543911',
    notes: 'Transakcja IKE w XTB (#2834543911) | 0% podatek Belki',
    etfDetails: {
      ticker: 'EIMI.UK',
      exchange: 'LSE',
      currentPrice: 50.13,
      currency: 'USD',
      isin: 'IE00BKM4GZ49',
      ter: 0.18,
    },
  },
  {
    id: 'xtb-pos-2465556348',
    type: 'etf',
    date: '2024-03-24',
    ticker: 'EIMI.UK',
    name: 'iShares Core MSCI EM IMI UCITS ETF (Acc)',
    quantity: 4.0861,
    purchasePrice: 46.18,
    currency: 'USD',
    exchangeRateAtPurchase: 3.9481,
    commission: 0,
    accountType: 'IKE',
    xtbPositionId: '2465556348',
    notes: 'Transakcja IKE w XTB (#2465556348) | 0% podatek Belki',
    etfDetails: {
      ticker: 'EIMI.UK',
      exchange: 'LSE',
      currentPrice: 50.13,
      currency: 'USD',
      isin: 'IE00BKM4GZ49',
      ter: 0.18,
    },
  },
  {
    id: 'xtb-pos-2371151516',
    type: 'etf',
    date: '2024-02-12',
    ticker: 'EIMI.UK',
    name: 'iShares Core MSCI EM IMI UCITS ETF (Acc)',
    quantity: 3.6110,
    purchasePrice: 50.66,
    currency: 'USD',
    exchangeRateAtPurchase: 3.9481,
    commission: 0,
    accountType: 'IKE',
    xtbPositionId: '2371151516',
    notes: 'Transakcja IKE w XTB (#2371151516) | 0% podatek Belki',
    etfDetails: {
      ticker: 'EIMI.UK',
      exchange: 'LSE',
      currentPrice: 50.13,
      currency: 'USD',
      isin: 'IE00BKM4GZ49',
      ter: 0.18,
    },
  },
  {
    id: 'xtb-pos-2657783552',
    type: 'etf',
    date: '2024-06-25',
    ticker: 'EIMI.UK',
    name: 'iShares Core MSCI EM IMI UCITS ETF (Acc)',
    quantity: 3.2942,
    purchasePrice: 56.10,
    currency: 'USD',
    exchangeRateAtPurchase: 3.9481,
    commission: 0,
    accountType: 'IKE',
    xtbPositionId: '2657783552',
    notes: 'Transakcja IKE w XTB (#2657783552) | 0% podatek Belki',
    etfDetails: {
      ticker: 'EIMI.UK',
      exchange: 'LSE',
      currentPrice: 50.13,
      currency: 'USD',
      isin: 'IE00BKM4GZ49',
      ter: 0.18,
    },
  },
];
