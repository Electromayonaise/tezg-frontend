// /restablecer — the link of the password email (QA 2026-12, BL-32). Better Auth's link lands here with `?token=`, or
// with `?error=INVALID_TOKEN` once it has expired or been used. The new password follows the sign-up rule (at least
// 10 characters). On success the server closes every session of the account, this browser's included, so the page
// clears the cached session and sends the person to sign in with the new password.
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router';
import { z } from 'zod';
import { resetPassword } from '../api/auth';
import { isTransportError } from '../api/errors';
import { SESSION_KEY } from '../api/session';
import { tr } from '../i18n/tr';
import { Banner } from '../ui/patterns/Banner';
import { ErrorSummary } from '../ui/patterns/ErrorSummary';
import { Button } from '../ui/primitives/Button';
import { TextField } from '../ui/primitives/TextField';
import styles from './auth.module.css';
import { AuthFrame } from './AuthFrame';

const schema = z.object({
  password: z.string().min(10, tr('La contraseña debe tener al menos 10 caracteres.')).max(128, tr('La contraseña puede tener hasta 128 caracteres.')),
});
type Values = z.infer<typeof schema>;

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const client = useQueryClient();
  const [state, setState] = useState<'form' | 'done' | 'expired'>(token && !params.get('error') ? 'form' : 'expired');
  const [failure, setFailure] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitted, isSubmitting } } = useForm<Values>({
    resolver: zodResolver(schema),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: { password: '' },
  });

  const onSubmit = handleSubmit(async ({ password }) => {
    setFailure(null);
    try {
      const r = await resetPassword(token!, password);
      if (r.ok) {
        client.setQueryData(SESSION_KEY, null);
        await client.invalidateQueries({ queryKey: SESSION_KEY });
        setState('done');
      } else {
        setState('expired');
      }
    } catch (error) {
      setFailure(isTransportError(error) && error.failure === 'offline'
        ? tr('No sabemos si cambió tu contraseña porque se perdió la conexión. Prueba ingresar con la nueva; si no funciona, vuelve a intentarlo.')
        : tr('No pudimos cambiar tu contraseña en este momento. Vuelve a intentarlo más tarde.'));
    }
  });

  const summary = isSubmitted && errors.password?.message ? [{ fieldId: 'reset-password', message: errors.password.message }] : [];

  return (
    <AuthFrame title={tr('Elegir una contraseña nueva')} binder="full"
      intro={state === 'form' ? <p className={styles.intro}>{tr('Al cambiarla, cerramos las sesiones abiertas de tu cuenta en todos los dispositivos.')}</p> : null}>
      {state === 'done' ? (
        <Banner focusOnMount tone="done" action={<Link className="button-link primary" to="/ingresar">{tr('Ingresar')}</Link>}>
          <p>{tr('Tu contraseña cambió. Ingresa con la nueva.')}</p>
        </Banner>
      ) : state === 'expired' ? (
        <Banner focusOnMount tone="refusal" action={<Link className="button-link primary" to="/recuperar">{tr('Pedir otro enlace')}</Link>}>
          <p>{tr('Este enlace ya no sirve: venció o ya se usó. Pide uno nuevo; cada enlace sirve una sola vez durante una hora.')}</p>
        </Banner>
      ) : (
        <>
          <ErrorSummary items={summary} />
          {failure && <Banner key={failure} focusOnMount tone="refusal"><p>{failure}</p></Banner>}
          <form className={styles.form} onSubmit={onSubmit} noValidate aria-label={tr('Elegir una contraseña nueva')}>
            <TextField id="reset-password" label={tr('Contraseña nueva')} type="password" reveal hint={tr('Mínimo 10 caracteres.')} autoComplete="new-password" enterKeyHint="go" error={errors.password?.message} {...register('password')} />
            <Button type="submit" variant="primary" pending={isSubmitting} pendingLabel={tr('Guardando…')}>{tr('Cambiar la contraseña')}</Button>
          </form>
        </>
      )}
    </AuthFrame>
  );
}
