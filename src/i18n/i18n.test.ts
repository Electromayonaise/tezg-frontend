// The two language choices and the English text (decision log Impl-2 #67).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { en } from './en';
import {
  chooseSetNameLanguage, chooseUiLanguage, hasStoredChoice, localeTag, setNameLanguage, setUiLanguageForTest,
  subscribeSetNameLanguage, uiLanguage, SET_NAME_LANGUAGE_KEY, UI_LANGUAGE_KEY,
} from './language';
import { tr } from './tr';

const placeholders = (s: string) => [...s.matchAll(/\{(\d+)\}/g)].map((m) => m[1]).sort();

afterEach(() => {
  setUiLanguageForTest('es');
  chooseSetNameLanguage('en');
});

describe('the English text', () => {
  it('keeps every placeholder of its Spanish key', () => {
    const broken = Object.entries(en).filter(([key, text]) => placeholders(key).join() !== placeholders(text).join());
    expect(broken).toEqual([]);
  });

  it('has no empty entry', () => {
    expect(Object.entries(en).filter(([key, text]) => key.trim() !== '' && text.trim() === '')).toEqual([]);
  });
});

describe('tr', () => {
  it('reads Spanish by default and English once chosen', () => {
    expect(tr('Catálogo')).toBe('Catálogo');
    setUiLanguageForTest('en');
    expect(tr('Catálogo')).toBe('Catalog');
    expect(localeTag()).toBe('en-US');
  });

  it('fills the placeholders in either language', () => {
    expect(tr('Página {0} de {1}', 2, 9)).toBe('Página 2 de 9');
    setUiLanguageForTest('en');
    expect(tr('Página {0} de {1}', 2, 9)).toBe('Page 2 of 9');
  });
});

describe('choosing a language', () => {
  it('asks for a reload only when the interface language changes and the browser kept it', () => {
    expect(chooseUiLanguage('es')).toBe(false);
    expect(chooseUiLanguage('en')).toBe(true);
    expect(localStorage.getItem(UI_LANGUAGE_KEY)).toBe('en');
    expect(uiLanguage()).toBe('es'); // the page shows the new language after the reload
  });

  it('never reloads into a loop when the browser refuses to store the choice', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    try {
      expect(chooseUiLanguage('en')).toBe(false);
    } finally {
      setItem.mockRestore();
    }
  });

  it('repaints set names live and remembers them', () => {
    const listener = vi.fn();
    const stop = subscribeSetNameLanguage(listener);
    chooseSetNameLanguage('es');
    expect(setNameLanguage()).toBe('es');
    expect(localStorage.getItem(SET_NAME_LANGUAGE_KEY)).toBe('es');
    expect(listener).toHaveBeenCalledTimes(1);
    chooseSetNameLanguage('es');
    expect(listener).toHaveBeenCalledTimes(1);
    stop();
  });

  it('knows whether this browser holds a choice of its own', () => {
    expect(hasStoredChoice()).toBe(false);
    localStorage.setItem(SET_NAME_LANGUAGE_KEY, 'es');
    expect(hasStoredChoice()).toBe(true);
  });
});
