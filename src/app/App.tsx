import { useCallback, useMemo, useState } from 'react';
import { createBibleApiProvider } from '../adapters/bible-api/bible-api-provider';
import { createHelloAoProvider } from '../adapters/helloao/helloao-provider';
import { createLocalStorageAdapter } from '../adapters/local-storage/local-storage-adapter';
import type { StoragePort } from '../domain/shared';
import { createBibleCatalogService } from '../features/bible/bible-catalog-service';
import type { BibleCatalogService } from '../features/bible/bible-catalog-service';
import {
  BibleReaderPage,
  formatHeaderReference,
  formatHeaderTranslation,
} from '../features/bible/BibleReaderPage';
import { createBibleReaderService } from '../features/bible/bible-reader-service';
import type { BibleReaderService } from '../features/bible/bible-reader-service';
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

export interface AppProps {
  readonly readerService?: BibleReaderService;
  readonly catalogService?: BibleCatalogService;
  readonly storage?: StoragePort;
}

export function App({
  readerService: injectedService,
  catalogService: injectedCatalogService,
  storage: injectedStorage,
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

  const initialTarget = useMemo(() => defaultService.getInitialTarget(), [defaultService]);
  const [activeTab, setActiveTab] = useState<AppTab>(resolveInitialTab);
  const [activeOverlay, setActiveOverlay] = useState<ShellOverlay>('none');
  const [headerRef, setHeaderRef] = useState(() => formatHeaderReference(initialTarget));
  const [headerTranslation, setHeaderTranslation] = useState(() =>
    formatHeaderTranslation(initialTarget, undefined, defaultCatalogService.getSeedTranslations()),
  );

  const handleHeaderUpdate = useCallback((referenceLabel: string, translationLabel: string) => {
    setHeaderRef(referenceLabel);
    setHeaderTranslation(translationLabel);
  }, []);

  const handleSelectTab = useCallback((tab: AppTab) => {
    setActiveTab(tab);
    setActiveOverlay('none');
    if (typeof window !== 'undefined' && window.history?.replaceState) {
      const nextPath = tab === 'liturgy' ? '/liturgia' : '/';
      window.history.replaceState(null, '', nextPath);
    }
  }, []);

  const handleOpenReference = useCallback(() => {
    setActiveOverlay((current) => (current === 'reference' ? 'none' : 'reference'));
  }, []);

  const handleOpenTranslations = useCallback(() => {
    setActiveOverlay((current) => (current === 'translation' ? 'none' : 'translation'));
  }, []);

  const handleOpenPreferences = useCallback(() => {
    setActiveOverlay((current) => (current === 'preferences' ? 'none' : 'preferences'));
  }, []);

  const handleCloseOverlay = useCallback(() => {
    setActiveOverlay('none');
  }, []);

  return (
    <PreferencesProvider storage={defaultStorage}>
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
        {activeTab === 'bible' ? (
          <BibleReaderPage
            service={defaultService}
            catalogService={defaultCatalogService}
            activeOverlay={activeOverlay}
            onOpenTranslations={handleOpenTranslations}
            onCloseOverlay={handleCloseOverlay}
            onHeaderUpdate={handleHeaderUpdate}
          />
        ) : (
          <section className="rounded-[16px] border border-[var(--border-hairline)] bg-[var(--surface-raised)] p-5">
            <h1 className="mb-2 text-[22px] font-bold tracking-[-0.02em] text-[var(--reading-fg)]">
              Liturgia Diária
            </h1>
            <p className="text-[15px] leading-[1.65] text-[var(--ink-secondary)]">
              As leituras do dia estarão disponíveis em breve nesta aba. Enquanto isso, você pode
              continuar sua leitura na aba Bíblia.
            </p>
          </section>
        )}
        {activeOverlay === 'preferences' ? <PreferencesSheet onClose={handleCloseOverlay} /> : null}
      </AppShell>
    </PreferencesProvider>
  );
}
