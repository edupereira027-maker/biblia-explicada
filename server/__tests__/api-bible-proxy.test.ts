import { existsSync, readFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import vercelHandler from '../../api/bible/[route]';
import {
  handleApiBibleRequest,
  parseApiBibleChapterContent,
  type ApiBibleProxyEnv,
} from '../api-bible-proxy';

const FIXTURES_DIR = resolve(
  process.cwd(),
  'src/adapters/api-bible/__tests__/fixtures',
);
const LOCAL_FIXTURES_DIR = resolve(FIXTURES_DIR, 'local');

const LOCAL_FIXTURE_FILES = [
  'ntlh-psa-119.json',
  'ntlh-jhn-3.json',
  'ntlh-gen-1.json',
] as const;

const HAS_LOCAL_FIXTURES = LOCAL_FIXTURE_FILES.every((name) =>
  existsSync(resolve(LOCAL_FIXTURES_DIR, name)),
);

function loadFixture(name: string): unknown {
  return JSON.parse(readFileSync(resolve(FIXTURES_DIR, name), 'utf-8')) as unknown;
}

function loadLocalFixture(name: string): { data: { content: unknown; copyright: string } } {
  return JSON.parse(readFileSync(resolve(LOCAL_FIXTURES_DIR, name), 'utf-8')) as {
    data: { content: unknown; copyright: string };
  };
}

const TEST_ENV: ApiBibleProxyEnv = {
  API_BIBLE_KEY: 'super-secret-test-key-do-not-leak',
  API_BIBLE_BASE_URL: 'https://rest.api.bible/v1',
  VERCEL_URL: 'biblia-explicada.vercel.app',
};

describe('server/api-bible-proxy', () => {
  it('forwards valid chapter request with server-side api-key header and returns verses + copyright + cache header (E05-REQ-05)', async () => {
    const jhn3Fixture = loadFixture('ntlh-jhn-3.json');
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify(jhn3Fixture), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const response = await handleApiBibleRequest(
      {
        method: 'GET',
        path: '/api/bible/chapter',
        query: {
          bibleId: 'acef2bc597c450a1-01',
          bookId: 'JHN',
          chapter: '3',
        },
        headers: {
          host: 'biblia-explicada.vercel.app',
          origin: 'https://biblia-explicada.vercel.app',
        },
      },
      TEST_ENV,
      fetchMock,
    );

    expect(response.status).toBe(200);
    expect(response.headers['Cache-Control']).toBe('public, s-maxage=3600');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [calledUrl, calledInit] = fetchMock.mock.calls[0];
    expect(String(calledUrl)).toContain(
      'https://rest.api.bible/v1/bibles/acef2bc597c450a1-01/chapters/JHN.3',
    );
    expect((calledInit?.headers as Record<string, string>)['api-key']).toBe(
      TEST_ENV.API_BIBLE_KEY,
    );

    const body = response.body as { verses: Array<{ number: number; text: string }>; copyright: string };
    expect(body.copyright).toContain('Sociedade Bíblica do Brasil');
    expect(body.verses).toEqual([
      { number: 1, text: 'Texto narrativo sintético de João 3:1.' },
      { number: 16, text: 'Fala destacada sintética de João 3:16.' },
    ]);
    expect(JSON.stringify(response)).not.toContain(TEST_ENV.API_BIBLE_KEY);
  });

  it('normalizes translations (NTLH first) and books (ignoring intro chapters) with metadata cache headers', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [
              {
                id: '75a75f8742d7f40f-01',
                nameLocal: 'Tradução Brasileira',
                abbreviationLocal: 'TB',
                language: { id: 'por' },
                copyright: '© SBB TB',
              },
              {
                id: 'acef2bc597c450a1-01',
                nameLocal: 'Nova Tradução na Linguagem de Hoje',
                abbreviationLocal: 'PORNTLH',
                language: { id: 'por' },
                copyright: '© Sociedade Bíblica do Brasil',
              },
            ],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [
              {
                id: 'GEN',
                chapters: [{ number: 'intro' }, { number: '1' }, { number: '50' }],
              },
              {
                id: 'INVALID_BOOK',
                chapters: [{ number: '1' }],
              },
            ],
          }),
          { status: 200 },
        ),
      );

    const translationsRes = await handleApiBibleRequest(
      {
        method: 'GET',
        path: '/api/bible/translations',
        query: { lang: 'por' },
        headers: {},
      },
      TEST_ENV,
      fetchMock,
    );

    expect(translationsRes.status).toBe(200);
    expect(translationsRes.headers['Cache-Control']).toBe(
      'public, s-maxage=86400, stale-while-revalidate=604800',
    );
    const tBody = translationsRes.body as {
      configured: boolean;
      translations: Array<{ id: string; shortName: string }>;
    };
    expect(tBody.configured).toBe(true);
    expect(tBody.translations.map((t) => t.id)).toEqual([
      'acef2bc597c450a1-01',
      '75a75f8742d7f40f-01',
    ]);
    expect(tBody.translations[0].shortName).toBe('NTLH');

    const booksRes = await handleApiBibleRequest(
      {
        method: 'GET',
        path: '/api/bible/books',
        query: { bibleId: 'acef2bc597c450a1-01' },
        headers: {},
      },
      TEST_ENV,
      fetchMock,
    );

    expect(booksRes.status).toBe(200);
    expect(booksRes.headers['Cache-Control']).toBe(
      'public, s-maxage=86400, stale-while-revalidate=604800',
    );
    expect(booksRes.body).toEqual({
      books: [
        {
          id: 'GEN',
          name: 'Gênesis',
          testament: 'AT',
          canon: 'proto',
          chapters: 50,
        },
      ],
    });
  });

  it('fetches all authorized supported languages (pt, es, en) when lang query param is omitted', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: [
            {
              id: 'acef2bc597c450a1-01',
              nameLocal: 'Nova Tradução na Linguagem de Hoje',
              abbreviationLocal: 'PORNTLH',
              language: { id: 'por' },
              copyright: '© Sociedade Bíblica do Brasil',
            },
            {
              id: '592420522e16049f-01',
              nameLocal: 'Reina Valera 1909',
              abbreviationLocal: 'RVR09',
              language: { id: 'spa' },
              copyright: '© Sociedad Bíblica',
            },
            {
              id: 'unsupported-lang-01',
              nameLocal: 'French Bible',
              abbreviationLocal: 'FRB',
              language: { id: 'fra' },
              copyright: '© Example',
            },
          ],
        }),
        { status: 200 },
      ),
    );

    const res = await handleApiBibleRequest(
      {
        method: 'GET',
        path: '/api/bible/translations',
        query: {},
        headers: {},
      },
      TEST_ENV,
      fetchMock,
    );

    expect(res.status).toBe(200);
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      'https://rest.api.bible/v1/bibles?include-full-details=true',
    );
    const body = res.body as {
      configured: boolean;
      translations: Array<{ id: string; language: string }>;
    };
    expect(body.configured).toBe(true);
    expect(body.translations.map((t) => ({ id: t.id, language: t.language }))).toEqual([
      { id: 'acef2bc597c450a1-01', language: 'pt' },
      { id: '592420522e16049f-01', language: 'es' },
    ]);
  });

  it('rejects invalid/extra parameters, unknown routes, non-GET methods, and foreign Origin without calling upstream (E05-REQ-05, INV-3)', async () => {
    const fetchMock = vi.fn<typeof fetch>();

    const badRequests = [
      {
        label: 'path traversal bookId',
        req: {
          method: 'GET',
          path: '/api/bible/chapter',
          query: { bibleId: 'acef2bc597c450a1-01', bookId: '../x', chapter: '1' },
          headers: {},
        },
        expectedStatus: 400,
      },
      {
        label: 'chapter 0',
        req: {
          method: 'GET',
          path: '/api/bible/chapter',
          query: { bibleId: 'acef2bc597c450a1-01', bookId: 'JHN', chapter: '0' },
          headers: {},
        },
        expectedStatus: 400,
      },
      {
        label: 'chapter 151',
        req: {
          method: 'GET',
          path: '/api/bible/chapter',
          query: { bibleId: 'acef2bc597c450a1-01', bookId: 'PSA', chapter: '151' },
          headers: {},
        },
        expectedStatus: 400,
      },
      {
        label: 'extra query param (anti-SSRF)',
        req: {
          method: 'GET',
          path: '/api/bible/chapter',
          query: {
            bibleId: 'acef2bc597c450a1-01',
            bookId: 'JHN',
            chapter: '3',
            url: 'http://169.254.169.254/latest/meta-data',
          },
          headers: {},
        },
        expectedStatus: 400,
      },
      {
        label: 'unknown route',
        req: {
          method: 'GET',
          path: '/api/bible/verses',
          query: {},
          headers: {},
        },
        expectedStatus: 400,
      },
      {
        label: 'invalid bibleId',
        req: {
          method: 'GET',
          path: '/api/bible/books',
          query: { bibleId: '../admin' },
          headers: {},
        },
        expectedStatus: 400,
      },
      {
        label: 'foreign Origin header',
        req: {
          method: 'GET',
          path: '/api/bible/translations',
          query: { lang: 'por' },
          headers: {
            host: 'biblia-explicada.vercel.app',
            origin: 'https://evil.example',
          },
        },
        expectedStatus: 403,
      },
      {
        label: 'non-GET method',
        req: {
          method: 'POST',
          path: '/api/bible/translations',
          query: {},
          headers: {},
        },
        expectedStatus: 405,
      },
    ];

    for (const item of badRequests) {
      const res = await handleApiBibleRequest(item.req, TEST_ENV, fetchMock);
      expect(res.status, item.label).toBe(item.expectedStatus);
      expect(JSON.stringify(res)).not.toContain(TEST_ENV.API_BIBLE_KEY);
    }

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('degrades gracefully when API_BIBLE_KEY is missing (E05-REQ-06)', async () => {
    const fetchMock = vi.fn<typeof fetch>();

    const translationsRes = await handleApiBibleRequest(
      {
        method: 'GET',
        path: '/api/bible/translations',
        query: { lang: 'por' },
        headers: {},
      },
      {},
      fetchMock,
    );
    expect(translationsRes.status).toBe(200);
    expect(translationsRes.body).toEqual({ configured: false, translations: [] });
    expect(translationsRes.headers['Cache-Control']).toBe('no-store');

    const booksRes = await handleApiBibleRequest(
      {
        method: 'GET',
        path: '/api/bible/books',
        query: { bibleId: 'acef2bc597c450a1-01' },
        headers: {},
      },
      {},
      fetchMock,
    );
    expect(booksRes.status).toBe(503);

    const chapterRes = await handleApiBibleRequest(
      {
        method: 'GET',
        path: '/api/bible/chapter',
        query: { bibleId: 'acef2bc597c450a1-01', bookId: 'JHN', chapter: '3' },
        headers: {},
      },
      {},
      fetchMock,
    );
    expect(chapterRes.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('maps upstream 429, 5xx, 404, and network errors without leaking the API key (E05-REQ-06, INV-3)', async () => {
    const cases = [
      {
        label: '429',
        fetchImpl: vi.fn<typeof fetch>().mockResolvedValue(new Response('rate limited', { status: 429 })),
        expectedStatus: 429,
      },
      {
        label: '500',
        fetchImpl: vi.fn<typeof fetch>().mockResolvedValue(new Response('server error', { status: 500 })),
        expectedStatus: 502,
      },
      {
        label: '404',
        fetchImpl: vi.fn<typeof fetch>().mockResolvedValue(new Response('not found', { status: 404 })),
        expectedStatus: 404,
      },
      {
        label: 'network',
        fetchImpl: vi.fn<typeof fetch>().mockRejectedValue(new Error(`boom ${TEST_ENV.API_BIBLE_KEY}`)),
        expectedStatus: 503,
      },
    ];

    for (const item of cases) {
      const res = await handleApiBibleRequest(
        {
          method: 'GET',
          path: '/api/bible/chapter',
          query: { bibleId: 'acef2bc597c450a1-01', bookId: 'JHN', chapter: '3' },
          headers: {},
        },
        TEST_ENV,
        item.fetchImpl,
      );
      expect(res.status, item.label).toBe(item.expectedStatus);
      expect(JSON.stringify(res)).not.toContain(TEST_ENV.API_BIBLE_KEY);
    }
  });

  it('parses PSA.119, JHN.3, GEN.1 synthetic fixtures and plain-text fallback accurately', () => {
    const psa = loadFixture('ntlh-psa-119.json') as { data: { content: unknown } };
    const psaVerses = parseApiBibleChapterContent(psa.data.content);
    expect(psaVerses).toEqual([
      {
        number: 1,
        text: 'Linha poética inicial do salmo sintético, continuação poética na segunda estrofe com Senhor.',
      },
      { number: 2, text: 'Segundo versículo poético do salmo sintético.' },
      { number: 176, text: 'Último versículo do Salmo 119 sintético.' },
    ]);

    const gen = loadFixture('ntlh-gen-1.json') as { data: { content: unknown } };
    const genVerses = parseApiBibleChapterContent(gen.data.content);
    expect(genVerses).toEqual([
      { number: 1, text: 'Versículo sintético inicial de Gênesis 1.' },
      {
        number: 2,
        text: 'Versículo combinado sintético representando dois versículos juntos.',
      },
    ]);

    const plainVerses = parseApiBibleChapterContent(
      '[1] Primeiro texto.  [2-3] Texto combinado   com espaços. ',
    );
    expect(plainVerses).toEqual([
      { number: 1, text: 'Primeiro texto.' },
      { number: 2, text: 'Texto combinado com espaços.' },
    ]);
  });

  it('transitions verses via attrs.verseId without explicit verse tags while inheriting currentVerse on inline char children (INV-6)', () => {
    const content = [
      {
        name: 'para',
        type: 'tag',
        attrs: { style: 'p' },
        items: [
          {
            text: 'Primeiro versículo por atributo. ',
            type: 'text',
            attrs: { verseId: 'JHN.3.1' },
          },
          {
            text: 'Segundo versículo com ',
            type: 'text',
            attrs: { verseId: 'JHN.3.2' },
          },
          {
            name: 'char',
            type: 'tag',
            attrs: { style: 'wj' },
            items: [{ text: 'ênfase herdada', type: 'text' }],
          },
          {
            text: '.',
            type: 'text',
            attrs: { verseId: 'JHN.3.2' },
          },
          {
            text: 'Terceiro versículo por sid.',
            type: 'text',
            attrs: { sid: 'JHN 3:3' },
          },
        ],
      },
    ];

    expect(parseApiBibleChapterContent(content)).toEqual([
      { number: 1, text: 'Primeiro versículo por atributo.' },
      { number: 2, text: 'Segundo versículo com ênfase herdada.' },
      { number: 3, text: 'Terceiro versículo por sid.' },
    ]);
  });

  it.skipIf(!HAS_LOCAL_FIXTURES)(
    'validates locally captured real NTLH fixtures structurally (PSA 119, JHN 3, GEN 1)',
    () => {
      const psa = loadLocalFixture('ntlh-psa-119.json');
      expect(psa.data.copyright.trim().length).toBeGreaterThan(0);
      const psaVerses = parseApiBibleChapterContent(psa.data.content);
      expect(psaVerses).toHaveLength(176);
      expect(psaVerses[0].number).toBe(1);
      expect(psaVerses[175].number).toBe(176);
      for (let i = 1; i < psaVerses.length; i += 1) {
        expect(psaVerses[i].number).toBeGreaterThan(psaVerses[i - 1].number);
      }

      const jhn = loadLocalFixture('ntlh-jhn-3.json');
      expect(jhn.data.copyright.trim().length).toBeGreaterThan(0);
      const jhnVerses = parseApiBibleChapterContent(jhn.data.content);
      expect(jhnVerses.length).toBeGreaterThanOrEqual(36);
      expect(jhnVerses.some((v) => v.number === 16)).toBe(true);

      const gen = loadLocalFixture('ntlh-gen-1.json');
      expect(gen.data.copyright.trim().length).toBeGreaterThan(0);
      const genVerses = parseApiBibleChapterContent(gen.data.content);
      expect(genVerses.length).toBeGreaterThanOrEqual(30);
      expect(genVerses[0].number).toBe(1);

      for (const verse of [...psaVerses, ...jhnVerses, ...genVerses]) {
        expect(verse.text).not.toMatch(/<[^>]+>/);
        expect(verse.text).not.toMatch(/\[\d+(?:\s*[-–]\s*\d+)?\]/);
      }
    },
  );
});

describe('api/bible/[route] Vercel handler', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    vi.restoreAllMocks();
    process.env = { ...originalEnv };
  });

  function createMockRes() {
    const headers: Record<string, string> = {};
    let body = '';
    const res = {
      statusCode: 200,
      setHeader(key: string, value: string) {
        headers[key] = value;
      },
      end(chunk?: string) {
        body = chunk ?? '';
      },
    } as unknown as ServerResponse;

    return {
      res,
      getResult: () => ({
        status: res.statusCode,
        headers,
        body: body ? (JSON.parse(body) as unknown) : null,
      }),
    };
  }

  it('handles Vercel rewritten URLs with route query param, [route] pathname, and plain URL', async () => {
    const jhn3Fixture = loadFixture('ntlh-jhn-3.json');
    process.env.API_BIBLE_KEY = 'vercel-handler-test-key';
    process.env.API_BIBLE_BASE_URL = 'https://rest.api.bible/v1';

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/chapters/JHN.3')) {
        return new Response(JSON.stringify(jhn3Fixture), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          data: [
            {
              id: 'acef2bc597c450a1-01',
              nameLocal: 'Nova Tradução na Linguagem de Hoje',
              abbreviationLocal: 'NTLH',
              language: { id: 'por' },
              copyright: '© Sociedade Bíblica do Brasil',
            },
          ],
        }),
        { status: 200 },
      );
    });

    // 1. /api/bible/chapter?route=chapter&bibleId=...
    const chapterRes = createMockRes();
    await vercelHandler(
      {
        method: 'GET',
        url: '/api/bible/chapter?route=chapter&bibleId=acef2bc597c450a1-01&bookId=JHN&chapter=3',
        query: {
          route: 'chapter',
          bibleId: 'acef2bc597c450a1-01',
          bookId: 'JHN',
          chapter: '3',
        },
        headers: {},
      } as unknown as IncomingMessage & { query?: Record<string, string | string[] | undefined> },
      chapterRes.res,
    );
    expect(chapterRes.getResult().status).toBe(200);
    expect((chapterRes.getResult().body as { verses: unknown[] }).verses).toHaveLength(2);

    // 2. /api/bible/[route]?route=translations&lang=por
    const rewrittenRes = createMockRes();
    await vercelHandler(
      {
        method: 'GET',
        url: '/api/bible/[route]?route=translations&lang=por',
        query: { route: 'translations', lang: 'por' },
        headers: {},
      } as unknown as IncomingMessage & { query?: Record<string, string | string[] | undefined> },
      rewrittenRes.res,
    );
    expect(rewrittenRes.getResult().status).toBe(200);
    expect((rewrittenRes.getResult().body as { configured: boolean }).configured).toBe(true);

    // 3. /api/bible/translations?lang=por (no req.query)
    const plainRes = createMockRes();
    await vercelHandler(
      {
        method: 'GET',
        url: '/api/bible/translations?lang=por',
        headers: {},
      } as unknown as IncomingMessage & { query?: Record<string, string | string[] | undefined> },
      plainRes.res,
    );
    expect(plainRes.getResult().status).toBe(200);
    expect((plainRes.getResult().body as { configured: boolean }).configured).toBe(true);
  });
});
