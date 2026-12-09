// The admin panel (FRONTEND_PLAN.md §8 → Admin; EXPERIENCE.md → "D — the admin panel"), in usted. Nine areas:
// 5.3 review queue, 7.3 top-ups, 11.3 moderation, 2.3 feed console, failed deliveries, 7.2/7.4 commissions, 1.3 account
// inspector, 11.4/5.4 audit, 5.5 policies. Banners here add reason codes and rule ids. Destructive decisions open a
// native dialog that restates the target and the consequence. Queues poll every 30 s. A lost race re-renders the
// current state with the other admin's decision.
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { call, type OutputOf } from '../../api/client';
import { useProcedure } from '../../api/query';
import { cop, fecha } from '../../lib/format';
import { Banner } from '../../ui/patterns/Banner';
import { EmptyState, Facts, StateIndicator } from '../../ui/patterns/basics';
import { DataTable } from '../../ui/patterns/DataTable';
import { ExplainabilityBanner } from '../../ui/patterns/ExplainabilityBanner';
import { QueryView } from '../../ui/patterns/QueryView';
import { ErrorSummary, type SummaryItem } from '../../ui/patterns/ErrorSummary';
import { useAction, type ActionState, type FieldMap } from '../../ui/patterns/useAction';
import { Button } from '../../ui/primitives/Button';
import { ConfirmDialog } from '../../ui/primitives/ConfirmDialog';
import { Checkbox, Select, Textarea } from '../../ui/primitives/controls';
import { Pager } from '../../ui/primitives/nav';
import { PageHeading } from '../../ui/primitives/PageHeading';
import { TextField } from '../../ui/primitives/TextField';
import styles from '../../ui/patterns/page.module.css';
import { HIDE_REASONS } from '../../ui/patterns/HiddenReason';

import { tr } from '../../i18n/tr';
// Backend enums are English codes; these are the words a person reads.
const APPLICATION_STATUS: Record<string, string> = { Pending: tr('Pendiente'), Approved: tr('Aprobada'), Rejected: tr('Rechazada') };
const INGEST_STATUS: Record<string, string> = { Running: tr('En curso'), Completed: tr('Completada'), Failed: tr('Falló') };
// QA 2026-12, BL-83: the audit reads in words, not codes.
const MODERATION_ACTION: Record<string, string> = { hide: tr('Ocultó'), unhide: tr('Volvió a mostrar') };
const DECISION_LABEL: Record<string, string> = { Approved: tr('Aprobada'), Rejected: tr('Rechazada') };
const LEGAL_FIELDS: Record<string, string> = { type: tr('tipo de documento'), number: tr('número'), documentKeys: tr('documentos') };
function procedureLabel(p: string): string {
  if (p === 'verification.getApplicationForReview') return tr('Revisión de la solicitud');
  return p.startsWith('job:') ? tr('Proceso automático') : p;
}
/** An admin whose account P-IDN.names no longer knows still reads as someone, never as a blank. */
const nameOr = (name: string | null) => name ?? tr('Cuenta sin nombre');
const ORDER_STATUS_ADMIN: Record<string, string> = {
  AwaitingPayment: tr('Esperando pago'), Paid: tr('Pagado'), PaymentConfirmed: tr('Pago confirmado'), Closed: tr('Cerrado'), Cancelled: tr('Cancelado'), Expired: tr('Vencido'),
};

// A form's field problems read with its visible labels, each linked to its input (QA ADM-08: «listingId: …» in a banner).
function Outcome({ a }: { a: ActionState & { summary: SummaryItem[] } }) {
  if (a.refusal) return <ExplainabilityBanner focusOnMount decision={a.refusal} surface="admin" />;
  if (a.failure) return <Banner focusOnMount tone="refusal"><p>{a.failure}</p></Banner>;
  if (a.summary.length) return <ErrorSummary items={a.summary} />;
  return null;
}

const LISTING_FIELDS: FieldMap = {
  listingId: { id: 'mod-listingId', label: tr('Identificador de la publicación') },
  reasonCode: { id: 'mod-listingReason', label: tr('Motivo') },
  note: { id: 'mod-listingNote', label: tr('Nota') },
};
const REASON_FIELDS: FieldMap = {
  code: { id: 'reason-code', label: tr('Código') },
  textEsCo: { id: 'reason-text', label: tr('Texto para la tienda') },
  policy: { id: 'reason-days', label: tr('Días antes de volver a solicitar') },
};
const SUPPORT_FIELDS: FieldMap = {
  'contact.email': { id: 'support-email', label: tr('Correo') },
  'contact.whatsappE164': { id: 'support-whatsapp', label: tr('WhatsApp') },
};

/** Reasons as full-width options, none chosen at first: a hurried click must not send the wrong one (QA ADP-06). */
function ReasonChoices({ name, value, onChange, options, error }: { name: string; value: string; onChange: (v: string) => void; options: readonly { value: string; label: string }[]; error?: string | undefined }) {
  return (
    <fieldset className={styles.choices} aria-describedby={error ? `${name}-error` : undefined} aria-invalid={error ? true : undefined}>
      <legend>{tr('Motivo')}</legend>
      {options.map((o) => (
        <label key={o.value}><input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} /> <span>{o.label}</span></label>
      ))}
      {error && <p id={`${name}-error`} className={styles.choicesError}>{error}</p>}
    </fieldset>
  );
}

/** The visible receipt of an admin decision, beside the polite announcement (QA ADP-07). */
function Done({ message }: { message: string | null }) {
  return message ? <Banner tone="done"><p>{message}</p></Banner> : null;
}

const PICK_REASON = tr('Elija un motivo.');

function useCursorPages() {
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  return {
    cursor: cursors[cursors.length - 1] ?? null,
    pager: (next: string | null) => <Pager hasPrevious={cursors.length > 1} hasNext={next !== null} onPrevious={() => setCursors((c) => c.slice(0, -1))} onNext={() => setCursors((c) => [...c, next])} />,
    reset: () => setCursors([null]),
  };
}

// ------------------------------------------------------------------ 5.3 review queue

export function ReviewQueuePage() {
  // QA 2026-12, BL-80: a decided application leaves the queue but stays findable under «Resueltas».
  const [view, setView] = useState<'pending' | 'decided'>('pending');
  return (
    <section>
      <PageHeading>{tr('Solicitudes de tiendas')}</PageHeading>
      <div className={styles.actions} role="group" aria-label={tr('Qué solicitudes ver')}>
        <Button variant={view === 'pending' ? 'primary' : 'secondary'} aria-pressed={view === 'pending'} onClick={() => setView('pending')}>{tr('Pendientes')}</Button>
        <Button variant={view === 'decided' ? 'primary' : 'secondary'} aria-pressed={view === 'decided'} onClick={() => setView('decided')}>{tr('Resueltas')}</Button>
      </div>
      {view === 'pending' ? <PendingApplications /> : <DecidedApplications />}
    </section>
  );
}

