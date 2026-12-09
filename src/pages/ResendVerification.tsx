// «Reenviar el correo» (QA 2026-12, BL-33): a second verification link, from the sign-up confirmation and from Cuenta
// while the email is unconfirmed. The server caps mail requests at 3 an hour per address (backend decision log
// Impl-2 #77), so the throttle has its own line. The outcome is a status line beside the button, announced.
import { useState } from 'react';
import { resendVerificationEmail } from '../api/auth';
import { isTransportError } from '../api/errors';
import { tr } from '../i18n/tr';
import { hora } from '../lib/format';
import { Button } from '../ui/primitives/Button';
import { useAnnouncer } from '../ui/primitives/LiveRegion';
import styles from '../ui/patterns/page.module.css';

export function ResendVerification({ email }: { email: string }) {
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const { announce } = useAnnouncer();

  const say = (text: string, politeness: 'polite' | 'assertive') => {
    setStatus(text);
    announce(text, politeness);
  };

  const resend = async () => {
    setPending(true);
    setStatus(null);
    try {
      const result = await resendVerificationEmail(email);
      if (result.ok) say(tr('Te enviamos otro enlace a {0}. Puede tardar unos minutos; si no lo ves, revisa la carpeta de spam.', email), 'polite');
      else say(tr('Ya pediste varios correos seguidos. Podrás pedir otro{0}.', result.retryAt ? tr(' a las {0}', hora(result.retryAt)) : tr(' en unos minutos')), 'assertive');
    } catch (error) {
      say(isTransportError(error) && error.failure === 'offline'
        ? tr('No sabemos si se envió el correo porque se perdió la conexión. Vuelve a intentarlo.')
        : tr('No pudimos enviar el correo en este momento. Vuelve a intentarlo más tarde.'), 'assertive');
    } finally {
      setPending(false);
    }
  };

  return (
    <div className={styles.actions}>
      <Button pending={pending} pendingLabel={tr('Enviando…')} onClick={() => void resend()}>{tr('Reenviar el correo')}</Button>
      {status && <p className={styles.meta}>{status}</p>}
    </div>
  );
}
