/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { InterestBreakdownChart } from './components/InterestBreakdownChart';
import { LoanControls } from './components/LoanControls';
import { LoanScenarioBar } from './components/LoanScenarioBar';
import { PaymentTracker } from './components/PaymentTracker';
import type { LoanConfig, PaymentTrackerMap, SavedLoanScenario } from './types/emi';
import { calculateEmiSchedule, formatCurrency, generateScheduleCsv } from './utils/emiMath';

const STORAGE_KEY = 'meridian_emi_scenarios_v1';
const ACTIVE_ID_KEY = 'meridian_emi_active_id_v1';

const DEFAULT_CONFIG: LoanConfig = {
  id: 'default-home-mortgage',
  name: 'Home Mortgage',
  presetId: 'home',
  currency: 'USD',
  principal: 420000,
  annualRate: 6.45,
  tenureValue: 30,
  tenureUnit: 'years',
  startDate: '2026-10',
  extraMonthlyPayment: 0,
};

const DEFAULT_PAYMENTS: PaymentTrackerMap = {
  1: { paid: true, paidAt: '2026-10-28' },
  2: { paid: true, paidAt: '2026-11-28' },
};

function loadInitialScenarios(): { scenarios: SavedLoanScenario[]; activeId: string } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const savedActiveId = localStorage.getItem(ACTIVE_ID_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SavedLoanScenario[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        const validActive = parsed.some((s) => s.config.id === savedActiveId)
          ? (savedActiveId as string)
          : parsed[0].config.id;
        return { scenarios: parsed, activeId: validActive };
      }
    }
  } catch {
    // Fallback to clean default if localStorage is unavailable or malformed
  }

  return {
    scenarios: [
      {
        config: DEFAULT_CONFIG,
        payments: DEFAULT_PAYMENTS,
        updatedAt: new Date().toISOString(),
      },
    ],
    activeId: DEFAULT_CONFIG.id,
  };
}

