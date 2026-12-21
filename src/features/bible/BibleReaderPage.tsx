import { useEffect, useState } from 'react';
import { getBookById } from '../../domain/bible/books';
import { parseTranslationId } from '../../domain/bible/helpers';
import type { Passage } from '../../domain/bible/types';
import { isAppError } from '../../domain/shared/app-error';
import type { BibleReaderService, ReadingTarget } from './bible-reader-service';
import { ChapterErrorState } from './ChapterErrorState';
import { ChapterSkeleton } from './ChapterSkeleton';
import { ChapterView } from './ChapterView';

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
};

export function formatHeaderReference(target: ReadingTarget): string {
  const bookName = getBookById(target.bookId)?.name ?? target.bookId;
  return `${bookName} ${target.chapter}`;
}

export function formatHeaderTranslation(target: ReadingTarget, language?: string): string {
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
  readonly onHeaderUpdate?: (referenceLabel: string, translationLabel: string) => void;
}

type LoadState =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly passage: Passage }
  | { readonly status: 'error'; readonly message: string };

export function BibleReaderPage({ service, onHeaderUpdate }: BibleReaderPageProps) {
  const [target] = useState<ReadingTarget>(() => service.getInitialTarget());
  const [reloadCount, setReloadCount] = useState(0);
  const [state, setState] = useState<LoadState>({ status: 'loading' });

  useEffect(() => {
    onHeaderUpdate?.(formatHeaderReference(target), formatHeaderTranslation(target));
  }, [onHeaderUpdate, target]);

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
          formatHeaderTranslation(target, passage.language),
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

  const handleRetry = () => {
    setReloadCount((current) => current + 1);
  };

  if (state.status === 'loading') {
    return <ChapterSkeleton />;
  }

  if (state.status === 'error') {
    return <ChapterErrorState message={state.message} onRetry={handleRetry} />;
  }

  return <ChapterView passage={state.passage} />;
}
