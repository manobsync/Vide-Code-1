import type { StapleStatus } from '../types/grocery';

/**
 * Validation constants synced verbatim with firebase-blueprint.json
 * and firestore.rules.
 */
export const SCHEMA_LIMITS = {
  ID_MAX: 128,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  STORE_NAME_MIN: 1,
  STORE_NAME_MAX: 60,
  STORE_SORT_MIN: 0,
  STORE_SORT_MAX: 10000,
  ITEM_NAME_MIN: 1,
  ITEM_NAME_MAX: 120,
  SPECS_NOTE_MAX: 200,
  ADDED_BY_MIN: 1,
  ADDED_BY_MAX: 40,
} as const;

export const VALID_STAPLE_STATUSES: readonly StapleStatus[] = [
  'in_stock',
  'running_low',
  'out',
];

export function sanitizeText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function sanitizeSingleLine(value: string, maxLength: number): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

export function makeSafeId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16) || 'rec';
  return `${cleanPrefix}_${random}`;
}

export function isValidOptionalRef(id: string | null | undefined): id is string {
  return (
    typeof id === 'string' &&
    id.length >= 1 &&
    id.length <= SCHEMA_LIMITS.ID_MAX &&
    SCHEMA_LIMITS.ID_PATTERN.test(id)
  );
}

export function normalizeLookup(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
