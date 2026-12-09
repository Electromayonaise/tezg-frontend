// /publicacion/:listingId — listing detail (FRONTEND_PLAN.md §8): what is for sale, its price and availability, the
// seller, and the one next step the listing allows: buy from a shop, contact an individual seller, or offer a trade.
import { Link, useNavigate, useParams } from 'react-router';
import { CONDITION_LABEL, cardAlt, useCardEntry } from '../../api/catalog';
import type { OutputOf } from '../../api/client';
import { useProcedure } from '../../api/query';
import { CardArt } from '../../ui/patterns/CardArt';
import { useViewer } from '../../api/session';
import { Facts, Price, StateIndicator, type StateClass } from '../../ui/patterns/basics';
import { Banner } from '../../ui/patterns/Banner';
import { ExplainabilityBanner } from '../../ui/patterns/ExplainabilityBanner';
import { QueryView } from '../../ui/patterns/QueryView';
import { SellerBadge } from '../../ui/patterns/SellerBadge';
import { useAction } from '../../ui/patterns/useAction';
import { Button } from '../../ui/primitives/Button';
import { Tag } from '../../ui/primitives/controls';
import { PageHeading } from '../../ui/primitives/PageHeading';
import styles from '../../ui/patterns/page.module.css';
import { HiddenReasonBanner } from '../../ui/patterns/HiddenReason';

import { tr } from '../../i18n/tr';
const STATE: Record<string, { cls: StateClass; label: string }> = {
  Active: { cls: 'confirmed', label: tr('Activa') },
  Unverified: { cls: 'pending', label: tr('Tienda sin verificar · aún no se puede comprar') },
  Paused: { cls: 'inert', label: tr('Pausada: la tienda está recargando su saldo') },
  Hidden: { cls: 'inert', label: tr('Oculta por moderación') },
  Withdrawn: { cls: 'inert', label: tr('Retirada') },
  Deactivated: { cls: 'inert', label: tr('Desactivada por quien la publicó') },
};

/** Who sells: the name, whether the shop is verified, since when they are on TEZG and their rating (QA 2026-12, BL-86:
 *  LST-16 said "Tienda verificada" for every shop, verified or not). The listing read carries the seller facts; the
 *  profile adds the rating. */
function SellerBlock({ listing }: { listing: OutputOf<'inventory.get'> }) {
  const profile = useProcedure('reputation.profile', { userId: listing.sellerId, page: 1 });
  if (!profile.data) return null;
  const { seller, aggregate } = profile.data;
  return (
    <div className={styles.card}>
      <h2>{tr('Vendedor')}</h2>
      <SellerBadge userId={listing.sellerId} name={listing.sellerName ?? seller.displayName ?? null} kind={seller.kind === 'business' ? 'business' : 'individual'}
        verified={listing.sellerVerified ?? false} since={listing.sellerSince ?? null}
        rating={{ averageTenths: aggregate.averageTenths, count: aggregate.count }} />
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
              ...(l.condition ? [{ label: tr('Estado'), value: CONDITION_LABEL[l.condition] ?? l.condition }] : []),
              { label: tr('Disponibles'), value: String(l.availability) },
              ...(l.openToTrade ? [{ label: tr('Intercambios'), value: <Tag special>{tr('Acepta intercambio')}</Tag> }] : []),
            ]} />
            {l.description && <p>{l.description}</p>}
            {l.components && l.components.length > 0 && (
              // What the bundle holds (QA 2026-12, BL-57: LST-07): the buyer reads every card before asking for it.
              <section aria-labelledby="bundle-heading">
                <h2 id="bundle-heading">{tr('Qué incluye el lote')}</h2>
                <ul>
                  {l.components.map((c) => (
                    <li key={`${c.catalogEntryId}-${c.condition}`}>
                      <Link to={`/c/${c.catalogEntryId}`}>{c.name}</Link> · {CONDITION_LABEL[c.condition] ?? c.condition} · {tr('{0} por lote', c.perBundleQty)}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {own && l.state === 'Hidden' && <HiddenReasonBanner reason={l.hiddenReason} />}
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
            <SellerBlock listing={l} />
          </article>
        );
      }}
    </QueryView>
  );
}

/**
 * The owner's own listing: deactivate it right here, and the rest in Mis publicaciones (QA 2026-12, BL-60: LST-21; the
 * owner had only a link). A deactivated listing is not served by `inventory.get`, not even to its owner, so after
 * deactivating the owner goes to Mis publicaciones, where it can be reactivated.
 */
function OwnerActions({ listingId, state }: { listingId: string; state: string }) {
  const navigate = useNavigate();
  const deactivate = useAction('inventory.deactivate', { invalidates: ['inventory.mine'], success: tr('Desactivaste la publicación.'), what: tr('el cambio') });
  return (
    <>
    <Banner tone="notice">
      <p>{tr('Esta es tu publicación.')}</p>
      <div className={`${styles.actions} ${styles.ctaColumn}`}>
        <Link className="button-link" to="/vender/publicaciones">{tr('Editar precio o unidades')}</Link>
        {state === 'Active' && (
          <Button pending={deactivate.pending} onClick={async () => { if (await deactivate.run({ listingId })) void navigate('/vender/publicaciones'); }}>{tr('Desactivar')}</Button>
        )}
      </div>
    </Banner>
    {deactivate.refusal && <ExplainabilityBanner focusOnMount decision={deactivate.refusal} />}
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
