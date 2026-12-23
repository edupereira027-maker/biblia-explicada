import { useEffect, useState } from 'react';
import { GEMINI_WEB_URL } from '../../app/config';
import type {
  Explanation,
  ExplanationMode,
  ExplanationRequest,
  GeminiFallbackAdapter,
  PreparedPrompt,
} from '../../domain/ai';
import type { AppErrorCode } from '../../domain/shared/app-error';

export type ExplanationDrawerState =
  | { readonly status: 'too-long'; readonly message: string }
  | { readonly status: 'disconnected'; readonly prompt: PreparedPrompt }
  | { readonly status: 'connecting'; readonly prompt: PreparedPrompt }
  | {
      readonly status: 'streaming';
      readonly prompt: PreparedPrompt;
      readonly explanation: Explanation;
    }
  | {
      readonly status: 'complete';
      readonly prompt: PreparedPrompt;
      readonly explanation: Explanation;
    }
  | {
      readonly status: 'error';
      readonly code: AppErrorCode;
      readonly message: string;
      readonly prompt?: PreparedPrompt;
    };

export interface ExplanationDrawerProps {
  readonly request: ExplanationRequest;
  readonly state: ExplanationDrawerState;
  readonly geminiFallback: GeminiFallbackAdapter;
  readonly activeTab?: ExplanationMode;
  readonly isStartingLogin?: boolean;
  readonly onClose: () => void;
  readonly onConnect: () => void;
  readonly onRetry: () => void;
  readonly onSelectTab?: (tab: ExplanationMode) => void;
}

function getBadgeLabel(request: ExplanationRequest): string {
  if (request.source.kind === 'liturgy') {
    return `${request.source.readingLabel} · ${request.passage.referenceLabel}`;
  }
  if (request.passage.scope.kind === 'chapter') {
    return `${request.passage.referenceLabel} (capítulo inteiro)`;
  }
  return request.passage.referenceLabel;
}

