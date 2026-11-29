import React, { useMemo, useState } from 'react';
import type { CurrencyCode, LoanCalculationResult, PaymentTrackerMap } from '../types/emi';
import { formatCompactCurrency, formatCurrency } from '../utils/emiMath';

type ChartMode = 'breakdown' | 'yearly' | 'curve';

interface InterestBreakdownChartProps {
  result: LoanCalculationResult;
  currency: CurrencyCode;
  payments: PaymentTrackerMap;
}

export const InterestBreakdownChart: React.FC<InterestBreakdownChartProps> = ({
  result,
  currency,
  payments,
}) => {
  const [mode, setMode] = useState<ChartMode>('breakdown');
  const [hoveredSegment, setHoveredSegment] = useState<'principal' | 'interest' | null>(null);
  const [hoveredBarIndex, setHoveredBarIndex] = useState<number | null>(null);
  const [hoveredCurveIndex, setHoveredCurveIndex] = useState<number | null>(null);

  const trackingStats = useMemo(() => {
    let paidPrincipal = 0;
    let paidInterest = 0;
    let paidCount = 0;
    for (const row of result.schedule) {
      if (payments[row.monthIndex]?.paid) {
        paidPrincipal += row.principal;
        paidInterest += row.interest;
        paidCount += 1;
      }
    }
    const paidTotal = paidPrincipal + paidInterest;
    const paidPercent = result.totalPayment > 0 ? (paidTotal / result.totalPayment) * 100 : 0;
    return { paidPrincipal, paidInterest, paidTotal, paidCount, paidPercent };
  }, [result.schedule, result.totalPayment, payments]);

  const barSeries = useMemo(() => {
    if (result.schedule.length <= 24) {
      return result.schedule.map((row) => ({
        key: String(row.monthIndex),
        label: `M${row.monthIndex}`,
        fullLabel: `Month ${row.monthIndex}`,
        principal: row.principal,
        interest: row.interest,
        total: row.emi,
        endingBalance: row.closingBalance,
        paidCount: payments[row.monthIndex]?.paid ? 1 : 0,
        totalPeriods: 1,
      }));
    }
    return result.annualSummary.map((yr) => {
      let paidInYear = 0;
      for (let m = yr.startMonthIndex; m <= yr.endMonthIndex; m++) {
        if (payments[m]?.paid) paidInYear += 1;
      }
      return {
        key: String(yr.loanYear),
        label: `Y${yr.loanYear}`,
        fullLabel: `Year ${yr.loanYear}`,
        principal: yr.principalPaid,
        interest: yr.interestPaid,
        total: yr.totalPaid,
        endingBalance: yr.endingBalance,
        paidCount: paidInYear,
        totalPeriods: yr.monthsCount,
      };
    });
  }, [result.schedule, result.annualSummary, payments]);

  const donutSize = 232;
  const strokeWidth = 28;
  const radius = (donutSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const principalRatio = result.totalPayment > 0 ? result.financedAmount / result.totalPayment : 1;
  const interestRatio = result.totalPayment > 0 ? result.totalInterest / result.totalPayment : 0;
  const principalLength = circumference * principalRatio;
  const interestLength = circumference * interestRatio;

  const innerRadius = radius - strokeWidth * 0.72;
  const innerCircumference = 2 * Math.PI * innerRadius;
  const paidProgressLength = innerCircumference * (trackingStats.paidPercent / 100);

  const firstMonth = result.schedule[0];
  const lastMonth = result.schedule[result.schedule.length - 1];

  const barChartWidth = 680;
  const barChartHeight = 290;
  const barPad = { top: 20, right: 16, bottom: 38, left: 62 };
  const barInnerW = barChartWidth - barPad.left - barPad.right;
  const barInnerH = barChartHeight - barPad.top - barPad.bottom;
  const maxBarTotal = useMemo(() => {
    const maxVal = Math.max(...barSeries.map((d) => d.total), 1);
    return maxVal * 1.1;
  }, [barSeries]);

  const curvePoints = useMemo(() => {
    const sched = result.schedule;
    if (sched.length === 0) return [];
    if (sched.length <= 120) return sched;
    const step = (sched.length - 1) / 119;
    const sampled = [];
    for (let i = 0; i < 120; i++) {
      sampled.push(sched[Math.round(i * step)]);
    }
    return sampled;
  }, [result.schedule]);

  const curveWidth = 680;
  const curveHeight = 290;
  const curvePad = { top: 20, right: 18, bottom: 38, left: 64 };
  const curveInnerW = curveWidth - curvePad.left - curvePad.right;
  const curveInnerH = curveHeight - curvePad.top - curvePad.bottom;
  const maxCurveY = Math.max(result.financedAmount, result.totalInterest, 1) * 1.08;

  const getCurveX = (idx: number, total: number) =>
    curvePad.left + (total <= 1 ? curveInnerW / 2 : (idx / (total - 1)) * curveInnerW);
  const getCurveY = (val: number) => curvePad.top + curveInnerH - (val / maxCurveY) * curveInnerH;

  const buildPath = (accessor: (row: (typeof curvePoints)[number]) => number) => {
    if (curvePoints.length === 0) return '';
    return curvePoints
      .map(
        (pt, i) =>
          `${i === 0 ? 'M' : 'L'} ${getCurveX(i, curvePoints.length).toFixed(1)} ${getCurveY(accessor(pt)).toFixed(1)}`
      )
      .join(' ');
  };

  const balancePath = buildPath((r) => r.closingBalance);
  const cumPrincipalPath = buildPath((r) => r.cumulativePrincipal);
  const cumInterestPath = buildPath((r) => r.cumulativeInterest);

  const activeCurvePoint =
    hoveredCurveIndex !== null && curvePoints[hoveredCurveIndex]
      ? curvePoints[hoveredCurveIndex]
      : curvePoints[Math.floor(curvePoints.length / 2)] ?? null;

  const activeBarItem = hoveredBarIndex !== null ? barSeries[hoveredBarIndex] : null;

  return (
    <section
      id="interest-breakdown"
      aria-label="Interest breakdown chart"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col gap-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50 tracking-tight">
            Interest Breakdown
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            See how much goes toward principal vs. interest over time
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start sm:self-auto" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'breakdown'}
            onClick={() => setMode('breakdown')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'breakdown'
                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-50 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Split Chart
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'yearly'}
            onClick={() => setMode('yearly')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'yearly'
                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-50 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {result.schedule.length <= 24 ? 'Monthly Bars' : 'Yearly Bars'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'curve'}
            onClick={() => setMode('curve')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'curve'
                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-50 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Balance Curve
          </button>
        </div>
      </div>

      {result.financedAmount <= 0 ? (
        <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
          Your down payment covers the full loan amount, so your financed principal and monthly EMI are zero.
        </div>
      ) : (
        <>
          {mode === 'breakdown' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-5 flex flex-col items-center justify-center relative">
                <svg
                  width={donutSize}
                  height={donutSize}
                  viewBox={`0 0 ${donutSize} ${donutSize}`}
                  className="overflow-visible"
                  role="img"
                  aria-label={`Principal ${result.principalRatioPercent.toFixed(1)}% vs Interest ${result.interestRatioPercent.toFixed(1)}%`}
                >
                  <g transform={`rotate(-90 ${donutSize / 2} ${donutSize / 2})`}>
                    <circle
                      cx={donutSize / 2}
                      cy={donutSize / 2}
                      r={radius}
                      fill="none"
                      className="stroke-slate-100 dark:stroke-slate-800"
                      strokeWidth={strokeWidth}
                    />
                    <circle
                      cx={donutSize / 2}
                      cy={donutSize / 2}
                      r={radius}
                      fill="none"
                      stroke="#0284c7"
                      strokeWidth={hoveredSegment === 'principal' ? strokeWidth + 4 : strokeWidth}
                      strokeDasharray={`${principalLength} ${circumference}`}
                      strokeDashoffset={0}
                      className="transition-all duration-300 cursor-pointer"
                      opacity={hoveredSegment === 'interest' ? 0.45 : 1}
                      onMouseEnter={() => setHoveredSegment('principal')}
                      onMouseLeave={() => setHoveredSegment(null)}
                    />
                    {interestLength > 0 && (
                      <circle
                        cx={donutSize / 2}
                        cy={donutSize / 2}
                        r={radius}
                        fill="none"
                        stroke="#f59e0b"
                        strokeWidth={hoveredSegment === 'interest' ? strokeWidth + 4 : strokeWidth}
                        strokeDasharray={`${interestLength} ${circumference}`}
                        strokeDashoffset={-principalLength}
                        className="transition-all duration-300 cursor-pointer"
                        opacity={hoveredSegment === 'principal' ? 0.45 : 1}
                        onMouseEnter={() => setHoveredSegment('interest')}
                        onMouseLeave={() => setHoveredSegment(null)}
                      />
                    )}
                    <circle
                      cx={donutSize / 2}
                      cy={donutSize / 2}
                      r={innerRadius}
                      fill="none"
                      className="stroke-slate-200 dark:stroke-slate-800"
                      strokeWidth={5}
                    />
                    {paidProgressLength > 0 && (
                      <circle
                        cx={donutSize / 2}
                        cy={donutSize / 2}
                        r={innerRadius}
                        fill="none"
                        stroke="#10b981"
                        strokeWidth={5}
                        strokeLinecap="round"
                        strokeDasharray={`${paidProgressLength} ${innerCircumference}`}
                        className="transition-all duration-300"
                      />
                    )}
                  </g>
                </svg>

                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-6">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {hoveredSegment === 'principal'
                      ? 'Financed Principal'
                      : hoveredSegment === 'interest'
                        ? 'Total Interest'
                        : 'Total Payable'}
                  </span>
                  <span className="font-mono tabular-nums text-lg font-semibold text-slate-900 dark:text-slate-50 mt-0.5">
                    {hoveredSegment === 'principal'
                      ? formatCompactCurrency(result.financedAmount, currency)
                      : hoveredSegment === 'interest'
                        ? formatCompactCurrency(result.totalInterest, currency)
                        : formatCompactCurrency(result.totalPayment, currency)}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
                    {hoveredSegment === 'principal'
                      ? `${result.principalRatioPercent.toFixed(1)}% of total`
                      : hoveredSegment === 'interest'
                        ? `${result.interestRatioPercent.toFixed(1)}% of total`
                        : `${trackingStats.paidPercent.toFixed(0)}% paid`}
                  </span>
                </div>
              </div>

              <div className="lg:col-span-7 flex flex-col gap-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div
                    onMouseEnter={() => setHoveredSegment('principal')}
                    onMouseLeave={() => setHoveredSegment(null)}
                    className={`p-4 rounded-lg border transition-colors cursor-default ${
                      hoveredSegment === 'principal'
                        ? 'border-sky-400 dark:border-sky-500 bg-sky-50/50 dark:bg-sky-950/40'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                        <span className="w-2.5 h-2.5 rounded-xs bg-sky-600 dark:bg-sky-400 shrink-0" aria-hidden="true" />
                        Principal Financed
                      </span>
                      <span className="text-xs font-mono tabular-nums text-sky-700 dark:text-sky-400 font-semibold">
                        {result.principalRatioPercent.toFixed(1)}%
                      </span>
                    </div>
                    <div className="font-mono tabular-nums text-lg font-semibold text-slate-900 dark:text-slate-50 mt-2">
                      {formatCurrency(result.financedAmount, currency)}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
                      {formatCurrency(trackingStats.paidPrincipal, currency)} paid
                    </div>
                  </div>

                  <div
                    onMouseEnter={() => setHoveredSegment('interest')}
                    onMouseLeave={() => setHoveredSegment(null)}
                    className={`p-4 rounded-lg border transition-colors cursor-default ${
                      hoveredSegment === 'interest'
                        ? 'border-amber-400 dark:border-amber-500 bg-amber-50/50 dark:bg-amber-950/30'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                        <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 shrink-0" aria-hidden="true" />
                        Total Interest
                      </span>
                      <span className="text-xs font-mono tabular-nums text-amber-700 dark:text-amber-400 font-semibold">
                        {result.interestRatioPercent.toFixed(1)}%
                      </span>
                    </div>
                    <div className="font-mono tabular-nums text-lg font-semibold text-slate-900 dark:text-slate-50 mt-2">
                      {formatCurrency(result.totalInterest, currency)}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
                      {formatCurrency(trackingStats.paidInterest, currency)} paid
                    </div>
                  </div>
                </div>

                {firstMonth && lastMonth && (
                  <div className="border-t border-slate-100 dark:border-slate-800 pt-4 flex flex-col gap-3">
                    <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      First Month vs. Final Month EMI Split
                    </div>

                    <div className="flex flex-col gap-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-600 dark:text-slate-400">Month 1</span>
                        <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          Principal {((firstMonth.principal / firstMonth.emi) * 100).toFixed(0)}% / Interest{' '}
                          {((firstMonth.interest / firstMonth.emi) * 100).toFixed(0)}%
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
                        <div
                          className="bg-sky-600 dark:bg-sky-500 h-full transition-all duration-300"
                          style={{ width: `${(firstMonth.principal / firstMonth.emi) * 100}%` }}
                        />
                        <div
                          className="bg-amber-500 h-full transition-all duration-300"
                          style={{ width: `${(firstMonth.interest / firstMonth.emi) * 100}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-600 dark:text-slate-400">Month {lastMonth.monthIndex}</span>
                        <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          Principal {((lastMonth.principal / lastMonth.emi) * 100).toFixed(0)}% / Interest{' '}
                          {((lastMonth.interest / lastMonth.emi) * 100).toFixed(0)}%
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
                        <div
                          className="bg-sky-600 dark:bg-sky-500 h-full transition-all duration-300"
                          style={{ width: `${(lastMonth.principal / lastMonth.emi) * 100}%` }}
                        />
                        <div
                          className="bg-amber-500 h-full transition-all duration-300"
                          style={{ width: `${(lastMonth.interest / lastMonth.emi) * 100}%` }}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {mode === 'yearly' && (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg text-xs min-h-[44px]">
                {activeBarItem ? (
                  <>
                    <div className="font-semibold text-slate-900 dark:text-slate-50">
                      {activeBarItem.fullLabel}{' '}
                      <span className="font-normal text-slate-500 dark:text-slate-400">
                        · {activeBarItem.paidCount}/{activeBarItem.totalPeriods} paid
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
                      <span className="text-sky-700 dark:text-sky-400">
                        Principal: {formatCurrency(activeBarItem.principal, currency)}
                      </span>
                      <span className="text-amber-700 dark:text-amber-400">
                        Interest: {formatCurrency(activeBarItem.interest, currency)}
                      </span>
                      <span className="text-slate-900 dark:text-slate-100 font-semibold">
                        Balance: {formatCurrency(activeBarItem.endingBalance, currency)}
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <span className="text-slate-600 dark:text-slate-300">
                      Hover any bar to see exact principal and interest amounts
                    </span>
                    <div className="flex items-center gap-4">
                      <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                        <span className="w-2.5 h-2.5 rounded-xs bg-sky-600 dark:bg-sky-500" aria-hidden="true" />
                        Principal
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                        <span className="w-2.5 h-2.5 rounded-xs bg-amber-500" aria-hidden="true" />
                        Interest
                      </span>
                    </div>
                  </>
                )}
              </div>

              <div className="w-full overflow-x-auto">
                <svg
                  viewBox={`0 0 ${barChartWidth} ${barChartHeight}`}
                  className="w-full h-auto min-w-[460px]"
                  role="img"
                  aria-label="Principal and interest breakdown over loan duration"
                  onMouseLeave={() => setHoveredBarIndex(null)}
                >
                  {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
                    const y = barPad.top + barInnerH * (1 - tick);
                    const val = maxBarTotal * tick;
                    return (
                      <g key={tick}>
                        <line
                          x1={barPad.left}
                          y1={y}
                          x2={barChartWidth - barPad.right}
                          y2={y}
                          className={tick === 0 ? 'stroke-slate-300 dark:stroke-slate-700' : 'stroke-slate-100 dark:stroke-slate-800'}
                          strokeWidth={1}
                        />
                        <text
                          x={barPad.left - 8}
                          y={y + 4}
                          textAnchor="end"
                          className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono"
                        >
                          {formatCompactCurrency(val, currency)}
                        </text>
                      </g>
                    );
                  })}

                  {barSeries.map((item, idx) => {
                    const slotW = barInnerW / barSeries.length;
                    const barW = Math.min(28, Math.max(4, slotW * 0.66));
                    const x = barPad.left + idx * slotW + (slotW - barW) / 2;

                    const principalH = (item.principal / maxBarTotal) * barInnerH;
                    const interestH = (item.interest / maxBarTotal) * barInnerH;
                    const principalY = barPad.top + barInnerH - principalH;
                    const interestY = principalY - interestH;

                    const isHovered = hoveredBarIndex === idx;
                    const isDimmed = hoveredBarIndex !== null && !isHovered;
                    const labelStep = barSeries.length > 20 ? 3 : barSeries.length > 12 ? 2 : 1;
                    const showLabel = idx % labelStep === 0 || idx === barSeries.length - 1;
                    const isFullyPaid = item.paidCount === item.totalPeriods && item.totalPeriods > 0;
                    const isPartiallyPaid = item.paidCount > 0 && item.paidCount < item.totalPeriods;

                    return (
                      <g
                        key={item.key}
                        onMouseEnter={() => setHoveredBarIndex(idx)}
                        className="cursor-pointer"
                      >
                        <rect
                          x={barPad.left + idx * slotW}
                          y={barPad.top}
                          width={slotW}
                          height={barInnerH}
                          className={isHovered ? 'fill-slate-100/70 dark:fill-slate-800/50' : 'fill-transparent'}
                        />
                        <rect
                          x={x}
                          y={principalY}
                          width={barW}
                          height={Math.max(0, principalH)}
                          fill="#0284c7"
                          opacity={isDimmed ? 0.35 : 1}
                          rx={1}
                        />
                        <rect
                          x={x}
                          y={interestY}
                          width={barW}
                          height={Math.max(0, interestH)}
                          fill="#f59e0b"
                          opacity={isDimmed ? 0.35 : 1}
                          rx={1}
                        />
                        {(isFullyPaid || isPartiallyPaid) && (
                          <circle
                            cx={x + barW / 2}
                            cy={Math.max(8, interestY - 6)}
                            r={isFullyPaid ? 3 : 2.2}
                            fill={isFullyPaid ? '#10b981' : '#94a3b8'}
                          />
                        )}
                        {showLabel && (
                          <text
                            x={x + barW / 2}
                            y={barChartHeight - 14}
                            textAnchor="middle"
                            className={`text-[10px] font-mono ${
                              isHovered ? 'fill-slate-900 dark:fill-slate-100 font-semibold' : 'fill-slate-400 dark:fill-slate-500'
                            }`}
                          >
                            {item.label}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>
          )}

          {mode === 'curve' && (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg text-xs min-h-[44px]">
                {activeCurvePoint ? (
                  <>
                    <div className="font-semibold text-slate-900 dark:text-slate-50">
                      Month {activeCurvePoint.monthIndex}{' '}
                      <span className="font-normal text-slate-500 dark:text-slate-400">
                        · {payments[activeCurvePoint.monthIndex]?.paid ? 'Paid' : 'Unpaid'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
                      <span className="text-slate-900 dark:text-slate-100">
                        Balance: {formatCurrency(activeCurvePoint.closingBalance, currency)}
                      </span>
                      <span className="text-sky-700 dark:text-sky-400">
                        Principal Paid: {formatCurrency(activeCurvePoint.cumulativePrincipal, currency)}
                      </span>
                      <span className="text-amber-700 dark:text-amber-400">
                        Interest Paid: {formatCurrency(activeCurvePoint.cumulativeInterest, currency)}
                      </span>
                    </div>
                  </>
                ) : null}
              </div>

              <div className="w-full overflow-x-auto">
                <svg
                  viewBox={`0 0 ${curveWidth} ${curveHeight}`}
                  className="w-full h-auto min-w-[460px]"
                  role="img"
                  aria-label="Loan balance curve over time"
                  onMouseLeave={() => setHoveredCurveIndex(null)}
                >
                  {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
                    const y = curvePad.top + curveInnerH * (1 - tick);
                    const val = maxCurveY * tick;
                    return (
                      <g key={tick}>
                        <line
                          x1={curvePad.left}
                          y1={y}
                          x2={curveWidth - curvePad.right}
                          y2={y}
                          className={tick === 0 ? 'stroke-slate-300 dark:stroke-slate-700' : 'stroke-slate-100 dark:stroke-slate-800'}
                          strokeWidth={1}
                        />
                        <text
                          x={curvePad.left - 8}
                          y={y + 4}
                          textAnchor="end"
                          className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono"
                        >
                          {formatCompactCurrency(val, currency)}
                        </text>
                      </g>
                    );
                  })}

                  <path d={cumInterestPath} fill="none" stroke="#f59e0b" strokeWidth={2.25} />
                  <path d={cumPrincipalPath} fill="none" stroke="#0ea5e9" strokeWidth={2.25} />
                  <path d={balancePath} fill="none" stroke="#94a3b8" strokeWidth={2.25} strokeDasharray="5 3" />

                  {activeCurvePoint &&
                    (() => {
                      const activeIdx = curvePoints.indexOf(activeCurvePoint);
                      const cx = getCurveX(activeIdx, curvePoints.length);
                      return (
                        <g pointerEvents="none">
                          <line
                            x1={cx}
                            y1={curvePad.top}
                            x2={cx}
                            y2={curvePad.top + curveInnerH}
                            className="stroke-slate-400 dark:stroke-slate-600"
                            strokeWidth={1}
                            strokeDasharray="3 3"
                          />
                          <circle
                            cx={cx}
                            cy={getCurveY(activeCurvePoint.closingBalance)}
                            r={4}
                            fill="#94a3b8"
                            stroke="#0f172a"
                            strokeWidth={1.5}
                          />
                          <circle
                            cx={cx}
                            cy={getCurveY(activeCurvePoint.cumulativePrincipal)}
                            r={4}
                            fill="#0ea5e9"
                            stroke="#0f172a"
                            strokeWidth={1.5}
                          />
                          <circle
                            cx={cx}
                            cy={getCurveY(activeCurvePoint.cumulativeInterest)}
                            r={4}
                            fill="#f59e0b"
                            stroke="#0f172a"
                            strokeWidth={1.5}
                          />
                        </g>
                      );
                    })()}

                  {curvePoints.map((pt, i) => {
                    const sliceW = curveInnerW / Math.max(1, curvePoints.length);
                    const sx = curvePad.left + i * sliceW;
                    return (
                      <rect
                        key={pt.monthIndex}
                        x={sx}
                        y={curvePad.top}
                        width={sliceW + 1}
                        height={curveInnerH}
                        fill="transparent"
                        onMouseEnter={() => setHoveredCurveIndex(i)}
                      />
                    );
                  })}

                  {curvePoints.length > 0 && (
                    <>
                      <text x={curvePad.left} y={curveHeight - 14} textAnchor="start" className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono">
                        Month {curvePoints[0].monthIndex}
                      </text>
                      <text
                        x={curvePad.left + curveInnerW / 2}
                        y={curveHeight - 14}
                        textAnchor="middle"
                        className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono"
                      >
                        Month {curvePoints[Math.floor(curvePoints.length / 2)].monthIndex}
                      </text>
                      <text
                        x={curveWidth - curvePad.right}
                        y={curveHeight - 14}
                        textAnchor="end"
                        className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono"
                      >
                        Month {curvePoints[curvePoints.length - 1].monthIndex}
                      </text>
                    </>
                  )}
                </svg>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-5 text-xs text-slate-600 dark:text-slate-400">
                <span className="inline-flex items-center gap-2">
                  <span className="w-4 border-t-2 border-dashed border-slate-400" aria-hidden="true" />
                  Remaining Balance
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="w-4 border-t-2 border-sky-500" aria-hidden="true" />
                  Total Principal Paid
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="w-4 border-t-2 border-amber-500" aria-hidden="true" />
                  Total Interest Paid
                </span>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
};
