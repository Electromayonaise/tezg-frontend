// `/ingresar`: sign in with email and password through Better Auth (FRONTEND_PLAN.md §8 → Public).
//   - Validation runs on submit, then live per field (EXPERIENCE.md → Forms): React Hook Form's
//     `onSubmit` mode with `reValidateMode: 'onChange'`.
//   - A wrong password or the throttle is one banner above the button, announced assertively, with focus
//     moved to it; the typed values stay.
//   - `?siguiente=` brings the person back to the page that sent them, through the allow-list of
//     lib/return-path.ts.
//   - «¿Olvidaste tu contraseña?» under the password leads to /recuperar (QA 2026-12, BL-32).
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { z } from 'zod';
import { isTransportError } from '../api/errors';
import { useSignIn, useViewer } from '../api/session';
import { t } from '../i18n/es-CO';
import { tr } from '../i18n/tr';
import { hora } from '../lib/format';
import { RETURN_PARAM, returnPath } from '../lib/return-path';
import { Banner } from '../ui/patterns/Banner';
import { ErrorSummary } from '../ui/patterns/ErrorSummary';
import { Button } from '../ui/primitives/Button';
import { useAnnouncer } from '../ui/primitives/LiveRegion';
import { TextField } from '../ui/primitives/TextField';
import styles from './auth.module.css';
import { AuthFrame } from './AuthFrame';

const schema = z.object({
  email: z.string().trim().min(1, t.form.required(t.signIn.emailField)),
  password: z.string().min(1, t.form.required(t.signIn.passwordField)),
});

type Values = z.infer<typeof schema>;

export default function SignInPage() {
  const [params] = useSearchParams();
  const next = returnPath(params.get(RETURN_PARAM), window.location.origin);
  const cameFromDeepLink = params.has(RETURN_PARAM);
  const viewer = useViewer();
  const navigate = useNavigate();
  const signIn = useSignIn();
  const { announce } = useAnnouncer();
  const bannerRef = useRef<HTMLDivElement>(null);
  // Each refusal is a new object, so the same message twice still moves focus to the banner again.
  const [refusal, setRefusal] = useState<{ message: string } | null>(null);

  useEffect(() => {
    if (refusal) bannerRef.current?.focus();
  }, [refusal]);

  const { register, handleSubmit, formState: { errors, isSubmitted } } = useForm<Values>({
    resolver: zodResolver(schema),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: { email: '', password: '' },
  });

  if (viewer.data) return <Navigate replace to={next} />;

  const refuse = (message: string) => {
    setRefusal({ message });
    announce(message, 'assertive');
  };

  const onSubmit = handleSubmit(async ({ email, password }) => {
    setRefusal(null);
    try {
      const result = await signIn.mutateAsync({ email, password });
      if (result.ok) {
        // The account speaks another language: load the next page fresh so every text is built in it.
        if ('reload' in result && result.reload) globalThis.location.replace(next);
        else navigate(next, { replace: true });
      } else if (result.reason === 'throttled') {
        refuse(t.signIn.throttled(result.retryAt ? hora(result.retryAt) : null));
      } else {
        refuse(t.signIn.wrongCredentials);
      }
    } catch (error) {
      refuse(isTransportError(error) && error.failure === 'offline' ? t.signIn.lostConnection : t.signIn.serverError);
    }
  });

  const summary = isSubmitted
    ? (['email', 'password'] as const).flatMap((field) => {
        const message = errors[field]?.message;
        return message ? [{ fieldId: `signin-${field}`, message }] : [];
      })
    : [];

  return (
    <AuthFrame title={t.signIn.title} binder="full"
      intro={<p className={styles.intro}>{cameFromDeepLink ? t.signIn.returnNotice : t.signIn.lead}</p>}>
      <ErrorSummary items={summary} />
      <form className={styles.form} onSubmit={onSubmit} noValidate aria-label={t.signIn.title}>
        <TextField
          id="signin-email"
          label={t.signIn.email}
          type="email"
          autoComplete="email"
          inputMode="email"
          enterKeyHint="next"
          error={errors.email?.message}
          {...register('email')}
        />
        <TextField
          id="signin-password"
          label={t.signIn.password}
          type="password"
          reveal
          autoComplete="current-password"
          enterKeyHint="go"
          error={errors.password?.message}
          {...register('password')}
        />
        <p className={styles.forgot}><Link to="/recuperar">{tr('¿Olvidaste tu contraseña?')}</Link></p>
        {refusal && <Banner ref={bannerRef} tone="refusal"><p>{refusal.message}</p></Banner>}
        <Button type="submit" variant="primary" pending={signIn.isPending} pendingLabel={t.signIn.pending}>{t.signIn.submit}</Button>
      </form>
      <p className={styles.after}>{t.signIn.noAccount} <Link to="/registrarse">{t.signIn.createOne}</Link>.</p>
    </AuthFrame>
  );
}
