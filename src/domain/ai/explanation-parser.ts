import type { Explanation, ExplanationSection } from './types';

export interface ParseExplanationMeta {
  readonly referenceLabel: string;
  readonly model: string;
  readonly generatedAt?: string;
}

const SIMPLE_HEADING_PATTERN =
  /^\s{0,3}(?:#{1,6}\s*|\*\*|__)?\s*em\s+linguagem\s+simples\s*:?\s*(?:\*\*|__)?\s*:?\s*$/i;
const APPLICATION_HEADING_PATTERN =
  /^\s{0,3}(?:#{1,6}\s*|\*\*|__)?\s*como\s+aplicar\s+hoje\s*:?\s*(?:\*\*|__)?\s*:?\s*$/i;

function classifyHeadingLine(
  line: string,
): { kind: 'simple' | 'application'; heading: string } | null {
  if (SIMPLE_HEADING_PATTERN.test(line)) {
    return { kind: 'simple', heading: 'Em linguagem simples' };
  }
  if (APPLICATION_HEADING_PATTERN.test(line)) {
    return { kind: 'application', heading: 'Como aplicar hoje' };
  }
  return null;
}

export function parseExplanation(
  rawText: string,
  meta: ParseExplanationMeta,
): Explanation {
  const safeRaw = typeof rawText === 'string' ? rawText : '';
  const generatedAt = meta.generatedAt ?? new Date().toISOString();
  const lines = safeRaw.split(/\r?\n/);

  const sections: ExplanationSection[] = [];
  const preambleLines: string[] = [];
  let current: { kind: 'simple' | 'application'; heading: string; lines: string[] } | null = null;
  let foundAnyHeading = false;

  const flushCurrent = () => {
    if (!current) {
      return;
    }
    const content = current.lines.join('\n').trim();
    if (content.length > 0) {
      sections.push({
        kind: current.kind,
        heading: current.heading,
        content,
      });
    }
    current = null;
  };

  for (const line of lines) {
    const matched = classifyHeadingLine(line);
    if (matched) {
      foundAnyHeading = true;
      flushCurrent();
      current = { kind: matched.kind, heading: matched.heading, lines: [] };
      continue;
    }
    if (current) {
      current.lines.push(line);
    } else {
      preambleLines.push(line);
    }
  }
  flushCurrent();

  if (!foundAnyHeading || sections.length === 0) {
    const trimmed = safeRaw.trim();
    return {
      referenceLabel: meta.referenceLabel,
      sections: trimmed
        ? [
            {
              kind: 'raw',
              heading: '',
              content: trimmed,
            },
          ]
        : [],
      rawText: safeRaw,
      model: meta.model,
      generatedAt,
    };
  }

  const preamble = preambleLines.join('\n').trim();
  const finalSections: ExplanationSection[] = preamble
    ? [{ kind: 'raw', heading: '', content: preamble }, ...sections]
    : sections;

  return {
    referenceLabel: meta.referenceLabel,
    sections: finalSections,
    rawText: safeRaw,
    model: meta.model,
    generatedAt,
  };
}
