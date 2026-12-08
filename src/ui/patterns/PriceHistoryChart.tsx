// A card's price history in the manner of PriceCharting (decision log Impl-2 #57, #66): bars and lines on one peso
// axis. Each bar is a period (a day over 30 days, a week over 90, a month over a year) and stands for the average of
// the platforms' prices at the period's close; each platform is a line through the same periods. A price holds until
// the next observation, so a period without one shows the last known price. The y axis reads in pesos and the x axis
// in dates. Hover, a tap, or focus and the arrow keys, show one period's figures; "Ver como tabla" lists every
// observation. The plot is a slider over the periods, whose value text reads the chosen period's figures. Every look
// draws the same SVG with its own chart tokens (--chart-1, --chart-2, --chart-bar).
//
// QA 2026-12 (BL-37, decision log Impl-2 #76):
//   - When prices move little against their level the axis fits the data instead of starting at $0, where the line
//     read flat (IPD-11). A bar must stand on zero, so on a fitted axis the average is a dotted line instead.
//   - The figures box stays inside the chart (CAT-01). On a narrow chart it is a readout above the plot, always shown,
//     so a tap fixes a period and nothing covers the axis (CAT-04); a mouse leaving the plot clears it, a finger does not.
//   - Axis dates come from `diaCorto` and `mes` in both languages (CAT-02), and the x labels are spaced by their drawn
//     width, so they never overlap in the wide CRT type (CAT-03).
//   - A price seen once is a sentence, not a lone bar against the edge (CAS-06).
//   - A point may be stale (the collection's value history): the segments that touch it are dotted.
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject } from 'react';
import { cop, dia, diaCorto, mes } from '../../lib/format';
import styles from './patterns.module.css';

import { tr } from '../../i18n/tr';
export interface PriceSeries {
  /** "TCGplayer". */
  label: string;
  /** The platform's fixed colour slot (0 or 1), so a platform keeps its colour whichever others are drawn. */
  slot?: number;
  points: readonly { at: string; cop: number; stale?: boolean }[];
}

export type Period = 'day' | 'week' | 'month';

const HEIGHT = 240;
const TOP = 12;
const BOTTOM = 26;
const RIGHT = 8;
const GAP = 2;
const MAX_BAR = 36;
/** Below this width the figures sit above the plot instead of floating over it. */
const NARROW = 480;
const STROKES = ['var(--chart-1)', 'var(--chart-2)'] as const;
const DASHES = [undefined, '6 4'] as const;
const STALE_DASH = '2 4';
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
  /** Whether each series' closing price is stale. */
  stale: boolean[];
  /** The average of the values that exist; null when none does. */
  average: number | null;
}

/** The calendar periods from `from` to `to`, each with every series' closing price and their average. */
export function bucketize(series: readonly PriceSeries[], from: string, to: string, period: Period): Bucket[] {
  const end = new Date(to).getTime();
  const sorted = series.map((s) =>
    s.points.map((p) => ({ t: new Date(p.at).getTime(), cop: p.cop, stale: Boolean(p.stale) })).sort((a, b) => a.t - b.t),
  );
  const cursors = sorted.map(() => -1);
  const out: Bucket[] = [];
  for (let b = bounds(new Date(from).getTime(), period); b.start <= end; b = bounds(b.end, period)) {
    const close = b.end;
    const closing = sorted.map((points, i) => {
      while (cursors[i]! + 1 < points.length && points[cursors[i]! + 1]!.t < close) cursors[i]!++;
      return cursors[i]! >= 0 ? points[cursors[i]!]! : null;
    });
    const values = closing.map((p) => p?.cop ?? null);
    const present = values.filter((v): v is number => v !== null);
    out.push({ ...b, values, stale: closing.map((p) => Boolean(p?.stale)), average: present.length ? present.reduce((a, v) => a + v, 0) / present.length : null });
  }
  return out;
}

/**
 * The y axis: round ticks from zero up to at least `max`, or, when the lowest price is above half the highest, round
 * ticks fitted around [`min`, `max`] (QA 2026-12, IPD-11: a zero-based axis flattened a card that moved 5 %).
 */
