// The shop desk (FRONTEND_PLAN.md §8 → Shop desk; EXPERIENCE.md → "Business D"): /tienda/estado — 5.2 Status;
// /tienda/pagos — payment instructions; /tienda/pedidos — 6.3 Order desk (and one sale); /tienda/saldo — 7.1 Balance
// and top-ups; /tienda/movimientos — 7.2 Ledger. The application pages address the shop as usted; its selling
// pages as tú (EXPERIENCE.md → Voice and Tone). Ledger amounts carry + and −, never colour alone.
import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { call } from '../../api/client';
import { useProcedure } from '../../api/query';
import { cop, dia, fecha } from '../../lib/format';
import { FxCountUp } from '../../ui/fx/adapters';
import { Banner } from '../../ui/patterns/Banner';
import { EmptyState, Facts, Price, StateIndicator, type StateClass } from '../../ui/patterns/basics';
import { DataTable } from '../../ui/patterns/DataTable';
import { ErrorSummary } from '../../ui/patterns/ErrorSummary';
import { ExplainabilityBanner } from '../../ui/patterns/ExplainabilityBanner';
import { OrderStatusRow, ORDER_STATUS, ORDER_STATUS_BUSINESS } from '../../ui/patterns/OrderStatusRow';
import { QueryView } from '../../ui/patterns/QueryView';
import { UploadDropzone } from '../../ui/patterns/UploadDropzone';
import { useAction, type FieldMap } from '../../ui/patterns/useAction';
import { t } from '../../i18n/es-CO';
import { Button } from '../../ui/primitives/Button';
import { Select } from '../../ui/primitives/controls';
import { Pager } from '../../ui/primitives/nav';
import { PageHeading } from '../../ui/primitives/PageHeading';
import { TextField } from '../../ui/primitives/TextField';
import styles from '../../ui/patterns/page.module.css';
import shop from './shop.module.css';

import { tr } from '../../i18n/tr';
const MINUS = '−';

// ------------------------------------------------------------------ 5.2 status (usted)

type StepState = 'done' | 'current' | 'refused' | 'todo';
const STEP_WORD: Record<StepState, string> = { done: tr('Hecho'), current: tr('En curso'), refused: tr('No aprobada'), todo: tr('Pendiente') };

function Track({ states }: { states: readonly [StepState, StepState, StepState] }) {
  const steps = [
    { title: tr('Envía la solicitud'), text: tr('Los datos de la tienda, sus documentos y la cuenta donde le pagan.') },
    { title: tr('La revisamos'), text: tr('Una persona del equipo revisa los documentos. Mientras tanto ya puede publicar.') },
    { title: tr('Vende con la insignia'), text: tr('Sus publicaciones se pueden comprar y muestran la insignia de verificación.') },
  ];
  return (
    <ol className={shop.track} aria-label={tr('Pasos de la verificación')}>
      {steps.map((st, i) => (
        <li key={st.title} className={shop.step} data-state={states[i]}>
          <span className={shop.stepState}>{STEP_WORD[states[i]!]}</span>
          <h3>{st.title}</h3>
          <p>{st.text}</p>
        </li>
      ))}
    </ol>
  );
}

/** The verified-shop stamp, decorative: the heading next to it says the same in words. */
function Stamp({ word, dim = false, mark = '✓' }: { word: string; dim?: boolean; mark?: string }) {
  return (
    <div className={shop.stamp} data-dim={dim ? '' : undefined} aria-hidden="true">
      <span className={shop.stampMark}>{mark}</span>
      <span className={shop.stampWord}>{word}</span>
    </div>
  );
}

/** The platform's rejection reasons in plain words (QA SHOP-02: the server message carried the code and an ISO date). */
const REJECTION_REASON: Record<string, string> = {
  DataMismatch: tr('Los datos que ingresó no coinciden con sus documentos.'),
  IncompleteDocuments: tr('Faltan documentos o no se pueden leer.'),
  ExternalPresenceUnverifiable: tr('No pudimos confirmar la presencia de su tienda en el enlace que compartió.'),
  FraudSuspected: tr('La información enviada no permite verificar la tienda de forma segura.'),
  ProhibitedGoods: tr('La tienda ofrece productos que TEZG no permite.'),
};

interface RejectedStatus { barred: boolean; reapplyNotBefore: string | null; decision: { citations: { inputs?: Record<string, unknown> | null }[] } }

