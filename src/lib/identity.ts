import type { HouseholdIdentity, IdentityProvider } from '../types/grocery';
import { SCHEMA_LIMITS, sanitizeSingleLine } from './validation';

const ACTIVE_KEY = 'pantryrun_active_identity_v1';
const SAVED_NAMES_KEY = 'pantryrun_known_names_v1';

export const DEFAULT_HOUSEHOLD_NAMES = ['Sunny', 'Manu'];

/**
 * SHA-256 hex digests of the verified Google accounts allowlisted for the
 * private Firestore database (no plaintext emails stored in client code).
 * Keep in sync with firestore.rules.
 */
const HOUSEHOLD_EMAIL_HASH_TO_NAME: Record<string, string> = {
  e488e7010bc83936d5b089181f6995eeef1ef8c2d55216210c4c6132ab0aed57: 'Manu',
  '492c3a7b68ff363ca8796ce0d666e1244cd5a3a8197aa30d6a135138764a20bd': 'Sunny',
};

async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function resolveAllowedHouseholdMember(
  email: string | null | undefined,
  emailVerified?: boolean,
): Promise<string | null> {
  if (!email || emailVerified === false) return null;
  const normalized = email.trim().toLowerCase();
  const hash = await sha256Hex(normalized);
  return HOUSEHOLD_EMAIL_HASH_TO_NAME[hash] ?? null;
}

const LEGACY_STARTER_NAMES = new Set(['mom', 'dad', 'maya', 'sam']);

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
 * Local name-tag adapter used in browser-local Demo Mode (and available as
 * a clean fallback interface matching authenticated HouseholdIdentity).
 */
export const localNameTagIdentity: IdentityProvider = {
  getCurrent(): HouseholdIdentity | null {
    const saved = readJson<HouseholdIdentity | null>(ACTIVE_KEY, null);
    if (!saved || typeof saved.displayName !== 'string') return null;
    const clean = sanitizeSingleLine(saved.displayName, SCHEMA_LIMITS.ADDED_BY_MAX);
    if (!clean || LEGACY_STARTER_NAMES.has(clean.toLowerCase())) return null;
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
      .filter((item) => Boolean(item) && !LEGACY_STARTER_NAMES.has(item.toLowerCase()));
  },

  clear(): void {
    try {
      window.localStorage.removeItem(ACTIVE_KEY);
    } catch {
      // Ignore storage errors.
    }
  },
};

export function mergeHouseholdNameSuggestions(): string[] {
  return [...DEFAULT_HOUSEHOLD_NAMES];
}
