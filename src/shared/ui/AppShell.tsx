import type { ReactNode } from 'react';
import { BottomNav } from './BottomNav';
import type { AppTab } from './BottomNav';

export type ShellOverlay =
  | 'none'
  | 'reference'
  | 'translation'
  | 'preferences'
  | 'ai-explanation';

export interface AppShellProps {
  readonly activeTab: AppTab;
  readonly onSelectTab: (tab: AppTab) => void;
  readonly referenceLabel: string;
  readonly translationLabel: string;
  readonly activeOverlay?: ShellOverlay;
  readonly onOpenReference?: () => void;
  readonly onOpenTranslations?: () => void;
  readonly onOpenPreferences?: () => void;
  readonly children: ReactNode;
}

export function AppShell({
  activeTab,
  onSelectTab,
  referenceLabel,
  translationLabel,
  activeOverlay = 'none',
  onOpenReference,
  onOpenTranslations,
  onOpenPreferences,
  children,
}: AppShellProps) {
  const refEnabled = Boolean(onOpenReference);
  const translationEnabled = Boolean(onOpenTranslations);
  const prefsEnabled = Boolean(onOpenPreferences);
  const refActive = activeOverlay === 'reference';
  const translationActive = activeOverlay === 'translation';
  const prefsActive = activeOverlay === 'preferences';

  return (
    <div className="flex min-h-dvh flex-col overflow-x-hidden bg-[var(--reading-bg)] text-[var(--reading-fg)]">
      <header className="sticky top-0 z-50 border-b border-[var(--border-hairline)] bg-[var(--reading-bg)]">
        <div className="mx-auto flex w-full max-w-[640px] items-center justify-between gap-2 px-4 py-2.5">
          {activeTab === 'bible' ? (
            <>
              <button
                type="button"
                disabled={!refEnabled}
                aria-disabled={!refEnabled ? 'true' : undefined}
                aria-expanded={refEnabled ? refActive : undefined}
                aria-haspopup={refEnabled ? 'dialog' : undefined}
                onClick={onOpenReference}
                className={`inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center gap-1.5 rounded-[10px] border px-3 text-[13.5px] font-bold whitespace-nowrap ${
                  refEnabled ? 'cursor-pointer' : 'cursor-default'
                } ${
                  refActive
                    ? 'border-[var(--accent)] bg-[var(--surface-raised)] text-[var(--accent)]'
                    : 'border-[var(--border-hairline)] bg-[var(--surface-raised)] text-[var(--reading-fg)]'
                }`}
                aria-label={`Referência atual: ${referenceLabel}`}
              >
                <span>{referenceLabel}</span>
                <span aria-hidden="true" className="text-[11px] text-[var(--ink-secondary)]">
                  ▾
                </span>
              </button>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={!translationEnabled}
                  aria-disabled={!translationEnabled ? 'true' : undefined}
                  aria-expanded={translationEnabled ? translationActive : undefined}
                  aria-haspopup={translationEnabled ? 'dialog' : undefined}
                  onClick={onOpenTranslations}
                  className={`inline-flex min-h-[44px] min-w-[44px] items-center gap-1 rounded-[10px] border px-2.5 text-[12.5px] font-bold whitespace-nowrap ${
                    translationEnabled ? 'cursor-pointer' : 'cursor-default'
                  } ${
                    translationActive
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-hairline)] bg-[var(--surface-raised)] text-[var(--accent)]'
                  }`}
                  aria-label={`Tradução atual: ${translationLabel}`}
                >
                  <span>{translationLabel}</span>
                  <span aria-hidden="true" className="text-[10px]">
                    ▾
                  </span>
                </button>

                <button
                  type="button"
                  disabled={!prefsEnabled}
                  aria-disabled={!prefsEnabled ? 'true' : undefined}
                  aria-expanded={prefsEnabled ? prefsActive : undefined}
                  aria-haspopup={prefsEnabled ? 'dialog' : undefined}
                  onClick={onOpenPreferences}
                  className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border px-2.5 text-[13px] font-bold ${
                    prefsEnabled ? 'cursor-pointer' : 'cursor-default'
                  } ${
                    prefsActive
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-hairline)] bg-[var(--surface-raised)] text-[var(--reading-fg)]'
                  }`}
                  aria-label="Preferências de leitura"
                  title="Preferências de leitura"
                >
                  Aa
                </button>

                <span
                  aria-label={`Versão ${__APP_VERSION__}`}
                  title={`Versão v${__APP_VERSION__}`}
                  className="text-[11px] font-medium tabular-nums text-[var(--ink-secondary)] select-none"
                >
                  v{__APP_VERSION__}
                </span>
              </div>
            </>
          ) : (
            <div className="flex min-h-[44px] w-full items-center justify-between gap-2">
              <span className="truncate text-[15px] font-bold tracking-[-0.01em] text-[var(--reading-fg)]">
                Liturgia Diária
              </span>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  disabled={!translationEnabled}
                  aria-disabled={!translationEnabled ? 'true' : undefined}
                  aria-expanded={translationEnabled ? translationActive : undefined}
                  aria-haspopup={translationEnabled ? 'dialog' : undefined}
                  onClick={onOpenTranslations}
                  className={`inline-flex min-h-[44px] min-w-[44px] items-center gap-1 rounded-[10px] border px-2.5 text-[12.5px] font-bold whitespace-nowrap ${
                    translationEnabled ? 'cursor-pointer' : 'cursor-default'
                  } ${
                    translationActive
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-hairline)] bg-[var(--surface-raised)] text-[var(--accent)]'
                  }`}
                  aria-label={`Tradução atual: ${translationLabel}`}
                >
                  <span>{translationLabel}</span>
                  <span aria-hidden="true" className="text-[10px]">
                    ▾
                  </span>
                </button>

                <button
                  type="button"
                  disabled={!prefsEnabled}
                  aria-disabled={!prefsEnabled ? 'true' : undefined}
                  aria-expanded={prefsEnabled ? prefsActive : undefined}
                  aria-haspopup={prefsEnabled ? 'dialog' : undefined}
                  onClick={onOpenPreferences}
                  className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border px-2.5 text-[13px] font-bold ${
                    prefsEnabled ? 'cursor-pointer' : 'cursor-default'
                  } ${
                    prefsActive
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-hairline)] bg-[var(--surface-raised)] text-[var(--reading-fg)]'
                  }`}
                  aria-label="Preferências de leitura"
                  title="Preferências de leitura"
                >
                  Aa
                </button>

                <span
                  aria-label={`Versão ${__APP_VERSION__}`}
                  title={`Versão v${__APP_VERSION__}`}
                  className="text-[11px] font-medium tabular-nums text-[var(--ink-secondary)] select-none"
                >
                  v{__APP_VERSION__}
                </span>
              </div>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-[640px] flex-1 px-5 pt-5 pb-[110px]">
        {children}
      </main>

      <BottomNav activeTab={activeTab} onSelectTab={onSelectTab} />
    </div>
  );
}
