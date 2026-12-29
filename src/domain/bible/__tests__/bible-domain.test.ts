import { describe, expect, it } from 'vitest';
import { AppError } from '../../shared/app-error';
import {
  API_BIBLE_LICENSE_LABEL,
  API_BIBLE_NTLH_TRANSLATION_ID,
  CANONICAL_BIBLE_BOOKS,
  deriveTranslationScope,
  evaluateApiBibleLicense,
  evaluateTranslationLicense,
  evaluateTranslationLicenseForSource,
  getAdjacentChapter,
  getBookById,
  getBooksForScope,
  isUsfmBookId,
  parseTranslationId,
  resolveValidReference,
  sanitizeLicenseUrl,
  slicePassage,
} from '../index';
import type { Passage, TranslationId, UsfmBookId } from '../index';

const sampleChapter: Passage = {
  translationId: 'bible-api:blivre',
  translationName: 'Bíblia Livre',
  language: 'pt',
  bookId: 'JHN',
  bookName: 'João',
  chapter: 15,
  scope: { kind: 'chapter' },
  referenceLabel: 'João 15',
  verses: [
    { number: 1, text: 'Eu sou a videira verdadeira.' },
    { number: 4, text: 'Permanecei em mim, e eu permanecerei em vós.' },
    { number: 5, text: 'Eu sou a videira, vós os ramos.' },
    { number: 7, text: 'Se permanecerdes em mim, pedi o que quiserdes.' },
  ],
};

