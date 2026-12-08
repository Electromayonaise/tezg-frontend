// /actividad/sugerencias — 9.4 Prompts (FRONTEND_PLAN.md §8): after a purchase closes, TEZG offers to add what you
// bought to a collection. Accept into one of yours, or dismiss. A prompt resolved in another tab re-renders as such.
import { useState } from 'react';
import { Link } from 'react-router';
import { useProcedure } from '../../api/query';
import { dia } from '../../lib/format';
import { EmptyState, StateIndicator } from '../../ui/patterns/basics';
import { ExplainabilityBanner } from '../../ui/patterns/ExplainabilityBanner';
import { QueryView } from '../../ui/patterns/QueryView';
import { useAction } from '../../ui/patterns/useAction';
import { Button } from '../../ui/primitives/Button';
import { Select } from '../../ui/primitives/controls';
import { PageHeading } from '../../ui/primitives/PageHeading';
import styles from '../../ui/patterns/page.module.css';
import { ActivityNav } from '../../ui/patterns/ActivityNav';

import { tr } from '../../i18n/tr';
type Prompt = { promptId: string; orderId: string; lineCount: number; status: 'Pending' | 'Accepted' | 'Dismissed'; acceptedIntoCollectionId: string | null; createdAt: string };

function PromptItem({ p, collections }: { p: Prompt; collections: { collectionId: string; name: string }[] }) {
  const [target, setTarget] = useState(collections[0]?.collectionId ?? '');
  const accept = useAction('collections.prompts.accept', { invalidates: ['collections.prompts.list', 'collections.list'], success: tr('Agregaste tu compra a la colección.'), what: tr('la sugerencia') });
  const dismiss = useAction('collections.prompts.dismiss', { invalidates: ['collections.prompts.list'], success: tr('Descartaste la sugerencia.'), what: tr('la sugerencia') });
  // The prompt names no card; its order does: the listing's title says which card it is (QA 2026-12, BL-51: COL-22).
  // Until the order loads, or if it cannot be read, the count stands in. The thumbnail needs the card's id, which the
  // order view does not carry yet (backend, batch B).
  const order = useProcedure('orders.get', { orderId: p.orderId });
  const count = p.lineCount === 1 ? tr('1 carta de tu pedido') : tr('{0} cartas de tu pedido', p.lineCount);
  const title = order.data?.listingTitle;
  return (
    <li className={styles.rowItem}>
      <div>
        <h3>{title ? (order.data && order.data.qty > 1 ? `${title} ×${order.data.qty}` : title) : count}</h3>
        {title && <p className={styles.meta}>{count}</p>}
        <p className={styles.meta}>{tr('Pedido recibido el {0} ·', dia(p.createdAt))}{' '}<Link to={`/pedidos/${p.orderId}`}>{tr('Ver pedido')}</Link></p>
        {p.status === 'Accepted' && <StateIndicator state="confirmed">{tr('Agregada a tu colección')}</StateIndicator>}
        {p.status === 'Dismissed' && <StateIndicator state="inert">{tr('Descartada')}</StateIndicator>}
      </div>
      {p.status === 'Pending' && (
        <div className={styles.filterRow}>
          {collections.length > 0 ? (
            <>
              <Select label={tr('Agregar a')} value={target} onChange={(e) => setTarget(e.target.value)} options={collections.map((c) => ({ value: c.collectionId, label: c.name }))} />
              <Button variant="primary" pending={accept.pending} onClick={() => void accept.run({ promptId: p.promptId, collectionId: target })}>{tr('Agregar')}</Button>
            </>
          ) : <Link className="button-link" to="/coleccion">{tr('Crea una colección primero')}</Link>}
          <Button pending={dismiss.pending} onClick={() => void dismiss.run({ promptId: p.promptId })}>{tr('Descartar')}</Button>
        </div>
      )}
      {accept.refusal && <ExplainabilityBanner focusOnMount decision={accept.refusal} />}
      {dismiss.refusal && <ExplainabilityBanner focusOnMount decision={dismiss.refusal} />}
    </li>
  );
}

export default function PromptsPage() {
  const prompts = useProcedure('collections.prompts.list', {});
  const collections = useProcedure('collections.list', {});
  return (
    <section>
      <PageHeading>{tr('Actividad')}</PageHeading>
      <ActivityNav />
      <QueryView query={prompts} what={tr('tus sugerencias')}>
        {(data) => data.prompts.length === 0 ? <EmptyState>{tr('No tienes sugerencias. Cuando recibas una compra, te ofreceremos agregarla a tu colección.')}</EmptyState> : (
          <ul className={styles.rowList} aria-label={tr('Sugerencias')}>
            {data.prompts.map((p) => <PromptItem key={p.promptId} p={p} collections={collections.data?.collections ?? []} />)}
          </ul>
        )}
      </QueryView>
    </section>
  );
}
