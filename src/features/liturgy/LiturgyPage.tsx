import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ExplanationMode } from '../../domain/ai';
import type { BibleLanguage, TranslationId, TranslationScope } from '../../domain/bible/types';
import type {
  LiturgicalColor,
  LiturgicalDay,
  LiturgicalReading,
  LiturgicalReadingSlot,
  LiturgicalSeason,
} from '../../domain/liturgy/types';
import { isAppError } from '../../domain/shared/app-error';
import { getLocalDateIso } from '../../domain/shared/local-date';
import type { ShellOverlay } from '../../shared/ui/AppShell';
import { LiturgyErrorState } from './LiturgyErrorState';
import { LiturgySkeleton } from './LiturgySkeleton';
import type { LiturgyService } from './liturgy-service';

export const DEFAULT_LITURGY_TRANSLATION_ID: TranslationId = 'bible-api:blivre';

const SEASON_LABELS: Readonly<Record<LiturgicalSeason, string>> = {
  advent: 'Tempo do Advento',
  christmas: 'Tempo do Natal',
  lent: 'Tempo da Quaresma',
  triduum: 'Tríduo Pascal',
  easter: 'Tempo Pascal',
  ordinary: 'Tempo Comum',
};

const COLOR_DOT_STYLES: Readonly<Record<LiturgicalColor, string>> = {
  green: 'bg-emerald-600',
  white: 'border border-[var(--border-hairline)] bg-slate-100',
  purple: 'bg-violet-600',
  red: 'bg-red-600',
  rose: 'bg-pink-500',
};

const COLOR_LABELS: Readonly<Record<LiturgicalColor, string>> = {
  green: 'verde',
  white: 'branco',
  purple: 'roxo',
  red: 'vermelho',
  rose: 'rosa',
};

const SHORT_SLOT_LABELS: Readonly<Record<LiturgicalReadingSlot, string>> = {
  'first-reading': '1ª Leitura',
  psalm: 'Salmo',
  'second-reading': '2ª Leitura',
  gospel: 'Evangelho',
};

function parseLocalDateNoon(dateIso: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso);
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day, 12, 0, 0);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return date;
}

