import { useEffect } from 'react';
import {
  READING_THEMES,
  THEME_COLOR_META,
  THEME_LABELS,
} from '../../domain/preferences';
import { useReadingPreferences } from './PreferencesContext';

export interface PreferencesSheetProps {
  readonly onClose: () => void;
}

export function PreferencesSheet({ onClose }: PreferencesSheetProps) {
  const {
    preferences,
    setTheme,
    increaseFontSize,
    decreaseFontSize,
    canIncrease,
    canDecrease,
  } = useReadingPreferences();

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 md:items-center md:p-6"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Preferências de leitura"
        className="flex max-h-[85dvh] w-full flex-col gap-5 overflow-y-auto rounded-t-[20px] border-t border-[var(--border-hairline)] bg-[var(--surface-raised)] px-4 pt-3 pb-6 text-[var(--reading-fg)] md:max-w-[440px] md:rounded-[18px] md:border"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mx-auto h-1 w-10 shrink-0 rounded-full bg-[var(--border-hairline)] md:hidden" />

        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[16px] font-bold">Preferências de leitura</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar preferências de leitura"
            className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[10px] border border-[var(--border-hairline)] bg-transparent text-[16px] font-bold text-[var(--reading-fg)]"
          >
            ×
          </button>
        </div>

        <section aria-label="Tamanho da fonte" className="flex flex-col gap-2">
          <span className="text-[12px] font-semibold tracking-[0.04em] text-[var(--ink-secondary)] uppercase">
            Tamanho da fonte
          </span>
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={decreaseFontSize}
              disabled={!canDecrease}
              aria-label="Diminuir tamanho da fonte"
              className={`inline-flex min-h-[44px] min-w-[44px] flex-1 items-center justify-center rounded-[10px] border text-[16px] font-bold ${
                canDecrease
                  ? 'cursor-pointer border-[var(--border-hairline)] bg-[var(--reading-bg)] text-[var(--reading-fg)]'
                  : 'cursor-not-allowed border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--ink-disabled)]'
              }`}
            >
              A−
            </button>
            <span
              aria-live="polite"
              data-testid="font-size-value"
              className="min-w-[56px] text-center text-[15px] font-bold text-[var(--reading-fg)] tabular-nums"
            >
              {preferences.fontSizePx}px
            </span>
            <button
              type="button"
              onClick={increaseFontSize}
              disabled={!canIncrease}
              aria-label="Aumentar tamanho da fonte"
              className={`inline-flex min-h-[44px] min-w-[44px] flex-1 items-center justify-center rounded-[10px] border text-[16px] font-bold ${
                canIncrease
                  ? 'cursor-pointer border-[var(--border-hairline)] bg-[var(--reading-bg)] text-[var(--reading-fg)]'
                  : 'cursor-not-allowed border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--ink-disabled)]'
              }`}
            >
              A+
            </button>
          </div>
        </section>

        <section aria-label="Tema de leitura" className="flex flex-col gap-2">
          <span className="text-[12px] font-semibold tracking-[0.04em] text-[var(--ink-secondary)] uppercase">
            Tema
          </span>
          <div className="grid grid-cols-3 gap-2">
            {READING_THEMES.map((theme) => {
              const isActive = preferences.theme === theme;
              return (
                <button
                  key={theme}
                  type="button"
                  onClick={() => setTheme(theme)}
                  aria-pressed={isActive}
                  className={`inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border px-2 py-2 text-[13.5px] font-semibold ${
                    isActive
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-hairline)] bg-[var(--reading-bg)] text-[var(--reading-fg)]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="h-3.5 w-3.5 shrink-0 rounded-full border border-[var(--border-hairline)]"
                    style={{ backgroundColor: THEME_COLOR_META[theme] }}
                  />
                  <span>{THEME_LABELS[theme]}</span>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
