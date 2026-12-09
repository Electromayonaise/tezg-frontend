// Who sells, in the same words everywhere (QA 2026-12, BL-86, BL-58, BL-66, BL-54): the verified seal only on a verified
// shop, the seller's age on TEZG, a paused listing that says so, a trade badge, and the hidden listing's reason.
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { HiddenReasonBanner } from './HiddenReason';
import { ListingRow, type SearchRow } from './ListingRow';
import { SellerBadge } from './SellerBadge';

const row = (over: Partial<SearchRow> = {}): SearchRow => ({
  listingId: 'clisting0000000000000000', catalogEntryIds: [], priceCop: 12000, distanceKm: 2, sellerKind: 'business', verified: false,
  pickupAvailable: false, purchasable: false, sellerName: 'Cartas Andrés', sellerSince: '2026-01-15T00:00:00.000Z', openToTrade: false, paused: false,
  explanation: { outcome: 'ranked', rule: 'FR-DSC-5', humanMessage: 'Ordenadas por distancia.', facts: {} } as unknown as SearchRow['explanation'],
  ...over,
});

const inRouter = (ui: React.ReactNode) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('SellerBadge', () => {
  it('says a shop not yet verified is unverified, and a verified one is verified', () => {
    const { rerender } = inRouter(<SellerBadge userId="u1" name="Cartas Andrés" kind="business" verified={false} since={null} />);
    expect(screen.getByText('Tienda sin verificar')).toBeInTheDocument();
    expect(screen.queryByText('Tienda verificada')).toBeNull();
    rerender(<MemoryRouter><SellerBadge userId="u1" name="Cartas Andrés" kind="business" verified since="2026-01-15T00:00:00.000Z" /></MemoryRouter>);
    expect(screen.getByText('Tienda verificada')).toBeInTheDocument();
    expect(screen.getByText(/En TEZG desde/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Cartas Andrés' })).toHaveAttribute('href', '/perfil/u1');
  });
});

describe('ListingRow seller facts', () => {
  it('names the seller and their age, and marks a listing open to trade', () => {
    inRouter(<ListingRow row={row({ openToTrade: true, verified: true })} entries={new Map()} explain={false} />);
    expect(screen.getByText('Vende Cartas Andrés')).toBeInTheDocument();
    expect(screen.getByText('Tienda verificada')).toBeInTheDocument();
    expect(screen.getByText('Acepta intercambio')).toBeInTheDocument();
  });

  it('says a paused listing is paused instead of whether it can be bought', () => {
    inRouter(<ListingRow row={row({ paused: true })} entries={new Map()} explain={false} />);
    expect(screen.getByText(/Pausada por ahora/)).toBeInTheDocument();
    expect(screen.queryByText('Aún no se puede comprar')).toBeNull();
  });
});

describe('HiddenReasonBanner', () => {
  it('gives the owner the reason and a way to ask', () => {
    inRouter(<HiddenReasonBanner reason="Counterfeit" />);
    expect(screen.getByText(/Motivo: Falsificación/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ayuda' })).toHaveAttribute('href', '/ayuda');
  });
});
