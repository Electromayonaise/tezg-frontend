// "No disponible" (EXPERIENCE.md → Navigation & resilience): a missing route, a resource the caller may not see,
// or an admin area opened by anyone else. One page for all, so it never tells "does not exist" from "not yours".
// In CRT/VHS it is the VCR's blue screen with "SIN SEÑAL" beside the Spanish heading.
import { Link } from 'react-router';
import { useViewer } from '../../api/session';
import { t } from '../../i18n/es-CO';
import { Osd } from '../primitives/Osd';
import { PageHeading } from '../primitives/PageHeading';
import styles from './patterns.module.css';

import { tr } from '../../i18n/tr';
export function NotAvailable({ message, back }: { message?: string | undefined; back?: { to: string; label: string } }) {
  // With no session there is no account to speak of: the default text drops «en tu cuenta» (QA 2026-12, BL-08).
  const { data: viewer } = useViewer();
  return (
    <section className={styles.notAvailable}>
      <Osd>{tr('SIN SEÑAL')}</Osd>
      <PageHeading>{t.notAvailable.title}</PageHeading>
      <p>{message ?? (viewer ? t.notAvailable.page : t.notAvailable.pageSignedOut)}</p>
      <p><Link className="standalone-link" to={back?.to ?? '/'}>{back?.label ?? t.notAvailable.home}</Link></p>
    </section>
  );
}
