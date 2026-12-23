import { useCallback, useMemo, useState } from 'react';
import { createBibleApiProvider } from '../adapters/bible-api/bible-api-provider';
import { createHelloAoProvider } from '../adapters/helloao/helloao-provider';
import { LocalOrdoLiturgyProvider } from '../adapters/liturgy/local-ordo-liturgy-provider';
import { createLocalStorageAdapter } from '../adapters/local-storage/local-storage-adapter';
import { LocalPdBibleProvider } from '../adapters/pd-local/local-pd-bible-provider';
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

export interface AppProps {
  readonly readerService?: BibleReaderService;
  readonly catalogService?: BibleCatalogService;
  readonly liturgyService?: LiturgyService;
  readonly storage?: StoragePort;
}

export function App({
  readerService: injectedService,
  catalogService: injectedCatalogService,
  liturgyService: injectedLiturgyService,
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
          <LiturgyPage
            service={defaultLiturgyService}
            translationId={DEFAULT_LITURGY_TRANSLATION_ID}
            language="pt"
          />
        )}
        {activeOverlay === 'preferences' ? <PreferencesSheet onClose={handleCloseOverlay} /> : null}
      </AppShell>
    </PreferencesProvider>
  );
}
