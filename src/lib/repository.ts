import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import type { GroceryItem, Staple, StapleStatus, Store } from '../types/grocery';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  isValidOptionalRef,
  makeSafeId,
  normalizeLookup,
  sanitizeSingleLine,
  sanitizeText,
  SCHEMA_LIMITS,
} from './validation';

const STORES_PATH = 'stores';
const ITEMS_PATH = 'items';
const STAPLES_PATH = 'staples';
const SEED_META_REF = () => doc(db, 'meta', 'household_seed');

function toMillis(value: unknown): number | null {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'number') return value;
  return null;
}

function mapStore(id: string, data: Record<string, unknown>): Store {
  return {
    id,
    name: typeof data.name === 'string' ? data.name : '',
    sort_order: typeof data.sort_order === 'number' ? data.sort_order : 0,
  };
}

const LEGACY_AUTHOR_MAP: Record<string, string> = {
  maya: 'Sunny',
  mom: 'Sunny',
  dad: 'Manu',
  sam: 'Manu',
};

function mapItem(id: string, data: Record<string, unknown>): GroceryItem {
  const rawAuthor = typeof data.added_by === 'string' ? data.added_by : 'Household';
  const resolvedAuthor = LEGACY_AUTHOR_MAP[rawAuthor.toLowerCase()] ?? rawAuthor;
  return {
    id,
    name: typeof data.name === 'string' ? data.name : '',
    specs_note: typeof data.specs_note === 'string' ? data.specs_note : '',
    store_id: typeof data.store_id === 'string' ? data.store_id : null,
    added_by: resolvedAuthor,
    is_in_cart: Boolean(data.is_in_cart),
    linked_staple_id:
      typeof data.linked_staple_id === 'string' ? data.linked_staple_id : null,
    created_at: toMillis(data.created_at),
    updated_at: toMillis(data.updated_at),
  };
}

function mapStaple(id: string, data: Record<string, unknown>): Staple {
  const status =
    data.status === 'running_low' || data.status === 'out' || data.status === 'in_stock'
      ? data.status
      : 'in_stock';
  return {
    id,
    name: typeof data.name === 'string' ? data.name : '',
    specs_note: typeof data.specs_note === 'string' ? data.specs_note : '',
    status,
    default_store_id:
      typeof data.default_store_id === 'string' ? data.default_store_id : null,
    updated_at: toMillis(data.updated_at),
  };
}

let seedPromise: Promise<void> | null = null;

/**
 * Seeds default stores (Walmart, Costco, Other), sample items, and common
 * household staples exactly once per database using /meta/household_seed.
 */
