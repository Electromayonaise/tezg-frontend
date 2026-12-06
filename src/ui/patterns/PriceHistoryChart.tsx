// A card's price history in the manner of PriceCharting (decision log Impl-2 #57, #66): bars and lines on one peso
// axis that starts at zero. Each bar is a period (a day over 30 days, a week over 90, a month over a year) and stands
// for the average of the platforms' prices at the period's close; each platform is a line through the same periods.
// A price holds until the next observation, so a period without one shows the last known price. The y axis reads in
// pesos and the x axis in dates. Hover, or focus and the arrow keys, show one period's figures; "Ver como tabla"
// lists every observation. The plot is a slider over the periods, whose value text reads the chosen period's
// figures. Every look draws the same SVG with its own chart tokens (--chart-1, --chart-2, --chart-bar).
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import { cop, dia } from '../../lib/format';
import styles from './patterns.module.css';

import { tr } from '../../i18n/tr';
export interface PriceSeries {
  /** "TCGplayer". */
  label: string;
  /** The platform's fixed colour slot (0 or 1), so a platform keeps its colour whichever others are drawn. */
  slot?: number;
  points: readonly { at: string; cop: number }[];
}

export type Period = 'day' | 'week' | 'month';

const HEIGHT = 240;
const TOP = 12;
const BOTTOM = 26;
const RIGHT = 8;
const GAP = 2;
const MAX_BAR = 36;
const STROKES = ['var(--chart-1)', 'var(--chart-2)'] as const;
const DASHES = [undefined, '6 4'] as const;
// Bogotá has no daylight saving: its calendar is UTC shifted back five hours.
const BOGOTA_MS = 5 * 3_600_000;
const DAY_MS = 86_400_000;

/** A day over a month, a week over a quarter, a month beyond. */
export function periodOf(from: string, to: string): Period {
  const days = (new Date(to).getTime() - new Date(from).getTime()) / DAY_MS;
  return days <= 31 ? 'day' : days <= 120 ? 'week' : 'month';
}

/** The start of the Bogotá day, Monday-led week or month that holds `t`, and the start of the next one. */
function bounds(t: number, period: Period): { start: number; end: number } {
  const local = new Date(t - BOGOTA_MS);
  const y = local.getUTCFullYear();
  const m = local.getUTCMonth();
  const d = local.getUTCDate();
  if (period === 'month') return { start: Date.UTC(y, m, 1) + BOGOTA_MS, end: Date.UTC(y, m + 1, 1) + BOGOTA_MS };
  const back = period === 'week' ? (local.getUTCDay() + 6) % 7 : 0;
  const start = Date.UTC(y, m, d - back) + BOGOTA_MS;
  return { start, end: start + (period === 'week' ? 7 : 1) * DAY_MS };
}

export interface Bucket {
  start: number;
  end: number;
  /** Each series' price at the period's close, in the order of `series`; null before its first observation. */
  values: (number | null)[];
  /** The average of the values that exist; null when none does. */
  average: number | null;
}

/** The calendar periods from `from` to `to`, each with every series' closing price and their average. */
export function bucketize(series: readonly PriceSeries[], from: string, to: string, period: Period): Bucket[] {
  const end = new Date(to).getTime();
  const sorted = series.map((s) => s.points.map((p) => ({ t: new Date(p.at).getTime(), cop: p.cop })).sort((a, b) => a.t - b.t));
  const cursors = sorted.map(() => -1);
  const out: Bucket[] = [];
  for (let b = bounds(new Date(from).getTime(), period); b.start <= end; b = bounds(b.end, period)) {
    const close = b.end;
    const values = sorted.map((points, i) => {
      while (cursors[i]! + 1 < points.length && points[cursors[i]! + 1]!.t < close) cursors[i]!++;
      return cursors[i]! >= 0 ? points[cursors[i]!]!.cop : null;
    });
    const present = values.filter((v): v is number => v !== null);
    out.push({ ...b, values, average: present.length ? present.reduce((a, v) => a + v, 0) / present.length : null });
  }
  return out;
}

