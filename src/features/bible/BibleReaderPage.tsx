import { useCallback, useEffect, useRef, useState } from 'react';
import { getBookById, getBooksForScope } from '../../domain/bible/books';
import { parseTranslationId, resolveValidReference } from '../../domain/bible/helpers';
import type { BibleBook, Passage, Translation } from '../../domain/bible/types';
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
    const label = SHORT_TRANSLATION_LABELS[rawId.toLowerCase()] ?? rawId.toUpperCase();
    const langSuffix = (language ?? (rawId.toLowerCase() === 'blivre' ? 'PT' : '')).toUpperCase();
    return langSuffix ? `${label} · ${langSuffix}` : label;
  } catch {
    return 'BLivre · PT';
  }
}

export interface BibleReaderPageProps {
  readonly service: BibleReaderService;
  readonly catalogService?: BibleCatalogService;
  readonly activeOverlay?: ShellOverlay;
  readonly onOpenTranslations?: () => void;
  readonly onCloseOverlay?: () => void;
  readonly onHeaderUpdate?: (referenceLabel: string, translationLabel: string) => void;
}

type LoadState =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly passage: Passage }
  | { readonly status: 'error'; readonly message: string };

export function BibleReaderPage({
  service,
  catalogService,
  activeOverlay = 'none',
  onOpenTranslations,
  onCloseOverlay,
  onHeaderUpdate,
}: BibleReaderPageProps) {
  const [target, setTarget] = useState<ReadingTarget>(() => service.getInitialTarget());
  const [reloadCount, setReloadCount] = useState(0);
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [translations, setTranslations] = useState<readonly Translation[]>(() =>
    catalogService ? catalogService.getSeedTranslations() : STATIC_TRANSLATIONS_SEED,
  );
  const [books, setBooks] = useState<readonly BibleBook[]>(() => {
    const initialTranslations = catalogService
      ? catalogService.getSeedTranslations()
      : STATIC_TRANSLATIONS_SEED;
    const initialScope =
      initialTranslations.find((item) => item.id === target.translationId)?.scope ?? 'full';
    return getBooksForScope(initialScope);
  });
  const [jumpedVerse, setJumpedVerse] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const selectionAbortRef = useRef<AbortController | null>(null);
  const translationsRef = useRef<readonly Translation[]>(translations);
  const resolvedBooksTranslationIdRef = useRef<string | null>(null);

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
    if (!catalogService) {
      return;
    }
    const controller = new AbortController();
    catalogService
      .loadCatalog(controller.signal)
      .then((merged) => {
        if (!controller.signal.aborted) {
          setTranslations(merged);
        }
      })
      .catch(() => {
        // Falhas no catálogo remoto preservam o seed estático.
      });
    return () => {
      controller.abort();
    };
  }, [catalogService]);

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
        if (!controller.signal.aborted && resolvedBooks.length > 0) {
          resolvedBooksTranslationIdRef.current = target.translationId;
          setBooks(resolvedBooks);
        }
      })
      .catch(() => {
        // Mantém lista de livros atual se a consulta falhar.
      });
    return () => {
      controller.abort();
    };
  }, [catalogService, target.translationId]);

  useEffect(() => {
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
        setState({ status: 'error', message });
      });

    return () => {
      controller.abort();
    };
  }, [onHeaderUpdate, reloadCount, service, target]);

  useEffect(() => {
    if (
      state.status !== 'ready' ||
      jumpedVerse === null ||
      state.passage.bookId !== target.bookId ||
      state.passage.chapter !== target.chapter
    ) {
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
  }, [jumpedVerse, state, target.bookId, target.chapter]);

  useEffect(() => {
    return () => {
      selectionAbortRef.current?.abort();
    };
  }, []);

  const handleRetry = useCallback(() => {
    setReloadCount((current) => current + 1);
  }, []);

  const handleSelectReference = useCallback(
    (selection: ReferenceSelection) => {
      selectionAbortRef.current?.abort();
      onCloseOverlay?.();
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

  const handleSelectTranslation = useCallback(
    (translation: Translation) => {
      selectionAbortRef.current?.abort();
      const controller = new AbortController();
      selectionAbortRef.current = controller;

      onCloseOverlay?.();
      setJumpedVerse(null);

      const applyWithBooks = (nextBooks: readonly BibleBook[]) => {
        if (controller.signal.aborted) {
          return;
        }
        resolvedBooksTranslationIdRef.current = translation.id;
        setBooks(nextBooks);
        const resolved = resolveValidReference(nextBooks, target.bookId, target.chapter);
        setNotice(resolved.adjusted ? (resolved.notice ?? null) : null);
        setTarget({
          translationId: translation.id,
          bookId: resolved.bookId,
          chapter: resolved.chapter,
        });
      };

      if (!catalogService) {
        applyWithBooks(getBooksForScope(translation.scope));
        return;
      }

      catalogService
        .getBooksForTranslation(translation.id, controller.signal)
        .then(applyWithBooks)
        .catch((error: unknown) => {
          if (
            controller.signal.aborted ||
            (error instanceof Error && error.name === 'AbortError')
          ) {
            return;
          }
          applyWithBooks(getBooksForScope(translation.scope));
        });
    },
    [catalogService, onCloseOverlay, target.bookId, target.chapter],
  );

  const handleCloseOverlay = useCallback(() => {
    onCloseOverlay?.();
  }, [onCloseOverlay]);

  const currentVerseCount =
    state.status === 'ready' &&
    state.passage.bookId === target.bookId &&
    state.passage.chapter === target.chapter
      ? state.passage.verses.length
      : undefined;

  return (
    <>
      {state.status === 'loading' ? <ChapterSkeleton /> : null}
      {state.status === 'error' ? (
        <ChapterErrorState
          message={state.message}
          onRetry={handleRetry}
          onOpenTranslations={onOpenTranslations}
        />
      ) : null}
      {state.status === 'ready' ? (
        <ChapterView
          passage={state.passage}
          translation={
            translations.find((item) => item.id === state.passage.translationId) ?? null
          }
          jumpedVerse={jumpedVerse}
          notice={
            notice && onOpenTranslations
              ? { message: notice, onOpenTranslations }
              : null
          }
        />
      ) : null}

      {activeOverlay === 'reference' ? (
        <ReferenceSheet
          books={books}
          currentBookId={target.bookId}
          currentChapter={target.chapter}
          currentVerseCount={currentVerseCount}
          onSelect={handleSelectReference}
          onClose={handleCloseOverlay}
        />
      ) : null}

      {activeOverlay === 'translation' ? (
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
