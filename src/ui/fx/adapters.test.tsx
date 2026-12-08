// The effect adapters show the right value in every look (QA 2026-12, BL-12): a negative count, the wishlist heart
// without a count, review stars in the page's language.
// The vendored pieces load lazily; under coverage instrumentation that can take several seconds, so the waits are long.
import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { cop } from '../../lib/format';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { FxCountUp, FxHeart, FxRating } from './adapters';

const inTheme = (ui: React.ReactNode) => render(<ThemeProvider>{ui}</ThemeProvider>);

describe('FxCountUp', { timeout: 15_000 }, () => {
  it('puts the sign of a negative value ahead of the prefix, once', async () => {
    const { container } = inTheme(<FxCountUp value={-1200} format={(n) => cop(n)} prefix="$" />);
    const counted = container.querySelector('[aria-hidden="true"]');
    await waitFor(() => expect(counted?.textContent).toBe('−$1.200'), { timeout: 5000 });
    expect(container.textContent).not.toContain('−$−');
  });
});

describe('FxHeart', () => {
  it('shows no count', async () => {
    const { container } = inTheme(<FxHeart pressed={false} onToggle={() => {}} label="Agregar a lista de deseos" />);
    await screen.findAllByText('Agregar a lista de deseos', undefined, { timeout: 5000 });
    expect(container.textContent).not.toMatch(/\b0\b/);
  });
});

describe('FxRating', { timeout: 30_000 }, () => {
  it('names each star in Spanish', async () => {
    inTheme(<FxRating value={4} onChange={() => {}} label="Calificación" />);
    expect(await screen.findByRole('radio', { name: '4 de 5, Buena' }, { timeout: 20_000 })).toBeChecked();
    expect(screen.queryByRole('radio', { name: /of 5/ })).toBeNull();
  });
});
