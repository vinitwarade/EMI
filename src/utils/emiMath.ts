import type {
  AmortizationRow,
  AnnualSummaryRow,
  CurrencyCode,
  LoanCalculationResult,
  LoanConfig,
  LoanPresetId,
  PaymentTrackerMap,
} from '../types/emi';

export interface CurrencyMeta {
  code: CurrencyCode;
  symbol: string;
  locale: string;
  label: string;
  maxPrincipal: number;
  principalStep: number;
  presets: Record<LoanPresetId, { principal: number; rate: number; years: number }>;
}

export const CURRENCIES: Record<CurrencyCode, CurrencyMeta> = {
  USD: {
    code: 'USD',
    symbol: '$',
    locale: 'en-US',
    label: 'USD ($)',
    maxPrincipal: 2000000,
    principalStep: 5000,
    presets: {
      home: { principal: 420000, rate: 6.45, years: 30 },
      auto: { principal: 38000, rate: 5.9, years: 5 },
      personal: { principal: 18000, rate: 10.5, years: 3 },
      education: { principal: 65000, rate: 5.5, years: 10 },
    },
  },
  INR: {
    code: 'INR',
    symbol: '₹',
    locale: 'en-IN',
    label: 'INR (₹)',
    maxPrincipal: 50000000,
    principalStep: 50000,
    presets: {
      home: { principal: 6500000, rate: 8.5, years: 20 },
      auto: { principal: 1200000, rate: 9.1, years: 5 },
      personal: { principal: 500000, rate: 11.75, years: 3 },
      education: { principal: 2000000, rate: 9.25, years: 8 },
    },
  },
  EUR: {
    code: 'EUR',
    symbol: '€',
    locale: 'de-DE',
    label: 'EUR (€)',
    maxPrincipal: 2000000,
    principalStep: 5000,
    presets: {
      home: { principal: 350000, rate: 3.85, years: 25 },
      auto: { principal: 32000, rate: 4.9, years: 5 },
      personal: { principal: 15000, rate: 7.4, years: 3 },
      education: { principal: 45000, rate: 4.2, years: 8 },
    },
  },
  GBP: {
    code: 'GBP',
    symbol: '£',
    locale: 'en-GB',
    label: 'GBP (£)',
    maxPrincipal: 2000000,
    principalStep: 5000,
    presets: {
      home: { principal: 340000, rate: 4.75, years: 25 },
      auto: { principal: 28000, rate: 6.2, years: 4 },
      personal: { principal: 14000, rate: 8.1, years: 3 },
      education: { principal: 40000, rate: 5.8, years: 10 },
    },
  },
};

export const PRESET_LABELS: Record<LoanPresetId, string> = {
  home: 'Home Mortgage',
  auto: 'Auto Loan',
  personal: 'Personal Loan',
  education: 'Education Loan',
};

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatCurrency(amount: number, currency: CurrencyCode, maximumFractionDigits = 0): string {
  const meta = CURRENCIES[currency];
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat(meta.locale, {
    style: 'currency',
    currency: meta.code,
    minimumFractionDigits: maximumFractionDigits,
    maximumFractionDigits,
  }).format(safe);
}

