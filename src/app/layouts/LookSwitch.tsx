// The look switch in the header (THEMES.md §1): style, mode (Classic only), effects, and the two languages
// (decision log Impl-2 #67). Native radios in a native disclosure, so it works by keyboard and screen reader with
// no script beyond the change handler.
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { saveToAccount } from '../../api/preferences';
import { SESSION_KEY, useViewer, type Viewer } from '../../api/session';
import { useTheme } from '../../theme/ThemeProvider';
import { t } from '../../i18n/es-CO';
import {
  chooseSetNameLanguage, chooseUiLanguage, preferences, setNameLanguage, subscribeSetNameLanguage, uiLanguage,
  type Preferences,
} from '../../i18n/language';
import { tr } from '../../i18n/tr';
import styles from './layouts.module.css';

export function LookSwitch({ inDrawer = false }: { inDrawer?: boolean }) {
  const { look, stored, choose } = useTheme();
  const disclosure = useRef<HTMLDetailsElement>(null);
  // In the header the panel floats over the page, so Escape and a click elsewhere close it, as any menu does
  // (QA 2026-12, BL-27). In the drawer it opens in place and the drawer's own Escape closes everything.
  useEffect(() => {
    if (inDrawer) return;
    const onKey = (e: KeyboardEvent) => {
      const el = disclosure.current;
      if (e.key !== 'Escape' || !el?.open) return;
      el.open = false;
      el.querySelector('summary')?.focus();
    };
    const onPointer = (e: PointerEvent) => {
      const el = disclosure.current;
      if (el?.open && !el.contains(e.target as Node)) el.open = false;
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onPointer); };
  }, [inDrawer]);
  const modeChoice = stored.mode ?? 'system';
  const viewer = useViewer();
  const client = useQueryClient();
  const setNames = useSyncExternalStore(subscribeSetNameLanguage, setNameLanguage);

  // The browser takes the choice at once; a signed-in account saves it too, so another device adopts it at sign-in.
  // If the account cannot be reached the browser still keeps the choice.
  async function saveForAccount(next: Preferences) {
    const signedIn: Viewer | null | undefined = viewer.data;
    if (!signedIn) return;
    try {
      const saved = await saveToAccount(next);
      client.setQueryData<Viewer | null>(SESSION_KEY, (v) => (v ? { ...v, preferences: saved } : v));
    } catch {
      // kept in this browser only
    }
  }
  const pickSetNames = (language: Preferences['setNameLanguage']) => {
    chooseSetNameLanguage(language);
    void saveForAccount(preferences());
  };
  const pickUi = async (language: Preferences['uiLanguage']) => {
    await saveForAccount({ ...preferences(), uiLanguage: language });
    // Every text is built when its module loads, so another interface language needs a fresh page.
    if (chooseUiLanguage(language)) globalThis.location.reload();
  };

  return (
    <details ref={disclosure} className={styles.lookSwitch} data-in-drawer={inDrawer || undefined}>
      <summary>
        <svg className={styles.lookIcon} viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" focusable="false"><circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M10 2a8 8 0 0 1 0 16Z" fill="currentColor" /></svg>
        <span className={styles.lookLabel}>{t.look.label}</span>
      </summary>
      <div className={styles.lookPanel}>
        <fieldset>
          <legend>{t.look.theme}</legend>
          <Radio name="look-theme" value="classic" label={t.look.classic} checked={look.theme === 'classic'} onSelect={() => choose({ theme: 'classic' })} />
          <Radio name="look-theme" value="crt" label={t.look.crt} checked={look.theme === 'crt'} onSelect={() => choose({ theme: 'crt' })} />
        </fieldset>
        {look.theme === 'classic' && (
          <fieldset>
            <legend>{t.look.mode}</legend>
            <Radio name="look-mode" value="system" label={t.look.system} checked={modeChoice === 'system'} onSelect={() => choose({ followDevice: true })} />
            <Radio name="look-mode" value="light" label={t.look.light} checked={modeChoice === 'light'} onSelect={() => choose({ mode: 'light' })} />
            <Radio name="look-mode" value="dark" label={t.look.dark} checked={modeChoice === 'dark'} onSelect={() => choose({ mode: 'dark' })} />
          </fieldset>
        )}
        <fieldset>
          <legend>{t.look.effects}</legend>
          <Radio name="look-effects" value="full" label={t.look.effectsFull} checked={look.effects === 'full'} onSelect={() => choose({ effects: 'full' })} />
          <Radio name="look-effects" value="reduced" label={t.look.effectsReduced} checked={look.effects === 'reduced'} onSelect={() => choose({ effects: 'reduced' })} />
          <Radio name="look-effects" value="off" label={t.look.effectsOff} checked={look.effects === 'off'} onSelect={() => choose({ effects: 'off' })} />
        </fieldset>
        <fieldset>
          <legend>{t.look.language}</legend>
          {/* Each language is named in itself, so a reader lost in the other one still finds theirs. */}
          <Radio name="look-language" value="es" lang="es" label="Español" checked={uiLanguage() === 'es'} onSelect={() => void pickUi('es')} />
          <Radio name="look-language" value="en" lang="en" label="English" checked={uiLanguage() === 'en'} onSelect={() => void pickUi('en')} />
        </fieldset>
        <fieldset>
          <legend>{t.look.setNames}</legend>
          <Radio name="look-set-names" value="en" label={tr('Inglés')} checked={setNames === 'en'} onSelect={() => pickSetNames('en')} />
          <Radio name="look-set-names" value="es" label={tr('Español')} checked={setNames === 'es'} onSelect={() => pickSetNames('es')} />
        </fieldset>
      </div>
    </details>
  );
}

function Radio({ name, value, label, lang, checked, onSelect }: { name: string; value: string; label: string; lang?: string; checked: boolean; onSelect: () => void }) {
  return (
    <label className={styles.radio} lang={lang}>
      <input type="radio" name={name} value={value} checked={checked} onChange={onSelect} />
      {label}
    </label>
  );
}
