/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Inbox,
  LogIn,
  Package,
  RotateCcw,
  Store as StoreIcon,
  UserRound,
} from 'lucide-react';
import type {
  AppTab,
  GroceryItem,
  Staple,
  StapleStatus,
  Store,
} from './types/grocery';
import {
  auth,
  signInWithGooglePopup,
  signOutHousehold,
  testConnection,
} from './lib/firebase';
import {
  DEFAULT_HOUSEHOLD_NAMES,
  localNameTagIdentity,
  resolveAllowedHouseholdMember,
} from './lib/identity';
import {
  loadDemoSnapshot,
  resetDemoSnapshot,
  saveDemoSnapshot,
  type DemoSnapshot,
} from './lib/demoRepository';
import {
  makeSafeId,
  normalizeLookup,
  sanitizeSingleLine,
  sanitizeText,
  SCHEMA_LIMITS,
} from './lib/validation';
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
import { AccessGate } from './components/AccessGate';
import { AccountModal } from './components/AccountModal';
import { InboxView } from './components/InboxView';
import { StoresView } from './components/StoresView';
import { StaplesView } from './components/StaplesView';
import { NamePickerModal } from './components/NamePickerModal';
import { ItemEditSheet } from './components/ItemEditSheet';
import { StapleEditSheet } from './components/StapleEditSheet';
import { StoreManageSheet } from './components/StoreManageSheet';

