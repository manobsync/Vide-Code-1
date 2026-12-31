import type { GroceryItem, Staple, Store } from '../types/grocery';

const DEMO_STORAGE_KEY = 'pantryrun_demo_sandbox_v1';

export interface DemoSnapshot {
  stores: Store[];
  items: GroceryItem[];
  staples: Staple[];
}

export function createInitialDemoSnapshot(): DemoSnapshot {
  const now = Date.now();
  return {
    stores: [
      { id: 'demo_store_walmart', name: 'Walmart', sort_order: 10 },
      { id: 'demo_store_costco', name: 'Costco', sort_order: 20 },
      { id: 'demo_store_other', name: 'Other', sort_order: 30 },
    ],
    staples: [
      {
        id: 'demo_staple_milk',
        name: 'Whole Milk',
        specs_note: 'Organic, 1 gal',
        status: 'running_low',
        default_store_id: 'demo_store_costco',
        updated_at: now - 3600_000,
      },
      {
        id: 'demo_staple_paper_towels',
        name: 'Paper Towels',
        specs_note: '12-roll pack',
        status: 'out',
        default_store_id: 'demo_store_costco',
        updated_at: now - 7200_000,
      },
      {
        id: 'demo_staple_olive_oil',
        name: 'Olive Oil',
        specs_note: 'Kirkland extra virgin, 2L',
        status: 'in_stock',
        default_store_id: 'demo_store_costco',
        updated_at: now - 86400_000,
      },
      {
        id: 'demo_staple_rice',
        name: 'Jasmine Rice',
        specs_note: '20 lb bag',
        status: 'in_stock',
        default_store_id: 'demo_store_costco',
        updated_at: now - 86400_000 * 2,
      },
      {
        id: 'demo_staple_detergent',
        name: 'Laundry Detergent',
        specs_note: 'Free & clear liquid',
        status: 'in_stock',
        default_store_id: 'demo_store_walmart',
        updated_at: now - 86400_000 * 3,
      },
      {
        id: 'demo_staple_eggs',
        name: 'Eggs',
        specs_note: 'Pasture-raised, 18 ct',
        status: 'in_stock',
        default_store_id: 'demo_store_walmart',
        updated_at: now - 86400_000 * 4,
      },
    ],
    items: [
      {
        id: 'demo_item_avocados',
        name: 'Avocados',
        specs_note: '4 slightly firm',
        store_id: null,
        added_by: 'Sunny',
        is_in_cart: false,
        linked_staple_id: null,
        created_at: now - 600_000,
        updated_at: now - 600_000,
      },
      {
        id: 'demo_item_milk',
        name: 'Whole Milk',
        specs_note: 'Organic, 1 gal',
        store_id: null,
        added_by: 'Manu',
        is_in_cart: false,
        linked_staple_id: 'demo_staple_milk',
        created_at: now - 1200_000,
        updated_at: now - 1200_000,
      },
      {
        id: 'demo_item_sourdough',
        name: 'Sourdough Bread',
        specs_note: 'Sliced boule',
        store_id: null,
        added_by: 'Sunny',
        is_in_cart: false,
        linked_staple_id: null,
        created_at: now - 1800_000,
        updated_at: now - 1800_000,
      },
      {
        id: 'demo_item_bananas',
        name: 'Bananas',
        specs_note: '1 bunch, slightly green',
        store_id: 'demo_store_walmart',
        added_by: 'Manu',
        is_in_cart: false,
        linked_staple_id: null,
        created_at: now - 2400_000,
        updated_at: now - 2400_000,
      },
      {
        id: 'demo_item_greek_yogurt',
        name: 'Greek Yogurt',
        specs_note: 'Plain 32 oz',
        store_id: 'demo_store_walmart',
        added_by: 'Sunny',
        is_in_cart: true,
        linked_staple_id: null,
        created_at: now - 3000_000,
        updated_at: now - 3000_000,
      },
      {
        id: 'demo_item_paper_towels',
        name: 'Paper Towels',
        specs_note: '12-roll pack',
        store_id: 'demo_store_costco',
        added_by: 'Manu',
        is_in_cart: false,
        linked_staple_id: 'demo_staple_paper_towels',
        created_at: now - 3600_000,
        updated_at: now - 3600_000,
      },
      {
        id: 'demo_item_rotisserie',
        name: 'Rotisserie Chicken',
        specs_note: 'If fresh batch out',
        store_id: 'demo_store_costco',
        added_by: 'Sunny',
        is_in_cart: false,
        linked_staple_id: null,
        created_at: now - 4200_000,
        updated_at: now - 4200_000,
      },
    ],
  };
}

export function loadDemoSnapshot(): DemoSnapshot {
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) {
      const initial = createInitialDemoSnapshot();
      saveDemoSnapshot(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<DemoSnapshot>;
    if (
      !Array.isArray(parsed.stores) ||
      !Array.isArray(parsed.items) ||
      !Array.isArray(parsed.staples)
    ) {
      const initial = createInitialDemoSnapshot();
      saveDemoSnapshot(initial);
      return initial;
    }
    return {
      stores: parsed.stores,
      items: parsed.items,
      staples: parsed.staples,
    };
  } catch {
    return createInitialDemoSnapshot();
  }
}

export function saveDemoSnapshot(snapshot: DemoSnapshot): void {
  try {
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota/privacy failures gracefully.
  }
}

export function resetDemoSnapshot(): DemoSnapshot {
  const initial = createInitialDemoSnapshot();
  saveDemoSnapshot(initial);
  return initial;
}
