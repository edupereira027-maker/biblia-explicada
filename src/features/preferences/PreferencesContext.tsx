import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import {
  READING_FONT_SIZE_MAX,
  READING_FONT_SIZE_MIN,
  applyPreferencesToRoot,
  loadPreferences,
  savePreferences,
  stepFontSize,
} from '../../domain/preferences';
import type { ReadingPreferences, ReadingTheme } from '../../domain/preferences';
import type { StoragePort } from '../../domain/shared';

export interface PreferencesContextValue {
  readonly preferences: ReadingPreferences;
  readonly setTheme: (theme: ReadingTheme) => void;
  readonly increaseFontSize: () => void;
  readonly decreaseFontSize: () => void;
  readonly canIncrease: boolean;
  readonly canDecrease: boolean;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export interface PreferencesProviderProps {
  readonly storage: StoragePort;
  readonly children: ReactNode;
}

export function PreferencesProvider({ storage, children }: PreferencesProviderProps) {
  const [preferences, setPreferences] = useState<ReadingPreferences>(() =>
    loadPreferences(storage),
  );
  const preferencesRef = useRef<ReadingPreferences>(preferences);

  useLayoutEffect(() => {
    preferencesRef.current = preferences;
    applyPreferencesToRoot(preferences);
  }, [preferences]);

  const commitPreferences = useCallback(
    (next: ReadingPreferences) => {
      preferencesRef.current = next;
      setPreferences(next);
      savePreferences(storage, next);
    },
    [storage],
  );

  const setTheme = useCallback(
    (theme: ReadingTheme) => {
      const current = preferencesRef.current;
      if (current.theme === theme) {
        return;
      }
      commitPreferences({
        version: 1,
        fontSizePx: current.fontSizePx,
        theme,
      });
    },
    [commitPreferences],
  );

  const increaseFontSize = useCallback(() => {
    const current = preferencesRef.current;
    const nextSize = stepFontSize(current.fontSizePx, 1);
    if (nextSize === current.fontSizePx) {
      return;
    }
    commitPreferences({
      version: 1,
      fontSizePx: nextSize,
      theme: current.theme,
    });
  }, [commitPreferences]);

  const decreaseFontSize = useCallback(() => {
    const current = preferencesRef.current;
    const nextSize = stepFontSize(current.fontSizePx, -1);
    if (nextSize === current.fontSizePx) {
      return;
    }
    commitPreferences({
      version: 1,
      fontSizePx: nextSize,
      theme: current.theme,
    });
  }, [commitPreferences]);

  const value = useMemo<PreferencesContextValue>(
    () => ({
      preferences,
      setTheme,
      increaseFontSize,
      decreaseFontSize,
      canIncrease: preferences.fontSizePx < READING_FONT_SIZE_MAX,
      canDecrease: preferences.fontSizePx > READING_FONT_SIZE_MIN,
    }),
    [preferences, setTheme, increaseFontSize, decreaseFontSize],
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function useReadingPreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error('useReadingPreferences must be used within a PreferencesProvider.');
  }
  return ctx;
}
