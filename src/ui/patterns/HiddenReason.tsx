// Why a moderator hid a listing (QA 2026-12, BL-54: LST-02). The admin desk picks one of these reasons and the owner reads
// the same words on their own listing, with a way to ask about it, so a hidden listing is never a silent dead end.
import { Link } from 'react-router';
import type { OutputOf } from '../../api/client';
import { Banner } from './Banner';

import { tr } from '../../i18n/tr';

export type HideReason = NonNullable<OutputOf<'inventory.get'>['hiddenReason']>;

export const HIDE_REASONS: readonly (readonly [HideReason, string])[] = [
  ['Counterfeit', tr('Falsificación')],
  ['ProhibitedItem', tr('Producto prohibido')],
  ['MisleadingListing', tr('Engañosa')],
  ['PersonalData', tr('Datos personales')],
  ['Spam', 'Spam'],
  ['Other', tr('Otro')],
];

export function hideReasonLabel(reason: HideReason): string {
  return HIDE_REASONS.find(([value]) => value === reason)?.[1] ?? reason;
}

/** The owner's notice on a hidden listing: who hid it, why, and where to ask. Nobody else can read a hidden listing. */
export function HiddenReasonBanner({ reason }: { reason: HideReason | null | undefined }) {
  return (
    <Banner tone="refusal" title={tr('Un administrador ocultó esta publicación')}>
      <p>{reason ? tr('Motivo: {0}. Nadie más la ve mientras siga oculta.', hideReasonLabel(reason)) : tr('Nadie más la ve mientras siga oculta.')}</p>
      <p>{tr('Si crees que es un error, escríbenos desde')} <Link to="/ayuda">{tr('Ayuda')}</Link>.</p>
    </Banner>
  );
}