function PendingApplications() {
  const { cursor, pager } = useCursorPages();
  const queue = useProcedure('verification.queue', { cursor }, { poll: true, placeholderData: (p) => p });
  return (
    <>
      <QueryView query={queue} what={tr('la cola de solicitudes')}>
        {(q) => (
          <>
            <DataTable caption={tr('Solicitudes pendientes, la más antigua primero')} rowKey={(r) => r.applicationId} rows={q.items}
              empty={<EmptyState>{tr('No hay solicitudes pendientes.')}</EmptyState>}
              columns={[
                { key: 'name', header: tr('Tienda'), cell: (r) => <Link to={`/admin/solicitudes/${r.applicationId}`}>{r.businessName}</Link> },
                { key: 'city', header: tr('Ciudad'), cell: (r) => r.city },
                { key: 'at', header: tr('Enviada'), cell: (r) => fecha(r.submittedAt) },
              ]} />
            {pager(q.nextCursor)}
          </>
        )}
      </QueryView>
    </>
  );
}

/** S-FR-VER-5.decisions: every approval and rejection, newest first, with who decided and why. */
function DecisionsTable({ caption }: { caption: string }) {
  const { cursor, pager } = useCursorPages();
  const decisions = useProcedure('verification.decisions', { cursor }, { placeholderData: (p) => p });
  return (
    <QueryView query={decisions} what={tr('las decisiones')}>
      {(d) => (
        <>
          <DataTable caption={caption} rowKey={(r) => r.logId} rows={d.rows} empty={<EmptyState>{tr('Aún no hay solicitudes resueltas.')}</EmptyState>}
            columns={[
              { key: 'name', header: tr('Tienda'), cell: (r) => <Link to={`/admin/solicitudes/${r.applicationId}`}>{r.businessName}</Link> },
              { key: 'd', header: tr('Decisión'), cell: (r) => <StateIndicator state={r.decision === 'Approved' ? 'confirmed' : 'error'}>{DECISION_LABEL[r.decision] ?? r.decision}</StateIndicator> },
              { key: 'why', header: tr('Motivo'), cell: (r) => (r.decision === 'Approved' ? '—' : <>{r.reasonText ?? r.reasonCode}{r.note ? <><br /><span className={styles.meta}>{tr('Nota: {0}', r.note)}</span></> : null}</>) },
              { key: 'who', header: tr('Quién'), cell: (r) => nameOr(r.adminName) },
              { key: 'at', header: tr('Fecha'), cell: (r) => fecha(r.at) },
            ]} />
          {pager(d.nextCursor)}
        </>
      )}
    </QueryView>
  );
}

function DecidedApplications() {
  return <DecisionsTable caption={tr('Solicitudes resueltas, la más reciente primero')} />;
}

/** The signed links. A file the storage cannot serve shows its own error page, so the way out is said here, beside the
 *  links (QA ADP-01: a bare «Not found» with no words of ours); a link without a URL is named unavailable outright. */
function DocumentList({ documents }: { documents: readonly { url: string; expiresAt: string }[] }) {
  if (documents.length === 0) return <p>{tr('La solicitud no trae documentos.')}</p>;
  return (
    <>
      <ul>{documents.map((d, i) => (
        <li key={`${i}-${d.url}`}>
          {d.url ? <><a href={d.url} target="_blank" rel="noopener noreferrer">{tr('Documento {0}', i + 1)}</a>{' '}{tr('· vence {0}', fecha(d.expiresAt))}</> : <>{tr('Documento {0}', i + 1)} · {tr('Documento no disponible')}</>}
        </li>
      ))}</ul>
      <p className={styles.meta}>{tr('Si un documento no abre, vuelva a abrir la solicitud para generar el enlace. Si sigue sin abrir, el documento no está disponible: rechace con el motivo de documentos incompletos.')}</p>
    </>
  );
}

