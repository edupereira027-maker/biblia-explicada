export { parseExplanation } from './explanation-parser';
export type { ParseExplanationMeta } from './explanation-parser';
export {
  buildExplanationPrompt,
  buildHistoricalContextPrompt,
  DEFAULT_MAX_PASSAGE_CHARS,
  formatPassageHeader,
  isPassageTooLong,
  measurePassageChars,
} from './prompt-builder';
export type {
  AiAuthAdapter,
  AiCallbackResult,
  AiProvider,
  AiSessionStore,
  GeminiFallbackAdapter,
  GeminiFallbackResult,
} from './ports';
export type {
  AiStreamEvent,
  Explanation,
  ExplanationMode,
  ExplanationRequest,
  ExplanationSection,
  ExplanationSectionKind,
  ExplanationSource,
  PendingAuthContext,
  PendingPkceState,
  PreparedPrompt,
  ReturnPath,
  UserAiSession,
} from './types';
