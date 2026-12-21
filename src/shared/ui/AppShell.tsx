import type { ReactNode } from 'react';
import { BottomNav } from './BottomNav';
import type { AppTab } from './BottomNav';

export interface AppShellProps {
  readonly activeTab: AppTab;
  readonly onSelectTab: (tab: AppTab) => void;
  readonly referenceLabel: string;
  readonly translationLabel: string;
  readonly children: ReactNode;
}

export function AppShell({
  activeTab,
  onSelectTab,
  referenceLabel,
  translationLabel,
  children,
}: AppShellProps) {
  return (
    <div className="flex min-h-dvh flex-col overflow-x-hidden bg-[var(--reading-bg)] text-[var(--reading-fg)]">
      <header className="sticky top-0 z-10 border-b border-[var(--border-hairline)] bg-[var(--reading-bg)]">
        <div className="mx-auto flex w-full max-w-[640px] items-center justify-between gap-2 px-4 py-2.5">
          {activeTab === 'bible' ? (
            <>
              <button
                type="button"
                disabled
                aria-disabled="true"
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-default items-center gap-1.5 rounded-[10px] border border-[var(--border-hairline)] bg-[var(--surface-raised)] px-3 text-[13.5px] font-bold text-[var(--reading-fg)] whitespace-nowrap"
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
                  disabled
                  aria-disabled="true"
                  className="inline-flex min-h-[44px] min-w-[44px] cursor-default items-center gap-1 rounded-[10px] border border-[var(--border-hairline)] bg-[var(--surface-raised)] px-2.5 text-[12.5px] font-bold text-[var(--accent)] whitespace-nowrap"
                  aria-label={`Tradução atual: ${translationLabel}`}
                >
                  <span>{translationLabel}</span>
                  <span aria-hidden="true" className="text-[10px]">
                    ▾
                  </span>
                </button>

                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  className="inline-flex min-h-[44px] min-w-[44px] cursor-default items-center justify-center rounded-[10px] border border-[var(--border-hairline)] bg-[var(--surface-raised)] px-2.5 text-[13px] font-bold text-[var(--reading-fg)]"
                  aria-label="Preferências de leitura"
                  title="Preferências de leitura"
                >
                  Aa
                </button>
              </div>
            </>
          ) : (
            <div className="flex min-h-[44px] w-full items-center justify-between">
              <span className="text-[15px] font-bold tracking-[-0.01em] text-[var(--reading-fg)]">
                Liturgia Diária
              </span>
              <button
                type="button"
                disabled
                aria-disabled="true"
                className="inline-flex min-h-[44px] min-w-[44px] cursor-default items-center justify-center rounded-[10px] border border-[var(--border-hairline)] bg-[var(--surface-raised)] px-2.5 text-[13px] font-bold text-[var(--reading-fg)]"
                aria-label="Preferências de leitura"
                title="Preferências de leitura"
              >
                Aa
              </button>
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
