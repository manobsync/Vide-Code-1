# Security Specification — PantryRun (Phase 1 Shared Household)

> Note on Phase 1 Access Model: The user explicitly requested **no login, email, or password for Phase 1** with a lightweight device-saved name-tag picker for a shared household list. Because there is no Firebase Auth session in Phase 1, the rules enforce strict schema validation, key allowlists, field-size limits, immutable fields, server timestamps, relational existence checks, and action-scoped updates rather than `request.auth`. Before sharing this app outside a trusted household, Phase 2 should introduce Firebase Authentication or a household passcode gate in `src/lib/identity.ts` and lock down `firestore.rules` with `request.auth != null`.

## 1. Data Invariants
1. **Strict Store Schema**: Every store doc ID matches `^[a-zA-Z0-9_\-]+$` (<= 128 chars), contains only `name` (1..60 chars) and `sort_order` (number `0..10000`).
2. **Strict Item Schema & Immutability**: Every item contains strictly `name` (1..120), `specs_note` (0..200), `store_id` (null or valid existing store ID), `added_by` (1..40), `is_in_cart` (bool), `linked_staple_id` (null or valid existing staple ID), `created_at` (server timestamp, immutable after creation), and `updated_at` (server timestamp).
3. **Strict Staple Schema**: Every staple contains strictly `name` (1..120), `specs_note` (0..200), `status` (`in_stock` | `running_low` | `out`), `default_store_id` (null or valid existing store ID), and `updated_at` (server timestamp).
4. **No Shadow Fields**: Both `create` and `update` reject any unexpected fields via `hasAll` / `hasOnly` and `affectedKeys().hasOnly(...)`.
5. **One-Time Seed Sentinel**: `/meta/household_seed` can only be created once (`seeded == true`, `seeded_at == request.time`) and cannot be updated or deleted.

## 2. The "Dirty Dozen" Attack Payloads (Must Fail)
1. **Shadow field on item create**: `{ name: "Milk", specs_note: "", store_id: null, added_by: "Sam", is_in_cart: false, linked_staple_id: null, isAdmin: true, created_at: serverTime, updated_at: serverTime }`
2. **Oversized item name (>120 chars)** on `/items/item-1`.
3. **Oversized specs_note (>200 chars)** on `/items/item-1`.
4. **Invalid store_id format (`../../etc/passwd`)** on `/items/item-1`.
5. **Orphaned store_id (`nonexistent-store-xyz`)** on `/items/item-1` create.
6. **Client-forged `created_at` timestamp** (not equal to `request.time`) on `/items/item-1` create.
7. **Mutating immutable `created_at` or `added_by`** during item update.
8. **Invalid staple status (`"maybe"`)** on `/staples/staple-1`.
9. **Oversized store name (>60 chars)** on `/stores/store-1`.
10. **Out-of-range `sort_order` (-5 or 999999)** on `/stores/store-1`.
11. **Malformed document ID (`bad$id with spaces`)** on `/items/{itemId}` create.
12. **Overwriting or deleting `/meta/household_seed`** after creation.
