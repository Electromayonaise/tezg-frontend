// "No disponible": a missing route, a resource the caller may not see, or an admin area opened by anyone
// else. One page for all of them, so it never tells "does not exist" from "not yours" (EXPERIENCE.md →
// Navigation & resilience). In CRT/VHS it becomes the VCR's blue screen in Phase 2.
import { Link } from 'react-router';
import { useViewer } from '../api/session';
import { t } from '../i18n/es-CO';
import { PageHeading } from '../ui/primitives/PageHeading';
import styles from './pages.module.css';

export function NotAvailablePage({ message, back }: { message?: string; back?: { to: string; label: string } }) {
  // With no session there is no account to speak of: the default text drops «en tu cuenta» (QA 2026-12, BL-08).
  const { data: viewer } = useViewer();
  return (
    <section className={styles.narrow}>
      <PageHeading>{t.notAvailable.title}</PageHeading>
      <p>{message ?? (viewer ? t.notAvailable.page : t.notAvailable.pageSignedOut)}</p>
      <p><Link className="standalone-link" to={back?.to ?? '/'}>{back?.label ?? t.notAvailable.home}</Link></p>
    </section>
  );
}

export default NotAvailablePage;
