import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Pencil,
  Plus,
  Settings2,
  ShoppingCart,
} from 'lucide-react';
import type { GroceryItem, Staple, Store } from '../types/grocery';
import { QuickAddComposer } from './QuickAddComposer';

interface StoresViewProps {
  stores: Store[];
  selectedStoreId: string | null;
  onSelectStore: (storeId: string) => void;
  items: GroceryItem[];
  staples: Staple[];
  activeMemberName: string;
  onAddItem: (payload: {
    name: string;
    specs_note: string;
    store_id: string | null;
    linked_staple_id: string | null;
  }) => Promise<void>;
  onToggleInCart: (itemId: string, nextInCart: boolean) => Promise<void>;
  onFinishShoppingRun: (storeId: string) => Promise<void>;
  onEditItem: (item: GroceryItem) => void;
  onOpenManageStores: () => void;
}

export function StoresView({
  stores,
  selectedStoreId,
  onSelectStore,
  items,
  staples,
  activeMemberName,
  onAddItem,
  onToggleInCart,
  onFinishShoppingRun,
  onEditItem,
  onOpenManageStores,
}: StoresViewProps) {
  const [inCartExpanded, setInCartExpanded] = useState(true);
  const [showMobileAdd, setShowMobileAdd] = useState(false);
  const [finishing, setFinishing] = useState(false);

  const activeStore =
    stores.find((s) => s.id === selectedStoreId) ?? stores[0] ?? null;

  const countsByStore = new Map<string, { active: number; cart: number }>();
  for (const store of stores) {
    countsByStore.set(store.id, { active: 0, cart: 0 });
  }
  for (const item of items) {
    if (!item.store_id) continue;
    const entry = countsByStore.get(item.store_id);
    if (!entry) continue;
    if (item.is_in_cart) entry.cart += 1;
    else entry.active += 1;
  }

  const storeItems = activeStore
    ? items.filter((item) => item.store_id === activeStore.id)
    : [];
  const activeItems = storeItems.filter((item) => !item.is_in_cart);
  const inCartItems = storeItems.filter((item) => item.is_in_cart);
  const staplesById = new Map(staples.map((s) => [s.id, s]));

  const handleFinishRun = async () => {
    if (!activeStore || inCartItems.length === 0) return;
    setFinishing(true);
    try {
      await onFinishShoppingRun(activeStore.id);
    } finally {
      setFinishing(false);
    }
  };

  if (stores.length === 0) {
    return (
      <div className="bg-white border border-[#E3E7E3] rounded-2xl p-8 text-center max-w-md mx-auto">
        <h2 className="font-display text-lg font-bold text-[#161B18]">
          No stores yet
        </h2>
        <p className="mt-1 text-sm text-[#4D5751]">
          Add a store like Walmart, Costco, or your local market to sort items before shopping.
        </p>
        <button
          type="button"
          onClick={onOpenManageStores}
          className="mt-5 min-h-[44px] px-5 rounded-xl bg-[#1F5E43] text-white text-sm font-semibold hover:bg-[#184B35] inline-flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add store
        </button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)] gap-6 lg:gap-8 items-start">
      {/* Desktop Store Sidebar */}
      <aside className="hidden lg:block lg:sticky lg:top-20 space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="font-display text-sm font-semibold text-[#4D5751]">
            Stores
          </h2>
          <button
            type="button"
            onClick={onOpenManageStores}
            className="min-h-[32px] px-2.5 rounded-lg text-xs font-medium text-[#1F5E43] hover:bg-[#EBF4EF] transition-colors inline-flex items-center gap-1 cursor-pointer"
          >
            <Settings2 className="w-3.5 h-3.5" />
            Manage
          </button>
        </div>

        <nav className="bg-white border border-[#E3E7E3] rounded-2xl p-2 space-y-1">
          {stores.map((store) => {
            const count = countsByStore.get(store.id) ?? { active: 0, cart: 0 };
            const isSelected = activeStore?.id === store.id;
            return (
              <button
                key={store.id}
                type="button"
                onClick={() => onSelectStore(store.id)}
                className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#EBF4EF] text-[#1F5E43] font-semibold'
                    : 'text-[#161B18] hover:bg-[#F7F8F7] font-medium'
                }`}
              >
                <span className="truncate text-sm">{store.name}</span>
                <span className="text-xs tabular-nums shrink-0 text-[#69746D]">
                  {count.active}
                  {count.cart > 0 ? ` · ${count.cart} cart` : ''}
                </span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Mobile Store Switcher Row */}
      <div className="lg:hidden flex items-center gap-2">
        <div className="flex-1 flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {stores.map((store) => {
            const count = countsByStore.get(store.id) ?? { active: 0, cart: 0 };
            const isSelected = activeStore?.id === store.id;
            return (
              <button
                key={store.id}
                type="button"
                onClick={() => {
                  onSelectStore(store.id);
                  setShowMobileAdd(false);
                }}
                className={`min-h-[40px] px-3.5 rounded-xl text-sm font-medium transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-[#161B18] text-white'
                    : 'bg-white border border-[#E3E7E3] text-[#161B18] hover:bg-[#F0F2F0]'
                }`}
              >
                <span>{store.name}</span>
                <span
                  className={`text-xs tabular-nums ${
                    isSelected ? 'text-white/75' : 'text-[#69746D]'
                  }`}
                >
                  {count.active}
                </span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={onOpenManageStores}
          aria-label="Manage stores"
          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-[#E3E7E3] bg-white text-[#4D5751] hover:text-[#161B18] hover:bg-[#F0F2F0] shrink-0 cursor-pointer"
        >
          <Settings2 className="w-4 h-4" />
        </button>
      </div>

      {/* Main Active Store Panel */}
      {activeStore && (
        <section className="min-w-0 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#161B18] truncate">
                {activeStore.name}
              </h1>
              <p className="mt-0.5 text-sm text-[#4D5751] tabular-nums">
                {activeItems.length} left to pick up
                {inCartItems.length > 0 ? ` · ${inCartItems.length} in cart` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowMobileAdd((prev) => !prev)}
              className="lg:hidden min-h-[40px] px-3.5 rounded-xl border border-[#CBD2CB] bg-white text-xs font-semibold text-[#161B18] hover:bg-[#F0F2F0] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {showMobileAdd ? 'Hide add' : 'Add item'}
            </button>
          </div>

          {/* Desktop Quick Add always visible; Mobile toggleable to keep aisle view uncluttered */}
          <div className={showMobileAdd ? 'block' : 'hidden lg:block'}>
            <QuickAddComposer
              key={`store-composer-${activeStore.id}`}
              stores={stores}
              items={items}
              staples={staples}
              defaultStoreId={activeStore.id}
              activeMemberName={activeMemberName}
              compact
              onAddItem={onAddItem}
              onEditExistingItem={onEditItem}
              onQuickAddSuccess={() => setShowMobileAdd(false)}
            />
          </div>

          {/* Remaining Active List */}
          {activeItems.length === 0 ? (
            <div className="bg-white border border-[#E3E7E3] rounded-2xl p-8 text-center">
              <div className="w-11 h-11 mx-auto rounded-full bg-[#EBF4EF] flex items-center justify-center text-[#1F5E43]">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <h3 className="mt-3 font-display text-base font-semibold text-[#161B18]">
                {inCartItems.length > 0
                  ? 'All items are in your cart'
                  : `Nothing left for ${activeStore.name}`}
              </h3>
              <p className="mt-1 text-sm text-[#4D5751]">
                {inCartItems.length > 0
                  ? 'Tap Finish Shopping Run below when you check out.'
                  : 'Assign items from your Inbox or add one right here.'}
              </p>
            </div>
          ) : (
            <div className="bg-white border border-[#E3E7E3] rounded-2xl divide-y divide-[#ECEFEC] overflow-hidden">
              {activeItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start gap-2 px-2 py-2 sm:px-3 sm:py-2.5"
                >
                  <button
                    type="button"
                    onClick={() => void onToggleInCart(item.id, true)}
                    aria-label={`Mark ${item.name} in cart`}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-[#F0F2F0] transition-colors shrink-0 cursor-pointer"
                  >
                    <span className="w-6 h-6 rounded-full border-2 border-[#CBD2CB] bg-white hover:border-[#1F5E43] transition-colors flex items-center justify-center" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onEditItem(item)}
                    className="min-w-0 flex-1 py-2 text-left cursor-pointer group"
                  >
                    <div className="font-medium text-[15px] text-[#161B18] group-hover:text-[#1F5E43] leading-snug">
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
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#69746D] hover:bg-[#F0F2F0] hover:text-[#161B18] shrink-0 cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Collapsible Hybrid "In Cart" Section */}
          {inCartItems.length > 0 && (
            <div className="bg-[#F0F2F0]/80 border border-[#DCE1DC] rounded-2xl overflow-hidden">
              {/* Prominent Finish Shopping Run CTA at the top of In Cart */}
              <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#DCE1DC]">
                <button
                  type="button"
                  onClick={() => setInCartExpanded((prev) => !prev)}
                  className="flex items-center gap-2.5 text-left min-h-[40px] cursor-pointer"
                >
                  <ShoppingCart className="w-4 h-4 text-[#1F5E43] shrink-0" />
                  <span className="font-display text-sm font-semibold text-[#161B18] tabular-nums">
                    In Cart ({inCartItems.length})
                  </span>
                  {inCartExpanded ? (
                    <ChevronUp className="w-4 h-4 text-[#4D5751]" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#4D5751]" />
                  )}
                </button>

                <button
                  type="button"
                  disabled={finishing}
                  onClick={() => void handleFinishRun()}
                  className="min-h-[44px] px-5 rounded-xl bg-[#1F5E43] text-white text-sm font-semibold hover:bg-[#184B35] active:scale-[0.99] disabled:opacity-60 transition-all whitespace-nowrap cursor-pointer"
                >
                  {finishing ? 'Finishing...' : 'Finish Shopping Run'}
                </button>
              </div>

              {inCartExpanded && (
                <div className="divide-y divide-[#DCE1DC]">
                  {inCartItems.map((item) => {
                    const linkedStaple = item.linked_staple_id
                      ? staplesById.get(item.linked_staple_id)
                      : null;
                    return (
                      <div
                        key={item.id}
                        className="flex items-start gap-2 px-2 py-2 sm:px-3 sm:py-2"
                      >
                        <button
                          type="button"
                          onClick={() => void onToggleInCart(item.id, false)}
                          aria-label={`Move ${item.name} back to active list`}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-[#E3E7E3] transition-colors shrink-0 cursor-pointer"
                        >
                          <span className="w-6 h-6 rounded-full bg-[#1F5E43] text-white flex items-center justify-center">
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                          </span>
                        </button>

                        <div className="min-w-0 flex-1 py-2">
                          <div className="text-[15px] text-[#4D5751] line-through leading-snug">
                            {item.name}
                          </div>
                          {item.specs_note && (
                            <div className="mt-0.5 text-xs text-[#69746D] line-through leading-snug">
                              {item.specs_note}
                            </div>
                          )}
                          <div className="mt-1 text-xs text-[#69746D]">
                            Added by {item.added_by}
                            {linkedStaple && linkedStaple.status !== 'in_stock'
                              ? ' · Will mark staple In Stock'
                              : ''}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
