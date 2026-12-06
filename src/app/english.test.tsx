// A screen in the English interface (decision log Impl-2 #67). The interface language is read once, when the
// language module loads, so this file stores the choice before any import runs, as a reload would.
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderAt } from '../test/render';

vi.hoisted(() => localStorage.setItem('tezg.uiLanguage', 'en'));

describe('the English interface', () => {
  it('reads the sign-in page in English, field errors included', async () => {
    const user = userEvent.setup();
    renderAt('/ingresar');
    await user.click(await screen.findByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('group', { name: 'Check 2 fields before continuing:' })).toHaveFocus();
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
  });
});