/** A refusal in the refusal tone, the reason once, and the way back: the date only while it is still ahead. */
function RejectedNotice({ status: s, now }: { status: RejectedStatus; now: number }) {
  const code = s.decision.citations.map((c) => c.inputs?.reasonCode).find((v): v is string => typeof v === 'string');
  const waiting = !s.barred && s.reapplyNotBefore !== null && Date.parse(s.reapplyNotBefore) > now;
  const canReapply = !s.barred && !waiting;
  return (
    <Banner tone="refusal" title={tr('Su solicitud no fue aprobada')}
      action={canReapply ? <Link className="button-link primary" to="/tienda/solicitud">{tr('Volver a solicitar')}</Link> : undefined}>
      <p>{(code && REJECTION_REASON[code]) ?? tr('Si necesita conocer el motivo, escríbanos a soporte.')}</p>
      <p>{s.barred ? tr('Esta decisión es definitiva para esta cuenta.') : waiting ? tr('Puede volver a solicitar desde el {0}.', dia(s.reapplyNotBefore!)) : tr('Puede volver a solicitar ahora.')}</p>
    </Banner>
  );
}

export function ApplicationStatusPage() {
  const status = useProcedure('verification.myStatus', {});
  const [now] = useState(() => Date.now());
  return (
    <section className={shop.status}>
      <PageHeading>{tr('Estado de su solicitud')}</PageHeading>
      <QueryView query={status} what={tr('el estado de su solicitud')}>
        {(s) => s.status === 'none' ? (
          <>
            <div className={shop.statusHero}>
              <div>
                <h2>{tr('Aún no ha solicitado la verificación')}</h2>
                <p>{tr('Verifique su tienda para que sus publicaciones muestren la insignia y los compradores le paguen dentro de TEZG. Toma unos minutos y puede publicar desde que la envíe.')}</p>
                <Link className="button-link primary" to="/tienda/solicitud">{tr('Solicitar verificación')}</Link>
              </div>
              <Stamp dim mark="?" word={tr('Sin verificar')} />
            </div>
            <Track states={['current', 'todo', 'todo']} />
          </>
        ) : s.status === 'Pending' ? (
          <>
            <div className={shop.statusHero}>
              <div>
                <h2>{tr('Estamos revisando su tienda')}</h2>
                <p>{tr('Ya puede publicar. Sus publicaciones se verán sin la insignia de verificación y aún no se podrán comprar. Los compradores pueden escribirle dentro de TEZG con un aviso de «tienda aún no verificada».')}</p>
                <Link className="button-link primary" to="/vender/nueva">{tr('Publicar una carta')}</Link>
              </div>
              {/* A tick would read as approved while the review is still open (QA SHOP-17). */}
              <Stamp dim mark="…" word={tr('En revisión')} />
            </div>
            <Track states={['done', 'current', 'todo']} />
          </>
        ) : s.status === 'Approved' ? (
          <>
            <div className={shop.statusHero}>
              <div>
                <h2>{tr('Su tienda está verificada')}</h2>
                <p>{tr('Sus publicaciones ya muestran la insignia de verificación. Recargue su saldo de comisión para empezar a vender.')}</p>
                <Link className="button-link primary" to="/tienda/saldo">{tr('Recargar saldo')}</Link>
              </div>
              <Stamp word={tr('Verificada')} />
            </div>
            <Track states={['done', 'done', 'done']} />
          </>
        ) : (
          <>
            <div className={shop.statusHero}>
              <div>
                <h2>{tr('No pudimos verificar su tienda')}</h2>
                <RejectedNotice status={s} now={now} />
              </div>
            </div>
            <Track states={['done', 'refused', 'todo']} />
          </>
        )}
      </QueryView>
    </section>
  );
}

// ------------------------------------------------------------------ payment instructions (usted)

// Each nested path to its own input, under one summary that takes focus (QA SHOP-12: the holder's error sat only in a
// banner that repeated the account number's, and focus fell to <body>).
const PAYMENT_FIELDS: FieldMap = {
  instructions: { id: 'pay-bankName', label: tr('Datos de pago') },
  'instructions.bankName': { id: 'pay-bankName', label: tr('Banco') },
  'instructions.accountType': { id: 'pay-accountType', label: tr('Tipo de cuenta') },
  'instructions.accountNumber': { id: 'pay-accountNumber', label: tr('Número de cuenta') },
  'instructions.holderName': { id: 'pay-holderName', label: tr('Titular') },
};
const TOPUP_FIELDS: FieldMap = {
  amountCop: { id: 'topup-amount', label: tr('Valor transferido') },
  transferReference: { id: 'topup-reference', label: tr('Referencia de la transferencia') },
};

