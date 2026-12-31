import { LogIn, Play, ShieldCheck } from 'lucide-react';

interface AccessGateProps {
  signingIn: boolean;
  authError: string | null;
  onSignIn: () => void;
  onEnterDemo: () => void;
}

export function AccessGate({
  signingIn,
  authError,
  onSignIn,
  onEnterDemo,
}: AccessGateProps) {
  return (
    <div className="min-h-screen bg-[#F7F8F7] text-[#161B18] flex flex-col">
      <header className="h-[56px] lg:h-16 border-b border-[#E3E7E3] bg-white/95 backdrop-blur-md">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <span className="font-display text-lg font-bold tracking-tight text-[#161B18] whitespace-nowrap">
            PantryRun
          </span>
          <button
            type="button"
            disabled={signingIn}
            onClick={onSignIn}
            className="min-h-[38px] px-3.5 rounded-xl border border-[#CBD2CB] bg-white text-xs sm:text-sm font-medium text-[#161B18] hover:bg-[#F0F2F0] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            <LogIn className="w-3.5 h-3.5 text-[#1F5E43]" />
            Sign in
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-16 flex flex-col justify-center">
        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1.2fr)_minmax(0,0.9fr)] gap-8 lg:gap-12 items-center">
          <div>
            <h1
              className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#161B18] leading-[1.12]"
              style={{ textWrap: 'balance' }}
            >
              One grocery list and staples tracker for a shared home.
            </h1>
            <p className="mt-4 text-[15px] sm:text-base text-[#4D5751] leading-relaxed max-w-xl">
              Drop items into an Inbox in seconds, sort them by store before a trip, check them off into a collapsible In Cart list in the aisle, and keep recurring staples synced automatically.
            </p>

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4 pt-5 border-t border-[#E3E7E3]">
              <div>
                <div className="text-sm font-semibold text-[#161B18]">Inbox</div>
                <p className="mt-0.5 text-xs text-[#4D5751]">
                  Two-field quick add with live duplicate checks.
                </p>
              </div>
              <div>
                <div className="text-sm font-semibold text-[#161B18]">Stores</div>
                <p className="mt-0.5 text-xs text-[#4D5751]">
                  Check items into Cart and clear the whole run in one tap.
                </p>
              </div>
              <div>
                <div className="text-sm font-semibold text-[#161B18]">Staples</div>
                <p className="mt-0.5 text-xs text-[#4D5751]">
                  Mark Low or Out to auto-add items back to Inbox.
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#E3E7E3] rounded-2xl p-6 shadow-xs space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#161B18]">
                Open PantryRun
              </h2>
              <p className="mt-1 text-sm text-[#4D5751]">
                Try every feature immediately in a local sandbox, or sign in to access the private household list.
              </p>
            </div>

            {authError && (
              <div
                role="alert"
                className="p-3 rounded-xl border border-[#E5B3B0] bg-[#FCECEB] text-xs text-[#8F2620] leading-relaxed"
              >
                {authError}
              </div>
            )}

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={onEnterDemo}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#1F5E43] text-white text-sm font-semibold hover:bg-[#184B35] active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                Try interactive demo
              </button>

              <button
                type="button"
                disabled={signingIn}
                onClick={onSignIn}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl border border-[#CBD2CB] bg-white text-[#161B18] text-sm font-semibold hover:bg-[#F7F8F7] active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <LogIn className="w-4 h-4 text-[#1F5E43]" />
                {signingIn ? 'Signing in...' : 'Sign in with Google'}
              </button>
            </div>

            <div className="pt-3 border-t border-[#ECEFEC] flex items-start gap-2 text-xs text-[#69746D]">
              <ShieldCheck className="w-4 h-4 text-[#1F5E43] shrink-0 mt-0.5" />
              <span>
                The live household list is private and restricted to authorized members. Demo mode stays strictly inside your browser.
              </span>
            </div>
          </div>
        </div>
      </main>

      <footer className="max-w-4xl w-full mx-auto px-4 sm:px-6 pb-10">
        <div className="pt-6 border-t border-[#E3E7E3]">
          <h2 className="font-display text-xs font-semibold text-[#161B18] mb-1.5">
            About PantryRun
          </h2>
          <p className="text-xs sm:text-[13px] text-[#4D5751] leading-relaxed max-w-3xl">
            I built PantryRun, a mobile-first shared household grocery list and staples tracker designed for fast, everyday use between two people with real-time syncing across phones. It solves the messy cycle of scattered texts, forgotten items, duplicate buys, and last-minute store runs by combining one quick Inbox for adding items, store-sorted lists with a clean In Cart checklist, and a 3-state Staples inventory for recurring essentials. It gives households one calm, reliable source of truth so anyone can drop an item in seconds, sort before a trip, and check things off smoothly in the aisle without extra friction.
          </p>
        </div>
      </footer>
    </div>
  );
}
