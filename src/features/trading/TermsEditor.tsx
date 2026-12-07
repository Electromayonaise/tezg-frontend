// The terms of a trade offer or counter (TradeTermsDTO): up to 10 offered cards from the catalog, each with its
// condition and quantity (1–4), plus cash in pesos. The listing's one card is always the thing requested.
import { useState } from 'react';
import { cardAlt, CONDITION_LABEL, setAndNumber, useCardEntries } from '../../api/catalog';
import type { InputOf } from '../../api/client';
import { useProcedure } from '../../api/query';
import { cop } from '../../lib/format';
import { CardArt } from '../../ui/patterns/CardArt';
import { SearchField } from '../../ui/patterns/SearchField';
import { Button } from '../../ui/primitives/Button';
import { Select } from '../../ui/primitives/controls';
import { TextField } from '../../ui/primitives/TextField';
import styles from '../../ui/patterns/page.module.css';

import { tr } from '../../i18n/tr';
export type Terms = InputOf<'trading.offer'>['terms'];
export type OfferedItem = Terms['offeredItems'][number];

const CONDITIONS = ['NM', 'LP', 'MP', 'HP', 'DMG', 'Sealed'] as const;

/** "Charizard ex (NM) ×1 + $20.000", for summaries and the timeline. */
export function TermsSummary({ terms }: { terms: { offeredItems: { itemRef: string; condition: string; qty: number }[]; cashCop: number } }) {
  const entries = useCardEntries(terms.offeredItems.map((i) => i.itemRef));
  const parts = terms.offeredItems.map((i) => `${entries.get(i.itemRef)?.name ?? tr('Carta')} (${i.condition})${i.qty > 1 ? ` ×${i.qty}` : ''}`);
  if (terms.cashCop > 0) parts.push(cop(terms.cashCop));
  return <span>{parts.length > 0 ? parts.join(' + ') : tr('Nada')}</span>;
}

/** No card and no cash: nothing to offer, so the form says so before asking the server (BL-26). */
export const isEmptyTerms = (terms: Terms) => terms.offeredItems.length === 0 && terms.cashCop === 0;
export const EMPTY_TERMS_MESSAGE = tr('Agrega al menos una carta o una cantidad de dinero a tu oferta.');

export function TermsEditor({ value, onChange, searchId, error }: { value: Terms; onChange: (terms: Terms) => void; searchId?: string; error?: string | undefined }) {
  const [submitted, setSubmitted] = useState('');
  const results = useProcedure('catalog.browse', { filters: { nameQuery: submitted }, page: 1, pageSize: 8 }, { enabled: submitted.length > 0 });
  const entries = useCardEntries(value.offeredItems.map((i) => i.itemRef));
  const update = (i: number, change: Partial<OfferedItem>) => onChange({ ...value, offeredItems: value.offeredItems.map((it, j) => (j === i ? { ...it, ...change } : it)) });

  return (
    <div>
      <h3>{tr('Lo que ofreces')}</h3>
      {value.offeredItems.length === 0 && <p className={styles.meta}>{tr('Aún no agregas cartas. Puedes ofrecer solo dinero.')}</p>}
      <ul className={styles.rowList}>
        {value.offeredItems.map((item, i) => {
          const card = entries.get(item.itemRef);
          return (
            <li key={`${item.itemRef}-${i}`} className={styles.rowItem}>
              <span>{card?.name ?? tr('Carta')}{card ? ` · ${setAndNumber(card)}` : ''}</span>
              <Select label={tr('Estado')} value={item.condition} onChange={(e) => update(i, { condition: e.target.value as OfferedItem['condition'] })}
                options={CONDITIONS.map((c) => ({ value: c, label: CONDITION_LABEL[c] ?? c }))} />
              <Select label={tr('Cantidad')} value={String(item.qty)} onChange={(e) => update(i, { qty: Number(e.target.value) })}
                options={[1, 2, 3, 4].map((n) => ({ value: String(n), label: String(n) }))} />
              <Button variant="quiet" onClick={() => onChange({ ...value, offeredItems: value.offeredItems.filter((_, j) => j !== i) })}>{tr('Quitar')}</Button>
            </li>
          );
        })}
      </ul>
      {value.offeredItems.length < 10 && (
        <>
          {/* Not a <form>: the editor sits inside the offer and counter forms (BL-61). */}
          <SearchField {...(searchId ? { id: searchId } : {})} label={tr('Agregar carta')} error={error} onSearch={setSubmitted} />
          {results.data?.entries.length === 0 && <p className={styles.meta} role="status">{tr('No encontramos cartas con «{0}». Prueba con otra parte del nombre.', submitted)}</p>}
          {results.data && (
            <ul className={styles.rowList} aria-label={tr('Cartas para ofrecer')}>
              {results.data.entries.map((c) => (
                <li key={c.catalogEntryId} className={styles.rowItem}>
                  <CardArt src={c.imageUrl} alt={cardAlt(c)} size="sm" />
                  <span>{c.name} · {setAndNumber(c)}</span>
                  <Button onClick={() => onChange({ ...value, offeredItems: [...value.offeredItems, { itemRef: c.catalogEntryId, condition: c.kind === 'sealedProduct' ? 'Sealed' : 'NM', qty: 1 }] })}>{tr('Ofrecer esta')}</Button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      <TextField label={tr('Dinero que agregas (opcional)')} hint={tr('En pesos, sin puntos')} inputMode="numeric" value={value.cashCop ? String(value.cashCop) : ''}
        onChange={(e) => onChange({ ...value, cashCop: Math.min(100_000_000, Number(e.target.value.replace(/\D/g, '')) || 0) })} />
    </div>
  );
}
