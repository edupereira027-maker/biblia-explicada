import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createLocalStorageAdapter } from '../../../adapters/local-storage/local-storage-adapter';
import { PreferencesProvider } from '../PreferencesContext';
import { PreferencesSheet } from '../PreferencesSheet';

describe('PreferencesSheet AI account section', () => {
  it('shows disconnected state and triggers connect', () => {
    const onConnectAi = vi.fn();
    render(
      <PreferencesProvider storage={createLocalStorageAdapter('test-ai-prefs-1:')}>
        <PreferencesSheet onClose={vi.fn()} aiConnected={false} onConnectAi={onConnectAi} />
      </PreferencesProvider>,
    );

    expect(screen.getByText('Nenhuma conta conectada')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Conectar conta gratuita' }));
    expect(onConnectAi).toHaveBeenCalledTimes(1);
  });

  it('shows connected state and triggers disconnect', () => {
    const onDisconnectAi = vi.fn();
    render(
      <PreferencesProvider storage={createLocalStorageAdapter('test-ai-prefs-2:')}>
        <PreferencesSheet
          onClose={vi.fn()}
          aiConnected={true}
          onDisconnectAi={onDisconnectAi}
        />
      </PreferencesProvider>,
    );

    expect(screen.getByText('Conectado à sua conta gratuita')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Desconectar conta' }));
    expect(onDisconnectAi).toHaveBeenCalledTimes(1);
  });
});
