// SellerBadge (QA 2026-12, BL-86: REV-04, DSC-02, DSC-03, DSC-04): who sells, whether the shop is verified, since when
// they are on TEZG and, where it is known, their rating. One block for the listing row, the listing page and the profile,
// so the verified seal reads the same everywhere and never drops out on one of them.
import { Link } from 'react-router';
import { mes } from '../../lib/format';
import { Tag } from '../primitives/controls';
import { RatingSummary } from './Rating';
import styles from './patterns.module.css';

import { tr } from '../../i18n/tr';

export interface SellerBadgeProps {
  /** Links the name to the public profile; the inline form has no link, so it needs none. */
  userId?: string;
  name: string | null;
  kind: 'business' | 'individual';
  verified: boolean;
  /** When the account was created; null when unknown. */
  since: string | null;
  /** The public rating, where the page already has it. */
  rating?: { averageTenths: number | null; count: number };
  /** Inline form for a listing row: no link (the whole row opens the listing) and no heading. */
  inline?: boolean;
}

/** The kind tag in the list's own words: a verified shop, a shop not yet verified, or a person selling on their own. */
export function SellerKindTag({ kind, verified }: { kind: 'business' | 'individual'; verified: boolean }) {
  if (kind === 'individual') return <Tag>{tr('Vendedor individual')}</Tag>;
  return verified ? <Tag special>{tr('Tienda verificada')}</Tag> : <Tag>{tr('Tienda sin verificar')}</Tag>;
}

export function SellerBadge({ userId, name, kind, verified, since, rating, inline = false }: SellerBadgeProps) {
  const who = name ?? (kind === 'business' ? tr('Tienda') : tr('Vendedor'));
  const sinceText = since ? tr('En TEZG desde {0}', mes(since)) : null;
  if (inline) {
    return (
      <span className={styles.sellerInline}>
        <span>{tr('Vende {0}', who)}</span>
        <SellerKindTag kind={kind} verified={verified} />
        {sinceText && <span>{sinceText}</span>}
      </span>
    );
  }
  return (
    <div className={styles.sellerBadge}>
      <p className={styles.sellerName}>{userId ? <Link to={`/perfil/${userId}`}>{who}</Link> : who}</p>
      <p className={styles.sellerFacts}>
        <SellerKindTag kind={kind} verified={verified} />
        {sinceText && <span>{sinceText}</span>}
      </p>
      {rating && <RatingSummary averageTenths={rating.averageTenths} count={rating.count} />}
    </div>
  );
}
