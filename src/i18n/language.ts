// The reader's two language choices (decision log Impl-2 #67): the interface language and the language of set
// names. Both live in this browser (localStorage) and, for a signed-in account, on the server too
// (access.me → preferences, access.setPreferences), so a second device picks them up after sign-in.
//
// The interface language is read once, when this module is evaluated, before any screen module builds its text:
// changing it stores the choice and reloads the page, because module-level text (the `t` dictionary, tab lists,
// status labels) is built at import time. The set-name language changes live.
export type UiLanguage = 'es' | 'en';
export type SetNameLanguage = 'en' | 'es';
export interface Preferences { uiLanguage: UiLanguage; setNameLanguage: SetNameLanguage }

export const UI_LANGUAGE_KEY = 'tezg.uiLanguage';
export const SET_NAME_LANGUAGE_KEY = 'tezg.setNameLanguage';

function read(key: string): string | null {
  try {
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return null; // storage blocked: the defaults hold
  }
}
function write(key: string, value: string) {
  try {
    globalThis.localStorage?.setItem(key, value);
  } catch {
    // storage blocked: the choice lasts this page only
  }
}

const state: { ui: UiLanguage; setNames: SetNameLanguage } = {
  ui: read(UI_LANGUAGE_KEY) === 'en' ? 'en' : 'es',
  setNames: read(SET_NAME_LANGUAGE_KEY) === 'es' ? 'es' : 'en',
};

export const uiLanguage = (): UiLanguage => state.ui;
export const setNameLanguage = (): SetNameLanguage => state.setNames;
export const preferences = (): Preferences => ({ uiLanguage: state.ui, setNameLanguage: state.setNames });

/** For tests only: switches the interface language without a reload. */
export function setUiLanguageForTest(language: UiLanguage) {
  state.ui = language;
}

const listeners = new Set<() => void>();
export function subscribeSetNameLanguage(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Stores the set-name language and repaints every set name on the page. */
export function chooseSetNameLanguage(language: SetNameLanguage) {
  write(SET_NAME_LANGUAGE_KEY, language);
  if (state.setNames === language) return;
  state.setNames = language;
  listeners.forEach((l) => l());
}

/**
 * Stores the interface language; returns true when the page must reload to show it. A browser that refuses to
 * store it gets false, so a reload never loops back to the old language.
 */
export function chooseUiLanguage(language: UiLanguage): boolean {
  write(UI_LANGUAGE_KEY, language);
  return state.ui !== language && read(UI_LANGUAGE_KEY) === language;
}

/** Whether this browser holds a language choice of its own (made in the Appearance menu, or adopted from an account). */
export const hasStoredChoice = (): boolean => read(UI_LANGUAGE_KEY) !== null || read(SET_NAME_LANGUAGE_KEY) !== null;

/** BCP 47 tag of the interface language, for <html lang> and Intl. */
export const localeTag = (): string => (state.ui === 'en' ? 'en-US' : 'es-CO');
