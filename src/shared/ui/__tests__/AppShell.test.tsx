import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AppShell } from '../AppShell';

describe('AppShell', () => {
  it('renders the app version in the header on the bible tab', () => {
    render(
      <AppShell
        activeTab="bible"
        onSelectTab={vi.fn()}
        referenceLabel="Gênesis 1"
        translationLabel="NVI"
      >
        <div>Conteúdo</div>
      </AppShell>,
    );

    const header = screen.getByRole('banner');
    expect(within(header).getByText(`v${__APP_VERSION__}`)).toBeInTheDocument();
  });

  it('renders the app version in the header on the liturgy tab', () => {
    render(
      <AppShell
        activeTab="liturgy"
        onSelectTab={vi.fn()}
        referenceLabel="Gênesis 1"
        translationLabel="NVI"
      >
        <div>Conteúdo</div>
      </AppShell>,
    );

    const header = screen.getByRole('banner');
    expect(within(header).getByText(`v${__APP_VERSION__}`)).toBeInTheDocument();
  });
});