export function ApplicationReviewPage() {
  const { applicationId = '' } = useParams();
  // The legal-identity read is audited (AD-VER-2), so it is a command, run once per visit.
  const review = useAction('verification.getApplicationForReview', { what: tr('la solicitud') });
  const [app, setApp] = useState<OutputOf<'verification.getApplicationForReview'> | null>(null);
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void review.run({ applicationId }).then(setApp);
  }, [review, applicationId]);
  const reasons = useProcedure('verification.reasons.list', {});
  const approve = useAction('verification.approve', { invalidates: ['verification.queue'], success: tr('Aprobó la solicitud.'), what: tr('la aprobación') });
  const reject = useAction('verification.reject', { invalidates: ['verification.queue'], success: tr('Rechazó la solicitud.'), what: tr('el rechazo') });
  const [rejecting, setRejecting] = useState(false);
  const [approving, setApproving] = useState(false);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | undefined>(undefined);
  const [note, setNote] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const active = (reasons.data?.reasons ?? []).filter((r) => r.active);

  return (
    <section className={styles.narrow}>
      <PageHeading>{tr('Revisar solicitud')}</PageHeading>
      <p><Link className="standalone-link" to="/admin/solicitudes">{tr('Volver a Solicitudes')}</Link></p>
      <Outcome a={review} />
      {app && (
        <>
          <Facts items={[
            { label: tr('Tienda'), value: app.businessName },
            { label: tr('Ciudad'), value: app.city },
            { label: tr('Enlace'), value: <a className="standalone-link" href={app.externalPresenceUrl} target="_blank" rel="noopener noreferrer">{app.externalPresenceUrl}</a> },
            { label: tr('Documento legal'), value: `${app.legalIdentity.type} ${app.legalIdentity.number}` },
            { label: tr('Enviada'), value: fecha(app.submittedAt) },
            { label: tr('Estado'), value: APPLICATION_STATUS[app.status] ?? app.status },
          ]} />
          {app.decision && (
            <>
              <h2>{tr('Decisión')}</h2>
              <Facts items={[
                { label: tr('Quién'), value: nameOr(app.decision.decidedByName) },
                { label: tr('Fecha'), value: fecha(app.decision.decidedAt) },
                ...(app.decision.reasonCode ? [{ label: tr('Motivo'), value: app.decision.reasonText ?? app.decision.reasonCode }] : []),
                ...(app.decision.note ? [{ label: tr('Nota para la tienda'), value: app.decision.note }] : []),
              ]} />
            </>
          )}
          <h2>{tr('Documentos')}</h2>
          <p className={styles.meta}>{tr('Los enlaces vencen en 10 minutos; vuelva a abrir la solicitud para generarlos de nuevo. Esta consulta quedó registrada.')}</p>
          <DocumentList documents={app.documents} />
          <Done message={done} />
          {app.status === 'Pending' && (
            <>
              <div className={styles.actions}>
                <Button variant="primary" onClick={() => setApproving(true)}>{tr('Aprobar')}</Button>
                <Button variant="destructive" onClick={() => { setReason(''); setReasonError(undefined); setRejecting(true); }}>{tr('Rechazar')}</Button>
              </div>
              <ul className={styles.meta}>
                <li>{tr('Aprobar: la tienda recibe la insignia de verificación y sus publicaciones se pueden comprar dentro de TEZG.')}</li>
                <li>{tr('Rechazar: la tienda ve el motivo y la nota, y puede volver a solicitar cuando el motivo lo permita.')}</li>
              </ul>
            </>
          )}
          <Outcome a={approve} />
          <Outcome a={reject} />
          <ConfirmDialog open={approving} destructive={false} title={tr('¿Aprobar la solicitud de {0}?', app.businessName)} confirmLabel={tr('Aprobar solicitud')} pending={approve.pending}
            onCancel={() => setApproving(false)}
            onConfirm={async () => { const o = await approve.run({ applicationId }); if (o) { setApproving(false); setApp({ ...app, status: o.status }); setDone(tr('Aprobó la solicitud de {0}. La tienda ya muestra la insignia.', app.businessName)); } }}>
            <p>{tr('La tienda recibirá la insignia de verificación y sus publicaciones se podrán comprar. Esta decisión no se deshace desde este panel.')}</p>
          </ConfirmDialog>
          <ConfirmDialog open={rejecting} title={tr('¿Rechazar la solicitud de {0}?', app.businessName)} confirmLabel={tr('Rechazar solicitud')} pending={reject.pending}
            onCancel={() => setRejecting(false)}
            onConfirm={async () => {
              if (!reason) { setReasonError(PICK_REASON); return; }
              const o = await reject.run({ applicationId, reasonCode: reason, note: note.trim() || null });
              if (o) { setRejecting(false); setApp({ ...app, status: o.status }); setDone(tr('Rechazó la solicitud de {0}. La tienda verá el motivo.', app.businessName)); }
            }}>
            <ReasonChoices name="reject-reason" value={reason} error={reasonError} onChange={(v) => { setReason(v); setReasonError(undefined); }}
              options={active.map((r) => ({ value: r.code, label: `${r.textEsCo} (${r.barred ? tr('definitivo') : tr('puede volver en {0} días', r.cooldownDays)})` }))} />
            <Textarea label={tr('Nota para la tienda (opcional)')} maxLength={500} rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
            <p>{tr('La tienda verá el motivo y la nota. Sus publicaciones se retirarán hasta que la aprueben. Esta decisión no se deshace desde este panel.')}</p>
          </ConfirmDialog>
        </>
      )}
    </section>
  );
}

// ------------------------------------------------------------------ 7.3 top-ups

export function TopUpsPage() {
  const { cursor, pager } = useCursorPages();
  const queue = useProcedure('commission.admin.topUpQueue', { cursor }, { poll: true, placeholderData: (p) => p });
  const confirm = useAction('commission.admin.confirmTopUp', { invalidates: ['commission.admin.topUpQueue'], success: tr('Confirmó la recarga.'), what: tr('la confirmación') });
  const reject = useAction('commission.admin.rejectTopUp', { invalidates: ['commission.admin.topUpQueue'], success: tr('Rechazó la recarga.'), what: tr('el rechazo') });
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const openProof = async (topUpRequestId: string) => {
    try { const { url } = await call('commission.topUpProofUrl', { topUpRequestId }); window.open(url, '_blank', 'noopener,noreferrer'); } catch { /* the banner of the next action explains */ }
  };
  return (
    <section>
      <PageHeading>{tr('Recargas')}</PageHeading>
      <Outcome a={confirm} />
      <Outcome a={reject} />
      <QueryView query={queue} what={tr('las recargas')}>
        {(q) => (
          <>
            <DataTable caption={tr('Recargas por revisar')} rowKey={(r) => r.topUpRequestId} rows={q.rows} empty={<EmptyState>{tr('No hay recargas por revisar.')}</EmptyState>}
              columns={[
                { key: 'shop', header: tr('Tienda'), cell: (r) => <Link to={`/perfil/${r.businessId}`}>{tr('Ver tienda')}</Link> },
                { key: 'ref', header: tr('Referencia'), cell: (r) => r.transferReference },
                { key: 'at', header: tr('Enviada'), cell: (r) => fecha(r.submittedAt) },
                { key: 'amount', header: tr('Valor'), numeric: true, cell: (r) => cop(r.amountCop) },
                { key: 'actions', header: tr('Acciones'), cell: (r) => r.status === 'Pending' ? (
                  <span className={styles.actions}>
                    <Button onClick={() => void openProof(r.topUpRequestId)}>{tr('Ver comprobante')}</Button>
                    <Button variant="primary" pending={confirm.pending} onClick={() => void confirm.run({ topUpRequestId: r.topUpRequestId })}>{tr('Confirmar')}</Button>
                    <Button variant="destructive" onClick={() => setRejecting(r.topUpRequestId)}>{tr('Rechazar')}</Button>
                  </span>
                ) : <StateIndicator state={r.status === 'Confirmed' ? 'confirmed' : 'error'}>{r.status}</StateIndicator> },
              ]} />
            {pager(q.nextCursor)}
          </>
        )}
      </QueryView>
      <ConfirmDialog open={rejecting !== null} title={tr('¿Rechazar esta recarga?')} confirmLabel={tr('Rechazar recarga')} pending={reject.pending}
        onCancel={() => setRejecting(null)}
        onConfirm={async () => { if (rejecting && await reject.run({ topUpRequestId: rejecting, reason: reason.trim() })) { setRejecting(null); setReason(''); } }}>
        <Textarea label={tr('Motivo para la tienda')} hint={tr('Entre 10 y 300 caracteres')} maxLength={300} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
        <p>{tr('La tienda verá el motivo. El saldo no cambia.')}</p>
      </ConfirmDialog>
    </section>
  );
}

// ------------------------------------------------------------------ 11.3 moderation

