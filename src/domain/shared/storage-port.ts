import type { TranslationId, UsfmBookId } from '../bible/types';

export const STORAGE_NAMESPACE = 'biblia_explicada:v1:' as const;
export const LAST_READING_KEY = 'last-reading' as const;
export const ACTIVE_TRANSLATION_KEY = 'active-translation' as const;
export const NTLH_PROMOTED_KEY = 'ntlh-promoted' as const;
export const PREFERENCES_KEY = 'preferences' as const;
export const AI_SESSION_KEY = 'ai-session' as const;

export interface LastReadingRecord {
  readonly version: 1;
  readonly translationId: TranslationId;
  readonly bookId: UsfmBookId;
  readonly chapter: number;
  readonly updatedAt: string;
}

export interface StoragePort {
  get<T>(key: string): T | null;
  set<T>(key: string, value: T): void;
  remove(key: string): void;
  readonly isMemoryFallback: boolean;
}
