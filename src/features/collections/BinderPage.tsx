// /coleccion/:id — 9.1 Binder (FRONTEND_PLAN.md §8; EXPERIENCE.md → Interaction Primitives). The binder open on a
// spread of two pages (one on a narrow screen) of rows × cols pockets, with every other binder on a rail beside it.
//   - Drag a card to another pocket: the grid makes room as it passes, and the order saves itself on drop
//     (collections.reorder). Dragging while sorted by set, name, date or price switches to «Mi orden» first.
//   - Drop a card on a binder in the rail to move it there (collections.moveEntry). Hold it on a page edge to turn.
//   - Keyboard: Space lifts the focused card, the arrows move it, Space drops it and Escape puts it back. Each move
//     is narrated. Enter (or a click) opens the card: its details, and move or copy to another binder.
// Each pocket is a list item named "Posición 5: Pikachu, 151 #025". A set filter shows the set's completion.
import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { motion } from 'motion/react';
import { Link, useParams } from 'react-router';
import { useCardEntries } from '../../api/catalog';
import { useProcedure } from '../../api/query';
import { dia } from '../../lib/format';
import { useMediaQuery } from '../../lib/media';
import { useUrlState } from '../../lib/url-state';
import { useEffectsLevel } from '../../ui/fx/effects';
import { ExplainabilityBanner } from '../../ui/patterns/ExplainabilityBanner';
import { QueryView } from '../../ui/patterns/QueryView';
import { useAction } from '../../ui/patterns/useAction';
import { Button } from '../../ui/primitives/Button';
import { Select } from '../../ui/primitives/controls';
import { useAnnouncer } from '../../ui/primitives/LiveRegion';
import { PageHeading } from '../../ui/primitives/PageHeading';
import { spineColor } from './spine';
import { moveTo, useDragReorder } from './useDragReorder';
import styles from './binder.module.css';

const SORTS = [
  { value: 'manual', label: 'Mi orden' },
  { value: 'setNumber', label: 'Colección y número' },
  { value: 'name', label: 'Nombre' },
  { value: 'acquiredAt', label: 'Fecha en que la conseguí' },
  { value: 'acquiredPriceCop', label: 'Precio que pagué' },
] as const;
type Sort = (typeof SORTS)[number]['value'];

