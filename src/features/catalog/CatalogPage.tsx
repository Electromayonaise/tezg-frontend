// /catalogo — 2.1 Catalog (FRONTEND_PLAN.md §8): browse every card and sealed product, filtered by name, kind, language
// (decision log Impl-2 #53) and set, 24 to a page. A tile names the card "Name #number" and says its language. The filters are in the URL. Set names come with the entries (decision log Impl-2 #45); a set
// facet whose name is not on this page is named from a one-entry read of that set.
import { useQueries } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { cardAlt, cardTitle, englishNameOf, KIND_LABEL, LANGUAGE_LABEL, LANGUAGES, setNameOf } from '../../api/catalog';
import { call } from '../../api/client';
import { procedureKey, useProcedure } from '../../api/query';
import { cop } from '../../lib/format';
import { useUrlState } from '../../lib/url-state';
import { FxSegment } from '../../ui/fx/adapters';
import { EmptyState, Meta } from '../../ui/patterns/basics';
import { FilterPanel } from '../../ui/patterns/FilterPanel';
import { CardArt } from '../../ui/patterns/CardArt';
import { QueryView } from '../../ui/patterns/QueryView';
import listing from '../../ui/patterns/listing.module.css';
import { Button } from '../../ui/primitives/Button';
import { Select } from '../../ui/primitives/controls';
import { Pager } from '../../ui/primitives/nav';
import { PageHeading } from '../../ui/primitives/PageHeading';
import { TextField } from '../../ui/primitives/TextField';
import styles from '../../ui/patterns/page.module.css';

import { localeTag } from '../../i18n/language';
import { tr } from '../../i18n/tr';
const PAGE_SIZE = 24;