const REVIEW_REASONS = [['Harassment', tr('Acoso')], ['PersonalData', tr('Datos personales')], ['Spam', 'Spam'], ['OffTopic', tr('Fuera de tema')], ['Other', tr('Otro')]] as const;
const LISTING_REASONS = HIDE_REASONS;

export function ModerationPage() {
  const [query, setQuery] = useState('');
  const [submitted, setSubmitted] = useState('');
  const search = useProcedure('reputation.admin.search', { query: submitted, cursor: null }, { enabled: submitted.length > 0 });
  const hide = useAction('reputation.admin.hide', { invalidates: ['reputation.admin.search', 'reputation.admin.log'], success: tr('Ocultó la reseña.'), what: tr('la moderación') });
  const unhide = useAction('reputation.admin.unhide', { invalidates: ['reputation.admin.search', 'reputation.admin.log'], success: tr('Volvió a mostrar la reseña.'), what: tr('la moderación') });
  const hideListing = useAction('inventory.admin.hide', { invalidates: ['inventory.admin.log'], success: tr('Ocultó la publicación.'), what: tr('la moderación'), fields: LISTING_FIELDS });
  const unhideListing = useAction('inventory.admin.unhide', { invalidates: ['inventory.admin.log'], success: tr('Volvió a mostrar la publicación.'), what: tr('la moderación'), fields: LISTING_FIELDS });
  const [target, setTarget] = useState<{ kind: 'review'; id: string; hidden: boolean; text: string } | null>(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | undefined>(undefined);
  const [note, setNote] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const [listingId, setListingId] = useState('');
  const [listingReason, setListingReason] = useState('');
  const [listingReasonError, setListingReasonError] = useState<string | undefined>(undefined);
  const [listingDone, setListingDone] = useState<string | null>(null);
  const [listingNote, setListingNote] = useState('');
  const [listingHide, setListingHide] = useState(true);

  return (
    <section>
      <PageHeading>{tr('Moderación')}</PageHeading>
      <h2>{tr('Publicaciones')}</h2>
      <Done message={listingDone} />
      <form className={styles.card} aria-label={tr('Moderar una publicación')} onSubmit={async (e: FormEvent) => {
        e.preventDefault();
        setListingDone(null);
        if (!listingReason) { setListingReasonError(PICK_REASON); return; }
        const input = { listingId: listingId.trim(), reasonCode: listingReason as 'Spam', note: listingNote.trim() || null };
        if (await (listingHide ? hideListing.run(input) : unhideListing.run(input))) {
          setListingDone(listingHide ? tr('Ocultó la publicación. Puede volver a mostrarla desde aquí con «Volver a mostrar».') : tr('Volvió a mostrar la publicación.'));
        }
      }}>
        <TextField id="mod-listingId" label={tr('Identificador de la publicación')} hint={tr('El final de la dirección /publicacion/…')} value={listingId} onChange={(e) => setListingId(e.target.value)}
          error={hideListing.fieldError('listingId') ?? unhideListing.fieldError('listingId')} />
        <Select label={tr('Acción')} value={listingHide ? 'hide' : 'unhide'} onChange={(e) => setListingHide(e.target.value === 'hide')} options={[{ value: 'hide', label: tr('Ocultar') }, { value: 'unhide', label: tr('Volver a mostrar') }]}
          hint={listingHide ? tr('La publicación deja de verse en el catálogo y su vendedor ve el motivo. Se puede volver a mostrar.') : tr('La publicación vuelve a verse en el catálogo.')} />
        <Select id="mod-listingReason" label={tr('Motivo')} value={listingReason} onChange={(e) => { setListingReason(e.target.value); setListingReasonError(undefined); }}
          error={listingReasonError ?? hideListing.fieldError('reasonCode') ?? unhideListing.fieldError('reasonCode')}
          options={[{ value: '', label: tr('Elija un motivo…') }, ...LISTING_REASONS.map(([value, label]) => ({ value, label }))]} />
        <Textarea id="mod-listingNote" label={tr('Nota')} maxLength={500} rows={2} value={listingNote} onChange={(e) => setListingNote(e.target.value)}
          error={hideListing.fieldError('note') ?? unhideListing.fieldError('note')} />
        <Outcome a={hideListing} /><Outcome a={unhideListing} />
        <Button type="submit" variant={listingHide ? 'destructive' : 'primary'} pending={hideListing.pending || unhideListing.pending}>{listingHide ? tr('Ocultar publicación') : tr('Mostrar publicación')}</Button>
      </form>

      <h2>{tr('Reseñas')}</h2>
      <Done message={done} />
      <form className={styles.filters} role="search" onSubmit={(e) => { e.preventDefault(); setSubmitted(query.trim()); }}>
        <TextField label={tr('Buscar en el texto de las reseñas')} value={query} onChange={(e) => setQuery(e.target.value)} />
        <Button type="submit">{tr('Buscar')}</Button>
      </form>
      <Outcome a={hide} /><Outcome a={unhide} />
      {search.data && (
        <DataTable caption={tr('Reseñas encontradas')} rowKey={(r) => r.reviewId} rows={search.data.rows} empty={<EmptyState>{tr('Ninguna reseña coincide.')}</EmptyState>}
          columns={[
            { key: 'text', header: tr('Reseña'), cell: (r) => <>{'★'.repeat(r.rating)} {r.text}</> },
            { key: 'by', header: tr('Escrita por'), cell: (r) => <Link to={`/perfil/${r.reviewerId}`}>{nameOr(r.reviewerName)}</Link> },
            { key: 'target', header: tr('Sobre'), cell: (r) => <Link to={`/perfil/${r.targetUserId}`}>{nameOr(r.targetName)}</Link> },
            { key: 'at', header: tr('Fecha'), cell: (r) => fecha(r.createdAt) },
            { key: 'state', header: tr('Estado'), cell: (r) => <StateIndicator state={r.hidden ? 'inert' : 'confirmed'}>{r.hidden ? tr('Oculta') : tr('Visible')}</StateIndicator> },
            { key: 'act', header: tr('Acción'), cell: (r) => <Button variant={r.hidden ? 'secondary' : 'destructive'} onClick={() => { setReason(''); setReasonError(undefined); setDone(null); setTarget({ kind: 'review', id: r.reviewId, hidden: r.hidden, text: r.text }); }}>{r.hidden ? tr('Mostrar') : tr('Ocultar')}</Button> },
          ]} />
      )}
      <ConfirmDialog open={target !== null} title={target?.hidden ? tr('¿Volver a mostrar la reseña?') : tr('¿Ocultar la reseña?')} confirmLabel={target?.hidden ? tr('Mostrar reseña') : tr('Ocultar reseña')}
        destructive={!target?.hidden} pending={hide.pending || unhide.pending} onCancel={() => setTarget(null)}
        onConfirm={async () => {
          if (!target) return;
          if (!reason) { setReasonError(PICK_REASON); return; }
          const input = { reviewId: target.id, reasonCode: reason as 'Spam', note: note.trim() || null };
          if (await (target.hidden ? unhide.run(input) : hide.run(input))) {
            setDone(target.hidden ? tr('Volvió a mostrar la reseña.') : tr('Ocultó la reseña. Puede volver a mostrarla desde esta lista.'));
            setTarget(null); setNote('');
          }
        }}>
        <p>«{target?.text}». {target?.hidden ? tr('Volverá a contar en la calificación.') : tr('Dejará de contar en la calificación de inmediato; quien la escribió verá el motivo. Puede volver a mostrarla después.')}</p>
        <ReasonChoices name="review-reason" value={reason} error={reasonError} onChange={(v) => { setReason(v); setReasonError(undefined); }} options={REVIEW_REASONS.map(([value, label]) => ({ value, label }))} />
        <Textarea label={tr('Nota')} hint={tr('Obligatoria si el motivo es «Otro» (10 a 500 caracteres)')} maxLength={500} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      </ConfirmDialog>

    </section>
  );
}

// ------------------------------------------------------------------ 2.3 feed console and deliveries

export function CatalogConsolePage() {
  const runs = useProcedure('catalog.feed.runs', { cursor: null }, { poll: true });
  const breaker = useProcedure('catalog.fx.breaker', {});
  const tick = useProcedure('admin.jobs.tickHealth', {}, { poll: true });
  const start = useAction('catalog.feed.start', { invalidates: ['catalog.feed.runs'], what: tr('la ingesta') });
  const cont = useAction('catalog.feed.continue', { invalidates: ['catalog.feed.runs'], what: tr('la ingesta') });
  const fx = useAction('catalog.fx.retry', { invalidates: ['catalog.fx.breaker'], success: (o) => `TRM: ${o.outcome}.`, what: tr('la TRM') });
  const [quarantineRun, setQuarantineRun] = useState<string | null>(null);
  const quarantine = useProcedure('catalog.feed.quarantine', { runId: quarantineRun ?? '', cursor: null }, { enabled: quarantineRun !== null });
  const [running, setRunning] = useState(false);

  const runFeed = async () => {
    setRunning(true);
    try {
      const started = await start.run({});
      if (!started) return;
      for (let i = 0; i < 100; i++) {
        const step = await cont.run({ runId: started.runId });
        if (!step || step.done) break;
      }
    } finally { setRunning(false); }
  };

  return (
    <section>
      <PageHeading>{tr('Catálogo')}</PageHeading>
      <div className={styles.actions}>
        <Button variant="primary" pending={running} pendingLabel={tr('Ingestando…')} onClick={() => void runFeed()}>{tr('Ejecutar ingesta')}</Button>
        <Button pending={fx.pending} onClick={() => void fx.run({})}>{tr('Traer la TRM')}</Button>
        <Link className="standalone-link" to="/admin/catalogo/entregas">{tr('Entregas fallidas')}</Link>
      </div>
      <Outcome a={start} /><Outcome a={cont} /><Outcome a={fx} />
      {tick.data && (
        <p><StateIndicator state={tick.data.tickSilent || tick.data.degraded ? 'error' : 'confirmed'}>
          {tick.data.tickSilent ? tr('El reloj de tareas no ha corrido en la última hora') : tick.data.degraded ? tr('Hay tareas con fallas') : tr('Tareas programadas al día')}
        </StateIndicator>{tick.data.lastTickStartedAt ? <span className={styles.meta}> {' '}{tr('· último: {0}', fecha(tick.data.lastTickStartedAt))}</span> : null}</p>
      )}
      {breaker.data && <p className={styles.meta}>{tr('Fuente de la TRM:')}{' '}{breaker.data.state === 'closed' ? 'funcionando' : breaker.data.state === 'open' ? tr('en pausa tras {0} fallas{1}', breaker.data.consecutiveFailures, breaker.data.retryAt ? `, reintenta ${fecha(breaker.data.retryAt)}` : '') : tr('probando de nuevo')}</p>}
      <QueryView query={runs} what={tr('las ingestas')}>
        {(r) => (
          <DataTable caption={tr('Ingestas del feed')} rowKey={(x) => x.runId} rows={r.runs} empty={<EmptyState>{tr('Aún no hay ingestas.')}</EmptyState>}
            columns={[
              { key: 'at', header: tr('Inicio'), cell: (x) => fecha(x.startedAt) },
              { key: 'status', header: tr('Estado'), cell: (x) => <StateIndicator state={x.status === 'Completed' ? 'confirmed' : x.status === 'Failed' ? 'error' : 'pending'}>{INGEST_STATUS[x.status] ?? x.status}</StateIndicator> },
              { key: 'counts', header: tr('Nuevas · actualizadas · iguales'), cell: (x) => `${x.created} · ${x.updated} · ${x.unchanged}` },
              { key: 'q', header: tr('En cuarentena'), numeric: true, cell: (x) => x.quarantined > 0 ? <Button variant="quiet" onClick={() => setQuarantineRun(x.runId)}>{x.quarantined}</Button> : '0' },
            ]} />
        )}
      </QueryView>
      {quarantine.data && (
        <DataTable caption={tr('Filas en cuarentena')} rowKey={(q) => String(q.rowNumber)} rows={quarantine.data.rows}
          columns={[{ key: 'n', header: tr('Fila'), numeric: true, cell: (q) => q.rowNumber }, { key: 'k', header: tr('Clave'), cell: (q) => q.externalKey ?? '—' }, { key: 'r', header: tr('Motivo'), cell: (q) => <code>{q.reasonCode}</code> }]} />
      )}
    </section>
  );
}

export function DeliveriesPage() {
  const [kind, setKind] = useState<'failed' | 'stuck'>('failed');
  const { cursor, pager, reset } = useCursorPages();
  const health = useProcedure('admin.events.deliveryHealth', {}, { poll: true });
  const list = useProcedure('admin.events.deliveries', { kind, cursor }, { poll: true, placeholderData: (p) => p });
  const replay = useAction('admin.events.replay', { invalidates: ['admin.events.deliveries', 'admin.events.deliveryHealth'], success: (o) => (o.status === 'delivered' ? tr('La entrega se completó.') : tr('La entrega volvió a fallar.')), what: tr('el reintento') });
  return (
    <section>
      <PageHeading>{tr('Entregas fallidas')}</PageHeading>
      {health.data && <Facts items={[
        { label: tr('Fallidas'), value: `${health.data.failedCount}${health.data.oldestFirstFailedAt ? tr(' · la más antigua desde {0}', fecha(health.data.oldestFirstFailedAt)) : ''}` },
        { label: tr('Pendientes más de 24 h'), value: String(health.data.stuckPendingCount) },
      ]} />}
      <Select label={tr('Mostrar')} value={kind} onChange={(e) => { setKind(e.target.value as typeof kind); reset(); }} options={[{ value: 'failed', label: tr('Fallidas') }, { value: 'stuck', label: tr('Atascadas') }]} />
      <Outcome a={replay} />
      <QueryView query={list} what={tr('las entregas')}>
        {(d) => (
          <>
            <DataTable caption={tr('Entregas')} rowKey={(x) => `${x.eventId}-${x.subscriber}`} rows={d.rows} empty={<EmptyState>{tr('No hay entregas en este estado.')}</EmptyState>}
              columns={[
                { key: 'type', header: tr('Evento'), cell: (x) => <code>{x.eventType}</code> },
                { key: 'sub', header: tr('Destino'), cell: (x) => x.subscriber },
                { key: 'tries', header: tr('Intentos'), numeric: true, cell: (x) => x.attempts },
                { key: 'err', header: tr('Error'), cell: (x) => x.lastErrorCode ? <code>{x.lastErrorCode}</code> : '—' },
                { key: 'act', header: tr('Acción'), cell: (x) => kind === 'failed' ? <Button pending={replay.pending} onClick={() => void replay.run({ eventId: x.eventId, subscriber: x.subscriber })}>{tr('Reintentar')}</Button> : '—' },
              ]} />
            {pager(d.nextCursor)}
          </>
        )}
      </QueryView>
    </section>
  );
}

// ------------------------------------------------------------------ 7.2 / 7.4 commissions

export function CommissionsPage() {
  const rates = useProcedure('commission.admin.rates', {});
  const last = useProcedure('commission.admin.lastReconciliation', {});
  const [rate, setRate] = useState('');
  const [from, setFrom] = useState('');
  const [fromError, setFromError] = useState<string | undefined>(undefined);
  const setRateAction = useAction('commission.admin.setRate', { invalidates: ['commission.admin.rates'], success: tr('Programó la nueva tarifa.'), what: tr('la tarifa') });
  const reconcile = useAction('commission.reconcile', { invalidates: ['commission.admin.lastReconciliation'], success: tr('Conciliación terminada.'), what: tr('la conciliación') });
  const [businessId, setBusinessId] = useState('');
  const [shown, setShown] = useState('');
  const ledger = useProcedure('commission.admin.ledger', { businessId: shown, cursor: null }, { enabled: shown.length > 0 });
  return (
    <section>
      <PageHeading>{tr('Comisiones')}</PageHeading>
      <h2>{tr('Tarifa')}</h2>
      {rates.data && (
        <>
          <p>{tr('Tarifa vigente:')}{' '}<strong>{(rates.data.currentRateBps / 100).toString().replace('.', ',')} %</strong></p>
          <DataTable caption={tr('Historial de tarifas')} rowKey={(r) => r.effectiveFrom} rows={rates.data.rates}
            columns={[{ key: 'r', header: tr('Tarifa'), numeric: true, cell: (r) => `${(r.rateBps / 100).toString().replace('.', ',')} %` }, { key: 'f', header: tr('Desde'), cell: (r) => fecha(r.effectiveFrom) }]} />
        </>
      )}
      <form className={styles.filters} noValidate onSubmit={(e) => {
        e.preventDefault();
        const at = from ? new Date(from) : null;
        if (!at || Number.isNaN(at.getTime())) { setFromError(tr('Elija la fecha y la hora desde la que rige la tarifa.')); document.getElementById('rate-from')?.focus(); return; }
        setFromError(undefined);
        void setRateAction.run({ rateBps: Math.round(Number(rate.replace(',', '.')) * 100), effectiveFrom: at.toISOString() });
      }} aria-label={tr('Programar tarifa')}>
        <TextField label={tr('Nueva tarifa (%)')} hint={tr('Ej.: 9 o 8,5')} inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} />
        <TextField id="rate-from" required label={tr('Desde')} type="datetime-local" hint={tr('Debe ser una fecha futura')} value={from} error={fromError} onChange={(e) => { setFrom(e.target.value); setFromError(undefined); }} />
        <Button type="submit" pending={setRateAction.pending}>{tr('Programar')}</Button>
      </form>
      <Outcome a={setRateAction} />

      <h2>{tr('Conciliación')}</h2>
      {last.data?.run ? <p>{tr('Última: {0} · {1} cuentas ·', fecha(last.data.run.at), last.data.run.accountsChecked)}{' '}{last.data.run.discrepancies.length === 0 ? tr('sin diferencias') : `${last.data.run.discrepancies.length} diferencias`}</p> : <p>{tr('Aún no se ha conciliado.')}</p>}
      <Button pending={reconcile.pending} onClick={() => void reconcile.run({ businessId: null })}>{tr('Conciliar todas las cuentas')}</Button>
      <Outcome a={reconcile} />

      <h2>{tr('Movimientos de una tienda')}</h2>
      <form className={styles.filters} onSubmit={(e) => { e.preventDefault(); setShown(businessId.trim()); }}>
        <TextField label={tr('Identificador de la tienda')} hint={tr('El final de su dirección /perfil/…')} value={businessId} onChange={(e) => setBusinessId(e.target.value)} />
        <Button type="submit">{tr('Ver')}</Button>
      </form>
      {ledger.data && (
        <>
          <p>{tr('Saldo:')}{' '}{ledger.data.balanceCop === null ? tr('sin cuenta') : cop(ledger.data.balanceCop)}</p>
          <DataTable caption={tr('Movimientos')} rowKey={(l) => String(l.seq)} rows={ledger.data.lines} empty={<EmptyState>{tr('Sin movimientos.')}</EmptyState>}
            columns={[
              { key: 'seq', header: '#', numeric: true, cell: (l) => l.seq },
              { key: 'at', header: tr('Fecha'), cell: (l) => fecha(l.at) },
              { key: 'kind', header: tr('Tipo'), cell: (l) => (l.kind === 'TopUp' ? tr('Recarga') : tr('Comisión ({0})', l.trigger ?? '—')) },
              { key: 'amt', header: tr('Valor'), numeric: true, cell: (l) => `${l.kind === 'TopUp' ? '+' : '−'}${cop(l.amountCop)}` },
              { key: 'after', header: tr('Saldo'), numeric: true, cell: (l) => cop(l.balanceAfter) },
            ]} />
        </>
      )}
    </section>
  );
}

