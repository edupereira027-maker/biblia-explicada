import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createBibleApiProvider } from '../adapters/bible-api/bible-api-provider';
import { createGeminiFallbackAdapter } from '../adapters/gemini/gemini-fallback-adapter';
import { createHelloAoProvider } from '../adapters/helloao/helloao-provider';
import { LocalOrdoLiturgyProvider } from '../adapters/liturgy/local-ordo-liturgy-provider';
import { createLocalStorageAdapter } from '../adapters/local-storage/local-storage-adapter';
import { createLocalAiSessionStore } from '../adapters/openrouter/local-ai-session-store';
import { createOpenRouterAiProvider } from '../adapters/openrouter/openrouter-ai-provider';
import { createOpenRouterAuthAdapter } from '../adapters/openrouter/openrouter-auth-adapter';
import { LocalPdBibleProvider } from '../adapters/pd-local/local-pd-bible-provider';
import { OAUTH_CALLBACK_PATH, PKCE_PENDING_KEY } from './config';
import type {
  AiAuthAdapter,
  AiSessionStore,
  ExplanationRequest,
  GeminiFallbackAdapter,
  PendingPkceState,
  ReturnPath,
  UserAiSession,
} from '../domain/ai';
import type { Passage } from '../domain/bible/types';
import type { LiturgicalDay, LiturgicalReading } from '../domain/liturgy/types';
import { isAppError } from '../domain/shared/app-error';
import type { StoragePort } from '../domain/shared';
import { createAiService } from '../features/ai/ai-service';
import type { AiService } from '../features/ai/ai-service';
import { AiSessionProvider, useAiSession } from '../features/ai/AiSessionContext';
import { ExplanationDrawer } from '../features/ai/ExplanationDrawer';
import type { ExplanationDrawerState } from '../features/ai/ExplanationDrawer';
import { createBibleCatalogService } from '../features/bible/bible-catalog-service';
import type { BibleCatalogService } from '../features/bible/bible-catalog-service';
import {
  BibleReaderPage,
  formatHeaderReference,
  formatHeaderTranslation,
} from '../features/bible/BibleReaderPage';
import { createBibleReaderService } from '../features/bible/bible-reader-service';
import type { BibleReaderService } from '../features/bible/bible-reader-service';
import {
  DEFAULT_LITURGY_TRANSLATION_ID,
  LiturgyPage,
} from '../features/liturgy/LiturgyPage';
import { createLiturgyService } from '../features/liturgy/liturgy-service';
import type { LiturgyService } from '../features/liturgy/liturgy-service';
import { PreferencesProvider } from '../features/preferences/PreferencesContext';
import { PreferencesSheet } from '../features/preferences/PreferencesSheet';
import { AppShell } from '../shared/ui/AppShell';
import type { ShellOverlay } from '../shared/ui/AppShell';
import type { AppTab } from '../shared/ui/BottomNav';

function resolveInitialTab(): AppTab {
  if (typeof window !== 'undefined' && window.location.pathname.startsWith('/liturgia')) {
    return 'liturgy';
  }
  return 'bible';
}

function peekPendingPkce(): {
  returnPath: ReturnPath;
  pendingRequest?: ExplanationRequest;
} {
  try {
    const raw = globalThis.sessionStorage?.getItem(PKCE_PENDING_KEY);
    if (!raw) {
      return { returnPath: '/' };
    }
    const parsed = JSON.parse(raw) as Partial<PendingPkceState>;
    return {
      returnPath: parsed.returnPath === '/liturgia' ? '/liturgia' : '/',
      pendingRequest: parsed.pendingRequest,
    };
  } catch {
    return { returnPath: '/' };
  }
}

export interface AppProps {
  readonly readerService?: BibleReaderService;
  readonly catalogService?: BibleCatalogService;
  readonly liturgyService?: LiturgyService;
  readonly storage?: StoragePort;
  readonly aiService?: AiService;
  readonly aiSessionStore?: AiSessionStore;
  readonly aiAuthAdapter?: AiAuthAdapter;
  readonly geminiFallback?: GeminiFallbackAdapter;
}

interface AppContentProps {
  readonly readerService: BibleReaderService;
  readonly catalogService: BibleCatalogService;
  readonly liturgyService: LiturgyService;
  readonly aiService: AiService;
  readonly aiAuthAdapter: AiAuthAdapter;
  readonly geminiFallback: GeminiFallbackAdapter;
}

