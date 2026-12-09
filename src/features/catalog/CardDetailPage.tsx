// /c/:catalogEntryId — 2.2 Card detail (FRONTEND_PLAN.md §8; decision log Impl-2 #56, #57): the card as "Name #number"
// with its language and rarity; its reference price; each platform's latest price with the source, the day and the
// whole conversion (EUR → USD at the ECB rate, USD → COP at the TRM); a price history of every platform over 30, 90
// or 365 days; the listings that sell it; and the wishlist toggle for a signed-in viewer. A Japanese or Spanish card
// shown with another printing's picture says so and links to the card on PriceCharting.
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import {
  cardAlt, cardTitle, conversionSteps, englishNameOf, isFullArt, KIND_LABEL, LANGUAGE_LABEL, priceChartingUrl, priceScope, quotedPrice,
  setNameOf, sourceLabel, type CatalogEntry, type ObservedPrice,
} from '../../api/catalog';
import { call } from '../../api/client';
import { procedureKey, useProcedure } from '../../api/query';
import { useViewer } from '../../api/session';
import { cop, dia } from '../../lib/format';
import { useUrlState } from '../../lib/url-state';
import { FxHeart, FxHolo, FxSegment } from '../../ui/fx/adapters';
import { EmptyState, Facts, Price, SectionHeader, StateIndicator, Trend } from '../../ui/patterns/basics';
import { Banner } from '../../ui/patterns/Banner';
import { CardArt } from '../../ui/patterns/CardArt';
import { DataTable } from '../../ui/patterns/DataTable';
import { ListingList } from '../../ui/patterns/ListingRow';
import { PriceHistoryChart, type PriceSeries } from '../../ui/patterns/PriceHistoryChart';
import { QueryView } from '../../ui/patterns/QueryView';
import { useAnnouncer } from '../../ui/primitives/LiveRegion';
import { PageHeading } from '../../ui/primitives/PageHeading';
import { VisuallyHidden } from '../../ui/primitives/VisuallyHidden';
import styles from '../../ui/patterns/page.module.css';

import { tr } from '../../i18n/tr';
// PriceCharting's windows (#57). The trend fact reads `catalog.provenance`, whose longest period is 90 days.
const PERIODS = [{ value: '30', label: tr('30 días') }, { value: '90', label: tr('90 días') }, { value: '365', label: tr('1 año') }];
const DAY = 86_400_000;

function WishlistToggle({ catalogEntryId, name }: { catalogEntryId: string; name: string }) {
  const client = useQueryClient();
  const { announce } = useAnnouncer();
  const wishlist = useProcedure('collections.wishlist.list', {});
  const listed = Boolean(wishlist.data?.rows.some((r) => r.catalogEntryId === catalogEntryId));
  const toggle = async (next: boolean) => {
    // Optimistic: a reversible toggle (FRONTEND_PLAN.md §10 → Feedback); the server answer then refreshes the list.
    const key = procedureKey('collections.wishlist.list', {});
    const previous = client.getQueryData(key);
    client.setQueryData(key, (old: typeof wishlist.data) => old && {
      ...old, rows: next ? [...old.rows, { catalogEntryId, maxPriceCop: null, lowestPriceCop: null, availableCount: 0 }] : old.rows.filter((r) => r.catalogEntryId !== catalogEntryId),
    });
    try {
      if (next) await call('collections.wishlist.add', { catalogEntryId, maxPriceCop: null, note: null });
      else await call('collections.wishlist.remove', { catalogEntryId });
      announce(next ? tr('Agregaste {0} a tu lista de deseos', name) : tr('Quitaste {0} de tu lista de deseos', name));
    } catch {
      client.setQueryData(key, previous);
      announce(tr('No pudimos actualizar tu lista de deseos. Vuelve a intentarlo.'), 'assertive');
    } finally {
      void client.invalidateQueries({ queryKey: ['collections.wishlist.list'] });
    }
  };
  if (!wishlist.data) return null;
  return <FxHeart pressed={listed} onToggle={(n) => void toggle(n)} label={listed ? tr('En tu lista de deseos') : tr('Agregar a lista de deseos')} />;
}

/**
 * The notice under a picture that belongs to another printing (#56): the English twin of a Japanese card, or the English
 * image of a Spanish one. A card with no picture at all says why (#64): its English version has none yet either, or (a
 * Japanese card only) the catalog found no English printing with the same illustration.
 */
