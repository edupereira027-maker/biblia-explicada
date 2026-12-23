export interface LiturgyErrorStateProps {
  readonly message: string;
  readonly onRetry: () => void;
}

export function LiturgyErrorState({ message, onRetry }: LiturgyErrorStateProps) {
  return (
    <section
      role="alert"
      className="rounded-[16px] border border-[var(--border-hairline)] bg-[var(--surface-raised)] p-5 text-[var(--reading-fg)]"
    >
      <h2 className="mb-2 text-[17px] font-bold">Não foi possível carregar a liturgia</h2>
      <p className="mb-5 text-[15px] leading-[1.6] text-[var(--ink-secondary)]">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-[10px] bg-[var(--accent)] px-4 text-[14px] font-bold text-[var(--accent-ink)]"
      >
        Tentar novamente
      </button>
    </section>
  );
}
