import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { bucketize, periodOf, PriceHistoryChart, yTicks, type PriceSeries } from './PriceHistoryChart';

// Decision log Impl-2 #66: bars and lines by period, on one peso axis from zero.
const tcg: PriceSeries = { label: 'TCGplayer', slot: 0, points: [
  { at: '2026-12-03T04:00:00Z', cop: 120 }, // 2 dic, 11 p. m. in Bogotá
  { at: '2026-12-01T15:00:00Z', cop: 100 },
] };
const cm: PriceSeries = { label: 'Cardmarket', slot: 1, points: [{ at: '2026-12-02T12:00:00Z', cop: 200 }] };
const FROM = '2026-11-05T17:00:00Z';
const TO = '2026-12-05T17:00:00Z';

describe('PriceHistoryChart periods', () => {
  it('uses a day over a month, a week over a quarter and a month over a year', () => {
    expect(periodOf(FROM, TO)).toBe('day');
    expect(periodOf('2026-09-06T17:00:00Z', TO)).toBe('week');
    expect(periodOf('2025-12-05T17:00:00Z', TO)).toBe('month');
  });

  it("closes each Bogotá day on its last price, holds it after, and averages the platforms that have one", () => {
    const days = bucketize([tcg, cm], FROM, TO, 'day');
    expect(days).toHaveLength(31);
    const on = (iso: string) => days.find((b) => b.start === Date.parse(iso))!;
    expect(on('2026-11-30T05:00:00Z')).toMatchObject({ values: [null, null], average: null });
    expect(on('2026-12-01T05:00:00Z')).toMatchObject({ values: [100, null], average: 100 });
    expect(on('2026-12-02T05:00:00Z')).toMatchObject({ values: [120, 200], average: 160 });
    expect(on('2026-12-05T05:00:00Z')).toMatchObject({ values: [120, 200], average: 160 });
  });

  it('starts weeks on Monday and months on the 1st, in Bogotá time', () => {
    const weeks = bucketize([tcg], '2026-09-06T17:00:00Z', TO, 'week');
    expect(new Date(weeks[0]!.start - 5 * 3_600_000).getUTCDay()).toBe(1);
    expect(weeks.every((w) => w.end - w.start === 7 * 86_400_000)).toBe(true);
    const months = bucketize([tcg], '2025-12-05T17:00:00Z', TO, 'month');
    expect(months).toHaveLength(13);
    expect(months[0]!.start).toBe(Date.parse('2025-12-01T05:00:00Z'));
    expect(months[12]!.values).toEqual([120]);
  });

  it('puts round ticks from zero up to the highest price, never a flat axis', () => {
    expect(yTicks(160)).toEqual([0, 50, 100, 150, 200]);
    expect(yTicks(48_000)).toEqual([0, 20_000, 40_000, 60_000]);
    expect(yTicks(0).length).toBe(2);
  });

  it('fits the axis to prices that move little against their level (QA 2026-12, IPD-11)', () => {
    expect(yTicks(40_000, 38_000)).toEqual([38_000, 38_500, 39_000, 39_500, 40_000]);
    expect(yTicks(100, 100)).toEqual([98, 100, 102]);
    expect(yTicks(160, 100)).toEqual([100, 120, 140, 160]);
    expect(yTicks(160, 60)).toEqual([0, 50, 100, 150, 200]);
  });
});

