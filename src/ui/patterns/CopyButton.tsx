// Copy to clipboard (EXPERIENCE.md → Component Patterns): a secondary "Copiar"; on success "Copiado" for 3 s in the
// polite live region; if the clipboard is denied, the text is selected in a read-only field with "Selecciona y
// copia el texto".
import { useRef, useState } from 'react';
import { Button } from '../primitives/Button';
import { useAnnouncer } from '../primitives/LiveRegion';
import styles from './page.module.css';

import { tr } from '../../i18n/tr';
export function CopyButton({ text, label = tr('Copiar') }: { text: string; label?: string }) {
  const { announce } = useAnnouncer();
  const [state, setState] = useState<'idle' | 'copied' | 'manual'>('idle');
  const field = useRef<HTMLTextAreaElement>(null);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
      announce(tr('Copiado'));
      setTimeout(() => setState('idle'), 3000);
    } catch {
      setState('manual');
      queueMicrotask(() => field.current?.select());
    }
  };
  return (
    <span>
      <Button onClick={() => void copy()}>{state === 'copied' ? tr('Copiado') : label}</Button>
      {state === 'manual' && (
        <>
          <label className={styles.meta} htmlFor="copy-manual">{tr('Selecciona y copia el texto')}</label>
          <textarea id="copy-manual" ref={field} readOnly value={text} className={styles.copyBox} rows={4} />
        </>
      )}
    </span>
  );
}
