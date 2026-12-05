// A card's price history, one line per platform (decision log Impl-2 #57), in the manner of PriceCharting: time runs
// left to right over the chosen window, each platform's line holds its price until the next observation, and the
// latest price of each sits at the right edge as a direct label, so no legend lookup is needed. The accessibility
// floor of {components.valuation-chart} holds: an SVG with role="img" and a summary sentence, and "Ver como tabla"
// exposing every observation. CRT/VHS draws each platform in block characters.
import { useId, useState } from 'react';
import { cop, dia } from '../../lib/format';
import { useTheme } from '../../theme/ThemeProvider';
import { AsciiChart } from '../ascii/AsciiArt';
import styles from './patterns.module.css';

export interface PriceSeries {
  /** "TCGplayer". */
  label: string;
  points: readonly { at: string; cop: number }[];
}

const W = 640;
const H = 220;
const PAD = 12;
// The chart's CSS scales the type so these columns fill its width at any screen size.
const COLUMNS = 80;
const STROKES = ['var(--accent)', 'var(--contrast)'] as const;
const DASHES = [undefined, '7 4'] as const;

export function PriceHistoryChart({ series, from, to, label }: { series: readonly PriceSeries[]; from: string; to: string; label: string }) {
  const { look } = useTheme();
  const [table, setTable] = useState(false);
  const tableId = useId();
  // Oldest first, whatever order the caller sent: the step line and the block columns walk forward in time.
  const drawn = series
    .filter((s) => s.points.length > 0)
    .map((s) => ({ ...s, points: [...s.points].sort((a, b) => a.at.localeCompare(b.at)) }));
  if (drawn.length === 0) return null;

  const start = new Date(from).getTime();
  const end = new Date(to).getTime();
  const values = drawn.flatMap((s) => s.points.map((p) => p.cop));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || Math.max(1, max * 0.1);
  const low = max === min ? min - span / 2 : min;
  const x = (at: string) => PAD + ((Math.min(end, Math.max(start, new Date(at).getTime())) - start) / (end - start || 1)) * (W - 2 * PAD);
  const y = (v: number) => H - PAD - ((v - low) / span) * (H - 2 * PAD);
  // A step line: the price holds until the next observation, then moves; the last one holds to the window's end.
  const path = (points: PriceSeries['points']) =>
    points.map((p, i) => `${i === 0 ? 'M' : 'H'}${x(p.at).toFixed(1)}${i === 0 ? ' ' : ' V'}${y(p.cop).toFixed(1)}`).join(' ') + ` H${W - PAD}`;

  // The block chart samples the same step line at even times across the window, so its columns follow time as the SVG
  // does instead of one column per observation; a column before the first observation stays blank. The last column
  // is the window's end and the first observation counts from its own column, so a lone price still shows.
  const columns = (points: PriceSeries['points']) => {
    const times = points.map((p) => new Date(p.at).getTime());
    const firstColumn = Math.min(COLUMNS - 1, Math.floor(((Math.max(start, times[0]!) - start) / (end - start || 1)) * (COLUMNS - 1)));
    const out: (number | null)[] = [];
    let j = 0;
    for (let c = 0; c < COLUMNS; c++) {
      if (c < firstColumn) { out.push(null); continue; }
      const t = start + ((end - start) * c) / (COLUMNS - 1);
      while (j + 1 < points.length && times[j + 1]! <= t) j++;
      out.push(points[j]!.cop);
    }
    return out;
  };

  const sentence = (s: PriceSeries) => {
    const first = s.points[0]!;
    const last = s.points[s.points.length - 1]!;
    return `${s.label}: de ${cop(first.cop)} a ${cop(last.cop)}`;
  };
  const summary = `${label} del ${dia(from)} al ${dia(to)}. ${drawn.map(sentence).join('; ')}.`;
  const rows = drawn
    .flatMap((s) => s.points.map((p) => ({ ...p, platform: s.label })))
    .sort((a, b) => b.at.localeCompare(a.at));

  return (
    <div className={styles.chart}>
      {look.theme === 'crt' ? (
        <div role="img" aria-label={summary}>
          {drawn.map((s) => (
            <div key={s.label}><span className={styles.meta}>{s.label}</span><AsciiChart values={columns(s.points)} /></div>
          ))}
        </div>
      ) : (
        <svg role="img" aria-label={summary} viewBox={`0 0 ${W} ${H}`} className={styles.chartSvg} preserveAspectRatio="none">
          {[0.25, 0.5, 0.75].map((f) => (
            <line key={f} x1={PAD} x2={W - PAD} y1={PAD + f * (H - 2 * PAD)} y2={PAD + f * (H - 2 * PAD)} className={styles.chartGrid} vectorEffect="non-scaling-stroke" />
          ))}
          {drawn.map((s, i) => (
            <path key={s.label} d={path(s.points)} fill="none" stroke={STROKES[i % 2]} strokeWidth={2.5} strokeDasharray={DASHES[i % 2]}
              strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          ))}
        </svg>
      )}
      <div className={styles.chartAxis} aria-hidden="true">
        <span>{dia(from)}</span>
        <span>{cop(min)} – {cop(max)}</span>
        <span>{dia(to)}</span>
      </div>
      <ul className={styles.chartKey} aria-label="Último precio de cada plataforma">
        {drawn.map((s, i) => (
          <li key={s.label}>
            <svg width="28" height="10" aria-hidden="true" className={styles.chartSwatch}>
              <line x1="0" y1="5" x2="28" y2="5" stroke={STROKES[i % 2]} strokeWidth={3} strokeDasharray={DASHES[i % 2]} />
            </svg>
            {s.label} <strong>{cop(s.points[s.points.length - 1]!.cop)}</strong>
          </li>
        ))}
      </ul>
      <button type="button" className={styles.linkButton} aria-expanded={table} aria-controls={tableId} onClick={() => setTable((v) => !v)}>
        {table ? 'Ocultar tabla' : 'Ver como tabla'}
      </button>
      <div id={tableId} hidden={!table} className={styles.tableWrap}>
        <table className={styles.table}>
          <caption className={styles.caption}>{label}</caption>
          <thead><tr><th scope="col">Fecha</th><th scope="col">Plataforma</th><th scope="col" className={styles.num}>Precio</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.platform}-${r.at}`}><td>{dia(r.at)}</td><td>{r.platform}</td><td className={styles.num}>{cop(r.cop)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