export default function App() {
  const [initialData] = useState(loadInitialScenarios);
  const [scenarios, setScenarios] = useState<SavedLoanScenario[]>(initialData.scenarios);
  const [activeId, setActiveId] = useState<string>(initialData.activeId);

  const activeScenario = useMemo(
    () => scenarios.find((s) => s.config.id === activeId) ?? scenarios[0],
    [scenarios, activeId]
  );

  const config = activeScenario.config;
  const payments = activeScenario.payments;

  // Persist scenarios to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(scenarios));
      localStorage.setItem(ACTIVE_ID_KEY, activeId);
    } catch {
      // Ignore storage quota errors
    }
  }, [scenarios, activeId]);

  const result = useMemo(() => calculateEmiSchedule(config), [config]);

  const paidSummary = useMemo(() => {
    let paidCount = 0;
    let paidPrincipal = 0;
    for (const row of result.schedule) {
      if (payments[row.monthIndex]?.paid) {
        paidCount += 1;
        paidPrincipal += row.principalTotal;
      }
    }
    return {
      paidCount,
      remainingPrincipal: Math.max(0, result.totalPrincipal - paidPrincipal),
    };
  }, [result.schedule, result.totalPrincipal, payments]);

  const updateActiveScenario = (
    updater: (prev: SavedLoanScenario) => SavedLoanScenario
  ) => {
    setScenarios((prev) =>
      prev.map((item) =>
        item.config.id === activeScenario.config.id
          ? updater(item)
          : item
      )
    );
  };

  const handleConfigChange = (nextConfig: LoanConfig) => {
    updateActiveScenario((prev) => ({
      ...prev,
      config: nextConfig,
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleResetDefaults = () => {
    handleConfigChange({
      ...DEFAULT_CONFIG,
      id: config.id,
      name: config.name,
    });
  };

  const handleToggleMonthPaid = (monthIndex: number) => {
    const today = new Date().toISOString().slice(0, 10);
    updateActiveScenario((prev) => {
      const currentlyPaid = Boolean(prev.payments[monthIndex]?.paid);
      const nextPayments = { ...prev.payments };
      if (currentlyPaid) {
        delete nextPayments[monthIndex];
      } else {
        nextPayments[monthIndex] = { paid: true, paidAt: today };
      }
      return {
        ...prev,
        payments: nextPayments,
        updatedAt: new Date().toISOString(),
      };
    });
  };

  const handleMarkNextPaid = () => {
    const nextRow = result.schedule.find((r) => !payments[r.monthIndex]?.paid);
    if (!nextRow) return;
    handleToggleMonthPaid(nextRow.monthIndex);
  };

  const handleMarkUpToMonth = (targetMonth: number) => {
    const today = new Date().toISOString().slice(0, 10);
    updateActiveScenario((prev) => {
      const nextPayments: PaymentTrackerMap = { ...prev.payments };
      for (let i = 1; i <= targetMonth; i++) {
        if (!nextPayments[i]?.paid) {
          nextPayments[i] = { paid: true, paidAt: today };
        }
      }
      return {
        ...prev,
        payments: nextPayments,
        updatedAt: new Date().toISOString(),
      };
    });
  };

  const handleClearTracking = () => {
    updateActiveScenario((prev) => ({
      ...prev,
      payments: {},
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleSaveAsNew = (name: string) => {
    const newId = `loan-${Date.now()}`;
    const newScenario: SavedLoanScenario = {
      config: {
        ...config,
        id: newId,
        name,
      },
      payments: {},
      updatedAt: new Date().toISOString(),
    };
    setScenarios((prev) => [...prev, newScenario]);
    setActiveId(newId);
  };

  const handleDeleteScenario = (id: string) => {
    if (scenarios.length <= 1) return;
    const remaining = scenarios.filter((s) => s.config.id !== id);
    setScenarios(remaining);
    if (activeId === id) {
      setActiveId(remaining[0].config.id);
    }
  };

  const handleExportCsv = () => {
    const csv = generateScheduleCsv(config, result, payments);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const slug = config.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    link.href = url;
    link.download = `${slug}-emi-schedule.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const monthlyOutflow = result.monthlyEmi + config.extraMonthlyPayment;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar Contract: 3 zones (Brand — Nav Links — 1 Primary Action) */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#overview"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Meridian EMI
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#overview" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Calculator
            </a>
            <a href="#interest-breakdown" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Interest Breakdown
            </a>
            <a href="#payment-tracker" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Payment Tracker
            </a>
            <a href="#saved-loans" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Saved Loans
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

      <main id="overview" className="flex-1 max-w-[1320px] w-full mx-auto px-4 sm:px-6 py-8 flex flex-col gap-6">
        {/* Page Title & Saved Scenarios Switcher */}
        <div className="flex flex-col gap-4">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
                Loan EMI Calculator &amp; Payment Tracker
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                Model your amortization schedule, inspect dynamic interest breakdown charts, and track monthly payments.
              </p>
            </div>
            <div className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap">
              {config.name} · {config.annualRate.toFixed(2)}% p.a. · {result.actualMonths} months
            </div>
          </div>

          <div id="saved-loans">
            <LoanScenarioBar
              scenarios={scenarios}
              activeId={config.id}
              currentName={config.name}
              onSelectScenario={setActiveId}
              onSaveAsNew={handleSaveAsNew}
              onDeleteScenario={handleDeleteScenario}
            />
          </div>
        </div>

        {/* 4-Column KPI Summary Strip */}
        <section aria-label="EMI summary metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">Monthly EMI</span>
            <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-slate-900">
              {formatCurrency(result.monthlyEmi, config.currency)}
            </div>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {config.extraMonthlyPayment > 0
                ? `${formatCurrency(monthlyOutflow, config.currency)}/mo with prepayment`
                : 'Fixed monthly installment'}
            </span>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">Total Interest Payable</span>
            <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-amber-700">
              {formatCurrency(result.totalInterest, config.currency)}
            </div>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {result.interestRatioPercent.toFixed(1)}% of total repayment
            </span>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">Total Repayment</span>
            <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-slate-900">
              {formatCurrency(result.totalPayment, config.currency)}
            </div>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              Principal {formatCurrency(result.totalPrincipal, config.currency)}
            </span>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">Tracked Balance &amp; Payoff</span>
            <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-emerald-700">
              {formatCurrency(paidSummary.remainingPrincipal, config.currency)}
            </div>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {paidSummary.paidCount}/{result.actualMonths} paid · Ends {result.payoffDateLabel}
            </span>
          </div>
        </section>

        {/* Main 2-Column Workbench: Controls (Left) + Dynamic Interest Breakdown Charts (Right) */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-5">
            <LoanControls
              config={config}
              onChange={handleConfigChange}
              onResetDefaults={handleResetDefaults}
              interestSaved={result.interestSaved}
              monthsSaved={result.monthsSaved}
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

        {/* Full-Width Monthly Payment Tracker & Amortization Ledger */}
        <PaymentTracker
          result={result}
          currency={config.currency}
          payments={payments}
          onToggleMonthPaid={handleToggleMonthPaid}
          onMarkNextPaid={handleMarkNextPaid}
          onMarkUpToMonth={handleMarkUpToMonth}
          onClearTracking={handleClearTracking}
          onExportCsv={handleExportCsv}
        />
      </main>

      <footer className="border-t border-slate-200 bg-white mt-8">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <span>Meridian EMI · Standard reducing-balance monthly amortization</span>
          <span>Payment tracking data is saved locally in your browser.</span>
        </div>
      </footer>
    </div>
  );
}