export function ensureInitialSampleData(): Promise<void> {
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    try {
      const seedSnap = await getDoc(SEED_META_REF());
      if (seedSnap.exists()) {
        return;
      }

      const batch = writeBatch(db);
      const now = serverTimestamp();

      // Default stores
      batch.set(doc(db, STORES_PATH, 'store_walmart'), {
        name: 'Walmart',
        sort_order: 10,
      });
      batch.set(doc(db, STORES_PATH, 'store_costco'), {
        name: 'Costco',
        sort_order: 20,
      });
      batch.set(doc(db, STORES_PATH, 'store_other'), {
        name: 'Other',
        sort_order: 30,
      });

      // Common recurring household staples (6)
      batch.set(doc(db, STAPLES_PATH, 'staple_milk'), {
        name: 'Whole Milk',
        specs_note: 'Organic, 1 gal',
        status: 'running_low',
        default_store_id: 'store_costco',
        updated_at: now,
      });
      batch.set(doc(db, STAPLES_PATH, 'staple_paper_towels'), {
        name: 'Paper Towels',
        specs_note: '12-roll pack',
        status: 'out',
        default_store_id: 'store_costco',
        updated_at: now,
      });
      batch.set(doc(db, STAPLES_PATH, 'staple_olive_oil'), {
        name: 'Olive Oil',
        specs_note: 'Kirkland extra virgin, 2L',
        status: 'in_stock',
        default_store_id: 'store_costco',
        updated_at: now,
      });
      batch.set(doc(db, STAPLES_PATH, 'staple_rice'), {
        name: 'Jasmine Rice',
        specs_note: '20 lb bag',
        status: 'in_stock',
        default_store_id: 'store_costco',
        updated_at: now,
      });
      batch.set(doc(db, STAPLES_PATH, 'staple_detergent'), {
        name: 'Laundry Detergent',
        specs_note: 'Free & clear liquid',
        status: 'in_stock',
        default_store_id: 'store_walmart',
        updated_at: now,
      });
      batch.set(doc(db, STAPLES_PATH, 'staple_eggs'), {
        name: 'Eggs',
        specs_note: 'Pasture-raised, 18 ct',
        status: 'in_stock',
        default_store_id: 'store_walmart',
        updated_at: now,
      });

      // Inbox sample items (3)
      batch.set(doc(db, ITEMS_PATH, 'item_avocados'), {
        name: 'Avocados',
        specs_note: '4 slightly firm',
        store_id: null,
        added_by: 'Sunny',
        is_in_cart: false,
        linked_staple_id: null,
        created_at: now,
        updated_at: now,
      });
      batch.set(doc(db, ITEMS_PATH, 'item_milk'), {
        name: 'Whole Milk',
        specs_note: 'Organic, 1 gal',
        store_id: null,
        added_by: 'Manu',
        is_in_cart: false,
        linked_staple_id: 'staple_milk',
        created_at: now,
        updated_at: now,
      });
      batch.set(doc(db, ITEMS_PATH, 'item_sourdough'), {
        name: 'Sourdough Bread',
        specs_note: 'Sliced boule',
        store_id: null,
        added_by: 'Sunny',
        is_in_cart: false,
        linked_staple_id: null,
        created_at: now,
        updated_at: now,
      });

      // Walmart sample items (2 — one already in cart so hybrid cart is immediately visible)
      batch.set(doc(db, ITEMS_PATH, 'item_bananas'), {
        name: 'Bananas',
        specs_note: '1 bunch, slightly green',
        store_id: 'store_walmart',
        added_by: 'Manu',
        is_in_cart: false,
        linked_staple_id: null,
        created_at: now,
        updated_at: now,
      });
      batch.set(doc(db, ITEMS_PATH, 'item_greek_yogurt'), {
        name: 'Greek Yogurt',
        specs_note: 'Plain 32 oz',
        store_id: 'store_walmart',
        added_by: 'Sunny',
        is_in_cart: true,
        linked_staple_id: null,
        created_at: now,
        updated_at: now,
      });

      // Costco sample items (2)
      batch.set(doc(db, ITEMS_PATH, 'item_paper_towels'), {
        name: 'Paper Towels',
        specs_note: '12-roll pack',
        store_id: 'store_costco',
        added_by: 'Manu',
        is_in_cart: false,
        linked_staple_id: 'staple_paper_towels',
        created_at: now,
        updated_at: now,
      });
      batch.set(doc(db, ITEMS_PATH, 'item_rotisserie'), {
        name: 'Rotisserie Chicken',
        specs_note: 'If fresh batch out',
        store_id: 'store_costco',
        added_by: 'Sunny',
        is_in_cart: false,
        linked_staple_id: null,
        created_at: now,
        updated_at: now,
      });

      // One-time sentinel document
      batch.set(SEED_META_REF(), {
        seeded: true,
        seeded_at: now,
      });

      await batch.commit();
    } catch (error) {
      // Allow retry if initial offline write failed; do not mask real rule bugs
      const message = error instanceof Error ? error.message : String(error);
      if (message.includes('already exists')) {
        return;
      }
      seedPromise = null;
      handleFirestoreError(error, OperationType.WRITE, 'meta/household_seed');
    }
  })();

  return seedPromise;
}

// ------------------------------------------------------------------
// Real-time subscriptions (bounded queries matching security rules)
// ------------------------------------------------------------------

