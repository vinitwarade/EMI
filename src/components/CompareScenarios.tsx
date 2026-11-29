import React, { useMemo, useState } from 'react';
import { ArrowRightLeft, BookmarkCheck, Upload } from 'lucide-react';
import type { LoanConfig, SavedScenarioSlot } from '../types/emi';
import { calculateEmiSchedule, formatCompactCurrency, formatCurrency } from '../utils/emiMath';

type CompareChartTab = 'costs' | 'trajectory';

interface CompareScenariosProps {
  currentConfig: LoanConfig;
  scenarioA: SavedScenarioSlot;
  scenarioB: SavedScenarioSlot;
  onSaveCurrentTo: (slot: 'A' | 'B') => void;
  onUpdateSlot: (slot: 'A' | 'B', next: SavedScenarioSlot) => void;
  onLoadIntoCalculator: (config: LoanConfig) => void;
}

export const CompareScenarios: React.FC<CompareScenariosProps> = ({
  currentConfig,
  scenarioA,
  scenarioB,
  onSaveCurrentTo,
  onUpdateSlot,
  onLoadIntoCalculator,
}) => {
  const [chartTab, setChartTab] = useState<CompareChartTab>('costs');
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);

  const resultA = useMemo(() => calculateEmiSchedule(scenarioA.config), [scenarioA.config]);
  const resultB = useMemo(() => calculateEmiSchedule(scenarioB.config), [scenarioB.config]);

  const emiDiff = resultB.monthlyEmi - resultA.monthlyEmi;
  const interestDiff = resultB.totalInterest - resultA.totalInterest;
  const totalDiff = resultB.totalPayment - resultA.totalPayment;

  // Determine which scenario is cheaper in total cost
  const cheaperSlot = totalDiff < -1 ? 'B' : totalDiff > 1 ? 'A' : null;
  const savingsAmount = Math.abs(totalDiff);
  const interestSavingsAmount = Math.abs(interestDiff);

  // Stacked Cost Comparison geometry
  const maxTotalCost = Math.max(resultA.totalPayment, resultB.totalPayment, 1);

  // Trajectory Comparison SVG geometry
  const maxMonths = Math.max(resultA.schedule.length, resultB.schedule.length, 1);
  const sampleIndices = useMemo(() => {
    const count = Math.min(100, maxMonths);
    if (count <= 1) return [0];
    const indices: number[] = [];
    for (let i = 0; i < count; i++) {
      indices.push(Math.round((i / (count - 1)) * (maxMonths - 1)));
    }
    return Array.from(new Set(indices));
  }, [maxMonths]);

  const svgW = 680;
  const svgH = 270;
  const pad = { top: 20, right: 20, bottom: 36, left: 64 };
  const innerW = svgW - pad.left - pad.right;
  const innerH = svgH - pad.top - pad.bottom;

  const maxY = Math.max(
    resultA.financedAmount,
    resultB.financedAmount,
    resultA.totalInterest,
    resultB.totalInterest,
    1
  ) * 1.08;

  const getX = (monthIdxZero: number) =>
    pad.left + (maxMonths <= 1 ? innerW / 2 : (monthIdxZero / (maxMonths - 1)) * innerW);
  const getY = (val: number) => pad.top + innerH - (val / maxY) * innerH;

  const buildCurve = (
    schedule: typeof resultA.schedule,
    accessor: (row: (typeof resultA.schedule)[number]) => number,
    fallbackEndVal: number
  ) => {
    if (schedule.length === 0) return '';
    return sampleIndices
      .map((mIdx, i) => {
        const row = schedule[mIdx];
        const val = row ? accessor(row) : fallbackEndVal;
        return `${i === 0 ? 'M' : 'L'} ${getX(mIdx).toFixed(1)} ${getY(val).toFixed(1)}`;
      })
      .join(' ');
  };

  const balPathA = buildCurve(resultA.schedule, (r) => r.closingBalance, 0);
  const balPathB = buildCurve(resultB.schedule, (r) => r.closingBalance, 0);
  const intPathA = buildCurve(resultA.schedule, (r) => r.cumulativeInterest, resultA.totalInterest);
  const intPathB = buildCurve(resultB.schedule, (r) => r.cumulativeInterest, resultB.totalInterest);

  const activeSampleMonth =
    hoveredMonthIdx !== null ? hoveredMonthIdx : sampleIndices[Math.floor(sampleIndices.length / 2)] ?? 0;
  const rowA = resultA.schedule[activeSampleMonth];
  const rowB = resultB.schedule[activeSampleMonth];

  const renderSlotCard = (
    slotKey: 'A' | 'B',
    slot: SavedScenarioSlot,
    res: typeof resultA,
    accentDotClass: string,
    accentBorderClass: string
  ) => {
    const cfg = slot.config;
    const isCheaper = cheaperSlot === slotKey;
    return (
      <div
        className={`rounded-xl border p-5 flex flex-col gap-4 bg-slate-50/70 dark:bg-slate-800/40 ${accentBorderClass}`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${accentDotClass}`} aria-hidden="true" />
            <input
              type="text"
              value={slot.label}
              aria-label={`Scenario ${slotKey} name`}
              onChange={(e) => onUpdateSlot(slotKey, { ...slot, label: e.target.value })}
              className="text-sm font-semibold text-slate-900 dark:text-slate-50 bg-transparent border-b border-transparent hover:border-slate-300 dark:hover:border-slate-600 focus:border-sky-500 focus:outline-none truncate min-w-0"
            />
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onSaveCurrentTo(slotKey)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <BookmarkCheck className="w-3 h-3" aria-hidden="true" />
              Use Current
            </button>
            <button
              type="button"
              onClick={() => onLoadIntoCalculator(cfg)}
              title="Load into main calculator"
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 hover:bg-sky-100 dark:hover:bg-sky-900/60 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-3 h-3" aria-hidden="true" />
              Load
            </button>
          </div>
        </div>

        {/* Inline Quick Tweaks for Rate & Duration */}
        <div className="grid grid-cols-3 gap-2.5 text-xs">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Financed</div>
            <div className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 mt-0.5 truncate">
              {formatCompactCurrency(res.financedAmount, cfg.currency)}
            </div>
          </div>

          <label className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5 flex flex-col">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">Rate (%)</span>
            <input
              type="number"
              min={0}
              max={40}
              step={0.1}
              value={cfg.annualRate}
              onChange={(e) => {
                const val = Math.min(40, Math.max(0, Number(e.target.value) || 0));
                onUpdateSlot(slotKey, { ...slot, config: { ...cfg, annualRate: val } });
              }}
              className="mt-0.5 w-full font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 bg-transparent focus:outline-none focus:text-sky-600 dark:focus:text-sky-400"
            />
          </label>

          <label className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5 flex flex-col">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {cfg.tenureUnit === 'years' ? 'Years' : 'Months'}
            </span>
            <input
              type="number"
              min={1}
              max={cfg.tenureUnit === 'years' ? 40 : 480}
              step={1}
              value={cfg.tenureValue}
              onChange={(e) => {
                const maxT = cfg.tenureUnit === 'years' ? 40 : 480;
                const val = Math.min(maxT, Math.max(1, Math.round(Number(e.target.value) || 1)));
                onUpdateSlot(slotKey, { ...slot, config: { ...cfg, tenureValue: val } });
              }}
              className="mt-0.5 w-full font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 bg-transparent focus:outline-none focus:text-sky-600 dark:focus:text-sky-400"
            />
          </label>
        </div>

        {/* Outputs */}
        <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-200/80 dark:border-slate-700/70">
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Monthly EMI</div>
            <div className="font-mono tabular-nums text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50 mt-0.5">
              {formatCurrency(res.monthlyEmi, cfg.currency)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Total Interest</div>
            <div className="font-mono tabular-nums text-sm sm:text-base font-bold text-amber-700 dark:text-amber-400 mt-0.5">
              {formatCurrency(res.totalInterest, cfg.currency)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Total Cost {isCheaper ? '· Lowest' : ''}
            </div>
            <div
              className={`font-mono tabular-nums text-sm sm:text-base font-bold mt-0.5 ${
                isCheaper ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-900 dark:text-slate-50'
              }`}
            >
              {formatCurrency(res.totalPayment, cfg.currency)}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <section
      id="compare-scenarios"
      aria-label="Compare loan scenarios side by side"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col gap-6"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50 tracking-tight">
            Compare Scenarios
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Save two different loan setups side-by-side or adjust rates and durations inline to see the cost impact.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => onSaveCurrentTo('A')}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Save Current as A
          </button>
          <button
            type="button"
            onClick={() => onSaveCurrentTo('B')}
            className="px-3 py-1.5 text-xs font-medium text-white dark:text-slate-950 bg-sky-600 dark:bg-sky-400 hover:bg-sky-700 dark:hover:bg-sky-300 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Save Current as B
          </button>
        </div>
      </div>

      {/* Scenario A & B Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {renderSlotCard(
          'A',
          scenarioA,
          resultA,
          'bg-sky-500',
          'border-slate-200 dark:border-slate-700'
        )}
        {renderSlotCard(
          'B',
          scenarioB,
          resultB,
          'bg-violet-500',
          'border-slate-200 dark:border-slate-700'
        )}
      </div>

      {/* Comparison Impact Summary */}
      <div className="bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-lg px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200 font-medium">
          <ArrowRightLeft className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
          {cheaperSlot ? (
            <span>
              <strong>Scenario {cheaperSlot}</strong> saves{' '}
              <strong className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {formatCurrency(savingsAmount, currentConfig.currency)}
              </strong>{' '}
              in total cost ({formatCurrency(interestSavingsAmount, currentConfig.currency)} interest difference).
            </span>
          ) : (
            <span>Both scenarios have the same total cost.</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums text-slate-600 dark:text-slate-300">
          <span>
            EMI Difference:{' '}
            <strong className="text-slate-900 dark:text-slate-50">
              {emiDiff >= 0 ? '+' : '−'}
              {formatCurrency(Math.abs(emiDiff), currentConfig.currency)}/mo
            </strong>
          </span>
          <span>
            Duration:{' '}
            <strong className="text-slate-900 dark:text-slate-50">
              {resultA.totalMonths}m vs {resultB.totalMonths}m
            </strong>
          </span>
        </div>
      </div>

      {/* Dynamic Side-by-Side Comparison Visualization */}
      <div className="flex flex-col gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
            Visual Cost Comparison
          </span>
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start sm:self-auto" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={chartTab === 'costs'}
              onClick={() => setChartTab('costs')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                chartTab === 'costs'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Total Cost Bars
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={chartTab === 'trajectory'}
              onClick={() => setChartTab('trajectory')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                chartTab === 'trajectory'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Payoff &amp; Interest Curves
            </button>
          </div>
        </div>

        {chartTab === 'costs' ? (
          <div className="flex flex-col gap-5 py-2">
            {/* Horizontal Stacked Cost Comparison Bars */}
            {[
              { key: 'A', slot: scenarioA, res: resultA, principalColor: 'bg-sky-600 dark:bg-sky-500' },
              { key: 'B', slot: scenarioB, res: resultB, principalColor: 'bg-violet-600 dark:bg-violet-500' },
            ].map(({ key, slot, res, principalColor }) => {
              const principalWidth = (res.financedAmount / maxTotalCost) * 100;
              const interestWidth = (res.totalInterest / maxTotalCost) * 100;
              return (
                <div key={key} className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      Scenario {key}: {slot.label}
                    </span>
                    <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      Principal {formatCurrency(res.financedAmount, slot.config.currency)} + Interest{' '}
                      <span className="text-amber-700 dark:text-amber-400 font-semibold">
                        {formatCurrency(res.totalInterest, slot.config.currency)}
                      </span>{' '}
                      = <strong className="text-slate-900 dark:text-slate-50">{formatCurrency(res.totalPayment, slot.config.currency)}</strong>
                    </span>
                  </div>
                  <div className="h-8 w-full bg-slate-100 dark:bg-slate-800 rounded-lg overflow-hidden flex">
                    <div
                      className={`${principalColor} h-full transition-all duration-300 flex items-center px-2.5 text-[11px] font-mono tabular-nums font-medium text-white overflow-hidden whitespace-nowrap`}
                      style={{ width: `${principalWidth}%` }}
                    >
                      {principalWidth > 18 ? formatCompactCurrency(res.financedAmount, slot.config.currency) : ''}
                    </div>
                    <div
                      className="bg-amber-500 dark:bg-amber-500 h-full transition-all duration-300 flex items-center px-2.5 text-[11px] font-mono tabular-nums font-medium text-slate-950 overflow-hidden whitespace-nowrap"
                      style={{ width: `${interestWidth}%` }}
                    >
                      {interestWidth > 14 ? formatCompactCurrency(res.totalInterest, slot.config.currency) : ''}
                    </div>
                  </div>
                </div>
              );
            })}

            <div className="flex flex-wrap items-center gap-5 text-xs text-slate-500 dark:text-slate-400 pt-1">
              <span className="inline-flex items-center gap-2">
                <span className="w-3 h-3 rounded-xs bg-sky-600 dark:bg-sky-500" aria-hidden="true" />
                Scenario A Principal
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="w-3 h-3 rounded-xs bg-violet-600 dark:bg-violet-500" aria-hidden="true" />
                Scenario B Principal
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="w-3 h-3 rounded-xs bg-amber-500" aria-hidden="true" />
                Total Interest Paid
              </span>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {/* Hover Readout */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg text-xs">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                Month {activeSampleMonth + 1}
              </span>
              <div className="flex flex-wrap items-center gap-5 font-mono tabular-nums">
                <span className="text-sky-700 dark:text-sky-400">
                  A Balance: {formatCurrency(rowA ? rowA.closingBalance : 0, scenarioA.config.currency)} · Int:{' '}
                  {formatCurrency(rowA ? rowA.cumulativeInterest : resultA.totalInterest, scenarioA.config.currency)}
                </span>
                <span className="text-violet-700 dark:text-violet-400">
                  B Balance: {formatCurrency(rowB ? rowB.closingBalance : 0, scenarioB.config.currency)} · Int:{' '}
                  {formatCurrency(rowB ? rowB.cumulativeInterest : resultB.totalInterest, scenarioB.config.currency)}
                </span>
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full h-auto min-w-[460px]"
                role="img"
                aria-label="Comparison of Scenario A and Scenario B remaining balance and cumulative interest"
                onMouseLeave={() => setHoveredMonthIdx(null)}
              >
                {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
                  const y = pad.top + innerH * (1 - tick);
                  const val = maxY * tick;
                  return (
                    <g key={tick}>
                      <line
                        x1={pad.left}
                        y1={y}
                        x2={svgW - pad.right}
                        y2={y}
                        className={tick === 0 ? 'stroke-slate-300 dark:stroke-slate-700' : 'stroke-slate-100 dark:stroke-slate-800'}
                        strokeWidth={1}
                      />
                      <text
                        x={pad.left - 8}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono"
                      >
                        {formatCompactCurrency(val, currentConfig.currency)}
                      </text>
                    </g>
                  );
                })}

                {/* Cumulative Interest Curves (dashed) */}
                <path d={intPathA} fill="none" stroke="#0284c7" strokeWidth={2} strokeDasharray="5 3" opacity={0.75} />
                <path d={intPathB} fill="none" stroke="#8b5cf6" strokeWidth={2} strokeDasharray="5 3" opacity={0.75} />

                {/* Remaining Balance Curves (solid) */}
                <path d={balPathA} fill="none" stroke="#0ea5e9" strokeWidth={2.5} />
                <path d={balPathB} fill="none" stroke="#a78bfa" strokeWidth={2.5} />

                {/* Scrubber */}
                {(() => {
                  const cx = getX(activeSampleMonth);
                  return (
                    <line
                      x1={cx}
                      y1={pad.top}
                      x2={cx}
                      y2={pad.top + innerH}
                      className="stroke-slate-400 dark:stroke-slate-600"
                      strokeWidth={1}
                      strokeDasharray="3 3"
                    />
                  );
                })()}

                {/* Hit slices */}
                {sampleIndices.map((mIdx, i) => {
                  const sliceW = innerW / Math.max(1, sampleIndices.length);
                  const sx = pad.left + i * sliceW;
                  return (
                    <rect
                      key={mIdx}
                      x={sx}
                      y={pad.top}
                      width={sliceW + 1}
                      height={innerH}
                      fill="transparent"
                      onMouseEnter={() => setHoveredMonthIdx(mIdx)}
                    />
                  );
                })}

                <text x={pad.left} y={svgH - 12} textAnchor="start" className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono">
                  Month 1
                </text>
                <text x={pad.left + innerW / 2} y={svgH - 12} textAnchor="middle" className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono">
                  Month {Math.ceil(maxMonths / 2)}
                </text>
                <text x={svgW - pad.right} y={svgH - 12} textAnchor="end" className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono">
                  Month {maxMonths}
                </text>
              </svg>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-5 text-xs text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-2">
                <span className="w-4 border-t-2 border-sky-500" aria-hidden="true" />
                Scenario A Balance
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="w-4 border-t-2 border-dashed border-sky-600" aria-hidden="true" />
                Scenario A Interest
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="w-4 border-t-2 border-violet-400" aria-hidden="true" />
                Scenario B Balance
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="w-4 border-t-2 border-dashed border-violet-500" aria-hidden="true" />
                Scenario B Interest
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
