import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AppShell } from '../AppShell';

describe('AppShell', () => {
  it('renders the app version in the header on the bible tab', () => {
    render(
      <AppShell
        activeTab="bible"
        onSelectTab={vi.fn()}
        referenceLabel="Gênesis 1"
        translationLabel="NTLH · PT"
      >
        <div>Conteúdo</div>
      </AppShell>,
    );

    const header = screen.getByRole('banner');
    expect(within(header).getByText(`v${__APP_VERSION__}`)).toBeInTheDocument();
  });

  it('renders the translation selector pill (>=44px) and app version in the header on the liturgy tab (E05-REQ-10)', () => {
    const onOpenTranslations = vi.fn();
    render(
      <AppShell
        activeTab="liturgy"
        onSelectTab={vi.fn()}
        referenceLabel="Gênesis 1"
        translationLabel="NTLH · PT"
        onOpenTranslations={onOpenTranslations}
      >
        <div>Conteúdo</div>
      </AppShell>,
    );

    const header = screen.getByRole('banner');
    expect(within(header).getByText(`v${__APP_VERSION__}`)).toBeInTheDocument();

    const translationButton = within(header).getByRole('button', {
      name: /Tradução atual: NTLH · PT/i,
    });
    expect(translationButton).toBeEnabled();
    expect(translationButton.className).toContain('min-h-[44px]');
    expect(translationButton.className).toContain('min-w-[44px]');

    fireEvent.click(translationButton);
    expect(onOpenTranslations).toHaveBeenCalledTimes(1);
  });
});
