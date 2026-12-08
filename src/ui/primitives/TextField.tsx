// A labelled input (EXPERIENCE.md → Accessibility Floor → Forms): a visible <label>, the constraint stated
// before typing, and the error tied to the input with aria-describedby.
import { useId, useState, type InputHTMLAttributes, type Ref } from 'react';
import styles from './primitives.module.css';

import { tr } from '../../i18n/tr';

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label: string;
  /** The constraint, shown before typing ("Mínimo 10 caracteres"). */
  hint?: string | undefined;
  error?: string | undefined;
  id?: string;
  ref?: Ref<HTMLInputElement>;
  /** A password field gets a «Mostrar» toggle, so a person can check what they typed (QA 2026-12, BL-17). */
  reveal?: boolean;
}

// What a phone keyboard should do for each kind of field (QA 2026-12, BL-14): an e-mail never starts with a capital
// or gets "corrected", a name is capitalized word by word, a phone opens the dial pad. Explicit props still win.
function keyboardDefaults(type: string | undefined, autoComplete: string | undefined): InputHTMLAttributes<HTMLInputElement> {
  if (type === 'email' || autoComplete === 'email' || autoComplete === 'username') {
    return { autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false };
  }
  if (type === 'password') return { autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false };
  if (type === 'number') return { inputMode: 'numeric' };
  if (type === 'tel') return { inputMode: 'tel', autoCorrect: 'off', spellCheck: false };
  if (autoComplete === 'name' || autoComplete === 'nickname') return { autoCapitalize: 'words', autoCorrect: 'off' };
  return {};
}

export function TextField({ label, hint, error, id, className, ref, reveal = false, ...rest }: TextFieldProps) {
  const generated = useId();
  const [shown, setShown] = useState(false);
  const revealing = reveal && rest.type === 'password';
  const inputId = id ?? generated;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;
  return (
    <div className={[styles.field, className].filter(Boolean).join(' ')}>
      <label className={styles.label} htmlFor={inputId}>{label}</label>
      {hint && <p id={hintId} className={styles.hint}>{hint}</p>}
      {revealing ? (
        <div className={styles.withReveal}>
          <input
            {...keyboardDefaults(rest.type, rest.autoComplete)}
            {...rest}
            type={shown ? 'text' : 'password'}
            ref={ref}
            id={inputId}
            className={styles.input}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
          />
          <button type="button" className={styles.reveal} aria-pressed={shown} aria-controls={inputId} onClick={() => setShown((v) => !v)}>
            {tr('Mostrar')}{' '}<span className={styles.revealName}>{label.toLowerCase()}</span>
          </button>
        </div>
      ) : (
        <input
          {...keyboardDefaults(rest.type, rest.autoComplete)}
          {...rest}
          ref={ref}
          id={inputId}
          className={styles.input}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
        />
      )}
      {error && <p id={errorId} className={styles.fieldError}>{error}</p>}
    </div>
  );
}
