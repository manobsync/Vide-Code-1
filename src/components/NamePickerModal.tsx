import { useState, type FormEvent } from 'react';
import { Check, X } from 'lucide-react';
import { SCHEMA_LIMITS } from '../lib/validation';

interface NamePickerModalProps {
  open: boolean;
  canDismiss: boolean;
  activeName: string | null;
  suggestions: string[];
  onSelectName: (name: string) => void;
  onClose: () => void;
}

export function NamePickerModal({
  open,
  canDismiss,
  activeName,
  suggestions,
  onSelectName,
  onClose,
}: NamePickerModalProps) {
  const [customName, setCustomName] = useState('');
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = customName.trim();
    if (!trimmed) {
      setError('Enter a name tag or tap one above.');
      return;
    }
    setError('');
    setCustomName('');
    onSelectName(trimmed);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#161B18]/45 backdrop-blur-[2px] p-0 sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="name-picker-title"
      onClick={canDismiss ? onClose : undefined}
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-[#E3E7E3] shadow-xl p-6 pb-8 sm:pb-6 animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-[#CBD2CB] rounded-full mx-auto mb-4 sm:hidden" />

        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="name-picker-title"
              className="font-display text-xl font-bold tracking-tight text-[#161B18]"
            >
              {canDismiss ? 'Switch name tag' : 'Who’s adding groceries?'}
            </h2>
            <p className="mt-1 text-sm text-[#4D5751]">
              Pick your name so everyone knows who added each item. No login needed.
            </p>
          </div>
          {canDismiss && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close name picker"
              className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-[#4D5751] hover:bg-[#F0F2F0] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <div className="mt-5">
          <div className="text-xs font-medium text-[#69746D] mb-2.5">
            Household members
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {suggestions.map((name) => {
              const isSelected =
                activeName !== null &&
                activeName.toLowerCase() === name.toLowerCase();
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => onSelectName(name)}
                  className={`min-h-[48px] px-4 py-2.5 rounded-xl border text-sm font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#EBF4EF] border-[#1F5E43] text-[#1F5E43]'
                      : 'bg-white border-[#E3E7E3] text-[#161B18] hover:border-[#CBD2CB] hover:bg-[#F7F8F7]'
                  }`}
                >
                  <span className="truncate">{name}</span>
                  {isSelected && <Check className="w-4 h-4 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 pt-5 border-t border-[#E3E7E3]">
          <label
            htmlFor="new-member-name"
            className="block text-xs font-medium text-[#69746D] mb-2"
          >
            Or add a new name
          </label>
          <div className="flex items-stretch gap-2">
            <input
              id="new-member-name"
              type="text"
              value={customName}
              onChange={(e) => {
                setCustomName(e.target.value);
                if (error) setError('');
              }}
              maxLength={SCHEMA_LIMITS.ADDED_BY_MAX}
              placeholder="e.g., Alex"
              className="flex-1 min-w-0 min-h-[44px] px-3.5 rounded-xl border border-[#CBD2CB] bg-white text-sm text-[#161B18] placeholder:text-[#69746D] focus:outline-none focus:ring-2 focus:ring-[#1F5E43]/25 focus:border-[#1F5E43]"
            />
            <button
              type="submit"
              className="min-h-[44px] px-5 rounded-xl bg-[#1F5E43] text-white text-sm font-semibold hover:bg-[#184B35] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              Use name
            </button>
          </div>
          {error && <p className="mt-1.5 text-xs text-[#B4342D]">{error}</p>}
        </form>

        <p className="mt-4 text-xs text-[#69746D]">
          Saved on this device only. You can switch anytime from the header.
        </p>
      </div>
    </div>
  );
}