function AppContent({
  readerService,
  catalogService,
  liturgyService,
  aiService,
  aiAuthAdapter,
  geminiFallback,
}: AppContentProps) {
  const {
    session,
    isConnected,
    isStartingLogin,
    loginError,
    saveSession,
    disconnect,
    connect,
    clearLoginError,
  } = useAiSession();

  const initialTarget = useMemo(() => readerService.getInitialTarget(), [readerService]);
  const [activeTab, setActiveTab] = useState<AppTab>(resolveInitialTab);
  const [activeOverlay, setActiveOverlay] = useState<ShellOverlay>('none');
  const [headerRef, setHeaderRef] = useState(() => formatHeaderReference(initialTarget));
  const [headerTranslation, setHeaderTranslation] = useState(() =>
    formatHeaderTranslation(initialTarget, undefined, catalogService.getSeedTranslations()),
  );
  const [activeRequest, setActiveRequest] = useState<ExplanationRequest | null>(null);
  const [drawerState, setDrawerState] = useState<ExplanationDrawerState | null>(null);
  const [callbackErrorMessage, setCallbackErrorMessage] = useState<string | null>(null);

  const streamAbortRef = useRef<AbortController | null>(null);
  const callbackHandledRef = useRef(false);

  const abortActiveStream = useCallback(() => {
    if (streamAbortRef.current) {
      streamAbortRef.current.abort();
      streamAbortRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      abortActiveStream();
    };
  }, [abortActiveStream]);

  const startExplanation = useCallback(
    (request: ExplanationRequest, sessionOverride?: UserAiSession | null) => {
      abortActiveStream();
      setActiveRequest(request);
      setActiveOverlay('ai-explanation');
      setCallbackErrorMessage(null);

      let prompt;
      try {
        prompt = aiService.preparePrompt(request);
      } catch (error) {
        const message = isAppError(error)
          ? error.message
          : 'Este capítulo passa de 12.000 caracteres. Toque nos versículos que deseja estudar e explique em blocos menores.';
        setDrawerState({ status: 'too-long', message });
        return;
      }

      const activeSession = sessionOverride === undefined ? session : sessionOverride;
      if (!activeSession) {
        setDrawerState({ status: 'disconnected', prompt });
        return;
      }

      const controller = new AbortController();
      streamAbortRef.current = controller;
      setDrawerState({ status: 'connecting', prompt });

      aiService
        .streamExplanation({
          request,
          prompt,
          session: activeSession,
          signal: controller.signal,
          callbacks: {
            onDelta: (_text, explanation) => {
              if (!controller.signal.aborted) {
                setDrawerState({ status: 'streaming', prompt, explanation });
              }
            },
            onComplete: (explanation) => {
              if (!controller.signal.aborted) {
                streamAbortRef.current = null;
                setDrawerState({ status: 'complete', prompt, explanation });
              }
            },
          },
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) {
            return;
          }
          streamAbortRef.current = null;
          if (isAppError(error)) {
            if (error.code === 'AUTH_EXPIRED') {
              disconnect();
            }
            setDrawerState({
              status: 'error',
              code: error.code,
              message: error.message,
              prompt,
            });
            return;
          }
          setDrawerState({
            status: 'error',
            code: 'NETWORK',
            message:
              'Não foi possível concluir a explicação agora. Você pode abrir o trecho direto no Gemini.',
            prompt,
          });
        });
    },
    [abortActiveStream, aiService, disconnect, session],
  );

  useEffect(() => {
    if (callbackHandledRef.current || typeof window === 'undefined') {
      return;
    }
    if (!window.location.pathname.startsWith(OAUTH_CALLBACK_PATH)) {
      return;
    }
    callbackHandledRef.current = true;

    const callbackUrl = new URL(window.location.href);
    const peeked = peekPendingPkce();

    aiAuthAdapter
      .completeCallback(callbackUrl)
      .then((result) => {
        saveSession(result.session);
        const nextTab: AppTab = result.returnPath === '/liturgia' ? 'liturgy' : 'bible';
        setActiveTab(nextTab);
        window.history?.replaceState?.(null, '', result.returnPath);
        if (result.pendingRequest) {
          startExplanation(result.pendingRequest, result.session);
        }
      })
      .catch((error: unknown) => {
        const message = isAppError(error)
          ? error.message
          : 'Não foi possível concluir a conexão com sua conta gratuita. Você pode usar o Gemini agora mesmo.';
        const nextTab: AppTab = peeked.returnPath === '/liturgia' ? 'liturgy' : 'bible';
        setActiveTab(nextTab);
        window.history?.replaceState?.(null, '', peeked.returnPath);

        if (peeked.pendingRequest) {
          setActiveRequest(peeked.pendingRequest);
          setActiveOverlay('ai-explanation');
          try {
            const prompt = aiService.preparePrompt(peeked.pendingRequest);
            setDrawerState({
              status: 'error',
              code: isAppError(error) ? error.code : 'AUTH_EXPIRED',
              message,
              prompt,
            });
          } catch (promptError) {
            setDrawerState({
              status: 'too-long',
              message: isAppError(promptError) ? promptError.message : message,
            });
          }
        } else {
          setCallbackErrorMessage(message);
        }
      });
  }, [aiAuthAdapter, aiService, saveSession, startExplanation]);

  const handleHeaderUpdate = useCallback((referenceLabel: string, translationLabel: string) => {
    setHeaderRef(referenceLabel);
    setHeaderTranslation(translationLabel);
  }, []);

  const handleSelectTab = useCallback(
    (tab: AppTab) => {
      abortActiveStream();
      setActiveTab(tab);
      setActiveOverlay('none');
      setActiveRequest(null);
      setDrawerState(null);
      if (typeof window !== 'undefined' && window.history?.replaceState) {
        const nextPath = tab === 'liturgy' ? '/liturgia' : '/';
        window.history.replaceState(null, '', nextPath);
      }
    },
    [abortActiveStream],
  );

  const handleOpenReference = useCallback(() => {
    abortActiveStream();
    setActiveOverlay((current) => (current === 'reference' ? 'none' : 'reference'));
  }, [abortActiveStream]);

  const handleOpenTranslations = useCallback(() => {
    abortActiveStream();
    setActiveOverlay((current) => (current === 'translation' ? 'none' : 'translation'));
  }, [abortActiveStream]);

  const handleOpenPreferences = useCallback(() => {
    abortActiveStream();
    clearLoginError();
    setActiveOverlay((current) => (current === 'preferences' ? 'none' : 'preferences'));
  }, [abortActiveStream, clearLoginError]);

  const handleCloseOverlay = useCallback(() => {
    abortActiveStream();
    setActiveOverlay('none');
    setDrawerState(null);
    setActiveRequest(null);
  }, [abortActiveStream]);

  const handleBibleContextChange = useCallback(() => {
    abortActiveStream();
    setActiveOverlay((current) => (current === 'ai-explanation' ? 'none' : current));
    setDrawerState(null);
    setActiveRequest(null);
  }, [abortActiveStream]);

  const handleExplainBiblePassage = useCallback(
    (passage: Passage) => {
      startExplanation({
        passage,
        source: { kind: 'bible' },
      });
    },
    [startExplanation],
  );

  const handleExplainLiturgyReading = useCallback(
    (reading: LiturgicalReading, day: LiturgicalDay) => {
      startExplanation({
        passage: reading.passage,
        source: {
          kind: 'liturgy',
          date: day.date,
          dayTitle: day.title,
          readingSlot: reading.slot,
          readingLabel: reading.label,
          psalmResponse: reading.psalmResponse,
        },
      });
    },
    [startExplanation],
  );

  const handleConnectFromDrawer = useCallback(() => {
    const returnPath: ReturnPath = activeTab === 'liturgy' ? '/liturgia' : '/';
    void connect({
      returnPath,
      pendingRequest: activeRequest ?? undefined,
    });
  }, [activeRequest, activeTab, connect]);

  const handleConnectFromPrefs = useCallback(() => {
    const returnPath: ReturnPath = activeTab === 'liturgy' ? '/liturgia' : '/';
    void connect({ returnPath });
  }, [activeTab, connect]);

  const handleRetryExplanation = useCallback(() => {
    if (activeRequest) {
      startExplanation(activeRequest);
    }
  }, [activeRequest, startExplanation]);

  return (
    <AppShell
      activeTab={activeTab}
      onSelectTab={handleSelectTab}
      referenceLabel={headerRef}
      translationLabel={headerTranslation}
      activeOverlay={activeOverlay}
      onOpenReference={activeTab === 'bible' ? handleOpenReference : undefined}
      onOpenTranslations={activeTab === 'bible' ? handleOpenTranslations : undefined}
      onOpenPreferences={handleOpenPreferences}
    >
      {callbackErrorMessage ? (
        <div
          role="alert"
          className="mb-4 flex items-center justify-between gap-2 rounded-[12px] border border-[var(--border-hairline)] bg-[var(--surface-raised)] px-3.5 py-2.5 text-[13.5px] text-[var(--reading-fg)]"
        >
          <span>{callbackErrorMessage}</span>
          <button
            type="button"
            onClick={() => setCallbackErrorMessage(null)}
            aria-label="Fechar aviso"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[10px] border border-[var(--border-hairline)] bg-transparent text-[16px] font-bold text-[var(--reading-fg)]"
          >
            ×
          </button>
        </div>
      ) : null}

      {activeTab === 'bible' ? (
        <BibleReaderPage
          service={readerService}
          catalogService={catalogService}
          activeOverlay={activeOverlay}
          onOpenTranslations={handleOpenTranslations}
          onCloseOverlay={handleCloseOverlay}
          onHeaderUpdate={handleHeaderUpdate}
          onExplainPassage={handleExplainBiblePassage}
          onContextChange={handleBibleContextChange}
        />
      ) : (
        <LiturgyPage
          service={liturgyService}
          translationId={DEFAULT_LITURGY_TRANSLATION_ID}
          language="pt"
          activeOverlay={activeOverlay}
          onExplainReading={handleExplainLiturgyReading}
        />
      )}

      {activeOverlay === 'preferences' ? (
        <PreferencesSheet
          onClose={handleCloseOverlay}
          aiConnected={isConnected}
          isStartingAiLogin={isStartingLogin}
          aiLoginError={loginError}
          onConnectAi={handleConnectFromPrefs}
          onDisconnectAi={disconnect}
        />
      ) : null}

      {activeOverlay === 'ai-explanation' && activeRequest && drawerState ? (
        <ExplanationDrawer
          request={activeRequest}
          state={drawerState}
          geminiFallback={geminiFallback}
          isStartingLogin={isStartingLogin}
          onClose={handleCloseOverlay}
          onConnect={handleConnectFromDrawer}
          onRetry={handleRetryExplanation}
        />
      ) : null}
    </AppShell>
  );
}