export function PaymentInstructionsPage() {
  const [bank, setBank] = useState('');
  const [type, setType] = useState<'savings' | 'checking'>('savings');
  const [number, setNumber] = useState('');
  const [holder, setHolder] = useState('');
  const update = useAction('verification.updatePaymentInstructions', { success: tr('Guardó sus datos de pago. Los pedidos nuevos los mostrarán.'), what: tr('sus datos de pago'), fields: PAYMENT_FIELDS });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void update.run({ instructions: { bankName: bank.trim(), accountType: type, accountNumber: number.replace(/\D/g, ''), holderName: holder.trim(), qrUploadKey: null } });
  };
  return (
    <section className={styles.narrow}>
      <PageHeading>{tr('Datos de pago')}</PageHeading>
      <p>{tr('Los compradores verán estos datos para transferirle. Los pedidos ya creados conservan los datos que tenían.')}</p>
      <ErrorSummary title={update.summary.length ? t.form.summaryUsted(update.summary.length) : undefined} items={update.summary} />
      <form className={styles.card} onSubmit={submit} aria-label={tr('Datos de pago')}>
        <TextField id="pay-bankName" label={tr('Banco')} value={bank} onChange={(e) => setBank(e.target.value)} error={update.fieldError('instructions.bankName') ?? update.fieldError('instructions')} />
        <Select id="pay-accountType" error={update.fieldError('instructions.accountType')} label={tr('Tipo de cuenta')} value={type} onChange={(e) => setType(e.target.value as typeof type)} options={[{ value: 'savings', label: tr('Ahorros') }, { value: 'checking', label: tr('Corriente') }]} />
        <TextField id="pay-accountNumber" label={tr('Número de cuenta')} hint={tr('Solo dígitos, entre 6 y 20')} inputMode="numeric" value={number} onChange={(e) => setNumber(e.target.value)} error={update.fieldError('instructions.accountNumber')} />
        <TextField id="pay-holderName" label={tr('Titular')} hint={tr('Entre 2 y 80 caracteres')} value={holder} onChange={(e) => setHolder(e.target.value)} error={update.fieldError('instructions.holderName')} />
        {update.refusal && <ExplainabilityBanner focusOnMount decision={update.refusal} />}
        {update.failure && <Banner focusOnMount tone="refusal"><p>{update.failure}</p></Banner>}
        <Button type="submit" variant="primary" pending={update.pending}>{tr('Guardar')}</Button>
      </form>
    </section>
  );
}

// ------------------------------------------------------------------ 6.3 order desk (tú)

/** The shop's front page says when its listings are paused, not only the balance page (QA SHOP-07). */
function PausedNotice() {
  const account = useProcedure('commission.myAccount', {});
  const a = account.data?.account;
  if (!a || a.state !== 'Exhausted') return null;
  return (
    <Banner tone="notice" title={tr('Tus publicaciones están pausadas')}
      action={<Link className="button-link primary" to="/tienda/saldo">{tr('Recargar saldo')}</Link>}>
      <p>{a.neededToResumeCop ? tr('Tu saldo de comisiones se agotó. Recarga al menos {0} para que vuelvan a verse.', cop(a.neededToResumeCop)) : tr('Tu saldo de comisiones se agotó. Recarga para que vuelvan a verse.')}</p>
    </Banner>
  );
}

export function OrderDeskPage() {
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const sales = useProcedure('orders.sales', { cursor: cursors[cursors.length - 1] ?? null }, { poll: true, placeholderData: (p) => p });
  return (
    <section>
      <PageHeading>{tr('Pedidos')}</PageHeading>
      <PausedNotice />
      <p className={styles.meta}>{tr('Aparecen aquí cuando el comprador confirma que pagó. Se actualiza cada 30 segundos.')}</p>
      <QueryView query={sales} what={tr('tus pedidos')}>
        {(data) => (
          <>
            <DataTable caption={tr('Pedidos pagados')} rowKey={(o) => o.orderId}
              empty={<EmptyState>{tr('Aún no tienes pedidos pagados.')}</EmptyState>}
              rows={data.items}
              columns={[
                { key: 'item', header: tr('Publicación'), cell: (o) => <Link to={`/tienda/pedidos/${o.orderId}`}>{o.listingTitle}{o.qty > 1 ? ` ×${o.qty}` : ''}</Link> },
                { key: 'status', header: tr('Estado'), cell: (o) => <StateIndicator state={ORDER_STATUS[o.status].cls}>{ORDER_STATUS_BUSINESS[o.status] ?? ORDER_STATUS[o.status].label}</StateIndicator> },
                { key: 'paid', header: tr('Pagado'), cell: (o) => (o.buyerPaidConfirmedAt ? fecha(o.buyerPaidConfirmedAt) : '—') },
                { key: 'total', header: tr('Total'), numeric: true, cell: (o) => cop(o.totalCop) },
              ]} />
            <Pager hasPrevious={cursors.length > 1} hasNext={data.nextCursor !== null} onPrevious={() => setCursors((c) => c.slice(0, -1))} onNext={() => setCursors((c) => [...c, data.nextCursor])} />
          </>
        )}
      </QueryView>
    </section>
  );
}

