import React from 'react';
import { RotateCcw } from 'lucide-react';
import type { CurrencyCode, LoanConfig, LoanPresetId, TenureUnit } from '../types/emi';
import { CURRENCIES, PRESET_LABELS, formatCompactCurrency, formatCurrency } from '../utils/emiMath';

interface LoanControlsProps {
  config: LoanConfig;
  financedAmount: number;
  downPaymentPercent: number;
  isDark: boolean;
  onChange: (next: LoanConfig) => void;
  onResetDefaults: () => void;
}

const PRESET_IDS: LoanPresetId[] = ['home', 'car', 'personal', 'education'];
const CURRENCY_CODES: CurrencyCode[] = ['USD', 'INR', 'EUR', 'GBP'];

export const LoanControls: React.FC<LoanControlsProps> = ({
  config,
  financedAmount,
  downPaymentPercent,
  isDark,
  onChange,
  onResetDefaults,
}) => {
  const currencyMeta = CURRENCIES[config.currency];

  const maxTenure = config.tenureUnit === 'years' ? 40 : 480;
  const minTenure = 1;

  const handlePresetSelect = (presetId: LoanPresetId) => {
    const preset = currencyMeta.presets[presetId];
    onChange({
      ...config,
      presetId,
      loanAmount: preset.loanAmount,
      downPayment: preset.downPayment,
      annualRate: preset.rate,
      tenureValue: config.tenureUnit === 'years' ? preset.years : preset.years * 12,
    });
  };

  const handleCurrencyChange = (currency: CurrencyCode) => {
    if (currency === config.currency) return;
    const nextMeta = CURRENCIES[currency];
    const preset = nextMeta.presets[config.presetId];
    onChange({
      ...config,
      currency,
      loanAmount: preset.loanAmount,
      downPayment: preset.downPayment,
      annualRate: preset.rate,
      tenureValue: config.tenureUnit === 'years' ? preset.years : preset.years * 12,
    });
  };

  const handleTenureUnitChange = (unit: TenureUnit) => {
    if (unit === config.tenureUnit) return;
    const converted =
      unit === 'months'
        ? Math.min(480, Math.max(1, Math.round(config.tenureValue * 12)))
        : Math.min(40, Math.max(1, Math.round(config.tenureValue / 12)));
    onChange({
      ...config,
      tenureUnit: unit,
      tenureValue: converted,
    });
  };

  const trackNeutral = isDark ? '#1e293b' : '#e2e8f0';
  const amountSliderMax = Math.max(currencyMeta.maxLoanAmount, config.loanAmount);
  const amountPercent = Math.min(100, Math.max(0, (config.loanAmount / amountSliderMax) * 100));
  const downSliderMax = Math.max(1, config.loanAmount);
  const downPercentSlider = Math.min(100, Math.max(0, (config.downPayment / downSliderMax) * 100));
  const ratePercent = Math.min(100, Math.max(0, ((config.annualRate - 0.5) / (25 - 0.5)) * 100));
  const tenurePercent = Math.min(
    100,
    Math.max(0, ((config.tenureValue - minTenure) / (maxTenure - minTenure)) * 100)
  );

  return (
    <section
      aria-label="Loan calculator inputs"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col gap-6"
    >
      {/* Header Row */}
      <div className="flex items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50 tracking-tight">Loan Details</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Enter your values or move the sliders</p>
        </div>
        <button
          type="button"
          onClick={onResetDefaults}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-50 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          Reset
        </button>
      </div>

      {/* Presets & Currency */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Quick Presets</span>
          <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg" role="group" aria-label="Currency">
            {CURRENCY_CODES.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => handleCurrencyChange(code)}
                className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  config.currency === code
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-50 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {CURRENCIES[code].symbol} {code}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg" role="group" aria-label="Loan type presets">
          {PRESET_IDS.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => handlePresetSelect(id)}
              className={`px-2 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap truncate cursor-pointer ${
                config.presetId === id
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-50 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {PRESET_LABELS[id]}
            </button>
          ))}
        </div>
      </div>

      {/* 1. Loan Amount */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="loan-amount-input" className="text-sm font-medium text-slate-800 dark:text-slate-200">
            Loan Amount
          </label>
          <div className="relative flex items-center">
            <span className="absolute left-3 text-sm font-mono text-slate-500 dark:text-slate-400 pointer-events-none">
              {currencyMeta.symbol}
            </span>
            <input
              id="loan-amount-input"
              type="number"
              min={0}
              step={currencyMeta.amountStep / 5}
              value={config.loanAmount || ''}
              onChange={(e) => {
                const nextLoan = Math.max(0, Number(e.target.value) || 0);
                onChange({
                  ...config,
                  loanAmount: nextLoan,
                  downPayment: Math.min(config.downPayment, nextLoan),
                });
              }}
              className="w-40 pl-7 pr-3 py-2 text-right font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-50 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-sky-600 dark:focus:border-sky-400 focus:bg-white dark:focus:bg-slate-900 transition-colors"
            />
          </div>
        </div>
        <input
          type="range"
          aria-label="Loan Amount Slider"
          min={currencyMeta.amountStep}
          max={amountSliderMax}
          step={currencyMeta.amountStep}
          value={Math.min(amountSliderMax, Math.max(0, config.loanAmount))}
          onChange={(e) => {
            const nextLoan = Number(e.target.value);
            onChange({
              ...config,
              loanAmount: nextLoan,
              downPayment: Math.min(config.downPayment, nextLoan),
            });
          }}
          style={{
            background: `linear-gradient(to right, #0284c7 0%, #0284c7 ${amountPercent}%, ${trackNeutral} ${amountPercent}%, ${trackNeutral} 100%)`,
          }}
          className="emi-slider w-full"
        />
        <div className="flex justify-between text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
          <span>{formatCompactCurrency(currencyMeta.amountStep, config.currency)}</span>
          <span>{formatCompactCurrency(amountSliderMax / 2, config.currency)}</span>
          <span>{formatCompactCurrency(amountSliderMax, config.currency)}</span>
        </div>
      </div>

      {/* 2. Down Payment */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="down-payment-input" className="text-sm font-medium text-slate-800 dark:text-slate-200">
            Down Payment
          </label>
          <div className="relative flex items-center">
            <span className="absolute left-3 text-sm font-mono text-slate-500 dark:text-slate-400 pointer-events-none">
              {currencyMeta.symbol}
            </span>
            <input
              id="down-payment-input"
              type="number"
              min={0}
              max={config.loanAmount}
              step={currencyMeta.amountStep / 5}
              value={config.downPayment || ''}
              placeholder="0"
              onChange={(e) => {
                const raw = Math.max(0, Number(e.target.value) || 0);
                onChange({
                  ...config,
                  downPayment: Math.min(config.loanAmount, raw),
                });
              }}
              className="w-40 pl-7 pr-3 py-2 text-right font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-50 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-sky-600 dark:focus:border-sky-400 focus:bg-white dark:focus:bg-slate-900 transition-colors"
            />
          </div>
        </div>
        <input
          type="range"
          aria-label="Down Payment Slider"
          min={0}
          max={downSliderMax}
          step={Math.max(100, Math.round(downSliderMax / 100))}
          value={Math.min(downSliderMax, Math.max(0, config.downPayment))}
          onChange={(e) => onChange({ ...config, downPayment: Number(e.target.value) })}
          style={{
            background: `linear-gradient(to right, #8b5cf6 0%, #8b5cf6 ${downPercentSlider}%, ${trackNeutral} ${downPercentSlider}%, ${trackNeutral} 100%)`,
          }}
          className="emi-slider w-full"
        />
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>{downPaymentPercent.toFixed(0)}% down payment</span>
          <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200 font-medium">
            Financed: {formatCurrency(financedAmount, config.currency)}
          </span>
        </div>
      </div>

      {/* 3. Rate of Interest */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="rate-input" className="text-sm font-medium text-slate-800 dark:text-slate-200">
            Rate of Interest (p.a.)
          </label>
          <div className="relative flex items-center">
            <input
              id="rate-input"
              type="number"
              min={0}
              max={40}
              step={0.1}
              value={config.annualRate}
              onChange={(e) => {
                const val = Number(e.target.value);
                onChange({ ...config, annualRate: Number.isFinite(val) ? Math.min(40, Math.max(0, val)) : 0 });
              }}
              className="w-28 pl-3 pr-7 py-2 text-right font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-50 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-sky-600 dark:focus:border-sky-400 focus:bg-white dark:focus:bg-slate-900 transition-colors"
            />
            <span className="absolute right-3 text-sm font-mono text-slate-500 dark:text-slate-400 pointer-events-none">%</span>
          </div>
        </div>
        <input
          type="range"
          aria-label="Rate of Interest Slider"
          min={0.5}
          max={25}
          step={0.1}
          value={Math.min(25, Math.max(0.5, config.annualRate))}
          onChange={(e) => onChange({ ...config, annualRate: Number(e.target.value) })}
          style={{
            background: `linear-gradient(to right, #d97706 0%, #d97706 ${ratePercent}%, ${trackNeutral} ${ratePercent}%, ${trackNeutral} 100%)`,
          }}
          className="emi-slider w-full"
        />
        <div className="flex justify-between text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
          <span>0.5%</span>
          <span>12.5%</span>
          <span>25.0%</span>
        </div>
      </div>

      {/* 4. Time Duration */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="tenure-input" className="text-sm font-medium text-slate-800 dark:text-slate-200">
            Time Duration
          </label>
          <div className="flex items-center gap-2">
            <input
              id="tenure-input"
              type="number"
              min={minTenure}
              max={maxTenure}
              step={1}
              value={config.tenureValue || ''}
              onChange={(e) => {
                const val = Math.round(Number(e.target.value));
                onChange({
                  ...config,
                  tenureValue: Number.isFinite(val) ? Math.min(maxTenure, Math.max(1, val)) : 1,
                });
              }}
              className="w-20 px-3 py-2 text-right font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-50 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-sky-600 dark:focus:border-sky-400 focus:bg-white dark:focus:bg-slate-900 transition-colors"
            />
            <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg" role="group" aria-label="Duration unit">
              <button
                type="button"
                onClick={() => handleTenureUnitChange('years')}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  config.tenureUnit === 'years'
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-50 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Years
              </button>
              <button
                type="button"
                onClick={() => handleTenureUnitChange('months')}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  config.tenureUnit === 'months'
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-50 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Months
              </button>
            </div>
          </div>
        </div>
        <input
          type="range"
          aria-label="Time Duration Slider"
          min={minTenure}
          max={maxTenure}
          step={1}
          value={Math.min(maxTenure, Math.max(minTenure, config.tenureValue))}
          onChange={(e) => onChange({ ...config, tenureValue: Number(e.target.value) })}
          style={{
            background: `linear-gradient(to right, #0284c7 0%, #0284c7 ${tenurePercent}%, ${trackNeutral} ${tenurePercent}%, ${trackNeutral} 100%)`,
          }}
          className="emi-slider w-full"
        />
        <div className="flex justify-between text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
          <span>{config.tenureUnit === 'years' ? '1 year' : '1 month'}</span>
          <span>{config.tenureUnit === 'years' ? '20 years' : '240 months'}</span>
          <span>{config.tenureUnit === 'years' ? '40 years' : '480 months'}</span>
        </div>
      </div>
    </section>
  );
};
