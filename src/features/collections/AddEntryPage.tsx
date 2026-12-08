// /coleccion/:id/agregar — 9.2 Add entry (FRONTEND_PLAN.md §8): find a card in the catalog and add it with quantity,
// date and what you paid; or add a card the catalog does not have, by an https link. The catalog search takes the
// page's width, in a compact grid of 4 to 6 cards; on a wide screen the chosen card's form stands beside the results
// and stays in view; the link form is folded under «¿No la encuentras?» (QA 2026-12, BL-49: IPD-07).
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { cardAlt, LANGUAGE_LABEL, setAndNumber, type CatalogEntry } from '../../api/catalog';
import { useProcedure } from '../../api/query';
import { CardArt } from '../../ui/patterns/CardArt';
import { ErrorSummary } from '../../ui/patterns/ErrorSummary';
import { ExplainabilityBanner } from '../../ui/patterns/ExplainabilityBanner';
import { useAction, type FieldMap } from '../../ui/patterns/useAction';
import { Banner } from '../../ui/patterns/Banner';
import { Button } from '../../ui/primitives/Button';
import { PageHeading } from '../../ui/primitives/PageHeading';
import { TextField } from '../../ui/primitives/TextField';
import listing from '../../ui/patterns/listing.module.css';
import styles from '../../ui/patterns/page.module.css';
import patterns from '../../ui/patterns/patterns.module.css';

import { tr } from '../../i18n/tr';
const CATALOG_FIELDS: FieldMap = {
  qty: { id: 'add-qty', label: tr('Cantidad') },
  acquiredAt: { id: 'add-acquiredAt', label: tr('Fecha en que la conseguiste') },
  acquiredPriceCop: { id: 'add-acquiredPriceCop', label: tr('Lo que pagaste') },
};
const LINK_FIELDS: FieldMap = {
  url: { id: 'ext-url', label: tr('Enlace de la carta') },
  title: { id: 'ext-title', label: tr('Nombre') },
  imageUrl: { id: 'ext-imageUrl', label: tr('Enlace de la imagen') },
  qty: { id: 'ext-qty', label: tr('Cantidad') },
  acquiredAt: { id: 'ext-acquiredAt', label: tr('Fecha en que la conseguiste') },
};

/** Today in Bogotá, as the YYYY-MM-DD the backend expects. */
export function todayBogota(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
}

function CatalogAdd({ collectionId, onWantLink }: { collectionId: string; onWantLink: () => void }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [chosen, setChosen] = useState<CatalogEntry | null>(null);
  const [qty, setQty] = useState('1');
  const [date, setDate] = useState(todayBogota());
  const [price, setPrice] = useState('');
  const results = useProcedure('catalog.browse', { filters: { nameQuery: submitted }, page: 1, pageSize: 12 }, { enabled: submitted.length > 0 });
  const add = useAction('collections.addEntry', { invalidates: ['collections.binder', 'collections.list'], success: (o) => tr('Agregaste {0} a tu colección{1}.', chosen?.name ?? 'la carta', o.createdGeneral ? ' «General»' : ''), what: tr('la carta'), fields: CATALOG_FIELDS });
  // Choosing a card brings its form into view and focus: below up to 12 results it was off screen (QA COL-15).
  const formHeading = useRef<HTMLHeadingElement>(null);
  const chosenId = chosen?.catalogEntryId;
  useEffect(() => {
    if (!chosenId) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    // Beside the results (a wide screen) the form is already in view: scroll only when it is not.
    const box = formHeading.current?.getBoundingClientRect();
    const inView = box && box.top >= 0 && box.bottom <= window.innerHeight && box.height > 0;
    if (!inView) formHeading.current?.scrollIntoView?.({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
    formHeading.current?.focus({ preventScroll: true });
  }, [chosenId]);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!chosen) return;
    const ok = await add.run({ collectionId, catalogEntryId: chosen.catalogEntryId, qty: Number(qty) || 1, acquiredAt: date, acquiredPriceCop: price ? Number(price.replace(/\D/g, '')) : null });
    if (ok) navigate(`/coleccion/${collectionId}`);
  };

  return (
    <div className={styles.card}>
      <h2>{tr('Buscar en el catálogo')}</h2>
      <form className={styles.filters} role="search" onSubmit={(e) => { e.preventDefault(); setSubmitted(query.trim()); }}>
        <TextField label={tr('Buscar carta')} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tr('Ej.: Pikachu')} />
        <Button type="submit">{tr('Buscar')}</Button>
      </form>
      {results.data?.entries.length === 0 && (
        <p>{tr('No encontramos cartas con ese nombre.')}{' '}
          <button type="button" className={patterns.linkButton} onClick={onWantLink}>{tr('Agrégala por enlace')}</button></p>
      )}
      <div className={styles.pickLayout} data-chosen={chosen ? '' : undefined}>
      {results.data && results.data.entries.length > 0 && (
        <ul className={`${listing.grid} ${listing.gridCompact}`} aria-label={tr('Resultados')}>
          {results.data.entries.map((c) => (
            <li key={c.catalogEntryId} className={listing.tile} data-chosen={chosen?.catalogEntryId === c.catalogEntryId ? '' : undefined}>
              <CardArt src={c.imageUrl} alt={cardAlt(c)} size="sm" />
              <span className={listing.code}>{c.setCode ?? tr('Colección')}{c.language ? ` · ${LANGUAGE_LABEL[c.language]}` : ''}</span>
              <strong>{c.name}</strong>
              <span className={styles.meta}>{setAndNumber(c)}</span>
              <Button aria-pressed={chosen?.catalogEntryId === c.catalogEntryId} onClick={() => setChosen(c)}>{chosen?.catalogEntryId === c.catalogEntryId ? tr('Elegida') : tr('Elegir')}</Button>
            </li>
          ))}
        </ul>
      )}
      {chosen && (
        <form className={styles.pickForm} onSubmit={save} aria-label={`Agregar ${chosen.name}`}>
          <h3 ref={formHeading} tabIndex={-1}>{chosen.name} · {setAndNumber(chosen)}</h3>
          <ErrorSummary items={add.summary} />
          <TextField id="add-qty" label={tr('Cantidad')} type="number" min={1} max={999} value={qty} onChange={(e) => setQty(e.target.value)} error={add.fieldError('qty')} />
          <TextField id="add-acquiredAt" label={tr('Fecha en que la conseguiste')} type="date" value={date} max={todayBogota()} onChange={(e) => setDate(e.target.value)} error={add.fieldError('acquiredAt')} />
          <TextField id="add-acquiredPriceCop" label={tr('Lo que pagaste (opcional)')} hint={tr('En pesos, sin puntos')} inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} error={add.fieldError('acquiredPriceCop')} />
          {add.refusal && <ExplainabilityBanner focusOnMount decision={add.refusal} />}
          {add.failure && <Banner focusOnMount tone="refusal"><p>{add.failure}</p></Banner>}
          <Button type="submit" variant="primary" pending={add.pending}>{tr('Agregar a la colección')}</Button>
        </form>
      )}
      </div>
    </div>
  );
}

