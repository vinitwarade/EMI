export type CurrencyCode = 'USD' | 'INR' | 'EUR' | 'GBP';

export type TenureUnit = 'years' | 'months';

export type LoanPresetId = 'home' | 'car' | 'personal' | 'education';

export interface LoanConfig {
  presetId: LoanPresetId;
  currency: CurrencyCode;
  loanAmount: number;
  downPayment: number;
  annualRate: number;
  tenureValue: number;
  tenureUnit: TenureUnit;
}

export interface PaymentEntry {
  paid: boolean;
  paidAt?: string;
}

export type PaymentTrackerMap = Record<number, PaymentEntry>;

export interface SavedScenarioSlot {
  label: string;
  config: LoanConfig;
}

export interface AmortizationRow {
  monthIndex: number; // 1-based
  monthLabel: string; // e.g. "Month 1"
  loanYear: number; // 1-based
  openingBalance: number;
  emi: number;
  principal: number;
  interest: number;
  closingBalance: number;
  cumulativePrincipal: number;
  cumulativeInterest: number;
}

export interface AnnualSummaryRow {
  loanYear: number;
  label: string;
  monthsCount: number;
  startMonthIndex: number;
  endMonthIndex: number;
  principalPaid: number;
  interestPaid: number;
  totalPaid: number;
  endingBalance: number;
}

export interface LoanCalculationResult {
  monthlyEmi: number;
  financedAmount: number;
  downPayment: number;
  downPaymentPercent: number;
  totalMonths: number;
  totalInterest: number;
  totalPayment: number;
  interestRatioPercent: number;
  principalRatioPercent: number;
  schedule: AmortizationRow[];
  annualSummary: AnnualSummaryRow[];
}