export default function BinderPage() {
  const { collectionId = '' } = useParams();
  const { get, set, page, setPage } = useUrlState();
  const sort = (SORTS.some((s) => s.value === get('orden')) ? get('orden') : 'manual') as Sort;
  const setId = get('set') || null;
  const { announce } = useAnnouncer();
  const { animate } = useEffectsLevel();
  const wide = useMediaQuery('(min-width: 1180px)');
  const hintId = useId();

  const list = useProcedure('collections.list', {});
  const view = useProcedure('collections.binder', { collectionId, sort: [sort], setId }, { placeholderData: (p) => p });
  const b = view.data;
  const entries = useCardEntries((b?.entries ?? []).flatMap((e) => (e.catalogEntryId ? [e.catalogEntryId] : [])));

  // The person's order, from their first drag until they pick another sort or leave the binder. Entries added or
  // removed meanwhile are merged in, so nothing goes missing.
  const [ownOrder, setOwnOrder] = useState<{ binder: string; ids: string[] } | null>(null);
  const localOrder = ownOrder?.binder === collectionId ? ownOrder.ids : null;
  const setLocalOrder = (ids: string[] | null) => setOwnOrder(ids ? { binder: collectionId, ids } : null);
  const byId = new Map((b?.entries ?? []).map((e) => [e.entryId, e]));
  const serverOrder = (b?.entries ?? []).map((e) => e.entryId);
  const order = localOrder ? [...localOrder.filter((id) => byId.has(id)), ...serverOrder.filter((id) => !localOrder.includes(id))] : serverOrder;

  const [opened, setOpened] = useState<string | null>(null);
  const [lifted, setLifted] = useState<{ id: string; startOrder: string[] } | null>(null);
  const focusAfter = useRef<string | null>(null);

  const reorder = useAction('collections.reorder', { invalidates: ['collections.binder'], success: 'Guardamos el nuevo orden de tu carpeta.', what: 'el orden' });
  const layout = useAction('collections.setLayout', { invalidates: ['collections.binder'], success: 'Cambiaste el tamaño de las páginas.', what: 'el tamaño de página' });
  const move = useAction('collections.moveEntry', { invalidates: ['collections.binder', 'collections.list'], success: 'Moviste la carta a otra carpeta.', what: 'el movimiento' });
  const copy = useAction('collections.copyEntry', { invalidates: ['collections.list'], success: 'Copiaste la carta a otra carpeta.', what: 'la copia' });

  const rows = b?.rows ?? 3;
  const cols = b?.cols ?? 3;
  const perPage = rows * cols;
  const perSpread = wide ? 2 : 1;
  const pageCount = Math.max(1, Math.ceil(order.length / perPage));
  const spreads = Math.max(1, Math.ceil(pageCount / perSpread));
  const spread = Math.min(page, spreads);
  const binders = list.data?.collections ?? [];
  const name = binders.find((c) => c.collectionId === collectionId)?.name ?? 'Carpeta';
  const others = binders.filter((c) => c.collectionId !== collectionId);

  const titleOf = (id: string) => byId.get(id)?.title ?? 'Carta';
  const imageOf = (id: string) => {
    const e = byId.get(id);
    return e?.imageUrl ?? (e?.catalogEntryId ? entries.get(e.catalogEntryId)?.imageUrl : null) ?? null;
  };
  const save = (next: string[]) => { void reorder.run({ collectionId, orderedEntryIds: next }); };
  const toManual = () => { if (sort !== 'manual') { setLocalOrder(order); set({ orden: null }, { keepPage: true }); } };
  const spreadOf = (index: number) => Math.floor(index / (perPage * perSpread)) + 1;

  const { drag, bind } = useDragReorder({
    order,
    setOrder: setLocalOrder,
    onStart: () => { setOpened(null); toManual(); },
    onClick: (id) => setOpened(id),
    onCancel: (startOrder) => setLocalOrder(startOrder),
    onFlip: (dir) => { const next = spread + dir; if (next >= 1 && next <= spreads) setPage(next); },
    onDrop: ({ id, binder, moved, order: next }) => {
      if (binder && binder !== collectionId) {
        const target = binders.find((c) => c.collectionId === binder);
        setLocalOrder(next.filter((x) => x !== id));
        void move.run({ entryId: id, targetCollectionId: binder }).then((ok) => { if (ok && target) announce(`${titleOf(id)} ahora está en «${target.name}».`); });
        return;
      }
      if (moved) {
        announce(`${titleOf(id)} quedó en la posición ${next.indexOf(id) + 1} de ${next.length}.`);
        save(next);
      }
    },
  });

  // Keyboard: Space lifts and drops, the arrows move one pocket (up and down move one row), Escape puts it back.
  const onPocketKey = (e: KeyboardEvent<HTMLElement>, id: string) => {
    if (e.key === 'Enter' && !lifted) { e.preventDefault(); setOpened(id); return; }
    if (e.key === ' ') {
      e.preventDefault();
      if (!lifted) {
        toManual();
        setLifted({ id, startOrder: order });
        announce(`Levantaste ${titleOf(id)}, posición ${order.indexOf(id) + 1}. Usa las flechas para moverla y Espacio para soltarla.`);
      } else {
        const changed = order.some((x, i) => x !== lifted.startOrder[i]);
        setLifted(null);
        announce(`Soltaste ${titleOf(id)} en la posición ${order.indexOf(id) + 1}.`);
        if (changed) save(order);
      }
      return;
    }
    if (e.key === 'Escape' && lifted) {
      e.preventDefault();
      setLocalOrder(lifted.startOrder);
      setLifted(null);
      announce('Dejaste la carta donde estaba.');
      return;
    }
    if (!lifted || lifted.id !== id) return;
    const delta = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols } as Record<string, number>)[e.key];
    if (delta === undefined) return;
    e.preventDefault();
    const from = order.indexOf(id);
    const to = Math.max(0, Math.min(order.length - 1, from + delta));
    if (to === from) return;
    setLocalOrder(moveTo(order, id, to));
    focusAfter.current = id;
    if (spreadOf(to) !== spread) setPage(spreadOf(to));
    announce(`${titleOf(id)}, posición ${to + 1} de ${order.length}.`);
  };

  // Keep focus on the lifted card after it moves (its element may be re-created on another page).
  useEffect(() => {
    if (!focusAfter.current) return;
    document.querySelector<HTMLElement>(`[data-pocket-id="${CSS.escape(focusAfter.current)}"]`)?.focus();
    focusAfter.current = null;
  });

  const openedEntry = opened ? byId.get(opened) : undefined;
  const openedCard = openedEntry?.catalogEntryId ? entries.get(openedEntry.catalogEntryId) : undefined;
  const dragged = drag ? byId.get(drag.id) : undefined;
  const draggedArt = drag ? imageOf(drag.id) : null;
  const sets = new Map<string, string>();
  for (const e of b?.entries ?? []) { const card = e.catalogEntryId ? entries.get(e.catalogEntryId) : undefined; if (card) sets.set(card.setId, card.setName ?? 'Colección'); }
  const firstPage = (spread - 1) * perSpread;
  const spreadPages = Array.from({ length: perSpread }, (_, i) => firstPage + i);

  return (
    <div className={styles.layout} data-dragging={drag ? '' : undefined}>
      <aside className={styles.rail} aria-label="Tus carpetas">
        <p className={styles.railTitle}>Tus carpetas</p>
        <ul>
          {binders.map((c) => {
            const current = c.collectionId === collectionId;
            return (
              <li key={c.collectionId}>
                <Link to={`/coleccion/${c.collectionId}`} className={styles.spine} aria-current={current ? 'page' : undefined}
                  data-binder-drop={current ? undefined : c.collectionId} data-over={drag?.overBinder === c.collectionId || undefined}
                  style={{ '--spine': spineColor(c.collectionId) } as CSSProperties}>
                  <span className={styles.spineName}>{c.name}</span>
                  <span className={styles.spineCount}>{drag && !current ? 'Soltar aquí' : c.entryCount}</span>
                </Link>
              </li>
            );
          })}
        </ul>
        <Link to="/coleccion" className={styles.railAll}>Ver todas mis carpetas</Link>
      </aside>

      <section className={styles.main}>
        <header className={styles.head}>
          <div>
            <PageHeading>{name}</PageHeading>
            <p className={styles.sub}>{order.length === 1 ? '1 carta' : `${order.length} cartas`}, {pageCount === 1 ? '1 página' : `${pageCount} páginas`}</p>
          </div>
          <div className={styles.headActions}>
            <Link className="button-link" to={`/coleccion/${collectionId}/valor`}>Ver valor</Link>
            <Link className="button-link primary" to={`/coleccion/${collectionId}/agregar`}>Agregar carta</Link>
          </div>
        </header>

        <div className={styles.toolbar}>
          <Select label="Ordenar por" value={sort} onChange={(e) => { setLocalOrder(null); set({ orden: e.target.value === 'manual' ? null : e.target.value }); }} options={SORTS} />
          <Select label="Colección del catálogo" value={setId ?? ''} onChange={(e) => set({ set: e.target.value || null })}
            options={[{ value: '', label: 'Todas' }, ...[...sets].map(([value, label]) => ({ value, label }))]} />
          <Select label="Bolsillos por página" value={`${rows}x${cols}`}
            onChange={(e) => { const [r, c] = e.target.value.split('x').map(Number); void layout.run({ collectionId, rows: r!, cols: c! }); }}
            options={['2x2', '3x3', '3x4', '4x4', '5x5'].map((v) => ({ value: v, label: v.replace('x', ' × ') }))} />
        </div>

        {b?.completion && (
          <div className={styles.completion}>
            <p>Tienes {b.completion.ownedDistinct} de {b.completion.cardEntryCount} cartas de esta colección{b.completion.completionPercent !== null ? ` (${b.completion.completionPercent} %)` : ''}</p>
            <div className={styles.bar} aria-hidden="true"><span style={{ width: `${b.completion.completionPercent ?? 0}%` }} /></div>
          </div>
        )}
        {[reorder, layout, move, copy].map((a, i) => a.refusal ? <ExplainabilityBanner key={i} focusOnMount decision={a.refusal} /> : null)}

        <QueryView query={view} what="tu carpeta" notAvailable={{ message: 'No encontramos esta carpeta en tu cuenta.', back: { to: '/coleccion', label: 'Volver a Mi colección' } }}>
          {() => (
            <>
              <p id={hintId} className={styles.hint}>
                {order.length > 0
                  ? 'Arrastra una carta para cambiarla de lugar, o suéltala sobre otra carpeta para moverla allí. Con el teclado, Espacio la levanta, las flechas la mueven y Espacio la suelta.'
                  : 'Esta carpeta está vacía. Agrega tu primera carta desde el catálogo o a mano.'}
              </p>
              <div className={styles.binder} data-spread={perSpread} style={{ '--spine': spineColor(collectionId) } as CSSProperties}>
                {drag && spread > 1 && <div className={styles.flip} data-flip="-1" data-side="prev" aria-hidden="true">◀</div>}
                {drag && spread < spreads && <div className={styles.flip} data-flip="1" data-side="next" aria-hidden="true">▶</div>}
                {spreadPages.map((p, k) => {
                  const ids = order.slice(p * perPage, (p + 1) * perPage);
                  const empty = Math.max(0, perPage - ids.length);
                  return (
                    <div key={p} className={styles.pageWrap} data-side={k === 0 ? 'left' : 'right'}>
                      <ol className={styles.page} style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }} start={p * perPage + 1}
                        aria-label={`Página ${p + 1} de ${pageCount}`}>
                        {ids.map((id, i) => {
                          const e = byId.get(id)!;
                          const card = e.catalogEntryId ? entries.get(e.catalogEntryId) : undefined;
                          const src = imageOf(id);
                          const position = p * perPage + i + 1;
                          const label = `Posición ${position}: ${e.title}${card ? `, ${card.setName ?? ''} #${card.number}` : ''}${e.qty > 1 ? `, ${e.qty} copias` : ''}`;
                          return (
                            <motion.li key={id} layout={animate ? 'position' : false} transition={{ type: 'spring', stiffness: 520, damping: 40 }}
                              {...bind(id)} tabIndex={0} aria-label={label} aria-describedby={hintId}
                              data-lifted={lifted?.id === id || undefined} data-ghosted={drag?.id === id || undefined}
                              className={`${styles.pocket} vhs-exempt`} onKeyDown={(ev) => onPocketKey(ev, id)}>
                              {src ? <img src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" draggable={false} />
                                : <span className={styles.noArt}>{e.title}</span>}
                              {e.qty > 1 && <span className={styles.qty} aria-hidden="true">×{e.qty}</span>}
                            </motion.li>
                          );
                        })}
                        {Array.from({ length: empty }, (_, i) => (
                          <li key={`empty-${i}`} className={styles.sleeve} aria-hidden={p * perPage + ids.length + i !== order.length || undefined}>
                            {p * perPage + ids.length + i === order.length && !drag && (
                              <Link to={`/coleccion/${collectionId}/agregar`} className={styles.addPocket}><span aria-hidden="true">+</span>Agregar carta</Link>
                            )}
                          </li>
                        ))}
                      </ol>
                    </div>
                  );
                })}
              </div>
              {spreads > 1 && (
                <nav className={styles.pager} aria-label="Páginas de la carpeta">
                  {spread > 1 ? <Button onClick={() => setPage(spread - 1)}>Anterior</Button> : <span />}
                  <span>{perSpread === 2 ? `Páginas ${firstPage + 1} y ${Math.min(firstPage + 2, pageCount)} de ${pageCount}` : `Página ${spread} de ${pageCount}`}</span>
                  {spread < spreads ? <Button onClick={() => setPage(spread + 1)}>Siguiente</Button> : <span />}
                </nav>
              )}
            </>
          )}
        </QueryView>
      </section>

      {drag && dragged && (
        <div className={`${styles.ghost} vhs-exempt`} aria-hidden="true" data-over={drag.overBinder ? '' : undefined}
          style={{ width: drag.width, height: drag.height, transform: `translate(${drag.x - drag.offsetX}px, ${drag.y - drag.offsetY}px)` }}>
          {draggedArt ? <img src={draggedArt} alt="" draggable={false} /> : <span className={styles.noArt}>{dragged.title}</span>}
        </div>
      )}

      {openedEntry && (
        <CardPanel key={openedEntry.entryId} onClose={() => setOpened(null)}
          title={openedEntry.title} qty={openedEntry.qty} acquiredAt={openedEntry.acquiredAt} source={openedEntry.source}
          imageUrl={imageOf(openedEntry.entryId)} subtitle={openedCard ? `${openedCard.setName ?? ''} #${openedCard.number}` : null}
          cardHref={openedEntry.cardKind === 'catalog' && openedEntry.catalogEntryId ? `/c/${openedEntry.catalogEntryId}` : null}
          externalUrl={openedEntry.cardKind === 'external' ? openedEntry.externalUrl : null}
          others={others} movePending={move.pending} copyPending={copy.pending}
          onMove={async (target) => { if (await move.run({ entryId: openedEntry.entryId, targetCollectionId: target })) setOpened(null); }}
          onCopy={(target) => void copy.run({ entryId: openedEntry.entryId, targetCollectionId: target })} />
      )}
    </div>
  );
}

