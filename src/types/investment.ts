export type TransactionType = 'etf' | 'bond' | 'gold';

export type BondSeries = 'EDO' | 'COI' | 'TOS' | 'ROR' | 'DOR' | 'OTS' | 'ROD' | 'ROS' | 'CUSTOM';

export type Currency = 'PLN' | 'EUR' | 'USD' | 'GBP';

export interface BondDetails {
  series: BondSeries;
  code: string; // e.g. EDO1034, COI0428, ROD0636
  faceValue: number; // typically 100 PLN
  firstYearRate: number; // in % e.g. 6.80 or 7.05 for ROD
  margin: number; // in % e.g. 2.00 or 2.50 for ROD (above inflation in years 2+)
  durationYears: number; // e.g. 12 for ROD, 10 for EDO, 6 for ROS, 4 for COI
  capitalization: boolean; // true for EDO, ROD, ROS, TOS; false for COI, ROR
  couponFrequencyMonths: number; // 12 for annual, 1 for monthly
  earlyRedemptionFee: number; // e.g. 2.00 PLN for EDO/ROD, 0.70 PLN for COI
}

export interface ETFDetails {
  ticker: string;
  exchange?: string; // e.g. GPW, XETRA, LSE
  currentPrice: number; // in original currency
  currency: Currency;
  isin?: string;
  ter?: number; // Total Expense Ratio in % e.g. 0.22%
}

export type AccountType = 'IKE' | 'IKZE' | 'STANDARD';

export interface Transaction {
  id: string;
  type: TransactionType;
  date: string; // YYYY-MM-DD
  ticker: string;
  name: string;
  quantity: number; // number of shares or number of bonds or grams of gold
  purchasePrice: number; // purchase price per unit in currency
  currency: Currency;
  exchangeRateAtPurchase?: number; // e.g. EUR/PLN at buy time
  commission?: number; // in PLN
  notes?: string;
  source?: 'manual' | 'xtb_scan' | 'bank_csv';
  accountType?: AccountType; // 'IKE' (0% Belka) | 'IKZE' (ulga PIT) | 'STANDARD' (zwykłe konto maklerskie)
  isLocked?: boolean;
  isDateEstimated?: boolean;
  estimatedDateReason?: string;
  xtbPositionId?: string; // e.g. '2834544187' from XTB report
  xtbOperationId?: string; // e.g. '1451096048' from cash operations
  fingerprint?: string; // Unique deduplication hash (ticker + date + qty + price)
  // Specific properties
  bondDetails?: BondDetails;
  etfDetails?: ETFDetails;
}

export interface CurrencyRates {
  EUR: number; // e.g. 4.28
  USD: number; // e.g. 3.95
  PLN: number; // 1.0
  GBP: number; // e.g. 5.20
}

export type MilestoneType = 'capital' | 'profit';

export interface MilestoneGoal {
  id: string;
  name: string;
  targetAmount: number; // in PLN
  type?: MilestoneType; // 'capital' (stan kasy) or 'profit' (próg zysków)
  notes?: string;
}

export interface TargetAssetAllocation {
  etf1Name: string; // np. "ETF 1 (Globalny / All-World)"
  etf1Ticker: string; // np. "VWCE"
  etf1Percent: number; // np. 30%

  etf2Name: string; // np. "ETF 2 (Rynki Wschodzące / S&P500)"
  etf2Ticker: string; // np. "EIMI"
  etf2Percent: number; // np. 15%

  bondsName: string; // np. "Obligacje Skarbowe (ROD / EDO)"
  bondsPercent: number; // np. 45%

  goldName: string; // np. "Złoto Fizyczne / Kruszce"
  goldPercent: number; // np. 10%
}

export type RebalanceAssetKey = 'etf1' | 'etf2' | 'bonds' | 'gold';

export interface PortfolioValuationSnapshot {
  date: string; // YYYY-MM-DD
  totalValueGrossPLN: number;
  investedPLN: number;
}

