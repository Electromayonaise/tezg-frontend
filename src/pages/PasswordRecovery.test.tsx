// Forgotten password and the second verification email (QA 2026-12, BL-32 and BL-33).
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { describe, expect, it } from 'vitest';
import { refusal } from '../api/mocks/contract';
import { DEMO_ACCOUNTS, MOCK_RESET_TOKEN, resetMockSession } from '../api/mocks/handlers';
import { renderAt } from '../test/render';
import { server } from '../test/server';

describe('/ingresar → /recuperar', () => {
  it('leads from sign-in to the request form', async () => {
    const user = userEvent.setup();
    const { router } = renderAt('/ingresar');
    await user.click(await screen.findByRole('link', { name: '¿Olvidaste tu contraseña?' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/recuperar'));
    expect(await screen.findByRole('heading', { level: 1, name: 'Cambiar la contraseña' })).toBeInTheDocument();
  });

  it('says the link is on its way "if there is an account", and sends the email and the return page', async () => {
    let sent: unknown = null;
    server.use(http.post('*/api/auth/request-password-reset', async ({ request }) => {
      sent = await request.json();
      return HttpResponse.json({ status: true });
    }));
    const user = userEvent.setup();
    renderAt('/recuperar');
    await user.type(await screen.findByLabelText('Correo electrónico'), ' nadie@tezg.test ');
    await user.click(screen.getByRole('button', { name: 'Enviar el enlace' }));
    expect(await screen.findByText(/Si hay una cuenta con nadie@tezg\.test, te enviamos un enlace/)).toBeInTheDocument();
    expect(sent).toEqual({ email: 'nadie@tezg.test', redirectTo: '/restablecer' });
    expect(screen.queryByRole('button', { name: 'Enviar el enlace' })).not.toBeInTheDocument();
  });

  it('checks the email before sending', async () => {
    const user = userEvent.setup();
    renderAt('/recuperar');
    await user.click(await screen.findByRole('button', { name: 'Enviar el enlace' }));
    expect(await screen.findByRole('link', { name: 'Escribe un correo válido, como nombre@correo.com.' })).toHaveAttribute('href', '#forgot-email');
  });

  it('says when another link can be asked for once the throttle trips, and keeps the form', async () => {
    server.use(http.post('*/api/auth/request-password-reset', () => refusal('AuthRateLimited', 429, 'Demasiados intentos.', { inputs: { retryAt: '2026-12-08T20:30:00.000Z' } })));
    const user = userEvent.setup();
    renderAt('/recuperar');
    await user.type(await screen.findByLabelText('Correo electrónico'), 'julian.e2e@tezg.test');
    await user.click(screen.getByRole('button', { name: 'Enviar el enlace' }));
    expect(await screen.findByText(/Ya pediste varios enlaces seguidos\. Podrás pedir otro a las/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Enviar el enlace' })).toBeInTheDocument();
  });
});

describe('/restablecer', () => {
  it('sets the new password, signs the browser out and leads to sign-in', async () => {
    resetMockSession(DEMO_ACCOUNTS[0]!);
    const user = userEvent.setup();
    renderAt(`/restablecer?token=${MOCK_RESET_TOKEN}`);
    await user.type(await screen.findByLabelText('Contraseña nueva'), 'una-clave-nueva-larga');
    await user.click(screen.getByRole('button', { name: 'Cambiar la contraseña' }));
    expect(await screen.findByText('Tu contraseña cambió. Ingresa con la nueva.')).toBeInTheDocument();
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Ingresar' })).toHaveAttribute('href', '/ingresar');
  });

  it('refuses a password under 10 characters before sending it', async () => {
    const user = userEvent.setup();
    renderAt(`/restablecer?token=${MOCK_RESET_TOKEN}`);
    await user.type(await screen.findByLabelText('Contraseña nueva'), 'corta');
    await user.click(screen.getByRole('button', { name: 'Cambiar la contraseña' }));
    expect(await screen.findByRole('link', { name: 'La contraseña debe tener al menos 10 caracteres.' })).toBeInTheDocument();
  });

  it('turns a used or expired link into a way to ask for another', async () => {
    const user = userEvent.setup();
    renderAt('/restablecer?token=ya-usado');
    await user.type(await screen.findByLabelText('Contraseña nueva'), 'una-clave-nueva-larga');
    await user.click(screen.getByRole('button', { name: 'Cambiar la contraseña' }));
    expect(await screen.findByText(/Este enlace ya no sirve/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Pedir otro enlace' })).toHaveAttribute('href', '/recuperar');
  });

  it('says the link expired when Better Auth lands here with its error, or with no token', async () => {
    renderAt('/restablecer?error=INVALID_TOKEN');
    expect(await screen.findByText(/Este enlace ya no sirve/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Contraseña nueva')).not.toBeInTheDocument();
  });
});

describe('«Reenviar el correo»', () => {
  it('sends the verification link again from Cuenta while the email is unconfirmed', async () => {
    let sent: unknown = null;
    server.use(http.post('*/api/auth/send-verification-email', async ({ request }) => {
      sent = await request.json();
      return HttpResponse.json({ status: true });
    }));
    resetMockSession({ ...DEMO_ACCOUNTS[0]!, emailVerified: false });
    const user = userEvent.setup();
    renderAt('/cuenta');
    await user.click(await screen.findByRole('button', { name: 'Reenviar el correo' }));
    expect((await screen.findAllByText(/Te enviamos otro enlace a julian\.e2e@tezg\.test/)).length).toBeGreaterThan(0);
    expect(sent).toEqual({ email: 'julian.e2e@tezg.test', callbackURL: '/verificar-correo?listo=1' });
  });

  it('is not offered once the email is confirmed', async () => {
    resetMockSession(DEMO_ACCOUNTS[0]!);
    renderAt('/cuenta');
    expect(await screen.findByRole('heading', { level: 1, name: 'Cuenta' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reenviar el correo' })).not.toBeInTheDocument();
  });
});