describe('domain/bible', () => {
  it('mantém exatamente 73 livros canônicos USFM (66 proto + 7 deutero)', () => {
    expect(CANONICAL_BIBLE_BOOKS).toHaveLength(73);
    const proto = CANONICAL_BIBLE_BOOKS.filter((b) => b.canon === 'proto');
    const deutero = CANONICAL_BIBLE_BOOKS.filter((b) => b.canon === 'deutero');
    expect(proto).toHaveLength(66);
    expect(deutero.map((b) => b.id).sort()).toEqual(
      ['1MA', '2MA', 'BAR', 'JDT', 'SIR', 'TOB', 'WIS'].sort(),
    );

    expect(getBooksForScope('full')).toHaveLength(66);
    expect(getBooksForScope('nt-only')).toHaveLength(27);
    expect(getBooksForScope('with-deutero')).toHaveLength(73);
    expect(getBooksForScope('partial')).toEqual([]);
    expect(isUsfmBookId('JHN')).toBe(true);
    expect(isUsfmBookId('TOB')).toBe(true);
    expect(isUsfmBookId('XXX')).toBe(false);
    expect(getBookById('JHN')?.name).toBe('João');
  });

  it('recorta versículos fora de ordem/duplicados preservando texto literal e rótulo compacto', () => {
    const sliced = slicePassage(sampleChapter, [7, 4, 5, 4]);
    expect(sliced.scope).toEqual({ kind: 'verses', numbers: [4, 5, 7] });
    expect(sliced.referenceLabel).toBe('João 15:4–5, 7');
    expect(sliced.verses).toEqual([
      sampleChapter.verses[1],
      sampleChapter.verses[2],
      sampleChapter.verses[3],
    ]);
  });

  it('lança AppError(NOT_FOUND) quando slicePassage não encontra versículos', () => {
    expect(() => slicePassage(sampleChapter, [99, 100])).toThrow(AppError);
    try {
      slicePassage(sampleChapter, [99]);
    } catch (error) {
      expect((error as AppError).code).toBe('NOT_FOUND');
    }
  });

  it('deriveTranslationScope deriva escopo exclusivamente dos IDs USFM presentes', () => {
    const proto = CANONICAL_BIBLE_BOOKS.filter((b) => b.canon === 'proto');
    const deutero = CANONICAL_BIBLE_BOOKS.filter((b) => b.canon === 'deutero');
    const nt = CANONICAL_BIBLE_BOOKS.filter((b) => b.testament === 'NT');

    expect(deriveTranslationScope(proto)).toBe('full');
    expect(deriveTranslationScope([...proto, deutero[0]])).toBe('with-deutero');
    expect(deriveTranslationScope(CANONICAL_BIBLE_BOOKS)).toBe('with-deutero');
    expect(deriveTranslationScope(nt)).toBe('nt-only');
    expect(deriveTranslationScope(proto.slice(0, 65))).toBe('partial');
    expect(deriveTranslationScope(proto.slice(0, 30))).toBe('partial');
    expect(deriveTranslationScope([...nt, proto[0]])).toBe('partial');
    expect(deriveTranslationScope([])).toBe('partial');
  });

  it('resolveValidReference mantém referência válida, ajusta capítulo excedente e faz fallback de livro', () => {
    const ntBooks = getBooksForScope('nt-only');

    expect(resolveValidReference(ntBooks, 'JHN', 1)).toEqual({
      bookId: 'JHN',
      chapter: 1,
      adjusted: false,
    });

    const clamped = resolveValidReference(ntBooks, 'JHN', 99);
    expect(clamped.bookId).toBe('JHN');
    expect(clamped.chapter).toBe(21);
    expect(clamped.adjusted).toBe(true);
    expect(clamped.notice).toBeTruthy();

    for (const nonInt of [Number.NaN, 1.5, Number.POSITIVE_INFINITY]) {
      const normalized = resolveValidReference(ntBooks, 'JHN', nonInt);
      expect(normalized).toEqual({
        bookId: 'JHN',
        chapter: 1,
        adjusted: true,
        notice: 'Ajustamos para João 1.',
      });
    }

    const fallback = resolveValidReference(ntBooks, 'GEN', 1);
    expect(fallback.bookId).toBe('MAT');
    expect(fallback.chapter).toBe(1);
    expect(fallback.adjusted).toBe(true);
    expect(fallback.notice).toMatch(/Mateus 1/);

    expect(() => resolveValidReference([], 'JHN' as UsfmBookId, 1)).toThrow(AppError);
    try {
      resolveValidReference([], 'JHN' as UsfmBookId, 1);
    } catch (error) {
      expect((error as AppError).code).toBe('UNAVAILABLE');
    }
  });

  it('parseTranslationId valida formato <source>:<rawId> e lança PARSE_ERROR se inválido', () => {
    expect(parseTranslationId('bible-api:blivre')).toEqual({
      source: 'bible-api',
      rawId: 'blivre',
    });
    expect(parseTranslationId('helloao:por_blj')).toEqual({
      source: 'helloao',
      rawId: 'por_blj',
    });
    expect(parseTranslationId(API_BIBLE_NTLH_TRANSLATION_ID)).toEqual({
      source: 'api-bible',
      rawId: 'acef2bc597c450a1-01',
    });

    expect(() => parseTranslationId('invalid-id' as TranslationId)).toThrow(AppError);
    try {
      parseTranslationId('other:foo' as TranslationId);
    } catch (error) {
      expect((error as AppError).code).toBe('PARSE_ERROR');
    }
  });

  it('evaluateTranslationLicense aceita apenas allow-list aberta em modo fail-closed', () => {
    expect(evaluateTranslationLicense('Public Domain')).toEqual({
      eligible: true,
      kind: 'public-domain',
      label: 'Domínio público',
      requiresAttribution: false,
    });
    expect(evaluateTranslationLicense('PD')).toMatchObject({
      eligible: true,
      kind: 'public-domain',
      requiresAttribution: false,
    });
    expect(evaluateTranslationLicense('CC0')).toEqual({
      eligible: true,
      kind: 'cc0',
      label: 'CC0',
      requiresAttribution: false,
    });
    expect(
      evaluateTranslationLicense('CC0-1.0', 'https://creativecommons.org/publicdomain/zero/1.0/'),
    ).toEqual({
      eligible: true,
      kind: 'cc0',
      label: 'CC0 1.0',
      requiresAttribution: false,
    });
    expect(evaluateTranslationLicense('CC-BY-4.0')).toEqual({
      eligible: true,
      kind: 'cc-by',
      label: 'CC BY 4.0',
      requiresAttribution: true,
    });
    expect(evaluateTranslationLicense('CC-BY-SA-4.0')).toEqual({
      eligible: true,
      kind: 'cc-by-sa',
      label: 'CC BY-SA 4.0',
      requiresAttribution: true,
    });
    expect(
      evaluateTranslationLicense('CC BY 3.0 BR (https://creativecommons.org/licenses/by/3.0/br/)'),
    ).toEqual({
      eligible: true,
      kind: 'cc-by',
      label: 'CC BY 3.0 BR',
      requiresAttribution: true,
    });
    expect(
      evaluateTranslationLicense(
        'CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/); © 2018 AudioBiblia.org',
      ),
    ).toEqual({
      eligible: true,
      kind: 'cc-by',
      label: 'CC BY 4.0',
      requiresAttribution: true,
    });
    expect(
      evaluateTranslationLicense(
        'CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/); Copyright 2020 Example Org',
      ),
    ).toEqual({
      eligible: true,
      kind: 'cc-by',
      label: 'CC BY 4.0',
      requiresAttribution: true,
    });
    expect(evaluateTranslationLicense('CC BY-SA 4.0')).toEqual({
      eligible: true,
      kind: 'cc-by-sa',
      label: 'CC BY-SA 4.0',
      requiresAttribution: true,
    });

    // Ausentes
    for (const missing of [undefined, null, '', '   ']) {
      expect(evaluateTranslationLicense(missing)).toEqual({
        eligible: false,
        requiresAttribution: false,
        reason: 'missing',
      });
    }

    // Restritivas
    for (const restrictive of [
      'All Rights Reserved',
      'Todos os direitos reservados',
      'CC BY-NC-ND 4.0',
      'CC BY-NC 4.0',
      'Restrictive (NC/ND)',
      'Copyrighted',
    ]) {
      expect(evaluateTranslationLicense(restrictive)).toEqual({
        eligible: false,
        requiresAttribution: false,
        reason: 'restrictive',
      });
    }
    expect(
      evaluateTranslationLicense('Public Domain', 'https://creativecommons.org/licenses/by-nc-nd/4.0/'),
    ).toEqual({
      eligible: false,
      requiresAttribution: false,
      reason: 'restrictive',
    });

    // Desconhecidas / genéricas
    for (const unknown of ['Custom License', 'Licença aberta', 'Licença aberta / domínio público']) {
      expect(evaluateTranslationLicense(unknown)).toEqual({
        eligible: false,
        requiresAttribution: false,
        reason: 'unrecognized',
      });
    }
  });

  it('evaluateApiBibleLicense e evaluateTranslationLicenseForSource aceitam api-licensed apenas para api-bible com copyright (E05-REQ-07, INV-1)', () => {
    expect(evaluateApiBibleLicense('© Sociedade Bíblica do Brasil')).toEqual({
      eligible: true,
      kind: 'api-licensed',
      label: API_BIBLE_LICENSE_LABEL,
      requiresAttribution: true,
    });
    expect(evaluateApiBibleLicense('')).toEqual({
      eligible: false,
      requiresAttribution: false,
      reason: 'missing',
    });
    expect(evaluateApiBibleLicense('   ')).toEqual({
      eligible: false,
      requiresAttribution: false,
      reason: 'missing',
    });

    expect(
      evaluateTranslationLicenseForSource(
        'api-bible',
        'All Rights Reserved',
        undefined,
        '© Sociedade Bíblica do Brasil',
      ),
    ).toMatchObject({
      eligible: true,
      kind: 'api-licensed',
      requiresAttribution: true,
    });
    expect(
      evaluateTranslationLicenseForSource('api-bible', API_BIBLE_LICENSE_LABEL, undefined, ''),
    ).toEqual({
      eligible: false,
      requiresAttribution: false,
      reason: 'missing',
    });
    // helloao e bible-api seguem fail-closed mesmo recebendo copyright/api-licensed
    expect(
      evaluateTranslationLicenseForSource(
        'helloao',
        API_BIBLE_LICENSE_LABEL,
        undefined,
        '© Editora',
      ),
    ).toEqual({
      eligible: false,
      requiresAttribution: false,
      reason: 'unrecognized',
    });
    expect(
      evaluateTranslationLicenseForSource('helloao', 'All Rights Reserved', undefined, '© Editora'),
    ).toEqual({
      eligible: false,
      requiresAttribution: false,
      reason: 'restrictive',
    });
  });

  it('sanitizeLicenseUrl aceita apenas esquemas http: e https:', () => {
    expect(sanitizeLicenseUrl('https://creativecommons.org/licenses/by/4.0/')).toBe(
      'https://creativecommons.org/licenses/by/4.0/',
    );
    expect(sanitizeLicenseUrl('http://example.org/license')).toBe('http://example.org/license');
    expect(sanitizeLicenseUrl('javascript:alert(1)')).toBeUndefined();
    expect(sanitizeLicenseUrl('data:text/html,<script>alert(1)</script>')).toBeUndefined();
    expect(sanitizeLicenseUrl('ftp://example.org/license')).toBeUndefined();
    expect(sanitizeLicenseUrl('/relative/path')).toBeUndefined();
    expect(sanitizeLicenseUrl('')).toBeUndefined();
    expect(sanitizeLicenseUrl(undefined)).toBeUndefined();
  });

  it('navega entre capítulos e livros respeitando os limites do cânon da tradução', () => {
    const fullBooks = getBooksForScope('full');

    // Avanço dentro do livro (REQ-02)
    expect(getAdjacentChapter(fullBooks, 'GEN', 1, 'next')).toEqual({
      bookId: 'GEN',
      chapter: 2,
    });
    // Transição para o próximo livro (REQ-03)
    expect(getAdjacentChapter(fullBooks, 'GEN', 50, 'next')).toEqual({
      bookId: 'EXO',
      chapter: 1,
    });
    // Retorno dentro do livro (REQ-04)
    expect(getAdjacentChapter(fullBooks, 'GEN', 2, 'prev')).toEqual({
      bookId: 'GEN',
      chapter: 1,
    });
    // Retorno para o livro anterior (REQ-05)
    expect(getAdjacentChapter(fullBooks, 'EXO', 1, 'prev')).toEqual({
      bookId: 'GEN',
      chapter: 50,
    });
    // Limites do cânon (REQ-06)
    expect(getAdjacentChapter(fullBooks, 'GEN', 1, 'prev')).toBeNull();
    expect(getAdjacentChapter(fullBooks, 'REV', 22, 'next')).toBeNull();

    // Tradução apenas NT respeita seus próprios extremos
    const ntBooks = getBooksForScope('nt-only');
    expect(getAdjacentChapter(ntBooks, 'MAT', 1, 'prev')).toBeNull();
    expect(getAdjacentChapter(ntBooks, 'REV', 22, 'next')).toBeNull();
    expect(getAdjacentChapter(ntBooks, 'MAT', 28, 'next')).toEqual({
      bookId: 'MRK',
      chapter: 1,
    });
  });
});
