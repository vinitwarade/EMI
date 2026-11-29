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

  // Payment tracking totals for dynamic overlay
  const trackingStats = useMemo(() => {
    let paidPrincipal = 0;
    let paidInterest = 0;
    let paidCount = 0;
    for (const row of result.schedule) {
      if (payments[row.monthIndex]?.paid) {
        paidPrincipal += row.principalTotal;
        paidInterest += row.interest;
        paidCount += 1;
      }
    }
    const paidTotal = paidPrincipal + paidInterest;
    const paidPercent = result.totalPayment > 0 ? (paidTotal / result.totalPayment) * 100 : 0;
    return { paidPrincipal, paidInterest, paidTotal, paidCount, paidPercent };
  }, [result.schedule, result.totalPayment, payments]);

  // Decide period granularity for bar chart: monthly if <= 24 months, else yearly
  const barSeries = useMemo(() => {
    if (result.schedule.length <= 24) {
      return result.schedule.map((row) => ({
        key: String(row.monthIndex),
        label: row.dateLabel.split(' ')[0],
        fullLabel: `${row.dateLabel} (EMI #${row.monthIndex})`,
        principal: row.principalTotal,
        interest: row.interest,
        total: row.totalPayment,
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
        fullLabel: `Loan Year ${yr.loanYear} (${yr.yearNumber})`,
        principal: yr.principalPaid,
        interest: yr.interestPaid,
        total: yr.totalPaid,
        endingBalance: yr.endingBalance,
        paidCount: paidInYear,
        totalPeriods: yr.monthsCount,
      };
    });
  }, [result.schedule, result.annualSummary, payments]);

  // Donut SVG geometry
  const donutSize = 236;
  const strokeWidth = 28;
  const radius = (donutSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const principalRatio = result.totalPayment > 0 ? result.totalPrincipal / result.totalPayment : 1;
  const interestRatio = result.totalPayment > 0 ? result.totalInterest / result.totalPayment : 0;
  const principalLength = circumference * principalRatio;
  const interestLength = circumference * interestRatio;

  // Inner progress ring for paid-to-date
  const innerRadius = radius - strokeWidth * 0.72;
  const innerCircumference = 2 * Math.PI * innerRadius;
  const paidProgressLength = innerCircumference * (trackingStats.paidPercent / 100);

  // First vs Final month composition
  const firstMonth = result.schedule[0];
  const lastMonth = result.schedule[result.schedule.length - 1];

  // Bar Chart geometry
  const barChartWidth = 680;
  const barChartHeight = 290;
  const barPad = { top: 20, right: 16, bottom: 38, left: 62 };
  const barInnerW = barChartWidth - barPad.left - barPad.right;
  const barInnerH = barChartHeight - barPad.top - barPad.bottom;
  const maxBarTotal = useMemo(() => {
    const maxVal = Math.max(...barSeries.map((d) => d.total), 1);
    return maxVal * 1.1;
  }, [barSeries]);

  // Curve Chart geometry (sample up to 120 points for smooth responsive rendering)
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
  const maxCurveY = Math.max(result.totalPrincipal, result.totalInterest, 1) * 1.08;

  const getCurveX = (idx: number, total: number) =>
    curvePad.left + (total <= 1 ? curveInnerW / 2 : (idx / (total - 1)) * curveInnerW);
  const getCurveY = (val: number) => curvePad.top + curveInnerH - (val / maxCurveY) * curveInnerH;

  const buildPath = (accessor: (row: (typeof curvePoints)[number]) => number) => {
    if (curvePoints.length === 0) return '';
    return curvePoints
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${getCurveX(i, curvePoints.length).toFixed(1)} ${getCurveY(accessor(pt)).toFixed(1)}`)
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
      aria-label="Dynamic interest breakdown charts"
      className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col gap-6"
    >
      {/* Chart Header + Segmented View Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 tracking-tight">Interest Breakdown &amp; Trajectory</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Interactive visualization of principal share, interest cost, and tracked progress
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'breakdown'}
            onClick={() => setMode('breakdown')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              mode === 'breakdown'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Cost Breakdown
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'yearly'}
            onClick={() => setMode('yearly')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              mode === 'yearly'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {result.schedule.length <= 24 ? 'Monthly Bars' : 'Annual Bars'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'curve'}
            onClick={() => setMode('curve')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              mode === 'curve'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Payoff Curve
          </button>
        </div>
      </div>

      {/* MODE 1: Dynamic Interactive Donut & Composition */}
      {mode === 'breakdown' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Interactive SVG Donut */}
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
                {/* Background Track */}
                <circle
                  cx={donutSize / 2}
                  cy={donutSize / 2}
                  r={radius}
                  fill="none"
                  stroke="#f1f5f9"
                  strokeWidth={strokeWidth}
                />

                {/* Principal Arc */}
                <circle
                  cx={donutSize / 2}
                  cy={donutSize / 2}
                  r={radius}
                  fill="none"
                  stroke="#059669"
                  strokeWidth={hoveredSegment === 'principal' ? strokeWidth + 4 : strokeWidth}
                  strokeDasharray={`${principalLength} ${circumference}`}
                  strokeDashoffset={0}
                  className="transition-all duration-300 cursor-pointer"
                  opacity={hoveredSegment === 'interest' ? 0.45 : 1}
                  onMouseEnter={() => setHoveredSegment('principal')}
                  onMouseLeave={() => setHoveredSegment(null)}
                />

                {/* Interest Arc */}
                {interestLength > 0 && (
                  <circle
                    cx={donutSize / 2}
                    cy={donutSize / 2}
                    r={radius}
                    fill="none"
                    stroke="#d97706"
                    strokeWidth={hoveredSegment === 'interest' ? strokeWidth + 4 : strokeWidth}
                    strokeDasharray={`${interestLength} ${circumference}`}
                    strokeDashoffset={-principalLength}
                    className="transition-all duration-300 cursor-pointer"
                    opacity={hoveredSegment === 'principal' ? 0.45 : 1}
                    onMouseEnter={() => setHoveredSegment('interest')}
                    onMouseLeave={() => setHoveredSegment(null)}
                  />
                )}

                {/* Inner Paid Progress Ring */}
                <circle
                  cx={donutSize / 2}
                  cy={donutSize / 2}
                  r={innerRadius}
                  fill="none"
                  stroke="#e2e8f0"
                  strokeWidth={5}
                />
                {paidProgressLength > 0 && (
                  <circle
                    cx={donutSize / 2}
                    cy={donutSize / 2}
                    r={innerRadius}
                    fill="none"
                    stroke="#0f172a"
                    strokeWidth={5}
                    strokeLinecap="round"
                    strokeDasharray={`${paidProgressLength} ${innerCircumference}`}
                    className="transition-all duration-300"
                  />
                )}
              </g>
            </svg>

            {/* Center Readout */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-6">
              <span className="text-[11px] font-medium text-slate-500">
                {hoveredSegment === 'principal'
                  ? 'Principal Share'
                  : hoveredSegment === 'interest'
                    ? 'Interest Share'
                    : 'Total Payable'}
              </span>
              <span className="font-mono tabular-nums text-lg font-semibold text-slate-900 mt-0.5">
                {hoveredSegment === 'principal'
                  ? formatCompactCurrency(result.totalPrincipal, currency)
                  : hoveredSegment === 'interest'
                    ? formatCompactCurrency(result.totalInterest, currency)
                    : formatCompactCurrency(result.totalPayment, currency)}
              </span>
              <span className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                {hoveredSegment === 'principal'
                  ? `${result.principalRatioPercent.toFixed(1)}% of total`
                  : hoveredSegment === 'interest'
                    ? `${result.interestRatioPercent.toFixed(1)}% of total`
                    : `${trackingStats.paidPercent.toFixed(1)}% paid`}
              </span>
            </div>
          </div>

          {/* Interactive Legend & Shift Analysis */}
          <div className="lg:col-span-7 flex flex-col gap-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div
                onMouseEnter={() => setHoveredSegment('principal')}
                onMouseLeave={() => setHoveredSegment(null)}
                className={`p-4 rounded-lg border transition-colors cursor-default ${
                  hoveredSegment === 'principal'
                    ? 'border-emerald-300 bg-emerald-50/40'
                    : 'border-slate-200 bg-slate-50/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-600">
                    <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 shrink-0" aria-hidden="true" />
                    Principal Amount
                  </span>
                  <span className="text-xs font-mono tabular-nums text-emerald-700 font-semibold">
                    {result.principalRatioPercent.toFixed(1)}%
                  </span>
                </div>
                <div className="font-mono tabular-nums text-lg font-semibold text-slate-900 mt-2">
                  {formatCurrency(result.totalPrincipal, currency)}
                </div>
                <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                  {formatCurrency(trackingStats.paidPrincipal, currency)} paid so far
                </div>
              </div>

              <div
                onMouseEnter={() => setHoveredSegment('interest')}
                onMouseLeave={() => setHoveredSegment(null)}
                className={`p-4 rounded-lg border transition-colors cursor-default ${
                  hoveredSegment === 'interest'
                    ? 'border-amber-300 bg-amber-50/40'
                    : 'border-slate-200 bg-slate-50/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-600">
                    <span className="w-2.5 h-2.5 rounded-xs bg-amber-600 shrink-0" aria-hidden="true" />
                    Total Interest
                  </span>
                  <span className="text-xs font-mono tabular-nums text-amber-700 font-semibold">
                    {result.interestRatioPercent.toFixed(1)}%
                  </span>
                </div>
                <div className="font-mono tabular-nums text-lg font-semibold text-slate-900 mt-2">
                  {formatCurrency(result.totalInterest, currency)}
                </div>
                <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                  {formatCurrency(trackingStats.paidInterest, currency)} paid so far
                </div>
              </div>
            </div>

            {/* First Month vs Last Month Interest Shift */}
            {firstMonth && lastMonth && (
              <div className="border-t border-slate-100 pt-4 flex flex-col gap-3">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span className="font-medium">How Each EMI Splits Over Time</span>
                  <span className="font-mono tabular-nums text-slate-500">
                    Total Cost Ratio: {result.totalPrincipal > 0 ? (result.totalPayment / result.totalPrincipal).toFixed(2) : '1.00'}×
                  </span>
                </div>

                {/* Month 1 Split Bar */}
                <div className="flex flex-col gap-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-600">
                      Month 1 <span className="text-slate-400">· {firstMonth.dateLabel}</span>
                    </span>
                    <span className="font-mono tabular-nums text-slate-700">
                      Principal {((firstMonth.principalTotal / firstMonth.totalPayment) * 100).toFixed(0)}% / Interest{' '}
                      {((firstMonth.interest / firstMonth.totalPayment) * 100).toFixed(0)}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden flex">
                    <div
                      className="bg-emerald-600 h-full transition-all duration-300"
                      style={{ width: `${(firstMonth.principalTotal / firstMonth.totalPayment) * 100}%` }}
                    />
                    <div
                      className="bg-amber-600 h-full transition-all duration-300"
                      style={{ width: `${(firstMonth.interest / firstMonth.totalPayment) * 100}%` }}
                    />
                  </div>
                </div>

                {/* Final Month Split Bar */}
                <div className="flex flex-col gap-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-600">
                      Final Month #{lastMonth.monthIndex} <span className="text-slate-400">· {lastMonth.dateLabel}</span>
                    </span>
                    <span className="font-mono tabular-nums text-slate-700">
                      Principal {((lastMonth.principalTotal / lastMonth.totalPayment) * 100).toFixed(0)}% / Interest{' '}
                      {((lastMonth.interest / lastMonth.totalPayment) * 100).toFixed(0)}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden flex">
                    <div
                      className="bg-emerald-600 h-full transition-all duration-300"
                      style={{ width: `${(lastMonth.principalTotal / lastMonth.totalPayment) * 100}%` }}
                    />
                    <div
                      className="bg-amber-600 h-full transition-all duration-300"
                      style={{ width: `${(lastMonth.interest / lastMonth.totalPayment) * 100}%` }}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODE 2: Dynamic Stacked Bar Chart */}
      {mode === 'yearly' && (
        <div className="flex flex-col gap-4">
          {/* Dynamic Hover Readout Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs min-h-[44px]">
            {activeBarItem ? (
              <>
                <div className="font-semibold text-slate-900">
                  {activeBarItem.fullLabel}{' '}
                  <span className="font-normal text-slate-500">
                    · {activeBarItem.paidCount}/{activeBarItem.totalPeriods} paid
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
                  <span className="text-emerald-700">
                    Principal: {formatCurrency(activeBarItem.principal, currency)}
                  </span>
                  <span className="text-amber-700">
                    Interest: {formatCurrency(activeBarItem.interest, currency)}
                  </span>
                  <span className="text-slate-900 font-semibold">
                    Balance: {formatCurrency(activeBarItem.endingBalance, currency)}
                  </span>
                </div>
              </>
            ) : (
              <>
                <span className="text-slate-600">
                  Hover or focus any column to inspect principal, interest, and ending balance
                </span>
                <div className="flex items-center gap-4">
                  <span className="inline-flex items-center gap-1.5 text-slate-700">
                    <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600" aria-hidden="true" />
                    Principal
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-slate-700">
                    <span className="w-2.5 h-2.5 rounded-xs bg-amber-600" aria-hidden="true" />
                    Interest
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-slate-700">
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-900" aria-hidden="true" />
                    Paid Marker
                  </span>
                </div>
              </>
            )}
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${barChartWidth} ${barChartHeight}`}
              className="w-full h-auto min-w-[480px]"
              role="img"
              aria-label="Principal and interest breakdown over loan duration"
              onMouseLeave={() => setHoveredBarIndex(null)}
            >
              {/* Horizontal Gridlines & Y-Axis Labels */}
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
                      stroke={tick === 0 ? '#cbd5e1' : '#f1f5f9'}
                      strokeWidth={1}
                    />
                    <text
                      x={barPad.left - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-400 text-[10px] font-mono"
                    >
                      {formatCompactCurrency(val, currency)}
                    </text>
                  </g>
                );
              })}

              {/* Bars */}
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
                    {/* Hover column backdrop */}
                    <rect
                      x={barPad.left + idx * slotW}
                      y={barPad.top}
                      width={slotW}
                      height={barInnerH}
                      fill={isHovered ? '#f8fafc' : 'transparent'}
                    />

                    {/* Principal Segment (bottom) */}
                    <rect
                      x={x}
                      y={principalY}
                      width={barW}
                      height={Math.max(0, principalH)}
                      fill="#059669"
                      opacity={isDimmed ? 0.35 : 1}
                      rx={1}
                    />

                    {/* Interest Segment (top) */}
                    <rect
                      x={x}
                      y={interestY}
                      width={barW}
                      height={Math.max(0, interestH)}
                      fill="#d97706"
                      opacity={isDimmed ? 0.35 : 1}
                      rx={1}
                    />

                    {/* Paid progress marker above bar */}
                    {(isFullyPaid || isPartiallyPaid) && (
                      <circle
                        cx={x + barW / 2}
                        cy={Math.max(8, interestY - 6)}
                        r={isFullyPaid ? 3 : 2.2}
                        fill={isFullyPaid ? '#0f172a' : '#64748b'}
                      />
                    )}

                    {/* X Axis Label */}
                    {showLabel && (
                      <text
                        x={x + barW / 2}
                        y={barChartHeight - 14}
                        textAnchor="middle"
                        className={`text-[10px] font-mono ${isHovered ? 'fill-slate-900 font-semibold' : 'fill-slate-400'}`}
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

      {/* MODE 3: Interactive Amortization & Cumulative Interest Curve */}
      {mode === 'curve' && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs min-h-[44px]">
            {activeCurvePoint ? (
              <>
                <div className="font-semibold text-slate-900">
                  EMI #{activeCurvePoint.monthIndex} · {activeCurvePoint.dateLabel}
                  <span className="font-normal text-slate-500 ml-2">
                    ({payments[activeCurvePoint.monthIndex]?.paid ? 'Paid' : 'Upcoming'})
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
                  <span className="text-slate-900">
                    Balance: {formatCurrency(activeCurvePoint.closingBalance, currency)}
                  </span>
                  <span className="text-emerald-700">
                    Cum. Principal: {formatCurrency(activeCurvePoint.cumulativePrincipal, currency)}
                  </span>
                  <span className="text-amber-700">
                    Cum. Interest: {formatCurrency(activeCurvePoint.cumulativeInterest, currency)}
                  </span>
                </div>
              </>
            ) : (
              <span className="text-slate-500">No schedule points to display</span>
            )}
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${curveWidth} ${curveHeight}`}
              className="w-full h-auto min-w-[480px]"
              role="img"
              aria-label="Amortization curve showing remaining balance, cumulative principal, and cumulative interest"
              onMouseLeave={() => setHoveredCurveIndex(null)}
            >
              {/* Gridlines */}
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
                      stroke={tick === 0 ? '#cbd5e1' : '#f1f5f9'}
                      strokeWidth={1}
                    />
                    <text
                      x={curvePad.left - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-400 text-[10px] font-mono"
                    >
                      {formatCompactCurrency(val, currency)}
                    </text>
                  </g>
                );
              })}

              {/* Lines */}
              <path d={cumInterestPath} fill="none" stroke="#d97706" strokeWidth={2.25} />
              <path d={cumPrincipalPath} fill="none" stroke="#059669" strokeWidth={2.25} />
              <path d={balancePath} fill="none" stroke="#0f172a" strokeWidth={2.25} strokeDasharray="5 3" />

              {/* Scrubber Cursor */}
              {activeCurvePoint && (() => {
                const activeIdx = curvePoints.indexOf(activeCurvePoint);
                const cx = getCurveX(activeIdx, curvePoints.length);
                return (
                  <g pointerEvents="none">
                    <line
                      x1={cx}
                      y1={curvePad.top}
                      x2={cx}
                      y2={curvePad.top + curveInnerH}
                      stroke="#94a3b8"
                      strokeWidth={1}
                      strokeDasharray="3 3"
                    />
                    <circle
                      cx={cx}
                      cy={getCurveY(activeCurvePoint.closingBalance)}
                      r={4}
                      fill="#0f172a"
                      stroke="#fff"
                      strokeWidth={1.5}
                    />
                    <circle
                      cx={cx}
                      cy={getCurveY(activeCurvePoint.cumulativePrincipal)}
                      r={4}
                      fill="#059669"
                      stroke="#fff"
                      strokeWidth={1.5}
                    />
                    <circle
                      cx={cx}
                      cy={getCurveY(activeCurvePoint.cumulativeInterest)}
                      r={4}
                      fill="#d97706"
                      stroke="#fff"
                      strokeWidth={1.5}
                    />
                  </g>
                );
              })()}

              {/* Invisible interactive hit slices for smooth scrubbing */}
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

              {/* X-axis start/mid/end labels */}
              {curvePoints.length > 0 && (
                <>
                  <text x={curvePad.left} y={curveHeight - 14} textAnchor="start" className="fill-slate-400 text-[10px] font-mono">
                    {curvePoints[0].dateLabel}
                  </text>
                  <text
                    x={curvePad.left + curveInnerW / 2}
                    y={curveHeight - 14}
                    textAnchor="middle"
                    className="fill-slate-400 text-[10px] font-mono"
                  >
                    {curvePoints[Math.floor(curvePoints.length / 2)].dateLabel}
                  </text>
                  <text
                    x={curveWidth - curvePad.right}
                    y={curveHeight - 14}
                    textAnchor="end"
                    className="fill-slate-400 text-[10px] font-mono"
                  >
                    {curvePoints[curvePoints.length - 1].dateLabel}
                  </text>
                </>
              )}
            </svg>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-5 text-xs text-slate-600">
            <span className="inline-flex items-center gap-2">
              <span className="w-4 border-t-2 border-dashed border-slate-900" aria-hidden="true" />
              Remaining Balance
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-4 border-t-2 border-emerald-600" aria-hidden="true" />
              Cumulative Principal Paid
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-4 border-t-2 border-amber-600" aria-hidden="true" />
              Cumulative Interest Paid
            </span>
          </div>
        </div>
      )}
    </section>
  );
};
