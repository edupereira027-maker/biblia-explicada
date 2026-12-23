import { describe, expect, it } from 'vitest';
import { parseExplanation } from '../explanation-parser';

describe('parseExplanation', () => {
  it('extracts simple and application sections from markdown headings', () => {
    const raw = [
      '## Em linguagem simples',
      'Jesus convida você a permanecer unido a Ele.',
      '',
      '## Como aplicar hoje',
      'Reserve cinco minutos de silêncio antes de começar o dia.',
    ].join('\n');

    const result = parseExplanation(raw, {
      referenceLabel: 'João 15:4–5',
      model: 'openrouter/free',
      generatedAt: '2026-12-23T12:00:00.000Z',
    });

    expect(result.sections).toEqual([
      {
        kind: 'simple',
        heading: 'Em linguagem simples',
        content: 'Jesus convida você a permanecer unido a Ele.',
      },
      {
        kind: 'application',
        heading: 'Como aplicar hoje',
        content: 'Reserve cinco minutos de silêncio antes de começar o dia.',
      },
    ]);
    expect(result.rawText).toBe(raw);
  });

  it('tolerates bold headings and case variations', () => {
    const raw = [
      '**EM LINGUAGEM SIMPLES:**',
      'Texto simples.',
      '**como aplicar hoje**',
      'Texto prático.',
    ].join('\n');

    const result = parseExplanation(raw, {
      referenceLabel: 'João 15:4',
      model: 'openrouter/free',
    });

    expect(result.sections).toHaveLength(2);
    expect(result.sections[0]?.kind).toBe('simple');
    expect(result.sections[1]?.kind).toBe('application');
  });

  it('falls back to a single raw section without throwing when headings are missing', () => {
    const raw = 'Uma explicação em texto corrido sem subtítulos.';
    const result = parseExplanation(raw, {
      referenceLabel: 'João 15:4',
      model: 'openrouter/free',
    });

    expect(result.sections).toEqual([
      {
        kind: 'raw',
        heading: '',
        content: raw,
      },
    ]);
  });

  it('preserves non-empty preamble text before the first recognized heading', () => {
    const raw = [
      'Que bonita passagem!',
      '',
      '## Em linguagem simples',
      'Jesus convida você a permanecer unido a Ele.',
    ].join('\n');

    const result = parseExplanation(raw, {
      referenceLabel: 'João 15:4',
      model: 'openrouter/free',
    });

    expect(result.sections).toEqual([
      {
        kind: 'raw',
        heading: '',
        content: 'Que bonita passagem!',
      },
      {
        kind: 'simple',
        heading: 'Em linguagem simples',
        content: 'Jesus convida você a permanecer unido a Ele.',
      },
    ]);
  });
});
