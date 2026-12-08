// Trading (FRONTEND_PLAN.md §8): /ofertar/:listingId — 8.1 Offer; /actividad/intercambios — 8.3 My trades;
// /intercambios/:offerId — 8.2 Timeline. Offers alternate turns (offer, counter, …); whoever's turn it is may counter,
// accept (the seller) or reject, and the proposer may withdraw. Accepting reserves the card and opens the hand-off
// (meet in person, copyable text); both then confirm completion. Cancelling an accepted trade is confirmed once.
// The timeline polls every 30 s, since it shows the other party's moves; a lost race re-renders the current state.
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useProcedure } from '../../api/query';
import { useViewer } from '../../api/session';
import { fecha } from '../../lib/format';
import { ActivityNav } from '../../ui/patterns/ActivityNav';
import { Banner } from '../../ui/patterns/Banner';
import { EmptyState, StateIndicator, type StateClass } from '../../ui/patterns/basics';
import { CopyButton } from '../../ui/patterns/CopyButton';
import { ErrorSummary } from '../../ui/patterns/ErrorSummary';
import { ExplainabilityBanner } from '../../ui/patterns/ExplainabilityBanner';
import { QueryView } from '../../ui/patterns/QueryView';
import { useAction } from '../../ui/patterns/useAction';
import { Button } from '../../ui/primitives/Button';
import { ConfirmDialog } from '../../ui/primitives/ConfirmDialog';
import { Select } from '../../ui/primitives/controls';
import { Pager } from '../../ui/primitives/nav';
import { PageHeading } from '../../ui/primitives/PageHeading';
import styles from '../../ui/patterns/page.module.css';
import { EMPTY_TERMS_MESSAGE, isEmptyTerms, TermsEditor, TermsSummary, type Terms } from './TermsEditor';

import { tr } from '../../i18n/tr';
const EMPTY: Terms = { offeredItems: [], cashCop: 0, requestedQty: 1 };

export const OFFER_STATUS: Record<string, { cls: StateClass; label: string }> = {
  Open: { cls: 'pending', label: tr('Abierta') },
  Accepted: { cls: 'confirmed', label: tr('Aceptada') },
  Rejected: { cls: 'error', label: tr('Rechazada') },
  Withdrawn: { cls: 'inert', label: tr('Retirada') },
  Expired: { cls: 'inert', label: tr('Vencida') },
  Unfulfillable: { cls: 'inert', label: tr('No disponible: la carta ya no está') },
  Cancelled: { cls: 'inert', label: tr('Cancelada') },
};

const ACTION_WORDS: Record<string, string> = {
  offer: tr('ofreció'), counter: tr('contraofertó'), accept: tr('aceptó'), reject: tr('rechazó'), withdraw: tr('retiró la oferta'), markedUnfulfillable: tr('la carta dejó de estar disponible'), cancel: tr('canceló'),
};
/** Your own rounds, in the second person: «Ofreciste», never «Tú ofreció» (QA 2026-12, BL-28). */
const MY_ACTION_WORDS: Record<string, string> = {
  offer: tr('Ofreciste'), counter: tr('Contraofertaste'), accept: tr('Aceptaste'), reject: tr('Rechazaste'), withdraw: tr('Retiraste la oferta'), markedUnfulfillable: tr('La carta dejó de estar disponible'), cancel: tr('Cancelaste'),
};

