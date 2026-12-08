import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DEMO_ACCOUNTS, resetMockSession } from '../api/mocks/handlers';
import { renderAt } from '../test/render';

describe('route guards', () => {
  it('shows the same Not available page for an admin area as for a missing page, with no "access denied"', async () => {
    resetMockSession(DEMO_ACCOUNTS[0]!);
    renderAt('/admin');
    expect(await screen.findByRole('heading', { level: 1, name: 'No disponible' })).toBeInTheDocument();
    expect(screen.getByText('No encontramos esta página en tu cuenta.')).toBeInTheDocument();
    expect(screen.queryByText(/denegado|permiso/i)).not.toBeInTheDocument();
  });

  it('shows Not available for an unknown route', async () => {
    renderAt('/no-existe');
    expect(await screen.findByRole('heading', { level: 1, name: 'No disponible' })).toBeInTheDocument();
  });

  it('sends a signed-out visitor of the shop desk to sign-in first', async () => {
    const { router } = renderAt('/tienda');
    await waitFor(() => expect(router.state.location.pathname).toBe('/ingresar'));
    expect(router.state.location.search).toBe('?siguiente=%2Ftienda');
  });

  it('says "en tu cuenta" on Not available only to someone signed in (BL-08)', async () => {
    renderAt('/no-existe');
    expect(await screen.findByText('No encontramos esta página.')).toBeInTheDocument();
    expect(screen.queryByText(/en tu cuenta/)).not.toBeInTheDocument();
  });

  it('lets the header sign-in link come back to the page it was opened from (BL-34)', async () => {
    renderAt('/catalogo?q=pikachu');
    const link = await within(await screen.findByRole('banner')).findByRole('link', { name: 'Ingresar' });
    expect(link).toHaveAttribute('href', '/ingresar?siguiente=%2Fcatalogo%3Fq%3Dpikachu');
  });

  it('signs out from Cuenta too, where a phone has no header button (BL-08)', async () => {
    resetMockSession(DEMO_ACCOUNTS[1]!);
    const user = userEvent.setup();
    const { router } = renderAt('/cuenta');
    expect(await screen.findByText('Hola, Camila.')).toBeInTheDocument();
    await user.click(within(screen.getByRole('main')).getByRole('button', { name: 'Salir' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });

  it('signs out from the header and drops the account from the screen', async () => {
    resetMockSession(DEMO_ACCOUNTS[1]!);
    const user = userEvent.setup();
    const { router } = renderAt('/cuenta');
    expect(await screen.findByText('Hola, Camila.')).toBeInTheDocument();
    await user.click(within(screen.getByRole('banner')).getByRole('button', { name: 'Salir' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    // The landing page is a lazy route; the previous screen stays until it has loaded.
    await waitFor(() => expect(screen.queryByText('Hola, Camila.')).not.toBeInTheDocument());
    expect(await screen.findByRole('link', { name: 'Ingresar' })).toBeInTheDocument();
  });

  it('shows the look switch in every page', async () => {
    renderAt('/');
    expect(await screen.findByText('Apariencia')).toBeInTheDocument();
    // CRT / VHS is the default look.
    expect(screen.getByRole('radio', { name: 'CRT / VHS' })).toBeChecked();
  });
});
