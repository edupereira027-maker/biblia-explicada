import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Passage } from '../../../domain/bible/types';
import { BibleReaderPage } from '../BibleReaderPage';
import type { BibleReaderService } from '../bible-reader-service';

const chapter15: Passage = {
  translationId: 'bible-api:blivre',
  translationName: 'Bíblia Livre',
  language: 'pt',
  bookId: 'JHN',
  bookName: 'João',
  chapter: 15,
  verses: [
    { number: 4, text: 'Permanecei em mim.' },
    { number: 5, text: 'Eu sou a videira.' },
    { number: 6, text: 'Se alguém não permanecer em mim.' },
  ],
  scope: { kind: 'chapter' },
  referenceLabel: 'João 15',
};

function createService(): BibleReaderService {
  return {
    getInitialTarget: () => ({
      translationId: 'bible-api:blivre',
      bookId: 'JHN',
      chapter: 15,
    }),
    loadChapter: vi.fn(async () => chapter15),
  };
}

describe('BibleReaderPage AI selection and chapter triggers', () => {
  it('supports multi-verse selection, floating bar, explain callback, and clear button', async () => {
    const onExplainPassage = vi.fn();
    render(
      <BibleReaderPage
        service={createService()}
        onExplainPassage={onExplainPassage}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('Permanecei em mim.')).toBeInTheDocument();
    });

    const v4 = screen.getByText('Permanecei em mim.').closest('[data-verse-number="4"]')!;
    const v5 = screen.getByText('Eu sou a videira.').closest('[data-verse-number="5"]')!;

    fireEvent.click(v4);
    expect(screen.getByTestId('floating-explain-bar')).toHaveTextContent('João 15:4');
    expect(screen.getByTestId('floating-explain-bar')).toHaveTextContent('1 versículo');

    fireEvent.click(v5);
    expect(screen.getByTestId('floating-explain-bar')).toHaveTextContent('João 15:4–5');
    expect(screen.getByTestId('floating-explain-bar')).toHaveTextContent('2 versículos');

    const floatingBar = screen.getByTestId('floating-explain-bar');
    fireEvent.click(within(floatingBar).getByRole('button', { name: 'Explicar' }));
    expect(onExplainPassage).toHaveBeenCalledTimes(1);
    const explained = onExplainPassage.mock.calls[0][0] as Passage;
    expect(explained.referenceLabel).toBe('João 15:4–5');
    expect(explained.verses.map((v) => v.number)).toEqual([4, 5]);
    expect(onExplainPassage.mock.calls[0][1]).toBe('explanation');

    fireEvent.click(within(floatingBar).getByRole('button', { name: 'Contexto histórico' }));
    expect(onExplainPassage).toHaveBeenCalledTimes(2);
    expect(onExplainPassage.mock.calls[1][1]).toBe('historical-context');

    fireEvent.click(screen.getByRole('button', { name: 'Limpar seleção' }));
    expect(screen.queryByTestId('floating-explain-bar')).not.toBeInTheDocument();
  });

  it('triggers whole chapter explanation and historical context from top and footer buttons', async () => {
    const onExplainPassage = vi.fn();
    render(
      <BibleReaderPage
        service={createService()}
        onExplainPassage={onExplainPassage}
      />,
    );

    await waitFor(() => {
      expect(screen.getByTestId('explain-chapter-top')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('explain-chapter-top'));
    fireEvent.click(screen.getByTestId('historical-context-chapter-top'));
    fireEvent.click(screen.getByTestId('explain-chapter-footer'));
    fireEvent.click(screen.getByTestId('historical-context-chapter-footer'));

    expect(onExplainPassage).toHaveBeenCalledTimes(4);
    expect((onExplainPassage.mock.calls[0][0] as Passage).scope.kind).toBe('chapter');
    expect(onExplainPassage.mock.calls[0][1]).toBe('explanation');
    expect(onExplainPassage.mock.calls[1][1]).toBe('historical-context');
    expect(onExplainPassage.mock.calls[2][1]).toBe('explanation');
    expect(onExplainPassage.mock.calls[3][1]).toBe('historical-context');
  });
});
