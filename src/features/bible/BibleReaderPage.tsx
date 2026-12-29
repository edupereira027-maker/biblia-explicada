import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ExplanationMode } from '../../domain/ai';
import { getBookById, getBooksForScope } from '../../domain/bible/books';
import {
  getAdjacentChapter,
  parseTranslationId,
  resolveValidReference,
  slicePassage,
} from '../../domain/bible/helpers';
import type { AdjacentChapterTarget } from '../../domain/bible/helpers';
import type { BibleBook, Passage, Translation, TranslationId } from '../../domain/bible/types';
import { isAppError } from '../../domain/shared/app-error';
import type { ShellOverlay } from '../../shared/ui/AppShell';
import {
  STATIC_TRANSLATIONS_SEED,
} from './bible-catalog-service';
import type { BibleCatalogService } from './bible-catalog-service';
import type { BibleReaderService, ReadingTarget } from './bible-reader-service';
import { ChapterErrorState } from './ChapterErrorState';
import { ChapterSkeleton } from './ChapterSkeleton';
import { ChapterView } from './ChapterView';
import { ReferenceSheet } from './ReferenceSheet';
import type { ReferenceSelection } from './ReferenceSheet';
import { TranslationSheet } from './TranslationSheet';

const SHORT_TRANSLATION_LABELS: Readonly<Record<string, string>> = {
  'acef2bc597c450a1-01': 'NTLH',
  'd63894c8d9a7a503-01': 'BLT',
  '75a75f8742d7f40f-01': 'TB',
  '90799bb5b996fddc-01': 'TfTP',
  'matos-soares': 'Matos Soares (PD)',
  blivre: 'BLivre',
  arc1911: 'ARC 1911',
  bdl: 'BDL',
  blt: 'BLT',
  bpm: 'BPM',
  onbv: 'ONBV',
  tftp: 'TFTP',
  rv1909: 'RV1909',
  bes: 'BES',
  pddpt: 'PDDPT',
  vbl: 'VBL',
  kjv: 'KJV',
  web: 'WEB',
  bsb: 'BSB',
  engwebp: 'WEB',
  por_blj: 'BLJ',
  por_bsl: 'BSL',
  spa_r09: 'RV1909',
  spa_pdt: 'PDT',
};

const JUMP_HIGHLIGHT_DURATION_MS = 4000;

export function formatHeaderReference(target: ReadingTarget): string {
  const bookName = getBookById(target.bookId)?.name ?? target.bookId;
  return `${bookName} ${target.chapter}`;
}

export function formatHeaderTranslation(
  target: ReadingTarget,
  language?: string,
  catalog?: readonly Translation[],
): string {
  const found = catalog?.find((item) => item.id === target.translationId);
  if (found) {
    return `${found.shortName} · ${(language ?? found.language).toUpperCase()}`;
  }
  try {
    const { rawId } = parseTranslationId(target.translationId);
    const lowerRawId = rawId.toLowerCase();
    const label = SHORT_TRANSLATION_LABELS[lowerRawId] ?? rawId.toUpperCase();
    const langSuffix = (
      language ??
      (lowerRawId === 'blivre' ||
      lowerRawId === 'matos-soares' ||
      lowerRawId === 'acef2bc597c450a1-01' ||
      lowerRawId === 'd63894c8d9a7a503-01' ||
      lowerRawId === '75a75f8742d7f40f-01' ||
      lowerRawId === '90799bb5b996fddc-01'
        ? 'PT'
        : '')
    ).toUpperCase();
    return langSuffix ? `${label} · ${langSuffix}` : label;
  } catch {
    return 'BLivre · PT';
  }
}

export interface BibleReaderPageProps {
  readonly service: BibleReaderService;
  readonly catalogService?: BibleCatalogService;
  readonly activeTranslationId?: TranslationId;
  readonly translations?: readonly Translation[];
  readonly activeOverlay?: ShellOverlay;
  readonly onOpenTranslations?: () => void;
  readonly onCloseOverlay?: () => void;
  readonly onHeaderUpdate?: (referenceLabel: string, translationLabel: string) => void;
  readonly onExplainPassage?: (passage: Passage, mode?: ExplanationMode) => void;
  readonly onContextChange?: () => void;
}

type LoadState =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly passage: Passage }
  | { readonly status: 'error'; readonly message: string };