type AppMode = 'gate' | 'household' | 'demo';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authorizedName, setAuthorizedName] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [inDemoMode, setInDemoMode] = useState(false);
  const [demoMemberName, setDemoMemberName] = useState<string>(
    () => localNameTagIdentity.getCurrent()?.displayName ?? DEFAULT_HOUSEHOLD_NAMES[0],
  );
  const [demoSnapshot, setDemoSnapshot] = useState<DemoSnapshot>(() =>
    loadDemoSnapshot(),
  );

  const [namePickerOpen, setNamePickerOpen] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);

  const [activeTab, setActiveTab] = useState<AppTab>('inbox');
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);

  const [liveStores, setLiveStores] = useState<Store[]>([]);
  const [liveItems, setLiveItems] = useState<GroceryItem[]>([]);
  const [liveStaples, setLiveStaples] = useState<Staple[]>([]);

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

  // Auth readiness & allowlist gate
  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (!user) {
        if (!active) return;
        setAuthUser(null);
        setAuthorizedName(null);
        setAuthReady(true);
        return;
      }

      void resolveAllowedHouseholdMember(user.email, user.emailVerified)
        .then((memberName) => {
          if (!active) return;
          if (!memberName) {
            setAuthUser(null);
            setAuthorizedName(null);
            setInDemoMode(false);
            setAuthError(
              "You don't have permission to access this private household list. You can explore the interactive demo below instead.",
            );
            void signOutHousehold();
            setAuthReady(true);
            return;
          }

          setAuthError(null);
          setAuthUser(user);
          setAuthorizedName(memberName);
          setInDemoMode(false);
          setAuthReady(true);
        })
        .catch(() => {
          if (!active) return;
          setAuthUser(null);
          setAuthorizedName(null);
          setInDemoMode(false);
          setAuthError(
            "You don't have permission to access this private household list. You can explore the interactive demo below instead.",
          );
          void signOutHousehold();
          setAuthReady(true);
        });
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const appMode: AppMode = inDemoMode
    ? 'demo'
    : authorizedName && authUser
    ? 'household'
    : 'gate';

  // Attach Firestore listeners ONLY when authenticated as Manu or Sunny AND not viewing demo
  useEffect(() => {
    if (!authReady || appMode !== 'household') return;
    let active = true;

    void (async () => {
      const reachable = await testConnection();
      if (!reachable && active) {
        setSyncError('Unable to reach the shared household database. Check your connection.');
        return;
      }
      try {
        await ensureInitialSampleData();
      } catch {
        if (active) {
          setSyncError('Could not initialize sample data. Please refresh to retry.');
        }
      }
    })();

    const unsubStores = subscribeStores(
      (data) => {
        setLiveStores(data);
        setStoresLoaded(true);
        setSyncError(null);
      },
      (err) => {
        if (active) setSyncError(err.message);
      },
    );

    const unsubItems = subscribeItems(
      (data) => {
        setLiveItems(data);
        setItemsLoaded(true);
        setSyncError(null);
      },
      (err) => {
        if (active) setSyncError(err.message);
      },
    );

    const unsubStaples = subscribeStaples(
      (data) => {
        setLiveStaples(data);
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
  }, [authReady, appMode]);

  const updateDemo = useCallback((updater: (prev: DemoSnapshot) => DemoSnapshot) => {
    setDemoSnapshot((prev) => {
      const next = updater(prev);
      saveDemoSnapshot(next);
      return next;
    });
  }, []);

  const stores = useMemo(() => {
    if (appMode === 'demo') {
      return [...demoSnapshot.stores].sort((a, b) => a.sort_order - b.sort_order);
    }
    return liveStores;
  }, [appMode, demoSnapshot.stores, liveStores]);

  const items = useMemo(() => {
    if (appMode === 'demo') {
      return [...demoSnapshot.items].sort(
        (a, b) => (b.created_at ?? 0) - (a.created_at ?? 0),
      );
    }
    return liveItems;
  }, [appMode, demoSnapshot.items, liveItems]);

  const staples = useMemo(() => {
    if (appMode === 'demo') {
      return [...demoSnapshot.staples].sort((a, b) => a.name.localeCompare(b.name));
    }
    return liveStaples;
  }, [appMode, demoSnapshot.staples, liveStaples]);

  const effectiveSelectedStoreId = useMemo(() => {
    if (stores.length === 0) return null;
    if (selectedStoreId && stores.some((s) => s.id === selectedStoreId)) {
      return selectedStoreId;
    }
    return stores[0].id;
  }, [stores, selectedStoreId]);

  const isLoading =
    appMode === 'household' && (!storesLoaded || !itemsLoaded || !staplesLoaded);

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

  const storeNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const store of stores) map.set(store.id, store.name);
    return map;
  }, [stores]);

  const activeMemberName =
    appMode === 'household' ? authorizedName ?? 'Household' : demoMemberName;

  // ------------------------------------------------------------------
  // Auth & Mode Handlers
  // ------------------------------------------------------------------

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGooglePopup();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('Sign-in was interrupted. Please try again.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    setAccountModalOpen(false);
    setStoresLoaded(false);
    setItemsLoaded(false);
    setStaplesLoaded(false);
    setLiveStores([]);
    setLiveItems([]);
    setLiveStaples([]);
    setInDemoMode(false);
    await signOutHousehold();
    showToast('Signed out');
  };

  const handleEnterDemo = () => {
    setAuthError(null);
    setAccountModalOpen(false);
    setDemoSnapshot(loadDemoSnapshot());
    setInDemoMode(true);
    showToast('Exploring interactive demo');
  };

  const handleExitDemo = () => {
    setInDemoMode(false);
    if (authorizedName && authUser) {
      showToast('Back to your private household list');
    }
  };

  const handleResetDemo = () => {
    setDemoSnapshot(resetDemoSnapshot());
    setSelectedStoreId(null);
    showToast('Demo data reset');
  };

  const handleSelectDemoName = (rawName: string) => {
    const next = localNameTagIdentity.setActiveName(rawName);
    setDemoMemberName(next.displayName);
    setNamePickerOpen(false);
    showToast(`Demo name set to ${next.displayName}`);
  };

  // ------------------------------------------------------------------
  // Shared CRUD Handlers (dispatches to Firestore OR Demo Sandbox)
  // ------------------------------------------------------------------

  const handleAddItem = async (payload: {
    name: string;
    specs_note: string;
    store_id: string | null;
    linked_staple_id: string | null;
  }) => {
    const cleanName = sanitizeSingleLine(payload.name, SCHEMA_LIMITS.ITEM_NAME_MAX);
    const cleanSpecs = sanitizeText(payload.specs_note, SCHEMA_LIMITS.SPECS_NOTE_MAX);
    const dest = payload.store_id
      ? storeNameById.get(payload.store_id) ?? 'store'
      : 'Inbox';

    if (appMode === 'demo') {
      const now = Date.now();
      const newItem: GroceryItem = {
        id: makeSafeId('demo_item'),
        name: cleanName,
        specs_note: cleanSpecs,
        store_id: payload.store_id,
        added_by: activeMemberName,
        is_in_cart: false,
        linked_staple_id: payload.linked_staple_id,
        created_at: now,
        updated_at: now,
      };
      updateDemo((prev) => ({ ...prev, items: [newItem, ...prev.items] }));
      showToast(`Added ${cleanName} to ${dest}`);
      return;
    }

    await createItem({
      name: cleanName,
      specs_note: cleanSpecs,
      store_id: payload.store_id,
      added_by: activeMemberName,
      linked_staple_id: payload.linked_staple_id,
    });
    showToast(`Added ${cleanName} to ${dest}`);
  };

  const handleAssignStore = async (itemId: string, storeId: string) => {
    const targetItem = items.find((i) => i.id === itemId);
    const destName = storeNameById.get(storeId) ?? 'Store';

    if (appMode === 'demo') {
      const now = Date.now();
      updateDemo((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === itemId
            ? { ...item, store_id: storeId, is_in_cart: false, updated_at: now }
            : item,
        ),
      }));
      if (targetItem) showToast(`Moved ${targetItem.name} to ${destName}`);
      return;
    }

    await assignItemStore(itemId, storeId);
    if (targetItem) showToast(`Moved ${targetItem.name} to ${destName}`);
  };

  const handleSaveItem = async (
    itemId: string,
    updates: { name: string; specs_note: string; store_id: string | null },
  ) => {
    const cleanName = sanitizeSingleLine(updates.name, SCHEMA_LIMITS.ITEM_NAME_MAX);
    const cleanSpecs = sanitizeText(updates.specs_note, SCHEMA_LIMITS.SPECS_NOTE_MAX);

    if (appMode === 'demo') {
      const now = Date.now();
      updateDemo((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === itemId
            ? {
                ...item,
                name: cleanName,
                specs_note: cleanSpecs,
                store_id: updates.store_id,
                is_in_cart: updates.store_id === null ? false : item.is_in_cart,
                updated_at: now,
              }
            : item,
        ),
      }));
      showToast(`Updated ${cleanName}`);
      return;
    }

    await updateItemDetails(itemId, {
      name: cleanName,
      specs_note: cleanSpecs,
      store_id: updates.store_id,
    });
    showToast(`Updated ${cleanName}`);
  };

  const handleDeleteItem = async (itemId: string) => {
    const target = items.find((i) => i.id === itemId);

    if (appMode === 'demo') {
      updateDemo((prev) => ({
        ...prev,
        items: prev.items.filter((item) => item.id !== itemId),
      }));
      if (target) showToast(`Removed ${target.name}`);
      return;
    }

    await deleteItem(itemId);
    if (target) showToast(`Removed ${target.name}`);
  };

  const handleToggleInCart = async (itemId: string, nextInCart: boolean) => {
    if (appMode === 'demo') {
      const now = Date.now();
      updateDemo((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === itemId
            ? { ...item, is_in_cart: nextInCart, updated_at: now }
            : item,
        ),
      }));
      return;
    }

    await toggleItemInCart(itemId, nextInCart);
  };

  const handleFinishShoppingRun = async (storeId: string) => {
    const storeName = storeNameById.get(storeId) ?? 'store';
    const staplesById = new Map(staples.map((s) => [s.id, s]));

    if (appMode === 'demo') {
      const targetItems = items.filter(
        (item) => item.store_id === storeId && item.is_in_cart,
      );
      if (targetItems.length === 0) return;

      const targetItemIds = new Set(targetItems.map((i) => i.id));
      const restockIds = new Set<string>();
      const restockedStapleNames: string[] = [];

      for (const item of targetItems) {
        if (item.linked_staple_id && !restockIds.has(item.linked_staple_id)) {
          const linked = staplesById.get(item.linked_staple_id);
          if (linked && linked.status !== 'in_stock') {
            restockIds.add(linked.id);
            restockedStapleNames.push(linked.name);
          }
        }
      }

      const now = Date.now();
      updateDemo((prev) => ({
        ...prev,
        items: prev.items.filter((item) => !targetItemIds.has(item.id)),
        staples: prev.staples.map((s) =>
          restockIds.has(s.id) ? { ...s, status: 'in_stock', updated_at: now } : s,
        ),
      }));

      if (restockedStapleNames.length > 0) {
        const restockLabel =
          restockedStapleNames.length === 1
            ? `${restockedStapleNames[0]} marked In Stock`
            : `${restockedStapleNames.length} staples marked In Stock`;
        showToast(
          `Cleared ${targetItems.length} ${storeName} ${
            targetItems.length === 1 ? 'item' : 'items'
          } · ${restockLabel}`,
        );
      } else {
        showToast(
          `Cleared ${targetItems.length} ${storeName} ${
            targetItems.length === 1 ? 'item' : 'items'
          }`,
        );
      }
      return;
    }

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
    const cleanName = sanitizeSingleLine(name, SCHEMA_LIMITS.STORE_NAME_MAX);
    const maxOrder = stores.reduce((max, s) => Math.max(max, s.sort_order), 0);

    if (appMode === 'demo') {
      const created: Store = {
        id: makeSafeId('demo_store'),
        name: cleanName,
        sort_order: maxOrder + 10,
      };
      updateDemo((prev) => ({ ...prev, stores: [...prev.stores, created] }));
      setSelectedStoreId(created.id);
      showToast(`Added ${created.name}`);
      return;
    }

    const created = await createStore(cleanName, maxOrder);
    setSelectedStoreId(created.id);
    showToast(`Added ${created.name}`);
  };

  const handleRenameStore = async (storeId: string, name: string) => {
    const cleanName = sanitizeSingleLine(name, SCHEMA_LIMITS.STORE_NAME_MAX);

    if (appMode === 'demo') {
      updateDemo((prev) => ({
        ...prev,
        stores: prev.stores.map((s) =>
          s.id === storeId ? { ...s, name: cleanName } : s,
        ),
      }));
      showToast(`Renamed to ${cleanName}`);
      return;
    }

    await renameStore(storeId, cleanName);
    showToast(`Renamed to ${cleanName}`);
  };

  const handleDeleteStore = async (storeId: string) => {
    const target = stores.find((s) => s.id === storeId);

    if (appMode === 'demo') {
      const now = Date.now();
      updateDemo((prev) => ({
        stores: prev.stores.filter((s) => s.id !== storeId),
        items: prev.items.map((item) =>
          item.store_id === storeId
            ? { ...item, store_id: null, is_in_cart: false, updated_at: now }
            : item,
        ),
        staples: prev.staples.map((s) =>
          s.default_store_id === storeId
            ? { ...s, default_store_id: null, updated_at: now }
            : s,
        ),
      }));
      if (selectedStoreId === storeId) setSelectedStoreId(null);
      if (target) showToast(`Deleted ${target.name}`);
      return;
    }

    await deleteStoreAndUnassign(storeId, items, staples);
    if (selectedStoreId === storeId) setSelectedStoreId(null);
    if (target) showToast(`Deleted ${target.name}`);
  };

  const handleChangeStapleStatus = async (
    staple: Staple,
    nextStatus: StapleStatus,
  ) => {
    if (appMode === 'demo') {
      const existingMatch =
        items.find((item) => item.linked_staple_id === staple.id) ??
        items.find(
          (item) => normalizeLookup(item.name) === normalizeLookup(staple.name),
        ) ??
        null;
      const shouldAddToInbox =
        (nextStatus === 'running_low' || nextStatus === 'out') && !existingMatch;
      const now = Date.now();

      updateDemo((prev) => ({
        ...prev,
        staples: prev.staples.map((s) =>
          s.id === staple.id ? { ...s, status: nextStatus, updated_at: now } : s,
        ),
        items: shouldAddToInbox
          ? [
              {
                id: makeSafeId('demo_item'),
                name: staple.name,
                specs_note: staple.specs_note,
                store_id: null,
                added_by: activeMemberName,
                is_in_cart: false,
                linked_staple_id: staple.id,
                created_at: now,
                updated_at: now,
              },
              ...prev.items,
            ]
          : prev.items,
      }));

      if (shouldAddToInbox) {
        showToast(`Added ${staple.name} to Inbox`);
      } else if (nextStatus !== 'in_stock' && existingMatch) {
        const loc = existingMatch.store_id
          ? storeNameById.get(existingMatch.store_id) ?? 'Store'
          : 'Inbox';
        showToast(`Already on ${loc} list`);
      } else if (nextStatus === 'in_stock') {
        showToast(`${staple.name} marked In Stock`);
      }
      return;
    }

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
    const cleanName = sanitizeSingleLine(payload.name, SCHEMA_LIMITS.ITEM_NAME_MAX);
    const cleanSpecs = sanitizeText(payload.specs_note, SCHEMA_LIMITS.SPECS_NOTE_MAX);

    if (appMode === 'demo') {
      const now = Date.now();
      if (payload.id) {
        updateDemo((prev) => ({
          ...prev,
          staples: prev.staples.map((s) =>
            s.id === payload.id
              ? {
                  ...s,
                  name: cleanName,
                  specs_note: cleanSpecs,
                  default_store_id: payload.default_store_id,
                  updated_at: now,
                }
              : s,
          ),
        }));
        showToast(`Updated ${cleanName}`);
      } else {
        const created: Staple = {
          id: makeSafeId('demo_staple'),
          name: cleanName,
          specs_note: cleanSpecs,
          status: 'in_stock',
          default_store_id: payload.default_store_id,
          updated_at: now,
        };
        updateDemo((prev) => ({ ...prev, staples: [...prev.staples, created] }));
        showToast(`Added ${cleanName} to Staples`);
      }
      return;
    }

    if (payload.id) {
      await updateStaple(payload.id, {
        ...payload,
        name: cleanName,
        specs_note: cleanSpecs,
      });
      showToast(`Updated ${cleanName}`);
    } else {
      await createStaple({
        ...payload,
        name: cleanName,
        specs_note: cleanSpecs,
        status: 'in_stock',
      });
      showToast(`Added ${cleanName} to Staples`);
    }
  };

  const handleDeleteStaple = async (stapleId: string) => {
    const target = staples.find((s) => s.id === stapleId);

    if (appMode === 'demo') {
      const now = Date.now();
      updateDemo((prev) => ({
        ...prev,
        staples: prev.staples.filter((s) => s.id !== stapleId),
        items: prev.items.map((item) =>
          item.linked_staple_id === stapleId
            ? { ...item, linked_staple_id: null, updated_at: now }
            : item,
        ),
      }));
      if (target) showToast(`Removed ${target.name}`);
      return;
    }

    await deleteStapleAndUnlink(stapleId, items);
    if (target) showToast(`Removed ${target.name}`);
  };

  // ------------------------------------------------------------------
  // Auth loading & Landing Gate
  // ------------------------------------------------------------------

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F7F8F7] flex items-center justify-center p-6">
        <div className="text-sm font-medium text-[#4D5751]">Loading PantryRun...</div>
      </div>
    );
  }

  if (appMode === 'gate') {
    return (
      <AccessGate
        signingIn={signingIn}
        authError={authError}
        onSignIn={() => void handleSignIn()}
        onEnterDemo={handleEnterDemo}
      />
    );
  }

  const navItems: { id: AppTab; label: string; count: number; icon: typeof Inbox }[] = [
    { id: 'inbox', label: 'Inbox', count: inboxCount, icon: Inbox },
    { id: 'stores', label: 'Stores', count: storeListActiveCount, icon: StoreIcon },
    { id: 'staples', label: 'Staples', count: restockStaplesCount, icon: Package },
  ];

  return (
    <div className="min-h-screen bg-[#F7F8F7] text-[#161B18] flex flex-col">
      {/* Top Bar Contract: 3 zones — Wordmark | Desktop Nav | Account / Name Switcher */}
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

          {/* Zone 3: Account (household) or Name-tag switcher (demo) */}
          <button
            type="button"
            onClick={() => {
              if (appMode === 'household') setAccountModalOpen(true);
              else setNamePickerOpen(true);
            }}
            aria-label={appMode === 'household' ? 'Open account menu' : 'Switch demo name'}
            className="min-h-[38px] px-3 rounded-xl border border-[#E3E7E3] bg-[#F7F8F7] hover:bg-[#F0F2F0] hover:border-[#CBD2CB] text-xs sm:text-sm font-medium text-[#161B18] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserRound className="w-3.5 h-3.5 text-[#1F5E43] shrink-0" />
            <span className="max-w-[110px] truncate">{activeMemberName}</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-10 lg:pt-8 lg:pb-10">
        {appMode === 'demo' && (
          <div className="mb-5 p-3.5 sm:px-4 rounded-2xl border border-[#DFC086] bg-[#FDF4E3] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-[#6B4A1A] leading-snug">
              <span className="font-semibold text-[#7A4904]">Demo mode</span> — sample changes stay only in your browser and don&apos;t affect the private household list.
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleResetDemo}
                className="min-h-[36px] px-3 rounded-lg border border-[#D4B47A] bg-white text-xs font-semibold text-[#7A4904] hover:bg-[#FFF9ED] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset demo
              </button>
              {authorizedName && authUser ? (
                <button
                  type="button"
                  onClick={handleExitDemo}
                  className="min-h-[36px] px-3 rounded-lg bg-[#1F5E43] text-white text-xs font-semibold hover:bg-[#184B35] whitespace-nowrap cursor-pointer"
                >
                  Back to live list
                </button>
              ) : (
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={() => void handleSignIn()}
                  className="min-h-[36px] px-3 rounded-lg bg-[#1F5E43] text-white text-xs font-semibold hover:bg-[#184B35] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Sign in
                </button>
              )}
            </div>
          </div>
        )}

        {appMode === 'household' && syncError && (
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

      {/* Quiet About Note */}
      <footer className="max-w-6xl w-full mx-auto px-4 sm:px-6 pb-24 lg:pb-10">
        <div className="pt-6 border-t border-[#E3E7E3]">
          <h2 className="font-display text-xs font-semibold text-[#161B18] mb-1.5">
            About PantryRun
          </h2>
          <p className="text-xs sm:text-[13px] text-[#4D5751] leading-relaxed max-w-3xl">
            I built PantryRun, a mobile-first shared household grocery list and staples tracker designed for fast, everyday use between two people with real-time syncing across phones. It solves the messy cycle of scattered texts, forgotten items, duplicate buys, and last-minute store runs by combining one quick Inbox for adding items, store-sorted lists with a clean In Cart checklist, and a 3-state Staples inventory for recurring essentials. It gives households one calm, reliable source of truth so anyone can drop an item in seconds, sort before a trip, and check things off smoothly in the aisle without extra friction.
          </p>
        </div>
      </footer>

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
        open={namePickerOpen && appMode === 'demo'}
        canDismiss
        activeName={demoMemberName}
        suggestions={DEFAULT_HOUSEHOLD_NAMES}
        onSelectName={handleSelectDemoName}
        onClose={() => setNamePickerOpen(false)}
      />

      <AccountModal
        open={accountModalOpen && appMode === 'household'}
        displayName={authorizedName ?? ''}
        email={authUser?.email ?? ''}
        onSignOut={() => void handleSignOut()}
        onSwitchToDemo={handleEnterDemo}
        onClose={() => setAccountModalOpen(false)}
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