function BorrowedImageNotice({ entry }: { entry: CatalogEntry }) {
  const borrowed = entry.imageSource === 'twin' || entry.imageSource === 'english';
  const missing = !entry.imageUrl && (entry.language === 'ja' || entry.language === 'es');
  if (!borrowed && !missing) return null;
  const language = entry.language === 'ja' ? tr('japonés') : tr('español');
  return (
    <Banner tone="notice">
      {borrowed ? (
        <p>
          {tr('Aún no tenemos la imagen de esta carta en {0}. Mostramos la de su versión en inglés', language)}{entry.imageSource === 'twin' ? tr(', que comparte la ilustración') : ''}{tr('; la impresión en {0} puede verse distinta.', language)}</p>
      ) : (
        <p>
          {tr('Aún no tenemos la imagen de esta carta en {0}', language)}
          {entry.language === 'es' || entry.imageTwinEntryId
            ? tr(', ni la de su versión en inglés, que comparte la ilustración.')
            : tr(', y no encontramos una versión en inglés con la misma ilustración.')}
        </p>
      )}
      <p>
        <a href={priceChartingUrl(entry)} target="_blank" rel="noopener noreferrer">{tr('Buscar la carta en PriceCharting')}<VisuallyHidden> {' '}{tr('(abre otra pestaña)')}</VisuallyHidden> ↗</a>
        {entry.imageTwinEntryId && <> · <Link to={`/c/${entry.imageTwinEntryId}`}>{tr('Ver la versión en inglés')}</Link></>}
      </p>
    </Banner>
  );
}

function platformName(o: ObservedPrice, entry: CatalogEntry) {
  const scope = priceScope(o.source, entry.language);
  return <>{sourceLabel(o.source)}{scope && <><br /><span className={styles.meta}>{scope}</span></>}</>;
}

function PlatformTable({ rows, entry }: { rows: readonly ObservedPrice[]; entry: CatalogEntry }) {
  return (
    <DataTable
      caption={tr('Precio de {0} en cada plataforma', cardTitle(entry))}
      hideCaption
      rows={rows}
      rowKey={(o) => o.source}
      empty={<p>{tr('Ninguna plataforma tiene precio de esta carta todavía.')}</p>}
      columns={[
        { key: 'platform', header: tr('Plataforma'), cell: (o) => platformName(o, entry) },
        { key: 'quoted', header: tr('Precio publicado'), cell: quotedPrice, numeric: true },
        { key: 'cop', header: tr('En pesos'), cell: (o) => <strong>{cop(o.cop)}</strong>, numeric: true },
        { key: 'how', header: tr('Cómo se calcula'), cell: (o) => <ol className={styles.steps}>{conversionSteps(o).map((s) => <li key={s}>{s}</li>)}</ol> },
        { key: 'day', header: tr('Fecha'), cell: (o) => dia(o.observedAt) },
      ]}
    />
  );
}

const CHART_SLOT: Record<string, number> = { tcgplayer: 0, cardmarket: 1 };

function PriceHistory({ catalogEntryId, days, title }: { catalogEntryId: string; days: 30 | 90 | 365; title: string }) {
  const [now] = useState(() => Date.now());
  const history = useProcedure('catalog.history', { catalogEntryId, days }, { placeholderData: (previous) => previous });
  if (!history.data) return <p className={styles.meta}>{history.isError ? tr('No pudimos cargar el historial de precios.') : tr('Cargando el historial…')}</p>;
  const bySource = new Map<string, PriceSeries['points'][number][]>();
  for (const o of history.data.observations) bySource.set(o.source, [...(bySource.get(o.source) ?? []), { at: o.observedAt, cop: o.cop }]);
  // Each platform keeps its colour (decision log Impl-2 #66): TCGplayer the first, Cardmarket the second, even alone.
  const series = [...bySource]
    .map(([source, points]) => ({ label: sourceLabel(source), slot: CHART_SLOT[source] ?? 0, points }))
    .sort((a, b) => a.slot - b.slot);
  if (series.length === 0) return <EmptyState>{tr('Aún no hay precios de esta carta en este período.')}</EmptyState>;
  return <PriceHistoryChart series={series} from={new Date(now - days * DAY).toISOString()} to={new Date(now).toISOString()} label={tr('Precio de {0} en pesos', title)} />;
}

