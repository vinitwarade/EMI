/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { InterestBreakdownChart } from './components/InterestBreakdownChart';
import { LoanControls } from './components/LoanControls';
import { PaymentTracker } from './components/PaymentTracker';
import type { LoanConfig, PaymentTrackerMap } from './types/emi';
import { calculateEmiSchedule, formatCurrency, generateScheduleCsv } from './utils/emiMath';

const CONFIG_STORAGE_KEY = 'meridian_emi_config_v2';
const PAYMENTS_STORAGE_KEY = 'meridian_emi_payments_v2';

const DEFAULT_CONFIG: LoanConfig = {
  presetId: 'home',
  currency: 'USD',
  loanAmount: 400000,
  downPayment: 80000,
  annualRate: 6.5,
  tenureValue: 20,
  tenureUnit: 'years',
};

function loadInitialConfig(): LoanConfig {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LoanConfig>;
      if (typeof parsed.loanAmount === 'number' && typeof parsed.annualRate === 'number') {
        return { ...DEFAULT_CONFIG, ...parsed };
      }
    }
  } catch {
    // Fallback to default
  }
  return DEFAULT_CONFIG;
}

function loadInitialPayments(): PaymentTrackerMap {
  try {
    const raw = localStorage.getItem(PAYMENTS_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as PaymentTrackerMap;
    }
  } catch {
    // Fallback to empty
  }
  return {};
}

export default function App() {
  const [config, setConfig] = useState<LoanConfig>(loadInitialConfig);
  const [payments, setPayments] = useState<PaymentTrackerMap>(loadInitialPayments);

  useEffect(() => {
    try {
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Ignore storage errors
    }
  }, [config]);

  useEffect(() => {
    try {
      localStorage.setItem(PAYMENTS_STORAGE_KEY, JSON.stringify(payments));
    } catch {
      // Ignore storage errors
    }
  }, [payments]);

  const result = useMemo(() => calculateEmiSchedule(config), [config]);

  const paidCount = useMemo(
    () => result.schedule.filter((r) => payments[r.monthIndex]?.paid).length,
    [result.schedule, payments]
  );

  const handleToggleMonthPaid = (monthIndex: number) => {
    const today = new Date().toISOString().slice(0, 10);
    setPayments((prev) => {
      const next = { ...prev };
      if (next[monthIndex]?.paid) {
        delete next[monthIndex];
      } else {
        next[monthIndex] = { paid: true, paidAt: today };
      }
      return next;
    });
  };

  const handleMarkNextPaid = () => {
    const nextRow = result.schedule.find((r) => !payments[r.monthIndex]?.paid);
    if (nextRow) {
      handleToggleMonthPaid(nextRow.monthIndex);
    }
  };

  const handleClearTracking = () => {
    setPayments({});
  };

  const handleResetDefaults = () => {
    setConfig(DEFAULT_CONFIG);
  };

  const handleExportCsv = () => {
    const csv = generateScheduleCsv(config, result, payments);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'emi-payment-schedule.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#calculator"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Meridian EMI
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#calculator" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Calculator
            </a>
            <a href="#interest-breakdown" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Interest Breakdown
            </a>
            <a href="#payment-tracker" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Payment Tracker
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export Schedule
            </button>
          </div>
        </div>
      </header>

      <main id="calculator" className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-8 flex flex-col gap-6">
        {/* Clean Friendly Intro */}
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
            Simple EMI Calculator
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Calculate your monthly EMI from loan amount, down payment, interest rate, and time duration.
          </p>
        </div>

        {/* 4-Card KPI Summary Strip */}
        <section aria-label="EMI calculation results" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-1.5">
            <span className="text-xs font-medium text-slate-500">Monthly EMI</span>
            <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-emerald-700">
              {formatCurrency(result.monthlyEmi, config.currency)}
            </div>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              For {result.totalMonths} {result.totalMonths === 1 ? 'month' : 'months'}
            </span>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-1.5">
            <span className="text-xs font-medium text-slate-500">Net Financed Amount</span>
            <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-slate-900">
              {formatCurrency(result.financedAmount, config.currency)}
            </div>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              After {formatCurrency(result.downPayment, config.currency)} down
            </span>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-1.5">
            <span className="text-xs font-medium text-slate-500">Total Interest</span>
            <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-amber-700">
              {formatCurrency(result.totalInterest, config.currency)}
            </div>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {result.interestRatioPercent.toFixed(1)}% of total payable
            </span>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-1.5">
            <span className="text-xs font-medium text-slate-500">Total Payable</span>
            <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-slate-900">
              {formatCurrency(result.totalPayment, config.currency)}
            </div>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {paidCount} / {result.totalMonths} EMIs paid
            </span>
          </div>
        </section>

        {/* Main 2-Column Layout: Inputs (Left) + Dynamic Interest Breakdown Chart (Right) */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-5">
            <LoanControls
              config={config}
              financedAmount={result.financedAmount}
              downPaymentPercent={result.downPaymentPercent}
              onChange={setConfig}
              onResetDefaults={handleResetDefaults}
            />
          </div>

          <div className="xl:col-span-7">
            <InterestBreakdownChart
              result={result}
              currency={config.currency}
              payments={payments}
            />
          </div>
        </div>

        {/* Monthly Payment Tracker */}
        <PaymentTracker
          result={result}
          currency={config.currency}
          payments={payments}
          onToggleMonthPaid={handleToggleMonthPaid}
          onMarkNextPaid={handleMarkNextPaid}
          onClearTracking={handleClearTracking}
          onExportCsv={handleExportCsv}
        />
      </main>

      <footer className="border-t border-slate-200 bg-white mt-8">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <span>Meridian EMI · Simple loan &amp; down payment calculator</span>
          <span>Your payment tracking progress is saved automatically in your browser.</span>
        </div>
      </footer>
    </div>
  );
}
