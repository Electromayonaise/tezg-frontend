// The card page's wording of a card and of its prices (decision log Impl-2 #56, #57): "Name #number", the holo only on
// full art, what each platform's price covers for a Spanish card, and the whole EUR → USD → COP conversion.
import { describe, expect, it } from 'vitest';
import { cardAlt, cardTitle, conversionSteps, englishNameOf, isFullArt, priceChartingUrl, priceScope, quotedPrice, type ObservedPrice } from './catalog';

// Intl writes a no-break space between a currency and its amount; the expectations below use a plain one.
const plain = (s: string) => s.replace(/\u00A0/g, ' ');

const cardmarket: ObservedPrice = {
  source: 'cardmarket', cop: 31_650, usdCents: 809, observedAt: '2026-12-04T22:00:00Z', copDerivation: 'fxDerived',
  fxRateDate: '2026-12-05', copPerUsdCentavos: 391_245, eurCents: 770, usdPerEurMicros: 1_051_200, eurRateDate: '2026-12-04',
};
const tcgplayer: ObservedPrice = {
  source: 'tcgplayer', cop: 35_212, usdCents: 900, observedAt: '2026-12-05T15:00:00Z', copDerivation: 'fxDerived',
  fxRateDate: '2026-12-05', copPerUsdCentavos: 391_245, eurCents: null, usdPerEurMicros: null, eurRateDate: null,
};

describe('naming a card', () => {
  it('writes "Name #number" for a card and the bare name for a sealed product', () => {
    expect(cardTitle({ name: 'Charizard ex', number: '006', kind: 'card' })).toBe('Charizard ex #006');
    expect(cardTitle({ name: 'Booster Box 151', number: '', kind: 'sealedProduct' })).toBe('Booster Box 151');
  });

  it("shows a Japanese card its English name too, under its title and in its picture's name (decision log Impl-2 #64)", () => {
    const lucario = { name: 'メガルカリオex', number: '092', language: 'ja' as const, nameEn: 'Mega Lucario ex', setName: 'メガブレイブ' };
    expect(englishNameOf(lucario)).toBe('Mega Lucario ex');
    expect(cardAlt(lucario)).toBe('メガルカリオex (Mega Lucario ex), メガブレイブ #092');
    expect(englishNameOf({ ...lucario, nameEn: null })).toBeNull();
    expect(englishNameOf({ name: 'Pikachu', language: 'ja', nameEn: 'Pikachu' })).toBeNull();
    expect(englishNameOf({ name: 'Pikachu', language: 'en', nameEn: 'Pikachu' })).toBeNull();
    expect(cardAlt({ name: 'Charizard ex', number: '006', setName: '151' })).toBe('Charizard ex, 151 #006');
    expect(cardAlt({ name: 'Caja de Entrenador Élite 151', number: 'ETB1', setName: '151', kind: 'sealedProduct' })).toBe('Caja de Entrenador Élite 151');
    expect(cardAlt({ name: 'Booster Box', number: 'BB', setName: 'Paldea Evolved', kind: 'sealedProduct' })).toBe('Booster Box, Paldea Evolved');
  });

  it('gives the holo only to the full-art rarities, whatever their case', () => {
    expect(isFullArt('Special illustration rare')).toBe(true);
    expect(isFullArt('Ultra Rare')).toBe(true);
    expect(isFullArt('Double rare')).toBe(false);
    expect(isFullArt('None')).toBe(false);
    expect(isFullArt(null)).toBe(false);
  });

  it('searches PriceCharting by name, set and number', () => {
    expect(priceChartingUrl({ name: 'リザードンex', setName: 'ポケモンカード151', number: '006' }))
      .toBe(`https://www.pricecharting.com/search-products?type=prices&q=${encodeURIComponent('リザードンex ポケモンカード151 006')}`);
  });
});

describe('what a price covers', () => {
  it('labels a Spanish card: Cardmarket across all languages, TCGplayer the English printing', () => {
    expect(priceScope('cardmarket', 'es')).toBe('todos los idiomas');
    expect(priceScope('tcgplayer', 'es')).toBe('versión en inglés');
  });

  it('adds nothing for English and Japanese cards, whose prices are their own product', () => {
    expect(priceScope('cardmarket', 'en')).toBeNull();
    expect(priceScope('cardmarket', 'ja')).toBeNull();
  });
});

describe('the conversion of a price', () => {
  it('writes a Cardmarket price from euros through the ECB rate, then the TRM', () => {
    expect(conversionSteps(cardmarket).map(plain)).toEqual([
      '€7,70 × 1,0512 USD/EUR (BCE, 4 dic 2026) = US$8,09',
      'US$8,09 × 3.912,45 COP/USD (TRM, 5 dic 2026) = $31.650',
    ]);
    expect(quotedPrice(cardmarket)).toBe('€7,70');
  });

  it('writes a TCGplayer price from dollars through the TRM only', () => {
    expect(conversionSteps(tcgplayer).map(plain)).toEqual(['US$9,00 × 3.912,45 COP/USD (TRM, 5 dic 2026) = $35.212']);
    expect(quotedPrice(tcgplayer)).toBe('US$9,00');
  });

  it('says so when the source quoted pesos', () => {
    const native: ObservedPrice = { ...tcgplayer, usdCents: null, copDerivation: 'sourceNative', fxRateDate: null, copPerUsdCentavos: null };
    expect(conversionSteps(native)).toEqual(['Precio en pesos de la fuente: $35.212']);
  });
});
