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

export function buildExplanationPrompt(
  request: ExplanationRequest,
  maxChars: number = DEFAULT_MAX_PASSAGE_CHARS,
): PreparedPrompt {
  const { passage, source } = request;
  const literalVerses = passage.verses
    .map((verse) => `${verse.number}. ${verse.text}`)
    .join('\n');
  const characterCount = literalVerses.length;

  if (characterCount > maxChars) {
    throw new AppError({
      code: 'UNAVAILABLE',
      message:
        'Este capítulo passa de 12.000 caracteres. Toque nos versículos que deseja estudar e explique em blocos menores.',
      retryable: false,
    });
  }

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
