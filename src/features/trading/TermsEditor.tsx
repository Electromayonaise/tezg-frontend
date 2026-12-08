// The terms of a trade offer or counter (TradeTermsDTO): up to 10 offered cards from the catalog, each with its
// condition and quantity (1–4), plus cash in pesos. The listing's one card is always the thing requested.
import { useState } from 'react';
import { cardAlt, CONDITION_LABEL, setAndNumber, useCardDetails, useCardEntries } from '../../api/catalog';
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
/** Whose side the reader is on: the proposer gives the offered cards and cash, the seller gives the listing's card. */
export type TradeRole = 'proposer' | 'seller';

const CONDITIONS = ['NM', 'LP', 'MP', 'HP', 'DMG', 'Sealed'] as const;
/** While a card's name loads, a placeholder that says what it is, not a bare «Carta» (QA 2026-12, TRD-16). */
const LOADING_NAME = tr('carta del catálogo');
/** Search results shown before «Ver más», so the list does not push the send button off the screen (BL-68). */
const RESULTS_SHOWN = 5;

/** "Charizard ex (NM) ×1 + $20.000", for summaries and the timeline. */
export function TermsSummary({ terms }: { terms: { offeredItems: { itemRef: string; condition: string; qty: number }[]; cashCop: number } }) {
  const entries = useCardEntries(terms.offeredItems.map((i) => i.itemRef));
  const parts = terms.offeredItems.map((i) => `${entries.get(i.itemRef)?.name ?? LOADING_NAME} (${i.condition})${i.qty > 1 ? ` ×${i.qty}` : ''}`);
  if (terms.cashCop > 0) parts.push(cop(terms.cashCop));
  return <span>{parts.length > 0 ? parts.join(' + ') : tr('Nada')}</span>;
}

type LedgerLine = { key: string; label: string; priceCop: number | null };

function LedgerColumn({ title, lines }: { title: string; lines: LedgerLine[] }) {
  const priced = lines.filter((l) => l.priceCop !== null);
  const total = priced.reduce((sum, l) => sum + (l.priceCop ?? 0), 0);
  const unpriced = lines.length - priced.length;
  return (
    <section className={styles.ledgerColumn} aria-label={title}>
      <h3>{title}</h3>
      {lines.length === 0 ? <p className={styles.meta}>{tr('Nada')}</p> : (
        <ul>
          {lines.map((l) => <li key={l.key}><span>{l.label}</span><span className={styles.meta}>{l.priceCop !== null ? cop(l.priceCop) : tr('sin precio de referencia')}</span></li>)}
        </ul>
      )}
      <p className={styles.ledgerTotal}>
        <span>{tr('Total de referencia')}</span><strong>{cop(total)}</strong>
      </p>
      {unpriced > 0 && <p className={styles.meta}>{unpriced === 1 ? tr('Sin contar 1 carta sin precio de referencia.') : tr('Sin contar {0} cartas sin precio de referencia.', unpriced)}</p>}
    </section>
  );
}

/**
 * What each side gives, side by side, with the reference price of every card and a total (QA 2026-12, BL-63: TRD-14,
 * TRA-03). The columns follow the reader: «Das» is always theirs. Prices are the catalog's reference, for comparing.
 */
export function TradeLedger({ terms, side, listingEntryId, listingTitle }: { terms: Terms; side: TradeRole; listingEntryId: string | null; listingTitle: string }) {
  const ids = [...terms.offeredItems.map((i) => i.itemRef), ...(listingEntryId ? [listingEntryId] : [])];
  const details = useCardDetails(ids);
  const priceOf = (id: string | null) => (id ? details.get(id)?.provenance.lastTransactionReference?.cop ?? null : null);
  const offered: LedgerLine[] = terms.offeredItems.map((i, n) => {
    const unit = priceOf(i.itemRef);
    return { key: `${i.itemRef}-${n}`, label: `${details.get(i.itemRef)?.entry.name ?? LOADING_NAME} (${i.condition})${i.qty > 1 ? ` ×${i.qty}` : ''}`, priceCop: unit === null ? null : unit * i.qty };
  });
  if (terms.cashCop > 0) offered.push({ key: 'cash', label: tr('Dinero'), priceCop: terms.cashCop });
  const unit = priceOf(listingEntryId);
  const requested: LedgerLine[] = [{ key: 'listing', label: `${listingTitle}${terms.requestedQty > 1 ? ` ×${terms.requestedQty}` : ''}`, priceCop: unit === null ? null : unit * terms.requestedQty }];
  const [give, get] = side === 'proposer' ? [offered, requested] : [requested, offered];
  return (
    <div className={styles.ledger}>
      <LedgerColumn title={tr('Das')} lines={give} />
      <LedgerColumn title={tr('Recibes')} lines={get} />
    </div>
  );
}

/** No card and no cash: nothing to offer, so the form says so before asking the server (BL-26). */
export const isEmptyTerms = (terms: Terms) => terms.offeredItems.length === 0 && terms.cashCop === 0;
export const EMPTY_TERMS_MESSAGE = tr('Agrega al menos una carta o una cantidad de dinero a tu oferta.');

