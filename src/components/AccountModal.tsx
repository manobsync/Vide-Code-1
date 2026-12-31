import { LogOut, Play, ShieldCheck, X } from 'lucide-react';

interface AccountModalProps {
  open: boolean;
  displayName: string;
  email: string;
  onSignOut: () => void;
  onSwitchToDemo: () => void;
  onClose: () => void;
}

export function AccountModal({
  open,
  displayName,
  email,
  onSignOut,
  onSwitchToDemo,
  onClose,
}: AccountModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#161B18]/45 backdrop-blur-[2px] p-0 sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-[#E3E7E3] shadow-xl p-6 pb-8 sm:pb-6 animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-[#CBD2CB] rounded-full mx-auto mb-4 sm:hidden" />

        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="account-modal-title"
              className="font-display text-lg font-bold text-[#161B18]"
            >
              Signed in as {displayName}
            </h2>
            <p className="mt-0.5 text-sm text-[#4D5751] break-all">{email}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account menu"
            className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-[#4D5751] hover:bg-[#F0F2F0] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 p-3 rounded-xl bg-[#EBF4EF] border border-[#C6DFD2] flex items-start gap-2.5 text-xs text-[#1F5E43]">
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Connected to your private household list, synced in real time and restricted to authorized members.
          </span>
        </div>

        <div className="mt-5 space-y-2.5">
          <button
            type="button"
            onClick={onSwitchToDemo}
            className="w-full min-h-[44px] px-4 rounded-xl border border-[#E3E7E3] bg-[#F7F8F7] text-sm font-medium text-[#161B18] hover:bg-[#F0F2F0] transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4 text-[#1F5E43]" />
            Open demo sandbox
          </button>

          <button
            type="button"
            onClick={onSignOut}
            className="w-full min-h-[44px] px-4 rounded-xl border border-[#E5B3B0] bg-[#FCECEB] text-sm font-semibold text-[#B4342D] hover:bg-[#F9DFDD] transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}
