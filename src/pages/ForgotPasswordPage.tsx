// /recuperar — ask for a link to choose a new password (QA 2026-12, BL-32). The server answers the same for every
// email, so whether an account exists never shows (anti-enumeration, D-06): the page says the link is on its way
// "if there is an account". The link works once, for an hour, and opens /restablecer. The server caps these requests
// at 3 an hour per address and 10 per connection (backend decision log Impl-2 #77).
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';
import { requestPasswordReset } from '../api/auth';
import { isTransportError } from '../api/errors';
import { tr } from '../i18n/tr';
import { hora } from '../lib/format';
import { Banner } from '../ui/patterns/Banner';
import { ErrorSummary } from '../ui/patterns/ErrorSummary';
import { Button } from '../ui/primitives/Button';
import { TextField } from '../ui/primitives/TextField';
import styles from './auth.module.css';
import { AuthFrame } from './AuthFrame';

const schema = z.object({
  email: z.string().trim().email(tr('Escribe un correo válido, como nombre@correo.com.')),
});
type Values = z.infer<typeof schema>;

export default function ForgotPasswordPage() {
  const [result, setResult] = useState<{ tone: 'done' | 'refusal'; text: string } | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitted, isSubmitting } } = useForm<Values>({
    resolver: zodResolver(schema),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: { email: '' },
  });

  const onSubmit = handleSubmit(async ({ email }) => {
    setResult(null);
    try {
      const r = await requestPasswordReset(email.trim());
      if (r.ok) setResult({ tone: 'done', text: tr('Si hay una cuenta con {0}, te enviamos un enlace para cambiar la contraseña. Sirve una sola vez durante una hora; si no lo ves, revisa la carpeta de spam.', email.trim()) });
      else setResult({ tone: 'refusal', text: tr('Ya pediste varios enlaces seguidos. Podrás pedir otro{0}.', r.retryAt ? tr(' a las {0}', hora(r.retryAt)) : tr(' en unos minutos')) });
    } catch (error) {
      setResult({ tone: 'refusal', text: isTransportError(error) && error.failure === 'offline'
        ? tr('No sabemos si se envió el enlace porque se perdió la conexión. Vuelve a intentarlo.')
        : tr('No pudimos enviar el enlace en este momento. Vuelve a intentarlo más tarde.') });
    }
  });

  const summary = isSubmitted && errors.email?.message ? [{ fieldId: 'forgot-email', message: errors.email.message }] : [];

  return (
    <AuthFrame title={tr('Cambiar la contraseña')} binder="full"
      intro={<p className={styles.intro}>{tr('Escribe el correo de tu cuenta y te enviaremos un enlace para elegir una contraseña nueva.')}</p>}>
      <ErrorSummary items={summary} />
      {result ? <Banner key={result.text} focusOnMount tone={result.tone}><p>{result.text}</p></Banner> : null}
      {result?.tone !== 'done' && (
        <form className={styles.form} onSubmit={onSubmit} noValidate aria-label={tr('Cambiar la contraseña')}>
          <TextField id="forgot-email" label={tr('Correo electrónico')} type="email" autoComplete="email" inputMode="email" enterKeyHint="send" error={errors.email?.message} {...register('email')} />
          <Button type="submit" variant="primary" pending={isSubmitting} pendingLabel={tr('Enviando…')}>{tr('Enviar el enlace')}</Button>
        </form>
      )}
      <p className={styles.after}>{tr('¿La recordaste?')}{' '}<Link to="/ingresar">{tr('Ingresa')}</Link>.</p>
    </AuthFrame>
  );
}
