import { describe, expect, it } from 'vitest';
import { AppError, getLocalDateIso, isAppError, STORAGE_NAMESPACE } from '../index';

describe('domain/shared', () => {
  it('cria AppError com code, message pt-BR, retryable e cause', () => {
    const cause = new Error('boom');
    const error = new AppError({
      code: 'NETWORK',
      message: 'Não foi possível carregar este capítulo. Verifique sua conexão e tente novamente.',
      retryable: true,
      cause,
    });

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(AppError);
    expect(isAppError(error)).toBe(true);
    expect(isAppError(cause)).toBe(false);
    expect(error.name).toBe('AppError');
    expect(error.code).toBe('NETWORK');
    expect(error.retryable).toBe(true);
    expect(error.cause).toBe(cause);
    expect(error.message).not.toMatch(/404|429|500|CORS|JSON|USFM/);
  });

  it('expõe o namespace canônico biblia_explicada:v1:', () => {
    expect(STORAGE_NAMESPACE).toBe('biblia_explicada:v1:');
  });

  it('formata getLocalDateIso no fuso horário local (YYYY-MM-DD)', () => {
    const localDate = new Date(2026, 11, 21, 23, 55, 0);
    expect(getLocalDateIso(localDate)).toBe('2026-12-21');

    const earlyYear = new Date(2026, 0, 5, 0, 10, 0);
    expect(getLocalDateIso(earlyYear)).toBe('2026-01-05');
  });
});