export function formatCompactCurrency(amount: number, currency: CurrencyCode): string {
  const meta = CURRENCIES[currency];
  const safe = Number.isFinite(amount) ? amount : 0;
  if (currency === 'INR') {
    if (Math.abs(safe) >= 10000000) {
      return `${meta.symbol}${(safe / 10000000).toFixed(2)}Cr`;
    }
    if (Math.abs(safe) >= 100000) {
      return `${meta.symbol}${(safe / 100000).toFixed(2)}L`;
    }
    if (Math.abs(safe) >= 1000) {
      return `${meta.symbol}${(safe / 1000).toFixed(1)}k`;
    }
    return formatCurrency(safe, currency, 0);
  }

  return new Intl.NumberFormat(meta.locale, {
    style: 'currency',
    currency: meta.code,
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(safe);
}

export function parseStartMonth(startDate: string): { year: number; month: number } {
  const parts = startDate.split('-');
  const year = Number(parts[0]) || 2026;
  const month = Number(parts[1]) || 12;
  return {
    year: Math.min(2100, Math.max(1990, year)),
    month: Math.min(12, Math.max(1, month)),
  };
}

export function addMonthsToDate(startDate: string, offsetMonths: number): {
  dateKey: string;
  dateLabel: string;
  yearNumber: number;
} {
  const { year, month } = parseStartMonth(startDate);
  const totalZeroBased = year * 12 + (month - 1) + offsetMonths;
  const targetYear = Math.floor(totalZeroBased / 12);
  const targetMonthIndex = ((totalZeroBased % 12) + 12) % 12;
  const dateKey = `${targetYear}-${String(targetMonthIndex + 1).padStart(2, '0')}`;
  const dateLabel = `${MONTH_NAMES[targetMonthIndex]} ${targetYear}`;
  return { dateKey, dateLabel, yearNumber: targetYear };
}

function computeBaseline(principal: number, monthlyRate: number, totalMonths: number): {
  emi: number;
  totalInterest: number;
} {
  if (principal <= 0 || totalMonths <= 0) {
    return { emi: 0, totalInterest: 0 };
  }
  if (monthlyRate <= 0) {
    const emi = principal / totalMonths;
    return { emi, totalInterest: 0 };
  }
  const factor = Math.pow(1 + monthlyRate, totalMonths);
  const emi = (principal * monthlyRate * factor) / (factor - 1);
  const totalInterest = Math.max(0, emi * totalMonths - principal);
  return { emi, totalInterest };
}

export function calculateEmiSchedule(config: LoanConfig): LoanCalculationResult {
  const principal = Math.max(0, Number(config.principal) || 0);
  const annualRate = Math.max(0, Number(config.annualRate) || 0);
  const rawTenure = Math.max(1, Math.round(Number(config.tenureValue) || 1));
  const totalMonths = config.tenureUnit === 'years' ? rawTenure * 12 : rawTenure;
  const cappedMonths = Math.min(600, Math.max(1, totalMonths));
  const extraMonthly = Math.max(0, Number(config.extraMonthlyPayment) || 0);

  const monthlyRate = annualRate / 12 / 100;
  const baseline = computeBaseline(principal, monthlyRate, cappedMonths);
  const emi = baseline.emi;

  const schedule: AmortizationRow[] = [];
  let balance = principal;
  let cumulativeInterest = 0;
  let cumulativePrincipal = 0;

  for (let i = 1; i <= cappedMonths; i++) {
    if (balance <= 0.005) break;

    const openingBalance = balance;
    const interest = openingBalance * monthlyRate;
    const scheduledPrincipal = Math.min(openingBalance, Math.max(0, emi - interest));
    const remainingAfterScheduled = Math.max(0, openingBalance - scheduledPrincipal);
    const extraPayment = Math.min(remainingAfterScheduled, extraMonthly);
    const principalTotal = scheduledPrincipal + extraPayment;
    const totalPayment = interest + principalTotal;
    const closingBalance = Math.max(0, openingBalance - principalTotal);

    cumulativeInterest += interest;
    cumulativePrincipal += principalTotal;

    const { dateKey, dateLabel, yearNumber } = addMonthsToDate(config.startDate, i - 1);
    const loanYear = Math.ceil(i / 12);

    schedule.push({
      monthIndex: i,
      dateKey,
      dateLabel,
      yearNumber,
      loanYear,
      openingBalance,
      emi: principalTotal + interest - extraPayment,
      principalScheduled: scheduledPrincipal,
      extraPayment,
      principalTotal,
      interest,
      totalPayment,
      closingBalance,
      cumulativePrincipal,
      cumulativeInterest,
    });

    balance = closingBalance;
  }

  const actualMonths = schedule.length;
  const totalInterest = cumulativeInterest;
  const totalPayment = principal + totalInterest;
  const interestRatioPercent = totalPayment > 0 ? (totalInterest / totalPayment) * 100 : 0;
  const principalRatioPercent = totalPayment > 0 ? (principal / totalPayment) * 100 : 100;

  const interestSaved = Math.max(0, baseline.totalInterest - totalInterest);
  const monthsSaved = Math.max(0, cappedMonths - actualMonths);
  const payoffDateLabel =
    schedule.length > 0 ? schedule[schedule.length - 1].dateLabel : addMonthsToDate(config.startDate, 0).dateLabel;

  // Group into calendar-ordered loan years
  const annualMap = new Map<number, AnnualSummaryRow>();
  for (const row of schedule) {
    const existing = annualMap.get(row.loanYear);
    if (!existing) {
      annualMap.set(row.loanYear, {
        yearNumber: row.yearNumber,
        loanYear: row.loanYear,
        label: `Yr ${row.loanYear}`,
        monthsCount: 1,
        startMonthIndex: row.monthIndex,
        endMonthIndex: row.monthIndex,
        principalPaid: row.principalTotal,
        interestPaid: row.interest,
        extraPaid: row.extraPayment,
        totalPaid: row.totalPayment,
        endingBalance: row.closingBalance,
        cumulativeInterest: row.cumulativeInterest,
        cumulativePrincipal: row.cumulativePrincipal,
      });
    } else {
      existing.monthsCount += 1;
      existing.endMonthIndex = row.monthIndex;
      existing.principalPaid += row.principalTotal;
      existing.interestPaid += row.interest;
      existing.extraPaid += row.extraPayment;
      existing.totalPaid += row.totalPayment;
      existing.endingBalance = row.closingBalance;
      existing.cumulativeInterest = row.cumulativeInterest;
      existing.cumulativePrincipal = row.cumulativePrincipal;
    }
  }

  const annualSummary = Array.from(annualMap.values());

  return {
    monthlyEmi: emi,
    totalMonths: cappedMonths,
    actualMonths,
    totalPrincipal: principal,
    totalInterest,
    totalPayment,
    interestRatioPercent,
    principalRatioPercent,
    baselineTotalInterest: baseline.totalInterest,
    baselineMonths: cappedMonths,
    interestSaved,
    monthsSaved,
    payoffDateLabel,
    schedule,
    annualSummary,
  };
}

export function generateScheduleCsv(
  config: LoanConfig,
  result: LoanCalculationResult,
  payments: PaymentTrackerMap
): string {
  const headers = [
    'Installment #',
    'Month',
    'Opening Balance',
    'Scheduled Principal',
    'Extra Prepayment',
    'Total Principal',
    'Interest',
    'Total Payment',
    'Closing Balance',
    'Payment Status',
    'Paid Date',
  ];

  const rows = result.schedule.map((row) => {
    const entry = payments[row.monthIndex];
    const isPaid = Boolean(entry?.paid);
    return [
      row.monthIndex,
      row.dateLabel,
      row.openingBalance.toFixed(2),
      row.principalScheduled.toFixed(2),
      row.extraPayment.toFixed(2),
      row.principalTotal.toFixed(2),
      row.interest.toFixed(2),
      row.totalPayment.toFixed(2),
      row.closingBalance.toFixed(2),
      isPaid ? 'Paid' : 'Upcoming',
      entry?.paidAt ?? '',
    ].join(',');
  });

  const metaLine = `"Loan: ${config.name.replace(/"/g, '""')} (${config.currency})","Principal: ${config.principal}","Rate: ${config.annualRate}%","Tenure: ${result.actualMonths} months"`;
  return [metaLine, headers.join(','), ...rows].join('\n');
}
