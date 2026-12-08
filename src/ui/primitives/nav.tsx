// Navigation within a page: tab-like links (each tab is its own URL, so Back works and a tab is shareable) and
// pagination driven by the URL's `pagina` (or a cursor list). In CRT/VHS the buttons read ◀◀ REW and FF ▶▶.
import { Link, useLocation } from 'react-router';
import { Osd } from './Osd';
import { Button } from './Button';
import styles from './controls.module.css';

import { tr } from '../../i18n/tr';
/**
 * The link a section's navigation marks as current: the longest `to` that is the page's path or a folder above it,
 * so an order detail keeps "Pedidos" marked and "Entregas fallidas" wins over "Catálogo" (QA 2026-12, BL-20).
 */
export function currentLink(pathname: string, targets: readonly string[]): string | undefined {
  const trim = (path: string) => path.split('?')[0]!.replace(/\/+$/, '') || '/';
  const here = trim(pathname);
  let best: string | undefined;
  for (const to of targets) {
    const base = trim(to);
    const under = here === base || here.startsWith(base === '/' ? '/' : `${base}/`);
    if (under && (best === undefined || base.length > trim(best).length)) best = to;
  }
  return best;
}

export function TabNav({ label, tabs }: { label: string; tabs: readonly { to: string; label: string; count?: number | undefined }[] }) {
  const { pathname } = useLocation();
  const current = currentLink(pathname, tabs.map((t) => t.to));
  return (
    <nav aria-label={label} className={styles.tabs}>
      <ul>
        {tabs.map((tab) => (
          <li key={tab.to}>
            <Link to={tab.to} aria-current={tab.to === current ? 'page' : undefined} className={tab.to === current ? styles.tabActive : undefined}>
              {tab.label}
              {tab.count !== undefined && tab.count > 0 && <span className={styles.count}> {tab.count}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export interface PagerProps {
  hasPrevious: boolean;
  hasNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
  /** "Página 2 de 5", or "Página 2" when the total is unknown. */
  status?: string;
}

export function Pager({ hasPrevious, hasNext, onPrevious, onNext, status }: PagerProps) {
  if (!hasPrevious && !hasNext) return null;
  return (
    <nav aria-label={tr('Paginación')} className={styles.pager}>
      {hasPrevious ? <Button onClick={onPrevious}><span aria-hidden="true" className={styles.pagerArrow}>‹</span><span className={styles.pagerWords}><Osd>{tr('◀◀ REW')}</Osd> {' '}{tr('Anterior')}</span></Button> : <span />}
      {status && <span className={styles.pagerStatus}>{status}</span>}
      {hasNext ? <Button onClick={onNext}><span className={styles.pagerWords}>{tr('Siguiente')}{' '}<Osd>{tr('FF ▶▶')}</Osd></span><span aria-hidden="true" className={styles.pagerArrow}>›</span></Button> : <span />}
    </nav>
  );
}
