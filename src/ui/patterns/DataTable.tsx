// {components.data-table} (DESIGN.md; EXPERIENCE.md → Admin tables): a real <table> with a caption and <th scope>,
// numeric columns right-aligned and tabular. Below 768 px each row reflows into a stacked card (CSS); above, a table
// wider than its column scrolls inside a focusable region named by its caption (axe scrollable-region-focusable).
import type { ReactNode } from 'react';
import styles from './patterns.module.css';

export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  numeric?: boolean;
}

/** `hideCaption`: the caption only names the table for assistive tech, when a visible heading right above says the same
 *  (QA 2026-12, CAT-14). */
export function DataTable<T>({ caption, columns, rows, rowKey, empty, hideCaption = false }: { caption: string; columns: readonly Column<T>[]; rows: readonly T[]; rowKey: (row: T) => string; empty?: ReactNode; hideCaption?: boolean }) {
  if (rows.length === 0 && empty) return <>{empty}</>;
  // A region that may scroll sideways must take keyboard focus (axe scrollable-region-focusable, QA 2026-12, BL-19).
  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
    <div className={styles.tableWrap} role="region" aria-label={caption} tabIndex={0}>
      <table className={`${styles.table} ${styles.stacking}`}>
        <caption className={hideCaption ? styles.captionHidden : styles.caption}>{caption}</caption>
        <thead>
          <tr>{columns.map((c) => <th key={c.key} scope="col" className={c.numeric ? styles.num : undefined}>{c.header}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map((c) => <td key={c.key} data-label={c.header} className={c.numeric ? styles.num : undefined}><span className={styles.cellValue}>{c.cell(row)}</span></td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