// ------------------------------------------------------------------ 1.3 account inspector

export function AccountsPage() {
  const [userId, setUserId] = useState('');
  const trace = useAction('access.traceCapabilities', { what: tr('la consulta') });
  const [result, setResult] = useState<OutputOf<'access.traceCapabilities'> | null>(null);
  const [lookupId, setLookupId] = useState('');
  const [lookupKind, setLookupKind] = useState<'orderId' | 'buyerId' | 'businessId'>('buyerId');
  const [submitted, setSubmitted] = useState<Record<string, string> | null>(null);
  const lookup = useProcedure('orders.adminLookup', { query: submitted ?? {} }, { enabled: submitted !== null });
  return (
    <section>
      <PageHeading>{tr('Cuentas')}</PageHeading>
      <h2>{tr('Capacidades de una cuenta')}</h2>
      <form className={styles.filters} onSubmit={async (e) => { e.preventDefault(); setResult(await trace.run({ targetUserId: userId.trim() })); }}>
        <TextField label={tr('Identificador de la cuenta')} value={userId} onChange={(e) => setUserId(e.target.value)} />
        <Button type="submit" pending={trace.pending}>{tr('Consultar')}</Button>
      </form>
      <p className={styles.meta}>{tr('Cada consulta queda registrada.')}</p>
      <Outcome a={trace} />
      {result && (
        <DataTable caption={tr('Capacidades ({0})', result.sellerKind)} rowKey={(c) => c.name} rows={result.capabilities}
          columns={[
            { key: 'n', header: tr('Capacidad'), cell: (c) => <code>{c.name}</code> },
            { key: 'v', header: tr('Valor'), cell: (c) => <StateIndicator state={c.value ? 'confirmed' : 'inert'}>{c.value ? tr('Sí') : tr('No')}</StateIndicator> },
            { key: 'f', header: tr('Derivada de'), cell: (c) => c.derivedFrom.map((f) => `${f.fact}: ${String(f.value)}`).join(' · ') },
          ]} />
      )}
      <h2>{tr('Buscar pedidos')}</h2>
      <form className={styles.filters} onSubmit={(e) => { e.preventDefault(); setSubmitted({ [lookupKind]: lookupId.trim() }); }}>
        <Select label={tr('Por')} value={lookupKind} onChange={(e) => setLookupKind(e.target.value as typeof lookupKind)} options={[{ value: 'buyerId', label: tr('Comprador') }, { value: 'businessId', label: tr('Tienda') }, { value: 'orderId', label: tr('Pedido') }]} />
        <TextField label={tr('Identificador')} value={lookupId} onChange={(e) => setLookupId(e.target.value)} />
        <Button type="submit">{tr('Buscar')}</Button>
      </form>
      {lookup.data && (
        <DataTable caption={tr('Pedidos')} rowKey={(o) => o.orderId} rows={lookup.data.orders} empty={<EmptyState>{tr('Sin pedidos.')}</EmptyState>}
          columns={[{ key: 't', header: tr('Publicación'), cell: (o) => o.listingTitle }, { key: 's', header: tr('Estado'), cell: (o) => ORDER_STATUS_ADMIN[o.status] ?? o.status }, { key: 'v', header: tr('Total'), numeric: true, cell: (o) => cop(o.totalCop) }, { key: 'id', header: tr('Pedido'), cell: (o) => <code>{o.orderId}</code> }]} />
      )}
    </section>
  );
}