export function OfferPage() {
  const { listingId = '' } = useParams();
  const navigate = useNavigate();
  const listing = useProcedure('inventory.get', { listingId });
  const [terms, setTerms] = useState<Terms>(EMPTY);
  const [triedEmpty, setTriedEmpty] = useState(false);
  const emptyError = triedEmpty && isEmptyTerms(terms) ? EMPTY_TERMS_MESSAGE : undefined;
  const offer = useAction('trading.offer', { invalidates: ['trading.mine'], success: tr('Enviaste tu oferta.'), what: tr('tu oferta') });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (isEmptyTerms(terms)) { setTriedEmpty(true); return; }
    const out = await offer.run({ listingId, terms });
    if (out) navigate(`/intercambios/${out.offerId}`, { replace: true });
  };
  return (
    <QueryView query={listing} what={tr('esta publicación')} notAvailable={{ message: tr('Esta publicación ya no está disponible.') }}>
      {(l) => (
        <section className={styles.narrow}>
          <PageHeading>{tr('Ofrecer un intercambio')}</PageHeading>
          <p>{tr('Por:')}{' '}<Link to={`/publicacion/${listingId}`}>{l.title}</Link></p>
          {!l.openToTrade && <Banner tone="inert"><p>{tr('Esta carta no está abierta a intercambios. Puedes contactar al vendedor para comprarla.')}</p></Banner>}
          <form className={styles.card} onSubmit={submit} aria-label={tr('Tu oferta')}>
            <ErrorSummary items={emptyError ? [{ fieldId: 'offer-search', message: emptyError }] : []} />
            <TermsEditor value={terms} onChange={setTerms} searchId="offer-search" error={emptyError} />
            <p>{tr('Tu oferta:')}{' '}<TermsSummary terms={terms} /></p>
            <p className={styles.meta}>{tr('La oferta vence en 7 días si nadie responde.')}</p>
            {offer.refusal && <ExplainabilityBanner focusOnMount decision={offer.refusal} />}
            {offer.failure && <Banner focusOnMount tone="refusal"><p>{offer.failure}</p></Banner>}
            <Button type="submit" variant="primary" pending={offer.pending} pendingLabel={tr('Enviando…')}>{tr('Enviar oferta')}</Button>
          </form>
        </section>
      )}
    </QueryView>
  );
}

export function MyTradesPage() {
  const [side, setSide] = useState<'any' | 'sent' | 'received'>('any');
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const trades = useProcedure('trading.mine', { side, cursor: cursors[cursors.length - 1] ?? null }, { poll: true, placeholderData: (p) => p });
  return (
    <section>
      <PageHeading>{tr('Actividad')}</PageHeading>
      <ActivityNav />
      <Select label={tr('Mostrar')} value={side} onChange={(e) => { setSide(e.target.value as typeof side); setCursors([null]); }}
        options={[{ value: 'any', label: tr('Todas') }, { value: 'sent', label: tr('Las que enviaste') }, { value: 'received', label: tr('Las que recibiste') }]} />
      <QueryView query={trades} what={tr('tus intercambios')}>
        {(data) => data.offers.length === 0 ? <EmptyState>{tr('No tienes intercambios todavía.')}</EmptyState> : (
          <>
            <ul className={styles.rowList} aria-label={tr('Tus intercambios')}>
              {data.offers.map((o) => {
                const s = OFFER_STATUS[o.status] ?? { cls: 'inert' as const, label: o.status };
                const last = o.rounds.filter((r) => r.terms).at(-1);
                return (
                  <li key={o.offerId} className={styles.rowItem}>
                    <div>
                      <h3><Link to={`/intercambios/${o.offerId}`}>{tr('Intercambio · ronda {0}', o.roundCount)}</Link></h3>
                      {last?.terms && <p className={styles.meta}>{tr('Última oferta:')}{' '}<TermsSummary terms={last.terms} /></p>}
                      {o.status === 'Open' && <p className={styles.meta}>{tr('Vence el {0}', fecha(o.expiresAt))}</p>}
                    </div>
                    <StateIndicator state={s.cls}>{s.label}</StateIndicator>
                  </li>
                );
              })}
            </ul>
            <Pager hasPrevious={cursors.length > 1} hasNext={data.nextCursor !== null}
              onPrevious={() => setCursors((c) => c.slice(0, -1))} onNext={() => setCursors((c) => [...c, data.nextCursor])} />
          </>
        )}
      </QueryView>
    </section>
  );
}

