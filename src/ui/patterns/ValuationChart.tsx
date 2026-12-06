// {components.valuation-chart} (DESIGN.md; EXPERIENCE.md → Accessibility Floor → Charts): one ink line, dashed where
// a point is stale, an SVG with role="img" and a summary sentence, and "Ver como tabla" exposing the whole series.
// CRT/VHS draws the same series in block characters; the table is the same in every look.
import { useId, useState } from 'react';
import { cop, dia } from '../../lib/format';
import { useTheme } from '../../theme/ThemeProvider';
import { AsciiChart } from '../ascii/AsciiArt';
import styles from './patterns.module.css';

import { tr } from '../../i18n/tr';
export interface ChartPoint {
  at: string;
  cop: number;
  stale?: boolean;
}

export function ValuationChart({ points, label }: { points: readonly ChartPoint[]; label: string }) {
  const { look } = useTheme();
  const [table, setTable] = useState(false);
  const tableId = useId();
  if (points.length === 0) return null;
  const first = points[0]!;
  const last = points[points.length - 1]!;
  const change = first.cop === 0 ? 0 : ((last.cop - first.cop) / first.cop) * 100;
  const summary = tr('{0} entre el {1} y el {2}: de {3} a {4}, {5}{6} %', label, dia(first.at), dia(last.at), cop(first.cop), cop(last.cop), change >= 0 ? '+' : '−', Math.abs(change).toFixed(2).replace('.', ','));

  const W = 640;
  const H = 200;
  const min = Math.min(...points.map((p) => p.cop));
  const max = Math.max(...points.map((p) => p.cop));
  const span = max - min || 1;
  const x = (i: number) => (points.length === 1 ? W / 2 : (i / (points.length - 1)) * (W - 20) + 10);
  const y = (v: number) => H - 14 - ((v - min) / span) * (H - 28);
  const segments = points.slice(1).map((p, i) => ({ from: points[i]!, to: p, i, stale: Boolean(p.stale || points[i]!.stale) }));

  return (
    <div className={styles.chart}>
      {look.theme === 'crt' ? (
        <div role="img" aria-label={summary}><AsciiChart values={points.map((p) => p.cop)} /></div>
      ) : (
        <svg role="img" aria-label={summary} viewBox={`0 0 ${W} ${H}`} className={styles.chartSvg} preserveAspectRatio="none">
          {segments.map((s) => (
            <line key={s.i} x1={x(s.i)} y1={y(s.from.cop)} x2={x(s.i + 1)} y2={y(s.to.cop)} stroke="currentColor" strokeWidth={2.5}
              strokeDasharray={s.stale ? '6 5' : undefined} vectorEffect="non-scaling-stroke" />
          ))}
          <circle cx={x(points.length - 1)} cy={y(last.cop)} r={4} className={styles.chartDot} />
        </svg>
      )}
      <p className={styles.meta}>{summary}</p>
      <button type="button" className={styles.linkButton} aria-expanded={table} aria-controls={tableId} onClick={() => setTable((v) => !v)}>
        {table ? tr('Ocultar tabla') : tr('Ver como tabla')}
      </button>
      <div id={tableId} hidden={!table}>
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
