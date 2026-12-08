// Catalog reads every area shares. Listing reads carry catalog ids, not names (FRONTEND_PLAN.md §2, "Listing reads
// are thin"), so a row resolves its card through `discovery.cardDetail`, cached for five minutes per card: a page of
// 24 listings costs at most one request per distinct card, and the next page reuses them.
import { useQueries, useQuery } from '@tanstack/react-query';
import { cop, dia, eur, rate, usdAmount } from '../lib/format';
import { call, type OutputOf } from './client';
import { procedureKey } from './query';
import { setNameLanguage } from '../i18n/language';
import { tr } from '../i18n/tr';
export type CardDetail = OutputOf<'discovery.cardDetail'>;
export type CatalogEntry = CardDetail['entry'];

const FIVE_MINUTES = 5 * 60_000;

const detailQuery = (catalogEntryId: string) => ({
  queryKey: procedureKey('discovery.cardDetail', { catalogEntryId, area: null }),
  queryFn: ({ signal }: { signal: AbortSignal }) => call('discovery.cardDetail', { catalogEntryId, area: null }, { signal }),
  staleTime: FIVE_MINUTES,
});

export function useCardEntry(catalogEntryId: string | null | undefined) {
  return useQuery({ ...detailQuery(catalogEntryId ?? ''), enabled: Boolean(catalogEntryId) });
}

/** The details of many cards at once (entry and reference price), keyed by id; missing ones are absent while they load. */
export function useCardDetails(ids: readonly string[]): Map<string, CardDetail> {
  const distinct = [...new Set(ids)];
  const results = useQueries({ queries: distinct.map((id) => detailQuery(id)) });
  const map = new Map<string, CardDetail>();
  results.forEach((r) => { if (r.data) map.set(r.data.entry.catalogEntryId, r.data); });
  return map;
}

/** The entries of many cards at once, keyed by id; missing ones are simply absent while they load. */
export function useCardEntries(ids: readonly string[]): Map<string, CatalogEntry> {
  const map = new Map<string, CatalogEntry>();
  useCardDetails(ids).forEach((d, id) => map.set(id, d.entry));
  return map;
}

type SetNamed = { setName?: string | undefined; setNameEs?: string | null | undefined };

/**
 * The set's name in the reader's set-name language (decision log Impl-2 #67): the Spanish one when chosen and the
 * catalog has it, otherwise the English one. Screens re-render on a change because the shell remounts the page.
 */
export function setNameOf(entry: SetNamed): string | undefined {
  return (setNameLanguage() === 'es' && entry.setNameEs) || entry.setName;
}

/** "Escarlata y Púrpura—151 · #006". */
export function setAndNumber(entry: Pick<CatalogEntry, 'number'> & SetNamed): string {
  return `${setNameOf(entry) ?? tr('Colección')} · #${entry.number}`;
}

/**
 * Decision log Impl-2 #64: a Japanese card's English name, shown under its own (not everyone reads Japanese); null for
 * any other card, a Japanese one the catalog cannot name, or one whose name already is the English one.
 */
export function englishNameOf(entry: Pick<CatalogEntry, 'name'> & { language?: CatalogEntry['language'] | undefined; nameEn?: string | null | undefined }): string | null {
  return entry.language === 'ja' && entry.nameEn && entry.nameEn !== entry.name ? entry.nameEn : null;
}

/** The accessible name of a card's picture: "Charizard ex, Escarlata y Púrpura—151 #006"; a Japanese one adds its English name. */
export function cardAlt(entry: Pick<CatalogEntry, 'name' | 'number'> & { kind?: CatalogEntry['kind'] | undefined; language?: CatalogEntry['language'] | undefined; nameEn?: string | null | undefined } & SetNamed): string {
  const english = englishNameOf(entry);
  const set = setNameOf(entry);
  const name = `${entry.name}${english ? ` (${english})` : ''}`;
  // A sealed product is named by its own name; its "number" is a product code (QA 2026-12, CAT-14: «Caja de Entrenador
  // Élite 151, 151 #ETB1»). Neither repeats a set the name already says.
  if (entry.kind === 'sealedProduct') return set && !entry.name.includes(set) ? `${name}, ${set}` : name;
  return `${name}, ${set ?? tr('colección')} #${entry.number}`;
}

/** "Charizard ex #006": how PriceCharting and the pair name a card. A sealed product keeps its bare name. */
export function cardTitle(entry: Pick<CatalogEntry, 'name' | 'number' | 'kind'>): string {
  return entry.kind === 'card' && entry.number ? `${entry.name} #${entry.number}` : entry.name;
}

