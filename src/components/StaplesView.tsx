import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CircleOff,
  Pencil,
  Plus,
} from 'lucide-react';
import type { GroceryItem, Staple, StapleStatus, Store } from '../types/grocery';
import { normalizeLookup } from '../lib/validation';

interface StaplesViewProps {
  staples: Staple[];
  items: GroceryItem[];
  stores: Store[];
  onChangeStatus: (staple: Staple, nextStatus: StapleStatus) => Promise<void>;
  onAddStaple: () => void;
  onEditStaple: (staple: Staple) => void;
}

type StapleFilter = 'all' | 'needs_restock' | 'in_stock';

const STATUS_OPTIONS: {
  value: StapleStatus;
  label: string;
  activeClass: string;
  icon: typeof CheckCircle2;
}[] = [
  {
    value: 'in_stock',
    label: 'In Stock',
    activeClass: 'bg-[#EBF4EF] text-[#1F5E43] border-[#9EC6B1]',
    icon: CheckCircle2,
  },
  {
    value: 'running_low',
    label: 'Running Low',
    activeClass: 'bg-[#FDF4E3] text-[#9A5B06] border-[#DFC086]',
    icon: AlertTriangle,
  },
  {
    value: 'out',
    label: 'Out',
    activeClass: 'bg-[#FCECEB] text-[#B4342D] border-[#E5B3B0]',
    icon: CircleOff,
  },
];