function formatLocalDateLong(dateIso: string): string {
  const date = parseLocalDateNoon(dateIso);
  if (!date) {
    return dateIso;
  }
  const formatted = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(date);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function shiftDateIso(dateIso: string, deltaDays: number): string {
  const date = parseLocalDateNoon(dateIso) ?? new Date();
  date.setDate(date.getDate() + deltaDays);
  return getLocalDateIso(date);
}

function isAbortError(error: unknown): boolean {
  if (error instanceof DOMException && error.name === 'AbortError') {
    return true;
  }
  return error instanceof Error && error.name === 'AbortError';
}

const LETTER_FULL_TITLES: Readonly<Record<string, string>> = {
  ROM: 'Carta de São Paulo aos Romanos',
  '1CO': 'Primeira Carta de São Paulo aos Coríntios',
  '2CO': 'Segunda Carta de São Paulo aos Coríntios',
  GAL: 'Carta de São Paulo aos Gálatas',
  EPH: 'Carta de São Paulo aos Efésios',
  PHP: 'Carta de São Paulo aos Filipenses',
  COL: 'Carta de São Paulo aos Colossenses',
  '1TH': 'Primeira Carta de São Paulo aos Tessalonicenses',
  '2TH': 'Segunda Carta de São Paulo aos Tessalonicenses',
  '1TI': 'Primeira Carta de São Paulo a Timóteo',
  '2TI': 'Segunda Carta de São Paulo a Timóteo',
  TIT: 'Carta de São Paulo a Tito',
  PHM: 'Carta de São Paulo a Filemom',
  HEB: 'Carta aos Hebreus',
  JAS: 'Carta de São Tiago',
  '1PE': 'Primeira Carta de São Pedro',
  '2PE': 'Segunda Carta de São Pedro',
  '1JN': 'Primeira Carta de São João',
  '2JN': 'Segunda Carta de São João',
  '3JN': 'Terceira Carta de São João',
  JUD: 'Carta de São Judas',
};

const PROPHETIC_BOOKS = new Set([
  'ISA',
  'JER',
  'BAR',
  'EZK',
  'DAN',
  'HOS',
  'JOL',
  'AMO',
  'OBA',
  'JON',
  'MIC',
  'NAM',
  'HAB',
  'ZEP',
  'HAG',
  'ZEC',
  'MAL',
]);

function formatReadingSubtitle(reading: LiturgicalReading): string {
  const { bookId, bookName, chapter, verses } = reading.passage;
  const startsAtBeginning = chapter === 1 && verses[0]?.number === 1;

  if (reading.slot === 'gospel') {
    return `Evangelho de Jesus Cristo segundo ${bookName}`;
  }

  if (reading.slot === 'psalm') {
    return bookId === 'PSA' ? `Salmo ${chapter}` : `Cântico do Livro de ${bookName}`;
  }

  const letterTitle = LETTER_FULL_TITLES[bookId];
  if (letterTitle) {
    return `${startsAtBeginning ? 'Início da' : 'Leitura da'} ${letterTitle}`;
  }

  if (bookId === 'ACT') {
    return `${startsAtBeginning ? 'Início dos' : 'Leitura dos'} Atos dos Apóstolos`;
  }

  if (bookId === 'REV') {
    return `${startsAtBeginning ? 'Início do' : 'Leitura do'} Livro do Apocalipse`;
  }

  if (bookId === 'LAM') {
    return `${startsAtBeginning ? 'Início das' : 'Leitura das'} Lamentações`;
  }

  if (PROPHETIC_BOOKS.has(bookId)) {
    return `${startsAtBeginning ? 'Início da' : 'Leitura da'} Profecia de ${bookName}`;
  }

  return `${startsAtBeginning ? 'Início do' : 'Leitura do'} Livro de ${bookName}`;
}

function getFriendlyErrorMessage(error: unknown): string {
  if (isAppError(error)) {
    if (error.code === 'NETWORK') {
      return 'Não foi possível carregar as leituras agora. Verifique sua conexão e tente novamente.';
    }
    if (error.code === 'NOT_FOUND') {
      return 'As leituras desta data ainda não estão disponíveis. Tente outra data ou tente novamente.';
    }
  }
  return 'Não foi possível carregar as leituras deste dia. Tente novamente em instantes.';
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function getTabLabel(reading: LiturgicalReading): string {
  return SHORT_SLOT_LABELS[reading.slot] ?? reading.label;
}

export interface LiturgyPageProps {
  readonly service: LiturgyService;
  readonly translationId?: TranslationId;
  readonly language?: BibleLanguage;
  readonly translationScope?: TranslationScope;
  readonly defaultFullPtTranslationId?: TranslationId;
  readonly initialDate?: string;
  readonly activeOverlay?: ShellOverlay;
  readonly onExplainReading?: (
    reading: LiturgicalReading,
    day: LiturgicalDay,
    mode?: ExplanationMode,
  ) => void;
  readonly onContextChange?: () => void;
}

type LoadState =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly day: LiturgicalDay }
  | { readonly status: 'error'; readonly message: string };

export function LiturgyPage({
  service,
  translationId = DEFAULT_LITURGY_TRANSLATION_ID,
  language = 'pt',
  translationScope,
  defaultFullPtTranslationId,
  initialDate,
  activeOverlay = 'none',
  onExplainReading,
  onContextChange,
}: LiturgyPageProps) {
  const [selectedDate, setSelectedDate] = useState<string>(() => initialDate ?? getLocalDateIso());
  const [activeIndex, setActiveIndex] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  const [state, setState] = useState<LoadState>({ status: 'loading' });

  const carouselRef = useRef<HTMLDivElement | null>(null);
  const programmaticTargetRef = useRef<number | null>(null);
  const programmaticTimerRef = useRef<number | null>(null);
  const contextKeyRef = useRef(`${selectedDate}|${activeIndex}|${translationId}`);
  const translationScopeRef = useRef<TranslationScope | undefined>(translationScope);
  const defaultFullPtTranslationIdRef = useRef<TranslationId | undefined>(
    defaultFullPtTranslationId,
  );
  translationScopeRef.current = translationScope;
  defaultFullPtTranslationIdRef.current = defaultFullPtTranslationId;

  const needsFullPtFallback =
    translationScope === 'nt-only' || translationScope === 'partial';
  const effectiveFallbackId = needsFullPtFallback ? defaultFullPtTranslationId : undefined;
  const isToday = selectedDate === getLocalDateIso();
  const formattedDate = useMemo(() => formatLocalDateLong(selectedDate), [selectedDate]);

  useEffect(() => {
    const nextKey = `${selectedDate}|${activeIndex}|${translationId}`;
    if (contextKeyRef.current !== nextKey) {
      contextKeyRef.current = nextKey;
      onContextChange?.();
    }
  }, [activeIndex, onContextChange, selectedDate, translationId]);

  const clearProgrammaticScroll = useCallback(() => {
    programmaticTargetRef.current = null;
    if (programmaticTimerRef.current !== null) {
      window.clearTimeout(programmaticTimerRef.current);
      programmaticTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearProgrammaticScroll, [clearProgrammaticScroll]);

  useEffect(() => {
    const controller = new AbortController();
    clearProgrammaticScroll();
    setState({ status: 'loading' });
    setActiveIndex(0);

    if (carouselRef.current) {
      carouselRef.current.scrollLeft = 0;
    }

    const currentScope = translationScopeRef.current;
    const currentFallbackId = defaultFullPtTranslationIdRef.current;

    service
      .loadDay(selectedDate, translationId, {
        signal: controller.signal,
        language,
        ...(currentScope ? { translationScope: currentScope } : {}),
        ...(currentFallbackId ? { defaultFullPtTranslationId: currentFallbackId } : {}),
      })
      .then((day) => {
        if (controller.signal.aborted) {
          return;
        }
        setState({ status: 'ready', day });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || isAbortError(error)) {
          return;
        }
        setState({ status: 'error', message: getFriendlyErrorMessage(error) });
      });

    return () => {
      controller.abort();
    };
  }, [
    clearProgrammaticScroll,
    effectiveFallbackId,
    language,
    reloadKey,
    selectedDate,
    service,
    translationId,
  ]);

  const handleSelectDate = useCallback((nextDate: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nextDate)) {
      return;
    }
    setSelectedDate(nextDate);
  }, []);

  const handlePrevDay = useCallback(() => {
    setSelectedDate((current) => shiftDateIso(current, -1));
  }, []);

  const handleNextDay = useCallback(() => {
    setSelectedDate((current) => shiftDateIso(current, 1));
  }, []);

  const handleGoToday = useCallback(() => {
    setSelectedDate(getLocalDateIso());
  }, []);

  const handleRetry = useCallback(() => {
    setReloadKey((current) => current + 1);
  }, []);

  const handleTabClick = useCallback(
    (index: number) => {
      setActiveIndex(index);
      const container = carouselRef.current;
      if (!container || container.clientWidth === 0) {
        return;
      }
      const behavior = prefersReducedMotion() ? 'auto' : 'smooth';
      clearProgrammaticScroll();
      if (behavior === 'smooth') {
        programmaticTargetRef.current = index;
        programmaticTimerRef.current = window.setTimeout(clearProgrammaticScroll, 500);
      }
      container.scrollTo({
        left: index * container.clientWidth,
        behavior,
      });
    },
    [clearProgrammaticScroll],
  );

  const handleCarouselScroll = useCallback(() => {
    const container = carouselRef.current;
    if (!container || container.clientWidth === 0 || state.status !== 'ready') {
      return;
    }
    const maxIndex = Math.max(0, state.day.readings.length - 1);
    const nextIndex = Math.round(container.scrollLeft / container.clientWidth);
    const clampedIndex = Math.min(maxIndex, Math.max(0, nextIndex));
    if (programmaticTargetRef.current !== null) {
      if (clampedIndex === programmaticTargetRef.current) {
        clearProgrammaticScroll();
      } else {
        return;
      }
    }
    setActiveIndex((current) => (current === clampedIndex ? current : clampedIndex));
  }, [clearProgrammaticScroll, state]);

  const activeReading =
    state.status === 'ready' ? state.day.readings[activeIndex] ?? state.day.readings[0] : undefined;

  return (
    <div className="space-y-4">
      <section className="space-y-3">
        <div className="space-y-1">
          <h1 className="text-[22px] font-bold leading-[1.25] tracking-[-0.02em] text-[var(--reading-fg)]">
            {formattedDate}
          </h1>

          {state.status === 'ready' ? (
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-[12px] font-semibold text-[var(--ink-secondary)]">
                <span
                  aria-label={`Cor litúrgica: ${COLOR_LABELS[state.day.color]}`}
                  className={`inline-block h-2 w-2 shrink-0 rounded-full ${COLOR_DOT_STYLES[state.day.color]}`}
                />
                <span>{SEASON_LABELS[state.day.season]}</span>
              </div>
              <p className="text-[15px] font-semibold leading-[1.35] text-[var(--reading-fg)]">
                {state.day.title}
              </p>
            </div>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrevDay}
            aria-label="Dia anterior"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[10px] border border-[var(--border-hairline)] bg-[var(--surface-raised)] text-[14px] font-bold text-[var(--reading-fg)]"
          >
            ◀
          </button>

          <input
            type="date"
            aria-label="Escolher data"
            value={selectedDate}
            onChange={(event) => handleSelectDate(event.target.value)}
            className="min-h-[44px] min-w-0 flex-1 cursor-pointer rounded-[10px] border border-[var(--border-hairline)] bg-[var(--surface-raised)] px-3 text-[13.5px] font-semibold text-[var(--reading-fg)]"
          />

          <button
            type="button"
            onClick={handleNextDay}
            aria-label="Próximo dia"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[10px] border border-[var(--border-hairline)] bg-[var(--surface-raised)] text-[14px] font-bold text-[var(--reading-fg)]"
          >
            ▶
          </button>

          {!isToday ? (
            <button
              type="button"
              onClick={handleGoToday}
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[10px] border border-[var(--accent)] bg-[var(--accent-soft)] px-3 text-[13px] font-bold whitespace-nowrap text-[var(--accent)]"
            >
              Hoje
            </button>
          ) : null}
        </div>
      </section>

      {state.status === 'ready' ? (
        <div className="space-y-4">
          <div
            role="tablist"
            aria-label="Leituras do dia"
            className="flex w-full items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-raised)] p-1"
          >
            {state.day.readings.map((reading, index) => {
              const isActive = index === activeIndex;
              return (
                <button
                  key={`${reading.slot}-${index}`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={`liturgy-panel-${reading.slot}`}
                  id={`liturgy-tab-${reading.slot}`}
                  onClick={() => handleTabClick(index)}
                  className={`flex-1 min-h-[44px] min-w-0 cursor-pointer rounded-full px-1.5 text-[12px] font-bold whitespace-nowrap ${
                    isActive
                      ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                      : 'bg-transparent text-[var(--ink-secondary)]'
                  }`}
                >
                  {getTabLabel(reading)}
                </button>
              );
            })}
          </div>

          <div
            ref={carouselRef}
            onScroll={handleCarouselScroll}
            onPointerDown={clearProgrammaticScroll}
            onTouchStart={clearProgrammaticScroll}
            onWheel={clearProgrammaticScroll}
            data-testid="liturgy-carousel"
            className="flex overflow-x-auto snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {state.day.readings.map((reading, index) => (
              <article
                key={`${reading.slot}-${index}`}
                role="tabpanel"
                id={`liturgy-panel-${reading.slot}`}
                aria-labelledby={`liturgy-tab-${reading.slot}`}
                className="w-full shrink-0 snap-start space-y-4"
              >
                <header className="space-y-1">
                  <p className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[var(--ink-secondary)]">
                    {reading.label}
                  </p>
                  <h2 className="text-[20px] font-bold leading-[1.25] tracking-[-0.015em] text-[var(--reading-fg)]">
                    {reading.referenceLabel}
                  </h2>
                  <p className="text-[14px] font-medium leading-[1.4] text-[var(--ink-secondary)]">
                    {formatReadingSubtitle(reading)}
                  </p>
                  {reading.psalmResponse ? (
                    <p className="rounded-[10px] border border-[var(--border-hairline)] bg-[var(--surface-raised)] px-3.5 py-2.5 text-[14px] font-semibold leading-[1.5] text-[var(--accent)]">
                      R. {reading.psalmResponse}
                    </p>
                  ) : null}
                </header>

                <div
                  className="space-y-3 text-[var(--reading-fg)]"
                  style={{
                    fontSize: 'var(--reading-font-size)',
                    lineHeight: 1.72,
                    fontFamily: 'var(--font-reading)',
                    overflowWrap: 'break-word',
                  }}
                >
                  {reading.passage.verses.map((verse) => (
                    <p key={`${reading.slot}-${verse.number}`} className="m-0">
                      <sup className="mr-1.5 font-bold text-[0.72em] leading-none text-[var(--verse-num)]">
                        {verse.number}
                      </sup>
                      <span>{verse.text}</span>
                    </p>
                  ))}
                </div>

                {reading.usedFallbackPd && reading.attribution ? (
                  <p className="text-[12px] leading-[1.45] text-[var(--ink-secondary)]">
                    Fonte aberta: {reading.attribution}
                  </p>
                ) : reading.attribution ? (
                  <p
                    data-testid="liturgy-attribution"
                    className="text-[12px] leading-[1.45] text-[var(--ink-secondary)]"
                  >
                    {reading.attribution}
                  </p>
                ) : null}
              </article>
            ))}
          </div>

          {activeReading && activeOverlay === 'none' ? (
            <div className="pointer-events-none fixed inset-x-0 bottom-[72px] z-30">
              <div className="mx-auto max-w-[640px] px-4">
                <div className="pointer-events-auto grid grid-cols-2 gap-2 rounded-[16px] border border-[var(--border-hairline)] bg-[var(--surface-raised)] p-2 shadow-[0_8px_22px_rgba(0,0,0,0.20)]">
                  <button
                    type="button"
                    onClick={() => onExplainReading?.(activeReading, state.day, 'explanation')}
                    className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-[10px] border-0 bg-[var(--accent)] px-3 text-[13.5px] font-bold text-[var(--accent-ink)]"
                  >
                    Explicar leitura
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onExplainReading?.(activeReading, state.day, 'historical-context')
                    }
                    className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-[10px] border border-[var(--border-hairline)] bg-[var(--reading-bg)] px-3 text-[13.5px] font-bold text-[var(--reading-fg)]"
                  >
                    Contexto histórico
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {state.status === 'loading' ? <LiturgySkeleton /> : null}

      {state.status === 'error' ? (
        <LiturgyErrorState message={state.message} onRetry={handleRetry} />
      ) : null}
    </div>
  );
}
