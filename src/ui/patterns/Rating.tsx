// {components.rating-summary} and {components.review-card} (DESIGN.md): the average in words and stars, the count,
// and each review with its date and "compra verificada" when it is one.
import { dia } from '../../lib/format';
import { Tag } from '../primitives/controls';
import styles from './patterns.module.css';

import { tr } from '../../i18n/tr';
/** Stars to the nearest half: 4,5 draws four and a half, not five (QA 2026-12, BL-12: REV-03, MAY-15). */
export function Stars({ value, label }: { value: number; label?: string }) {
  const halves = Math.round(Math.min(5, Math.max(0, value)) * 2);
  const full = Math.floor(halves / 2);
  const half = halves % 2 === 1;
  return (
    <span className={styles.stars} role="img" aria-label={label ?? tr('{0} de 5', value.toString().replace('.', ','))}>
      {'★'.repeat(full)}{half && <span className={styles.starHalf}>★</span>}
      <span className={styles.starsOff}>{'★'.repeat(5 - full - (half ? 1 : 0))}</span>
    </span>
  );
}

export function RatingSummary({ averageTenths, count }: { averageTenths: number | null; count: number }) {
  if (averageTenths === null || count === 0) return <p className={styles.meta}>{tr('Todavía no tiene reseñas.')}</p>;
  const avg = averageTenths / 10;
  return (
    <p className={styles.rating}>
      <Stars value={avg} /> <strong>{avg.toFixed(1).replace('.', ',')}</strong> {' '}{tr('de 5 ·')}{' '}{count === 1 ? tr('1 reseña') : tr('{0} reseñas', count)}
    </p>
  );
}

export function ReviewCard({ rating, text, createdAt, editedAt, purchaseVerified }: { rating: number; text: string; createdAt: string; editedAt: string | null; purchaseVerified: boolean }) {
  return (
    <article className={styles.review}>
      <p><Stars value={rating} /> <span className={styles.meta}>{dia(createdAt)}{editedAt ? tr(' · editada') : ''}</span>{purchaseVerified && <> <Tag>{tr('Compra verificada')}</Tag></>}</p>
      {text && <p>{text}</p>}
    </article>
  );
}