export function SalePage() {
  const { orderId = '' } = useParams();
  const order = useProcedure('orders.get', { orderId }, { poll: true });
  const confirm = useAction('orders.confirmPaymentReceived', { invalidates: ['orders.get', 'orders.sales', 'commission.myAccount'], success: tr('Confirmaste que recibiste el pago.'), what: tr('tu confirmación') });
  const [viewing, setViewing] = useState(false);
  const comprobante = useProcedure('orders.comprobanteUrl', { orderId }, { enabled: viewing, staleTime: 0, gcTime: 0 });
  return (
    <QueryView query={order} what={tr('el pedido')} notAvailable={{ message: tr('No encontramos este pedido en tu tienda.'), back: { to: '/tienda/pedidos', label: tr('Volver a Pedidos') } }}>
      {(o) => (
        <section className={styles.narrow}>
          <PageHeading>{tr('Pedido')}</PageHeading>
          <p>{o.listingTitle}{o.qty > 1 ? ` ×${o.qty}` : ''} · <Price value={o.totalCop} /></p>
          <OrderStatusRow order={o} />
          <ExplainabilityBanner decision={o.decision} />
          <div className={styles.card}>
            <h2>{tr('Comprobante del comprador')}</h2>
            {!viewing ? <Button onClick={() => setViewing(true)}>{tr('Ver comprobante')}</Button> : comprobante.data?.url ? (
              // A signed URL is never cached and regenerates on demand (FRONTEND_PLAN.md §10 → Security).
              <p><a href={comprobante.data.url} target="_blank" rel="noopener noreferrer">{tr('Abrir el comprobante')}</a> {' '}{tr('· vence a las {0} ·', comprobante.data.expiresAt ? fecha(comprobante.data.expiresAt) : '—')}{' '}<button type="button" className="button-link" onClick={() => void comprobante.refetch()}>{tr('Volver a abrir')}</button></p>
            ) : comprobante.isError ? <p>{tr('No pudimos abrir el comprobante. El almacenamiento de archivos puede no estar disponible en este entorno.')}</p> : <p>{tr('Cargando…')}</p>}
          </div>
          {o.status === 'Paid' && (
            <div className={styles.actions}>
              <Button variant="primary" pending={confirm.pending} onClick={() => void confirm.run({ orderId })}>{tr('Confirmar que recibí el pago')}</Button>
            </div>
          )}
          {confirm.refusal && <ExplainabilityBanner focusOnMount decision={confirm.refusal} />}
        </section>
      )}
    </QueryView>
  );
}

// ------------------------------------------------------------------ 7.1 balance and top-ups (tú)

const TOPUP: Record<string, { cls: StateClass; label: string }> = { Pending: { cls: 'pending', label: tr('En revisión') }, Confirmed: { cls: 'confirmed', label: tr('Confirmada') }, Rejected: { cls: 'error', label: tr('Rechazada') } };

