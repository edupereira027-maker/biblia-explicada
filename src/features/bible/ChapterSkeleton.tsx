export function ChapterSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Carregando capítulo" className="space-y-4">
      <span className="sr-only">Carregando capítulo…</span>
      <div className="space-y-2 pb-2">
        <div className="skeleton-line h-7 w-40 rounded-[8px]" />
        <div className="skeleton-line h-3.5 w-52 rounded-[6px]" />
      </div>

      <div className="space-y-3.5">
        <div className="space-y-2">
          <div className="skeleton-line h-4 w-full rounded-[6px]" />
          <div className="skeleton-line h-4 w-[92%] rounded-[6px]" />
        </div>
        <div className="space-y-2">
          <div className="skeleton-line h-4 w-[96%] rounded-[6px]" />
          <div className="skeleton-line h-4 w-[88%] rounded-[6px]" />
          <div className="skeleton-line h-4 w-[62%] rounded-[6px]" />
        </div>
        <div className="space-y-2">
          <div className="skeleton-line h-4 w-full rounded-[6px]" />
          <div className="skeleton-line h-4 w-[84%] rounded-[6px]" />
        </div>
        <div className="space-y-2">
          <div className="skeleton-line h-4 w-[94%] rounded-[6px]" />
          <div className="skeleton-line h-4 w-[76%] rounded-[6px]" />
        </div>
      </div>
    </div>
  );
}
