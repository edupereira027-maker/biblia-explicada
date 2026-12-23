import { describe, expect, it } from 'vitest';
import type { Passage } from '../../bible/types';
import {
  buildExplanationPrompt,
  buildHistoricalContextPrompt,
  DEFAULT_MAX_PASSAGE_CHARS,
  isPassageTooLong,
} from '../prompt-builder';

const samplePassage: Passage = {
  translationId: 'bible-api:blivre',
  translationName: 'Bíblia Livre',
  language: 'pt',
  bookId: 'JHN',
  bookName: 'João',
  chapter: 15,
  verses: [
    { number: 4, text: 'Permanecei em mim, e eu permanecerei em vós.' },
    { number: 5, text: 'Eu sou a videira, e vós os ramos.' },
  ],
  scope: { kind: 'verses', numbers: [4, 5] },
  referenceLabel: 'João 15:4–5',
};

describe('buildExplanationPrompt', () => {
  it('embeds literal verse text for bible passages in both OpenRouter and Gemini prompts', () => {
    const prompt = buildExplanationPrompt({
      passage: samplePassage,
      source: { kind: 'bible' },
    });

    expect(prompt.userPrompt).toContain('João 15:4–5');
    expect(prompt.userPrompt).toContain('4. Permanecei em mim, e eu permanecerei em vós.');
    expect(prompt.userPrompt).toContain('5. Eu sou a videira, e vós os ramos.');
    expect(prompt.combinedPromptForGemini).toContain(prompt.systemPrompt);
    expect(prompt.combinedPromptForGemini).toContain(
      '4. Permanecei em mim, e eu permanecerei em vós.',
    );
    expect(prompt.systemPrompt).toContain('## Em linguagem simples');
    expect(prompt.systemPrompt).toContain('## Como aplicar hoje');
  });

  it('includes liturgy context and psalm response when explaining a liturgical reading', () => {
    const prompt = buildExplanationPrompt({
      passage: samplePassage,
      source: {
        kind: 'liturgy',
        date: '2026-12-23',
        dayTitle: 'Quarta-feira da 4ª semana do Advento',
        readingSlot: 'psalm',
        readingLabel: 'Salmo Responsorial',
        psalmResponse: 'O Senhor é o meu pastor, nada me faltará.',
      },
    });

    expect(prompt.userPrompt).toContain('Liturgia Diária');
    expect(prompt.userPrompt).toContain('Salmo Responsorial');
    expect(prompt.userPrompt).toContain('Refrão do salmo: O Senhor é o meu pastor, nada me faltará.');
  });

  it('rejects passages above 12,000 characters without truncating', () => {
    const longText = 'A'.repeat(DEFAULT_MAX_PASSAGE_CHARS + 50);
    const longPassage: Passage = {
      ...samplePassage,
      verses: [{ number: 1, text: longText }],
      scope: { kind: 'chapter' },
      referenceLabel: 'Salmos 119',
    };

    expect(isPassageTooLong({ passage: longPassage, source: { kind: 'bible' } })).toBe(true);
    expect(() =>
      buildExplanationPrompt({ passage: longPassage, source: { kind: 'bible' } }),
    ).toThrow(/12\.000 caracteres/);
  });
});

describe('buildHistoricalContextPrompt', () => {
  it('embeds literal verse text, continuous prose instructions, population scope, and uncertainty disclosure', () => {
    const prompt = buildHistoricalContextPrompt({
      passage: samplePassage,
      source: { kind: 'bible' },
    });

    expect(prompt.userPrompt).toContain('João 15:4–5');
    expect(prompt.userPrompt).toContain('4. Permanecei em mim, e eu permanecerei em vós.');
    expect(prompt.userPrompt).toContain('5. Eu sou a videira, e vós os ramos.');
    expect(prompt.systemPrompt).toContain('prosa contínua');
    expect(prompt.systemPrompt).toContain('2 a 4 parágrafos curtos');
    expect(prompt.systemPrompt).toContain('expectativa de vida');
    expect(prompt.systemPrompt).toContain('incertezas');
    expect(prompt.systemPrompt).not.toContain('## Em linguagem simples');
    expect(prompt.systemPrompt).not.toContain('## Como aplicar hoje');
    expect(prompt.combinedPromptForGemini).toContain(prompt.systemPrompt);
    expect(prompt.combinedPromptForGemini).toContain(
      '4. Permanecei em mim, e eu permanecerei em vós.',
    );
  });

  it('includes liturgy context when building historical context for a liturgical reading', () => {
    const prompt = buildHistoricalContextPrompt({
      passage: samplePassage,
      source: {
        kind: 'liturgy',
        date: '2026-12-23',
        dayTitle: 'Quarta-feira da 4ª semana do Advento',
        readingSlot: 'gospel',
        readingLabel: 'Evangelho',
      },
    });

    expect(prompt.userPrompt).toContain('Liturgia Diária');
    expect(prompt.userPrompt).toContain('Leitura: Evangelho');
  });

  it('rejects passages above 12,000 characters without truncating', () => {
    const longText = 'A'.repeat(DEFAULT_MAX_PASSAGE_CHARS + 50);
    const longPassage: Passage = {
      ...samplePassage,
      verses: [{ number: 1, text: longText }],
      scope: { kind: 'chapter' },
      referenceLabel: 'Salmos 119',
    };

    expect(() =>
      buildHistoricalContextPrompt({ passage: longPassage, source: { kind: 'bible' } }),
    ).toThrow(/12\.000 caracteres/);
  });
});
