import { PREFERENCES_KEY } from '../shared/storage-port';
import type { StoragePort } from '../shared/storage-port';
import {
  DEFAULT_FONT_SIZE_PX,
  DEFAULT_PREFERENCES,
  READING_FONT_SIZE_MAX,
  READING_FONT_SIZE_MIN,
  READING_FONT_SIZE_STEP,
  READING_THEMES,
  THEME_COLOR_META,
  THEME_CSS_TOKENS,
} from './types';
import type { ReadingPreferences, ReadingTheme } from './types';

function isValidTheme(value: unknown): value is ReadingTheme {
  return typeof value === 'string' && READING_THEMES.includes(value as ReadingTheme);
}

function isValidFontSize(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= READING_FONT_SIZE_MIN &&
    value <= READING_FONT_SIZE_MAX &&
    (value - READING_FONT_SIZE_MIN) % READING_FONT_SIZE_STEP === 0
  );
}

export function validatePreferences(raw: unknown): ReadingPreferences {
  if (!raw || typeof raw !== 'object') {
    return DEFAULT_PREFERENCES;
  }

  const candidate = raw as Record<string, unknown>;
  if (candidate.version !== 1) {
    return DEFAULT_PREFERENCES;
  }

  if (!isValidFontSize(candidate.fontSizePx) || !isValidTheme(candidate.theme)) {
    return DEFAULT_PREFERENCES;
  }

  return {
    version: 1,
    fontSizePx: candidate.fontSizePx,
    theme: candidate.theme,
  };
}

export function stepFontSize(current: number, deltaSteps: 1 | -1): number {
  const base = isValidFontSize(current) ? current : DEFAULT_FONT_SIZE_PX;
  const next = base + deltaSteps * READING_FONT_SIZE_STEP;
  return Math.min(READING_FONT_SIZE_MAX, Math.max(READING_FONT_SIZE_MIN, next));
}

export function loadPreferences(storage: StoragePort): ReadingPreferences {
  try {
    const raw = storage.get<unknown>(PREFERENCES_KEY);
    if (raw === null || raw === undefined) {
      return DEFAULT_PREFERENCES;
    }
    return validatePreferences(raw);
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(storage: StoragePort, preferences: ReadingPreferences): void {
  try {
    storage.set<ReadingPreferences>(PREFERENCES_KEY, validatePreferences(preferences));
  } catch {
    // Fallback em memória silencioso quando storage falha (E02-REQ-08 / INV-4).
  }
}

export function applyPreferencesToRoot(
  preferences: ReadingPreferences,
  doc: Document | undefined = typeof document !== 'undefined' ? document : undefined,
): void {
  if (!doc) {
    return;
  }

  const validated = validatePreferences(preferences);
  const root = doc.documentElement;
  root.dataset.theme = validated.theme;
  root.style.setProperty('--reading-font-size', `${validated.fontSizePx}px`);

  const tokens = THEME_CSS_TOKENS[validated.theme];
  for (const [token, value] of Object.entries(tokens)) {
    root.style.setProperty(token, value);
  }

  const themeMeta = doc.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', THEME_COLOR_META[validated.theme]);
  }
}