export default function CardDetailPage() {
  const { catalogEntryId = '' } = useParams();
  const { get, set } = useUrlState();
  const asked = Number(get('periodo', '30'));
  const days: 30 | 90 | 365 = asked === 90 || asked === 365 ? asked : 30;
  const viewer = useViewer();
  const detail = useProcedure('discovery.cardDetail', { catalogEntryId, area: null });
  const provenance = useProcedure('catalog.provenance', { catalogEntryIds: [catalogEntryId], period: days === 30 ? 30 : 90 }, { enabled: Boolean(detail.data) });

  return (
    <QueryView query={detail} what={tr('esta carta')} notAvailable={{ message: tr('No encontramos esta carta en el catálogo.'), back: { to: '/catalogo', label: tr('Volver al catálogo') } }}>
      {(d) => {
        const entry = d.entry;
        const title = cardTitle(entry);
        const p = provenance.data?.items[0] ?? d.provenance;
        const last = p.lastTransactionReference;
        const platforms = p.latestBySource ?? (last ? [last] : []);
        const art = <CardArt src={entry.imageUrl} alt={cardAlt(entry)} size="lg" />;
        const lastScope = last ? priceScope(last.source, entry.language) : null;
        return (
          <article className={styles.detail}>
            <div>
              {entry.imageUrl && isFullArt(entry.rarity) ? <FxHolo image={entry.imageUrl} alt={cardAlt(entry)} fallback={art} /> : art}
              <BorrowedImageNotice entry={entry} />
            </div>
            <div>
              <PageHeading>{title}</PageHeading>
              {englishNameOf(entry) && <p className={styles.nameEn} lang="en">{englishNameOf(entry)}</p>}
              <p className={styles.meta}>{setNameOf(entry) ?? tr('Colección')}{entry.kind === 'sealedProduct' ? ` · ${KIND_LABEL.sealedProduct}` : ''}</p>
              <ul className={styles.tags} aria-label={tr('Datos de la carta')}>
                {entry.language && <li className={styles.tag} data-tone="accent">{LANGUAGE_LABEL[entry.language]}</li>}
                {entry.rarity && entry.rarity.toLowerCase() !== 'none' && <li className={styles.tag}>{entry.rarity}</li>}
              </ul>
              {viewer.data && <WishlistToggle catalogEntryId={catalogEntryId} name={title} />}
              {/* A way from a card's price to selling it (QA 2026-12, BL-56: CAS-12). */}
              <p className={styles.meta}>{tr('¿Tienes esta carta?')}{' '}<Link to={`/vender/nueva?carta=${catalogEntryId}`}>{tr('Véndela o cámbiala')}</Link></p>

              <SectionHeader title={tr('Precio de referencia')} />
              {last ? (
                <>
                  <p><Price value={last.cop} size="lg" suffix={last.usdCents !== null} /></p>
                  <p className={styles.meta}>{sourceLabel(last.source)}{lastScope ? ` (${lastScope})` : ''} · {dia(last.confirmedAt ?? last.observedAt)}</p>
                  {p.freshness === 'stale' && <Banner tone="notice"><p>{tr('Precio del {0}: la fuente no se actualiza desde entonces.', dia(last.confirmedAt ?? last.observedAt))}</p></Banner>}
                </>
              ) : (
                <p>{tr('Aún no hay precio de referencia.')}</p>
              )}

              <SectionHeader title={tr('Precio en cada plataforma')} />
              <PlatformTable rows={platforms} entry={entry} />

              <SectionHeader title={tr('Historial de precios')} />
              <FxSegment label={tr('Período')} value={String(days)} onChange={(v) => set({ periodo: v === '30' ? null : v }, { keepPage: true })} options={PERIODS} />
              <PriceHistory catalogEntryId={catalogEntryId} days={days} title={title} />
              <Facts items={[
                { label: tr('Tendencia {0} días', p.trend.period), value: <Trend hundredths={p.trend.changePercentHundredths} /> },
                { label: tr('Precio al inicio'), value: p.trend.referencePriceAtStart ? cop(p.trend.referencePriceAtStart.cop) : tr('Sin precio al inicio del período') },
                ...(d.listingPriceCop !== null ? [{ label: tr('Publicación más barata'), value: <Price value={d.listingPriceCop} size="sm" /> }] : []),
                ...(entry.artist ? [{ label: tr('Ilustración'), value: entry.artist }] : []),
              ]} />

              <SectionHeader title={tr('Publicaciones')} />
              {d.listings.length === 0 ? (
                <EmptyState>{tr('Nadie la está vendiendo ahora. Puedes agregarla a tu lista de deseos.')}</EmptyState>
              ) : (
                <>
                  {/* A paused listing is shown but is not active: the count says how many can be asked for now (QA 2026-12, BL-58). */}
                  <ActiveCount rows={d.listings} />
                  <ListingList rows={d.listings} label={tr('Publicaciones de {0}', title)} />
                </>
              )}
              {d.excluded.unusableLocation > 0 && <p className={styles.meta}>{tr('{0} publicaciones no aparecen porque no tienen una ubicación válida.', d.excluded.unusableLocation)}</p>}
            </div>
          </article>
        );
      }}
    </QueryView>
  );
}

function ActiveCount({ rows }: { rows: readonly { paused?: boolean }[] }) {
  const active = rows.filter((r) => !r.paused).length;
  const paused = rows.length - active;
  return (
    <p>
      <StateIndicator state={active > 0 ? 'confirmed' : 'inert'}>
        {active === 0 ? tr('Ninguna publicación activa') : active === 1 ? tr('1 publicación activa') : tr('{0} publicaciones activas', active)}
      </StateIndicator>
      {paused > 0 && <> · {paused === 1 ? tr('1 pausada') : tr('{0} pausadas', paused)}</>}
    </p>
  );
}
