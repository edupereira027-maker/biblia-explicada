import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createApiBibleProvider } from '../adapters/api-bible/api-bible-provider';
import { createBibleApiProvider } from '../adapters/bible-api/bible-api-provider';
import { createGeminiFallbackAdapter } from '../adapters/gemini/gemini-fallback-adapter';
import { createHelloAoProvider } from '../adapters/helloao/helloao-provider';
import { LocalOrdoLiturgyProvider } from '../adapters/liturgy/local-ordo-liturgy-provider';
import { createLocalStorageAdapter } from '../adapters/local-storage/local-storage-adapter';
import { createLocalAiSessionStore } from '../adapters/openrouter/local-ai-session-store';
import { createOpenRouterAiProvider } from '../adapters/openrouter/openrouter-ai-provider';
import { createOpenRouterAuthAdapter } from '../adapters/openrouter/openrouter-auth-adapter';
import { LocalPdBibleProvider } from '../adapters/pd-local/local-pd-bible-provider';
import { isLegacyTranslationsEnabled, OAUTH_CALLBACK_PATH, PKCE_PENDING_KEY } from './config';
import type {
  AiAuthAdapter,
  AiSessionStore,
  ExplanationMode,
  ExplanationRequest,
  GeminiFallbackAdapter,
  PendingPkceState,
  ReturnPath,
  UserAiSession,
} from '../domain/ai';
import type { BibleLanguage, Passage, Translation, TranslationId } from '../domain/bible/types';
import { parseTranslationId } from '../domain/bible/helpers';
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
import {
  createBibleReaderService,
  DEFAULT_FALLBACK_TRANSLATION_ID,
  DEFAULT_NTLH_TRANSLATION_ID,
  markNtlhPromoted,
  readActiveTranslation,
  reconcileActiveTranslationWithCatalog,
  saveActiveTranslation,
} from '../features/bible/bible-reader-service';
import type { BibleReaderService } from '../features/bible/bible-reader-service';
import { ChapterSkeleton } from '../features/bible/ChapterSkeleton';
import { TranslationSheet } from '../features/bible/TranslationSheet';
import { LiturgyPage } from '../features/liturgy/LiturgyPage';
import { LiturgySkeleton } from '../features/liturgy/LiturgySkeleton';
import { createLiturgyService } from '../features/liturgy/liturgy-service';
import type { LiturgyService } from '../features/liturgy/liturgy-service';
import { PreferencesProvider } from '../features/preferences/PreferencesContext';
import { PreferencesSheet } from '../features/preferences/PreferencesSheet';
import { AppShell } from '../shared/ui/AppShell';
import type { ShellOverlay } from '../shared/ui/AppShell';
import type { AppTab } from '../shared/ui/BottomNav';

type TabPanelState = ExplanationDrawerState | { readonly status: 'idle' };

const INITIAL_TAB_STATES: Record<ExplanationMode, TabPanelState> = {
  explanation: { status: 'idle' },
  'historical-context': { status: 'idle' },
};

function isSamePassageAndSource(
  a: ExplanationRequest | null,
  b: ExplanationRequest,
): boolean {
  if (!a) {
    return false;
  }
  if (
    a.passage.translationId !== b.passage.translationId ||
    a.passage.referenceLabel !== b.passage.referenceLabel ||
    a.source.kind !== b.source.kind
  ) {
    return false;
  }
  if (a.source.kind === 'liturgy' && b.source.kind === 'liturgy') {
    return (
      a.source.date === b.source.date &&
      a.source.readingSlot === b.source.readingSlot
    );
  }
  return true;
}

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
  readonly enableLegacyTranslations?: boolean;
}

function inferLanguageFromTranslationId(translationId: TranslationId): BibleLanguage {
  try {
    const { rawId } = parseTranslationId(translationId);
    const lower = rawId.toLowerCase();
    if (lower.startsWith('spa') || lower === 'rv1909' || lower === 'bes' || lower === 'pddpt' || lower === 'vbl') {
      return 'es';
    }
    if (
      lower.startsWith('eng') ||
      lower === 'web' ||
      lower === 'kjv' ||
      lower === 'bsb' ||
      lower === 'asv' ||
      lower === 'bbe' ||
      lower === 'darby' ||
      lower === 'dra' ||
      lower === 'oeb-cw' ||
      lower === 'oeb-us' ||
      lower === 'webbe'
    ) {
      return 'en';
    }
  } catch {
    // Fallback to pt.
  }
  return 'pt';
}

