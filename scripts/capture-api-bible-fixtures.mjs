#!/usr/bin/env node
/**
 * Captura fixtures reais da API.Bible (NTLH: Salmo 119, João 3, Gênesis 1)
 * usando API_BIBLE_KEY definida em .env.local (ou variável de ambiente).
 *
 * Uso:
 *   node scripts/capture-api-bible-fixtures.mjs
 *
 * ATENÇÃO (INV-1 / INV-3):
 * - Nunca loga API_BIBLE_KEY nem cabeçalhos sensíveis.
 * - Remove meta.fumsToken antes de salvar.
 * - Salva em src/adapters/api-bible/__tests__/fixtures/local/ (ignorado no .gitignore),
 *   sem sobrescrever os fixtures sintéticos versionados no Git.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = resolve(__dirname, '..');
const FIXTURES_DIR = resolve(ROOT_DIR, 'src/adapters/api-bible/__tests__/fixtures/local');
const NTLH_BIBLE_ID = 'acef2bc597c450a1-01';

const TARGETS = [
  { chapterId: 'PSA.119', filename: 'ntlh-psa-119.json' },
  { chapterId: 'JHN.3', filename: 'ntlh-jhn-3.json' },
  { chapterId: 'GEN.1', filename: 'ntlh-gen-1.json' },
];

function loadDotEnvLocal() {
  const envLocalPath = resolve(ROOT_DIR, '.env.local');
  if (!existsSync(envLocalPath)) {
    return {};
  }
  const content = readFileSync(envLocalPath, 'utf-8');
  const parsed = {};
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    parsed[key] = value;
  }
  return parsed;
}

async function main() {
  const localEnv = loadDotEnvLocal();
  const apiKey = (process.env.API_BIBLE_KEY || localEnv.API_BIBLE_KEY || '').trim();
  const baseUrl = (
    process.env.API_BIBLE_BASE_URL ||
    localEnv.API_BIBLE_BASE_URL ||
    'https://rest.api.bible/v1'
  ).replace(/\/+$/, '');

  if (!apiKey) {
    console.error(
      'Erro: API_BIBLE_KEY não encontrada em .env.local nem nas variáveis de ambiente.',
    );
    process.exitCode = 1;
    return;
  }

  mkdirSync(FIXTURES_DIR, { recursive: true });

  for (const target of TARGETS) {
    const url =
      `${baseUrl}/bibles/${encodeURIComponent(NTLH_BIBLE_ID)}/chapters/${encodeURIComponent(target.chapterId)}` +
      '?content-type=json&include-notes=false&include-titles=false&include-chapter-numbers=false&include-verse-numbers=true&include-verse-spans=true';

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'api-key': apiKey,
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      console.error(`Falha ao capturar ${target.chapterId}: HTTP ${response.status}`);
      process.exitCode = 1;
      return;
    }

    const payload = await response.json();
    const sanitized = {
      _fixture: 'captured-api-bible-v1',
      data: payload?.data ?? null,
    };

    const outputPath = resolve(FIXTURES_DIR, target.filename);
    writeFileSync(outputPath, `${JSON.stringify(sanitized, null, 2)}\n`, 'utf-8');
    console.log(`Fixture atualizado: ${target.filename}`);
  }

  console.log('Captura concluída. Execute `npm test` para validar o parser com os fixtures reais.');
}

main().catch((error) => {
  console.error('Erro inesperado ao capturar fixtures:', error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