// ------------------------------------------------------------------ 11.4 / 5.4 audit

function AuditSection<T>({ title, children }: { title: string; children: ReactNode; rows?: T[] }) {
  return <><h2>{title}</h2>{children}</>;
}

const REVIEW_REASON_LABEL: Record<string, string> = Object.fromEntries(REVIEW_REASONS);
const LISTING_REASON_LABEL: Record<string, string> = Object.fromEntries(LISTING_REASONS);
const noteCell = (note: string | null) => note ?? '—';

// QA 2026-12, BL-83: each section names who acted, shows the note, reads in words and pages on its own.
function ReviewLog() {
  const { cursor, pager } = useCursorPages();
  const log = useProcedure('reputation.admin.log', { cursor }, { placeholderData: (p) => p });
  return (
    <QueryView query={log} what={tr('el registro')}>
      {(d) => <>
        <DataTable caption={tr('Reseñas')} rowKey={(r) => r.logId} rows={d.rows} empty={<EmptyState>{tr('Sin registros.')}</EmptyState>}
          columns={[{ key: 'at', header: tr('Fecha'), cell: (r) => fecha(r.at) }, { key: 'who', header: tr('Quién'), cell: (r) => nameOr(r.adminName) }, { key: 'a', header: tr('Acción'), cell: (r) => MODERATION_ACTION[r.action] ?? r.action }, { key: 'r', header: tr('Motivo'), cell: (r) => REVIEW_REASON_LABEL[r.reasonCode] ?? r.reasonCode }, { key: 'n', header: tr('Nota'), cell: (r) => noteCell(r.note) }, { key: 't', header: tr('Reseña'), cell: (r) => r.textSnapshot }]} />
        {pager(d.nextCursor)}
      </>}
    </QueryView>
  );
}

