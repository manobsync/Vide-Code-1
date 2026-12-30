import { useMemo, useState, type FormEvent } from 'react';
import { AlertCircle, ArrowUpRight, PackageCheck, Plus, X } from 'lucide-react';
import type { GroceryItem, Staple, Store } from '../types/grocery';
import { normalizeLookup, SCHEMA_LIMITS } from '../lib/validation';

interface QuickAddComposerProps {
  stores: Store[];
  items: GroceryItem[];
  staples: Staple[];
  defaultStoreId: string | null;
  activeMemberName: string;
  compact?: boolean;
  onAddItem: (payload: {
    name: string;
    specs_note: string;
    store_id: string | null;
    linked_staple_id: string | null;
  }) => Promise<void>;
  onEditExistingItem: (item: GroceryItem) => void;
  onQuickAddSuccess?: () => void;
}

export function QuickAddComposer({
  stores,
  items,
  staples,
  defaultStoreId,
  activeMemberName,
  compact = false,
  onAddItem,
  onEditExistingItem,
  onQuickAddSuccess,
}: QuickAddComposerProps) {
  const [name, setName] = useState('');
  const [specsNote, setSpecsNote] = useState('');
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(defaultStoreId);
  const [linkedStapleId, setLinkedStapleId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Keep store selection synced only when defaultStoreId changes explicitly via key from parent
  const storeNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const store of stores) map.set(store.id, store.name);
    return map;
  }, [stores]);

  const queryNormalized = useMemo(() => normalizeLookup(name), [name]);

  // Dynamic duplicate detection against active items (Inbox + all Stores)
  const matchingActiveItems = useMemo(() => {
    if (queryNormalized.length < 2) return [];
    const matches = items.filter((item) => {
      const target = normalizeLookup(item.name);
      return target.includes(queryNormalized) || queryNormalized.includes(target);
    });
    return matches
      .sort((a, b) => {
        const aExact = normalizeLookup(a.name) === queryNormalized ? 0 : 1;
        const bExact = normalizeLookup(b.name) === queryNormalized ? 0 : 1;
        return aExact - bExact;
      })
      .slice(0, 3);
  }, [items, queryNormalized]);

  // Dynamic staple suggestions (specifically In Stock staples not already on active list)
  const matchingInStockStaples = useMemo(() => {
    if (queryNormalized.length < 2) return [];
    const activeLinkedIds = new Set(
      items.map((item) => item.linked_staple_id).filter(Boolean),
    );
    const activeNames = new Set(items.map((item) => normalizeLookup(item.name)));

    return staples
      .filter((staple) => {
        if (staple.status !== 'in_stock') return false;
        const stapleNorm = normalizeLookup(staple.name);
        if (activeLinkedIds.has(staple.id) || activeNames.has(stapleNorm)) {
          return false;
        }
        return (
          stapleNorm.includes(queryNormalized) || queryNormalized.includes(stapleNorm)
        );
      })
      .slice(0, 3);
  }, [staples, items, queryNormalized]);

  const targetLabel = selectedStoreId
    ? storeNameById.get(selectedStoreId) ?? 'Store'
    : 'Inbox';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Enter an item name.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await onAddItem({
        name: cleanName,
        specs_note: specsNote,
        store_id: selectedStoreId,
        linked_staple_id: linkedStapleId,
      });
      setName('');
      setSpecsNote('');
      setLinkedStapleId(null);
      if (onQuickAddSuccess) onQuickAddSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add item.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePullStaple = (staple: Staple) => {
    setName(staple.name);
    setSpecsNote(staple.specs_note);
    setLinkedStapleId(staple.id);
    setError('');
  };

  const clearForm = () => {
    setName('');
    setSpecsNote('');
    setLinkedStapleId(null);
    setError('');
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`bg-white border border-[#E3E7E3] rounded-2xl ${
        compact ? 'p-4' : 'p-5'
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <h2 className="font-display text-base font-semibold text-[#161B18]">
          Quick add
        </h2>
        <span className="text-xs text-[#69746D]">
          Adding as {activeMemberName}
        </span>
      </div>

      <div className="space-y-3">
        {/* Field 1: Item Name (required) */}
        <div className="relative">
          <label htmlFor="quick-add-name" className="sr-only">
            Item Name
          </label>
          <input
            id="quick-add-name"
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (linkedStapleId) setLinkedStapleId(null);
              if (error) setError('');
            }}
            maxLength={SCHEMA_LIMITS.ITEM_NAME_MAX}
            placeholder="Item name (e.g., Bananas, Milk)"
            autoComplete="off"
            className="w-full min-h-[46px] pl-3.5 pr-10 rounded-xl border border-[#CBD2CB] bg-white text-[15px] text-[#161B18] placeholder:text-[#69746D] focus:outline-none focus:ring-2 focus:ring-[#1F5E43]/25 focus:border-[#1F5E43]"
          />
          {name && (
            <button
              type="button"
              onClick={clearForm}
              aria-label="Clear item name"
              className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#69746D] hover:text-[#161B18] hover:bg-[#F0F2F0] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Dynamic Duplicate Match Prompt */}
        {matchingActiveItems.length > 0 && (
          <div className="rounded-xl border border-[#E5CFA3] bg-[#FDF4E3] p-3 space-y-2">
            {matchingActiveItems.map((match) => {
              const location = match.store_id
                ? storeNameById.get(match.store_id) ?? 'Store'
                : 'Inbox';
              return (
                <div
                  key={match.id}
                  className="flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#9A5B06]">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        Already on list: {match.name} ({location})
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#6B4A1A] truncate">
                      {match.specs_note
                        ? match.specs_note
                        : 'No note yet'}
                      {match.is_in_cart ? ' · In Cart' : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onEditExistingItem(match)}
                    className="min-h-[36px] px-3 rounded-lg border border-[#D4B47A] bg-white text-xs font-semibold text-[#7A4904] hover:bg-[#FFF9ED] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Edit note
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Dynamic In-Stock Staple Suggestion */}
        {matchingInStockStaples.length > 0 && (
          <div className="rounded-xl border border-[#C6DFD2] bg-[#EBF4EF] p-3 space-y-2">
            {matchingInStockStaples.map((staple) => (
              <div
                key={staple.id}
                className="flex items-start justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1F5E43]">
                    <PackageCheck className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      In Stock staple: {staple.name}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#2D5242] truncate">
                    {staple.specs_note
                      ? `Saved note: ${staple.specs_note}`
                      : 'No saved note yet'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handlePullStaple(staple)}
                  className="min-h-[36px] px-3 rounded-lg border border-[#9EC6B1] bg-white text-xs font-semibold text-[#1F5E43] hover:bg-[#F5FAF7] transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Use note
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Field 2: Specs / Note (optional) */}
        <div>
          <label htmlFor="quick-add-specs" className="sr-only">
            Specs or Note
          </label>
          <input
            id="quick-add-specs"
            type="text"
            value={specsNote}
            onChange={(e) => setSpecsNote(e.target.value)}
            maxLength={SCHEMA_LIMITS.SPECS_NOTE_MAX}
            placeholder="e.g., Kirkland, 1 gal, x2"
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E3E7E3] bg-[#F7F8F7] text-sm text-[#161B18] placeholder:text-[#69746D] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1F5E43]/25 focus:border-[#1F5E43]"
          />
          {linkedStapleId && (
            <p className="mt-1 text-xs text-[#1F5E43]">
              Linked to your staple inventory — checking it off and finishing the run will mark it In Stock.
            </p>
          )}
        </div>

        {/* Optional Store Selector Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 -mx-1 px-1">
          <button
            type="button"
            onClick={() => setSelectedStoreId(null)}
            className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedStoreId === null
                ? 'bg-[#161B18] text-white'
                : 'bg-[#F0F2F0] text-[#4D5751] hover:bg-[#E3E7E3] hover:text-[#161B18]'
            }`}
          >
            Unassigned (Inbox)
          </button>
          {stores.map((store) => {
            const active = selectedStoreId === store.id;
            return (
              <button
                key={store.id}
                type="button"
                onClick={() => setSelectedStoreId(store.id)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#161B18] text-white'
                    : 'bg-[#F0F2F0] text-[#4D5751] hover:bg-[#E3E7E3] hover:text-[#161B18]'
                }`}
              >
                {store.name}
              </button>
            );
          })}
        </div>

        {error && <p className="text-xs text-[#B4342D]">{error}</p>}

        <button
          type="submit"
          disabled={submitting}
          className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#1F5E43] text-white text-sm font-semibold hover:bg-[#184B35] active:scale-[0.99] disabled:opacity-60 transition-all flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {submitting ? 'Adding...' : `Add to ${targetLabel}`}
        </button>
      </div>
    </form>
  );
}
