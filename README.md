# PantryRun

I built PantryRun, a mobile-first shared household grocery list and staples tracker designed for fast, everyday use between two people with real-time syncing across phones. It solves the messy cycle of scattered texts, forgotten items, duplicate buys, and last-minute store runs by combining one quick Inbox for adding items, store-sorted lists with a clean In Cart checklist, and a 3-state Staples inventory for recurring essentials. It gives households one calm, reliable source of truth so anyone can drop an item in seconds, sort before a trip, and check things off smoothly in the aisle without extra friction.

## Key Features
- **Private Household Sync + Public Demo Mode:** Verified household members sign in with Google to access the locked-down real-time Firebase Firestore database. Visitors can click **Try interactive demo** to explore every feature in an isolated, browser-local sandbox that never touches the live database.
- **Inbox (Quick Add):** Two-field entry (`Item Name` + optional `Specs / Note`) with live duplicate checks and in-stock staple suggestions, plus one-tap sorting into stores.
- **Stores & Hybrid Cart:** Store-filtered lists (`Walmart`, `Costco`, `Other`, plus custom stores) with check-off into a collapsible **In Cart** section and a one-tap **Finish Shopping Run** button that automatically flips linked staples back to `In Stock`.
- **Staples Inventory:** 3-state toggle (`In Stock`, `Running Low`, `Out`) that automatically adds low or out-of-stock staples to the **Inbox** with their saved note.

## Security Architecture
- **Firestore Rules (`firestore.rules`):** Default-deny catch-all with `request.auth != null`, `email_verified == true`, and explicit household email allowlisting evaluated before schema/type validation, key allowlists, server timestamp checks, and immutable fields.
- **Isolated Demo Mode (`src/lib/demoRepository.ts`):** Runs entirely in browser `localStorage` with zero network reads or writes to Firestore.
