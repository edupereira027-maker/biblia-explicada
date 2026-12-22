import { useEffect, useMemo, useState } from 'react';
import type { BibleBook, Testament, UsfmBookId } from '../../domain/bible/types';

export interface ReferenceSelection {
  readonly bookId: UsfmBookId;
  readonly chapter: number;
  readonly verse: number | null;
}

export interface ReferenceSheetProps {
  readonly books: readonly BibleBook[];
  readonly currentBookId: UsfmBookId;
  readonly currentChapter: number;
  readonly availableVerseNumbers?: readonly number[];
  readonly onSelect: (selection: ReferenceSelection) => void;
  readonly onClose: () => void;
}

type PickerStep = 'book' | 'chapter' | 'verse';
type TestamentFilter = 'ALL' | Testament;

export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function ReferenceSheet({
  books,
  currentBookId,
  currentChapter,
  availableVerseNumbers,
  onSelect,
  onClose,
}: ReferenceSheetProps) {
  const [step, setStep] = useState<PickerStep>('book');
  const [searchQuery, setSearchQuery] = useState('');
  const [testamentFilter, setTestamentFilter] = useState<TestamentFilter>('ALL');
  const [selectedBookId, setSelectedBookId] = useState<UsfmBookId>(currentBookId);
  const [selectedChapter, setSelectedChapter] = useState<number>(currentChapter);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  const selectedBook = useMemo(
    () => books.find((book) => book.id === selectedBookId) ?? books[0],
    [books, selectedBookId],
  );

  const filteredBooks = useMemo(() => {
    const normalizedQuery = normalizeSearchText(searchQuery);
    return books.filter((book) => {
      if (testamentFilter !== 'ALL' && book.testament !== testamentFilter) {
        return false;
      }
      if (!normalizedQuery) {
        return true;
      }
      return normalizeSearchText(book.name).includes(normalizedQuery);
    });
  }, [books, searchQuery, testamentFilter]);

  const isCurrentChapterLoaded = Boolean(
    selectedBook &&
      selectedBook.id === currentBookId &&
      selectedChapter === currentChapter &&
      availableVerseNumbers &&
      availableVerseNumbers.length > 0,
  );

  const chapterNumbers = useMemo(() => {
    const total = selectedBook?.chapters ?? 1;
    return Array.from({ length: total }, (_, index) => index + 1);
  }, [selectedBook]);

  const verseNumbers = useMemo(() => {
    if (!isCurrentChapterLoaded || !availableVerseNumbers) {
      return [];
    }
    return Array.from(
      new Set(availableVerseNumbers.filter((n) => Number.isInteger(n) && n >= 1)),
    ).sort((a, b) => a - b);
  }, [availableVerseNumbers, isCurrentChapterLoaded]);

  const handleBookPick = (book: BibleBook) => {
    setSelectedBookId(book.id);
    setSelectedChapter(book.id === currentBookId ? Math.min(currentChapter, book.chapters) : 1);
    setStep('chapter');
  };

  const handleChapterPick = (chapter: number) => {
    setSelectedChapter(chapter);
    setStep('verse');
  };

  const handleOpenWholeChapter = () => {
    if (!selectedBook) {
      return;
    }
    onSelect({
      bookId: selectedBook.id,
      chapter: selectedChapter,
      verse: null,
    });
  };

  const handleVersePick = (verse: number) => {
    if (!selectedBook) {
      return;
    }
    onSelect({
      bookId: selectedBook.id,
      chapter: selectedChapter,
      verse,
    });
  };

  const badgeLabel = selectedBook ? `${selectedBook.name} ${selectedChapter}` : '';

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 md:items-center md:p-6"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Selecionar livro, capítulo e versículo"
        className="flex max-h-[85dvh] w-full flex-col gap-3 overflow-y-auto rounded-t-[20px] border-t border-[var(--border-hairline)] bg-[var(--surface-raised)] px-4 pt-3 pb-6 text-[var(--reading-fg)] md:max-w-[560px] md:rounded-[18px] md:border"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mx-auto h-1 w-10 shrink-0 rounded-full bg-[var(--border-hairline)] md:hidden" />

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-[16px] font-bold">Ir para</h2>
            {badgeLabel ? (
              <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[12px] font-bold text-[var(--accent)]">
                {badgeLabel}
              </span>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar seletor de referência"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border border-[var(--border-hairline)] bg-transparent text-[16px] font-bold text-[var(--reading-fg)]"
          >
            ×
          </button>
        </div>

        <div
          className="grid grid-cols-3 gap-1.5 rounded-[12px] bg-[var(--surface-subtle)] p-1"
          role="tablist"
          aria-label="Etapas da navegação"
        >
          {(
            [
              { id: 'book', label: '1. Livro' },
              { id: 'chapter', label: '2. Capítulo' },
              { id: 'verse', label: '3. Versículo' },
            ] as const
          ).map((tab) => {
            const active = step === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStep(tab.id)}
                className={`min-h-[44px] rounded-[8px] text-[12.5px] font-bold ${
                  active
                    ? 'bg-[var(--surface-raised)] text-[var(--accent)]'
                    : 'bg-transparent text-[var(--ink-secondary)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {step === 'book' ? (
          <div className="flex flex-col gap-3">
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Buscar livro..."
              aria-label="Buscar livro"
              className="min-h-[44px] w-full rounded-[10px] border border-[var(--border-hairline)] bg-[var(--reading-bg)] px-3.5 text-[14px] text-[var(--reading-fg)] placeholder:text-[var(--ink-secondary)]"
            />

            <div className="flex gap-1.5" role="group" aria-label="Filtrar por testamento">
              {(
                [
                  { id: 'ALL', label: 'Todos' },
                  { id: 'AT', label: 'AT' },
                  { id: 'NT', label: 'NT' },
                ] as const
              ).map((pill) => {
                const active = testamentFilter === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTestamentFilter(pill.id)}
                    className={`min-h-[44px] min-w-[44px] rounded-full border px-4 text-[12.5px] font-bold ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border-hairline)] bg-[var(--reading-bg)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>

            {filteredBooks.length === 0 ? (
              <p className="rounded-[10px] border border-[var(--border-hairline)] bg-[var(--reading-bg)] p-4 text-center text-[14px] text-[var(--ink-secondary)]">
                Nenhum livro encontrado para &ldquo;{searchQuery.trim()}&rdquo;. Tente outro nome.
              </p>
            ) : (
              <div className="flex max-h-[340px] flex-col gap-1.5 overflow-y-auto pr-1">
                {filteredBooks.map((book) => {
                  const active = selectedBook?.id === book.id;
                  return (
                    <button
                      key={book.id}
                      type="button"
                      onClick={() => handleBookPick(book)}
                      aria-current={active ? 'true' : undefined}
                      className={`flex min-h-[44px] w-full items-center justify-between rounded-[10px] border px-3 py-2 text-left text-[14px] font-semibold ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--border-hairline)] bg-[var(--reading-bg)] text-[var(--reading-fg)]'
                      }`}
                    >
                      <span>{book.name}</span>
                      <span className="text-[12px] font-medium text-[var(--ink-secondary)]">
                        {book.chapters} {book.chapters === 1 ? 'cap.' : 'caps.'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ) : null}

        {step === 'chapter' ? (
          <div className="grid grid-cols-5 gap-2" aria-label="Escolher capítulo">
            {chapterNumbers.map((chapter) => {
              const active =
                selectedBook?.id === currentBookId && chapter === selectedChapter;
              return (
                <button
                  key={chapter}
                  type="button"
                  onClick={() => handleChapterPick(chapter)}
                  aria-label={`Capítulo ${chapter}`}
                  aria-current={active ? 'true' : undefined}
                  className={`min-h-[44px] min-w-[44px] rounded-[10px] border text-[14px] font-bold ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                      : 'border-[var(--border-hairline)] bg-[var(--reading-bg)] text-[var(--reading-fg)]'
                  }`}
                >
                  {chapter}
                </button>
              );
            })}
          </div>
        ) : null}

        {step === 'verse' ? (
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={handleOpenWholeChapter}
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[10px] bg-[var(--accent)] px-4 text-[14px] font-bold text-[var(--accent-ink)]"
            >
              Abrir capítulo inteiro
            </button>

            {verseNumbers.length > 0 ? (
              <div className="grid grid-cols-5 gap-2" aria-label="Escolher versículo">
                {verseNumbers.map((verse) => (
                  <button
                    key={verse}
                    type="button"
                    onClick={() => handleVersePick(verse)}
                    aria-label={`Versículo ${verse}`}
                    className="min-h-[44px] min-w-[44px] rounded-[10px] border border-[var(--border-hairline)] bg-[var(--reading-bg)] text-[14px] font-bold text-[var(--reading-fg)]"
                  >
                    {verse}
                  </button>
                ))}
              </div>
            ) : (
              <p className="rounded-[10px] border border-[var(--border-hairline)] bg-[var(--reading-bg)] p-4 text-center text-[14px] text-[var(--ink-secondary)]">
                Abra este capítulo primeiro para ver os versículos disponíveis.
              </p>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
