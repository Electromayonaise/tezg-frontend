// /publicacion/:listingId — listing detail (FRONTEND_PLAN.md §8): what is for sale, its price and availability, the
// seller, and the one next step the listing allows: buy from a shop, contact an individual seller, or offer a trade.
import { Link, useParams } from 'react-router';
import { cardAlt, useCardEntry } from '../../api/catalog';
import { useProcedure } from '../../api/query';
import { CardArt } from '../../ui/patterns/CardArt';
import { useViewer } from '../../api/session';
import { Facts, Price, StateIndicator, type StateClass } from '../../ui/patterns/basics';
import { Banner } from '../../ui/patterns/Banner';
import { ExplainabilityBanner } from '../../ui/patterns/ExplainabilityBanner';
import { QueryView } from '../../ui/patterns/QueryView';
import { RatingSummary } from '../../ui/patterns/Rating';
import { useAction } from '../../ui/patterns/useAction';
import { Button } from '../../ui/primitives/Button';
import { Tag } from '../../ui/primitives/controls';
import { PageHeading } from '../../ui/primitives/PageHeading';
import styles from '../../ui/patterns/page.module.css';

import { tr } from '../../i18n/tr';
const STATE: Record<string, { cls: StateClass; label: string }> = {
  Active: { cls: 'confirmed', label: tr('Activa') },
  Unverified: { cls: 'pending', label: tr('Tienda sin verificar · aún no se puede comprar') },
  Paused: { cls: 'inert', label: tr('Pausada: la tienda está recargando su saldo') },
  Hidden: { cls: 'inert', label: tr('Oculta por moderación') },
  Withdrawn: { cls: 'inert', label: tr('Retirada') },
  Deactivated: { cls: 'inert', label: tr('Desactivada por quien la publicó') },
};

function SellerBlock({ sellerId }: { sellerId: string }) {
  const profile = useProcedure('reputation.profile', { userId: sellerId, page: 1 });
  if (!profile.data) return null;
  const { seller, aggregate } = profile.data;
  return (
    <div className={styles.card}>
      <h2>{tr('Vendedor')}</h2>
      <p><Link to={`/perfil/${sellerId}`}>{seller.displayName ?? tr('Vendedor')}</Link> {/* The list's own words: a business seller is a verified shop (QA 2026-12, BL-60: LST-16). */}
        {seller.kind === 'business' ? <Tag special>{tr('Tienda verificada')}</Tag> : <Tag>{tr('Vendedor individual')}</Tag>}</p>
      <RatingSummary averageTenths={aggregate.averageTenths} count={aggregate.count} />
    </div>
  );
}

export default function ListingPage() {
  const { listingId = '' } = useParams();
  const viewer = useViewer();
  const listing = useProcedure('inventory.get', { listingId });
  return (
    <QueryView query={listing} what={tr('esta publicación')} notAvailable={{ message: tr('Esta publicación ya no está disponible.'), back: { to: '/cerca', label: tr('Buscar otras publicaciones') } }}>
      {(l) => {
        const state = STATE[l.state] ?? { cls: 'inert' as const, label: l.state };
        const own = viewer.data?.userId === l.sellerId;
        const live = l.state === 'Active' && l.availability > 0;
        return (
          <article className={styles.narrow}>
            <ListingCard catalogEntryId={l.catalogEntryId ?? null} />
            <PageHeading>{l.title}</PageHeading>
            <p><Price value={l.priceCop} size="lg" /></p>
            <p><StateIndicator state={l.availability > 0 ? state.cls : 'inert'}>{l.availability > 0 ? state.label : tr('Agotada')}</StateIndicator></p>
            <Facts items={[
              { label: tr('Tipo'), value: l.kind === 'bundle' ? tr('Lote') : tr('Carta o producto') },
              { label: tr('Disponibles'), value: String(l.availability) },
              ...(l.openToTrade ? [{ label: tr('Intercambios'), value: <Tag special>{tr('Abierta a intercambios')}</Tag> }] : []),
            ]} />
            {own ? (
              <OwnerActions listingId={listingId} state={l.state} />
            ) : live ? (
              <ListingActions listingId={listingId} sellerId={l.sellerId} openToTrade={l.openToTrade} catalogEntryId={l.catalogEntryId ?? null} />
            ) : (
              // Sold out or closed: a way on, not a dead end (QA 2026-12, BL-60: LST-18).
              <div className={`${styles.actions} ${styles.ctaColumn}`}>
                {l.catalogEntryId && <Link className="button-link primary" to={`/c/${l.catalogEntryId}`}>{tr('Ver otras publicaciones de esta carta')}</Link>}
                <Link className="button-link" to={`/perfil/${l.sellerId}`}>{tr('Ver más de este vendedor')}</Link>
              </div>
            )}
            <SellerBlock sellerId={l.sellerId} />
          </article>
        );
      }}
    </QueryView>
  );
}

