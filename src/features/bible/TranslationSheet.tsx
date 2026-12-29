import { useEffect, useMemo } from 'react';
import { sanitizeLicenseUrl } from '../../domain/bible/helpers';
import type { Translation, TranslationId } from '../../domain/bible/types';
import {
  groupTranslationsByLanguage,
  SOURCE_LABELS,
} from './bible-catalog-service';

export interface TranslationSheetProps {
  readonly translations: readonly Translation[];
  readonly activeTranslationId: TranslationId;
  readonly onSelect: (translation: Translation) => void;
  readonly onClose: () => void;
}

export function TranslationSheet({
  translations,
  activeTranslationId,
  onSelect,
  onClose,
}: TranslationSheetProps) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  const groups = useMemo(
    () => groupTranslationsByLanguage(translations),
    [translations],
  );

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 md:items-center md:p-6"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Escolher Bíblia ou tradução"
        className="flex max-h-[85dvh] w-full flex-col gap-3 overflow-y-auto rounded-t-[20px] border-t border-[var(--border-hairline)] bg-[var(--surface-raised)] px-4 pt-3 pb-6 text-[var(--reading-fg)] md:max-w-[560px] md:rounded-[18px] md:border"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mx-auto h-1 w-10 shrink-0 rounded-full bg-[var(--border-hairline)] md:hidden" />

        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[16px] font-bold">Escolher Bíblia</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar seletor de tradução"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border border-[var(--border-hairline)] bg-transparent text-[16px] font-bold text-[var(--reading-fg)]"
          >
            ×
          </button>
        </div>

        <div className="flex flex-col gap-3 overflow-y-auto pr-1">
          {groups.map((group) => (
            <section key={group.language} aria-label={group.label}>
              <h3 className="mb-1.5 text-[11px] font-bold tracking-[0.06em] text-[var(--ink-secondary)] uppercase">
                {group.label}
              </h3>
              <div className="flex flex-col gap-1.5">
                {group.items.map((translation) => {
                  const isActive = translation.id === activeTranslationId;
                  const safeLicenseUrl = sanitizeLicenseUrl(translation.licenseUrl);
                  const showAttributionCredit =
                    translation.requiresAttribution ||
                    (translation.source === 'local-pd' &&
                      Boolean(translation.attribution?.trim()));
                  const attributionCredit = showAttributionCredit
                    ? translation.attribution?.trim() ||
                      `${translation.name} (${translation.license})`
                    : undefined;
                  return (
                    <div
                      key={translation.id}
                      className={`overflow-hidden rounded-[12px] border ${
                        isActive
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'border-[var(--border-hairline)] bg-[var(--reading-bg)]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelect(translation)}
                        aria-pressed={isActive}
                        className="flex min-h-[52px] w-full items-center justify-between gap-3 bg-transparent px-3 py-2.5 text-left"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[14px] font-bold text-[var(--reading-fg)]">
                              {translation.name}
                            </span>
                            {translation.scope === 'nt-only' ? (
                              <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-secondary)]">
                                Somente NT
                              </span>
                            ) : null}
                            {translation.scope === 'with-deutero' ? (
                              <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-secondary)]">
                                Com deuterocanônicos
                              </span>
                            ) : null}
                            {translation.scope === 'partial' ? (
                              <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-secondary)]">
                                Catálogo parcial
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-0.5 text-[11.5px] text-[var(--ink-secondary)]">
                            {SOURCE_LABELS[translation.source]} · {translation.shortName}
                          </p>
                        </div>

                        {isActive ? (
                          <span
                            aria-hidden="true"
                            className="shrink-0 text-[14px] font-bold text-[var(--accent)]"
                          >
                            ✓
                          </span>
                        ) : null}
                      </button>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 border-t border-[var(--border-hairline)]/60 px-3 py-1 text-[11.5px] text-[var(--ink-secondary)]">
                        {safeLicenseUrl ? (
                          <a
                            href={safeLicenseUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[44px] items-center font-semibold text-[var(--accent)] underline decoration-current/60 underline-offset-2"
                          >
                            {translation.license}
                          </a>
                        ) : (
                          <span className="inline-flex min-h-[28px] items-center font-semibold">
                            {translation.license}
                          </span>
                        )}
                        {attributionCredit ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="break-words">{attributionCredit}</span>
                          </>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
