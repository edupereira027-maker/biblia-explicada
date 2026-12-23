import { describe, expect, it, vi } from 'vitest';
import { GEMINI_WEB_URL } from '../../../app/config';
import { createGeminiFallbackAdapter } from '../gemini-fallback-adapter';

describe('createGeminiFallbackAdapter', () => {
  it('copies prompt and opens Gemini in a new tab when clipboard succeeds', async () => {
    const writeText = vi.fn(async () => {});
    const openWindow = vi.fn();
    const adapter = createGeminiFallbackAdapter({
      clipboard: { writeText },
      openWindow,
    });

    const result = await adapter.copyAndOpen('Explique João 15:4');

    expect(writeText).toHaveBeenCalledWith('Explique João 15:4');
    expect(openWindow).toHaveBeenCalledWith(GEMINI_WEB_URL, '_blank', 'noopener,noreferrer');
    expect(result).toEqual({ copied: true, url: GEMINI_WEB_URL });
  });

  it('returns copied=false without opening tab when clipboard fails', async () => {
    const writeText = vi.fn(async () => {
      throw new Error('denied');
    });
    const openWindow = vi.fn();
    const adapter = createGeminiFallbackAdapter({
      clipboard: { writeText },
      openWindow,
    });

    const result = await adapter.copyAndOpen('Explique João 15:4');

    expect(result).toEqual({ copied: false, url: GEMINI_WEB_URL });
    expect(openWindow).not.toHaveBeenCalled();
  });
});