export function yTicks(max: number, min = 0): number[] {
  const fitted = min > max / 2;
  const rough = (fitted ? Math.max(max - min, max * 0.05) : Math.max(1, max)) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((f) => f * power).find((s) => s >= rough)!;
  // A flat price sits mid-axis, one step from each edge.
  const flat = fitted && min === max;
  const ticks = [fitted ? Math.floor(min / step) * step - (flat ? step : 0) : 0];
  while (ticks.length < 2 || ticks[ticks.length - 1]! < max) ticks.push(ticks[ticks.length - 1]! + step);
  if (flat) ticks.push(ticks[ticks.length - 1]! + step);
  return ticks;
}

const tickLabel = (t: number, period: Period) => (period === 'month' ? mes(t) : diaCorto(t));
const periodLabel = (b: Bucket, period: Period) =>
  period === 'month' ? mes(b.start) : period === 'week' ? tr('Semana del {0}', dia(b.start)) : dia(b.start);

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

/** The floating figures box's own width, so it can be kept inside the chart (QA 2026-12, CAT-01). */
function useBoxWidth(): [RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(0);
  const measure = useCallback(() => {
    const w = ref.current?.offsetWidth ?? 0;
    setWidth((old) => (w > 0 && w !== old ? w : old));
  }, []);
  useLayoutEffect(measure);
  return [ref, width];
}

export interface PriceHistoryChartProps {
  series: readonly PriceSeries[];
  from: string;
  to: string;
  label: string;
  /** Leave out the "Ver como tabla" table, for a page that lists the points itself. */
  table?: boolean;
  /** What to say when every series has a single price; it gets the date of the first one. */
  lone?: (firstAt: string) => ReactNode;
  /** The key's accessible name; by default it lists each platform's latest price. */
  keyLabel?: string;
}

