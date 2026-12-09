// /cuenta — the Cuenta root (EXPERIENCE.md → Information Architecture): who is signed in, and the way into selling
// for each role. The look and effects live in the header switch; this page repeats where to find them, and ends with
// «Salir», which on a phone otherwise sits only in the menu (QA 2026-12, BL-08). While the email is unconfirmed it
// offers to send the link again (BL-33).
import { Link, useNavigate } from 'react-router';
import { useSignOut, useViewer } from '../api/session';
import { t } from '../i18n/es-CO';
import { Facts, StateIndicator } from '../ui/patterns/basics';
import { Button } from '../ui/primitives/Button';
import { PageHeading } from '../ui/primitives/PageHeading';
import styles from '../ui/patterns/page.module.css';
import { ResendVerification } from './ResendVerification';

import { tr } from '../i18n/tr';
const VERIFICATION: Record<string, string> = { Pending: tr('Solicitud en revisión'), Approved: tr('Tienda verificada'), Rejected: tr('Solicitud rechazada'), none: '' };

export default function AccountPage() {
  const { data: viewer } = useViewer();
  const signOut = useSignOut();
  const navigate = useNavigate();
  if (!viewer) return null; // RequireSession renders this page only with a viewer
  return (
    <section className={styles.narrow}>
      <PageHeading>{t.account.title}</PageHeading>
      <p>{t.account.greeting(viewer.displayName)}</p>
      <Facts items={[
        { label: t.account.email, value: <>{viewer.email} · <StateIndicator state={viewer.emailVerified ? 'confirmed' : 'pending'}>{viewer.emailVerified ? t.account.emailVerified : t.account.emailUnverified}</StateIndicator></> },
        { label: tr('Tipo de cuenta'), value: viewer.isAdmin ? tr('Administrador') : viewer.sellerKind === 'business' ? tr('Tienda') : viewer.sellerKind === 'individual' ? tr('Vendedor individual') : tr('Coleccionista') },
        ...(viewer.verification !== 'none' ? [{ label: tr('Verificación'), value: VERIFICATION[viewer.verification] ?? viewer.verification }] : []),
      ]} />
      {!viewer.emailVerified && <p className={styles.meta}>{t.account.emailUnverifiedHint}</p>}
      {!viewer.emailVerified && <ResendVerification email={viewer.email} />}

      {/* The admin account does not sell: no selling block for it (BL-85). */}
      {!viewer.isAdmin && <h2>{tr('Vender')}</h2>}
      {viewer.isAdmin ? null : viewer.sellerKind === 'business' ? (
        <div className={styles.actions}>
          <Link className="button-link primary" to="/tienda/pedidos">{tr('Ir a Mi tienda')}</Link>
          <Link className="button-link" to="/vender/nueva">{tr('Nueva publicación')}</Link>
          <Link className="button-link" to="/tienda/estado">{tr('Estado de la solicitud')}</Link>
        </div>
      ) : viewer.sellerKind === 'individual' ? (
        <div className={styles.actions}>
          <Link className="button-link primary" to="/vender/nueva">{tr('Nueva publicación')}</Link>
          <Link className="button-link" to="/vender/publicaciones">{tr('Mis publicaciones')}</Link>
          <Link className="button-link" to="/vender/perfil">{tr('Editar perfil de vendedor')}</Link>
        </div>
      ) : (
        <>
          <p>{tr('Puedes vender como persona (acuerdas la entrega con quien te compra) o como tienda (vendes dentro de TEZG). Una cuenta solo puede ser una de las dos.')}</p>
          <div className={styles.actions}>
            {/* Two equal ways, neither highlighted, and the shop's verb is the landing's (QA 2026-12, BL-56: TND-07). */}
            <Link className="button-link" to="/vender/perfil">{tr('Vender como persona')}</Link>
            <Link className="button-link" to="/tienda/solicitud">{tr('Verificar mi tienda')}</Link>
          </div>
        </>
      )}
      {viewer.sellerKind !== null && <p><Link to={`/perfil/${viewer.userId}`}>{tr('Ver mi perfil público y mis reseñas')}</Link></p>}
      {viewer.isAdmin && <p><Link className="button-link primary" to="/admin/solicitudes">{tr('Ir a Administración')}</Link></p>}
      <p className={styles.meta}>{tr('El estilo (Día y noche, o CRT/VHS), el modo y los efectos se cambian en «Apariencia», arriba o, en el celular, en el menú.')}</p>
      <div className={styles.actions}>
        <Button variant="quiet" pending={signOut.isPending} onClick={() => signOut.mutate(undefined, { onSuccess: () => navigate('/') })}>{t.nav.signOut}</Button>
      </div>
    </section>
  );
}
