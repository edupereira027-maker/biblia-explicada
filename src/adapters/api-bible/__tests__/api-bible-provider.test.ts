import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { handleApiBibleRequest } from '../../../../server/api-bible-proxy';
import { API_BIBLE_LICENSE_LABEL, API_BIBLE_NTLH_RAW_ID, API_BIBLE_NTLH_TRANSLATION_ID } from '../../../domain/bible/helpers';
import { AppError } from '../../../domain/shared/app-error';
import { createApiBibleProvider } from '../api-bible-provider';

const FIXTURES_DIR = resolve(process.cwd(), 'src/adapters/api-bible/__tests__/fixtures');
const LOCAL_FIXTURES_DIR = resolve(FIXTURES_DIR, 'local');
const HAS_LOCAL_FIXTURES = ['ntlh-psa-119.json', 'ntlh-jhn-3.json', 'ntlh-gen-1.json'].every(
  (name) => existsSync(resolve(LOCAL_FIXTURES_DIR, name)),
);

function loadFixture(name: string): unknown {
  return JSON.parse(readFileSync(resolve(FIXTURES_DIR, name), 'utf-8')) as unknown;
}

function loadLocalFixture(name: string): unknown {
  return JSON.parse(readFileSync(resolve(LOCAL_FIXTURES_DIR, name), 'utf-8')) as unknown;
}

