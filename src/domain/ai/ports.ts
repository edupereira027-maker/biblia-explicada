import type {
  AiStreamEvent,
  ExplanationRequest,
  PendingAuthContext,
  PreparedPrompt,
  ReturnPath,
  UserAiSession,
} from './types';

export interface AiProvider {
  streamExplanation(input: {
    readonly prompt: PreparedPrompt;
    readonly session: UserAiSession;
    readonly model: string;
    readonly signal: AbortSignal;
  }): AsyncIterable<AiStreamEvent>;
}

export interface AiCallbackResult {
  readonly session: UserAiSession;
  readonly returnPath: ReturnPath;
  readonly pendingRequest?: ExplanationRequest;
}

export interface AiAuthAdapter {
  startLogin(context: PendingAuthContext): Promise<void>;
  completeCallback(callbackUrl: URL, signal?: AbortSignal): Promise<AiCallbackResult>;
}

export interface AiSessionStore {
  load(): UserAiSession | null;
  save(session: UserAiSession): void;
  clear(): void;
}

export interface GeminiFallbackResult {
  readonly copied: boolean;
  readonly url: string;
}

export interface GeminiFallbackAdapter {
  copyAndOpen(promptText: string): Promise<GeminiFallbackResult>;
}