export function PriceHistoryChart({ series, from, to, label, table: withTable = true, lone, keyLabel }: PriceHistoryChartProps) {
  const [table, setTable] = useState(false);
  const [active, setActive] = useState<number | null>(null);
  const tableId = useId();
  const summaryId = useId();
  const [wrap, width] = useWidth();
  const [labels, labelWidth] = useLabelWidth();
  const [tip, tipWidth] = useBoxWidth();
  const drawn = series.filter((s) => s.points.length > 0);
  if (drawn.length === 0) return null;

  const period = periodOf(from, to);
  const buckets = bucketize(drawn, from, to, period);
  // Prices that all fall after the window's last period leave nothing to draw, as no prices at all do.
  if (!buckets.some((b) => b.average !== null)) return null;
  const slots = drawn.map((s, i) => (s.slot ?? i) % STROKES.length);
  const several = drawn.length > 1;
  const ordered = (s: PriceSeries) => [...s.points].sort((a, b) => a.at.localeCompare(b.at));
  const latest = (s: PriceSeries) => ordered(s)[s.points.length - 1]!.cop;

  const values = buckets.flatMap((b) => b.values.filter((v): v is number => v !== null));
  const ticks = yTicks(Math.max(...values), Math.min(...values));
  const low = ticks[0]!;
  const top = ticks[ticks.length - 1]!;
  // Bars stand on zero; on an axis fitted to the data the average is a dotted line.
  const bars = low === 0;
  const avgSwatch = (w: number, h: number) =>
    bars ? <rect width={w} height={h} rx="2" className={styles.chartBar} /> : <line x1="0" y1={h / 2} x2={w} y2={h / 2} className={styles.chartAverage} />;

  const key = (
    <ul className={styles.chartKey} aria-label={keyLabel ?? tr('Último precio de cada plataforma')}>
      {drawn.map((s, k) => (
        <li key={s.label}>
          <svg width="28" height="10" aria-hidden="true" className={styles.chartSwatch}>
            <line x1="0" y1="5" x2="28" y2="5" stroke={STROKES[slots[k]!]} strokeWidth={2} strokeDasharray={DASHES[slots[k]!]} />
          </svg>
          {s.label} <strong>{cop(latest(s))}</strong>
        </li>
      ))}
      {several && (
        <li>
          <svg width="14" height="10" aria-hidden="true" className={styles.chartSwatch}>{avgSwatch(14, 10)}</svg>
          {bars ? tr('Barras: promedio de las plataformas') : tr('Línea punteada: promedio de las plataformas')}
        </li>
      )}
    </ul>
  );

  // A price seen once is not a trend yet (QA 2026-12, CAS-06).
  if (drawn.every((s) => s.points.length < 2)) {
    const first = drawn.flatMap((s) => s.points.map((p) => p.at)).sort()[0]!;
    return (
      <div className={styles.chart}>
        <p>{lone ? lone(first) : tr('Empezamos a seguir este precio el {0}. En unos días verás si sube o baja.', dia(first))}</p>
        {key}
      </div>
    );
  }

  const narrow = width < NARROW;
  const left = (labelWidth || Math.max(...ticks.map((t) => cop(t).length)) * 8) + 10;
  const plotW = Math.max(40, width - left - RIGHT);
  const base = HEIGHT - BOTTOM;
  const band = plotW / buckets.length;
  const barW = Math.max(1, Math.min(MAX_BAR, band - GAP));
  const cx = (i: number) => left + band * (i + 0.5);
  const y = (v: number) => base - ((v - low) / (top - low)) * (base - TOP);
  const point = (i: number, v: number) => `${cx(i).toFixed(1)},${y(v).toFixed(1)}`;

  /** A series' line as two paths: the segments between fresh prices, and those that touch a stale one. */
  const line = (k: number) => {
    const out = { fresh: '', stale: '' };
    let prev: { at: string; stale: boolean } | null = null;
    let run: keyof typeof out | null = null;
    buckets.forEach((b, i) => {
      const v = b.values[k];
      if (v == null) { prev = null; run = null; return; }
      const at = point(i, v);
      if (prev) {
        const kind = prev.stale || b.stale[k] ? 'stale' : 'fresh';
        out[kind] += kind === run ? `L${at} ` : `M${prev.at} L${at} `;
        run = kind;
      }
      prev = { at, stale: b.stale[k]! };
    });
    return { fresh: out.fresh.trim(), stale: out.stale.trim() };
  };
  const averageLine = () => {
    let d = '';
    let open = false;
    buckets.forEach((b, i) => {
      if (b.average === null) { open = false; return; }
      d += `${open ? 'L' : 'M'}${point(i, b.average)} `;
      open = true;
    });
    return d.trim();
  };
  const loneDot = (k: number) => buckets.filter((b) => b.values[k] != null).length === 1;
  const firstDrawn = buckets.findIndex((b) => b.average !== null);
  const lastDrawn = buckets.length - 1 - [...buckets].reverse().findIndex((b) => b.average !== null);

  // The x labels, spaced by their drawn width (from the y labels' measured type) and kept inside the plot (CAT-03).
  const charW = labelWidth > 0 ? labelWidth / Math.max(...ticks.map((t) => cop(t).length)) : 7.5;
  const texts = buckets.map((b) => tickLabel(b.start, period));
  const every = Math.max(1, Math.ceil((Math.max(...texts.map((t) => t.length)) * charW + 12) / band));
  const xLabels: { i: number; x: number; text: string }[] = [];
  let right = -Infinity;
  texts.forEach((text, i) => {
    if (i % every !== 0) return;
    const half = (text.length * charW) / 2;
    const x = Math.min(left + plotW - half, Math.max(left + half, cx(i)));
    if (x - half < right + 12) return;
    xLabels.push({ i, x, text });
    right = x + half;
  });

  const pick = (event: PointerEvent<SVGRectElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const i = Math.floor(((event.clientX - box.left) / box.width) * buckets.length);
    setActive(Math.min(lastDrawn, Math.max(firstDrawn, i)));
  };
  // A finger lifting off the plot also "leaves" it: only a mouse clears the figures (CAT-04).
  const leave = (event: PointerEvent<SVGRectElement>) => {
    if (event.pointerType === 'mouse') setActive(null);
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

  const sentence = (s: PriceSeries) => {
    const points = ordered(s);
    return tr('{0}: de {1} a {2}', s.label, cop(points[0]!.cop), cop(points[points.length - 1]!.cop));
  };
  const by = period === 'day' ? tr('día') : period === 'week' ? tr('semana') : tr('mes');
  const averageNote = !several ? '' : bars ? tr('; las barras son el promedio de las plataformas') : tr('; la línea punteada es el promedio de las plataformas');
  const summary = tr('{0} del {1} al {2}, por {3}{4}. {5}.', label, dia(from), dia(to), by, averageNote, drawn.map(sentence).join('; '));
  const rows = drawn
    .flatMap((s) => s.points.map((p) => ({ ...p, platform: s.label })))
    .sort((a, b) => b.at.localeCompare(a.at));
  const current = active === null ? null : buckets[active]!;
  const shown = buckets[active ?? lastDrawn]!;
  const valueText = [
    periodLabel(shown, period),
    ...drawn.map((s, k) => `${s.label} ${shown.values[k] == null ? tr('sin precio') : cop(shown.values[k]!)}`),
    ...(several && shown.average !== null ? [tr('promedio {0}', cop(shown.average))] : []),
  ].join(', ');
  const at = active === null ? 0 : cx(active);

  const figures = (b: Bucket) => (
    <>
      <p className={styles.meta}>{periodLabel(b, period)}</p>
      <ul>
        {drawn.map((s, k) => (
          <li key={s.label}>
            <svg width="18" height="8" aria-hidden="true"><line x1="0" y1="4" x2="18" y2="4" stroke={STROKES[slots[k]!]} strokeWidth={2} strokeDasharray={DASHES[slots[k]!]} /></svg>
            <strong>{b.values[k] == null ? tr('sin precio') : cop(b.values[k]!)}</strong> <span>{s.label}</span>
          </li>
        ))}
        {several && b.average !== null && (
          <li>
            <svg width="18" height="8" aria-hidden="true">{avgSwatch(18, 8)}</svg>
            <strong>{cop(b.average)}</strong> <span>{tr('Promedio')}</span>
          </li>
        )}
      </ul>
    </>
  );
  // Beside the crosshair on the side with room, then held inside the chart's box.
  const tipLeft = Math.max(0, Math.min(width - tipWidth, at > width / 2 ? at - 10 - tipWidth : at + 10));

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
        {narrow && <div className={`${styles.chartTip} ${styles.chartReadout}`}>{figures(shown)}</div>}
        <svg aria-hidden="true" width={width} height={HEIGHT} className={styles.chartCanvas}>
          {ticks.map((t) => (
            <line key={t} x1={left} x2={left + plotW} y1={y(t)} y2={y(t)} className={t === low ? styles.chartBase : styles.chartGrid} />
          ))}
          <g ref={labels}>
            {ticks.map((t) => (
              <text key={t} x={left - 6} y={y(t)} dy="0.32em" textAnchor="end" className={styles.chartTick}>{cop(t)}</text>
            ))}
          </g>
          {bars && buckets.map((b, i) =>
            b.average === null ? null : (
              <path key={b.start} d={barPath(cx(i) - barW / 2, y(b.average), barW, base)}
                className={i === active ? `${styles.chartBar} ${styles.chartBarActive}` : styles.chartBar} />
            ),
          )}
          {!bars && several && <path d={averageLine()} className={styles.chartAverage} />}
          {xLabels.map((l) => (
            <text key={l.i} x={l.x} y={base + 18} textAnchor="middle" className={styles.chartTick}>{l.text}</text>
          ))}
          {current && <line x1={at} x2={at} y1={TOP} y2={base} className={styles.chartCross} />}
          {drawn.map((s, k) => {
            const d = line(k);
            const stroke = { stroke: STROKES[slots[k]!], strokeWidth: 2, strokeLinejoin: 'round', strokeLinecap: 'round', fill: 'none' } as const;
            return (
              <g key={s.label} className={styles.chartLine}>
                {d.fresh && <path d={d.fresh} {...stroke} strokeDasharray={DASHES[slots[k]!]} />}
                {d.stale && <path d={d.stale} {...stroke} strokeDasharray={STALE_DASH} />}
                {buckets.map((b, i) => {
                  const v = b.values[k];
                  return v != null && (i === active || loneDot(k)) ? (
                    <circle key={b.start} cx={cx(i)} cy={y(v)} r={4} fill={STROKES[slots[k]!]} className={styles.chartPoint} />
                  ) : null;
                })}
              </g>
            );
          })}
          <rect x={left} y={TOP} width={plotW} height={base - TOP} fill="transparent" onPointerDown={pick} onPointerMove={pick} onPointerLeave={leave} />
        </svg>
        {!narrow && current && (
          <div ref={tip} className={styles.chartTip} style={{ left: tipLeft }}>{figures(current)}</div>
        )}
      </div>
      {key}
      {withTable && (
        <>
          <button type="button" className={styles.linkButton} aria-expanded={table} aria-controls={tableId} onClick={() => setTable((v) => !v)}>
            {table ? tr('Ocultar tabla') : tr('Ver como tabla')}
          </button>
          {/* A scrolling region takes focus so a keyboard can scroll it (axe scrollable-region-focusable). */}
          {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
          <div id={tableId} hidden={!table} className={`${styles.tableWrap} ${styles.tableScroll}`} role="region" aria-label={tr('{0}, en tabla', label)} tabIndex={0}>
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
        </>
      )}
    </div>
  );
}
