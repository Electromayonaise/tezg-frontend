// The error summary (EXPERIENCE.md → Component Patterns → Forms): every field problem at once, each an
// in-page link to its field. It takes focus when a submit leaves it with items, and only then: items that come and go
// while the person fills the form (a document uploaded, a box ticked) never pull focus away (QA batch 2 review). Its title stacks above the list (QA AUTH-06,
// SHOP-09: as a row beside the banner's icon slot the list was squeezed into a narrow column), and an item the form
// has no field for is plain text, never a link to nowhere.
import { useEffect, useId, useRef } from 'react';
import { t } from '../../i18n/es-CO';
import styles from './patterns.module.css';

export interface SummaryItem {
  /** The id of the input the item links to; none for a problem with no field of its own. */
  fieldId?: string | undefined;
  message: string;
}

export function ErrorSummary({ items, title }: { items: SummaryItem[]; title?: string | undefined }) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const count = items.length;
  const submitted = useRef(false);
  useEffect(() => {
    const onSubmit = () => { submitted.current = true; };
    document.addEventListener('submit', onSubmit, true);
    return () => document.removeEventListener('submit', onSubmit, true);
  }, []);
  const signature = items.map((i) => `${i.fieldId ?? ''}${i.message}`).join('|');
  useEffect(() => {
    if (count > 0 && submitted.current) {
      submitted.current = false;
      ref.current?.focus();
    }
  }, [count, signature]);
  if (count === 0) return null;
  return (
    <div ref={ref} className={`${styles.banner} ${styles.refusal} ${styles.summary}`} tabIndex={-1} role="group" aria-labelledby={titleId}>
      <p id={titleId} className={styles.bannerTitle}>{title ?? t.form.summary(count)}</p>
      <ul className={styles.summaryList}>
        {items.map((item) => (
          <li key={`${item.fieldId ?? ''}${item.message}`}>
            {item.fieldId ? (
              <a
                href={`#${item.fieldId}`}
                onClick={(event) => {
                  event.preventDefault();
                  const field = document.getElementById(item.fieldId!);
                  field?.focus();
                  field?.scrollIntoView?.({ block: 'center' });
                }}
              >
                {item.message}
              </a>
            ) : item.message}
          </li>
        ))}
      </ul>
    </div>
  );
}
