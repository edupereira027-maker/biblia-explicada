import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import type {
  AiAuthAdapter,
  AiSessionStore,
  PendingAuthContext,
  UserAiSession,
} from '../../domain/ai';

export interface AiSessionContextValue {
  readonly session: UserAiSession | null;
  readonly isConnected: boolean;
  readonly isStartingLogin: boolean;
  readonly loginError: string | null;
  saveSession(nextSession: UserAiSession): void;
  disconnect(): void;
  connect(context: PendingAuthContext): Promise<void>;
  clearLoginError(): void;
}

const AiSessionContext = createContext<AiSessionContextValue | null>(null);

export interface AiSessionProviderProps {
  readonly sessionStore: AiSessionStore;
  readonly authAdapter: AiAuthAdapter;
  readonly children: ReactNode;
}

export function AiSessionProvider({
  sessionStore,
  authAdapter,
  children,
}: AiSessionProviderProps) {
  const [session, setSession] = useState<UserAiSession | null>(() => sessionStore.load());
  const [isStartingLogin, setIsStartingLogin] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const saveSession = useCallback(
    (nextSession: UserAiSession) => {
      sessionStore.save(nextSession);
      setSession(nextSession);
      setLoginError(null);
    },
    [sessionStore],
  );

  const disconnect = useCallback(() => {
    sessionStore.clear();
    setSession(null);
    setLoginError(null);
  }, [sessionStore]);

  const connect = useCallback(
    async (context: PendingAuthContext) => {
      setIsStartingLogin(true);
      setLoginError(null);
      try {
        await authAdapter.startLogin(context);
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Não foi possível iniciar a conexão. Use o Gemini como alternativa.';
        setLoginError(message);
      } finally {
        setIsStartingLogin(false);
      }
    },
    [authAdapter],
  );

  const clearLoginError = useCallback(() => {
    setLoginError(null);
  }, []);

  const value = useMemo<AiSessionContextValue>(
    () => ({
      session,
      isConnected: session !== null,
      isStartingLogin,
      loginError,
      saveSession,
      disconnect,
      connect,
      clearLoginError,
    }),
    [clearLoginError, connect, disconnect, isStartingLogin, loginError, saveSession, session],
  );

  return <AiSessionContext.Provider value={value}>{children}</AiSessionContext.Provider>;
}

export function useAiSession(): AiSessionContextValue {
  const context = useContext(AiSessionContext);
  if (!context) {
    throw new Error('useAiSession deve ser usado dentro de AiSessionProvider.');
  }
  return context;
}
