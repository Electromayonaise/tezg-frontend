// {components.order-status-row} (DESIGN.md): the three independent confirmations of an order (AD-2) as three dots,
// each with its words and time, plus the derived status. Terminal states (cancelled, expired) read as inert.
import type { OutputOf } from '../../api/client';
import { fecha } from '../../lib/format';
import { Osd } from '../primitives/Osd';
import { StateIndicator, type StateClass } from './basics';
import styles from './order.module.css';

import { tr } from '../../i18n/tr';
export type OrderView = OutputOf<'orders.get'>;

export const ORDER_STATUS: Record<OrderView['status'], { cls: StateClass; label: string }> = {
  AwaitingPayment: { cls: 'pending', label: tr('Esperando tu pago') },
  Paid: { cls: 'pending', label: tr('Pagado · esperando que la tienda confirme') },
  PaymentConfirmed: { cls: 'pending', label: tr('La tienda confirmó tu pago · en camino') },
  Closed: { cls: 'confirmed', label: tr('Recibido · pedido cerrado') },
  Cancelled: { cls: 'inert', label: tr('Cancelado') },
  Expired: { cls: 'inert', label: tr('Venció sin pago') },
};

export const ORDER_STATUS_BUSINESS: Partial<Record<OrderView['status'], string>> = {
  Paid: tr('Pagado · confirma que recibiste la transferencia'),
  PaymentConfirmed: tr('Confirmaste el pago · esperando que el comprador reciba'),
  Closed: tr('Recibido por el comprador · cerrado'),
};

export function OrderStatusRow({ order }: { order: OrderView }) {
  const status = ORDER_STATUS[order.status];
  const label = order.role === 'business' ? (ORDER_STATUS_BUSINESS[order.status] ?? status.label) : status.label;
  const steps = [
    { label: tr('Pago enviado'), at: order.buyerPaidConfirmedAt },
    { label: tr('Pago confirmado por la tienda'), at: order.sellerReceivedConfirmedAt },
    { label: tr('Pedido recibido'), at: order.buyerItemReceivedConfirmedAt },
  ];
  const terminal = order.status === 'Cancelled' || order.status === 'Expired';
  return (
    <div className={styles.status}>
      <p><StateIndicator state={status.cls}>{label}</StateIndicator> {terminal && <Osd>{tr('STOP ■')}</Osd>}</p>
      {!terminal && (
        <ol className={styles.steps}>
          {steps.map((s) => (
            <li key={s.label} data-done={s.at ? true : undefined}>
              <span className={styles.dot} aria-hidden="true" />
              <span>{s.label}</span>
              <span className={styles.when}>{s.at ? fecha(s.at) : tr('Pendiente')}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
