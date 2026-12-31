import { Check, X } from 'lucide-react';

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
  if (!open) return null;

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
              Tap your name so it&apos;s clear who added each item. No login needed.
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

        <div className="mt-6 grid grid-cols-2 gap-3">
          {suggestions.map((name) => {
            const isSelected =
              activeName !== null &&
              activeName.toLowerCase() === name.toLowerCase();
            return (
              <button
                key={name}
                type="button"
                onClick={() => onSelectName(name)}
                className={`min-h-[56px] px-4 py-3 rounded-xl border text-base font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#EBF4EF] border-[#1F5E43] text-[#1F5E43]'
                    : 'bg-white border-[#E3E7E3] text-[#161B18] hover:border-[#1F5E43] hover:bg-[#F7F8F7]'
                }`}
              >
                <span className="truncate">{name}</span>
                {isSelected && <Check className="w-4 h-4 shrink-0" />}
              </button>
            );
          })}
        </div>

        <p className="mt-5 text-xs text-[#69746D]">
          Saved on this device. You can switch anytime from the header.
        </p>
      </div>
    </div>
  );
}