/** The y axis: a round step and a top at or above `max`, with ticks from zero. */
export function yTicks(max: number): number[] {
  const rough = Math.max(1, max) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((f) => f * power).find((s) => s >= rough)!;
  const ticks = [0];
  while (ticks.length < 2 || ticks[ticks.length - 1]! < max) ticks.push(ticks[ticks.length - 1]! + step);
  return ticks;
}

const shortDay = (t: number) => dia(t).replace(/ \d{4}$/, '');
const monthOf = (t: number) => dia(t).split(' ').slice(1).join(' ');
const tickLabel = (t: number, period: Period) => (period === 'month' ? monthOf(t) : shortDay(t));
const periodLabel = (b: Bucket, period: Period) =>
  period === 'month' ? monthOf(b.start) : period === 'week' ? tr('Semana del {0}', dia(b.start)) : dia(b.start);

/** A bar whose top corners are rounded and whose base sits square on the axis. */
function barPath(x: number, y: number, w: number, base: number): string {
  const r = Math.max(0, Math.min(4, w / 2, base - y));
  return `M${x},${base} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${base} Z`;
}

/** The chart's width in CSS pixels, so text and strokes keep their size at any screen width. */
function useWidth(): [(node: HTMLDivElement | null) => void, number] {
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(640);
  useEffect(() => {
    if (!node || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      const w = Math.round(entry!.contentRect.width);
      if (w > 0) setWidth(w);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [node]);
  return [setNode, width];
}

/**
 * The widest y-axis label as drawn, so the plot starts clear of it in every look's font (the CRT mono is wider).
 * Measured after each render and again when the page changes its look or its web fonts finish loading.
 */
function useLabelWidth(): [RefObject<SVGGElement | null>, number] {
  const ref = useRef<SVGGElement | null>(null);
  const [width, setWidth] = useState(0);
  const measure = useCallback(() => {
    const node = ref.current;
    if (!node || typeof node.getBBox !== 'function') return;
    const w = Math.ceil(node.getBBox().width);
    if (w > 0) setWidth(w);
  }, []);
  useLayoutEffect(measure);
  useEffect(() => {
    const observer = new MutationObserver(measure);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-mode'] });
    void document.fonts?.ready.then(measure);
    return () => observer.disconnect();
  }, [measure]);
  return [ref, width];
}

export function PriceHistoryChart({ series, from, to, label }: { series: readonly PriceSeries[]; from: string; to: string; label: string }) {
  const [table, setTable] = useState(false);
  const [active, setActive] = useState<number | null>(null);
  const tableId = useId();
  const summaryId = useId();
  const [wrap, width] = useWidth();
  const [labels, labelWidth] = useLabelWidth();
  const drawn = series.filter((s) => s.points.length > 0);
  if (drawn.length === 0) return null;

  const period = periodOf(from, to);
  const buckets = bucketize(drawn, from, to, period);
  // Prices that all fall after the window's last period leave nothing to draw, as no prices at all do.
  if (!buckets.some((b) => b.average !== null)) return null;
  const slots = drawn.map((s, i) => (s.slot ?? i) % STROKES.length);
  const several = drawn.length > 1;
  const ticks = yTicks(Math.max(...buckets.flatMap((b) => b.values.filter((v): v is number => v !== null))));
  const top = ticks[ticks.length - 1]!;
  const left = (labelWidth || Math.max(...ticks.map((t) => cop(t).length)) * 8) + 10;
  const plotW = Math.max(40, width - left - RIGHT);
  const base = HEIGHT - BOTTOM;
  const band = plotW / buckets.length;
  const barW = Math.max(1, Math.min(MAX_BAR, band - GAP));
  const cx = (i: number) => left + band * (i + 0.5);
  const y = (v: number) => base - (v / top) * (base - TOP);

  const line = (k: number) => {
    let d = '';
    let open = false;
    buckets.forEach((b, i) => {
      const v = b.values[k];
      if (v == null) { open = false; return; }
      d += `${open ? 'L' : 'M'}${cx(i).toFixed(1)},${y(v).toFixed(1)} `;
      open = true;
    });
    return d.trim();
  };
  const lone = (k: number) => buckets.filter((b) => b.values[k] != null).length === 1;
  const firstDrawn = buckets.findIndex((b) => b.average !== null);
  const lastDrawn = buckets.length - 1 - [...buckets].reverse().findIndex((b) => b.average !== null);
  const labelEvery = Math.max(1, Math.ceil(buckets.length / Math.max(2, Math.floor(plotW / 72))));

  const pick = (event: PointerEvent<SVGRectElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const i = Math.floor(((event.clientX - box.left) / box.width) * buckets.length);
    setActive(Math.min(buckets.length - 1, Math.max(0, i)));
  };
  const keys = (event: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, (i: number) => number> = {
      ArrowLeft: (i) => i - 1, ArrowRight: (i) => i + 1, Home: () => firstDrawn, End: () => lastDrawn,
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    setActive((i) => Math.min(lastDrawn, Math.max(firstDrawn, move(i ?? lastDrawn))));
  };

  const ordered = (s: PriceSeries) => [...s.points].sort((a, b) => a.at.localeCompare(b.at));
  const sentence = (s: PriceSeries) => {
    const points = ordered(s);
    return tr('{0}: de {1} a {2}', s.label, cop(points[0]!.cop), cop(points[points.length - 1]!.cop));
  };
  const by = period === 'day' ? tr('día') : period === 'week' ? 'semana' : 'mes';
  const summary = tr('{0} del {1} al {2}, por {3}{4}. {5}.', label, dia(from), dia(to), by, several ? '; las barras son el promedio de las plataformas' : '', drawn.map(sentence).join('; '));
  const rows = drawn
    .flatMap((s) => s.points.map((p) => ({ ...p, platform: s.label })))
    .sort((a, b) => b.at.localeCompare(a.at));
  const current = active === null ? null : buckets[active]!;
  const shown = buckets[active ?? lastDrawn]!;
  const valueText = [
    periodLabel(shown, period),
    ...drawn.map((s, k) => `${s.label} ${shown.values[k] == null ? tr('sin precio') : cop(shown.values[k]!)}`),
    ...(several && shown.average !== null ? [`promedio ${cop(shown.average)}`] : []),
  ].join(', ');
  const at = active === null ? 0 : cx(active);

  return (
    <div className={styles.chart}>
      <div
        ref={wrap}
        className={styles.chartPlot}
        tabIndex={0}
        role="slider"
        aria-label={tr('{0}: usa las flechas para recorrer los períodos', label)}
        aria-describedby={summaryId}
        aria-valuemin={firstDrawn}
        aria-valuemax={lastDrawn}
        aria-valuenow={active ?? lastDrawn}
        aria-valuetext={valueText}
        onKeyDown={keys}
        onFocus={() => setActive((i) => i ?? lastDrawn)}
        onBlur={() => setActive(null)}
      >
        <p id={summaryId} hidden>{summary}</p>
        <svg aria-hidden="true" width={width} height={HEIGHT} className={styles.chartCanvas}>
          {ticks.map((t) => (
            <line key={t} x1={left} x2={left + plotW} y1={y(t)} y2={y(t)} className={t === 0 ? styles.chartBase : styles.chartGrid} />
          ))}
          <g ref={labels}>
            {ticks.map((t) => (
              <text key={t} x={left - 6} y={y(t)} dy="0.32em" textAnchor="end" className={styles.chartTick}>{cop(t)}</text>
            ))}
          </g>
          {buckets.map((b, i) =>
            b.average === null ? null : (
              <path key={b.start} d={barPath(cx(i) - barW / 2, y(b.average), barW, base)}
                className={i === active ? `${styles.chartBar} ${styles.chartBarActive}` : styles.chartBar} />
            ),
          )}
          {buckets.map((b, i) =>
            i % labelEvery === 0 ? (
              <text key={b.start} x={cx(i)} y={base + 18} textAnchor={i === 0 && band < 40 ? 'start' : 'middle'} className={styles.chartTick}>
                {tickLabel(b.start, period)}
              </text>
            ) : null,
          )}
          {current && <line x1={at} x2={at} y1={TOP} y2={base} className={styles.chartCross} />}
          {drawn.map((s, k) => (
            <g key={s.label} className={styles.chartLine}>
              <path d={line(k)} fill="none" stroke={STROKES[slots[k]!]} strokeWidth={2} strokeDasharray={DASHES[slots[k]!]} strokeLinejoin="round" strokeLinecap="round" />
              {buckets.map((b, i) => {
                const v = b.values[k];
                return v != null && (i === active || lone(k)) ? (
                  <circle key={b.start} cx={cx(i)} cy={y(v)} r={4} fill={STROKES[slots[k]!]} className={styles.chartPoint} />
                ) : null;
              })}
            </g>
          ))}
          <rect x={left} y={TOP} width={plotW} height={base - TOP} fill="transparent" onPointerMove={pick} onPointerLeave={() => setActive(null)} />
        </svg>
        {current && (
          <div className={styles.chartTip} style={at > width / 2 ? { right: width - at + 10 } : { left: at + 10 }}>
            <p className={styles.meta}>{periodLabel(current, period)}</p>
            <ul>
              {drawn.map((s, k) => (
                <li key={s.label}>
                  <svg width="18" height="8" aria-hidden="true"><line x1="0" y1="4" x2="18" y2="4" stroke={STROKES[slots[k]!]} strokeWidth={2} strokeDasharray={DASHES[slots[k]!]} /></svg>
                  <strong>{current.values[k] == null ? tr('sin precio') : cop(current.values[k]!)}</strong> <span>{s.label}</span>
                </li>
              ))}
              {several && current.average !== null && (
                <li>
                  <svg width="18" height="8" aria-hidden="true"><rect width="18" height="8" rx="2" className={styles.chartBar} /></svg>
                  <strong>{cop(current.average)}</strong> <span>{tr('Promedio')}</span>
                </li>
              )}
            </ul>
          </div>
        )}
      </div>
      <ul className={styles.chartKey} aria-label={tr('Último precio de cada plataforma')}>
        {drawn.map((s, k) => {
          const points = ordered(s);
          return (
            <li key={s.label}>
              <svg width="28" height="10" aria-hidden="true" className={styles.chartSwatch}>
                <line x1="0" y1="5" x2="28" y2="5" stroke={STROKES[slots[k]!]} strokeWidth={2} strokeDasharray={DASHES[slots[k]!]} />
              </svg>
              {s.label} <strong>{cop(points[points.length - 1]!.cop)}</strong>
            </li>
          );
        })}
        {several && (
          <li>
            <svg width="14" height="10" aria-hidden="true" className={styles.chartSwatch}><rect width="14" height="10" rx="2" className={styles.chartBar} /></svg>
            {tr('Barras: promedio de las plataformas')}</li>
        )}
      </ul>
      <button type="button" className={styles.linkButton} aria-expanded={table} aria-controls={tableId} onClick={() => setTable((v) => !v)}>
        {table ? tr('Ocultar tabla') : tr('Ver como tabla')}
      </button>
      <div id={tableId} hidden={!table} className={styles.tableWrap}>
        <table className={styles.table}>
          <caption className={styles.caption}>{label}</caption>
          <thead><tr><th scope="col">{tr('Fecha')}</th><th scope="col">{tr('Plataforma')}</th><th scope="col" className={styles.num}>{tr('Precio')}</th></tr></thead>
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
