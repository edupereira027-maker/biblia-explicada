import { useCallback, useMemo, useState } from 'react';
import { createBibleApiProvider } from '../adapters/bible-api/bible-api-provider';
import { createHelloAoProvider } from '../adapters/helloao/helloao-provider';
import { createLocalStorageAdapter } from '../adapters/local-storage/local-storage-adapter';
import {
  BibleReaderPage,
  formatHeaderReference,
  formatHeaderTranslation,
} from '../features/bible/BibleReaderPage';
import { createBibleReaderService } from '../features/bible/bible-reader-service';
import type { BibleReaderService } from '../features/bible/bible-reader-service';
import { AppShell } from '../shared/ui/AppShell';
import type { AppTab } from '../shared/ui/BottomNav';

function resolveInitialTab(): AppTab {
  if (typeof window !== 'undefined' && window.location.pathname.startsWith('/liturgia')) {
    return 'liturgy';
  }
  return 'bible';
}

export interface AppProps {
  readonly readerService?: BibleReaderService;
}

export function App({ readerService: injectedService }: AppProps = {}) {
  const defaultService = useMemo(() => {
    if (injectedService) {
      return injectedService;
    }
    const storage = createLocalStorageAdapter();
    return createBibleReaderService({
      storage,
      providers: {
        'bible-api': createBibleApiProvider(),
        helloao: createHelloAoProvider(),
      },
    });
  }, [injectedService]);

  const initialTarget = useMemo(() => defaultService.getInitialTarget(), [defaultService]);
  const [activeTab, setActiveTab] = useState<AppTab>(resolveInitialTab);
  const [headerRef, setHeaderRef] = useState(() => formatHeaderReference(initialTarget));
  const [headerTranslation, setHeaderTranslation] = useState(() =>
    formatHeaderTranslation(initialTarget),
  );

  const handleHeaderUpdate = useCallback((referenceLabel: string, translationLabel: string) => {
    setHeaderRef(referenceLabel);
    setHeaderTranslation(translationLabel);
  }, []);

  const handleSelectTab = useCallback((tab: AppTab) => {
    setActiveTab(tab);
    if (typeof window !== 'undefined' && window.history?.replaceState) {
      const nextPath = tab === 'liturgy' ? '/liturgia' : '/';
      window.history.replaceState(null, '', nextPath);
    }
  }, []);

  return (
    <AppShell
      activeTab={activeTab}
      onSelectTab={handleSelectTab}
      referenceLabel={headerRef}
      translationLabel={headerTranslation}
    >
      {activeTab === 'bible' ? (
        <BibleReaderPage service={defaultService} onHeaderUpdate={handleHeaderUpdate} />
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
    </AppShell>
  );
}
