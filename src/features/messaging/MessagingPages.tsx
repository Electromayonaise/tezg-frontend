// /mensajes, /mensajes/:conversationId and /mensajes/nueva/:recipientId — 12.2 Inbox (FRONTEND_PLAN.md §8). In-app
// messages are between a buyer and a shop. The inbox and the thread poll every 30 s while visible; opening a thread
// marks it read; muting is a reversible toggle (BellToggle, aria-pressed). A message to a shop still being verified
// goes through with a notice. A failed send keeps the text so it can be copied.
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { call } from '../../api/client';
import { useProcedure } from '../../api/query';
import { fecha, hora, relative } from '../../lib/format';
import { FxBell } from '../../ui/fx/adapters';
import { ActivityNav } from '../../ui/patterns/ActivityNav';
import { Banner } from '../../ui/patterns/Banner';
import { EmptyState } from '../../ui/patterns/basics';
import { ExplainabilityBanner } from '../../ui/patterns/ExplainabilityBanner';
import { QueryView } from '../../ui/patterns/QueryView';
import { useAction } from '../../ui/patterns/useAction';
import type { Decision } from '../../api/errors';
import { Button } from '../../ui/primitives/Button';
import { Textarea } from '../../ui/primitives/controls';
import { PageHeading } from '../../ui/primitives/PageHeading';
import styles from '../../ui/patterns/page.module.css';
import chat from './chat.module.css';

import { tr } from '../../i18n/tr';
const newClientId = () => `web-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

// A web address in a message is a link (QA 2026-12, BL-74: ORD-15). The body stays text: it is split on the address,
// never parsed as HTML, and a trailing period or parenthesis is left out of the link.
const URL_PATTERN = /(https?:\/\/[^\s<>"]+)/g;
export function withLinks(body: string): ReactNode[] {
  return body.split(URL_PATTERN).flatMap((part, i): ReactNode[] => {
    if (i % 2 === 0) return part ? [part] : [];
    const url = part.replace(/[.,;:!?)\]]+$/, '');
    const rest = part.slice(url.length);
    return [<a key={i} href={url} target="_blank" rel="noopener noreferrer nofollow">{url}</a>, ...(rest ? [rest] : [])];
  });
}

export function InboxPage() {
  const inbox = useProcedure('messaging.inbox', { cursor: null }, { poll: true });
  return (
    <section>
      <PageHeading>{tr('Actividad')}</PageHeading>
      <ActivityNav />
      <QueryView query={inbox} what={tr('tus mensajes')}>
        {(data) => data.rows.length === 0 ? (
          <EmptyState>{tr('No tienes conversaciones. Desde la publicación de una tienda puedes escribirle.')}</EmptyState>
        ) : (
          <ul className={styles.rowList} aria-label={tr('Conversaciones')}>
            {data.rows.map((r) => (
              <li key={r.conversationId} className={styles.rowItem}>
                <div>
                  <h3><Link to={`/mensajes/${r.conversationId}`}>{r.counterpartName}</Link></h3>
                  {r.lastMessageAt && <p className={styles.meta} title={fecha(r.lastMessageAt)} aria-label={tr('Último mensaje {0}', fecha(r.lastMessageAt))}>{relative(r.lastMessageAt)}</p>}
                </div>
                {(r.muted || r.unread > 0) && (
                  <p>
                    {r.muted && <span className={styles.meta}>{tr('Silenciada')}{r.unread > 0 ? ' · ' : ''}</span>}
                    {r.unread > 0 && <strong className={chat.unread}>{r.unread === 1 ? tr('1 sin leer') : tr('{0} sin leer', r.unread)}</strong>}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </QueryView>
    </section>
  );
}

// The composer is one row, a field that starts at one line and grows to about five, and «Enviar» beside it, so with
// the keyboard up the thread keeps most of the screen (QA 2026-12, BL-70: ORD-04). A refusal is said inside it, where
// the sticky composer cannot cover it (BL-71: ORD-03).
const COMPOSER_MAX_PX = 160;
function Composer({ onSend, pending, failed, notice }: { onSend: (body: string) => Promise<boolean>; pending: boolean; failed: boolean; notice?: ReactNode }) {
  const [body, setBody] = useState('');
  const field = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight + 2, COMPOSER_MAX_PX)}px`;
  }, [body]);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    if (await onSend(body.trim())) setBody('');
  };
  return (
    <form className={chat.composer} onSubmit={submit} aria-label={tr('Escribir mensaje')}>
      {notice}
      <div className={chat.composerRow}>
        <Textarea ref={field} label={tr('Mensaje')} maxLength={2000} quietCounter rows={1} value={body} onChange={(e) => setBody(e.target.value)} />
        <Button type="submit" variant="primary" pending={pending} pendingLabel={tr('Enviando…')}>{tr('Enviar')}</Button>
      </div>
      {failed && body && <p className={styles.meta}>{tr('Tu texto sigue aquí para que lo envíes de nuevo o lo copies.')}</p>}
    </form>
  );
}