export function BibleReaderPage({
  service,
  catalogService,
  activeTranslationId,
  translations: controlledTranslations,
  activeOverlay = 'none',
  onOpenTranslations,
  onCloseOverlay,
  onHeaderUpdate,
  onExplainPassage,
  onContextChange,
}: BibleReaderPageProps) {
  const isControlledTranslation = activeTranslationId !== undefined;

  const [uncontrolledTranslations, setUncontrolledTranslations] = useState<readonly Translation[]>(
    () => (catalogService ? catalogService.getSeedTranslations() : STATIC_TRANSLATIONS_SEED),
  );
  const translations = controlledTranslations ?? uncontrolledTranslations;

  const initialBootstrap = useMemo(() => {
    const storedTarget = service.getInitialTarget();
    const initialTranslationId = activeTranslationId ?? storedTarget.translationId;
    const initialTranslations =
      controlledTranslations ??
      (catalogService ? catalogService.getSeedTranslations() : STATIC_TRANSLATIONS_SEED);
    const found = initialTranslations.find((item) => item.id === initialTranslationId);
    const initialBooks = found
      ? getBooksForScope(found.scope)
      : catalogService
        ? []
        : getBooksForScope('full');

    if (initialBooks.length > 0) {
      const resolved = resolveValidReference(
        initialBooks,
        storedTarget.bookId,
        storedTarget.chapter,
      );
      return {
        target: {
          translationId: initialTranslationId,
          bookId: resolved.bookId,
          chapter: resolved.chapter,
        },
        books: initialBooks,
        notice: resolved.adjusted ? (resolved.notice ?? null) : null,
      };
    }

    return {
      target: {
        translationId: initialTranslationId,
        bookId: storedTarget.bookId,
        chapter: storedTarget.chapter,
      },
      books: initialBooks,
      notice: null,
    };
    // Initial mount snapshot only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [target, setTarget] = useState<ReadingTarget>(() => initialBootstrap.target);
  const [reloadCount, setReloadCount] = useState(0);
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [books, setBooks] = useState<readonly BibleBook[]>(() => initialBootstrap.books);
  const [booksError, setBooksError] = useState<{
    readonly message: string;
    readonly translationId: TranslationId | null;
    readonly translation: Translation | null;
  } | null>(null);
  const [booksReloadCount, setBooksReloadCount] = useState(0);
  const [jumpedVerse, setJumpedVerse] = useState<number | null>(null);
  const [selectedVerses, setSelectedVerses] = useState<number[]>([]);
  const [notice, setNotice] = useState<string | null>(() => initialBootstrap.notice);
  const selectionAbortRef = useRef<AbortController | null>(null);
  const translationsRef = useRef<readonly Translation[]>(translations);
  const targetRef = useRef<ReadingTarget>(target);
  const resolvedBooksTranslationIdRef = useRef<string | null>(null);
  const prevControlledTranslationIdRef = useRef<TranslationId | undefined>(activeTranslationId);
  const contextKeyRef = useRef(`${target.translationId}|${target.bookId}|${target.chapter}`);
  const shouldScrollTopRef = useRef(false);

  useEffect(() => {
    targetRef.current = target;
  }, [target]);

  useEffect(() => {
    const nextKey = `${target.translationId}|${target.bookId}|${target.chapter}`;
    if (contextKeyRef.current !== nextKey) {
      contextKeyRef.current = nextKey;
      setSelectedVerses([]);
      onContextChange?.();
    }
  }, [onContextChange, target.bookId, target.chapter, target.translationId]);

  useEffect(() => {
    translationsRef.current = translations;
  }, [translations]);

  useEffect(() => {
    onHeaderUpdate?.(
      formatHeaderReference(target),
      formatHeaderTranslation(target, undefined, translations),
    );
  }, [onHeaderUpdate, target, translations]);

  useEffect(() => {
    if (!catalogService || controlledTranslations !== undefined) {
      return;
    }
    const controller = new AbortController();
    catalogService
      .loadCatalog(controller.signal)
      .then((merged) => {
        if (!controller.signal.aborted) {
          setUncontrolledTranslations(merged);
        }
      })
      .catch(() => {
        // Falhas no catálogo remoto preservam o seed estático.
      });
    return () => {
      controller.abort();
    };
  }, [catalogService, controlledTranslations]);

  useEffect(() => {
    if (!catalogService) {
      return;
    }
    if (resolvedBooksTranslationIdRef.current === target.translationId) {
      return;
    }
    const controller = new AbortController();
    catalogService
      .getBooksForTranslation(target.translationId, controller.signal)
      .then((resolvedBooks) => {
        if (controller.signal.aborted) {
          return;
        }
        if (resolvedBooks.length === 0) {
          setBooksError({
            message: 'Não foi possível carregar os livros desta tradução agora.',
            translationId: null,
            translation: null,
          });
          return;
        }
        resolvedBooksTranslationIdRef.current = target.translationId;
        setBooks(resolvedBooks);
        setBooksError(null);
        const resolved = resolveValidReference(
          resolvedBooks,
          targetRef.current.bookId,
          targetRef.current.chapter,
        );
        if (resolved.adjusted) {
          setNotice(resolved.notice ?? null);
          setTarget((current) => ({
            ...current,
            bookId: resolved.bookId,
            chapter: resolved.chapter,
          }));
        }
      })
      .catch((error: unknown) => {
        if (
          controller.signal.aborted ||
          (error instanceof Error && error.name === 'AbortError')
        ) {
          return;
        }
        const message = isAppError(error)
          ? error.message
          : 'Não foi possível carregar os livros desta tradução. Tente novamente.';
        setBooksError({ message, translationId: null, translation: null });
      });
    return () => {
      controller.abort();
    };
  }, [catalogService, target.translationId, booksReloadCount]);

  const isAwaitingBooks = Boolean(catalogService && books.length === 0);

  useEffect(() => {
    if (booksError || isAwaitingBooks) {
      return;
    }
    const controller = new AbortController();
    setState({ status: 'loading' });

    service
      .loadChapter(target, controller.signal)
      .then((passage) => {
        if (controller.signal.aborted) {
          return;
        }
        setState({ status: 'ready', passage });
        onHeaderUpdate?.(
          passage.referenceLabel,
          formatHeaderTranslation(target, passage.language, translationsRef.current),
        );
      })
      .catch((error: unknown) => {
        if (
          controller.signal.aborted ||
          (error instanceof Error && error.name === 'AbortError')
        ) {
          return;
        }
        const message = isAppError(error)
          ? error.message
          : 'Não foi possível carregar este capítulo. Verifique sua conexão e tente novamente.';
        shouldScrollTopRef.current = false;
        setState({ status: 'error', message });
      });

    return () => {
      controller.abort();
    };
  }, [booksError, isAwaitingBooks, onHeaderUpdate, reloadCount, service, target]);

  useEffect(() => {
    if (
      state.status !== 'ready' ||
      jumpedVerse === null ||
      state.passage.translationId !== target.translationId ||
      state.passage.bookId !== target.bookId ||
      state.passage.chapter !== target.chapter
    ) {
      return;
    }

    const verseExists = state.passage.verses.some((verse) => verse.number === jumpedVerse);
    if (!verseExists) {
      setNotice(
        `O versículo ${jumpedVerse} não está disponível neste capítulo desta tradução.`,
      );
      setJumpedVerse(null);
      return;
    }

    const verseElement = document.querySelector(`[data-verse-number="${jumpedVerse}"]`);
    if (verseElement && typeof verseElement.scrollIntoView === 'function') {
      const prefersReducedMotion =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      verseElement.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'center',
      });
    }

    const timer = window.setTimeout(() => {
      setJumpedVerse((current) => (current === jumpedVerse ? null : current));
    }, JUMP_HIGHLIGHT_DURATION_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [jumpedVerse, state, target.bookId, target.chapter, target.translationId]);

  useEffect(() => {
    if (
      state.status !== 'ready' ||
      !shouldScrollTopRef.current ||
      state.passage.translationId !== target.translationId ||
      state.passage.bookId !== target.bookId ||
      state.passage.chapter !== target.chapter
    ) {
      return;
    }

    shouldScrollTopRef.current = false;
    if (typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [state, target.bookId, target.chapter, target.translationId]);

  useEffect(() => {
    return () => {
      selectionAbortRef.current?.abort();
    };
  }, []);

  const prevChapterTarget = getAdjacentChapter(books, target.bookId, target.chapter, 'prev');
  const nextChapterTarget = getAdjacentChapter(books, target.bookId, target.chapter, 'next');

  const handleNavigateAdjacent = useCallback(
    (next: AdjacentChapterTarget | null) => {
      if (!next) {
        return;
      }
      selectionAbortRef.current?.abort();
      onCloseOverlay?.();
      setNotice(null);
      setJumpedVerse(null);
      shouldScrollTopRef.current = true;
      setTarget((current) => ({
        ...current,
        bookId: next.bookId,
        chapter: next.chapter,
      }));
    },
    [onCloseOverlay],
  );

  const handlePrevChapter = useCallback(() => {
    handleNavigateAdjacent(prevChapterTarget);
  }, [handleNavigateAdjacent, prevChapterTarget]);

  const handleNextChapter = useCallback(() => {
    handleNavigateAdjacent(nextChapterTarget);
  }, [handleNavigateAdjacent, nextChapterTarget]);

  const handleRetry = useCallback(() => {
    setReloadCount((current) => current + 1);
  }, []);

  const handleSelectReference = useCallback(
    (selection: ReferenceSelection) => {
      selectionAbortRef.current?.abort();
      onCloseOverlay?.();
      shouldScrollTopRef.current = false;
      setNotice(null);
      setJumpedVerse(selection.verse);

      setTarget((current) => {
        if (current.bookId === selection.bookId && current.chapter === selection.chapter) {
          return current;
        }
        return {
          ...current,
          bookId: selection.bookId,
          chapter: selection.chapter,
        };
      });
    },
    [onCloseOverlay],
  );

  const applyTranslationSwitch = useCallback(
    (nextTranslationId: TranslationId, translationMeta: Translation | null) => {
      selectionAbortRef.current?.abort();
      const controller = new AbortController();
      selectionAbortRef.current = controller;

      shouldScrollTopRef.current = false;
      setJumpedVerse(null);
      setBooksError(null);
      setState({ status: 'loading' });

      const applyWithBooks = (nextBooks: readonly BibleBook[]) => {
        if (controller.signal.aborted) {
          return;
        }
        if (nextBooks.length === 0) {
          setBooksError({
            message: 'Não foi possível carregar os livros desta tradução agora.',
            translationId: nextTranslationId,
            translation: translationMeta,
          });
          return;
        }
        try {
          const resolved = resolveValidReference(
            nextBooks,
            targetRef.current.bookId,
            targetRef.current.chapter,
          );
          resolvedBooksTranslationIdRef.current = nextTranslationId;
          setBooks(nextBooks);
          setBooksError(null);
          setNotice(resolved.adjusted ? (resolved.notice ?? null) : null);
          setTarget({
            translationId: nextTranslationId,
            bookId: resolved.bookId,
            chapter: resolved.chapter,
          });
        } catch (error: unknown) {
          const message = isAppError(error)
            ? error.message
            : 'Não foi possível carregar os livros desta tradução. Tente novamente.';
          setBooksError({
            message,
            translationId: nextTranslationId,
            translation: translationMeta,
          });
        }
      };

      if (!catalogService) {
        const scope = translationMeta?.scope ?? 'full';
        applyWithBooks(getBooksForScope(scope));
        return;
      }

      catalogService
        .getBooksForTranslation(nextTranslationId, controller.signal)
        .then(applyWithBooks)
        .catch((error: unknown) => {
          if (
            controller.signal.aborted ||
            (error instanceof Error && error.name === 'AbortError')
          ) {
            return;
          }
          const message = isAppError(error)
            ? error.message
            : 'Não foi possível carregar os livros desta tradução. Tente novamente.';
          setBooksError({
            message,
            translationId: nextTranslationId,
            translation: translationMeta,
          });
        });
    },
    [catalogService],
  );

  useEffect(() => {
    if (activeTranslationId === undefined) {
      return;
    }
    if (prevControlledTranslationIdRef.current === activeTranslationId) {
      return;
    }
    prevControlledTranslationIdRef.current = activeTranslationId;
    const translationMeta =
      translationsRef.current.find((item) => item.id === activeTranslationId) ?? null;
    applyTranslationSwitch(activeTranslationId, translationMeta);
  }, [activeTranslationId, applyTranslationSwitch]);

  const handleSelectTranslation = useCallback(
    (translation: Translation) => {
      onCloseOverlay?.();
      applyTranslationSwitch(translation.id, translation);
    },
    [applyTranslationSwitch, onCloseOverlay],
  );

  const handleRetryBooks = useCallback(() => {
    if (booksError?.translationId) {
      applyTranslationSwitch(booksError.translationId, booksError.translation);
      return;
    }
    resolvedBooksTranslationIdRef.current = null;
    setBooksError(null);
    setBooksReloadCount((current) => current + 1);
  }, [applyTranslationSwitch, booksError]);

  const handleCloseOverlay = useCallback(() => {
    onCloseOverlay?.();
  }, [onCloseOverlay]);

  const handleToggleVerse = useCallback((verseNumber: number) => {
    setSelectedVerses((current) => {
      if (current.includes(verseNumber)) {
        return current.filter((item) => item !== verseNumber);
      }
      return [...current, verseNumber].sort((a, b) => a - b);
    });
  }, []);

  const handleClearSelection = useCallback(() => {
    setSelectedVerses([]);
  }, []);

  const selectedPassage = useMemo(() => {
    if (state.status !== 'ready' || selectedVerses.length === 0) {
      return null;
    }
    try {
      return slicePassage(state.passage, selectedVerses);
    } catch {
      return null;
    }
  }, [selectedVerses, state]);

  const handleExplainSelected = useCallback(
    (mode: ExplanationMode = 'explanation') => {
      if (!selectedPassage || !onExplainPassage) {
        return;
      }
      onExplainPassage(selectedPassage, mode);
    },
    [onExplainPassage, selectedPassage],
  );

  const handleExplainChapter = useCallback(
    (mode: ExplanationMode = 'explanation') => {
      if (state.status !== 'ready' || !onExplainPassage) {
        return;
      }
      onExplainPassage(state.passage, mode);
    },
    [onExplainPassage, state],
  );

  const availableVerseNumbers =
    state.status === 'ready' &&
    state.passage.translationId === target.translationId &&
    state.passage.bookId === target.bookId &&
    state.passage.chapter === target.chapter
      ? state.passage.verses.map((verse) => verse.number)
      : undefined;

  return (
    <>
      {booksError ? (
        <ChapterErrorState
          message={booksError.message}
          onRetry={handleRetryBooks}
          onOpenTranslations={onOpenTranslations}
        />
      ) : null}
      {!booksError && state.status === 'loading' ? <ChapterSkeleton /> : null}
      {!booksError && state.status === 'error' ? (
        <ChapterErrorState
          message={state.message}
          onRetry={handleRetry}
          onOpenTranslations={onOpenTranslations}
        />
      ) : null}
      {!booksError && state.status === 'ready' ? (
        <ChapterView
          passage={state.passage}
          translation={
            translations.find((item) => item.id === state.passage.translationId) ?? null
          }
          jumpedVerse={jumpedVerse}
          notice={notice ? { message: notice, onOpenTranslations } : null}
          selectedVerses={onExplainPassage ? selectedVerses : []}
          onToggleVerse={onExplainPassage ? handleToggleVerse : undefined}
          onExplainChapter={onExplainPassage ? handleExplainChapter : undefined}
          canGoPrev={prevChapterTarget !== null}
          canGoNext={nextChapterTarget !== null}
          onPrevChapter={handlePrevChapter}
          onNextChapter={handleNextChapter}
        />
      ) : null}

      {onExplainPassage && selectedPassage && activeOverlay === 'none' ? (
        <div
          data-testid="floating-explain-bar"
          className="pointer-events-none fixed inset-x-0 bottom-[72px] z-30"
        >
          <div className="mx-auto max-w-[640px] px-4">
            <div className="pointer-events-auto overflow-hidden rounded-[16px] border border-[var(--border-hairline)] bg-[var(--surface-raised)] shadow-[0_8px_22px_rgba(0,0,0,0.20)]">
              <div className="flex min-h-[38px] items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)] pr-1 pl-3.5">
                <span className="truncate text-[12.5px] font-bold text-[var(--reading-fg)]">
                  {selectedPassage.referenceLabel}
                  <span className="ml-1.5 font-semibold text-[var(--ink-secondary)]">
                    ·{' '}
                    {selectedPassage.verses.length === 1
                      ? '1 versículo'
                      : `${selectedPassage.verses.length} versículos`}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={handleClearSelection}
                  aria-label="Limpar seleção"
                  className="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[8px] border-0 bg-transparent text-[18px] font-bold text-[var(--ink-secondary)]"
                >
                  ×
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 p-2">
                <button
                  type="button"
                  onClick={() => handleExplainSelected('explanation')}
                  className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-[10px] border-0 bg-[var(--accent)] px-3 text-[13.5px] font-bold text-[var(--accent-ink)]"
                >
                  Explicar
                </button>
                <button
                  type="button"
                  onClick={() => handleExplainSelected('historical-context')}
                  className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-[10px] border border-[var(--border-hairline)] bg-[var(--reading-bg)] px-3 text-[13.5px] font-bold text-[var(--reading-fg)]"
                >
                  Contexto histórico
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {activeOverlay === 'reference' ? (
        <ReferenceSheet
          books={books}
          currentBookId={target.bookId}
          currentChapter={target.chapter}
          availableVerseNumbers={availableVerseNumbers}
          onSelect={handleSelectReference}
          onClose={handleCloseOverlay}
        />
      ) : null}

      {!isControlledTranslation && activeOverlay === 'translation' ? (
        <TranslationSheet
          translations={translations}
          activeTranslationId={target.translationId}
          onSelect={handleSelectTranslation}
          onClose={handleCloseOverlay}
        />
      ) : null}
    </>
  );
}
