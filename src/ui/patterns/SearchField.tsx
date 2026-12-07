// A search box that can live inside another form (QA 2026-12, BL-52/BL-61). It is a `role="search"` region, not a
// <form>: HTML has no nested forms, so an inner <form> is dropped by the parser and its Enter or "Buscar" submitted
// the outer form as a native GET that reloaded the page. Enter in the field and the button both call onSearch, and
// neither reaches the surrounding form.
import { useState, type KeyboardEvent } from 'react';
import { tr } from '../../i18n/tr';
import { Button } from '../primitives/Button';
import { TextField } from '../primitives/TextField';
import styles from './page.module.css';

export function SearchField({ id, label, error, onSearch, placeholder = tr('Busca por nombre'), buttonLabel = tr('Buscar') }: {
  /** The input's id, for an ErrorSummary link. */
  id?: string;
  label: string;
  error?: string | undefined;
  onSearch: (query: string) => void;
  placeholder?: string;
  buttonLabel?: string;
}) {
  const [query, setQuery] = useState('');
  const search = () => onSearch(query.trim());
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    search();
  };
  return (
    <div className={styles.filters} role="search">
      <TextField {...(id ? { id } : {})} label={label} error={error} enterKeyHint="search" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={onKeyDown} placeholder={placeholder} />
      <Button onClick={search}>{buttonLabel}</Button>
    </div>
  );
}