describe('PriceHistoryChart', () => {
  it('describes the chart, keys each platform with its latest price, and lists every observation as a table', async () => {
    const user = userEvent.setup();
    render(<PriceHistoryChart series={[tcg, cm]} from={FROM} to={TO} label="Precio de Pikachu en pesos" />);
    expect(screen.getByRole('slider')).toHaveAccessibleDescription(/por día; las barras son el promedio de las plataformas\. TCGplayer: de \$100 a \$120; Cardmarket: de \$200 a \$200\./);
    const key = screen.getByRole('list', { name: 'Último precio de cada plataforma' });
    expect(within(key).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['TCGplayer $120', 'Cardmarket $200', 'Barras: promedio de las plataformas']);
    await user.click(screen.getByRole('button', { name: 'Ver como tabla' }));
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(4);
  });

  it("shows a period's figures on focus and moves with the arrow keys", async () => {
    const user = userEvent.setup();
    render(<PriceHistoryChart series={[tcg, cm]} from={FROM} to={TO} label="Precio de Pikachu en pesos" />);
    await user.tab();
    const plot = screen.getByRole('slider', { name: /usa las flechas/ });
    expect(plot).toHaveFocus();
    expect(plot).toHaveAttribute('aria-valuetext', '5 dic 2026, TCGplayer $120, Cardmarket $200, promedio $160');
    expect(plot).toHaveTextContent('$160 Promedio');
    await user.keyboard('{Home}');
    expect(plot).toHaveAttribute('aria-valuetext', '1 dic 2026, TCGplayer $100, Cardmarket sin precio, promedio $100');
    expect(plot).toHaveTextContent('sin precio Cardmarket');
    await user.keyboard('{ArrowLeft}');
    expect(plot).toHaveTextContent('1 dic 2026');
    await user.keyboard('{ArrowRight}');
    expect(plot).toHaveTextContent('$120 TCGplayer');
    await user.tab();
    expect(plot).not.toHaveTextContent('Promedio');
  });

  it('draws nothing, rather than failing, when every price falls after the window', () => {
    const late: PriceSeries = { label: 'TCGplayer', points: [{ at: '2026-12-07T12:00:00Z', cop: 100 }] };
    const { container } = render(<PriceHistoryChart series={[late]} from={FROM} to={TO} label="Precio" />);
    expect(container).toBeEmptyDOMElement();
  });

  it('draws one platform without the average', () => {
    render(<PriceHistoryChart series={[tcg]} from={FROM} to={TO} label="Precio" />);
    expect(screen.getByRole('slider')).not.toHaveAccessibleDescription(/promedio/);
    expect(screen.queryByText('Barras: promedio de las plataformas')).toBeNull();
  });

  it('says a price seen once is being tracked, instead of drawing a lone bar (QA 2026-12, CAS-06)', () => {
    render(<PriceHistoryChart series={[cm]} from={FROM} to={TO} label="Precio" />);
    expect(screen.queryByRole('slider')).toBeNull();
    expect(screen.getByText('Empezamos a seguir este precio el 2 dic 2026. En unos días verás si sube o baja.')).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Último precio de cada plataforma' })).toHaveTextContent('Cardmarket $200');
  });

  it('draws the average as a dotted line, not bars, on an axis fitted to the data (IPD-11)', () => {
    const a: PriceSeries = { label: 'TCGplayer', slot: 0, points: [{ at: '2026-12-01T15:00:00Z', cop: 39_000 }, { at: '2026-12-03T15:00:00Z', cop: 40_000 }] };
    const b: PriceSeries = { label: 'Cardmarket', slot: 1, points: [{ at: '2026-12-01T15:00:00Z', cop: 38_000 }, { at: '2026-12-03T15:00:00Z', cop: 38_500 }] };
    render(<PriceHistoryChart series={[a, b]} from={FROM} to={TO} label="Precio" />);
    expect(screen.getByRole('slider')).toHaveAccessibleDescription(/; la línea punteada es el promedio de las plataformas\./);
    expect(screen.getByText('Línea punteada: promedio de las plataformas')).toBeInTheDocument();
  });

  it('keeps the floating figures inside the chart (QA 2026-12, CAT-01)', async () => {
    const user = userEvent.setup();
    render(<PriceHistoryChart series={[tcg, cm]} from={FROM} to={TO} label="Precio" />);
    await user.tab();
    const box = screen.getByText('$160').closest('div')!;
    const left = parseFloat(box.style.left);
    expect(left).toBeGreaterThanOrEqual(0);
    expect(left).toBeLessThanOrEqual(640);
  });
});
