export function LiturgySkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Carregando liturgia" className="space-y-4">
      <span className="sr-only">Carregando liturgia…</span>
      <div className="space-y-2 pb-1">
        <div className="skeleton-line h-4 w-28 rounded-[6px]" />
        <div className="skeleton-line h-6 w-44 rounded-[8px]" />
      </div>

      <div className="space-y-3.5">
        <div className="space-y-2">
          <div className="skeleton-line h-4 w-full rounded-[6px]" />
          <div className="skeleton-line h-4 w-[90%] rounded-[6px]" />
        </div>
        <div className="space-y-2">
          <div className="skeleton-line h-4 w-[95%] rounded-[6px]" />
          <div className="skeleton-line h-4 w-[84%] rounded-[6px]" />
          <div className="skeleton-line h-4 w-[66%] rounded-[6px]" />
        </div>
        <div className="space-y-2">
          <div className="skeleton-line h-4 w-full rounded-[6px]" />
          <div className="skeleton-line h-4 w-[82%] rounded-[6px]" />
        </div>
      </div>
    </div>
  );
}