/**
 * The owner's own listing: deactivate or reactivate right here, and the rest in Mis publicaciones (QA 2026-12, BL-60:
 * LST-21; the owner had only a link).
 */
function OwnerActions({ listingId, state }: { listingId: string; state: string }) {
  const inv = ['inventory.mine', 'inventory.get'];
  const deactivate = useAction('inventory.deactivate', { invalidates: inv, success: tr('Desactivaste la publicación.'), what: tr('el cambio') });
  const reactivate = useAction('inventory.reactivate', { invalidates: inv, success: tr('Reactivaste la publicación.'), what: tr('el cambio') });
  const refusal = deactivate.refusal ?? reactivate.refusal;
  return (
    <>
    <Banner tone="notice">
      <p>{tr('Esta es tu publicación.')}</p>
      <div className={`${styles.actions} ${styles.ctaColumn}`}>
        <Link className="button-link" to="/vender/publicaciones">{tr('Editar precio o unidades')}</Link>
        {state === 'Deactivated'
          ? <Button pending={reactivate.pending} onClick={() => void reactivate.run({ listingId })}>{tr('Reactivar')}</Button>
          : state === 'Active' && <Button pending={deactivate.pending} onClick={() => void deactivate.run({ listingId })}>{tr('Desactivar')}</Button>}
      </div>
    </Banner>
    {refusal && <ExplainabilityBanner focusOnMount decision={refusal} />}
    </>
  );
}

function ListingActions({ listingId, sellerId, openToTrade, catalogEntryId }: { listingId: string; sellerId: string; openToTrade: boolean; catalogEntryId: string | null }) {
  const profile = useProcedure('reputation.profile', { userId: sellerId, page: 1 });
  const business = profile.data?.seller.kind === 'business';
  if (!profile.data) return null;
  // What each button does, said where it is chosen (QA 2026-12, BL-72: MAY-06, MAY-07).
  return (
    <>
    <div className={`${styles.actions} ${styles.ctaColumn}`}>
      {business ? (
        <>
          <Link className="button-link primary" to={`/comprar/${listingId}`}>{tr('Comprar')}</Link>
          <Link className="button-link" to={`/mensajes/nueva/${sellerId}`}>{tr('Escribir a la tienda')}</Link>
        </>
      ) : (
        <>
          <Link className="button-link primary" to={`/contactar/${listingId}`}>{tr('Contactar al vendedor')}</Link>
          {openToTrade && <Link className="button-link" to={`/ofertar/${listingId}`}>{tr('Ofrecer un intercambio')}</Link>}
        </>
      )}
    </div>
    {business
      ? <p className={styles.meta}>{tr('«Comprar» te aparta la carta; todavía no pagas. Después ves cómo transferirle a la tienda.')}</p>
      : <p className={styles.meta}>{tr('Esta persona vende por su cuenta: se ponen de acuerdo por WhatsApp. Las tiendas verificadas venden dentro de TEZG.')}
          {catalogEntryId && <>{' '}<Link to={`/c/${catalogEntryId}`}>{tr('Ver otras publicaciones de esta carta')}</Link></>}</p>}
    </>
  );
}

function ListingCard({ catalogEntryId }: { catalogEntryId: string | null }) {
  const card = useCardEntry(catalogEntryId);
  if (!card.data) return null;
  return (
    <div><Link to={`/c/${card.data.entry.catalogEntryId}`}><CardArt src={card.data.entry.imageUrl} alt={cardAlt(card.data.entry)} size="md" /></Link></div>
  );
}
