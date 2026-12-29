import type { ExplanationMode } from '../../domain/ai';
import {
  API_BIBLE_LICENSE_LABEL,
  parseTranslationId,
  sanitizeLicenseUrl,
} from '../../domain/bible/helpers';
import type { Passage, Translation } from '../../domain/bible/types';

export interface ChapterNotice {
  readonly message: string;
  readonly onOpenTranslations?: () => void;
}

export interface ChapterViewProps {
  readonly passage: Passage;
  readonly translation?: Translation | null;
  readonly jumpedVerse?: number | null;
  readonly notice?: ChapterNotice | null;
  readonly selectedVerses?: readonly number[];
  readonly onToggleVerse?: (verseNumber: number) => void;
  readonly onExplainChapter?: (mode?: ExplanationMode) => void;
  readonly canGoPrev?: boolean;
  readonly canGoNext?: boolean;
  readonly onPrevChapter?: () => void;
  readonly onNextChapter?: () => void;
}

export function ChapterView({
  passage,
  translation = null,
  jumpedVerse = null,
  notice = null,
  selectedVerses = [],
  onToggleVerse,
  onExplainChapter,
  canGoPrev = false,
  canGoNext = false,
  onPrevChapter,
  onNextChapter,
}: ChapterViewProps) {
  const selectedSet = new Set(selectedVerses);
  const selectable = Boolean(onToggleVerse);
  const showChapterNav = Boolean(onPrevChapter || onNextChapter);
  const passageAttribution = passage.attribution?.trim() || undefined;
  const showAttribution = Boolean(translation?.requiresAttribution || passageAttribution);
  const safeLicenseUrl = showAttribution ? sanitizeLicenseUrl(translation?.licenseUrl) : undefined;
  let passageSource = null;
  if (showAttribution && !translation?.license) {
    try {
      passageSource = parseTranslationId(passage.translationId).source;
    } catch {
      passageSource = null;
    }
  }
  const licenseLabel =
    translation?.license ??
    (passageSource === 'api-bible'
      ? API_BIBLE_LICENSE_LABEL
      : passageSource === 'local-pd'
        ? 'CC0 1.0'
        : 'Fonte aberta');
  const attributionCredit = showAttribution
    ? translation?.attribution?.trim() ||
      passageAttribution ||
      `${translation?.name ?? passage.translationName} (${licenseLabel})`
    : undefined;

  return (
    <article
      className="bg-[var(--reading-bg)] text-[var(--reading-fg)]"
      style={{ fontFamily: 'var(--font-reading)' }}
    >
      {notice ? (
        <div
          role="status"
          className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[var(--border-hairline)] bg-[var(--surface-raised)] px-3.5 py-2.5 text-[13.5px] text-[var(--reading-fg)]"
        >
          <p className="m-0 leading-[1.5] text-[var(--ink-secondary)]">{notice.message}</p>
          {notice.onOpenTranslations ? (
            <button
              type="button"
              onClick={notice.onOpenTranslations}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3 text-[13px] font-bold text-[var(--accent)]"
            >
              Trocar tradução
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-[24px] leading-[1.25] font-bold tracking-[-0.02em] text-[var(--reading-fg)]">
          {passage.referenceLabel}
        </h1>
        {showChapterNav ? (
          <nav
            aria-label="Navegação entre capítulos no cabeçalho"
            className="flex items-center gap-1.5"
            style={{ fontFamily: 'var(--font-ui)' }}
          >
            <button
              type="button"
              disabled={!canGoPrev}
              onClick={onPrevChapter}
              aria-label="Capítulo anterior"
              title="Capítulo anterior"
              className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border border-[var(--border-hairline)] bg-[var(--surface-raised)] text-[16px] font-bold text-[var(--reading-fg)] ${
                canGoPrev ? 'cursor-pointer' : 'cursor-not-allowed opacity-40'
              }`}
            >
              <span aria-hidden="true">←</span>
            </button>
            <button
              type="button"
              disabled={!canGoNext}
              onClick={onNextChapter}
              aria-label="Próximo capítulo"
              title="Próximo capítulo"
              className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border border-[var(--border-hairline)] bg-[var(--surface-raised)] text-[16px] font-bold text-[var(--reading-fg)] ${
                canGoNext ? 'cursor-pointer' : 'cursor-not-allowed opacity-40'
              }`}
            >
              <span aria-hidden="true">→</span>
            </button>
          </nav>
        ) : null}
      </div>
      <p className={`${onExplainChapter ? 'mb-3' : 'mb-4'} text-[12px] font-semibold text-[var(--ink-secondary)]`}>
        {passage.translationName} · {passage.language.toUpperCase()}
      </p>

      {onExplainChapter ? (
        <div className="mb-4 flex flex-wrap gap-2" style={{ fontFamily: 'var(--font-ui)' }}>
          <button
            type="button"
            onClick={() => onExplainChapter('explanation')}
            data-testid="explain-chapter-top"
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-raised)] px-3.5 text-[13px] font-bold text-[var(--accent)]"
          >
            Explicar capítulo
          </button>
          <button
            type="button"
            onClick={() => onExplainChapter('historical-context')}
            data-testid="historical-context-chapter-top"
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-raised)] px-3.5 text-[13px] font-bold text-[var(--reading-fg)]"
          >
            Contexto histórico
          </button>
        </div>
      ) : null}

      <div
        className="flex flex-col gap-[10px]"
        style={{
          fontSize: 'var(--reading-font-size)',
          lineHeight: 1.72,
          backgroundColor: 'var(--reading-bg)',
          color: 'var(--reading-fg)',
        }}
      >
        {passage.verses.map((verse) => {
          const isJumped = jumpedVerse === verse.number;
          const isSelected = selectedSet.has(verse.number);
          const highlightClasses = isSelected
            ? isJumped
              ? 'border-l-[var(--accent)] bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]'
              : 'border-l-[var(--accent)] bg-[var(--accent-soft)]'
            : isJumped
              ? 'border-l-[var(--accent)] bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]'
              : 'border-l-transparent';
          return (
            <p
              key={verse.number}
              data-verse-number={verse.number}
              data-jumped={isJumped ? 'true' : undefined}
              data-selected={isSelected ? 'true' : undefined}
              role={selectable ? 'button' : undefined}
              tabIndex={selectable ? 0 : undefined}
              aria-pressed={selectable ? isSelected : undefined}
              onClick={selectable ? () => onToggleVerse?.(verse.number) : undefined}
              onKeyDown={
                selectable
                  ? (event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        onToggleVerse?.(verse.number);
                      }
                    }
                  : undefined
              }
              className={`m-0 rounded-[10px] border-l-[3px] px-2.5 py-1.5 break-words ${
                selectable ? 'cursor-pointer select-none' : ''
              } ${highlightClasses}`}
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
          );
        })}
      </div>

      {showAttribution && attributionCredit ? (
        <footer
          data-testid="chapter-attribution"
          className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-[var(--border-hairline)] pt-3 text-[12px] leading-[1.4] text-[var(--ink-secondary)]"
          style={{ fontFamily: 'var(--font-ui)' }}
        >
          {safeLicenseUrl ? (
            <a
              href={safeLicenseUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center font-semibold text-[var(--accent)] underline decoration-current/60 underline-offset-2"
            >
              {licenseLabel}
            </a>
          ) : (
            <span className="font-semibold">{licenseLabel}</span>
          )}
          <span aria-hidden="true">·</span>
          <span>{attributionCredit}</span>
        </footer>
      ) : null}

      {showChapterNav ? (
        <nav
          aria-label="Navegação entre capítulos no rodapé"
          className="mt-6 flex items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-4"
          style={{ fontFamily: 'var(--font-ui)' }}
        >
          <button
            type="button"
            disabled={!canGoPrev}
            onClick={onPrevChapter}
            aria-label="Capítulo anterior"
            className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-[10px] border border-[var(--border-hairline)] bg-[var(--surface-raised)] px-3.5 text-[14px] font-semibold text-[var(--reading-fg)] ${
              canGoPrev ? 'cursor-pointer' : 'cursor-not-allowed opacity-40'
            }`}
          >
            <span aria-hidden="true">←</span>
            <span>Anterior</span>
          </button>
          <button
            type="button"
            disabled={!canGoNext}
            onClick={onNextChapter}
            aria-label="Próximo capítulo"
            className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-[10px] border border-[var(--border-hairline)] bg-[var(--surface-raised)] px-3.5 text-[14px] font-semibold text-[var(--reading-fg)] ${
              canGoNext ? 'cursor-pointer' : 'cursor-not-allowed opacity-40'
            }`}
          >
            <span>Próximo</span>
            <span aria-hidden="true">→</span>
          </button>
        </nav>
      ) : null}

      {onExplainChapter ? (
        <div
          className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-4"
          style={{ fontFamily: 'var(--font-ui)' }}
        >
          <span className="text-[13px] text-[var(--ink-secondary)]">
            Quer entender melhor ou ver o contexto histórico deste capítulo?
          </span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onExplainChapter('explanation')}
              data-testid="explain-chapter-footer"
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-raised)] px-3.5 text-[13px] font-bold text-[var(--accent)]"
            >
              Explicar capítulo
            </button>
            <button
              type="button"
              onClick={() => onExplainChapter('historical-context')}
              data-testid="historical-context-chapter-footer"
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-raised)] px-3.5 text-[13px] font-bold text-[var(--reading-fg)]"
            >
              Contexto histórico
            </button>
          </div>
        </div>
      ) : null}
    </article>
  );
}