export function subscribeStores(
  onData: (stores: Store[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, STORES_PATH),
    where('sort_order', '>=', 0),
    orderBy('sort_order', 'asc'),
    limit(50),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => mapStore(d.id, d.data()));
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, STORES_PATH);
    },
  );
}

export function subscribeItems(
  onData: (items: GroceryItem[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, ITEMS_PATH),
    where('is_in_cart', 'in', [true, false]),
    limit(250),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => mapItem(d.id, d.data()));
      // Sort newest first inside active sections on the client (avoids composite index requirement)
      list.sort((a, b) => (b.created_at ?? 0) - (a.created_at ?? 0));
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, ITEMS_PATH);
    },
  );
}

export function subscribeStaples(
  onData: (staples: Staple[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, STAPLES_PATH),
    where('status', 'in', ['in_stock', 'running_low', 'out']),
    limit(200),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => mapStaple(d.id, d.data()));
      list.sort((a, b) => a.name.localeCompare(b.name));
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, STAPLES_PATH);
    },
  );
}

// ------------------------------------------------------------------
// Store mutations
// ------------------------------------------------------------------

export async function createStore(name: string, currentMaxOrder: number): Promise<Store> {
  const cleanName = sanitizeSingleLine(name, SCHEMA_LIMITS.STORE_NAME_MAX);
  if (!cleanName) throw new Error('Store name is required.');

  const id = makeSafeId('store');
  const nextOrder = Math.min(
    SCHEMA_LIMITS.STORE_SORT_MAX,
    Math.max(0, Math.floor(currentMaxOrder) + 10),
  );

  try {
    await setDoc(doc(db, STORES_PATH, id), {
      name: cleanName,
      sort_order: nextOrder,
    });
    return { id, name: cleanName, sort_order: nextOrder };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${STORES_PATH}/${id}`);
  }
}

export async function renameStore(storeId: string, newName: string): Promise<void> {
  const cleanName = sanitizeSingleLine(newName, SCHEMA_LIMITS.STORE_NAME_MAX);
  if (!cleanName) throw new Error('Store name is required.');

  try {
    await updateDoc(doc(db, STORES_PATH, storeId), {
      name: cleanName,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${STORES_PATH}/${storeId}`);
  }
}

export async function deleteStoreAndUnassign(
  storeId: string,
  allItems: GroceryItem[],
  allStaples: Staple[],
): Promise<void> {
  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    // Move any items from this store back to Inbox
    for (const item of allItems) {
      if (item.store_id === storeId) {
        batch.update(doc(db, ITEMS_PATH, item.id), {
          store_id: null,
          is_in_cart: false,
          updated_at: now,
        });
      }
    }

    // Clear default_store_id from any staples referencing this store
    for (const staple of allStaples) {
      if (staple.default_store_id === storeId) {
        batch.update(doc(db, STAPLES_PATH, staple.id), {
          default_store_id: null,
          updated_at: now,
        });
      }
    }

    batch.delete(doc(db, STORES_PATH, storeId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${STORES_PATH}/${storeId}`);
  }
}

// ------------------------------------------------------------------
// Grocery item mutations
// ------------------------------------------------------------------

export interface CreateItemInput {
  name: string;
  specs_note: string;
  store_id: string | null;
  added_by: string;
  linked_staple_id?: string | null;
}

export async function createItem(input: CreateItemInput): Promise<string> {
  const cleanName = sanitizeSingleLine(input.name, SCHEMA_LIMITS.ITEM_NAME_MAX);
  if (!cleanName) throw new Error('Item name is required.');

  const cleanSpecs = sanitizeText(input.specs_note, SCHEMA_LIMITS.SPECS_NOTE_MAX);
  const cleanAuthor =
    sanitizeSingleLine(input.added_by, SCHEMA_LIMITS.ADDED_BY_MAX) || 'Household';
  const safeStoreId = isValidOptionalRef(input.store_id) ? input.store_id : null;
  const safeStapleId = isValidOptionalRef(input.linked_staple_id)
    ? input.linked_staple_id
    : null;

  const id = makeSafeId('item');
  try {
    await setDoc(doc(db, ITEMS_PATH, id), {
      name: cleanName,
      specs_note: cleanSpecs,
      store_id: safeStoreId,
      added_by: cleanAuthor,
      is_in_cart: false,
      linked_staple_id: safeStapleId,
      created_at: serverTimestamp(),
      updated_at: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${ITEMS_PATH}/${id}`);
  }
}