export function StaplesView({
  staples,
  items,
  stores,
  onChangeStatus,
  onAddStaple,
  onEditStaple,
}: StaplesViewProps) {
  const [filter, setFilter] = useState<StapleFilter>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const storeNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const store of stores) map.set(store.id, store.name);
    return map;
  }, [stores]);

  const activeMatchByStapleId = useMemo(() => {
    const map = new Map<string, GroceryItem>();
    for (const staple of staples) {
      const match =
        items.find((item) => item.linked_staple_id === staple.id) ??
        items.find(
          (item) => normalizeLookup(item.name) === normalizeLookup(staple.name),
        );
      if (match) map.set(staple.id, match);
    }
    return map;
  }, [staples, items]);

  const counts = useMemo(() => {
    let needsRestock = 0;
    let inStock = 0;
    for (const s of staples) {
      if (s.status === 'in_stock') inStock += 1;
      else needsRestock += 1;
    }
    return { all: staples.length, needsRestock, inStock };
  }, [staples]);

  const visibleStaples = useMemo(() => {
    const filtered = staples.filter((s) => {
      if (filter === 'needs_restock') return s.status !== 'in_stock';
      if (filter === 'in_stock') return s.status === 'in_stock';
      return true;
    });
    // Float Out and Running Low to the top when viewing All
    const rank = { out: 0, running_low: 1, in_stock: 2 } as const;
    return [...filtered].sort((a, b) => {
      if (rank[a.status] !== rank[b.status]) return rank[a.status] - rank[b.status];
      return a.name.localeCompare(b.name);
    });
  }, [staples, filter]);

  const handleToggle = async (staple: Staple, nextStatus: StapleStatus) => {
    if (staple.status === nextStatus) return;
    setBusyId(staple.id);
    try {
      await onChangeStatus(staple, nextStatus);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#161B18]">
            Staples
          </h1>
          <p className="mt-0.5 text-sm text-[#4D5751]">
            Recurring bulk, fridge, and household essentials only. Tapping Running Low or Out adds them to Inbox.
          </p>
        </div>

        <button
          type="button"
          onClick={onAddStaple}
          className="min-h-[44px] px-4 rounded-xl bg-[#1F5E43] text-white text-sm font-semibold hover:bg-[#184B35] active:scale-[0.99] transition-all inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add staple
        </button>
      </div>

      {/* Functional segmented filter control */}
      <div className="inline-flex items-center gap-1 p-1 bg-[#EAEFEA] rounded-xl max-w-full overflow-x-auto">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`min-h-[36px] px-3.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap tabular-nums cursor-pointer ${
            filter === 'all'
              ? 'bg-white text-[#161B18] shadow-xs'
              : 'text-[#4D5751] hover:text-[#161B18]'
          }`}
        >
          All ({counts.all})
        </button>
        <button
          type="button"
          onClick={() => setFilter('needs_restock')}
          className={`min-h-[36px] px-3.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap tabular-nums cursor-pointer ${
            filter === 'needs_restock'
              ? 'bg-white text-[#161B18] shadow-xs'
              : 'text-[#4D5751] hover:text-[#161B18]'
          }`}
        >
          Needs restock ({counts.needsRestock})
        </button>
        <button
          type="button"
          onClick={() => setFilter('in_stock')}
          className={`min-h-[36px] px-3.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap tabular-nums cursor-pointer ${
            filter === 'in_stock'
              ? 'bg-white text-[#161B18] shadow-xs'
              : 'text-[#4D5751] hover:text-[#161B18]'
          }`}
        >
          In Stock ({counts.inStock})
        </button>
      </div>

      {visibleStaples.length === 0 ? (
        <div className="bg-white border border-[#E3E7E3] rounded-2xl p-8 text-center">
          <h3 className="font-display text-base font-semibold text-[#161B18]">
            {filter === 'needs_restock'
              ? 'Everything is stocked'
              : filter === 'in_stock'
              ? 'No staples marked In Stock'
              : 'No staples tracked yet'}
          </h3>
          <p className="mt-1 text-sm text-[#4D5751]">
            {filter === 'all'
              ? 'Add everyday essentials like rice, oil, milk, paper towels, or detergent.'
              : 'Try switching filters above to view all staples.'}
          </p>
        </div>
      ) : (
        <div className="bg-white border border-[#E3E7E3] rounded-2xl divide-y divide-[#ECEFEC] overflow-hidden">
          {visibleStaples.map((staple) => {
            const defaultStoreName = staple.default_store_id
              ? storeNameById.get(staple.default_store_id) ?? null
              : null;
            const activeListMatch = activeMatchByStapleId.get(staple.id) ?? null;
            const activeLocation = activeListMatch
              ? activeListMatch.store_id
                ? storeNameById.get(activeListMatch.store_id) ?? 'Store'
                : 'Inbox'
              : null;
            const isBusy = busyId === staple.id;

            return (
              <div key={staple.id} className="p-4 sm:px-5 sm:py-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-[15px] text-[#161B18] leading-snug">
                      {staple.name}
                    </div>
                    {staple.specs_note && (
                      <div className="mt-0.5 text-sm text-[#4D5751] leading-snug">
                        {staple.specs_note}
                      </div>
                    )}
                    <div className="mt-1 text-xs text-[#69746D]">
                      {defaultStoreName
                        ? `Usually at ${defaultStoreName}`
                        : 'No default store'}
                      {activeLocation ? ` · On ${activeLocation} list` : ''}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onEditStaple(staple)}
                    aria-label={`Edit ${staple.name}`}
                    className="min-h-[40px] min-w-[40px] -mr-2 -mt-1 flex items-center justify-center rounded-xl text-[#69746D] hover:bg-[#F0F2F0] hover:text-[#161B18] shrink-0 cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                </div>

                {/* 3-State Status Toggle (icon + label, accessible & tactile) */}
                <div
                  className="mt-3 grid grid-cols-3 gap-1.5"
                  role="group"
                  aria-label={`${staple.name} stock status`}
                >
                  {STATUS_OPTIONS.map((option) => {
                    const isSelected = staple.status === option.value;
                    const Icon = option.icon;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleToggle(staple, option.value)}
                        aria-pressed={isSelected}
                        className={`min-h-[40px] px-2 py-2 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 transition-all whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                          isSelected
                            ? option.activeClass
                            : 'bg-[#F7F8F7] border-[#E3E7E3] text-[#4D5751] hover:bg-[#F0F2F0] hover:text-[#161B18]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{option.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
