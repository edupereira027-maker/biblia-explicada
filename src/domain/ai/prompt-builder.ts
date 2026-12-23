import { AppError } from '../shared/app-error';
import type { ExplanationRequest, PreparedPrompt } from './types';

export const DEFAULT_MAX_PASSAGE_CHARS = 12000;

const SYSTEM_PROMPT = [
  'Você é um assistente pastoral e didático que explica passagens bíblicas em português do Brasil (pt-BR).',
  'Use linguagem simples, acolhedora e fiel exclusivamente ao trecho fornecido pelo usuário.',
  'Não invente versículos, citações ou fatos que não estejam no texto enviado.',
  'Mesmo se a passagem estiver em outro idioma (espanhol ou inglês), responda sempre em pt-BR.',
  'Estruture sua resposta exatamente com estes dois cabeçalhos em Markdown:',
  '## Em linguagem simples',
  '## Como aplicar hoje',
  'Na seção "Em linguagem simples", explique com clareza o sentido central do trecho.',
  'Na seção "Como aplicar hoje", traga um exemplo prático e concreto para a vida pessoal cotidiana.',
].join('\n');

const HISTORICAL_CONTEXT_SYSTEM_PROMPT = [
  'Você é um especialista em história antiga, arqueologia bíblica e cultura do Antigo Oriente Próximo e do mundo greco-romano, escrevendo em português do Brasil (pt-BR).',
  'Sua tarefa é apresentar o contexto histórico e cultural da passagem bíblica fornecida, em prosa contínua e fluida (parágrafos naturais), sem usar cabeçalhos rígidos nem listas em tópicos.',
  'Seja direto e conciso: escreva de 2 a 4 parágrafos curtos, focando apenas nos elementos históricos mais relevantes para compreender o trecho.',
  'Use linguagem acessível, precisa e fiel exclusivamente ao trecho fornecido pelo usuário, sem inventar versículos ou fatos.',
  'Mesmo se a passagem estiver em outro idioma (espanhol ou inglês), responda sempre em pt-BR.',
  'Aborde, quando relevantes para o trecho: costumes da época, condições sociais, econômicas, políticas ou religiosas, práticas cotidianas e paralelos culturais ou textuais conhecidos.',
  'Ao mencionar expectativa de vida ou dados demográficos históricos, deixe claro o escopo populacional (por exemplo, distinguindo a média geral marcada pela alta mortalidade infantil da expectativa de quem chegava à idade adulta).',
  'Quando houver lacunas de evidência, datação debatida ou autoria discutida pelos historiadores, declare essas incertezas de forma transparente sem apresentar hipóteses como certezas absolutas.',
  'Não inclua citações bibliográficas formais nem transforme a resposta em sermão ou aplicação devocional.',
].join('\n');

export function measurePassageChars(request: ExplanationRequest): number {
  return request.passage.verses
    .map((verse) => `${verse.number}. ${verse.text}`)
    .join('\n').length;
}

export function isPassageTooLong(
  request: ExplanationRequest,
  maxChars: number = DEFAULT_MAX_PASSAGE_CHARS,
): boolean {
  return measurePassageChars(request) > maxChars;
}

export function formatPassageHeader(request: ExplanationRequest): readonly string[] {
  const { passage, source } = request;
  const contextLines: string[] = [
    `Referência: ${passage.referenceLabel}`,
    `Tradução: ${passage.translationName} (${passage.language.toUpperCase()})`,
  ];

  if (source.kind === 'liturgy') {
    contextLines.push(`Contexto: Liturgia Diária — ${source.dayTitle} (${source.date})`);
    contextLines.push(`Leitura: ${source.readingLabel}`);
    if (source.psalmResponse?.trim()) {
      contextLines.push(`Refrão do salmo: ${source.psalmResponse.trim()}`);
    }
  } else {
    contextLines.push(
      passage.scope.kind === 'chapter'
        ? 'Contexto: Leitura da Bíblia (capítulo inteiro)'
        : 'Contexto: Leitura da Bíblia (versículos selecionados)',
    );
  }

  return contextLines;
}

function preparePassageInput(
  request: ExplanationRequest,
  maxChars: number,
  tooLongMessage: string,
): { readonly contextLines: readonly string[]; readonly literalVerses: string; readonly characterCount: number } {
  const literalVerses = request.passage.verses
    .map((verse) => `${verse.number}. ${verse.text}`)
    .join('\n');
  const characterCount = literalVerses.length;

  if (characterCount > maxChars) {
    throw new AppError({
      code: 'UNAVAILABLE',
      message: tooLongMessage,
      retryable: false,
    });
  }

  return {
    contextLines: formatPassageHeader(request),
    literalVerses,
    characterCount,
  };
}

export function buildExplanationPrompt(
  request: ExplanationRequest,
  maxChars: number = DEFAULT_MAX_PASSAGE_CHARS,
): PreparedPrompt {
  const { contextLines, literalVerses, characterCount } = preparePassageInput(
    request,
    maxChars,
    'Este capítulo passa de 12.000 caracteres. Toque nos versículos que deseja estudar e explique em blocos menores.',
  );

  const userPrompt = [
    ...contextLines,
    '',
    'Texto exato da passagem:',
    literalVerses,
    '',
    'Explique exclusivamente o trecho acima em português do Brasil usando as seções "## Em linguagem simples" e "## Como aplicar hoje".',
  ].join('\n');

  const combinedPromptForGemini = `${SYSTEM_PROMPT}\n\n${userPrompt}`;

  return {
    systemPrompt: SYSTEM_PROMPT,
    userPrompt,
    combinedPromptForGemini,
    characterCount,
  };
}

export function buildHistoricalContextPrompt(
  request: ExplanationRequest,
  maxChars: number = DEFAULT_MAX_PASSAGE_CHARS,
): PreparedPrompt {
  const { contextLines, literalVerses, characterCount } = preparePassageInput(
    request,
    maxChars,
    'Este trecho passa de 12.000 caracteres. Para manter a resposta fiel ao texto, volte e selecione menos versículos.',
  );

  const userPrompt = [
    ...contextLines,
    '',
    'Texto exato da passagem:',
    literalVerses,
    '',
    'Apresente o contexto histórico e cultural exclusivamente do trecho acima em português do Brasil, em prosa contínua sem cabeçalhos rígidos, explicando costumes, condições sociais e paralelos relevantes e declarando eventuais incertezas ou datações debatidas.',
  ].join('\n');

  const combinedPromptForGemini = `${HISTORICAL_CONTEXT_SYSTEM_PROMPT}\n\n${userPrompt}`;

  return {
    systemPrompt: HISTORICAL_CONTEXT_SYSTEM_PROMPT,
    userPrompt,
    combinedPromptForGemini,
    characterCount,
  };
}
