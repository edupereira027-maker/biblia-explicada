import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_PREFERENCES,
  READING_FONT_SIZE_MAX,
  READING_FONT_SIZE_MIN,
  THEME_COLOR_META,
  THEME_CSS_TOKENS,
  applyPreferencesToRoot,
  loadPreferences,
  savePreferences,
  stepFontSize,
  validatePreferences,
} from '../index';
import type { ReadingPreferences } from '../index';
import { PREFERENCES_KEY } from '../../shared';
import type { StoragePort } from '../../shared';

function createMemoryStorage(initial: Record<string, unknown> = {}): StoragePort {
  const map = new Map<string, unknown>(Object.entries(initial));
  return {
    get<T>(key: string): T | null {
      return map.has(key) ? (map.get(key) as T) : null;
    },
    set<T>(key: string, value: T): void {
      map.set(key, value);
    },
    remove(key: string): void {
      map.delete(key);
    },
    isMemoryFallback: true,
  };
}

describe('preferences-store', () => {
  beforeEach(() => {
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.removeAttribute('style');
    document.head.innerHTML = '<meta name="theme-color" content="#141619" />';
  });

  it('validates valid records and falls back to defaults for invalid values (E02-REQ-08)', () => {
    expect(validatePreferences({ version: 1, fontSizePx: 22, theme: 'sepia' })).toEqual({
      version: 1,
      fontSizePx: 22,
      theme: 'sepia',
    });

    expect(validatePreferences(null)).toEqual(DEFAULT_PREFERENCES);
    expect(validatePreferences('invalid')).toEqual(DEFAULT_PREFERENCES);
    expect(validatePreferences({ version: 2, fontSizePx: 20, theme: 'light' })).toEqual(
      DEFAULT_PREFERENCES,
    );
    expect(validatePreferences({ version: 1, fontSizePx: 12, theme: 'dark' })).toEqual(
      DEFAULT_PREFERENCES,
    );
    expect(validatePreferences({ version: 1, fontSizePx: 30, theme: 'dark' })).toEqual(
      DEFAULT_PREFERENCES,
    );
    expect(validatePreferences({ version: 1, fontSizePx: 19, theme: 'dark' })).toEqual(
      DEFAULT_PREFERENCES,
    );
    expect(validatePreferences({ version: 1, fontSizePx: 18, theme: 'neon' })).toEqual(
      DEFAULT_PREFERENCES,
    );
  });

  it('steps font size in 2px increments clamped to [14, 26] (E02-REQ-03, E02-REQ-04)', () => {
    expect(stepFontSize(18, 1)).toBe(20);
    expect(stepFontSize(18, -1)).toBe(16);
    expect(stepFontSize(READING_FONT_SIZE_MIN, -1)).toBe(READING_FONT_SIZE_MIN);
    expect(stepFontSize(READING_FONT_SIZE_MAX, 1)).toBe(READING_FONT_SIZE_MAX);
    expect(stepFontSize(999, 1)).toBe(20);
  });

  it('loads defaults when storage is empty, corrupt, or throws (E02-REQ-01, E02-REQ-08)', () => {
    expect(loadPreferences(createMemoryStorage())).toEqual(DEFAULT_PREFERENCES);
    expect(
      loadPreferences(
        createMemoryStorage({
          [PREFERENCES_KEY]: { version: 1, fontSizePx: 12, theme: 'neon' },
        }),
      ),
    ).toEqual(DEFAULT_PREFERENCES);

    const throwingStorage: StoragePort = {
      get: vi.fn(() => {
        throw new Error('SecurityError');
      }),
      set: vi.fn(() => {
        throw new Error('QuotaExceededError');
      }),
      remove: vi.fn(),
      isMemoryFallback: false,
    };

    expect(loadPreferences(throwingStorage)).toEqual(DEFAULT_PREFERENCES);
    expect(() =>
      savePreferences(throwingStorage, { version: 1, fontSizePx: 22, theme: 'sepia' }),
    ).not.toThrow();
  });

  it('saves and restores validated preferences using PREFERENCES_KEY (E02-REQ-06, E02-REQ-07)', () => {
    const storage = createMemoryStorage();
    const prefs: ReadingPreferences = { version: 1, fontSizePx: 22, theme: 'sepia' };

    savePreferences(storage, prefs);
    expect(storage.get<ReadingPreferences>(PREFERENCES_KEY)).toEqual(prefs);
    expect(loadPreferences(storage)).toEqual(prefs);
  });

  it('applies dataset.theme, CSS custom properties, and meta theme-color to :root (E02-REQ-05)', () => {
    const prefs: ReadingPreferences = { version: 1, fontSizePx: 24, theme: 'light' };
    applyPreferencesToRoot(prefs);

    expect(document.documentElement.dataset.theme).toBe('light');
    expect(document.documentElement.style.getPropertyValue('--reading-font-size')).toBe('24px');
    for (const [token, value] of Object.entries(THEME_CSS_TOKENS.light)) {
      expect(document.documentElement.style.getPropertyValue(token)).toBe(value);
    }
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      THEME_COLOR_META.light,
    );
  });
});