function ListingLog() {
  const { cursor, pager } = useCursorPages();
  const log = useProcedure('inventory.admin.log', { cursor }, { placeholderData: (p) => p });
  return (
    <QueryView query={log} what={tr('el registro')}>
      {(d) => <>
        <DataTable caption={tr('Publicaciones')} rowKey={(r) => r.logId} rows={d.rows} empty={<EmptyState>{tr('Sin registros.')}</EmptyState>}
          columns={[{ key: 'at', header: tr('Fecha'), cell: (r) => fecha(r.at) }, { key: 'who', header: tr('Quién'), cell: (r) => nameOr(r.adminName) }, { key: 'a', header: tr('Acción'), cell: (r) => MODERATION_ACTION[r.action] ?? r.action }, { key: 'r', header: tr('Motivo'), cell: (r) => LISTING_REASON_LABEL[r.reasonCode] ?? r.reasonCode }, { key: 'n', header: tr('Nota'), cell: (r) => noteCell(r.note) }, { key: 't', header: tr('Publicación'), cell: (r) => r.titleSnapshot }]} />
        {pager(d.nextCursor)}
      </>}
    </QueryView>
  );
}

function LegalReadLog() {
  const { cursor, pager } = useCursorPages();
  const log = useProcedure('verification.legalIdentityAudit', { cursor }, { placeholderData: (p) => p });
  return (
    <QueryView query={log} what={tr('el registro')}>
      {(d) => <>
        <DataTable caption={tr('Lecturas')} rowKey={(r) => r.logId} rows={d.rows} empty={<EmptyState>{tr('Sin registros.')}</EmptyState>}
          columns={[
            { key: 'at', header: tr('Fecha'), cell: (r) => fecha(r.at) },
            { key: 'who', header: tr('Quién'), cell: (r) => (r.actorId === null ? tr('Proceso automático') : nameOr(r.actorName)) },
            { key: 'shop', header: tr('Tienda'), cell: (r) => <Link to={`/admin/solicitudes/${r.applicationId}`}>{r.businessName}</Link> },
            { key: 'o', header: tr('Resultado'), cell: (r) => <StateIndicator state={r.outcome === 'granted' ? 'confirmed' : 'error'}>{r.outcome === 'granted' ? tr('Permitida') : tr('Denegada')}</StateIndicator> },
            { key: 'p', header: tr('Dónde'), cell: (r) => procedureLabel(r.procedure) },
            { key: 'f', header: tr('Qué leyó'), cell: (r) => r.fieldsRead.map((f) => LEGAL_FIELDS[f] ?? f).join(', ') || '—' },
          ]} />
        {pager(d.nextCursor)}
      </>}
    </QueryView>
  );
}

