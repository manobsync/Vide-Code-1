import { Inbox, Pencil } from 'lucide-react';
import type { GroceryItem, Staple, Store } from '../types/grocery';
import { QuickAddComposer } from './QuickAddComposer';

interface InboxViewProps {
  stores: Store[];
  items: GroceryItem[];
  staples: Staple[];
  activeMemberName: string;
  onAddItem: (payload: {
    name: string;
    specs_note: string;
    store_id: string | null;
    linked_staple_id: string | null;
  }) => Promise<void>;
  onAssignStore: (itemId: string, storeId: string) => Promise<void>;
  onEditItem: (item: GroceryItem) => void;
}

export function InboxView({
  stores,
  items,
  staples,
  activeMemberName,
  onAddItem,
  onAssignStore,
  onEditItem,
}: InboxViewProps) {
  const inboxItems = items.filter((item) => item.store_id === null);
  const storeCount = stores.length;
  const assignedCount = items.length - inboxItems.length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[380px_minmax(0,1fr)] gap-6 lg:gap-8 items-start">
      {/* Left column on desktop / Top on mobile: Quick Add */}
      <div className="lg:sticky lg:top-20 space-y-4">
        <QuickAddComposer
          key="inbox-composer"
          stores={stores}
          items={items}
          staples={staples}
          defaultStoreId={null}
          activeMemberName={activeMemberName}
          onAddItem={onAddItem}
          onEditExistingItem={onEditItem}
        />

        {/* Quiet summary line on desktop only */}
        <p className="hidden lg:block px-1 text-xs text-[#69746D] tabular-nums leading-relaxed">
          {inboxItems.length} waiting in Inbox · {assignedCount} sorted across {storeCount}{' '}
          {storeCount === 1 ? 'store' : 'stores'}
        </p>
      </div>

      {/* Right column on desktop / Main list on mobile: Unassigned items */}
      <section aria-label="Unassigned Inbox items" className="min-w-0">
        <div className="flex items-baseline justify-between gap-4 mb-3">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#161B18]">
              Inbox
            </h1>
            <p className="mt-0.5 text-sm text-[#4D5751]">
              Drop items here fast, then tap a store before your trip.
            </p>
          </div>
          <span className="text-sm font-medium text-[#69746D] tabular-nums whitespace-nowrap shrink-0">
            {inboxItems.length} {inboxItems.length === 1 ? 'item' : 'items'}
          </span>
        </div>

        {inboxItems.length === 0 ? (
          <div className="bg-white border border-[#E3E7E3] rounded-2xl p-8 text-center">
            <div className="w-11 h-11 mx-auto rounded-full bg-[#F0F2F0] flex items-center justify-center text-[#69746D]">
              <Inbox className="w-5 h-5" />
            </div>
            <h3 className="mt-3 font-display text-base font-semibold text-[#161B18]">
              Inbox is clear
            </h3>
            <p className="mt-1 text-sm text-[#4D5751] max-w-xs mx-auto">
              Add anything you notice running low above — no store needed yet.
            </p>
          </div>
        ) : (
          <div className="bg-white border border-[#E3E7E3] rounded-2xl divide-y divide-[#ECEFEC] overflow-hidden">
            {inboxItems.map((item) => (
              <div key={item.id} className="p-4 sm:px-5 sm:py-4">
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onEditItem(item)}
                    className="min-w-0 flex-1 text-left group cursor-pointer"
                  >
                    <div className="font-medium text-[15px] text-[#161B18] group-hover:text-[#1F5E43] transition-colors leading-snug">
                      {item.name}
                    </div>
                    {item.specs_note && (
                      <div className="mt-0.5 text-sm text-[#4D5751] leading-snug">
                        {item.specs_note}
                      </div>
                    )}
                    <div className="mt-1 text-xs text-[#69746D]">
                      Added by {item.added_by}
                      {item.linked_staple_id ? ' · Tracked staple' : ''}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onEditItem(item)}
                    aria-label={`Edit ${item.name}`}
                    className="min-h-[40px] min-w-[40px] -mr-2 -mt-1 flex items-center justify-center rounded-xl text-[#69746D] hover:bg-[#F0F2F0] hover:text-[#161B18] transition-colors shrink-0 cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                </div>

                {/* One-tap quick store assignment */}
                {stores.length > 0 && (
                  <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    <span className="text-xs text-[#69746D] mr-1 shrink-0">
                      Move to:
                    </span>
                    {stores.map((store) => (
                      <button
                        key={store.id}
                        type="button"
                        onClick={() => void onAssignStore(item.id, store.id)}
                        className="min-h-[34px] px-3 rounded-lg border border-[#E3E7E3] bg-[#F7F8F7] text-xs font-medium text-[#161B18] hover:border-[#1F5E43] hover:bg-[#EBF4EF] hover:text-[#1F5E43] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {store.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