describe('createApiBibleProvider', () => {
  it('retorna lista vazia sem erro quando proxy responde configured:false (E05-REQ-06)', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ configured: false, translations: [] }), { status: 200 }),
    );
    const provider = createApiBibleProvider({ fetchImpl: fetchMock });

    const translations = await provider.listTranslations();
    expect(translations).toEqual([]);
  });

  it('aceita NTLH com copyright SBB (api-licensed), exclui tradução sem copyright e ordena NTLH primeiro (E05-REQ-07, E05-REQ-08)', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          configured: true,
          translations: [
            {
              id: '75a75f8742d7f40f-01',
              name: 'Tradução Brasileira',
              shortName: 'TB',
              language: 'pt',
              scope: 'full',
              bookCount: 66,
              copyright: '© Sociedade Bíblica do Brasil (TB)',
            },
            {
              id: 'missing-copyright-id',
              name: 'Tradução Sem Copyright',
              shortName: 'NOCC',
              language: 'pt',
              scope: 'full',
              bookCount: 66,
              copyright: '   ',
            },
            {
              id: API_BIBLE_NTLH_RAW_ID,
              name: 'Nova Tradução na Linguagem de Hoje',
              shortName: 'NTLH',
              language: 'pt',
              scope: 'full',
              bookCount: 66,
              copyright: '© Sociedade Bíblica do Brasil',
            },
          ],
        }),
        { status: 200 },
      ),
    );

    const provider = createApiBibleProvider({ fetchImpl: fetchMock });
    const translations = await provider.listTranslations();

    expect(String(fetchMock.mock.calls[0]?.[0])).toBe('/api/bible/translations');
    expect(translations).toHaveLength(2);
    expect(translations[0]).toMatchObject({
      id: API_BIBLE_NTLH_TRANSLATION_ID,
      source: 'api-bible',
      shortName: 'NTLH',
      license: API_BIBLE_LICENSE_LABEL,
      requiresAttribution: true,
      attribution: '© Sociedade Bíblica do Brasil',
    });
    expect(translations.some((t) => t.rawId === 'missing-copyright-id')).toBe(false);
  });

  it('mapeia 429 para RATE_LIMITED, 5xx para UNAVAILABLE e erro de rede para NETWORK (E05-REQ-06)', async () => {
    const rateLimitedProvider = createApiBibleProvider({
      fetchImpl: vi.fn<typeof fetch>().mockResolvedValue(new Response('{}', { status: 429 })),
    });
    await expect(
      rateLimitedProvider.getChapter(API_BIBLE_NTLH_RAW_ID, 'JHN', 3),
    ).rejects.toMatchObject({
      code: 'RATE_LIMITED',
      retryable: true,
    });

    const unavailableProvider = createApiBibleProvider({
      fetchImpl: vi.fn<typeof fetch>().mockResolvedValue(new Response('{}', { status: 503 })),
    });
    await expect(
      unavailableProvider.getChapter(API_BIBLE_NTLH_RAW_ID, 'JHN', 3),
    ).rejects.toMatchObject({
      code: 'UNAVAILABLE',
      retryable: true,
    });

    const networkProvider = createApiBibleProvider({
      fetchImpl: vi.fn<typeof fetch>().mockRejectedValue(new Error('offline')),
    });
    await expect(
      networkProvider.getChapter(API_BIBLE_NTLH_RAW_ID, 'JHN', 3),
    ).rejects.toMatchObject({
      code: 'NETWORK',
      retryable: true,
    });
  });

  it('integra com o proxy puro usando fixtures sintéticos (Salmo 119, João 3, Gênesis 1) e falha fechado sem copyright', async () => {
    const fixturesByChapter: Record<string, unknown> = {
      'PSA.119': loadFixture('ntlh-psa-119.json'),
      'JHN.3': loadFixture('ntlh-jhn-3.json'),
      'GEN.1': loadFixture('ntlh-gen-1.json'),
    };

    const upstreamFetch = vi.fn<typeof fetch>().mockImplementation(async (input) => {
      const url = String(input);
      const match = /\/chapters\/([A-Z0-9]{3}\.\d+)/.exec(url);
      const key = match?.[1] ?? '';
      const fixture = fixturesByChapter[key];
      if (!fixture) {
        return new Response('not found', { status: 404 });
      }
      return new Response(JSON.stringify(fixture), { status: 200 });
    });

    const proxyFetch: typeof fetch = async (input) => {
      const parsed = new URL(String(input), 'http://localhost');
      const query: Record<string, string> = {};
      for (const [k, v] of parsed.searchParams.entries()) {
        query[k] = v;
      }
      const proxyRes = await handleApiBibleRequest(
        { method: 'GET', path: parsed.pathname, query, headers: {} },
        { API_BIBLE_KEY: 'fixture-key' },
        upstreamFetch,
      );
      return new Response(JSON.stringify(proxyRes.body), {
        status: proxyRes.status,
        headers: proxyRes.headers,
      });
    };

    const provider = createApiBibleProvider({ fetchImpl: proxyFetch });

    const psa119 = await provider.getChapter(API_BIBLE_NTLH_RAW_ID, 'PSA', 119);
    expect(psa119.translationId).toBe(API_BIBLE_NTLH_TRANSLATION_ID);
    expect(psa119.referenceLabel).toBe('Salmos 119');
    expect(psa119.attribution).toContain('Sociedade Bíblica do Brasil');
    expect(psa119.verses.map((v) => v.number)).toEqual([1, 2, 176]);

    const jhn3 = await provider.getChapter(API_BIBLE_NTLH_RAW_ID, 'JHN', 3);
    expect(jhn3.referenceLabel).toBe('João 3');
    expect(jhn3.verses.find((v) => v.number === 16)?.text).toContain('João 3:16');

    const gen1 = await provider.getChapter(API_BIBLE_NTLH_RAW_ID, 'GEN', 1);
    expect(gen1.referenceLabel).toBe('Gênesis 1');
    expect(gen1.verses).toHaveLength(2);

    // Fail-closed when chapter payload lacks copyright and no metadata cached
    const noCopyrightProvider = createApiBibleProvider({
      fetchImpl: vi.fn<typeof fetch>().mockResolvedValue(
        new Response(
          JSON.stringify({
            verses: [{ number: 1, text: 'Texto sem copyright' }],
            copyright: '',
          }),
          { status: 200 },
        ),
      ),
    });
    await expect(
      noCopyrightProvider.getChapter(API_BIBLE_NTLH_RAW_ID, 'GEN', 1),
    ).rejects.toBeInstanceOf(AppError);
  });

  it.skipIf(!HAS_LOCAL_FIXTURES)(
    'valida fixtures reais capturados localmente ponta a ponta no provider (PSA 119, JHN 3, GEN 1)',
    async () => {
      const fixturesByChapter: Record<string, unknown> = {
        'PSA.119': loadLocalFixture('ntlh-psa-119.json'),
        'JHN.3': loadLocalFixture('ntlh-jhn-3.json'),
        'GEN.1': loadLocalFixture('ntlh-gen-1.json'),
      };

      const upstreamFetch = vi.fn<typeof fetch>().mockImplementation(async (input) => {
        const match = /\/chapters\/([A-Z0-9]{3}\.\d+)/.exec(String(input));
        const fixture = fixturesByChapter[match?.[1] ?? ''];
        return fixture
          ? new Response(JSON.stringify(fixture), { status: 200 })
          : new Response('not found', { status: 404 });
      });

      const proxyFetch: typeof fetch = async (input) => {
        const parsed = new URL(String(input), 'http://localhost');
        const query: Record<string, string> = {};
        for (const [k, v] of parsed.searchParams.entries()) {
          query[k] = v;
        }
        const proxyRes = await handleApiBibleRequest(
          { method: 'GET', path: parsed.pathname, query, headers: {} },
          { API_BIBLE_KEY: 'local-fixture-key' },
          upstreamFetch,
        );
        return new Response(JSON.stringify(proxyRes.body), {
          status: proxyRes.status,
          headers: proxyRes.headers,
        });
      };

      const provider = createApiBibleProvider({ fetchImpl: proxyFetch });

      const psa119 = await provider.getChapter(API_BIBLE_NTLH_RAW_ID, 'PSA', 119);
      expect(psa119.attribution?.trim().length).toBeGreaterThan(0);
      expect(psa119.verses).toHaveLength(176);

      const jhn3 = await provider.getChapter(API_BIBLE_NTLH_RAW_ID, 'JHN', 3);
      expect(jhn3.verses.length).toBeGreaterThanOrEqual(36);
      expect(jhn3.verses.some((v) => v.number === 16)).toBe(true);

      const gen1 = await provider.getChapter(API_BIBLE_NTLH_RAW_ID, 'GEN', 1);
      expect(gen1.verses.length).toBeGreaterThanOrEqual(30);
      expect(gen1.verses[0].number).toBe(1);

      for (const verse of [...psa119.verses, ...jhn3.verses, ...gen1.verses]) {
        expect(verse.text).not.toMatch(/<[^>]+>/);
        expect(verse.text).not.toMatch(/\[\d+(?:\s*[-–]\s*\d+)?\]/);
      }
    },
  );
});
