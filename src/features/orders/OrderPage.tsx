// /pedidos/:orderId — 6.2 Order detail (FRONTEND_PLAN.md §8), as the buyer sees it. Polled every 30 s while visible,
// since it shows the shop's actions. Awaiting payment: the bank details (copyable), the deadline as an absolute time,
// the comprobante upload, then "Ya pagué". Paid and confirmed: "Ya lo recibí". Cancel is confirmed once in a dialog.
// A shop opening one of its sales here is sent to the order desk.
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { call } from '../../api/client';
import { useProcedure } from '../../api/query';
import { fecha } from '../../lib/format';
import { Banner } from '../../ui/patterns/Banner';
import { Facts, Price } from '../../ui/patterns/basics';
import { CopyButton } from '../../ui/patterns/CopyButton';
import { ExplainabilityBanner } from '../../ui/patterns/ExplainabilityBanner';
import { OrderStatusRow } from '../../ui/patterns/OrderStatusRow';
import { QueryView } from '../../ui/patterns/QueryView';
import { UploadDropzone } from '../../ui/patterns/UploadDropzone';
import { useAction } from '../../ui/patterns/useAction';
import { Button } from '../../ui/primitives/Button';
import { ConfirmDialog } from '../../ui/primitives/ConfirmDialog';
import { useAnnouncer } from '../../ui/primitives/LiveRegion';
import { PageHeading } from '../../ui/primitives/PageHeading';
import styles from '../../ui/patterns/page.module.css';

import { tr } from '../../i18n/tr';
const ACCOUNT_TYPE = { savings: tr('Ahorros'), checking: tr('Corriente') } as const;

// The backend words an order's status for whoever reads it ("El comprador confirmó…"). This page is only ever read by
// the buyer, so the status decisions that name the buyer are said to them, in tú. Other codes pass through unchanged.
const TO_BUYER: Record<string, string> = {
  OrderPaid: tr('Confirmaste el pago; falta que la tienda confirme que lo recibió.'),
  OrderPaymentConfirmed: tr('La tienda confirmó que recibió el pago; falta que confirmes que recibiste el producto.'),
  OrderCompleted: tr('Confirmaste que recibiste el producto; el pedido está cerrado.'),
  OrderCancelled: tr('Cancelaste el pedido antes de pagarlo.'),
};

