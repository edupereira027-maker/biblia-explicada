export type AppTab = 'bible' | 'liturgy';

export interface BottomNavProps {
  readonly activeTab: AppTab;
  readonly onSelectTab: (tab: AppTab) => void;
}

export function BottomNav({ activeTab, onSelectTab }: BottomNavProps) {
  const isBible = activeTab === 'bible';
  const isLiturgy = activeTab === 'liturgy';

  return (
    <nav
      aria-label="Navegação principal"
      className="fixed right-0 bottom-0 left-0 z-20 grid h-[60px] grid-cols-2 border-t border-[var(--border-hairline)] bg-[var(--surface-raised)]"
    >
      <button
        type="button"
        onClick={() => onSelectTab('bible')}
        aria-current={isBible ? 'page' : undefined}
        className="flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 text-[12px] font-bold transition-colors"
        style={{ color: isBible ? 'var(--accent)' : 'var(--ink-secondary)' }}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
        </svg>
        <span>Bíblia</span>
      </button>

      <button
        type="button"
        onClick={() => onSelectTab('liturgy')}
        aria-current={isLiturgy ? 'page' : undefined}
        className="flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 text-[12px] font-bold transition-colors"
        style={{ color: isLiturgy ? 'var(--accent)' : 'var(--ink-secondary)' }}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
          <line x1="16" x2="16" y1="2" y2="6" />
          <line x1="8" x2="8" y1="2" y2="6" />
          <line x1="3" x2="21" y1="10" y2="10" />
        </svg>
        <span>Liturgia</span>
      </button>
    </nav>
  );
}
