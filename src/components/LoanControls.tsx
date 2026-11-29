import React from 'react';
import { RotateCcw } from 'lucide-react';
import type { CurrencyCode, LoanConfig, LoanPresetId, TenureUnit } from '../types/emi';
import { CURRENCIES, PRESET_LABELS, formatCompactCurrency, formatCurrency } from '../utils/emiMath';

interface LoanControlsProps {
  config: LoanConfig;
  onChange: (next: LoanConfig) => void;
  onResetDefaults: () => void;
  interestSaved: number;
  monthsSaved: number;
}

const PRESET_IDS: LoanPresetId[] = ['home', 'auto', 'personal', 'education'];
const CURRENCY_CODES: CurrencyCode[] = ['USD', 'INR', 'EUR', 'GBP'];

export const LoanControls: React.FC<LoanControlsProps> = ({
  config,
  onChange,
  onResetDefaults,
  interestSaved,
  monthsSaved,
}) => {
  const currencyMeta = CURRENCIES[config.currency];

  const maxTenure = config.tenureUnit === 'years' ? 40 : 480;
  const minTenure = 1;

  const handlePresetSelect = (presetId: LoanPresetId) => {
    const preset = currencyMeta.presets[presetId];
    onChange({
      ...config,
      presetId,
      principal: preset.principal,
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
      principal: preset.principal,
      annualRate: preset.rate,
      tenureValue: config.tenureUnit === 'years' ? preset.years : preset.years * 12,
      extraMonthlyPayment: 0,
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

  const principalSliderMax = Math.max(currencyMeta.maxPrincipal, config.principal);
  const principalPercent = Math.min(100, Math.max(0, (config.principal / principalSliderMax) * 100));
  const ratePercent = Math.min(100, Math.max(0, ((config.annualRate - 0.5) / (25 - 0.5)) * 100));
  const tenurePercent = Math.min(
    100,
    Math.max(0, ((config.tenureValue - minTenure) / (maxTenure - minTenure)) * 100)
  );

  return (
    <section
      aria-label="Loan parameters"
      className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col gap-6"
    >
      {/* Header Row */}
      <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 tracking-tight">Loan Parameters</h2>
          <p className="text-xs text-slate-500 mt-0.5">Adjust principal, interest rate, tenure, and prepayments</p>
        </div>
        <button
          type="button"
          onClick={onResetDefaults}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-emerald-600"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          Reset
        </button>
      </div>

      {/* Loan Presets & Currency */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-600">Loan Type</span>
          <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg" role="group" aria-label="Currency">
            {CURRENCY_CODES.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => handleCurrencyChange(code)}
                className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  config.currency === code
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {CURRENCIES[code].symbol} {code}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-slate-100 rounded-lg" role="group" aria-label="Loan presets">
          {PRESET_IDS.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => handlePresetSelect(id)}
              className={`px-2.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap truncate ${
                config.presetId === id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {PRESET_LABELS[id].replace(' Loan', '')}
            </button>
          ))}
        </div>
      </div>

      {/* Principal Amount */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="principal-input" className="text-sm font-medium text-slate-700">
            Loan Principal
          </label>
          <div className="relative flex items-center">
            <span className="absolute left-3 text-sm font-mono text-slate-500 pointer-events-none">
              {currencyMeta.symbol}
            </span>
            <input
              id="principal-input"
              type="number"
              min={1000}
              step={currencyMeta.principalStep / 5}
              value={config.principal || ''}
              onChange={(e) => {
                const val = Number(e.target.value);
                onChange({ ...config, principal: Number.isFinite(val) ? Math.max(0, val) : 0 });
              }}
              className="w-40 pl-7 pr-3 py-1.5 text-right font-mono tabular-nums text-sm font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600 focus:bg-white transition-colors"
            />
          </div>
        </div>
        <input
          type="range"
          aria-label="Loan Principal Slider"
          min={currencyMeta.principalStep}
          max={principalSliderMax}
          step={currencyMeta.principalStep}
          value={Math.min(principalSliderMax, Math.max(currencyMeta.principalStep, config.principal))}
          onChange={(e) => onChange({ ...config, principal: Number(e.target.value) })}
          style={{
            background: `linear-gradient(to right, #059669 0%, #059669 ${principalPercent}%, #e2e8f0 ${principalPercent}%, #e2e8f0 100%)`,
          }}
          className="emi-slider w-full"
        />
        <div className="flex justify-between text-[11px] font-mono tabular-nums text-slate-400">
          <span>{formatCompactCurrency(currencyMeta.principalStep, config.currency)}</span>
          <span>{formatCompactCurrency(principalSliderMax / 2, config.currency)}</span>
          <span>{formatCompactCurrency(principalSliderMax, config.currency)}</span>
        </div>
      </div>

      {/* Annual Interest Rate */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="rate-input" className="text-sm font-medium text-slate-700">
            Interest Rate (p.a.)
          </label>
          <div className="relative flex items-center">
            <input
              id="rate-input"
              type="number"
              min={0}
              max={40}
              step={0.05}
              value={config.annualRate}
              onChange={(e) => {
                const val = Number(e.target.value);
                onChange({ ...config, annualRate: Number.isFinite(val) ? Math.min(40, Math.max(0, val)) : 0 });
              }}
              className="w-28 pl-3 pr-7 py-1.5 text-right font-mono tabular-nums text-sm font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600 focus:bg-white transition-colors"
            />
            <span className="absolute right-3 text-sm font-mono text-slate-500 pointer-events-none">%</span>
          </div>
        </div>
        <input
          type="range"
          aria-label="Annual Interest Rate Slider"
          min={0.5}
          max={25}
          step={0.05}
          value={Math.min(25, Math.max(0.5, config.annualRate))}
          onChange={(e) => onChange({ ...config, annualRate: Number(e.target.value) })}
          style={{
            background: `linear-gradient(to right, #d97706 0%, #d97706 ${ratePercent}%, #e2e8f0 ${ratePercent}%, #e2e8f0 100%)`,
          }}
          className="emi-slider w-full"
        />
        <div className="flex justify-between text-[11px] font-mono tabular-nums text-slate-400">
          <span>0.5%</span>
          <span>12.5%</span>
          <span>25.0%</span>
        </div>
      </div>

      {/* Loan Tenure */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="tenure-input" className="text-sm font-medium text-slate-700">
            Loan Tenure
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
              className="w-20 px-3 py-1.5 text-right font-mono tabular-nums text-sm font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600 focus:bg-white transition-colors"
            />
            <div className="flex items-center p-0.5 bg-slate-100 rounded-lg" role="group" aria-label="Tenure unit">
              <button
                type="button"
                onClick={() => handleTenureUnitChange('years')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  config.tenureUnit === 'years'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Yr
              </button>
              <button
                type="button"
                onClick={() => handleTenureUnitChange('months')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  config.tenureUnit === 'months'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Mo
              </button>
            </div>
          </div>
        </div>
        <input
          type="range"
          aria-label="Loan Tenure Slider"
          min={minTenure}
          max={maxTenure}
          step={1}
          value={Math.min(maxTenure, Math.max(minTenure, config.tenureValue))}
          onChange={(e) => onChange({ ...config, tenureValue: Number(e.target.value) })}
          style={{
            background: `linear-gradient(to right, #0f172a 0%, #0f172a ${tenurePercent}%, #e2e8f0 ${tenurePercent}%, #e2e8f0 100%)`,
          }}
          className="emi-slider w-full"
        />
        <div className="flex justify-between text-[11px] font-mono tabular-nums text-slate-400">
          <span>{config.tenureUnit === 'years' ? '1 yr' : '1 mo'}</span>
          <span>{config.tenureUnit === 'years' ? '20 yrs' : '240 mos'}</span>
          <span>{config.tenureUnit === 'years' ? '40 yrs' : '480 mos'}</span>
        </div>
      </div>

      {/* Start Date & Extra Monthly Prepayment */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="start-month-input" className="text-xs font-medium text-slate-600">
            First EMI Month
          </label>
          <input
            id="start-month-input"
            type="month"
            value={config.startDate}
            onChange={(e) => {
              if (e.target.value) {
                onChange({ ...config, startDate: e.target.value });
              }
            }}
            className="px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600 focus:bg-white transition-colors"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="extra-payment-input" className="text-xs font-medium text-slate-600">
            Extra Monthly Prepayment
          </label>
          <div className="relative flex items-center">
            <span className="absolute left-3 text-sm font-mono text-slate-500 pointer-events-none">
              {currencyMeta.symbol}
            </span>
            <input
              id="extra-payment-input"
              type="number"
              min={0}
              step={currencyMeta.principalStep / 50}
              value={config.extraMonthlyPayment || ''}
              placeholder="0"
              onChange={(e) => {
                const val = Number(e.target.value);
                onChange({ ...config, extraMonthlyPayment: Number.isFinite(val) ? Math.max(0, val) : 0 });
              }}
              className="w-full pl-7 pr-3 py-2 text-right font-mono tabular-nums text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600 focus:bg-white transition-colors"
            />
          </div>
        </div>
      </div>

      {config.extraMonthlyPayment > 0 && (interestSaved > 0 || monthsSaved > 0) && (
        <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg px-3.5 py-2.5 text-xs text-emerald-900 flex flex-wrap items-center justify-between gap-2">
          <span>
            Prepayment saves <strong className="font-mono tabular-nums">{formatCurrency(interestSaved, config.currency)}</strong> in interest
          </span>
          <span className="font-mono tabular-nums font-medium">
            {monthsSaved} {monthsSaved === 1 ? 'month' : 'months'} earlier payoff
          </span>
        </div>
      )}
    </section>
  );
};