export function ExplanationDrawer({
  request,
  state,
  geminiFallback,
  activeTab = 'explanation',
  isStartingLogin = false,
  onClose,
  onConnect,
  onRetry,
  onSelectTab,
}: ExplanationDrawerProps) {
  const [manualCopyPrompt, setManualCopyPrompt] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle');

  const activePrompt =
    state.status === 'too-long' ? undefined : state.prompt;

  useEffect(() => {
    setManualCopyPrompt(null);
    setCopyStatus('idle');
  }, [request, state.status, activeTab]);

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

  const handleOpenGemini = async () => {
    if (!activePrompt) {
      return;
    }
    const result = await geminiFallback.copyAndOpen(activePrompt.combinedPromptForGemini);
    if (result.copied) {
      setCopyStatus('copied');
      setManualCopyPrompt(null);
    } else {
      setCopyStatus('failed');
      setManualCopyPrompt(activePrompt.combinedPromptForGemini);
    }
  };

  const handleManualCopy = async () => {
    if (!manualCopyPrompt) {
      return;
    }
    try {
      await navigator.clipboard.writeText(manualCopyPrompt);
      setCopyStatus('copied');
    } catch {
      setCopyStatus('failed');
    }
  };

  const renderSections = (explanation: Explanation, isStreaming: boolean) => {
    if (explanation.sections.length === 0) {
      return (
        <p
          className="m-0 whitespace-pre-wrap text-[var(--reading-fg)]"
          style={{
            fontFamily: 'var(--font-reading)',
            fontSize: 'var(--reading-font-size)',
            lineHeight: 1.72,
          }}
        >
          {explanation.rawText}
          {isStreaming ? (
            <span
              aria-hidden="true"
              className="ai-pulse ml-0.5 inline-block h-[1em] w-[2px] bg-[var(--accent)] align-text-bottom"
            />
          ) : null}
        </p>
      );
    }

    return explanation.sections.map((section, index) => {
      const isLast = index === explanation.sections.length - 1;
      return (
        <section key={`${section.kind}-${index}`} className="flex flex-col gap-1.5">
          {section.heading ? (
            <h3 className="m-0 text-[13px] font-bold tracking-[0.04em] text-[var(--accent)] uppercase">
              {section.heading}
            </h3>
          ) : null}
          <p
            className="m-0 whitespace-pre-wrap text-[var(--reading-fg)]"
            style={{
              fontFamily: 'var(--font-reading)',
              fontSize: 'var(--reading-font-size)',
              lineHeight: 1.72,
            }}
          >
            {section.content}
            {isStreaming && isLast ? (
              <span
                aria-hidden="true"
                className="ai-pulse ml-0.5 inline-block h-[1em] w-[2px] bg-[var(--accent)] align-text-bottom"
              />
            ) : null}
          </p>
        </section>
      );
    });
  };

  const renderHistoricalProse = (explanation: Explanation, isStreaming: boolean) => {
    const raw = explanation.rawText;
    const paragraphs = raw
      .split(/\n\s*\n/)
      .map((paragraph) => paragraph.trim())
      .filter((paragraph) => paragraph.length > 0);
    const items = paragraphs.length > 0 ? paragraphs : [raw];

    return (
      <div
        data-testid="historical-context-prose"
        className="flex flex-col gap-3.5 text-[var(--reading-fg)]"
        style={{
          fontFamily: 'var(--font-reading)',
          fontSize: 'var(--reading-font-size)',
          lineHeight: 1.72,
        }}
      >
        {items.map((paragraph, index) => {
          const isLast = index === items.length - 1;
          return (
            <p key={index} className="m-0 whitespace-pre-wrap">
              {paragraph}
              {isStreaming && isLast ? (
                <span
                  aria-hidden="true"
                  className="ai-pulse ml-0.5 inline-block h-[1em] w-[2px] bg-[var(--accent)] align-text-bottom"
                />
              ) : null}
            </p>
          );
        })}
      </div>
    );
  };

  const renderGeminiBlock = () => {
    if (!activePrompt) {
      return null;
    }

    return (
      <div className="flex flex-col gap-2.5">
        {manualCopyPrompt ? (
          <div className="flex flex-col gap-2 rounded-[12px] border border-[var(--border-hairline)] bg-[var(--reading-bg)] p-3">
            <p className="m-0 text-[13px] font-semibold text-[var(--reading-fg)]">
              Não foi possível copiar automaticamente. Copie o texto abaixo e abra o Gemini:
            </p>
            <textarea
              readOnly
              value={manualCopyPrompt}
              aria-label="Prompt pronto para copiar"
              className="min-h-[96px] w-full resize-none rounded-[8px] border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-2 text-[12.5px] leading-[1.45] text-[var(--reading-fg)]"
            />
            <button
              type="button"
              onClick={handleManualCopy}
              className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-[10px] border border-[var(--border-hairline)] bg-[var(--surface-raised)] px-3 text-[14px] font-semibold text-[var(--reading-fg)]"
            >
              {copyStatus === 'copied' ? 'Texto copiado' : 'Copiar texto'}
            </button>
            <a
              href={GEMINI_WEB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[48px] w-full items-center justify-center rounded-[12px] bg-[var(--accent)] px-4 text-[14px] font-bold text-[var(--accent-ink)] no-underline"
            >
              Abrir Gemini ↗
            </a>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleOpenGemini}
            className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center rounded-[12px] bg-[var(--accent)] px-4 text-[14px] font-bold text-[var(--accent-ink)]"
          >
            Copiar prompt e abrir no Gemini ↗
          </button>
        )}
        {copyStatus === 'copied' && !manualCopyPrompt ? (
          <p role="status" className="m-0 text-[12.5px] font-medium text-[var(--ink-secondary)]">
            Prompt copiado. Cole no Gemini para ver a explicação.
          </p>
        ) : null}
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 md:inset-y-0 md:right-0 md:left-auto md:w-[420px] md:items-stretch md:bg-transparent"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Explicação da passagem"
        className="flex max-h-[85dvh] w-full flex-col overflow-hidden rounded-t-[20px] border-t border-[var(--border-hairline)] bg-[var(--surface-raised)] text-[var(--reading-fg)] shadow-[0_-8px_24px_rgba(0,0,0,0.25)] md:h-full md:max-h-full md:rounded-none md:border-t-0 md:border-l md:shadow-none"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="shrink-0 border-b border-[var(--border-hairline)] px-4 py-3">
          <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-[var(--border-hairline)] md:hidden" />
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex max-w-[calc(100%-52px)] items-center truncate rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[12px] font-bold text-[var(--accent)]">
              {getBadgeLabel(request)}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar explicação"
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[10px] border border-[var(--border-hairline)] bg-transparent text-[18px] font-bold text-[var(--reading-fg)]"
            >
              ×
            </button>
          </div>
          <div
            role="tablist"
            aria-label="Modo de consulta"
            className="mt-2.5 grid grid-cols-2 gap-1 rounded-[12px] border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'explanation'}
              onClick={() => onSelectTab?.('explanation')}
              className={`min-h-[44px] cursor-pointer rounded-[9px] border-0 px-2 text-[13px] font-bold transition-colors ${
                activeTab === 'explanation'
                  ? 'bg-[var(--surface-raised)] text-[var(--accent)] shadow-sm'
                  : 'bg-transparent text-[var(--ink-secondary)]'
              }`}
            >
              Explicação
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'historical-context'}
              onClick={() => onSelectTab?.('historical-context')}
              className={`min-h-[44px] cursor-pointer rounded-[9px] border-0 px-2 text-[13px] font-bold transition-colors ${
                activeTab === 'historical-context'
                  ? 'bg-[var(--surface-raised)] text-[var(--accent)] shadow-sm'
                  : 'bg-transparent text-[var(--ink-secondary)]'
              }`}
            >
              Contexto histórico
            </button>
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 py-4">
          {state.status === 'too-long' ? (
            <div className="flex flex-col gap-3">
              <div
                role="alert"
                className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-3.5 text-[14px] leading-[1.55] text-[var(--reading-fg)]"
              >
                {state.message}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center rounded-[12px] bg-[var(--accent)] px-4 text-[14px] font-bold text-[var(--accent-ink)]"
              >
                Voltar e selecionar versículos
              </button>
            </div>
          ) : null}

          {state.status === 'disconnected' ? (
            <div className="flex flex-col gap-3">
              <div className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-3.5 text-[14px] leading-[1.55] text-[var(--reading-fg)]">
                {activeTab === 'historical-context'
                  ? 'Você pode consultar o contexto histórico agora mesmo no Gemini com o texto já pronto, ou conectar sua conta gratuita para ler direto aqui no app.'
                  : 'Você pode abrir esta explicação agora mesmo no Gemini com o texto já pronto, ou conectar sua conta gratuita para ler a explicação direto aqui no app.'}
              </div>
              {renderGeminiBlock()}
              <button
                type="button"
                disabled={isStartingLogin}
                onClick={onConnect}
                className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-[10px] border border-[var(--border-hairline)] bg-[var(--reading-bg)] px-3 text-[14px] font-semibold text-[var(--reading-fg)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isStartingLogin
                  ? 'Abrindo conexão…'
                  : 'Conectar conta gratuita OpenRouter'}
              </button>
            </div>
          ) : null}

          {state.status === 'connecting' ? (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-2.5 text-[14px] font-semibold text-[var(--ink-secondary)]"
            >
              <span
                aria-hidden="true"
                className="ai-pulse inline-block h-2.5 w-2.5 rounded-full bg-[var(--accent)]"
              />
              <span>
                {activeTab === 'historical-context'
                  ? 'Reunindo o contexto histórico… pode levar até 1 minuto.'
                  : 'Preparando explicação…'}
              </span>
            </div>
          ) : null}

          {state.status === 'streaming' ? (
            <div aria-live="polite" className="flex flex-col gap-4">
              {activeTab === 'historical-context'
                ? renderHistoricalProse(state.explanation, true)
                : renderSections(state.explanation, true)}
            </div>
          ) : null}

          {state.status === 'complete' ? (
            <div className="flex flex-col gap-4">
              {activeTab === 'historical-context'
                ? renderHistoricalProse(state.explanation, false)
                : renderSections(state.explanation, false)}
            </div>
          ) : null}

          {state.status === 'error' ? (
            <div className="flex flex-col gap-3">
              <div
                role="alert"
                className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-3.5 text-[14px] leading-[1.55] text-[var(--reading-fg)]"
              >
                {state.message}
              </div>
              {renderGeminiBlock()}
              {state.code === 'AUTH_EXPIRED' ? (
                <button
                  type="button"
                  disabled={isStartingLogin}
                  onClick={onConnect}
                  className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-[10px] border border-[var(--border-hairline)] bg-[var(--reading-bg)] px-3 text-[14px] font-semibold text-[var(--reading-fg)] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isStartingLogin ? 'Abrindo conexão…' : 'Reconectar conta gratuita'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-[10px] border border-[var(--border-hairline)] bg-[var(--reading-bg)] px-3 text-[14px] font-semibold text-[var(--reading-fg)]"
                >
                  Tentar novamente
                </button>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