// Who to write to when an order goes wrong, on every order (QA 2026-12, BL-74: ORD-14).
function SupportLine() {
  const contact = useProcedure('orders.supportContact.get', undefined);
  if (!contact.data) return null;
  const { email, whatsappE164 } = contact.data;
  return (
    <p className={styles.meta}>
      {tr('¿Problemas con este pedido? Escríbenos a')}{' '}<a href={`mailto:${email}`}>{email}</a>
      {whatsappE164 && <>{' '}{tr('o por')}{' '}<a href={`https://wa.me/${whatsappE164.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer">{tr('WhatsApp')}</a></>}.
    </p>
  );
}

export default function OrderPage() {
  const { orderId = '' } = useParams();
  const { announce } = useAnnouncer();
  const order = useProcedure('orders.get', { orderId }, { poll: true });
  const shop = useProcedure('reputation.profile', { userId: order.data?.businessId ?? '', page: 1 }, { enabled: Boolean(order.data?.businessId) });
  const [cancelling, setCancelling] = useState(false);
  const invalidates = ['orders.get', 'orders.mine'];
  const upload = useAction('orders.uploadComprobante', { invalidates, success: tr('Subiste tu comprobante. Cuando hayas transferido, confirma tu pago.'), what: tr('tu comprobante') });
  const paid = useAction('orders.confirmPaid', { invalidates, success: tr('Confirmaste tu pago. Le avisamos a la tienda.'), what: tr('tu confirmación de pago') });
  const received = useAction('orders.confirmItemReceived', { invalidates: [...invalidates, 'collections.prompts.list'], success: tr('Confirmaste que recibiste tu pedido. ¡Disfrútalo!'), what: tr('tu confirmación') });
  const cancel = useAction('orders.cancel', { invalidates, success: tr('Cancelaste el pedido.'), what: tr('la cancelación') });

  // A change that arrives by poll is announced politely ("Andrés confirmó que recibió tu pago").
  const lastStatus = useRef<string | null>(null);
  useEffect(() => {
    const status = order.data?.status;
    if (status && lastStatus.current && lastStatus.current !== status && status === 'PaymentConfirmed') {
      announce(tr('{0} confirmó que recibió tu pago.', shop.data?.seller.displayName ?? 'La tienda'));
    }
    if (status) lastStatus.current = status;
  }, [order.data?.status, shop.data, announce]);

  return (
    <QueryView query={order} what={tr('tu pedido')} notAvailable={{ message: tr('No encontramos este pedido en tu cuenta.'), back: { to: '/actividad/pedidos', label: tr('Volver a tus pedidos') } }}>
      {(o) => {
        if (o.role === 'business') return <Navigate replace to={`/tienda/pedidos/${o.orderId}`} />;
        const pi = o.paymentInstructions;
        const shopName = shop.data?.seller.displayName ?? tr('la tienda');
        const banners = [upload, paid, received, cancel].map((a, i) => a.refusal ? <ExplainabilityBanner key={i} focusOnMount decision={a.refusal} /> : a.failure ? <Banner key={i} focusOnMount tone="refusal"><p>{a.failure}</p></Banner> : null);
        return (
          <section className={styles.narrow}>
            <PageHeading>{tr('Pedido')}</PageHeading>
            <p>{o.listingTitle}{o.qty > 1 ? ` ×${o.qty}` : ''} · <Price value={o.totalCop} /></p>
            {o.businessId && <p className={styles.meta}>{tr('Vendido por')}{' '}<Link to={`/perfil/${o.businessId}`}>{shopName}</Link></p>}
            <OrderStatusRow order={o} />
            <ExplainabilityBanner decision={{ ...o.decision, humanMessage: TO_BUYER[o.decision.reasonCode] ?? o.decision.humanMessage }} />
            {banners}

            {o.status === 'AwaitingPayment' && (
              <>
                <div className={styles.card}>
                  <h2>{tr('Cómo pagar')}</h2>
                  <p>{tr('Transfiere')}{' '}<strong><Price value={o.totalCop} suffix /></strong> {' '}{tr('a {0} antes del', shopName)}{' '}<strong>{fecha(o.expiresAt)}</strong>{/* the es-CO time already ends in «m.»: no second period (QA 2026-12, BL-28) */}{/\.$/.test(fecha(o.expiresAt)) ? '' : '.'}</p>
                  {pi ? (
                    <>
                      <Facts items={[
                        { label: tr('Banco'), value: pi.bankName },
                        { label: tr('Tipo de cuenta'), value: ACCOUNT_TYPE[pi.accountType] },
                        { label: tr('Número de cuenta'), value: pi.accountNumber },
                        { label: tr('Titular'), value: pi.holderName },
                      ]} />
                      <CopyButton label={tr('Copiar datos de pago')} text={`${pi.bankName}\n${ACCOUNT_TYPE[pi.accountType]} ${pi.accountNumber}\n${pi.holderName}`} />
                    </>
                  ) : <p>{tr('Los datos de pago no están disponibles.')}</p>}
                </div>
                <div className={styles.card}>
                  <h2>{tr('Tu comprobante')}</h2>
                  {o.comprobanteUploadedAt && <p>{tr('Subiste tu comprobante el {0}. Puedes reemplazarlo hasta que confirmes tu pago.', fecha(o.comprobanteUploadedAt))}</p>}
                  <UploadDropzone label={o.comprobanteUploadedAt ? tr('Reemplazar comprobante') : tr('Subir comprobante de la transferencia')}
                    getTicket={() => call('orders.createComprobanteUpload', { orderId })}
                    onUploaded={(uploadKey) => void upload.run({ orderId, uploadKey })} />
                  <div className={styles.actions}>
                    {o.comprobanteUploadedAt
                      ? <Button variant="primary" pending={paid.pending} onClick={() => void paid.run({ orderId })}>{tr('Ya pagué')}</Button>
                      : <p className={styles.meta}>{tr('Sube tu comprobante para poder confirmar tu pago.')}</p>}
                    <Button variant="destructive" onClick={() => setCancelling(true)}>{tr('Cancelar pedido')}</Button>
                  </div>
                </div>
              </>
            )}
            {o.status === 'PaymentConfirmed' && (
              <div className={styles.actions}>
                <Button variant="primary" pending={received.pending} onClick={() => void received.run({ orderId })}>{tr('Ya lo recibí')}</Button>
              </div>
            )}
            {o.status === 'Closed' && o.businessId && (
              <div className={styles.actions}>
                <Link className="button-link" to={`/resenas/${o.businessId}`}>{tr('Reseñar a {0}', shopName)}</Link>
                <Link className="button-link" to="/actividad/sugerencias">{tr('Agregar a mi colección')}</Link>
              </div>
            )}
            <SupportLine />
            <ConfirmDialog open={cancelling} title={tr('¿Cancelar este pedido?')} confirmLabel={tr('Cancelar pedido')} cancelLabel={tr('Volver')} pending={cancel.pending}
              onCancel={() => setCancelling(false)}
              onConfirm={async () => { if (await cancel.run({ orderId })) setCancelling(false); }}>
              <p>{tr('Se cancelará tu pedido de {0} y la tienda dejará de apartarte las unidades. Si ya transferiste, escríbele a {1} antes de cancelar.', o.listingTitle, shopName)}</p>
            </ConfirmDialog>
          </section>
        );
      }}
    </QueryView>
  );
}