function ExternalAdd({ collectionId }: { collectionId: string }) {
  const navigate = useNavigate();
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [qty, setQty] = useState('1');
  const [date, setDate] = useState(todayBogota());
  const add = useAction('collections.addExternal', { invalidates: ['collections.binder', 'collections.list'], success: tr('Agregaste la carta por enlace.'), what: tr('la carta'), fields: LINK_FIELDS });
  // The hint promises https://; an http:// link is caught here, before the server's generic "enlace válido" (QA COL-16).
  const [urlError, setUrlError] = useState<string | undefined>();
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const typed = url.trim();
    if (typed && !/^https:\/\//i.test(typed)) {
      setUrlError(tr('debe empezar por https://'));
      add.reset();
      return;
    }
    setUrlError(undefined);
    const ok = await add.run({ collectionId, url: url.trim(), title: title.trim(), imageUrl: imageUrl.trim() || null, qty: Number(qty) || 1, acquiredAt: date });
    if (ok) navigate(`/coleccion/${collectionId}`);
  };
  return (
    <form className={styles.linkForm} onSubmit={save} aria-label={tr('Agregar por enlace')} noValidate>
      <p className={styles.meta}>{tr('Para promos o cartas que el catálogo aún no tiene. No se valoran en pesos.')}</p>
      <ErrorSummary items={urlError ? [{ fieldId: 'ext-url', message: `${tr('Enlace de la carta')}: ${urlError}` }] : add.summary} />
      <TextField id="ext-url" label={tr('Enlace de la carta')} hint={tr('Debe empezar por https://')} type="url" value={url} onChange={(e) => setUrl(e.target.value)} error={urlError ?? add.fieldError('url')} />
      <TextField id="ext-title" label={tr('Nombre')} hint={tr('Hasta 120 caracteres')} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} error={add.fieldError('title')} />
      <TextField id="ext-imageUrl" label={tr('Enlace de la imagen (opcional)')} type="url" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} error={add.fieldError('imageUrl')} />
      <TextField id="ext-qty" label={tr('Cantidad')} type="number" min={1} max={999} value={qty} onChange={(e) => setQty(e.target.value)} error={add.fieldError('qty')} />
      <TextField id="ext-acquiredAt" label={tr('Fecha en que la conseguiste')} type="date" value={date} max={todayBogota()} onChange={(e) => setDate(e.target.value)} error={add.fieldError('acquiredAt')} />
      {add.refusal && <ExplainabilityBanner focusOnMount decision={add.refusal} />}
      {add.failure && <Banner focusOnMount tone="refusal"><p>{add.failure}</p></Banner>}
      <Button type="submit" variant="primary" pending={add.pending}>{tr('Agregar por enlace')}</Button>
    </form>
  );
}

export default function AddEntryPage() {
  const { collectionId = '' } = useParams();
  const linkPanel = useRef<HTMLDetailsElement>(null);
  // «Agrégala por enlace» after an empty search opens the folded link form and brings it into view.
  const openLink = () => {
    const panel = linkPanel.current;
    if (!panel) return;
    panel.open = true;
    panel.scrollIntoView?.({ block: 'start' });
    panel.querySelector('summary')?.focus();
  };
  return (
    <section>
      <PageHeading>{tr('Agregar carta')}</PageHeading>
      <p><Link className="standalone-link" to={`/coleccion/${collectionId}`}>{tr('Volver a la carpeta')}</Link></p>
      <div className={styles.stack}>
        <CatalogAdd collectionId={collectionId} onWantLink={openLink} />
        <details ref={linkPanel} className={styles.filterPanel}>
          <summary>{tr('¿No la encuentras? Agrégala por enlace')}</summary>
          <ExternalAdd collectionId={collectionId} />
        </details>
      </div>
    </section>
  );
}