interface CardPanelProps {
  title: string;
  subtitle: string | null;
  qty: number;
  acquiredAt: string;
  source: 'Manual' | 'PlatformPurchase';
  imageUrl: string | null;
  cardHref: string | null;
  externalUrl: string | null;
  others: { collectionId: string; name: string }[];
  movePending: boolean;
  copyPending: boolean;
  onMove: (target: string) => void;
  onCopy: (target: string) => void;
  onClose: () => void;
}

/** The opened card: a side sheet with its details and the move and copy actions. Escape or the button closes it. */
function CardPanel(props: CardPanelProps) {
  const [target, setTarget] = useState(props.others[0]?.collectionId ?? '');
  const headingRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const close = useRef(props.onClose);
  useEffect(() => { close.current = props.onClose; });
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    headingRef.current?.focus();
    const onKey = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') close.current(); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); opener?.focus?.(); };
  }, []);
  return (
    <aside className={styles.panel} role="dialog" aria-labelledby={titleId}>
      <button type="button" className={styles.panelClose} onClick={props.onClose} aria-label="Cerrar">×</button>
      {props.imageUrl && <img className={`${styles.panelArt} vhs-exempt`} src={props.imageUrl} alt="" referrerPolicy="no-referrer" />}
      <h2 id={titleId} ref={headingRef} tabIndex={-1}>{props.title}{props.qty > 1 ? ` ×${props.qty}` : ''}</h2>
      {props.subtitle && <p className={styles.sub}>{props.subtitle}</p>}
      <dl className={styles.panelFacts}>
        <div><dt>La conseguiste</dt><dd>{dia(`${props.acquiredAt}T12:00:00Z`)}</dd></div>
        <div><dt>Origen</dt><dd>{props.source === 'PlatformPurchase' ? 'Comprada en TEZG' : 'Agregada a mano'}</dd></div>
      </dl>
      <div className={styles.panelLinks}>
        {props.cardHref && <Link className="button-link" to={props.cardHref}>Ver carta y precio</Link>}
        {props.externalUrl && <a className="button-link" href={props.externalUrl} target="_blank" rel="noopener noreferrer">Abrir enlace</a>}
      </div>
      {props.others.length > 0 && (
        <div className={styles.panelMove}>
          <Select label="Llevar a otra carpeta" value={target} onChange={(e) => setTarget(e.target.value)}
            options={props.others.map((c) => ({ value: c.collectionId, label: c.name }))} />
          <div className={styles.panelButtons}>
            <Button variant="primary" pending={props.movePending} onClick={() => props.onMove(target)}>Mover allí</Button>
            <Button pending={props.copyPending} onClick={() => props.onCopy(target)}>Copiar allí</Button>
          </div>
        </div>
      )}
    </aside>
  );
}
