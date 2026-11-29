export type CurrencyCode = 'USD' | 'INR' | 'EUR' | 'GBP';

export type TenureUnit = 'years' | 'months';

export type LoanPresetId = 'home' | 'auto' | 'personal' | 'education';

export interface LoanConfig {
  id: string;
  name: string;
  presetId: LoanPresetId;
  currency: CurrencyCode;
  principal: number;
  annualRate: number;
  tenureValue: number;
  tenureUnit: TenureUnit;
  startDate: string; // YYYY-MM format
  extraMonthlyPayment: number;
}

export interface PaymentEntry {
  paid: boolean;
  paidAt?: string; // ISO date string YYYY-MM-DD
}

export type PaymentTrackerMap = Record<number, PaymentEntry>;

export interface SavedLoanScenario {
  config: LoanConfig;
  payments: PaymentTrackerMap;
  updatedAt: string;
}

export interface AmortizationRow {
  monthIndex: number; // 1-based
  dateKey: string; // YYYY-MM
  dateLabel: string; // e.g., "Dec 2026"
  yearNumber: number; // Calendar year e.g. 2026
  loanYear: number; // 1-based loan year
  openingBalance: number;
  emi: number;
  principalScheduled: number;
  extraPayment: number;
  principalTotal: number;
  interest: number;
  totalPayment: number;
  closingBalance: number;
  cumulativePrincipal: number;
  cumulativeInterest: number;
}

export interface AnnualSummaryRow {
  yearNumber: number;
  loanYear: number;
  label: string;
  monthsCount: number;
  startMonthIndex: number;
  endMonthIndex: number;
  principalPaid: number;
  interestPaid: number;
  extraPaid: number;
  totalPaid: number;
  endingBalance: number;
  cumulativeInterest: number;
  cumulativePrincipal: number;
}

export interface LoanCalculationResult {
  monthlyEmi: number;
  totalMonths: number;
  actualMonths: number;
  totalPrincipal: number;
  totalInterest: number;
  totalPayment: number;
  interestRatioPercent: number;
  principalRatioPercent: number;
  baselineTotalInterest: number;
  baselineMonths: number;
  interestSaved: number;
  monthsSaved: number;
  payoffDateLabel: string;
  schedule: AmortizationRow[];
  annualSummary: AnnualSummaryRow[];
}
