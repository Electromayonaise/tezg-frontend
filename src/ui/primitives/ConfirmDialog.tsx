// The confirmation of a destructive or irreversible action (EXPERIENCE.md → Interaction Primitives): a native
// <dialog>, opened once, that restates the target and the consequence in words. Esc and "Cancelar" close it.
// Never used for a critical step of a purchase or a trade, and never for a refusal.
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Button } from './Button';
import styles from './controls.module.css';

import { tr } from '../../i18n/tr';
export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  /** The consequence in words: "Se eliminará «Promos 2024» y sus 23 cartas. Esto no se puede deshacer." */
  children: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  pending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({ open, title, children, confirmLabel, cancelLabel = tr('Cancelar'), destructive = true, pending = false, onConfirm, onCancel }: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  // Each dialog names itself: a page with several had them all point at one fixed id (QA 2026-12, BL-25).
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      // jsdom has no showModal; fall back to the open attribute there.
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    }
    if (!open && dialog.open) {
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
    }
  }, [open]);
  return (
    <dialog ref={ref} className={styles.dialog} aria-labelledby={titleId} onCancel={(e) => { e.preventDefault(); onCancel(); }}>
      <h2 id={titleId}>{title}</h2>
      <div className={styles.dialogBody}>{children}</div>
      <div className={styles.dialogActions}>
        <Button onClick={onCancel}>{cancelLabel}</Button>
        <Button variant={destructive ? 'destructive' : 'primary'} pending={pending} onClick={onConfirm}>{confirmLabel}</Button>
      </div>
    </dialog>
  );
}
