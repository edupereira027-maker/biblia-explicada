export interface ChapterErrorStateProps {
  readonly message: string;
  readonly onRetry: () => void;
  readonly onOpenTranslations?: () => void;
}

export function ChapterErrorState({
  message,
  onRetry,
  onOpenTranslations,
}: ChapterErrorStateProps) {
  return (
    <section
      role="alert"
      className="rounded-[16px] border border-[var(--border-hairline)] bg-[var(--surface-raised)] p-5 text-[var(--reading-fg)]"
    >
      <h2 className="mb-2 text-[17px] font-bold">Não foi possível abrir este capítulo</h2>
      <p className="mb-5 text-[15px] leading-[1.6] text-[var(--ink-secondary)]">{message}</p>
      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[10px] bg-[var(--accent)] px-4 text-[14px] font-bold text-[var(--accent-ink)]"
        >
          Tentar novamente
        </button>
        {onOpenTranslations ? (
          <button
            type="button"
            onClick={onOpenTranslations}
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[10px] border border-[var(--border-hairline)] bg-transparent px-4 text-[14px] font-semibold text-[var(--reading-fg)]"
          >
            Trocar tradução
          </button>
        ) : null}
      </div>
    </section>
  );
}
