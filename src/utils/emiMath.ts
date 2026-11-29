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
  maxLoanAmount: number;
  amountStep: number;
  presets: Record<LoanPresetId, { loanAmount: number; downPayment: number; rate: number; years: number }>;
}

export const CURRENCIES: Record<CurrencyCode, CurrencyMeta> = {
  USD: {
    code: 'USD',
    symbol: '$',
    locale: 'en-US',
    label: 'USD ($)',
    maxLoanAmount: 2000000,
    amountStep: 5000,
    presets: {
      home: { loanAmount: 400000, downPayment: 80000, rate: 6.5, years: 20 },
      car: { loanAmount: 35000, downPayment: 7000, rate: 5.9, years: 5 },
      personal: { loanAmount: 15000, downPayment: 0, rate: 10.5, years: 3 },
      education: { loanAmount: 60000, downPayment: 5000, rate: 5.5, years: 10 },
    },
  },
  INR: {
    code: 'INR',
    symbol: '₹',
    locale: 'en-IN',
    label: 'INR (₹)',
    maxLoanAmount: 50000000,
    amountStep: 50000,
    presets: {
      home: { loanAmount: 6000000, downPayment: 1200000, rate: 8.5, years: 20 },
      car: { loanAmount: 1200000, downPayment: 250000, rate: 9.1, years: 5 },
      personal: { loanAmount: 500000, downPayment: 0, rate: 11.5, years: 3 },
      education: { loanAmount: 2000000, downPayment: 200000, rate: 9.25, years: 8 },
    },
  },
  EUR: {
    code: 'EUR',
    symbol: '€',
    locale: 'de-DE',
    label: 'EUR (€)',
    maxLoanAmount: 2000000,
    amountStep: 5000,
    presets: {
      home: { loanAmount: 350000, downPayment: 70000, rate: 3.9, years: 20 },
      car: { loanAmount: 30000, downPayment: 6000, rate: 4.9, years: 5 },
      personal: { loanAmount: 15000, downPayment: 0, rate: 7.5, years: 3 },
      education: { loanAmount: 45000, downPayment: 5000, rate: 4.2, years: 8 },
    },
  },
  GBP: {
    code: 'GBP',
    symbol: '£',
    locale: 'en-GB',
    label: 'GBP (£)',
    maxLoanAmount: 2000000,
    amountStep: 5000,
    presets: {
      home: { loanAmount: 340000, downPayment: 68000, rate: 4.75, years: 20 },
      car: { loanAmount: 28000, downPayment: 5000, rate: 6.2, years: 4 },
      personal: { loanAmount: 12000, downPayment: 0, rate: 8.1, years: 3 },
      education: { loanAmount: 40000, downPayment: 4000, rate: 5.8, years: 10 },
    },
  },
};

export const PRESET_LABELS: Record<LoanPresetId, string> = {
  home: 'Home',
  car: 'Car',
  personal: 'Personal',
  education: 'Education',
};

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

export function calculateEmiSchedule(config: LoanConfig): LoanCalculationResult {
  const loanAmount = Math.max(0, Number(config.loanAmount) || 0);
  const downPayment = Math.min(loanAmount, Math.max(0, Number(config.downPayment) || 0));
  const financedAmount = Math.max(0, loanAmount - downPayment);
  const downPaymentPercent = loanAmount > 0 ? (downPayment / loanAmount) * 100 : 0;

  const annualRate = Math.max(0, Number(config.annualRate) || 0);
  const rawTenure = Math.max(1, Math.round(Number(config.tenureValue) || 1));
  const totalMonths = Math.min(600, Math.max(1, config.tenureUnit === 'years' ? rawTenure * 12 : rawTenure));
  const monthlyRate = annualRate / 12 / 100;

  let emi = 0;
  if (financedAmount > 0) {
    if (monthlyRate <= 0) {
      emi = financedAmount / totalMonths;
    } else {
      const factor = Math.pow(1 + monthlyRate, totalMonths);
      emi = (financedAmount * monthlyRate * factor) / (factor - 1);
    }
  }

  const schedule: AmortizationRow[] = [];
  let balance = financedAmount;
  let cumulativeInterest = 0;
  let cumulativePrincipal = 0;

  if (financedAmount > 0) {
    for (let i = 1; i <= totalMonths; i++) {
      if (balance <= 0.005) break;

      const openingBalance = balance;
      const interest = openingBalance * monthlyRate;
      const principal = i === totalMonths ? openingBalance : Math.min(openingBalance, Math.max(0, emi - interest));
      const actualEmi = principal + interest;
      const closingBalance = Math.max(0, openingBalance - principal);

      cumulativeInterest += interest;
      cumulativePrincipal += principal;

      schedule.push({
        monthIndex: i,
        monthLabel: `Month ${i}`,
        loanYear: Math.ceil(i / 12),
        openingBalance,
        emi: actualEmi,
        principal,
        interest,
        closingBalance,
        cumulativePrincipal,
        cumulativeInterest,
      });

      balance = closingBalance;
    }
  }

  const totalInterest = cumulativeInterest;
  const totalPayment = financedAmount + totalInterest;
  const interestRatioPercent = totalPayment > 0 ? (totalInterest / totalPayment) * 100 : 0;
  const principalRatioPercent = totalPayment > 0 ? (financedAmount / totalPayment) * 100 : 100;

  const annualMap = new Map<number, AnnualSummaryRow>();
  for (const row of schedule) {
    const existing = annualMap.get(row.loanYear);
    if (!existing) {
      annualMap.set(row.loanYear, {
        loanYear: row.loanYear,
        label: `Yr ${row.loanYear}`,
        monthsCount: 1,
        startMonthIndex: row.monthIndex,
        endMonthIndex: row.monthIndex,
        principalPaid: row.principal,
        interestPaid: row.interest,
        totalPaid: row.emi,
        endingBalance: row.closingBalance,
      });
    } else {
      existing.monthsCount += 1;
      existing.endMonthIndex = row.monthIndex;
      existing.principalPaid += row.principal;
      existing.interestPaid += row.interest;
      existing.totalPaid += row.emi;
      existing.endingBalance = row.closingBalance;
    }
  }

  return {
    monthlyEmi: emi,
    financedAmount,
    downPayment,
    downPaymentPercent,
    totalMonths,
    totalInterest,
    totalPayment,
    interestRatioPercent,
    principalRatioPercent,
    schedule,
    annualSummary: Array.from(annualMap.values()),
  };
}

export function generateScheduleCsv(
  config: LoanConfig,
  result: LoanCalculationResult,
  payments: PaymentTrackerMap
): string {
  const headers = [
    'Month #',
    'Opening Balance',
    'Principal',
    'Interest',
    'Monthly EMI',
    'Remaining Balance',
    'Status',
    'Paid Date',
  ];

  const rows = result.schedule.map((row) => {
    const entry = payments[row.monthIndex];
    const isPaid = Boolean(entry?.paid);
    return [
      row.monthIndex,
      row.openingBalance.toFixed(2),
      row.principal.toFixed(2),
      row.interest.toFixed(2),
      row.emi.toFixed(2),
      row.closingBalance.toFixed(2),
      isPaid ? 'Paid' : 'Unpaid',
      entry?.paidAt ?? '',
    ].join(',');
  });

  const metaLine = `"Loan Amount: ${config.loanAmount} ${config.currency}","Down Payment: ${config.downPayment}","Financed: ${result.financedAmount}","Rate: ${config.annualRate}%","Duration: ${result.totalMonths} months"`;
  return [metaLine, headers.join(','), ...rows].join('\n');
}
