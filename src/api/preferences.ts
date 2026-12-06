// The account side of the two language choices (decision log Impl-2 #67). The browser always keeps them; a
// signed-in account keeps them too, so another device adopts them at sign-in.
import { call } from './client';
import { chooseSetNameLanguage, chooseUiLanguage, hasStoredChoice, preferences, type Preferences } from '../i18n/language';

/** The account's choice before anyone touches it (migration 009's column defaults). */
export const ACCOUNT_DEFAULTS: Preferences = { uiLanguage: 'es', setNameLanguage: 'en' };

const same = (a: Preferences, b: Preferences) => a.uiLanguage === b.uiLanguage && a.setNameLanguage === b.setNameLanguage;

/** Saves both choices to the signed-in account. */
export async function saveToAccount(next: Preferences): Promise<Preferences> {
  return (await call('access.setPreferences', next)).preferences;
}

/**
 * Right after sign-in, the account's choice wins. The one exception: an account still on the defaults while this
 * browser holds a choice of its own (made before the account existed, say). That choice is saved to the account
 * instead of being thrown away. Returns true when the page must reload to show another interface language.
 */
export async function reconcileOnSignIn(account: Preferences): Promise<boolean> {
  const local = preferences();
  if (same(account, ACCOUNT_DEFAULTS) && hasStoredChoice() && !same(local, account)) {
    try {
      await saveToAccount(local);
    } catch {
      // The browser keeps its choice; the account still holds the defaults and catches up at the next change.
    }
    return false;
  }
  chooseSetNameLanguage(account.setNameLanguage);
  return chooseUiLanguage(account.uiLanguage);
}
