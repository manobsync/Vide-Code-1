/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Inbox, Package, Store as StoreIcon, UserRound } from 'lucide-react';
import type {
  AppTab,
  GroceryItem,
  HouseholdIdentity,
  Staple,
  StapleStatus,
  Store,
} from './types/grocery';
import { testConnection } from './lib/firebase';
import {
  localNameTagIdentity,
  mergeHouseholdNameSuggestions,
} from './lib/identity';
import {
  assignItemStore,
  createItem,
  createStaple,
  createStore,
  deleteItem,
  deleteStapleAndUnlink,
  deleteStoreAndUnassign,
  ensureInitialSampleData,
  finishShoppingRun,
  renameStore,
  subscribeItems,
  subscribeStaples,
  subscribeStores,
  toggleItemInCart,
  updateItemDetails,
  updateStaple,
  updateStapleStatusWithInboxSync,
} from './lib/repository';
import { InboxView } from './components/InboxView';
import { StoresView } from './components/StoresView';
import { StaplesView } from './components/StaplesView';
import { NamePickerModal } from './components/NamePickerModal';
import { ItemEditSheet } from './components/ItemEditSheet';
import { StapleEditSheet } from './components/StapleEditSheet';
import { StoreManageSheet } from './components/StoreManageSheet';

export default function App() {
  const [identity, setIdentity] = useState<HouseholdIdentity | null>(() =>
    localNameTagIdentity.getCurrent(),
  );
  const [namePickerOpen, setNamePickerOpen] = useState<boolean>(
    () => localNameTagIdentity.getCurrent() === null,
  );

  const [activeTab, setActiveTab] = useState<AppTab>('inbox');
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);

  const [stores, setStores] = useState<Store[]>([]);
  const [items, setItems] = useState<GroceryItem[]>([]);
  const [staples, setStaples] = useState<Staple[]>([]);

  const [storesLoaded, setStoresLoaded] = useState(false);
  const [itemsLoaded, setItemsLoaded] = useState(false);
  const [staplesLoaded, setStaplesLoaded] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [editingItem, setEditingItem] = useState<GroceryItem | null>(null);
  const [stapleSheetState, setStapleSheetState] = useState<{
    open: boolean;
    staple: Staple | null;
  }>({ open: false, staple: null });
  const [manageStoresOpen, setManageStoresOpen] = useState(false);

  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast(message);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Boot connection check, one-time sample seed, and real-time listeners
  useEffect(() => {
    let active = true;

    void (async () => {
      const reachable = await testConnection();
      if (!reachable && active) {
        setSyncError('Unable to reach the shared household database. Check your connection.');
        return;
      }
      try {
        await ensureInitialSampleData();
      } catch (err) {
        if (active) {
          setSyncError(
            err instanceof Error
              ? 'Could not initialize sample data. Please refresh to retry.'
              : 'Sync error.',
          );
        }
      }
    })();

    const unsubStores = subscribeStores(
      (data) => {
        setStores(data);
        setStoresLoaded(true);
        setSyncError(null);
      },
      (err) => {
        if (active) setSyncError(err.message);
      },
    );

    const unsubItems = subscribeItems(
      (data) => {
        setItems(data);
        setItemsLoaded(true);
        setSyncError(null);
      },
      (err) => {
        if (active) setSyncError(err.message);
      },
    );

    const unsubStaples = subscribeStaples(
      (data) => {
        setStaples(data);
        setStaplesLoaded(true);
        setSyncError(null);
      },
      (err) => {
        if (active) setSyncError(err.message);
      },
    );

    return () => {
      active = false;
      unsubStores();
      unsubItems();
      unsubStaples();
    };
  }, []);

  // Keep selectedStoreId valid when stores load or get deleted
  const effectiveSelectedStoreId = useMemo(() => {
    if (stores.length === 0) return null;
    if (selectedStoreId && stores.some((s) => s.id === selectedStoreId)) {
      return selectedStoreId;
    }
    return stores[0].id;
  }, [stores, selectedStoreId]);

  const isLoading = !storesLoaded || !itemsLoaded || !staplesLoaded;

  const inboxCount = useMemo(
    () => items.filter((item) => item.store_id === null).length,
    [items],
  );
  const storeListActiveCount = useMemo(
    () => items.filter((item) => item.store_id !== null && !item.is_in_cart).length,
    [items],
  );
  const restockStaplesCount = useMemo(
    () => staples.filter((s) => s.status !== 'in_stock').length,
    [staples],
  );

  const itemCountByStore = useMemo(() => {
    const map = new Map<string, number>();
    for (const store of stores) map.set(store.id, 0);
    for (const item of items) {
      if (item.store_id) {
        map.set(item.store_id, (map.get(item.store_id) ?? 0) + 1);
      }
    }
    return map;
  }, [stores, items]);

  const nameSuggestions = useMemo(() => {
    const deviceNames = localNameTagIdentity.getSavedNames();
    const itemAuthors = items.map((i) => i.added_by);
    return mergeHouseholdNameSuggestions(deviceNames, itemAuthors);
  }, [items]);

  const storeNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const store of stores) map.set(store.id, store.name);
    return map;
  }, [stores]);

  // ------------------------------------------------------------------
  // Handlers
  // ------------------------------------------------------------------

  const handleSelectName = (rawName: string) => {
    const next = localNameTagIdentity.setActiveName(rawName);
    setIdentity(next);
    setNamePickerOpen(false);
    showToast(`Adding items as ${next.displayName}`);
  };

  const activeMemberName = identity?.displayName ?? 'Household';

  const handleAddItem = async (payload: {
    name: string;
    specs_note: string;
    store_id: string | null;
    linked_staple_id: string | null;
  }) => {
    await createItem({
      name: payload.name,
      specs_note: payload.specs_note,
      store_id: payload.store_id,
      added_by: activeMemberName,
      linked_staple_id: payload.linked_staple_id,
    });
    const dest = payload.store_id
      ? storeNameById.get(payload.store_id) ?? 'store'
      : 'Inbox';
    showToast(`Added ${payload.name.trim()} to ${dest}`);
  };

  const handleAssignStore = async (itemId: string, storeId: string) => {
    const targetItem = items.find((i) => i.id === itemId);
    const destName = storeNameById.get(storeId) ?? 'Store';
    await assignItemStore(itemId, storeId);
    if (targetItem) {
      showToast(`Moved ${targetItem.name} to ${destName}`);
    }
  };

  const handleSaveItem = async (
    itemId: string,
    updates: { name: string; specs_note: string; store_id: string | null },
  ) => {
    await updateItemDetails(itemId, updates);
    showToast(`Updated ${updates.name}`);
  };

  const handleDeleteItem = async (itemId: string) => {
    const target = items.find((i) => i.id === itemId);
    await deleteItem(itemId);
    if (target) showToast(`Removed ${target.name}`);
  };

  const handleToggleInCart = async (itemId: string, nextInCart: boolean) => {
    await toggleItemInCart(itemId, nextInCart);
  };

  const handleFinishShoppingRun = async (storeId: string) => {
    const storeName = storeNameById.get(storeId) ?? 'store';
    const staplesById = new Map(staples.map((s) => [s.id, s]));
    const { clearedCount, restockedStapleNames } = await finishShoppingRun(
      storeId,
      items,
      staplesById,
    );
    if (clearedCount === 0) return;
    if (restockedStapleNames.length > 0) {
      const restockLabel =
        restockedStapleNames.length === 1
          ? `${restockedStapleNames[0]} marked In Stock`
          : `${restockedStapleNames.length} staples marked In Stock`;
      showToast(
        `Cleared ${clearedCount} ${storeName} ${
          clearedCount === 1 ? 'item' : 'items'
        } · ${restockLabel}`,
      );
    } else {
      showToast(
        `Cleared ${clearedCount} ${storeName} ${
          clearedCount === 1 ? 'item' : 'items'
        }`,
      );
    }
  };

  const handleCreateStore = async (name: string) => {
    const maxOrder = stores.reduce((max, s) => Math.max(max, s.sort_order), 0);
    const created = await createStore(name, maxOrder);
    setSelectedStoreId(created.id);
    showToast(`Added ${created.name}`);
  };

  const handleRenameStore = async (storeId: string, name: string) => {
    await renameStore(storeId, name);
    showToast(`Renamed to ${name}`);
  };

  const handleDeleteStore = async (storeId: string) => {
    const target = stores.find((s) => s.id === storeId);
    await deleteStoreAndUnassign(storeId, items, staples);
    if (selectedStoreId === storeId) {
      setSelectedStoreId(null);
    }
    if (target) showToast(`Deleted ${target.name}`);
  };

  const handleChangeStapleStatus = async (
    staple: Staple,
    nextStatus: StapleStatus,
  ) => {
    const { addedToInbox, existingMatch } = await updateStapleStatusWithInboxSync(
      staple,
      nextStatus,
      items,
      activeMemberName,
    );
    if (addedToInbox) {
      showToast(`Added ${staple.name} to Inbox`);
    } else if (nextStatus !== 'in_stock' && existingMatch) {
      const loc = existingMatch.store_id
        ? storeNameById.get(existingMatch.store_id) ?? 'Store'
        : 'Inbox';
      showToast(`Already on ${loc} list`);
    } else if (nextStatus === 'in_stock') {
      showToast(`${staple.name} marked In Stock`);
    }
  };

  const handleSaveStaple = async (payload: {
    id?: string;
    name: string;
    specs_note: string;
    default_store_id: string | null;
  }) => {
    if (payload.id) {
      await updateStaple(payload.id, payload);
      showToast(`Updated ${payload.name}`);
    } else {
      await createStaple({ ...payload, status: 'in_stock' });
      showToast(`Added ${payload.name} to Staples`);
    }
  };

  const handleDeleteStaple = async (stapleId: string) => {
    const target = staples.find((s) => s.id === stapleId);
    await deleteStapleAndUnlink(stapleId, items);
    if (target) showToast(`Removed ${target.name}`);
  };

  const navItems: { id: AppTab; label: string; count: number; icon: typeof Inbox }[] = [
    { id: 'inbox', label: 'Inbox', count: inboxCount, icon: Inbox },
    { id: 'stores', label: 'Stores', count: storeListActiveCount, icon: StoreIcon },
    { id: 'staples', label: 'Staples', count: restockStaplesCount, icon: Package },
  ];

  return (
    <div className="min-h-screen bg-[#F7F8F7] text-[#161B18] flex flex-col">
      {/* Top Bar Contract: 3 zones — Wordmark | Desktop Nav | Active Name Switcher */}
      <header className="sticky top-0 z-30 h-[52px] lg:h-16 bg-white/95 backdrop-blur-md border-b border-[#E3E7E3]">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('inbox')}
            className="font-display text-lg font-bold tracking-tight text-[#161B18] whitespace-nowrap shrink-0 cursor-pointer"
          >
            PantryRun
          </button>

          {/* Zone 2: Desktop single-line text navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-7"
          >
            {navItems.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative h-16 px-1 text-sm font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'text-[#1F5E43]'
                      : 'text-[#4D5751] hover:text-[#161B18]'
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.count > 0 && (
                    <span className="text-xs tabular-nums text-[#69746D]">
                      {tab.count}
                    </span>
                  )}
                  {active && (
                    <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#1F5E43]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Lightweight household name-tag switcher */}
          <button
            type="button"
            onClick={() => setNamePickerOpen(true)}
            aria-label="Switch household name"
            className="min-h-[38px] px-3 rounded-xl border border-[#E3E7E3] bg-[#F7F8F7] hover:bg-[#F0F2F0] hover:border-[#CBD2CB] text-xs sm:text-sm font-medium text-[#161B18] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserRound className="w-3.5 h-3.5 text-[#1F5E43] shrink-0" />
            <span className="max-w-[110px] truncate">{activeMemberName}</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-24 lg:pt-8 lg:pb-12">
        {syncError && (
          <div className="mb-4 p-3.5 rounded-xl border border-[#E5B3B0] bg-[#FCECEB] text-sm text-[#8F2620]">
            {syncError}
          </div>
        )}

        {isLoading ? (
          <div className="space-y-4 max-w-3xl">
            <div className="h-36 rounded-2xl bg-white border border-[#E3E7E3] animate-pulse" />
            <div className="h-20 rounded-2xl bg-white border border-[#E3E7E3] animate-pulse" />
            <div className="h-20 rounded-2xl bg-white border border-[#E3E7E3] animate-pulse" />
          </div>
        ) : activeTab === 'inbox' ? (
          <InboxView
            stores={stores}
            items={items}
            staples={staples}
            activeMemberName={activeMemberName}
            onAddItem={handleAddItem}
            onAssignStore={handleAssignStore}
            onEditItem={(item) => setEditingItem(item)}
          />
        ) : activeTab === 'stores' ? (
          <StoresView
            stores={stores}
            selectedStoreId={effectiveSelectedStoreId}
            onSelectStore={(id) => setSelectedStoreId(id)}
            items={items}
            staples={staples}
            activeMemberName={activeMemberName}
            onAddItem={handleAddItem}
            onToggleInCart={handleToggleInCart}
            onFinishShoppingRun={handleFinishShoppingRun}
            onEditItem={(item) => setEditingItem(item)}
            onOpenManageStores={() => setManageStoresOpen(true)}
          />
        ) : (
          <StaplesView
            staples={staples}
            items={items}
            stores={stores}
            onChangeStatus={handleChangeStapleStatus}
            onAddStaple={() => setStapleSheetState({ open: true, staple: null })}
            onEditStaple={(staple) =>
              setStapleSheetState({ open: true, staple })
            }
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar (60px height + safe-area inset) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E3E7E3] pb-safe"
      >
        <div className="grid grid-cols-3 h-[60px]">
          {navItems.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                  active ? 'text-[#1F5E43]' : 'text-[#69746D] hover:text-[#161B18]'
                }`}
              >
                <div className="relative flex items-center justify-center">
                  <Icon
                    className={`w-[21px] h-[21px] ${
                      active ? 'stroke-[2.3]' : 'stroke-[1.8]'
                    }`}
                  />
                  {tab.count > 0 && (
                    <span
                      className={`ml-1 text-[11px] font-semibold tabular-nums leading-none ${
                        active ? 'text-[#1F5E43]' : 'text-[#69746D]'
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </div>
                <span
                  className={`text-[11px] leading-tight whitespace-nowrap ${
                    active ? 'font-semibold' : 'font-medium'
                  }`}
                >
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Ephemeral feedback toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 -translate-x-1/2 bottom-[78px] lg:bottom-6 z-40 px-4 py-2.5 rounded-xl bg-[#161B18] text-white text-xs sm:text-sm font-medium shadow-lg max-w-[calc(100vw-2rem)] truncate animate-sheet-up"
        >
          {toast}
        </div>
      )}

      {/* Modals & Bottom Sheets */}
      <NamePickerModal
        open={namePickerOpen}
        canDismiss={identity !== null}
        activeName={identity?.displayName ?? null}
        suggestions={nameSuggestions}
        onSelectName={handleSelectName}
        onClose={() => setNamePickerOpen(false)}
      />

      {editingItem && (
        <ItemEditSheet
          item={editingItem}
          stores={stores}
          onSave={handleSaveItem}
          onDelete={handleDeleteItem}
          onClose={() => setEditingItem(null)}
        />
      )}

      {stapleSheetState.open && (
        <StapleEditSheet
          staple={stapleSheetState.staple}
          stores={stores}
          onSave={handleSaveStaple}
          onDelete={handleDeleteStaple}
          onClose={() => setStapleSheetState({ open: false, staple: null })}
        />
      )}

      {manageStoresOpen && (
        <StoreManageSheet
          stores={stores}
          itemCountByStore={itemCountByStore}
          onCreateStore={handleCreateStore}
          onRenameStore={handleRenameStore}
          onDeleteStore={handleDeleteStore}
          onClose={() => setManageStoresOpen(false)}
        />
      )}
    </div>
  );
}