export async function updateItemDetails(
  itemId: string,
  updates: {
    name?: string;
    specs_note: string;
    store_id?: string | null;
    linked_staple_id?: string | null;
  },
): Promise<void> {
  const cleanSpecs = sanitizeText(updates.specs_note, SCHEMA_LIMITS.SPECS_NOTE_MAX);
  const payload: Record<string, unknown> = {
    specs_note: cleanSpecs,
    updated_at: serverTimestamp(),
  };

  if (updates.name !== undefined) {
    const cleanName = sanitizeSingleLine(updates.name, SCHEMA_LIMITS.ITEM_NAME_MAX);
    if (!cleanName) throw new Error('Item name is required.');
    payload.name = cleanName;
  }

  if (updates.store_id !== undefined) {
    payload.store_id = isValidOptionalRef(updates.store_id) ? updates.store_id : null;
    if (payload.store_id === null) {
      payload.is_in_cart = false;
    }
  }

  if (updates.linked_staple_id !== undefined) {
    payload.linked_staple_id = isValidOptionalRef(updates.linked_staple_id)
      ? updates.linked_staple_id
      : null;
  }

  try {
    await updateDoc(doc(db, ITEMS_PATH, itemId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${ITEMS_PATH}/${itemId}`);
  }
}

export async function assignItemStore(
  itemId: string,
  storeId: string | null,
): Promise<void> {
  const safeStoreId = isValidOptionalRef(storeId) ? storeId : null;
  try {
    await updateDoc(doc(db, ITEMS_PATH, itemId), {
      store_id: safeStoreId,
      is_in_cart: false,
      updated_at: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${ITEMS_PATH}/${itemId}`);
  }
}

export async function toggleItemInCart(
  itemId: string,
  isInCart: boolean,
): Promise<void> {
  try {
    await updateDoc(doc(db, ITEMS_PATH, itemId), {
      is_in_cart: Boolean(isInCart),
      updated_at: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${ITEMS_PATH}/${itemId}`);
  }
}

export async function deleteItem(itemId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, ITEMS_PATH, itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${ITEMS_PATH}/${itemId}`);
  }
}

/**
 * Atomic "Finish Shopping Run": deletes every checked (in-cart) item for the
 * given store and automatically flips any linked Staple back to `in_stock`.
 */
export async function finishShoppingRun(
  storeId: string,
  inCartItems: GroceryItem[],
  staplesById: Map<string, Staple>,
): Promise<{ clearedCount: number; restockedStapleNames: string[] }> {
  const targetItems = inCartItems.filter(
    (item) => item.store_id === storeId && item.is_in_cart,
  );
  if (targetItems.length === 0) {
    return { clearedCount: 0, restockedStapleNames: [] };
  }

  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();
    const restockedIds = new Set<string>();
    const restockedStapleNames: string[] = [];

    for (const item of targetItems) {
      batch.delete(doc(db, ITEMS_PATH, item.id));
      if (item.linked_staple_id && !restockedIds.has(item.linked_staple_id)) {
        const linked = staplesById.get(item.linked_staple_id);
        if (linked && linked.status !== 'in_stock') {
          restockedIds.add(item.linked_staple_id);
          restockedStapleNames.push(linked.name);
          batch.update(doc(db, STAPLES_PATH, linked.id), {
            status: 'in_stock',
            updated_at: now,
          });
        }
      }
    }

    await batch.commit();
    return { clearedCount: targetItems.length, restockedStapleNames };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, ITEMS_PATH);
  }
}

// ------------------------------------------------------------------
// Staple mutations
// ------------------------------------------------------------------

export interface SaveStapleInput {
  name: string;
  specs_note: string;
  default_store_id: string | null;
  status?: StapleStatus;
}

