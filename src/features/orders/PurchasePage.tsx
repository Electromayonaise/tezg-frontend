// /comprar/:listingId — 6.1 Purchase (FRONTEND_PLAN.md §8): choose the quantity, see the total, and reserve. A full
// page, never a modal (EXPERIENCE.md → Interaction Primitives). A refusal (sold out, a lost race, an unverified
// email) is a banner above the button; on success the order page shows how to pay, with the deadline as a time.
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useProcedure } from '../../api/query';
import { useViewer } from '../../api/session';
import { cop } from '../../lib/format';
import { Banner } from '../../ui/patterns/Banner';
import { Facts, Price } from '../../ui/patterns/basics';
import { ExplainabilityBanner } from '../../ui/patterns/ExplainabilityBanner';
import { QueryView } from '../../ui/patterns/QueryView';
import { useAction } from '../../ui/patterns/useAction';
import { Button } from '../../ui/primitives/Button';
import { PageHeading } from '../../ui/primitives/PageHeading';
import { TextField } from '../../ui/primitives/TextField';
import styles from '../../ui/patterns/page.module.css';

import { tr } from '../../i18n/tr';
export default function PurchasePage() {
  const { listingId = '' } = useParams();
  const navigate = useNavigate();
  const viewer = useViewer();
  const listing = useProcedure('inventory.get', { listingId });
  const [qty, setQty] = useState('1');
  const create = useAction('orders.create', { invalidates: ['orders.mine', 'inventory.get'], success: tr('Reservaste tu compra. Ahora paga a la tienda.'), what: tr('tu compra') });

  return (
    <QueryView query={listing} what={tr('esta publicación')} notAvailable={{ message: tr('Esta publicación ya no está disponible.'), back: { to: '/cerca', label: tr('Buscar otra publicación de esta carta') } }}>
      {(l) => {
        const n = Math.max(1, Math.min(l.availability, Number(qty) || 1));
        const submit = async (e: FormEvent) => {
          e.preventDefault();
          const order = await create.run({ listingId, qty: n });
          if (order) navigate(`/pedidos/${order.orderId}`, { replace: true });
        };
        return (
          <section className={styles.narrow}>
            <PageHeading>{tr('Comprar')}</PageHeading>
            <p><Link to={`/publicacion/${listingId}`}>{l.title}</Link></p>
            <Facts items={[{ label: tr('Precio'), value: <Price value={l.priceCop} /> }, { label: tr('Disponibles'), value: String(l.availability) }]} />
            {viewer.data && !viewer.data.emailVerified && (
              <Banner tone="notice"><p>{tr('Para comprar, primero confirma tu correo. Te enviamos un enlace a {0}.', viewer.data.email)}</p></Banner>
            )}
            <form className={styles.card} onSubmit={submit} aria-label={tr('Reservar compra')}>
              <TextField label={tr('Cantidad')} type="number" min={1} max={l.availability} hint={tr('Entre 1 y {0}', l.availability)} value={qty} onChange={(e) => setQty(e.target.value)} />
              <p>{tr('Total:')}{' '}<strong>{cop(l.priceCop * n)}</strong></p>
              <p className={styles.meta}>{tr('Al reservar, la tienda te aparta las unidades y tienes 48 horas para pagar por transferencia y subir tu comprobante.')}</p>
              {create.refusal && <ExplainabilityBanner focusOnMount decision={create.refusal}
                action={<Link className="button-link" to="/cerca">{tr('Buscar otra publicación de esta carta')}</Link>} />}
              {create.failure && <Banner focusOnMount tone="refusal"><p>{create.failure}</p></Banner>}
              <Button type="submit" variant="primary" pending={create.pending} pendingLabel={tr('Reservando…')}>{tr('Reservar y pagar')}</Button>
            </form>
          </section>
        );
      }}
    </QueryView>
  );
}