function Handoff({ offerId }: { offerId: string }) {
  const handoff = useProcedure('trading.handoff', { offerId });
  if (!handoff.data) return null;
  return (
    <div className={styles.card}>
      <h2>{tr('Para encontrarse')}</h2>
      <p className={styles.copyBox}>{handoff.data.text}</p>
      <div className={styles.actions}>
        <a className="button-link primary" href={handoff.data.externalUrl} target="_blank" rel="noopener noreferrer">{tr('Abrir WhatsApp')}</a>
        <CopyButton text={handoff.data.copyText} label={tr('Copiar mensaje')} />
      </div>
    </div>
  );
}

// Opening the counteroffer moves focus to its heading, and closing it puts focus back where it was (QA TRD-12, TEC-02:
// the form opened below the fold with focus left behind, and cancelling dropped it to <body>). Stable, so it runs once
// per mount, not on every render.
const focusOnMount = (el: HTMLElement | null) => el?.focus();
const focusById = (id: string) => requestAnimationFrame(() => document.getElementById(id)?.focus());

export function TradePage() {
  const { offerId = '' } = useParams();
  const viewer = useViewer();
  const trade = useProcedure('trading.get', { offerId }, { poll: true });
  const listing = useProcedure('inventory.get', { listingId: trade.data?.listingId ?? '' }, { enabled: Boolean(trade.data?.listingId) });
  const [countering, setCountering] = useState<Terms | null>(null);
  const [counterTriedEmpty, setCounterTriedEmpty] = useState(false);
  const counterEmptyError = counterTriedEmpty && countering && isEmptyTerms(countering) ? EMPTY_TERMS_MESSAGE : undefined;
  const [cancelling, setCancelling] = useState(false);
  const inv = ['trading.get', 'trading.mine'];
  const counter = useAction('trading.counter', { invalidates: inv, success: tr('Enviaste tu contraoferta.'), what: tr('tu contraoferta') });
  const accept = useAction('trading.accept', { invalidates: [...inv, 'inventory.get'], success: tr('Aceptaste la oferta. Ahora acuerden dónde encontrarse.'), what: tr('la aceptación') });
  const reject = useAction('trading.reject', { invalidates: inv, success: tr('Rechazaste la oferta.'), what: tr('el rechazo') });
  const withdraw = useAction('trading.withdraw', { invalidates: inv, success: tr('Retiraste tu oferta.'), what: tr('el retiro') });
  const complete = useAction('trading.confirmCompletion', { invalidates: inv, success: tr('Confirmaste el intercambio.'), what: tr('la confirmación') });
  const cancel = useAction('trading.cancel', { invalidates: inv, success: tr('Cancelaste el intercambio.'), what: tr('la cancelación') });

  return (
    <QueryView query={trade} what={tr('el intercambio')} notAvailable={{ message: tr('No encontramos este intercambio en tu cuenta.'), back: { to: '/actividad/intercambios', label: tr('Volver a tus intercambios') } }}>
      {(t) => {
        const iAmSeller = Boolean(listing.data && viewer.data && listing.data.sellerId === viewer.data.userId);
        const myRole = iAmSeller ? 'seller' : 'proposer';
        const myTurn = t.status === 'Open' && t.turn === myRole;
        const s = OFFER_STATUS[t.status] ?? { cls: 'inert' as const, label: t.status };
        const current = t.rounds.filter((r) => r.terms).at(-1)?.terms ?? null;
        const actions = [counter, accept, reject, withdraw, complete, cancel];
        return (
          <section className={styles.narrow}>
            <PageHeading>{tr('Intercambio')}</PageHeading>
            {listing.data && <p>{tr('Por:')}{' '}<Link to={`/publicacion/${t.listingId}`}>{listing.data.title}</Link></p>}
            <p><StateIndicator state={s.cls}>{s.label}</StateIndicator>{t.status === 'Open' && <span className={styles.meta}> · {myTurn ? tr('Es tu turno') : tr('Esperando la respuesta de la otra persona')} {' '}{tr('· vence el {0}', fecha(t.expiresAt))}</span>}</p>
            {actions.map((a, i) => a.refusal ? <ExplainabilityBanner key={i} focusOnMount decision={a.refusal} /> : a.failure ? <Banner key={i} focusOnMount tone="refusal"><p>{a.failure}</p></Banner> : null)}

            <h2 id="trade-history" tabIndex={-1}>{tr('Historial')}</h2>
            <ol className={styles.rowList} aria-label={tr('Rondas del intercambio')}>
              {t.rounds.map((r) => (
                <li key={r.round} className={styles.rowItem}>
                  <span>{r.actor === myRole ? <strong>{MY_ACTION_WORDS[r.action] ?? r.action}</strong> : <><strong>{r.actor === 'seller' ? tr('Vendedor') : tr('Quien ofrece')}</strong> {ACTION_WORDS[r.action] ?? r.action}</>}{r.terms ? <>: <TermsSummary terms={r.terms} /></> : ''}</span>
                  <span className={styles.meta}>{fecha(r.at)}</span>
                </li>
              ))}
            </ol>

            {myTurn && !countering && (
              <div className={styles.actions}>
                {iAmSeller && <Button variant="primary" pending={accept.pending} onClick={() => void accept.run({ offerId, expectedVersion: t.version })}>{tr('Aceptar')}</Button>}
                {current && <Button id="counter-open" onClick={() => setCountering(current)}>{tr('Contraofertar')}</Button>}
                <Button variant="destructive" pending={reject.pending} onClick={() => void reject.run({ offerId, expectedVersion: t.version })}>{tr('Rechazar')}</Button>
              </div>
            )}
            {t.status === 'Open' && !iAmSeller && (
              <div className={styles.actions}><Button pending={withdraw.pending} onClick={() => void withdraw.run({ offerId, expectedVersion: t.version })}>{tr('Retirar mi oferta')}</Button></div>
            )}
            {countering && (
              <form className={styles.card} aria-label={tr('Tu contraoferta')} onSubmit={async (e) => {
                e.preventDefault();
                if (isEmptyTerms(countering)) { setCounterTriedEmpty(true); return; }
                if (await counter.run({ offerId, terms: countering, expectedVersion: t.version })) { setCountering(null); focusById('trade-history'); }
              }}>
                <h2 ref={focusOnMount} tabIndex={-1}>{tr('Tu contraoferta')}</h2>
                <ErrorSummary items={counterEmptyError ? [{ fieldId: 'counter-search', message: counterEmptyError }] : []} />
                <TermsEditor value={countering} onChange={setCountering} searchId="counter-search" error={counterEmptyError} />
                <div className={styles.actions}>
                  <Button type="submit" variant="primary" pending={counter.pending}>{tr('Enviar contraoferta')}</Button>
                  <Button onClick={() => { setCountering(null); focusById('counter-open'); }}>{tr('Cancelar')}</Button>
                </div>
              </form>
            )}
            {t.status === 'Accepted' && (
              <>
                <Handoff offerId={offerId} />
                <div className={styles.actions}>
                  <Button variant="primary" pending={complete.pending} onClick={() => void complete.run({ offerId })}>{tr('Ya hicimos el intercambio')}</Button>
                  <Button variant="destructive" onClick={() => setCancelling(true)}>{tr('Cancelar intercambio')}</Button>
                </div>
              </>
            )}
            <ConfirmDialog open={cancelling} title={tr('¿Cancelar el intercambio?')} confirmLabel={tr('Cancelar intercambio')} cancelLabel={tr('Volver')} pending={cancel.pending}
              onCancel={() => setCancelling(false)} onConfirm={async () => { if (await cancel.run({ offerId })) setCancelling(false); }}>
              <p>{tr('Se cancelará el intercambio aceptado y la carta volverá a estar disponible. La otra persona verá que lo cancelaste.')}</p>
            </ConfirmDialog>
          </section>
        );
      }}
    </QueryView>
  );
}