function SendNotice({ send }: { send: { refusal: Decision | null; failure: string | null } }) {
  if (send.refusal) return <ExplainabilityBanner focusOnMount decision={send.refusal} />;
  if (send.failure) return <Banner focusOnMount tone="refusal"><p>{send.failure}</p></Banner>;
  return null;
}

export function ThreadPage() {
  const { conversationId = '' } = useParams();
  const inbox = useProcedure('messaging.inbox', { cursor: null });
  const thread = useProcedure('messaging.thread', { conversationId, afterSeq: 0 }, { poll: true });
  const row = inbox.data?.rows.find((r) => r.conversationId === conversationId);
  const send = useAction('messaging.send', { invalidates: ['messaging.thread', 'messaging.inbox'], what: tr('tu mensaje') });
  const mute = useAction('messaging.setMuted', { invalidates: ['messaging.inbox'], what: tr('el cambio') });
  const read = useRef(0);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const last = thread.data?.lastSeq ?? 0;
    if (last > read.current) {
      read.current = last;
      void call('messaging.markRead', { conversationId, seq: last }).catch(() => undefined);
      end.current?.scrollIntoView({ block: 'end' });
    }
  }, [thread.data?.lastSeq, conversationId]);

  return (
    <QueryView query={thread} what={tr('la conversación')} notAvailable={{ message: tr('No encontramos esta conversación en tu cuenta.'), back: { to: '/mensajes', label: tr('Volver a Mensajes') } }}>
      {(t) => (
        <section className={styles.narrow}>
          <PageHeading>{row?.counterpartName ?? tr('Conversación')}</PageHeading>
          <div className={styles.actions}>
            <Link className="standalone-link" to="/mensajes">{tr('Volver a Mensajes')}</Link>
            {row && <FxBell pressed={!row.muted} label={tr('Avisos de esta conversación')} offText={tr('Silenciada')} onText={tr('Con avisos')} onToggle={(on) => void mute.run({ conversationId, muted: !on })} />}
          </div>
          <ol className={chat.thread} aria-label={tr('Mensajes')}>
            {t.messages.map((m) => (
              <li key={m.messageId} className={m.mine ? chat.mine : chat.theirs}>
                <p>{withLinks(m.body)}</p>
                <time className={chat.time} dateTime={m.at} title={fecha(m.at)}>{m.mine ? tr('Tú') : row?.counterpartName ?? tr('Tienda')} · {hora(m.at)}</time>
              </li>
            ))}
          </ol>
          <div ref={end} />
          <Composer pending={send.pending} failed={Boolean(send.refusal || send.failure)} notice={<SendNotice send={send} />}
            onSend={async (body) => Boolean(await send.run({ target: { conversationId }, body, clientMessageId: newClientId() }))} />
        </section>
      )}
    </QueryView>
  );
}

export function NewConversationPage() {
  const { recipientId = '' } = useParams();
  const navigate = useNavigate();
  const profile = useProcedure('reputation.profile', { userId: recipientId, page: 1 });
  const send = useAction('messaging.send', { invalidates: ['messaging.inbox'], what: tr('tu mensaje') });
  const name = profile.data?.seller.displayName ?? tr('la tienda');
  return (
    <section className={styles.narrow}>
      <PageHeading>{tr('Escribir a {0}', name)}</PageHeading>
      <Composer pending={send.pending} failed={Boolean(send.refusal || send.failure)} notice={<SendNotice send={send} />} onSend={async (body) => {
        const out = await send.run({ target: { recipientId }, body, clientMessageId: newClientId() });
        if (out) navigate(`/mensajes/${out.conversationId}`, { replace: true });
        return Boolean(out);
      }} />
    </section>
  );
}
