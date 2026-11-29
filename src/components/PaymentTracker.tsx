import React, { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Download, Search } from 'lucide-react';
import type { CurrencyCode, LoanCalculationResult, PaymentTrackerMap } from '../types/emi';
import { formatCurrency } from '../utils/emiMath';

type FilterStatus = 'all' | 'paid' | 'upcoming';
type TableGranularity = 'monthly' | 'annual';

interface PaymentTrackerProps {
  result: LoanCalculationResult;
  currency: CurrencyCode;
  payments: PaymentTrackerMap;
  onToggleMonthPaid: (monthIndex: number) => void;
  onMarkNextPaid: () => void;
  onMarkUpToMonth: (monthIndex: number) => void;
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
  onMarkUpToMonth,
  onClearTracking,
  onExportCsv,
}) => {
  const [granularity, setGranularity] = useState<TableGranularity>('monthly');
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [bulkMonthInput, setBulkMonthInput] = useState('');

  // Compute live tracking stats
  const stats = useMemo(() => {
    let paidCount = 0;
    let paidPrincipal = 0;
    let paidInterest = 0;
    let nextUnpaidRow = null as (typeof result.schedule)[number] | null;

    for (const row of result.schedule) {
      if (payments[row.monthIndex]?.paid) {
        paidCount += 1;
        paidPrincipal += row.principalTotal;
        paidInterest += row.interest;
      } else if (!nextUnpaidRow) {
        nextUnpaidRow = row;
      }
    }

    const totalMonths = result.schedule.length;
    const remainingPrincipal = Math.max(0, result.totalPrincipal - paidPrincipal);
    const remainingInterest = Math.max(0, result.totalInterest - paidInterest);
    const paidTotal = paidPrincipal + paidInterest;
    const progressPercent = totalMonths > 0 ? (paidCount / totalMonths) * 100 : 0;

    return {
      paidCount,
      totalMonths,
      paidPrincipal,
      paidInterest,
      paidTotal,
      remainingPrincipal,
      remainingInterest,
      nextUnpaidRow,
      progressPercent,
    };
  }, [result.schedule, result.totalPrincipal, result.totalInterest, payments]);

  // Filtered monthly rows
  const filteredMonthlyRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return result.schedule.filter((row) => {
      const isPaid = Boolean(payments[row.monthIndex]?.paid);
      if (filterStatus === 'paid' && !isPaid) return false;
      if (filterStatus === 'upcoming' && isPaid) return false;
      if (q) {
        const matchIndex = String(row.monthIndex).includes(q) || `#${row.monthIndex}`.includes(q);
        const matchDate = row.dateLabel.toLowerCase().includes(q);
        if (!matchIndex && !matchDate) return false;
      }
      return true;
    });
  }, [result.schedule, payments, filterStatus, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredMonthlyRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredMonthlyRows.slice(start, start + PAGE_SIZE);
  }, [filteredMonthlyRows, safePage]);

  const handleBulkApply = (e: React.FormEvent) => {
    e.preventDefault();
    const target = Math.min(result.schedule.length, Math.max(0, Math.round(Number(bulkMonthInput) || 0)));
    if (target > 0) {
      onMarkUpToMonth(target);
      setBulkMonthInput('');
    }
  };

  return (
    <section
      id="payment-tracker"
      aria-label="Monthly payment tracker and amortization ledger"
      className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col gap-6"
    >
      {/* Top Header + Primary Tracker Action */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 tracking-tight">Monthly Payment Tracker</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Track completed installments, monitor remaining balance, and inspect month-by-month amortization
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {stats.nextUnpaidRow ? (
            <button
              type="button"
              onClick={onMarkNextPaid}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              Mark EMI #{stats.nextUnpaidRow.monthIndex} Paid ({stats.nextUnpaidRow.dateLabel})
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg whitespace-nowrap shrink-0">
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              All {stats.totalMonths} Installments Paid
            </span>
          )}

          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Payment Progress Overview Strip */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center bg-slate-50 border border-slate-200 rounded-lg p-4">
        <div className="md:col-span-5 flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-slate-600">Repayment Progress</span>
            <span className="font-mono tabular-nums text-xs font-semibold text-slate-900">
              {stats.paidCount} / {stats.totalMonths} EMIs ({stats.progressPercent.toFixed(1)}%)
            </span>
          </div>
          <div className="h-2.5 w-full bg-slate-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-600 transition-all duration-300"
              style={{ width: `${stats.progressPercent}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono tabular-nums">
            <span>Paid: {formatCurrency(stats.paidTotal, currency)}</span>
            <span>
              {stats.nextUnpaidRow
                ? `Next due: ${stats.nextUnpaidRow.dateLabel}`
                : 'Loan settled'}
            </span>
          </div>
        </div>

        <div className="md:col-span-4 grid grid-cols-2 gap-4 md:border-l md:border-slate-200 md:pl-5">
          <div>
            <div className="text-[11px] text-slate-500">Principal Remaining</div>
            <div className="font-mono tabular-nums text-sm font-semibold text-slate-900 mt-0.5">
              {formatCurrency(stats.remainingPrincipal, currency)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Interest Remaining</div>
            <div className="font-mono tabular-nums text-sm font-semibold text-amber-700 mt-0.5">
              {formatCurrency(stats.remainingInterest, currency)}
            </div>
          </div>
        </div>

        <form onSubmit={handleBulkApply} className="md:col-span-3 flex items-center justify-end gap-2 md:border-l md:border-slate-200 md:pl-4">
          <input
            type="number"
            min={1}
            max={stats.totalMonths}
            value={bulkMonthInput}
            onChange={(e) => setBulkMonthInput(e.target.value)}
            placeholder={`Paid thru # (1-${stats.totalMonths})`}
            aria-label="Mark paid through installment number"
            className="w-full min-w-[120px] px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-md focus:outline-none focus:border-emerald-600"
          />
          <button
            type="submit"
            disabled={!bulkMonthInput}
            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-40 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Apply
          </button>
          {stats.paidCount > 0 && (
            <button
              type="button"
              onClick={onClearTracking}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:text-rose-700 hover:bg-rose-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Clear
            </button>
          )}
        </form>
      </div>

      {/* Table Toolbar: Granularity, Filter, Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={granularity === 'monthly'}
              onClick={() => setGranularity('monthly')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                granularity === 'monthly'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Monthly Ledger
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={granularity === 'annual'}
              onClick={() => setGranularity('annual')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                granularity === 'annual'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Annual Summary
            </button>
          </div>

          {granularity === 'monthly' && (
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg" role="group" aria-label="Filter payment status">
              {(['all', 'paid', 'upcoming'] as FilterStatus[]).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => {
                    setFilterStatus(status);
                    setPage(1);
                  }}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 ${
                    filterStatus === status
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {status === 'all'
                    ? `All (${stats.totalMonths})`
                    : status === 'paid'
                      ? `Paid (${stats.paidCount})`
                      : `Upcoming (${stats.totalMonths - stats.paidCount})`}
                </button>
              ))}
            </div>
          )}
        </div>

        {granularity === 'monthly' && (
          <div className="relative w-full md:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search month (e.g. Jan 2028 or #12)"
              aria-label="Search monthly installments"
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600 focus:bg-white transition-colors"
            />
          </div>
        )}
      </div>

      {/* MONTHLY LEDGER TABLE */}
      {granularity === 'monthly' ? (
        <div className="flex flex-col gap-3">
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-medium text-slate-500">
                  <th className="py-2.5 px-3 whitespace-nowrap">#</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Due Month</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Principal</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Interest</th>
                  {result.schedule.some((r) => r.extraPayment > 0) && (
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Prepay</th>
                  )}
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Total EMI</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Ending Balance</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Payment Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {paginatedRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-500">
                      No installments match your current filter.{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setFilterStatus('all');
                          setSearchQuery('');
                          setPage(1);
                        }}
                        className="text-emerald-700 font-medium hover:underline ml-1"
                      >
                        Reset filters
                      </button>
                    </td>
                  </tr>
                ) : (
                  paginatedRows.map((row) => {
                    const entry = payments[row.monthIndex];
                    const isPaid = Boolean(entry?.paid);
                    const hasExtraCol = result.schedule.some((r) => r.extraPayment > 0);
                    return (
                      <tr
                        key={row.monthIndex}
                        className={`transition-colors ${
                          isPaid ? 'bg-emerald-50/35 hover:bg-emerald-50/60' : 'hover:bg-slate-50/80'
                        }`}
                      >
                        <td className="py-2.5 px-3 font-mono tabular-nums text-slate-500">
                          {String(row.monthIndex).padStart(3, '0')}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-900 whitespace-nowrap">
                          {row.dateLabel}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700">
                          {formatCurrency(row.principalScheduled, currency, 0)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-700">
                          {formatCurrency(row.interest, currency, 0)}
                        </td>
                        {hasExtraCol && (
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-800">
                            {row.extraPayment > 0 ? `+${formatCurrency(row.extraPayment, currency, 0)}` : '—'}
                          </td>
                        )}
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-slate-900">
                          {formatCurrency(row.totalPayment, currency, 0)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                          {formatCurrency(row.closingBalance, currency, 0)}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onToggleMonthPaid(row.monthIndex)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                              isPaid
                                ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                                : 'bg-white border border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            {isPaid ? (
                              <>
                                <Check className="w-3 h-3" aria-hidden="true" />
                                Paid{entry?.paidAt ? ` · ${entry.paidAt.slice(5)}` : ''}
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

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
              <span className="font-mono tabular-nums">
                Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filteredMonthlyRows.length)} of{' '}
                {filteredMonthlyRows.length} months
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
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
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* ANNUAL SUMMARY TABLE */
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-medium text-slate-500">
                <th className="py-2.5 px-3 whitespace-nowrap">Loan Year</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Calendar Year</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Principal Paid</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Interest Paid</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Total Outflow</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Ending Balance</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Tracked</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {result.annualSummary.map((yr) => {
                let paidInYear = 0;
                for (let m = yr.startMonthIndex; m <= yr.endMonthIndex; m++) {
                  if (payments[m]?.paid) paidInYear += 1;
                }
                const allYearPaid = paidInYear === yr.monthsCount;
                return (
                  <tr key={yr.loanYear} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-3 font-medium text-slate-900">Year {yr.loanYear}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600">{yr.yearNumber}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700">
                      {formatCurrency(yr.principalPaid, currency, 0)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-700">
                      {formatCurrency(yr.interestPaid, currency, 0)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-slate-900">
                      {formatCurrency(yr.totalPaid, currency, 0)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                      {formatCurrency(yr.endingBalance, currency, 0)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      <span className={allYearPaid ? 'text-emerald-700 font-semibold' : 'text-slate-500'}>
                        {paidInYear}/{yr.monthsCount} mos
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
