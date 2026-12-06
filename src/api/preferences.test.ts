// The account side of the two language choices at sign-in (decision log Impl-2 #67).
import { http, HttpResponse } from 'msw/http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { server } from '../test/server';
import { call } from './client';
import { chooseSetNameLanguage, setNameLanguage, setUiLanguageForTest, SET_NAME_LANGUAGE_KEY, UI_LANGUAGE_KEY } from '../i18n/language';
import { DEMO_ACCOUNTS, resetMockSession } from './mocks/handlers';
import { ACCOUNT_DEFAULTS, reconcileOnSignIn } from './preferences';

beforeEach(() => resetMockSession(DEMO_ACCOUNTS[0]!));
afterEach(() => {
  setUiLanguageForTest('es');
  chooseSetNameLanguage('en');
});

describe('reconcileOnSignIn', () => {
  it("adopts the account's choice and asks for a reload when its interface language differs", async () => {
    await expect(reconcileOnSignIn({ uiLanguage: 'en', setNameLanguage: 'es' })).resolves.toBe(true);
    expect(setNameLanguage()).toBe('es');
    expect(localStorage.getItem(UI_LANGUAGE_KEY)).toBe('en');
  });

  it('needs no reload when the account already matches this page', async () => {
    await expect(reconcileOnSignIn(ACCOUNT_DEFAULTS)).resolves.toBe(false);
    expect((await call('access.me', {})).preferences).toEqual(ACCOUNT_DEFAULTS);
  });

  it("saves this browser's own choice to an account still on the defaults", async () => {
    chooseSetNameLanguage('es');
    await expect(reconcileOnSignIn(ACCOUNT_DEFAULTS)).resolves.toBe(false);
    expect(setNameLanguage()).toBe('es');
    expect((await call('access.me', {})).preferences).toEqual({ uiLanguage: 'es', setNameLanguage: 'es' });
  });

  it('keeps the browser choice when the account cannot be reached', async () => {
    localStorage.setItem(SET_NAME_LANGUAGE_KEY, 'es');
    chooseSetNameLanguage('es');
    server.use(http.post('*/api/trpc/access.setPreferences', () => HttpResponse.error()));
    await expect(reconcileOnSignIn(ACCOUNT_DEFAULTS)).resolves.toBe(false);
    expect(setNameLanguage()).toBe('es');
  });
});
