import type { AiSessionStore, UserAiSession } from '../../domain/ai';
import { AI_SESSION_KEY } from '../../domain/shared/storage-port';
import type { StoragePort } from '../../domain/shared/storage-port';

function isValidUserAiSession(value: unknown): value is UserAiSession {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    candidate.version === 1 &&
    candidate.provider === 'openrouter' &&
    typeof candidate.accessToken === 'string' &&
    candidate.accessToken.trim().length > 0 &&
    typeof candidate.connectedAt === 'string' &&
    candidate.connectedAt.trim().length > 0
  );
}

export function createLocalAiSessionStore(storage: StoragePort): AiSessionStore {
  return {
    load(): UserAiSession | null {
      const raw = storage.get<unknown>(AI_SESSION_KEY);
      if (raw === null) {
        return null;
      }
      if (!isValidUserAiSession(raw)) {
        storage.remove(AI_SESSION_KEY);
        return null;
      }
      return raw;
    },

    save(session: UserAiSession): void {
      storage.set<UserAiSession>(AI_SESSION_KEY, session);
    },

    clear(): void {
      storage.remove(AI_SESSION_KEY);
    },
  };
}
