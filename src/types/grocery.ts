export type StapleStatus = 'in_stock' | 'running_low' | 'out';

export type AppTab = 'inbox' | 'stores' | 'staples';

export interface Store {
  id: string;
  name: string;
  sort_order: number;
}

export interface GroceryItem {
  id: string;
  name: string;
  specs_note: string;
  store_id: string | null;
  added_by: string;
  is_in_cart: boolean;
  linked_staple_id: string | null;
  created_at: number | null;
  updated_at: number | null;
}

export interface Staple {
  id: string;
  name: string;
  specs_note: string;
  status: StapleStatus;
  default_store_id: string | null;
  updated_at: number | null;
}

/**
 * Decoupled identity contract so Phase 2 can replace the lightweight
 * device-saved name picker with Firebase Authentication or a household
 * passcode without rewriting UI components.
 */
export interface HouseholdIdentity {
  displayName: string;
  mode: 'name_tag';
  /** Reserved for Phase 2 real auth UID mapping. */
  uid?: string | null;
}

export interface IdentityProvider {
  getCurrent(): HouseholdIdentity | null;
  setActiveName(name: string): HouseholdIdentity;
  getSavedNames(): string[];
  clear(): void;
}