export function BalancePage() {
  const account = useProcedure('commission.myAccount', {});
  const topUps = useProcedure('commission.myTopUps', { cursor: null }, { poll: true });
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [uploadKey, setUploadKey] = useState<string | null>(null);
  const request = useAction('commission.requestTopUp', { invalidates: ['commission.myTopUps'], success: tr('Enviaste tu recarga. Te avisamos aquí cuando la revisemos.'), what: tr('tu recarga'), fields: TOPUP_FIELDS });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!uploadKey) return;
    if (await request.run({ amountCop: Number(amount.replace(/\D/g, '')) || 0, transferReference: reference.trim(), uploadKey })) { setAmount(''); setReference(''); setUploadKey(null); }
  };
  return (
    <section>
      <PageHeading>{tr('Saldo de comisiones')}</PageHeading>
      <QueryView query={account} what={tr('tu saldo')}>
        {(a) => a.account === null ? (
          <Banner tone="notice"><p>{tr('Tu cuenta de comisiones se abre cuando aprobamos tu tienda.')}</p></Banner>
        ) : (
          <>
            <p className={styles.card} style={{ fontSize: '2rem', fontWeight: 600 }}>
              <FxCountUp value={a.account.balanceCop} format={(n) => cop(n)} prefix="$" />
            </p>
            <p><StateIndicator state={a.account.state === 'Funded' ? (a.account.lowBalance ? 'pending' : 'confirmed') : 'error'}>
              {a.account.state === 'Funded' ? (a.account.lowBalance ? tr('Saldo bajo') : tr('Con saldo')) : tr('Sin saldo: tus publicaciones están pausadas{0}', a.account.neededToResumeCop ? `. Recarga al menos ${cop(a.account.neededToResumeCop)} para reanudar` : '')}
            </StateIndicator></p>
            <p><Link className="standalone-link" to="/tienda/movimientos">{tr('Ver movimientos')}</Link></p>
          </>
        )}
      </QueryView>

      <h2>{tr('Recargar')}</h2>
      <form className={styles.card} onSubmit={submit} aria-label={tr('Recargar saldo')}>
        <ErrorSummary items={request.summary} />
        <TextField id="topup-amount" label={tr('Valor transferido')} hint={tr('Entre $20.000 y $10.000.000')} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} error={request.fieldError('amountCop')} />
        <TextField id="topup-reference" label={tr('Referencia de la transferencia')} hint={tr('Entre 4 y 40 caracteres, como aparece en tu banco')} value={reference} onChange={(e) => setReference(e.target.value)} error={request.fieldError('transferReference')} />
        <UploadDropzone label={tr('Comprobante de la transferencia')} getTicket={() => call('commission.createTopUpProofUpload', {})} onUploaded={setUploadKey} />
        {request.refusal && <ExplainabilityBanner focusOnMount decision={request.refusal} />}
        {request.failure && <Banner focusOnMount tone="refusal"><p>{request.failure}</p></Banner>}
        {uploadKey ? <Button type="submit" variant="primary" pending={request.pending}>{tr('Enviar recarga')}</Button> : <p className={styles.meta}>{tr('Sube el comprobante para poder enviar la recarga.')}</p>}
      </form>

      <h2>{tr('Tus recargas')}</h2>
      <QueryView query={topUps} what={tr('tus recargas')}>
        {(t) => (
          <DataTable caption={tr('Recargas')} rowKey={(r) => r.topUpRequestId} rows={t.rows} empty={<EmptyState>{tr('Aún no has enviado recargas.')}</EmptyState>}
            columns={[
              { key: 'when', header: tr('Enviada'), cell: (r) => fecha(r.submittedAt) },
              { key: 'ref', header: tr('Referencia'), cell: (r) => r.transferReference },
              { key: 'status', header: tr('Estado'), cell: (r) => <>{<StateIndicator state={TOPUP[r.status]!.cls}>{TOPUP[r.status]!.label}</StateIndicator>}{r.rejectionReason ? <p className={styles.meta}>{r.rejectionReason}</p> : null}</> },
              { key: 'amount', header: tr('Valor'), numeric: true, cell: (r) => cop(r.amountCop) },
            ]} />
        )}
      </QueryView>
    </section>
  );
}

// ------------------------------------------------------------------ 7.2 ledger (tú)

export function LedgerPage() {
  const account = useProcedure('commission.myAccount', {});
  return (
    <section>
      <PageHeading>{tr('Movimientos')}</PageHeading>
      <p><Link className="standalone-link" to="/tienda/saldo">{tr('Volver al saldo')}</Link></p>
      <QueryView query={account} what={tr('tus movimientos')}>
        {(a) => (
          <>
            {a.account && <Facts items={[{ label: tr('Saldo actual'), value: cop(a.account.balanceCop) }]} />}
            <DataTable caption={tr('Movimientos de comisiones')} rowKey={(l) => String(l.seq)} rows={a.ledger} empty={<EmptyState>{tr('Aún no hay movimientos.')}</EmptyState>}
              columns={[
                { key: 'when', header: tr('Fecha'), cell: (l) => fecha(l.at) },
                { key: 'what', header: tr('Movimiento'), cell: (l) => l.kind === 'TopUp' ? tr('Recarga confirmada') : <>{tr('Comisión de un pedido')}{l.orderId ? <> · <Link to={`/tienda/pedidos/${l.orderId}`}>{tr('ver pedido')}</Link></> : null}</> },
                { key: 'amount', header: tr('Valor'), numeric: true, cell: (l) => `${l.kind === 'TopUp' ? '+' : MINUS}${cop(l.amountCop)}` },
                { key: 'after', header: tr('Saldo después'), numeric: true, cell: (l) => cop(l.balanceAfter) },
              ]} />
          </>
        )}
      </QueryView>
    </section>
  );
}
