// {components.valuation-chart} (DESIGN.md; EXPERIENCE.md → Accessibility Floor → Charts): the collection's value over
// time, a summary sentence, and "Ver como tabla" exposing the whole series. QA 2026-12 (BL-46, decision log Impl-2
// #76): it draws the card page's price chart, with a peso axis, dates and a fixed height in every look, where it was a
// stretched SVG without axes (COL-09, IPD-02) and, in CRT, block characters 2 px tall on a phone (COL-06). The
// segments that touch a stale price are dotted.
import { useId, useState } from 'react';
import { cop, dia } from '../../lib/format';
import { PriceHistoryChart } from './PriceHistoryChart';
import styles from './patterns.module.css';

import { tr } from '../../i18n/tr';
export interface ChartPoint {
  at: string;
  cop: number;
  stale?: boolean;
}

export function ValuationChart({ points, label }: { points: readonly ChartPoint[]; label: string }) {
  const [table, setTable] = useState(false);
  const tableId = useId();
  if (points.length === 0) return null;
  const first = points[0]!;
  const last = points[points.length - 1]!;
  const change = first.cop === 0 ? 0 : ((last.cop - first.cop) / first.cop) * 100;
  const summary = tr('{0} entre el {1} y el {2}: de {3} a {4}, {5}{6} %', label, dia(first.at), dia(last.at), cop(first.cop), cop(last.cop), change >= 0 ? '+' : '−', Math.abs(change).toFixed(2).replace('.', ','));

  return (
    <div className={styles.chart}>
      <PriceHistoryChart
        series={[{ label, points }]}
        from={first.at}
        to={last.at}
        label={label}
        table={false}
        keyLabel={tr('Último valor')}
        lone={(at) => tr('Empezamos a seguir el valor de tu colección el {0}. En unos días verás si sube o baja.', dia(at))}
      />
      {points.length > 1 && <p className={styles.meta}>{summary}</p>}
      <button type="button" className={styles.linkButton} aria-expanded={table} aria-controls={tableId} onClick={() => setTable((v) => !v)}>
        {table ? tr('Ocultar tabla') : tr('Ver como tabla')}
      </button>
      {/* A scrolling region takes focus so a keyboard can scroll it (axe scrollable-region-focusable). */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <div id={tableId} hidden={!table} className={`${styles.tableWrap} ${styles.tableScroll}`} role="region" aria-label={tr('{0}, en tabla', label)} tabIndex={0}>
        <table className={styles.table}>
          <caption className={styles.caption}>{label}</caption>
          <thead><tr><th scope="col">{tr('Fecha')}</th><th scope="col" className={styles.num}>{tr('Valor')}</th><th scope="col">{tr('Nota')}</th></tr></thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.at}><td>{dia(p.at)}</td><td className={styles.num}>{cop(p.cop)}</td><td>{p.stale ? tr('precio desactualizado') : ''}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