export function AuditPage() {
  return (
    <section>
      <PageHeading>{tr('Auditoría')}</PageHeading>
      <AuditSection title={tr('Decisiones de tiendas')}>
        <DecisionsTable caption={tr('Aprobaciones y rechazos, el más reciente primero')} />
      </AuditSection>
      <AuditSection title={tr('Moderación de reseñas')}><ReviewLog /></AuditSection>
      <AuditSection title={tr('Moderación de publicaciones')}><ListingLog /></AuditSection>
      <AuditSection title={tr('Lecturas de identidad legal')}><LegalReadLog /></AuditSection>
    </section>
  );
}

// ------------------------------------------------------------------ 5.5 policies

export function PoliciesPage() {
  const reasons = useProcedure('verification.reasons.list', {});
  const support = useProcedure('orders.supportContact.get', undefined);
  const upsert = useAction('verification.reasons.upsert', { invalidates: ['verification.reasons.list'], success: tr('Guardó el motivo.'), what: tr('el motivo'), fields: REASON_FIELDS });
  const setActive = useAction('verification.reasons.setActive', { invalidates: ['verification.reasons.list'], success: tr('Cambió el motivo.'), what: tr('el motivo') });
  const setSupport = useAction('orders.supportContact.set', { invalidates: ['orders.supportContact.get'], success: tr('Guardó el contacto de soporte.'), what: tr('el contacto'), fields: SUPPORT_FIELDS });
  const [code, setCode] = useState('');
  const [text, setText] = useState('');
  const [barred, setBarred] = useState(false);
  const [days, setDays] = useState('7');
  return (
    <section>
      <PageHeading>{tr('Políticas')}</PageHeading>
      <h2>{tr('Motivos de rechazo')}</h2>
      <Outcome a={setActive} />
      <QueryView query={reasons} what={tr('los motivos')}>
        {(d) => <DataTable caption={tr('Motivos')} rowKey={(r) => r.code} rows={d.reasons}
          columns={[
            { key: 'c', header: tr('Código'), cell: (r) => <code>{r.code}</code> },
            { key: 't', header: tr('Texto para la tienda'), cell: (r) => r.textEsCo },
            { key: 'p', header: tr('Política'), cell: (r) => (r.barred ? tr('Definitivo') : tr('Puede volver en {0} días', r.cooldownDays)) },
            { key: 'a', header: tr('Activo'), cell: (r) => <Button onClick={() => void setActive.run({ code: r.code, active: !r.active })}>{r.active ? tr('Desactivar') : tr('Activar')}</Button> },
          ]} />}
      </QueryView>
      <form className={styles.card} aria-label={tr('Crear o editar motivo')} onSubmit={(e) => { e.preventDefault(); void upsert.run({ code: code.trim(), textEsCo: text.trim(), policy: barred ? { barred: true } : { barred: false, cooldownDays: Number(days) || 0 } }); }}>
        <TextField id="reason-code" label={tr('Código')} hint={tr('En inglés, sin espacios, empieza en mayúscula. Ej.: DataMismatch')} value={code} onChange={(e) => setCode(e.target.value)} error={upsert.fieldError('code')} />
        <Textarea id="reason-text" label={tr('Texto para la tienda')} hint={tr('Entre 10 y 300 caracteres')} maxLength={300} rows={2} value={text} onChange={(e) => setText(e.target.value)} error={upsert.fieldError('textEsCo')} />
        <Checkbox label={tr('Rechazo definitivo (no puede volver a solicitar)')} checked={barred} onChange={(e) => setBarred(e.target.checked)} />
        {!barred && <TextField id="reason-days" error={upsert.fieldError('policy')} label={tr('Días antes de volver a solicitar')} type="number" min={0} max={365} value={days} onChange={(e) => setDays(e.target.value)} />}
        <Outcome a={upsert} />
        <Button type="submit" variant="primary" pending={upsert.pending}>{tr('Guardar motivo')}</Button>
      </form>

      <h2>{tr('Contacto de soporte')}</h2>
      {support.data && <SupportForm key={support.data.email} initial={support.data} action={setSupport} />}
    </section>
  );
}

function SupportForm({ initial, action }: { initial: { email: string; whatsappE164: string | null }; action: ReturnType<typeof useAction<'orders.supportContact.set'>> }) {
  const [email, setEmail] = useState(initial.email);
  const [whatsapp, setWhatsapp] = useState(initial.whatsappE164 ?? '');
  return (
    <form className={styles.card} aria-label={tr('Contacto de soporte')} onSubmit={(e) => { e.preventDefault(); void action.run({ contact: { email: email.trim(), whatsappE164: whatsapp.trim() || null } }); }}>
      <TextField id="support-email" label={tr('Correo')} type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={action.fieldError('contact.email')} />
      <TextField id="support-whatsapp" error={action.fieldError('contact.whatsappE164')} label={tr('WhatsApp (opcional)')} hint={tr('Formato +573XXXXXXXXX')} type="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} />
      <Outcome a={action} />
      <Button type="submit" variant="primary" pending={action.pending}>{tr('Guardar contacto')}</Button>
    </form>
  );
}
