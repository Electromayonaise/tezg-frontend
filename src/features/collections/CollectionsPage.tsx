// /coleccion — 9.1 Collections (FRONTEND_PLAN.md §8). Every binder as a cover on a shelf: its spine colour, its name,
// its card count and the first cards of the binder peeking out of the top. Opening one goes to the binder. A last
// tile creates a new binder. Each cover's menu renames it or deletes it after a native confirmation that restates
// the consequence. Tabs lead to the wishlist.
import { useState, type CSSProperties, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useCardEntries } from '../../api/catalog';
import { useProcedure } from '../../api/query';
import { EmptyState } from '../../ui/patterns/basics';
import { ExplainabilityBanner } from '../../ui/patterns/ExplainabilityBanner';
import { QueryView } from '../../ui/patterns/QueryView';
import { useAction } from '../../ui/patterns/useAction';
import { Button } from '../../ui/primitives/Button';
import { ConfirmDialog } from '../../ui/primitives/ConfirmDialog';
import { TabNav } from '../../ui/primitives/nav';
import { PageHeading } from '../../ui/primitives/PageHeading';
import { TextField } from '../../ui/primitives/TextField';
import { useDisclosure } from '../../ui/primitives/useDisclosure';
import { spineColor } from './spine';
import styles from './collections.module.css';

import { tr } from '../../i18n/tr';
export const COLLECTION_TABS = [
  { to: '/coleccion', label: tr('Carpetas') },
  { to: '/coleccion/deseos', label: tr('Lista de deseos') },
];

type Row = { collectionId: string; name: string; entryCount: number };

// The fan of peeking cards: left, middle, right.
const FAN = [
  { r: '-9deg', dx: '-110%' },
  { r: '0deg', dx: '-50%' },
  { r: '9deg', dx: '10%' },
];

function Cover({ c }: { c: Row }) {
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(c.name);
  const [confirming, setConfirming] = useState(false);
  const menu = useDisclosure();
  const view = useProcedure('collections.binder', { collectionId: c.collectionId, sort: ['manual' as const], setId: null });
  const firsts = (view.data?.entries ?? []).slice(0, 3);
  const cards = useCardEntries(firsts.flatMap((e) => (e.catalogEntryId ? [e.catalogEntryId] : [])));
  const arts = firsts.flatMap((e) => {
    const src = e.imageUrl ?? (e.catalogEntryId ? cards.get(e.catalogEntryId)?.imageUrl : null);
    return src ? [src] : [];
  });
  // With fewer than three, the cards sit in the middle slots.
  const slots = arts.length === 1 ? [1] : arts.length === 2 ? [0, 2] : [0, 1, 2];

  const renameId = `rename-${c.collectionId}`;
  const rename = useAction('collections.rename', { invalidates: ['collections.list'], success: tr('Cambiaste el nombre de la carpeta.'), what: tr('el cambio de nombre'),
    fields: { name: { id: renameId, label: tr('Nuevo nombre') } } });
  const remove = useAction('collections.delete', { invalidates: ['collections.list'], success: tr('Eliminaste «{0}».', c.name), what: tr('la eliminación') });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (await rename.run({ collectionId: c.collectionId, name: name.trim() })) setRenaming(false);
  };

  return (
    <li className={styles.item} style={{ '--spine': spineColor(c.collectionId) } as CSSProperties}>
      <div className={styles.peek} aria-hidden="true">
        {arts.map((src, i) => {
          const fan = FAN[slots[i] ?? 1]!;
          return <img key={src + i} className="vhs-exempt" src={src} alt="" loading="lazy" referrerPolicy="no-referrer" draggable={false}
            style={{ '--r': fan.r, '--dx': fan.dx } as CSSProperties} />;
        })}
      </div>
      <div className={styles.cover}>
        {renaming ? (
          <form onSubmit={submit} className={styles.renameForm}>
            <TextField id={renameId} label={tr('Nuevo nombre')} value={name} maxLength={60} onChange={(e) => setName(e.target.value)}
              error={rename.fieldError('name')} />
            <div className={styles.row}>
              <Button type="submit" variant="primary" pending={rename.pending}>{tr('Guardar')}</Button>
              <Button onClick={() => { setRenaming(false); setName(c.name); }}>{tr('Cancelar')}</Button>
            </div>
          </form>
        ) : (
          <>
            <h2 className={styles.name}><Link className={styles.open} to={`/coleccion/${c.collectionId}`}>{c.name}</Link></h2>
            <p className={styles.count}>{c.entryCount === 0 ? tr('Vacía') : c.entryCount === 1 ? tr('1 carta') : tr('{0} cartas', c.entryCount)}</p>
            <div className={styles.tools}>
              <Link className={styles.toolLink} to={`/coleccion/${c.collectionId}/valor`}>{tr('Ver valor')}</Link>
              <details ref={menu} className={styles.menu}>
                <summary aria-label={tr('Opciones de «{0}»', c.name)}><span aria-hidden="true">•••</span></summary>
                <div className={styles.menuList}>
                  <button type="button" onClick={(e) => { e.currentTarget.closest('details')?.removeAttribute('open'); setRenaming(true); }}>{tr('Cambiar nombre')}</button>
                  <button type="button" data-tone="destructive" onClick={(e) => { e.currentTarget.closest('details')?.removeAttribute('open'); setConfirming(true); }}>{tr('Eliminar carpeta')}</button>
                </div>
              </details>
            </div>
          </>
        )}
      </div>
      {rename.refusal && <ExplainabilityBanner focusOnMount decision={rename.refusal} />}
      {remove.refusal && <ExplainabilityBanner focusOnMount decision={remove.refusal} />}
      <ConfirmDialog open={confirming} title={tr('¿Eliminar «{0}»?', c.name)} confirmLabel={tr('Eliminar carpeta')} pending={remove.pending}
        onCancel={() => setConfirming(false)}
        onConfirm={async () => { if (await remove.run({ collectionId: c.collectionId, confirm: true })) setConfirming(false); }}>
        <p>{tr('Se eliminará «{0}» y', c.name)}{' '}{c.entryCount === 1 ? tr('su carta') : tr('sus {0} cartas', c.entryCount)}{tr('. Esto no se puede deshacer.')}</p>
      </ConfirmDialog>
    </li>
  );
}

