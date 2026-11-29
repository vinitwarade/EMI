import React, { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Download } from 'lucide-react';
import type { CurrencyCode, LoanCalculationResult, PaymentTrackerMap } from '../types/emi';
import { formatCurrency } from '../utils/emiMath';

type FilterStatus = 'all' | 'paid' | 'unpaid';
type TableView = 'monthly' | 'yearly';

interface PaymentTrackerProps {
  result: LoanCalculationResult;
  currency: CurrencyCode;
  payments: PaymentTrackerMap;
  onToggleMonthPaid: (monthIndex: number) => void;
  onMarkNextPaid: () => void;
  onClearTracking: () => void;
  onExportCsv: () => void;
}

const PAGE_SIZE = 24;

export const PaymentTracker: React.FC<PaymentTrackerProps> = ({
  result,
  currency,
  payments,
  onToggleMonthPaid,
  onMarkNextPaid,
  onClearTracking,
  onExportCsv,
}) => {
  const [view, setView] = useState<TableView>('monthly');
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [page, setPage] = useState(1);

  const stats = useMemo(() => {
    let paidCount = 0;
    let paidPrincipal = 0;
    let paidInterest = 0;
    let nextUnpaidRow = null as (typeof result.schedule)[number] | null;

    for (const row of result.schedule) {
      if (payments[row.monthIndex]?.paid) {
        paidCount += 1;
        paidPrincipal += row.principal;
        paidInterest += row.interest;
      } else if (!nextUnpaidRow) {
        nextUnpaidRow = row;
      }
    }

    const totalMonths = result.schedule.length;
    const remainingBalance = Math.max(0, result.financedAmount - paidPrincipal);
    const paidTotal = paidPrincipal + paidInterest;
    const progressPercent = totalMonths > 0 ? (paidCount / totalMonths) * 100 : 0;

    return {
      paidCount,
      totalMonths,
      paidTotal,
      remainingBalance,
      nextUnpaidRow,
      progressPercent,
    };
  }, [result.schedule, result.financedAmount, payments]);

  const filteredMonthlyRows = useMemo(() => {
    return result.schedule.filter((row) => {
      const isPaid = Boolean(payments[row.monthIndex]?.paid);
      if (filterStatus === 'paid' && !isPaid) return false;
      if (filterStatus === 'unpaid' && isPaid) return false;
      return true;
    });
  }, [result.schedule, payments, filterStatus]);

  const totalPages = Math.max(1, Math.ceil(filteredMonthlyRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredMonthlyRows.slice(start, start + PAGE_SIZE);
  }, [filteredMonthlyRows, safePage]);

  return (
    <section
      id="payment-tracker"
      aria-label="Monthly payment tracker"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col gap-6"
    >
      {/* Header & Main Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50 tracking-tight">
            Monthly Payment Tracker
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Mark each month as paid to track your loan progress and remaining balance
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {result.schedule.length > 0 &&
            (stats.nextUnpaidRow ? (
              <button
                type="button"
                onClick={onMarkNextPaid}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white dark:text-slate-950 bg-sky-600 dark:bg-sky-400 hover:bg-sky-700 dark:hover:bg-sky-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                Mark Month {stats.nextUnpaidRow.monthIndex} Paid
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-lg whitespace-nowrap shrink-0">
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                All {stats.totalMonths} Months Paid
              </span>
            ))}

          {stats.paidCount > 0 && (
            <button
              type="button"
              onClick={onClearTracking}
              className="px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Reset Paid
            </button>
          )}

          <button
            type="button"
            onClick={onExportCsv}
            disabled={result.schedule.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Download CSV
          </button>
        </div>
      </div>

      {result.schedule.length === 0 ? (
        <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
          Increase your loan amount above your down payment to generate a monthly payment schedule.
        </div>
      ) : (
        <>
          {/* Progress Bar Summary */}
          <div className="bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-lg p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            <div className="md:col-span-6 flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-200">Payment Progress</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-50">
                  {stats.paidCount} of {stats.totalMonths} months ({stats.progressPercent.toFixed(0)}%)
                </span>
              </div>
              <div className="h-2.5 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-sky-600 dark:bg-sky-400 transition-all duration-300"
                  style={{ width: `${stats.progressPercent}%` }}
                />
              </div>
            </div>

            <div className="md:col-span-3 md:border-l md:border-slate-200 dark:md:border-slate-700 md:pl-4">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Total Paid So Far</div>
              <div className="font-mono tabular-nums text-sm font-semibold text-sky-700 dark:text-sky-400 mt-0.5">
                {formatCurrency(stats.paidTotal, currency)}
              </div>
            </div>

            <div className="md:col-span-3 md:border-l md:border-slate-200 dark:md:border-slate-700 md:pl-4">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Principal Balance Left</div>
              <div className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-50 mt-0.5">
                {formatCurrency(stats.remainingBalance, currency)}
              </div>
            </div>
          </div>

          {/* Simple Controls: Monthly / Yearly & Filter */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={view === 'monthly'}
                onClick={() => setView('monthly')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  view === 'monthly'
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-50 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Monthly Schedule
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={view === 'yearly'}
                onClick={() => setView('yearly')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  view === 'yearly'
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-50 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Yearly Summary
              </button>
            </div>

            {view === 'monthly' && (
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg" role="group" aria-label="Filter payments">
                {(['all', 'paid', 'unpaid'] as FilterStatus[]).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => {
                      setFilterStatus(status);
                      setPage(1);
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      filterStatus === status
                        ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-50 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {status === 'all'
                      ? `All (${stats.totalMonths})`
                      : status === 'paid'
                        ? `Paid (${stats.paidCount})`
                        : `Unpaid (${stats.totalMonths - stats.paidCount})`}
                  </button>
                ))}
              </div>
            )}
          </div>

          {view === 'monthly' ? (
            <div className="flex flex-col gap-3">
              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-600 dark:text-slate-400">
                      <th className="py-3 px-4 whitespace-nowrap">Month</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Monthly EMI</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Principal</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Interest</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Balance Left</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs sm:text-sm">
                    {paginatedRows.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-slate-500 dark:text-slate-400">
                          No {filterStatus} months found.{' '}
                          <button
                            type="button"
                            onClick={() => {
                              setFilterStatus('all');
                              setPage(1);
                            }}
                            className="text-sky-600 dark:text-sky-400 font-medium hover:underline ml-1 cursor-pointer"
                          >
                            Show all months
                          </button>
                        </td>
                      </tr>
                    ) : (
                      paginatedRows.map((row) => {
                        const isPaid = Boolean(payments[row.monthIndex]?.paid);
                        return (
                          <tr
                            key={row.monthIndex}
                            className={`transition-colors ${
                              isPaid
                                ? 'bg-sky-50/50 dark:bg-sky-950/30 hover:bg-sky-50/80 dark:hover:bg-sky-950/50'
                                : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                            }`}
                          >
                            <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                              {row.monthLabel}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                              {formatCurrency(row.emi, currency, 0)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-sky-700 dark:text-sky-400">
                              {formatCurrency(row.principal, currency, 0)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400">
                              {formatCurrency(row.interest, currency, 0)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                              {formatCurrency(row.closingBalance, currency, 0)}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => onToggleMonthPaid(row.monthIndex)}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                                  isPaid
                                    ? 'bg-sky-600 dark:bg-sky-500 text-white dark:text-slate-950 hover:bg-sky-700 dark:hover:bg-sky-400'
                                    : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                                }`}
                              >
                                {isPaid ? (
                                  <>
                                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                    Paid
                                  </>
                                ) : (
                                  'Mark Paid'
                                )}
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 pt-1">
                  <span className="font-mono tabular-nums">
                    Months {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filteredMonthlyRows.length)} of{' '}
                    {filteredMonthlyRows.length}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                      Prev
                    </button>
                    <span className="px-2 font-mono tabular-nums">
                      {safePage} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                    >
                      Next
                      <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-600 dark:text-slate-400">
                    <th className="py-3 px-4 whitespace-nowrap">Year</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Total Paid</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Principal</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Interest</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Balance Left</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Months Paid</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs sm:text-sm">
                  {result.annualSummary.map((yr) => {
                    let paidInYear = 0;
                    for (let m = yr.startMonthIndex; m <= yr.endMonthIndex; m++) {
                      if (payments[m]?.paid) paidInYear += 1;
                    }
                    return (
                      <tr key={yr.loanYear} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">Year {yr.loanYear}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                          {formatCurrency(yr.totalPaid, currency, 0)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-sky-700 dark:text-sky-400">
                          {formatCurrency(yr.principalPaid, currency, 0)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400">
                          {formatCurrency(yr.interestPaid, currency, 0)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          {formatCurrency(yr.endingBalance, currency, 0)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {paidInYear} / {yr.monthsCount}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
};