export interface UserGoals {
  annualGoalPLN: number; // e.g. 35 000 PLN target for year
  annualSavedSoFarPLN?: number;
  fireTargetCapitalPLN: number; // e.g. 600 000 PLN
  monthlyContributionPLN: number; // e.g. 2 500 PLN/month
  targetMonthlyExpensePLN: number; // e.g. 4 500 PLN/month
  safeWithdrawalRatePercent: number; // e.g. 4.0%
  expectedETFReturnPercent: number; // e.g. 8.0% nominal
  expectedInflationPercent: number; // e.g. 4.2% GUS inflation assumption
  viewModeReal: boolean; // true = display real purchasing power, false = nominal
  // Annual Polish tax shelter limits (IKE / IKZE)
  ikeAnnualLimitPLN?: number; // e.g. 28260 PLN
  ikzeAnnualLimitPLN?: number; // e.g. 11304 PLN
  // Optional auto sync on startup
  autoSyncOnOpen?: boolean;
  // Daily historical portfolio valuation snapshots
  portfolioSnapshots?: PortfolioValuationSnapshot[];
  // Target allocation settings
  targetBondsPercent: number; // e.g. 60%
  targetETFPercent: number; // e.g. 40%
  // Custom 4-asset allocation target plan (ETF 1, ETF 2, Obligacje, Złoto)
  customAllocation?: TargetAssetAllocation;
  // Rebalancing budget & per-asset selection/manual locks
  rebalanceBudgetPLN: number; // e.g. 2 500 PLN available to invest
  rebalanceSelectedKeys?: RebalanceAssetKey[]; // selected assets to distribute deposit across
  rebalanceManualAmounts?: Partial<Record<RebalanceAssetKey, number>>; // optional manual PLN lock per asset
  // Free uninvested cash (e.g. 20.39 PLN on IKE broker account)
  freeCashPLN?: number;
  // Stały punkt odniesienia XTB (prowizja za przewalutowanie / spread FX i stała korekta PLN)
  xtbFxFeePercent?: number; // np. 0.25 lub 0.50 (%) potrącane od pozycji walutowych przy wycenie do PLN
  xtbValuationOffsetPLN?: number; // opcjonalna stała korekta wyrównująca w PLN (np. -20.85)
  // Ostatnia synchronizacja cen rynkowych z Internetu
  lastMarketSyncAt?: string;
  // Indywidualne stopy dywidendy ETF-ów (Acc) w % rocznie (np. { 'SWDA.UK': 1.75, 'EIMI.UK': 2.65 })
  etfDividendYields?: Record<string, number>;
  defaultDividendYieldPercent?: number;
  // Custom multi-milestone ladder
  milestones: MilestoneGoal[];
  // PPK (Pracownicze Plany Kapitałowe) tracking & salary automation
  ppk?: PPKData;
}

export type PPKEntryType = 'salary' | 'balance_sync' | 'state_bonus' | 'adjustment';

export interface PPKHistoryEntry {
  id: string;
  date: string; // YYYY-MM-DD
  type: PPKEntryType;
  employeeDeltaPLN: number;
  employerDeltaPLN: number;
  stateDeltaPLN: number;
  currentValuePLN: number;
  note?: string;
}

export interface PPKData {
  enabled: boolean;
  institutionName?: string;
  targetDateFund?: string;
  currentValuePLN: number;
  employeeContributionsPLN: number;
  employerContributionsPLN: number;
  stateSubsidiesPLN: number;
  grossSalaryPLN: number;
  employeeRatePercent: number;
  employerRatePercent: number;
  pitRatePercent: 12 | 32;
  expectedReturnPercent?: number;
  includeInTotalNetWorth?: boolean;
  includeInFire?: boolean;
  lastUpdatedAt?: string;
  history: PPKHistoryEntry[];
}

export interface FXValuationConfig {
  fxFeePercent?: number;
  valuationOffsetPLN?: number;
}

export interface BondCalculationResult {
  nominalInvested: number;
  currentValueGross: number;
  currentValueNet: number; // after 19% Belka tax (or 0% if IKE/IKZE)
  accruedInterestGross: number;
  accruedInterestNet: number;
  currentYear: number;
  currentInterestRate: number; // rate for this period
  nextRateChangeDate: string;
  maturityDate: string;
  daysHeld: number;
  earlyRedemptionValue: number; // after early redemption fee and Belka tax
  isMatured: boolean;
  isAccruing: boolean;
  isTaxSheltered?: boolean; // true if IKE / IKZE
  taxSavedPLN?: number; // Belka tax saved thanks to IKE
}

export interface ETFCalculationResult {
  nominalInvestedPLN: number;
  currentValuePLN: number;
  rawCurrentValuePLN?: number;
  fxFeePLN?: number;
  profitPLN: number;
  profitPercent: number;
  profitNetPLN: number; // after 19% Belka tax on capital gain (or 0% if IKE/IKZE)
  currentPriceInCurrency: number;
  purchasePriceInCurrency: number;
  currency: Currency;
  exchangeRate: number;
  isTaxSheltered?: boolean;
  taxSavedPLN?: number;
}

export interface PortfolioSummary {
  totalInvestedPLN: number;
  currentValueGrossPLN: number;
  currentValueNetPLN: number;
  totalProfitGrossPLN: number;
  totalProfitNetPLN: number;
  totalProfitPercent: number;
  xirrPercent?: number | null;
  bondsValueGrossPLN: number;
  bondsInvestedPLN: number;
  bondsProfitNetPLN: number;
  etfValueGrossPLN: number;
  etfInvestedPLN: number;
  etfProfitNetPLN: number;
  bondsSharePercent: number;
  etfSharePercent: number;
  goldValueGrossPLN?: number;
  goldInvestedPLN?: number;
  goldProfitNetPLN?: number;
  goldSharePercent?: number;
  annualPassiveCashflowNetPLN: number; // estimated annual net coupons
  // Real purchasing power metrics
  purchasingPowerLossPLN: number; // loss compared to inflation benchmark
  realValuePLN: number; // discounted by inflation since weighted average holding time
  // Account type breakdown (IKE / IKZE / Zwykłe)
  ikeValueGrossPLN?: number;
  ikeInvestedPLN?: number;
  ikeProfitNetPLN?: number;
  ikzeValueGrossPLN?: number;
  ikzeInvestedPLN?: number;
  ikzeProfitNetPLN?: number;
  standardValueGrossPLN?: number;
  standardInvestedPLN?: number;
  standardProfitNetPLN?: number;
  totalTaxSavedPLN?: number; // Total Belka tax saved thanks to IKE/IKZE
}