const NEW_BINDER_FIELDS = { name: { id: 'new-binder-name', label: tr('Nueva carpeta') } };

function NewBinder() {
  const [name, setName] = useState('');
  const create = useAction('collections.create', { invalidates: ['collections.list'], success: (o) => tr('Creaste la carpeta «{0}».', o.name), what: tr('la carpeta'),
    fields: NEW_BINDER_FIELDS });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (await create.run({ name: name.trim() })) setName('');
  };
  return (
    <li className={`${styles.item} ${styles.newItem}`}>
      <form className={styles.newCover} onSubmit={submit} aria-label={tr('Crear carpeta')}>
        <span className={styles.plus} aria-hidden="true">+</span>
        <TextField id="new-binder-name" label={tr('Nueva carpeta')} hint={tr('Hasta 60 caracteres. Ej.: Promos 2024')} value={name} maxLength={60} onChange={(e) => setName(e.target.value)}
          error={create.fieldError('name')} />
        <Button type="submit" variant="primary" pending={create.pending}>{tr('Crear carpeta')}</Button>
        {create.refusal && <ExplainabilityBanner focusOnMount decision={create.refusal} />}
      </form>
    </li>
  );
}

export default function CollectionsPage() {
  const list = useProcedure('collections.list', {});
  const total = (list.data?.collections ?? []).reduce((n, c) => n + c.entryCount, 0);
  return (
    <section className={styles.page}>
      <div className={styles.head}>
        <PageHeading>{tr('Mi colección')}</PageHeading>
        {list.data && list.data.collections.length > 0 && (
          <p className={styles.summary}>
            {list.data.collections.length === 1 ? tr('1 carpeta') : tr('{0} carpetas', list.data.collections.length)}, {total === 1 ? tr('1 carta') : tr('{0} cartas', total)}
          </p>
        )}
      </div>
      <TabNav label={tr('Mi colección')} tabs={COLLECTION_TABS} />
      <QueryView query={list} what={tr('tus carpetas')}>
        {(data) => (
          <>
            {data.collections.length === 0 && (
              <EmptyState action={<Link className="button-link primary" to="/catalogo">{tr('Buscar cartas para agregar')}</Link>}>
                {tr('Aún no tienes carpetas. Crea una aquí o agrega una carta desde el catálogo: te armamos «General».')}</EmptyState>
            )}
            <ul className={styles.shelf} aria-label={tr('Tus carpetas')}>
              {data.collections.map((c) => <Cover key={c.collectionId} c={c} />)}
              <NewBinder />
            </ul>
          </>
        )}
      </QueryView>
    </section>
  );
}
