# Security Specification — PantryRun (Phase 2 Authenticated Household + Public Demo)

## Access Model
- **Private Live Database (Firestore):** Locked down to **verified Google Sign-In accounts** allowlisted by SHA-256 email hash in `firestore.rules` (no plaintext emails committed to source control or documentation). Every single read, list, create, update, and delete requires `isHouseholdMember()` (`request.auth != null && request.auth.token.email_verified == true && hashing.sha256(request.auth.token.email.lower()).toHexString().lower() in [...]`).
- **Public Interactive Demo:** Visitors click **Try interactive demo**, which runs 100% inside browser `localStorage` with realistic sample data and makes zero Firestore reads or writes.

## 1. Data Invariants
1. **Strict Household Auth Gate**: Unauthenticated users and non-allowlisted Google accounts (even with verified emails) receive `PERMISSION_DENIED` on all collections.
2. **Strict Store Schema**: Every store doc ID matches `^[a-zA-Z0-9_\-]+$` (<= 128 chars), contains only `name` (1..60 chars) and `sort_order` (number `0..10000`).
3. **Strict Item Schema & Immutability**: Every item contains strictly `name` (1..120), `specs_note` (0..200), `store_id` (null or valid existing store ID), `added_by` (1..40), `is_in_cart` (bool), `linked_staple_id` (null or valid existing staple ID), `created_at` (server timestamp, immutable after creation), and `updated_at` (server timestamp).
4. **Strict Staple Schema**: Every staple contains strictly `name` (1..120), `specs_note` (0..200), `status` (`in_stock` | `running_low` | `out`), `default_store_id` (null or valid existing store ID), and `updated_at` (server timestamp).
5. **No Shadow Fields**: Both `create` and `update` reject any unexpected fields via `hasAll` / `hasOnly` and `affectedKeys().hasOnly(...)`.
6. **One-Time Seed Sentinel**: `/meta/household_seed` can only be created once (`seeded == true`, `seeded_at == request.time`) and cannot be updated or deleted.

## 2. Key Attack Scenarios (All Denied)
1. Unauthenticated read/list/write to `/stores`, `/items`, `/staples`, or `/meta/household_seed`.
2. Non-allowlisted Google account (e.g., `visitor@gmail.com`, `email_verified: true`) attempting any read/write.
3. Spoofed allowlisted email with `email_verified: false`.
4. Shadow field injection (`isAdmin: true`) on create or update.
5. Oversized `name` (>120 chars), `specs_note` (>200 chars), or store `name` (>60 chars).
6. Mutating immutable `created_at` or `added_by` on item update.
7. Orphaned `store_id` / `linked_staple_id` / `default_store_id`.
8. Overwriting or deleting `/meta/household_seed`.
