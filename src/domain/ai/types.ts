import type { Passage } from '../bible/types';
import type { LiturgicalReadingSlot } from '../liturgy/types';

export type ExplanationSource =
  | { readonly kind: 'bible' }
  | {
      readonly kind: 'liturgy';
      readonly date: string;
      readonly dayTitle: string;
      readonly readingSlot: LiturgicalReadingSlot;
      readonly readingLabel: string;
      readonly psalmResponse?: string;
    };

export type ExplanationMode = 'explanation' | 'historical-context';

export interface ExplanationRequest {
  readonly passage: Passage;
  readonly source: ExplanationSource;
  readonly mode?: ExplanationMode;
}

export type ExplanationSectionKind = 'simple' | 'application' | 'raw';

export interface ExplanationSection {
  readonly kind: ExplanationSectionKind;
  readonly heading: string;
  readonly content: string;
}

export interface Explanation {
  readonly referenceLabel: string;
  readonly sections: readonly ExplanationSection[];
  readonly rawText: string;
  readonly model: string;
  readonly generatedAt: string;
}

export interface PreparedPrompt {
  readonly systemPrompt: string;
  readonly userPrompt: string;
  readonly combinedPromptForGemini: string;
  readonly characterCount: number;
}

export interface UserAiSession {
  readonly version: 1;
  readonly provider: 'openrouter';
  readonly accessToken: string;
  readonly connectedAt: string;
}

export type ReturnPath = '/' | '/liturgia';

export interface PendingAuthContext {
  readonly returnPath: ReturnPath;
  readonly pendingRequest?: ExplanationRequest;
}

export interface PendingPkceState {
  readonly version: 1;
  readonly codeVerifier: string;
  readonly createdAt: string;
  readonly returnPath: ReturnPath;
  readonly pendingRequest?: ExplanationRequest;
}

export type AiStreamEvent =
  | { readonly type: 'delta'; readonly text: string }
  | { readonly type: 'done'; readonly model: string };
