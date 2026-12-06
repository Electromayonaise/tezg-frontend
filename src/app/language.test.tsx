// The Appearance menu's two language choices (decision log Impl-2 #67): set names repaint at once and a signed-in
// account saves both; another interface language stores the choice and reloads the page.
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { call } from '../api/client';
import { DEMO_ACCOUNTS, resetMockSession } from '../api/mocks/handlers';
import { chooseSetNameLanguage, setNameLanguage, UI_LANGUAGE_KEY } from '../i18n/language';
import { renderAt } from '../test/render';

afterEach(() => {
  chooseSetNameLanguage('en');
  vi.unstubAllGlobals();
});

describe('the Appearance menu', () => {
  it('switches set names live and saves them to the signed-in account', async () => {
    resetMockSession(DEMO_ACCOUNTS[0]!);
    const user = userEvent.setup();
    renderAt('/cuenta');
    await user.click(await screen.findByText('Apariencia'));
    const sets = screen.getByRole('group', { name: 'Nombres de sets' });
    await user.click(within(sets).getByRole('radio', { name: 'Español' }));
    expect(setNameLanguage()).toBe('es');
    await waitFor(async () => expect((await call('access.me', {})).preferences.setNameLanguage).toBe('es'));
  });

  it('saves another interface language, stores it and reloads', async () => {
    resetMockSession(DEMO_ACCOUNTS[0]!);
    const reload = vi.fn();
    vi.stubGlobal('location', { ...globalThis.location, reload });
    const user = userEvent.setup();
    renderAt('/cuenta');
    await user.click(await screen.findByText('Apariencia'));
    await user.click(screen.getByRole('radio', { name: 'English' }));
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    expect(localStorage.getItem(UI_LANGUAGE_KEY)).toBe('en');
    expect((await call('access.me', {})).preferences.uiLanguage).toBe('en');
  });

  it('keeps a signed-out choice in this browser only', async () => {
    const user = userEvent.setup();
    renderAt('/');
    await user.click(await screen.findByText('Apariencia'));
    await user.click(within(screen.getByRole('group', { name: 'Nombres de sets' })).getByRole('radio', { name: 'Español' }));
    expect(setNameLanguage()).toBe('es');
    expect(localStorage.getItem('tezg.setNameLanguage')).toBe('es');
  });
});
