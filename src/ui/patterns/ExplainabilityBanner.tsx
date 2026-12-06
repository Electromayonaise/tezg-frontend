// {components.explainability-banner} (DESIGN.md, EXPERIENCE.md → Component Patterns): a server Decision made
// visible, directly above the control it is about. The text is the server's es-CO `humanMessage`, as written.
// "¿Por qué?" (closed by default, native <details>) lists the citation inputs in words; on admin and developer
// surfaces it adds the reason code and the rule ids. At most one action, and that action is the next step.
import type { ReactNode, Ref } from 'react';
import type { Decision } from '../../api/errors';
import { fecha } from '../../lib/format';
import { Banner, type BannerTone } from './Banner';
import styles from './patterns.module.css';

import { tr } from '../../i18n/tr';
const TONE: Record<Decision['outcome'], BannerTone | null> = {
  allowed: 'done',
  allowedWithNotice: 'notice',
  rejected: 'refusal',
  paused: 'inert',
  unverified: 'notice',
  withdrawn: 'inert',
  hidden: 'inert',
  stale: 'notice',
  excluded: 'notice',
  ranked: null,
  notValued: 'notice',
  unfulfillable: 'inert',
};

/** Words for the citation inputs readers meet most; any other key is shown as written on admin surfaces only. */
const INPUT_LABELS: Record<string, string> = {
  requestedQty: tr('Unidades pedidas'),
  requested: tr('Unidades pedidas'),
  available: tr('Unidades disponibles'),
  availability: tr('Unidades disponibles'),
  retryAt: tr('Podrás intentarlo de nuevo'),
  expiresAt: tr('Vence'),
  reapplyNotBefore: tr('Puede volver a solicitar desde'),
  balanceCop: tr('Saldo'),
  priceCop: tr('Precio'),
  totalCop: tr('Total'),
  radiusKm: tr('Distancia máxima (km)'),
  status: tr('Estado'),
  latestState: tr('Estado'),
  observedAt: tr('Precio del'),
  emailVerified: tr('Correo confirmado'),
};

function wordsFor(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'boolean') return value ? tr('sí') : 'no';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) return fecha(value);
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

export interface ExplainabilityBannerProps {
  decision: Decision;
  /** `admin` adds the reason code and rule ids (D and H surfaces only). */
  surface?: 'product' | 'admin';
  action?: ReactNode;
  title?: string;
  ref?: Ref<HTMLDivElement>;
  focusOnMount?: boolean;
}

export function ExplainabilityBanner({ decision, surface = 'product', action, title, ref, focusOnMount = false }: ExplainabilityBannerProps) {
  const tone = TONE[decision.outcome];
  if (tone === null) return null;
  const inputs = decision.citations.flatMap((c) => Object.entries(c.inputs ?? {}).map(([key, value]) => ({ key, value, rule: c.rule })));
  const shown = surface === 'admin' ? inputs : inputs.filter((i) => i.key in INPUT_LABELS);
  return (
    <Banner ref={ref} focusOnMount={focusOnMount} tone={tone} {...(title ? { title } : {})} action={action}>
      <p>{decision.humanMessage}</p>
      {(shown.length > 0 || surface === 'admin') && (
        <details className={styles.why}>
          <summary>{tr('¿Por qué?')}</summary>
          <ul>
            {shown.map((i) => (
              <li key={`${i.rule}-${i.key}`}>{INPUT_LABELS[i.key] ?? i.key}: {wordsFor(i.value)}</li>
            ))}
          </ul>
          {surface === 'admin' && (
            <p className={styles.code}>
              {decision.reasonCode} · {[...new Set(decision.citations.map((c) => c.rule))].join(', ')}
            </p>
          )}
        </details>
      )}
    </Banner>
  );
}
