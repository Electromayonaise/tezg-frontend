// The seller profile after it is complete (QA 2026-12, BL-53, BL-59; backend decision log Impl-2 #77): prefilled,
// editable, and a phone the server refuses is named on its field.
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEMO_ACCOUNTS, resetMockSession, seedMockProfile } from '../api/mocks/handlers';
import { renderAt } from '../test/render';

const VALENTINA = { ...DEMO_ACCOUNTS.find((a) => a.email === 'julian.e2e@tezg.test')!, name: 'Valentina', sellerKind: 'individual' as const };

describe('/vender/perfil for an individual seller', { timeout: 20_000 }, () => {
  beforeEach(() => resetMockSession(VALENTINA));
  afterEach(() => resetMockSession(null));

  it('shows the saved profile prefilled and saves a change', async () => {
    seedMockProfile(VALENTINA.id, { displayName: 'Vale Cartas', contactPhoneE164: '+573157654321', defaultMeetingPoint: { lat: 6.2442, lng: -75.5812, city: 'Medellín' } });
    const user = userEvent.setup();
    renderAt('/vender/perfil');
    const form = await screen.findByRole('form', { name: 'Editar perfil de vendedor' }, { timeout: 10_000 });
    expect(within(form).getByLabelText(/Nombre visible/)).toHaveValue('Vale Cartas');
    expect(within(form).getByLabelText(/Celular de contacto/)).toHaveValue('315 765 4321');
    expect(within(form).getByLabelText(/Punto de encuentro habitual/)).toHaveValue('Medellín');
    expect(within(form).getByRole('checkbox')).toBeChecked();
    expect(within(form).queryByRole('button', { name: 'Guardar perfil' })).toBeNull();

    const name = within(form).getByLabelText(/Nombre visible/);
    await user.clear(name);
    await user.type(name, 'Valentina TCG');
    await user.click(within(form).getByRole('button', { name: 'Guardar cambios' }));
    expect((await screen.findAllByText('Guardaste los cambios de tu perfil de vendedor.')).length).toBeGreaterThan(0);
    expect(await screen.findByDisplayValue('Valentina TCG')).toBeInTheDocument();
  });

  it('names the phone field when the server refuses the number', async () => {
    seedMockProfile(VALENTINA.id);
    const user = userEvent.setup();
    renderAt('/vender/perfil');
    const form = await screen.findByRole('form', { name: 'Editar perfil de vendedor' }, { timeout: 10_000 });
    const phone = within(form).getByLabelText(/Celular de contacto/);
    await user.clear(phone);
    await user.type(phone, '12345');
    await user.click(within(form).getByRole('button', { name: 'Guardar cambios' }));
    expect((await screen.findAllByText(/celular colombiano de 10 dígitos/)).length).toBeGreaterThan(0);
  });

  it('explains a missing profile instead of an empty form', async () => {
    renderAt('/vender/perfil');
    expect(await screen.findByText('No encontramos tu perfil de vendedor', {}, { timeout: 10_000 })).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Editar perfil de vendedor' })).toBeNull();
  });
});
