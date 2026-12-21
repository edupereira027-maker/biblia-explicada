import type { Passage } from '../../domain/bible/types';

export interface ChapterViewProps {
  readonly passage: Passage;
}

export function ChapterView({ passage }: ChapterViewProps) {
  return (
    <article
      className="bg-[var(--reading-bg)] text-[var(--reading-fg)]"
      style={{ fontFamily: 'var(--font-reading)' }}
    >
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-[24px] leading-[1.25] font-bold tracking-[-0.02em] text-[var(--reading-fg)]">
          {passage.referenceLabel}
        </h1>
      </div>
      <p className="mb-4 text-[12px] font-semibold text-[var(--ink-secondary)]">
        {passage.translationName} · {passage.language.toUpperCase()}
      </p>

      <div
        className="flex flex-col gap-[10px]"
        style={{
          fontSize: 'var(--reading-font-size)',
          lineHeight: 1.72,
          backgroundColor: 'var(--reading-bg)',
          color: 'var(--reading-fg)',
        }}
      >
        {passage.verses.map((verse) => (
          <p
            key={verse.number}
            data-verse-number={verse.number}
            className="m-0 rounded-[10px] border-l-[3px] border-l-transparent px-2.5 py-1.5 break-words"
          >
            <sup
              className="mr-1.5 font-bold"
              style={{
                fontFamily: 'var(--font-ui)',
                fontSize: '0.72em',
                color: 'var(--verse-num)',
                lineHeight: 1,
              }}
            >
              {verse.number}
            </sup>
            {verse.text}
          </p>
        ))}
      </div>
    </article>
  );
}