export function App({
  readerService: injectedService,
  catalogService: injectedCatalogService,
  liturgyService: injectedLiturgyService,
  storage: injectedStorage,
  aiService: injectedAiService,
  aiSessionStore: injectedAiSessionStore,
  aiAuthAdapter: injectedAiAuthAdapter,
  geminiFallback: injectedGeminiFallback,
}: AppProps = {}) {
  const defaultStorage = useMemo(
    () => injectedStorage ?? createLocalStorageAdapter(),
    [injectedStorage],
  );

  const defaultProviders = useMemo(
    () => ({
      'bible-api': createBibleApiProvider(),
      helloao: createHelloAoProvider(),
    }),
    [],
  );

  const defaultService = useMemo(() => {
    if (injectedService) {
      return injectedService;
    }
    return createBibleReaderService({
      storage: defaultStorage,
      providers: defaultProviders,
    });
  }, [defaultProviders, defaultStorage, injectedService]);

  const defaultCatalogService = useMemo(() => {
    if (injectedCatalogService) {
      return injectedCatalogService;
    }
    return createBibleCatalogService({
      providers: defaultProviders,
    });
  }, [defaultProviders, injectedCatalogService]);

  const defaultLiturgyService = useMemo(() => {
    if (injectedLiturgyService) {
      return injectedLiturgyService;
    }
    return createLiturgyService({
      liturgyProvider: new LocalOrdoLiturgyProvider(),
      bibleProviders: defaultProviders,
      localPdProvider: new LocalPdBibleProvider(),
    });
  }, [defaultProviders, injectedLiturgyService]);

  const defaultAiSessionStore = useMemo(
    () => injectedAiSessionStore ?? createLocalAiSessionStore(defaultStorage),
    [defaultStorage, injectedAiSessionStore],
  );

  const defaultAiAuthAdapter = useMemo(
    () => injectedAiAuthAdapter ?? createOpenRouterAuthAdapter(),
    [injectedAiAuthAdapter],
  );

  const defaultAiService = useMemo(
    () =>
      injectedAiService ??
      createAiService({
        provider: createOpenRouterAiProvider(),
      }),
    [injectedAiService],
  );

  const defaultGeminiFallback = useMemo(
    () => injectedGeminiFallback ?? createGeminiFallbackAdapter(),
    [injectedGeminiFallback],
  );

  return (
    <PreferencesProvider storage={defaultStorage}>
      <AiSessionProvider
        sessionStore={defaultAiSessionStore}
        authAdapter={defaultAiAuthAdapter}
      >
        <AppContent
          readerService={defaultService}
          catalogService={defaultCatalogService}
          liturgyService={defaultLiturgyService}
          aiService={defaultAiService}
          aiAuthAdapter={defaultAiAuthAdapter}
          geminiFallback={defaultGeminiFallback}
        />
      </AiSessionProvider>
    </PreferencesProvider>
  );
}
