import type { HouseholdIdentity, IdentityProvider } from '../types/grocery';
import { SCHEMA_LIMITS, sanitizeSingleLine } from './validation';

const ACTIVE_KEY = 'pantryrun_active_identity_v1';
const SAVED_NAMES_KEY = 'pantryrun_known_names_v1';

export const DEFAULT_HOUSEHOLD_NAMES = ['Mom', 'Dad', 'Maya', 'Sam'];

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota/privacy failures gracefully.
  }
}

/**
 * Phase 1 Identity Adapter (device-local name tag, no login/password).
 *
 * Phase 2 migration path:
 * Implement IdentityProvider backed by Firebase Authentication (or a
 * shared household passcode token) and inject it into the app root.
 */
export const localNameTagIdentity: IdentityProvider = {
  getCurrent(): HouseholdIdentity | null {
    const saved = readJson<HouseholdIdentity | null>(ACTIVE_KEY, null);
    if (!saved || typeof saved.displayName !== 'string') return null;
    const clean = sanitizeSingleLine(saved.displayName, SCHEMA_LIMITS.ADDED_BY_MAX);
    if (!clean) return null;
    return {
      displayName: clean,
      mode: 'name_tag',
      uid: null,
    };
  },

  setActiveName(rawName: string): HouseholdIdentity {
    const clean = sanitizeSingleLine(rawName, SCHEMA_LIMITS.ADDED_BY_MAX);
    if (!clean) {
      throw new Error('Please enter a name.');
    }

    const identity: HouseholdIdentity = {
      displayName: clean,
      mode: 'name_tag',
      uid: null,
    };
    writeJson(ACTIVE_KEY, identity);

    const existing = this.getSavedNames();
    const existsCaseInsensitive = existing.some(
      (n) => n.toLowerCase() === clean.toLowerCase(),
    );
    if (!existsCaseInsensitive) {
      writeJson(SAVED_NAMES_KEY, [clean, ...existing].slice(0, 12));
    }

    return identity;
  },

  getSavedNames(): string[] {
    const saved = readJson<string[]>(SAVED_NAMES_KEY, []);
    if (!Array.isArray(saved)) return [];
    return saved
      .filter((item): item is string => typeof item === 'string')
      .map((item) => sanitizeSingleLine(item, SCHEMA_LIMITS.ADDED_BY_MAX))
      .filter(Boolean);
  },

  clear(): void {
    try {
      window.localStorage.removeItem(ACTIVE_KEY);
    } catch {
      // Ignore storage errors.
    }
  },
};

export function mergeHouseholdNameSuggestions(
  deviceNames: string[],
  itemAuthors: string[],
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const name of [...deviceNames, ...itemAuthors, ...DEFAULT_HOUSEHOLD_NAMES]) {
    const clean = sanitizeSingleLine(name, SCHEMA_LIMITS.ADDED_BY_MAX);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
  }

  return result.slice(0, 12);
}