export type CardLanguage = NonNullable<CatalogEntry['language']>;
export const LANGUAGE_LABEL: Record<CardLanguage, string> = { en: tr('Inglés'), es: tr('Español'), ja: tr('Japonés') };
export const LANGUAGES: readonly CardLanguage[] = ['en', 'es', 'ja'];

// The full-art rarities of decision log Impl-2 #56, in the English wording every language stores (#53). Only these
// get the holographic hero: a regular card under a holo sheen would promise a finish it does not have.
const FULL_ART = new Set([
  'illustration rare', 'special illustration rare', 'ultra rare', 'hyper rare', 'mega attack rare', 'mega hyper rare',
  'shiny ultra rare', 'secret rare', 'black white rare',
]);

export function isFullArt(rarity: string | null | undefined): boolean {
  return Boolean(rarity && FULL_ART.has(rarity.toLowerCase()));
}

const SOURCE_LABEL: Record<string, string> = { tcgplayer: 'TCGplayer', cardmarket: 'Cardmarket' };
export const sourceLabel = (source: string) => SOURCE_LABEL[source] ?? source;

/**
 * What a platform's price covers for a card of this language (#54, #57). TCGdex repeats the English figures on the
 * Spanish cards: Cardmarket lists every international language under one product, so its price spans all of them;
 * TCGplayer sells the English printing only. A Japanese card's prices are its own product's.
 */
export function priceScope(source: string, language: CardLanguage | undefined): string | null {
  if (language !== 'es') return null;
  if (source === 'cardmarket') return tr('todos los idiomas');
  if (source === 'tcgplayer') return tr('versión en inglés');
  return null;
}

/** The card on PriceCharting, for a printing whose own picture we do not have (#56). */
export function priceChartingUrl(entry: Pick<CatalogEntry, 'name' | 'number'> & { setName?: string | undefined }): string {
  const q = [entry.name, entry.setName, entry.number].filter(Boolean).join(' ');
  return `https://www.pricecharting.com/search-products?type=prices&q=${encodeURIComponent(q)}`;
}

export type ObservedPrice = OutputOf<'catalog.history'>['observations'][number];

const atNoon = (isoDate: string) => `${isoDate}T17:00:00Z`;

/**
 * The whole conversion of one price, in the order it happened (#57): "€7,70 × 1,0512 USD/EUR (BCE, 4 dic 2026) =
 * US$8,09", then "US$8,09 × 3.912,45 COP/USD (TRM, 5 dic 2026) = $31.650". Every figure comes with the observation.
 */
export function conversionSteps(o: ObservedPrice): string[] {
  if (o.copDerivation === 'sourceNative' || o.usdCents === null) return [tr('Precio en pesos de la fuente: {0}', cop(o.cop))];
  const steps: string[] = [];
  const dollars = usdAmount(o.usdCents / 100);
  if (o.eurCents != null && o.usdPerEurMicros != null) {
    const ecb = o.eurRateDate ? ` (BCE, ${dia(atNoon(o.eurRateDate))})` : ' (BCE)';
    steps.push(`${eur(o.eurCents / 100)} × ${rate(o.usdPerEurMicros / 1e6)} USD/EUR${ecb} = ${dollars}`);
  }
  const trm = o.fxRateDate ? ` (TRM, ${dia(atNoon(o.fxRateDate))})` : ' (TRM)';
  const factor = o.copPerUsdCentavos != null ? `${rate(o.copPerUsdCentavos / 100, 2)} COP/USD` : tr('la TRM');
  steps.push(`${dollars} × ${factor}${trm} = ${cop(o.cop)}`);
  return steps;
}

/** The price as the platform quoted it: "€7,70" for Cardmarket, "US$8,09" for TCGplayer. */
export function quotedPrice(o: ObservedPrice): string {
  if (o.eurCents != null) return eur(o.eurCents / 100);
  if (o.usdCents !== null) return usdAmount(o.usdCents / 100);
  return cop(o.cop);
}

export const KIND_LABEL: Record<CatalogEntry['kind'], string> = { card: tr('Carta'), sealedProduct: tr('Producto sellado') };

export const CONDITION_LABEL: Record<string, string> = {
  NM: tr('Casi nueva (NM)'), LP: tr('Poco jugada (LP)'), MP: tr('Jugada (MP)'), HP: tr('Muy jugada (HP)'), DMG: tr('Dañada (DMG)'), Sealed: tr('Sellado'),
};