export default function CatalogPage() {
  const { get, set, page, setPage } = useUrlState();
  const nameQuery = get('q');
  const kind = get('tipo');
  const setId = get('coleccion');
  const asked = get('idioma');
  const language = LANGUAGES.find((l) => l === asked);
  const [draft, setDraft] = useState(nameQuery);

  const filters = {
    ...(nameQuery ? { nameQuery } : {}),
    ...(kind === 'card' || kind === 'sealedProduct' ? { kind: kind as 'card' | 'sealedProduct' } : {}),
    ...(setId ? { setIds: [setId] } : {}),
    ...(language ? { language } : {}),
  };
  const browse = useProcedure('catalog.browse', { filters, page, pageSize: PAGE_SIZE }, { placeholderData: (previous) => previous });
  // A reference price on every tile (QA 2026-12, BL-38: CAT-03), read in one call for the whole page.
  const pageIds = browse.data?.entries.map((e) => e.catalogEntryId) ?? [];
  const prices = useProcedure('catalog.provenance', { catalogEntryIds: pageIds, period: 30 }, { enabled: pageIds.length > 0 });
  const priceOf = new Map((prices.data?.items ?? []).map((i) => [i.catalogEntryId, i.lastTransactionReference?.cop ?? null]));

  const setFacet = browse.data?.facets.find((f) => f.name === 'setId')?.values ?? [];
  const known = new Map((browse.data?.entries ?? []).map((e) => [e.setId, setNameOf(e) ?? '']));
  const missing = setFacet.map((v) => v.value).filter((id) => !known.get(id));
  const named = useQueries({
    queries: missing.map((id) => ({
      queryKey: procedureKey('catalog.browse', { filters: { setIds: [id] }, page: 1, pageSize: 1 }),
      queryFn: ({ signal }: { signal: AbortSignal }) => call('catalog.browse', { filters: { setIds: [id] }, page: 1, pageSize: 1 }, { signal }),
      staleTime: 10 * 60_000,
    })),
  });
  named.forEach((q, i) => { const first = q.data?.entries[0]; const name = first ? setNameOf(first) : undefined; if (name) known.set(missing[i]!, name); });

  const onlySearch = Boolean(nameQuery) && !kind && !language && !setId;

  const search = (event: FormEvent) => {
    event.preventDefault();
    set({ q: draft.trim() || null });
  };

  return (
    <section>
      <PageHeading>{tr('Catálogo')}</PageHeading>
      <form className={styles.filters} onSubmit={search} role="search" aria-label={tr('Buscar en el catálogo')}>
        <TextField label={tr('Nombre de la carta')} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={tr('Ej.: Charizard')} />
        <Button type="submit" variant="primary">{tr('Buscar')}</Button>
      </form>
      <FilterPanel active={[kind, language, setId].filter(Boolean).length}>
        <FxSegment label={tr('Tipo')} value={kind || 'all'} onChange={(v) => set({ tipo: v === 'all' ? null : v })}
          options={[{ value: 'all', label: tr('Todo') }, { value: 'card', label: tr('Cartas') }, { value: 'sealedProduct', label: tr('Sellados') }]} />
        <FxSegment label={tr('Idioma')} value={language ?? 'all'} onChange={(v) => set({ idioma: v === 'all' ? null : v })}
          options={[{ value: 'all', label: tr('Todos') }, ...LANGUAGES.map((l) => ({ value: l, label: LANGUAGE_LABEL[l] }))]} />
        <Select label={tr('Colección')} value={setId} onChange={(e) => set({ coleccion: e.target.value || null })}
          options={[{ value: '', label: tr('Todas las colecciones') }, ...setFacet.map((v) => ({ value: v.value, label: `${known.get(v.value) || tr('Colección')} (${v.count})` }))]} />
      </FilterPanel>
      <QueryView query={browse} what={tr('el catálogo')}>
        {(data) => (
          <>
            <Meta>{data.total === 1 ? tr('1 resultado') : tr('{0} resultados', data.total.toLocaleString(localeTag()))}{nameQuery ? tr(' para «{0}»', nameQuery) : ''}</Meta>
            {data.entries.length === 0 ? (
              // CAT-14: a bare search that finds nothing talks about the search, not about filters.
              onlySearch ? (
                <EmptyState action={<Button onClick={() => { setDraft(''); set({ q: null }); }}>{tr('Limpiar búsqueda')}</Button>}>
                  {tr('Ninguna carta coincide con «{0}».', nameQuery)}{' '}
                  {/* QA 2026-12, BL-41: the search reads a name plus finish words such as «brillante» or «holo». */}
                  {tr('Busca por el nombre de la carta o del Pokémon; puedes añadir «brillante» u «holo».')}</EmptyState>
              ) : (
                <EmptyState action={<Button onClick={() => { setDraft(''); set({ q: null, tipo: null, coleccion: null, idioma: null }); }}>{tr('Quitar filtros')}</Button>}>
                  {tr('Ninguna carta coincide con estos filtros.')}</EmptyState>
              )
            ) : (
              <ul className={listing.grid} aria-label={tr('Resultados del catálogo')}>
                {data.entries.map((e) => (
                  <li key={e.catalogEntryId} className={listing.tile}>
                    <CardArt src={e.imageUrl} alt={cardAlt(e)} size="sm" />
                    <span className={listing.code}>{e.setCode ?? tr('Colección')}{e.language ? ` · ${LANGUAGE_LABEL[e.language]}` : ''}{e.kind === 'sealedProduct' ? ` · ${KIND_LABEL.sealedProduct}` : ''}</span>
                    <Link to={`/c/${e.catalogEntryId}`} className={listing.tileLink}>{cardTitle(e)}</Link>
                    {englishNameOf(e) && <span className={styles.meta} lang="en">{englishNameOf(e)}</span>}
                    <span className={styles.meta}>{setNameOf(e)}</span>
                    {prices.data && <span className={styles.meta}>{priceOf.get(e.catalogEntryId) != null ? tr('Referencia: {0}', cop(priceOf.get(e.catalogEntryId)!)) : tr('Sin precio de referencia')}</span>}
                  </li>
                ))}
              </ul>
            )}
            <Pager hasPrevious={page > 1} hasNext={page * PAGE_SIZE < data.total} onPrevious={() => setPage(page - 1)} onNext={() => setPage(page + 1)}
              status={tr('Página {0} de {1}', page, Math.max(1, Math.ceil(data.total / PAGE_SIZE)))} />
          </>
        )}
      </QueryView>
    </section>
  );
}
