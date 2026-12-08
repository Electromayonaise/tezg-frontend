// /verificar-correo — the link in the verification email (FRONTEND_PLAN.md §8 → Public). With `?token=` it confirms
// the email once; Better Auth's own redirect lands here with `?listo=1` after a successful confirmation. Opened with no
// token it says where the link is, and with no session its buttons lead to sign-in, since Cuenta would only bounce
// there (QA 2026-12, BL-36).
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { verifyEmail } from '../api/auth';
import { SESSION_KEY, useViewer } from '../api/session';
import { signInPath } from '../lib/return-path';
import { Banner } from '../ui/patterns/Banner';
import { DelayedLoader } from '../ui/patterns/DelayedLoader';
import { PageHeading } from '../ui/primitives/PageHeading';
import styles from '../ui/patterns/page.module.css';

import { tr } from '../i18n/tr';
export default function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const client = useQueryClient();
  const { data: viewer } = useViewer();
  const check = useQuery({
    queryKey: ['auth', 'verify-email', token],
    queryFn: async () => {
      const ok = await verifyEmail(token!);
      if (ok) await client.invalidateQueries({ queryKey: SESSION_KEY });
      return ok;
    },
    enabled: Boolean(token),
    retry: false,
    staleTime: Infinity,
  });
  const done = params.get('listo') === '1' || check.data === true;
  const account = viewer === null
    ? <Link className="button-link" to={signInPath('/cuenta')}>{tr('Ingresar')}</Link>
    : <Link className="button-link" to="/cuenta">{tr('Ir a mi cuenta')}</Link>;
  return (
    <section className={styles.narrow}>
      <PageHeading>{tr('Confirmar correo')}</PageHeading>
      {token && check.isPending ? <DelayedLoader label={tr('Confirmando tu correo…')} /> : done ? (
        <Banner tone="done" action={viewer === null
          ? <Link className="button-link primary" to={signInPath('/catalogo')}>{tr('Ingresar')}</Link>
          : <Link className="button-link primary" to="/catalogo">{tr('Explorar el catálogo')}</Link>}>
          <p>{tr('Tu correo está confirmado. Ya puedes comprar, ofertar y escribir a vendedores.')}</p>
        </Banner>
      ) : !token ? (
        <Banner tone="notice" action={account}>
          <p>{tr('Abre el enlace del correo que te enviamos para confirmar tu dirección. Si no lo ves, revisa la carpeta de spam.')}</p>
        </Banner>
      ) : (
        <Banner tone="refusal" action={account}>
          <p>{tr('Este enlace ya no sirve: venció o ya se usó. Ingresa a tu cuenta para recibir uno nuevo.')}</p>
        </Banner>
      )}
    </section>
  );
}