/**
 * The offered side of the terms. The seller edits it when countering, so its words follow the role (QA 2026-12, BL-63:
 * TRD-02): the proposer reads «Lo que ofreces», the seller «Lo que te ofrecen» and «Dinero que pides».
 */
export function TermsEditor({ value, onChange, searchId, error, side = 'proposer' }: { value: Terms; onChange: (terms: Terms) => void; searchId?: string; error?: string | undefined; side?: TradeRole }) {
  const [submitted, setSubmitted] = useState('');
  const [showAll, setShowAll] = useState(false);
  // The name each card had when it was added, so a row never reads as a bare placeholder while its entry loads (TRD-16).
  const [names, setNames] = useState<Record<string, string>>({});
  const results = useProcedure('catalog.browse', { filters: { nameQuery: submitted }, page: 1, pageSize: 10 }, { enabled: submitted.length > 0 });
  const entries = useCardEntries(value.offeredItems.map((i) => i.itemRef));
  const update = (i: number, change: Partial<OfferedItem>) => onChange({ ...value, offeredItems: value.offeredItems.map((it, j) => (j === i ? { ...it, ...change } : it)) });
  const seller = side === 'seller';
  const found = results.data?.entries ?? [];
  const shown = showAll ? found : found.slice(0, RESULTS_SHOWN);

  return (
    <div>
      <h3>{seller ? tr('Lo que te ofrecen') : tr('Lo que ofreces')}</h3>
      {value.offeredItems.length === 0 && <p className={styles.meta}>{seller ? tr('Aún no hay cartas. Puedes pedir solo dinero.') : tr('Aún no agregas cartas. Puedes ofrecer solo dinero.')}</p>}
      <ul className={styles.termList}>
        {value.offeredItems.map((item, i) => {
          const card = entries.get(item.itemRef);
          const name = card?.name ?? names[item.itemRef] ?? LOADING_NAME;
          return (
            <li key={`${item.itemRef}-${i}`} className={styles.termRow}>
              <span className={styles.termName}>{name}{card ? ` · ${setAndNumber(card)}` : ''}</span>
              <Select label={tr('Estado')} aria-label={tr('Estado de {0}', name)} value={item.condition} onChange={(e) => update(i, { condition: e.target.value as OfferedItem['condition'] })}
                options={CONDITIONS.map((c) => ({ value: c, label: CONDITION_LABEL[c] ?? c }))} />
              <Select label={tr('Cantidad')} aria-label={tr('Cantidad de {0}', name)} value={String(item.qty)} onChange={(e) => update(i, { qty: Number(e.target.value) })}
                options={[1, 2, 3, 4].map((n) => ({ value: String(n), label: String(n) }))} />
              <Button variant="quiet" aria-label={tr('Quitar {0}', name)} onClick={() => onChange({ ...value, offeredItems: value.offeredItems.filter((_, j) => j !== i) })}>{tr('Quitar')}</Button>
            </li>
          );
        })}
      </ul>
      {value.offeredItems.length < 10 && (
        <>
          {/* Not a <form>: the editor sits inside the offer and counter forms (BL-61). */}
          <SearchField {...(searchId ? { id: searchId } : {})} label={seller ? tr('Pedir una carta') : tr('Agregar carta')} error={error} onSearch={(q) => { setSubmitted(q); setShowAll(false); }} />
          {results.data?.entries.length === 0 && <p className={styles.meta} role="status">{tr('No encontramos cartas con «{0}». Prueba con otra parte del nombre.', submitted)}</p>}
          {shown.length > 0 && (
            <ul className={styles.pickList} aria-label={seller ? tr('Cartas para pedir') : tr('Cartas para ofrecer')}>
              {shown.map((c) => (
                <li key={c.catalogEntryId}>
                  <CardArt src={c.imageUrl} alt={cardAlt(c)} size="xs" />
                  <span>{c.name} · {setAndNumber(c)}</span>
                  <Button aria-label={seller ? tr('Pedir {0}', c.name) : tr('Ofrecer {0}', c.name)} onClick={() => {
                    setNames((n) => ({ ...n, [c.catalogEntryId]: c.name }));
                    onChange({ ...value, offeredItems: [...value.offeredItems, { itemRef: c.catalogEntryId, condition: c.kind === 'sealedProduct' ? 'Sealed' : 'NM', qty: 1 }] });
                    // The results go once a card is added, and focus goes back to the search for the next one (BL-68).
                    setSubmitted('');
                    if (searchId) requestAnimationFrame(() => document.getElementById(searchId)?.focus());
                  }}>{seller ? tr('Pedir esta') : tr('Ofrecer esta')}</Button>
                </li>
              ))}
            </ul>
          )}
          {!showAll && found.length > RESULTS_SHOWN && <Button variant="quiet" onClick={() => setShowAll(true)}>{tr('Ver más resultados ({0})', found.length - RESULTS_SHOWN)}</Button>}
        </>
      )}
      <TextField label={seller ? tr('Dinero que pides (opcional)') : tr('Dinero que agregas (opcional)')} hint={tr('En pesos, sin puntos')} inputMode="numeric" value={value.cashCop ? String(value.cashCop) : ''}
        onChange={(e) => onChange({ ...value, cashCop: Math.min(100_000_000, Number(e.target.value.replace(/\D/g, '')) || 0) })} />
    </div>
  );
}