export async function createStaple(input: SaveStapleInput): Promise<string> {
  const cleanName = sanitizeSingleLine(input.name, SCHEMA_LIMITS.ITEM_NAME_MAX);
  if (!cleanName) throw new Error('Staple name is required.');

  const cleanSpecs = sanitizeText(input.specs_note, SCHEMA_LIMITS.SPECS_NOTE_MAX);
  const safeStoreId = isValidOptionalRef(input.default_store_id)
    ? input.default_store_id
    : null;
  const status: StapleStatus = input.status ?? 'in_stock';
  const id = makeSafeId('staple');

  try {
    await setDoc(doc(db, STAPLES_PATH, id), {
      name: cleanName,
      specs_note: cleanSpecs,
      status,
      default_store_id: safeStoreId,
      updated_at: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${STAPLES_PATH}/${id}`);
  }
}

export async function updateStaple(
  stapleId: string,
  input: SaveStapleInput,
): Promise<void> {
  const cleanName = sanitizeSingleLine(input.name, SCHEMA_LIMITS.ITEM_NAME_MAX);
  if (!cleanName) throw new Error('Staple name is required.');

  const cleanSpecs = sanitizeText(input.specs_note, SCHEMA_LIMITS.SPECS_NOTE_MAX);
  const safeStoreId = isValidOptionalRef(input.default_store_id)
    ? input.default_store_id
    : null;

  try {
    await updateDoc(doc(db, STAPLES_PATH, stapleId), {
      name: cleanName,
      specs_note: cleanSpecs,
      default_store_id: safeStoreId,
      updated_at: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${STAPLES_PATH}/${stapleId}`);
  }
}

export async function deleteStapleAndUnlink(
  stapleId: string,
  allItems: GroceryItem[],
): Promise<void> {
  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    for (const item of allItems) {
      if (item.linked_staple_id === stapleId) {
        batch.update(doc(db, ITEMS_PATH, item.id), {
          linked_staple_id: null,
          updated_at: now,
        });
      }
    }

    batch.delete(doc(db, STAPLES_PATH, stapleId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${STAPLES_PATH}/${stapleId}`);
  }
}

/**
 * Sets a Staple's status. If set to `running_low` or `out`, automatically adds
 * the staple (with saved specs_note and linked_staple_id) to the Inbox if it is
 * not already on the Inbox or any Store list.
 */
export async function updateStapleStatusWithInboxSync(
  staple: Staple,
  nextStatus: StapleStatus,
  activeItems: GroceryItem[],
  addedBy: string,
): Promise<{ addedToInbox: boolean; existingMatch: GroceryItem | null }> {
  const existingMatch =
    activeItems.find((item) => item.linked_staple_id === staple.id) ??
    activeItems.find(
      (item) => normalizeLookup(item.name) === normalizeLookup(staple.name),
    ) ??
    null;

  const shouldAddToInbox =
    (nextStatus === 'running_low' || nextStatus === 'out') && !existingMatch;

  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    batch.update(doc(db, STAPLES_PATH, staple.id), {
      status: nextStatus,
      updated_at: now,
    });

    if (shouldAddToInbox) {
      const cleanAuthor =
        sanitizeSingleLine(addedBy, SCHEMA_LIMITS.ADDED_BY_MAX) || 'Household';
      const newItemId = makeSafeId('item');
      batch.set(doc(db, ITEMS_PATH, newItemId), {
        name: sanitizeSingleLine(staple.name, SCHEMA_LIMITS.ITEM_NAME_MAX),
        specs_note: sanitizeText(staple.specs_note, SCHEMA_LIMITS.SPECS_NOTE_MAX),
        store_id: null,
        added_by: cleanAuthor,
        is_in_cart: false,
        linked_staple_id: staple.id,
        created_at: now,
        updated_at: now,
      });
    }

    await batch.commit();
    return { addedToInbox: shouldAddToInbox, existingMatch };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${STAPLES_PATH}/${staple.id}`);
  }
}
