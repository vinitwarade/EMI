import React, { useState } from 'react';
import { BookmarkPlus, Trash2 } from 'lucide-react';
import type { SavedLoanScenario } from '../types/emi';
import { formatCompactCurrency } from '../utils/emiMath';

interface LoanScenarioBarProps {
  scenarios: SavedLoanScenario[];
  activeId: string;
  currentName: string;
  onSelectScenario: (id: string) => void;
  onSaveAsNew: (name: string) => void;
  onDeleteScenario: (id: string) => void;
}

export const LoanScenarioBar: React.FC<LoanScenarioBarProps> = ({
  scenarios,
  activeId,
  currentName,
  onSelectScenario,
  onSaveAsNew,
  onDeleteScenario,
}) => {
  const [isAdding, setIsAdding] = useState(false);
  const [draftName, setDraftName] = useState('');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draftName.trim();
    if (!cleaned) return;
    onSaveAsNew(cleaned);
    setDraftName('');
    setIsAdding(false);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-slate-500 mr-1 whitespace-nowrap">Saved Trackers:</span>
        {scenarios.map((item) => {
          const isActive = item.config.id === activeId;
          const paidCount = Object.values(item.payments).filter((p) => p.paid).length;
          return (
            <div key={item.config.id} className="inline-flex items-center">
              <button
                type="button"
                onClick={() => onSelectScenario(item.config.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {item.config.name}
                <span className={`ml-1.5 font-mono tabular-nums ${isActive ? 'text-slate-300' : 'text-slate-500'}`}>
                  · {formatCompactCurrency(item.config.principal, item.config.currency)}
                  {paidCount > 0 ? ` (${paidCount} paid)` : ''}
                </span>
              </button>
              {scenarios.length > 1 && isActive && (
                <button
                  type="button"
                  onClick={() => onDeleteScenario(item.config.id)}
                  title={`Delete ${item.config.name}`}
                  aria-label={`Delete ${item.config.name}`}
                  className="ml-1 p-1.5 text-slate-400 hover:text-rose-600 rounded-md transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {isAdding ? (
        <form onSubmit={handleSave} className="flex items-center gap-2">
          <input
            type="text"
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            placeholder={`e.g. ${currentName} 2`}
            autoFocus
            className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
          />
          <button
            type="submit"
            className="px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Save
          </button>
          <button
            type="button"
            onClick={() => {
              setIsAdding(false);
              setDraftName('');
            }}
            className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            Cancel
          </button>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setIsAdding(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
          Save New Loan
        </button>
      )}
    </div>
  );
};
