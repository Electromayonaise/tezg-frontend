// /registrarse — create an account (FRONTEND_PLAN.md §8 → Public). Name, email, a password of at least 10 characters
// and the privacy consent, never pre-checked (Ley 1581). Validation on submit, then live per field. On success the
// server sends a verification link; until the email is confirmed, the account can browse and collect but not buy.
// «Reenviar el correo» sends it again (QA 2026-12, BL-33).
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';
import { signUp } from '../api/auth';
import { hora } from '../lib/format';
import { Banner } from '../ui/patterns/Banner';
import { ErrorSummary } from '../ui/patterns/ErrorSummary';
import { Button } from '../ui/primitives/Button';
import { Checkbox } from '../ui/primitives/controls';
import { TextField } from '../ui/primitives/TextField';
import { ResendVerification } from './ResendVerification';
import { VisuallyHidden } from '../ui/primitives/VisuallyHidden';
import styles from './auth.module.css';
import { AuthFrame } from './AuthFrame';

import { tr } from '../i18n/tr';
const schema = z.object({
  name: z.string().trim().min(2, tr('Escribe tu nombre (al menos 2 letras).')).max(40, tr('Tu nombre puede tener hasta 40 caracteres.')),
  email: z.string().trim().email(tr('Escribe un correo válido, como nombre@correo.com.')),
  password: z.string().min(10, tr('La contraseña debe tener al menos 10 caracteres.')),
  consent: z.literal(true, { error: tr('Para crear tu cuenta debes aceptar el aviso de privacidad.') }),
});
type Values = { name: string; email: string; password: string; consent: boolean };

export default function SignUpPage() {
  const [result, setResult] = useState<{ tone: 'done' | 'refusal'; text: string } | null>(null);
  const { register, handleSubmit, setError, formState: { errors, isSubmitted, isSubmitting }, getValues } = useForm<Values>({
    resolver: zodResolver(schema) as never,
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: { name: '', email: '', password: '', consent: false },
  });

  const onSubmit = handleSubmit(async ({ name, email, password }) => {
    setResult(null);
    try {
      const r = await signUp({ name: name.trim(), email: email.trim(), password });
      if (r.ok) setResult({ tone: 'done', text: tr('Te enviamos un enlace a {0} para confirmar tu correo. Mientras tanto ya puedes explorar y armar tu colección.', email.trim()) });
      else if (r.reason === 'exists') setResult({ tone: 'refusal', text: tr('Ya existe una cuenta con ese correo. Ingresa con tu contraseña.') });
      else if (r.reason === 'throttled') setResult({ tone: 'refusal', text: tr('Hubo demasiados registros seguidos desde tu conexión. Podrás intentarlo de nuevo{0}.', r.retryAt ? tr(' a las {0}', hora(r.retryAt)) : tr(' en unos minutos')) });
      else if (r.reason === 'invalid') r.issues.forEach((i) => setError(i.field === 'consentAccepted' ? 'consent' : (i.field as keyof Values), { message: i.issue }));
      else setResult({ tone: 'refusal', text: tr('No pudimos crear tu cuenta porque el envío de correos no está disponible en este momento. Vuelve a intentarlo más tarde.') });
    } catch {
      setResult({ tone: 'refusal', text: tr('No sabemos si se creó tu cuenta porque se perdió la conexión. Revisa tu correo o vuelve a intentarlo.') });
    }
  });

  const summary = isSubmitted
    ? (['name', 'email', 'password', 'consent'] as const).flatMap((f) => (errors[f]?.message ? [{ fieldId: `signup-${f}`, message: errors[f]!.message! }] : []))
    : [];

  return (
    <AuthFrame title={tr('Crear cuenta')} binder="start"
      intro={<p className={styles.intro}>{tr('Guarda tus cartas con su valor en pesos, compra a tiendas verificadas e intercambia con otros coleccionistas.')}</p>}>
        <ErrorSummary items={summary} />
        {result ? (
          // The form goes away on success, so focus moves to the result instead of falling to <body> (QA AUTH-03).
          <Banner key={result.text} focusOnMount tone={result.tone}><p>{result.text}</p></Banner>
        ) : null}
        {result?.tone !== 'done' && (
          <form className={styles.form} onSubmit={onSubmit} noValidate aria-label={tr('Crear cuenta')}>
            <TextField id="signup-name" label={tr('Tu nombre')} hint={tr('Así te verán otros coleccionistas.')} autoComplete="name" enterKeyHint="next" error={errors.name?.message} {...register('name')} />
            <TextField id="signup-email" label={tr('Correo electrónico')} type="email" autoComplete="email" inputMode="email" enterKeyHint="next" error={errors.email?.message} {...register('email')} />
            <TextField id="signup-password" label={tr('Contraseña')} type="password" reveal hint={tr('Mínimo 10 caracteres.')} autoComplete="new-password" enterKeyHint="next" error={errors.password?.message} {...register('password')} />
            <Checkbox id="signup-consent" label={<>{tr('Acepto el')}{' '}<Link to="/privacidad" target="_blank" rel="noopener">{tr('aviso de privacidad')}<VisuallyHidden> {' '}{tr('(se abre en una pestaña nueva)')}</VisuallyHidden></Link> {' '}{tr('de TEZG y el tratamiento de mis datos según la Ley 1581 de 2012.')}</>} error={errors.consent?.message} {...register('consent')} />
            <Button type="submit" variant="primary" pending={isSubmitting} pendingLabel={tr('Creando cuenta…')}>{tr('Crear cuenta')}</Button>
          </form>
        )}
        {result?.tone === 'done'
          ? <>
              <p className={styles.after}>{tr('¿No llegó? Revisa la carpeta de spam. El correo es {0}.', getValues('email'))}</p>
              <ResendVerification email={getValues('email').trim()} />
            </>
          : <p className={styles.after}>{tr('¿Ya tienes cuenta?')}{' '}<Link to="/ingresar">{tr('Ingresa')}</Link>.</p>}
    </AuthFrame>
  );
}
