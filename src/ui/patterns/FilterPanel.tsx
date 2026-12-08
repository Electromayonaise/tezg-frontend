// The filters under a search box. On a phone they fold into a closed «Filtros» disclosure that counts the active ones,
// so the first results show without scrolling (QA 2026-12, BL-40: Tipo, Idioma and Colección pushed the first card to
// ~645 px at 360 px). From 640 px they stay a plain row.
import type { ReactNode } from 'react';
import { tr } from '../../i18n/tr';
import { useMediaQuery } from '../../lib/media';
import styles from './page.module.css';

/** `label` names a panel that is not filters (the binder's «Opciones de la carpeta»); `className` replaces the row. */
export function FilterPanel({ active = 0, label, className = styles.filterRow, children }: { active?: number; label?: string; className?: string | undefined; children: ReactNode }) {
  const compact = useMediaQuery('(max-width: 639.98px)');
  if (!compact) return <div className={className}>{children}</div>;
  const summary = label ?? (active === 0 ? tr('Filtros') : active === 1 ? tr('Filtros (1 activo)') : tr('Filtros ({0} activos)', active));
  return (
    <details className={styles.filterPanel}>
      <summary>{summary}</summary>
      <div className={className}>{children}</div>
    </details>
  );
}