interface AppContentProps {
  readonly storage: StoragePort;
  readonly readerService: BibleReaderService;
  readonly catalogService: BibleCatalogService;
  readonly liturgyService: LiturgyService;
  readonly aiService: AiService;
  readonly aiAuthAdapter: AiAuthAdapter;
  readonly geminiFallback: GeminiFallbackAdapter;
  readonly enableLegacyTranslations: boolean;
}

function AppContent({
  storage,
  readerService,
  catalogService,
  liturgyService,
  aiService,
  aiAuthAdapter,
  geminiFallback,
  enableLegacyTranslations,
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
  const initialActiveTranslationId = useMemo(
    () => readActiveTranslation(storage) ?? initialTarget.translationId,
    [initialTarget.translationId, storage],
  );
  const [activeTab, setActiveTab] = useState<AppTab>(resolveInitialTab);
  const [activeOverlay, setActiveOverlay] = useState<ShellOverlay>('none');
  const [translations, setTranslations] = useState<readonly Translation[]>(() =>
    catalogService.getSeedTranslations(),
  );
  const [activeTranslationId, setActiveTranslationId] = useState<TranslationId>(
    initialActiveTranslationId,
  );
  const [catalogSettled, setCatalogSettled] = useState<boolean>(
    () => !initialActiveTranslationId.startsWith('api-bible:'),
  );
  const [headerRef, setHeaderRef] = useState(() => formatHeaderReference(initialTarget));
  const [headerTranslationOverride, setHeaderTranslationOverride] = useState<string | null>(null);
  const [activeRequest, setActiveRequest] = useState<ExplanationRequest | null>(null);
  const [drawerTab, setDrawerTab] = useState<ExplanationMode>('explanation');
  const [tabStates, setTabStates] =
    useState<Record<ExplanationMode, TabPanelState>>(INITIAL_TAB_STATES);
  const [callbackErrorMessage, setCallbackErrorMessage] = useState<string | null>(null);

  const streamAbortRef = useRef<AbortController | null>(null);
  const callbackHandledRef = useRef(false);
  const activeTranslationIdRef = useRef<TranslationId>(activeTranslationId);

  useEffect(() => {
    activeTranslationIdRef.current = activeTranslationId;
  }, [activeTranslationId]);

  useEffect(() => {
    const controller = new AbortController();
    catalogService
      .loadCatalog(controller.signal)
      .then((merged) => {
        if (controller.signal.aborted) {
          return;
        }
        setTranslations(merged);
        const reconciled = reconcileActiveTranslationWithCatalog(
          storage,
          activeTranslationIdRef.current,
          merged,
          { allowLegacyTranslations: enableLegacyTranslations },
        );
        if (reconciled.translationId !== activeTranslationIdRef.current) {
          activeTranslationIdRef.current = reconciled.translationId;
          setActiveTranslationId(reconciled.translationId);
          setHeaderTranslationOverride(null);
        }
      })
      .catch(() => {
        if (controller.signal.aborted) {
          return;
        }
        if (activeTranslationIdRef.current.startsWith('api-bible:')) {
          saveActiveTranslation(storage, DEFAULT_FALLBACK_TRANSLATION_ID);
          activeTranslationIdRef.current = DEFAULT_FALLBACK_TRANSLATION_ID;
          setActiveTranslationId(DEFAULT_FALLBACK_TRANSLATION_ID);
          setHeaderTranslationOverride(null);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setCatalogSettled(true);
        }
      });
    return () => {
      controller.abort();
    };
  }, [catalogService, enableLegacyTranslations, storage]);

  const activeTranslation = useMemo(
    () => translations.find((item) => item.id === activeTranslationId) ?? null,
    [activeTranslationId, translations],
  );

  const activeLanguage: BibleLanguage =
    activeTranslation?.language ?? inferLanguageFromTranslationId(activeTranslationId);

  const defaultFullPtTranslationId: TranslationId = useMemo(
    () =>
      translations.some((item) => item.id === DEFAULT_NTLH_TRANSLATION_ID)
        ? DEFAULT_NTLH_TRANSLATION_ID
        : DEFAULT_FALLBACK_TRANSLATION_ID,
    [translations],
  );

  const computedHeaderTranslation = useMemo(
    () =>
      formatHeaderTranslation(
        {
          translationId: activeTranslationId,
          bookId: initialTarget.bookId,
          chapter: initialTarget.chapter,
        },
        activeLanguage,
        translations,
      ),
    [
      activeLanguage,
      activeTranslationId,
      initialTarget.bookId,
      initialTarget.chapter,
      translations,
    ],
  );

  const headerTranslation =
    activeTab === 'bible' && headerTranslationOverride
      ? headerTranslationOverride
      : computedHeaderTranslation;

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

  const startModeRequest = useCallback(
    (
      request: ExplanationRequest,
      mode: ExplanationMode,
      sessionOverride?: UserAiSession | null,
    ) => {
      abortActiveStream();
      const modeRequest: ExplanationRequest = { ...request, mode };

      let prompt;
      try {
        prompt = aiService.preparePrompt(modeRequest);
      } catch (error) {
        const message = isAppError(error)
          ? error.message
          : 'Este capítulo passa de 12.000 caracteres. Toque nos versículos que deseja estudar e explique em blocos menores.';
        setTabStates((prev) => ({
          ...prev,
          [mode]: { status: 'too-long', message },
        }));
        return;
      }

      const activeSession = sessionOverride === undefined ? session : sessionOverride;
      if (!activeSession) {
        setTabStates((prev) => ({
          ...prev,
          [mode]: { status: 'disconnected', prompt },
        }));
        return;
      }

      const controller = new AbortController();
      streamAbortRef.current = controller;
      setTabStates((prev) => ({
        ...prev,
        [mode]: { status: 'connecting', prompt },
      }));

      aiService
        .streamExplanation({
          request: modeRequest,
          prompt,
          session: activeSession,
          signal: controller.signal,
          callbacks: {
            onDelta: (_text, explanation) => {
              if (!controller.signal.aborted) {
                setTabStates((prev) => ({
                  ...prev,
                  [mode]: { status: 'streaming', prompt, explanation },
                }));
              }
            },
            onComplete: (explanation) => {
              if (!controller.signal.aborted) {
                streamAbortRef.current = null;
                setTabStates((prev) => ({
                  ...prev,
                  [mode]: { status: 'complete', prompt, explanation },
                }));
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
            setTabStates((prev) => ({
              ...prev,
              [mode]: {
                status: 'error',
                code: error.code,
                message: error.message,
                prompt,
              },
            }));
            return;
          }
          setTabStates((prev) => ({
            ...prev,
            [mode]: {
              status: 'error',
              code: 'NETWORK',
              message:
                'Não foi possível concluir a explicação agora. Você pode abrir o trecho direto no Gemini.',
              prompt,
            },
          }));
        });
    },
    [abortActiveStream, aiService, disconnect, session],
  );

  const startExplanation = useCallback(
    (request: ExplanationRequest, sessionOverride?: UserAiSession | null) => {
      const mode: ExplanationMode = request.mode ?? 'explanation';
      if (!isSamePassageAndSource(activeRequest, request)) {
        setTabStates(INITIAL_TAB_STATES);
      }
      setActiveRequest({ ...request, mode });
      setDrawerTab(mode);
      setActiveOverlay('ai-explanation');
      setCallbackErrorMessage(null);
      startModeRequest(request, mode, sessionOverride);
    },
    [activeRequest, startModeRequest],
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
          const mode: ExplanationMode = peeked.pendingRequest.mode ?? 'explanation';
          const modeRequest: ExplanationRequest = { ...peeked.pendingRequest, mode };
          setActiveRequest(modeRequest);
          setDrawerTab(mode);
          setActiveOverlay('ai-explanation');
          try {
            const prompt = aiService.preparePrompt(modeRequest);
            setTabStates({
              ...INITIAL_TAB_STATES,
              [mode]: {
                status: 'error',
                code: isAppError(error) ? error.code : 'AUTH_EXPIRED',
                message,
                prompt,
              },
            });
          } catch (promptError) {
            setTabStates({
              ...INITIAL_TAB_STATES,
              [mode]: {
                status: 'too-long',
                message: isAppError(promptError) ? promptError.message : message,
              },
            });
          }
        } else {
          setCallbackErrorMessage(message);
        }
      });
  }, [aiAuthAdapter, aiService, saveSession, startExplanation]);

  const handleHeaderUpdate = useCallback((referenceLabel: string, translationLabel: string) => {
    setHeaderRef(referenceLabel);
    setHeaderTranslationOverride(translationLabel);
  }, []);

  const handleSelectTranslation = useCallback(
    (translation: Translation) => {
      abortActiveStream();
      setActiveOverlay('none');
      setHeaderTranslationOverride(null);
      saveActiveTranslation(storage, translation.id);
      if (translations.some((item) => item.id === DEFAULT_NTLH_TRANSLATION_ID)) {
        markNtlhPromoted(storage);
      }
      activeTranslationIdRef.current = translation.id;
      setActiveTranslationId(translation.id);
    },
    [abortActiveStream, storage, translations],
  );

  const handleSelectTab = useCallback(
    (tab: AppTab) => {
      abortActiveStream();
      setActiveTab(tab);
      setActiveOverlay('none');
      setActiveRequest(null);
      setDrawerTab('explanation');
      setTabStates(INITIAL_TAB_STATES);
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
    setTabStates(INITIAL_TAB_STATES);
    setDrawerTab('explanation');
    setActiveRequest(null);
  }, [abortActiveStream]);

  const handlePassageContextChange = useCallback(() => {
    abortActiveStream();
    setActiveOverlay((current) => (current === 'ai-explanation' ? 'none' : current));
    setTabStates(INITIAL_TAB_STATES);
    setDrawerTab('explanation');
    setActiveRequest(null);
  }, [abortActiveStream]);

  const handleExplainBiblePassage = useCallback(
    (passage: Passage, mode: ExplanationMode = 'explanation') => {
      startExplanation({
        passage,
        source: { kind: 'bible' },
        mode,
      });
    },
    [startExplanation],
  );

  const handleExplainLiturgyReading = useCallback(
    (
      reading: LiturgicalReading,
      day: LiturgicalDay,
      mode: ExplanationMode = 'explanation',
    ) => {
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
        mode,
      });
    },
    [startExplanation],
  );

  const handleConnectFromDrawer = useCallback(() => {
    const returnPath: ReturnPath = activeTab === 'liturgy' ? '/liturgia' : '/';
    void connect({
      returnPath,
      pendingRequest: activeRequest ? { ...activeRequest, mode: drawerTab } : undefined,
    });
  }, [activeRequest, activeTab, connect, drawerTab]);

  const handleConnectFromPrefs = useCallback(() => {
    const returnPath: ReturnPath = activeTab === 'liturgy' ? '/liturgia' : '/';
    void connect({ returnPath });
  }, [activeTab, connect]);

  const handleRetryExplanation = useCallback(() => {
    if (activeRequest) {
      startModeRequest(activeRequest, drawerTab);
    }
  }, [activeRequest, drawerTab, startModeRequest]);

  const handleSwitchDrawerTab = useCallback(
    (nextTab: ExplanationMode) => {
      if (nextTab === drawerTab || !activeRequest) {
        return;
      }
      abortActiveStream();
      setTabStates((prev) => {
        const currentTabState = prev[drawerTab];
        if (
          currentTabState.status === 'connecting' ||
          currentTabState.status === 'streaming'
        ) {
          return { ...prev, [drawerTab]: { status: 'idle' } };
        }
        return prev;
      });
      setDrawerTab(nextTab);
      setActiveRequest((prev) => (prev ? { ...prev, mode: nextTab } : prev));
      if (tabStates[nextTab].status === 'idle') {
        startModeRequest(activeRequest, nextTab);
      }
    },
    [abortActiveStream, activeRequest, drawerTab, startModeRequest, tabStates],
  );

  const currentDrawerState = tabStates[drawerTab];

  return (
    <AppShell
      activeTab={activeTab}
      onSelectTab={handleSelectTab}
      referenceLabel={headerRef}
      translationLabel={headerTranslation}
      activeOverlay={activeOverlay}
      onOpenReference={activeTab === 'bible' ? handleOpenReference : undefined}
      onOpenTranslations={handleOpenTranslations}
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

      {!catalogSettled ? (
        activeTab === 'bible' ? (
          <ChapterSkeleton />
        ) : (
          <LiturgySkeleton />
        )
      ) : activeTab === 'bible' ? (
        <BibleReaderPage
          service={readerService}
          catalogService={catalogService}
          activeTranslationId={activeTranslationId}
          translations={translations}
          activeOverlay={activeOverlay}
          onOpenTranslations={handleOpenTranslations}
          onCloseOverlay={handleCloseOverlay}
          onHeaderUpdate={handleHeaderUpdate}
          onExplainPassage={handleExplainBiblePassage}
          onContextChange={handlePassageContextChange}
        />
      ) : (
        <LiturgyPage
          service={liturgyService}
          translationId={activeTranslationId}
          language={activeLanguage}
          translationScope={activeTranslation?.scope}
          defaultFullPtTranslationId={defaultFullPtTranslationId}
          activeOverlay={activeOverlay}
          onExplainReading={handleExplainLiturgyReading}
          onContextChange={handlePassageContextChange}
        />
      )}

      {activeOverlay === 'translation' ? (
        <TranslationSheet
          translations={translations}
          activeTranslationId={activeTranslationId}
          onSelect={handleSelectTranslation}
          onClose={handleCloseOverlay}
        />
      ) : null}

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

      {activeOverlay === 'ai-explanation' &&
      activeRequest &&
      currentDrawerState.status !== 'idle' ? (
        <ExplanationDrawer
          request={activeRequest}
          state={currentDrawerState}
          geminiFallback={geminiFallback}
          activeTab={drawerTab}
          isStartingLogin={isStartingLogin}
          onClose={handleCloseOverlay}
          onConnect={handleConnectFromDrawer}
          onRetry={handleRetryExplanation}
          onSelectTab={handleSwitchDrawerTab}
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
  enableLegacyTranslations: injectedEnableLegacyTranslations,
}: AppProps = {}) {
  const legacyTranslationsEnabled =
    injectedEnableLegacyTranslations ?? isLegacyTranslationsEnabled();

  const defaultStorage = useMemo(
    () => injectedStorage ?? createLocalStorageAdapter(),
    [injectedStorage],
  );

  const defaultLocalPdProvider = useMemo(() => new LocalPdBibleProvider(), []);

  const defaultProviders = useMemo(
    () => ({
      'api-bible': createApiBibleProvider(),
      'bible-api': createBibleApiProvider(),
      helloao: createHelloAoProvider(),
      'local-pd': defaultLocalPdProvider,
    }),
    [defaultLocalPdProvider],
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
      enableLegacyTranslations: legacyTranslationsEnabled,
    });
  }, [defaultProviders, injectedCatalogService, legacyTranslationsEnabled]);

  const defaultLiturgyService = useMemo(() => {
    if (injectedLiturgyService) {
      return injectedLiturgyService;
    }
    return createLiturgyService({
      liturgyProvider: new LocalOrdoLiturgyProvider(),
      bibleProviders: defaultProviders,
      localPdProvider: defaultLocalPdProvider,
    });
  }, [defaultLocalPdProvider, defaultProviders, injectedLiturgyService]);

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
          storage={defaultStorage}
          readerService={defaultService}
          catalogService={defaultCatalogService}
          liturgyService={defaultLiturgyService}
          aiService={defaultAiService}
          aiAuthAdapter={defaultAiAuthAdapter}
          geminiFallback={defaultGeminiFallback}
          enableLegacyTranslations={legacyTranslationsEnabled}
        />
      </AiSessionProvider>
    </PreferencesProvider>
  );
}
