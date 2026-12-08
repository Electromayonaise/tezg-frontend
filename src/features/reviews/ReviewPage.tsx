// /resenas/:targetId — 11.1 Review (FRONTEND_PLAN.md §8): write or edit your one review of a seller. A shop can be
// reviewed only after a closed purchase from it; the eligibility read says so before you type.
import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { useProcedure } from '../../api/query';
import { FxRating } from '../../ui/fx/adapters';
import { Banner } from '../../ui/patterns/Banner';
import { ExplainabilityBanner } from '../../ui/patterns/ExplainabilityBanner';
import { QueryView } from '../../ui/patterns/QueryView';
import { useAction } from '../../ui/patterns/useAction';
import { Button } from '../../ui/primitives/Button';
import { Textarea } from '../../ui/primitives/controls';
import { PageHeading } from '../../ui/primitives/PageHeading';
import styles from '../../ui/patterns/page.module.css';

import { tr } from '../../i18n/tr';
export default function ReviewPage() {
  const { targetId = '' } = useParams();
  const eligibility = useProcedure('reputation.eligibility', { targetUserId: targetId });
  const profile = useProcedure('reputation.profile', { userId: targetId, page: 1 });
  const existing = eligibility.data?.existingReview ?? null;
  const name = profile.data?.seller.displayName ?? tr('este vendedor');
  const write = useAction('reputation.write', { invalidates: ['reputation.profile', 'reputation.eligibility'], success: tr('Publicaste tu reseña de {0}.', name), what: tr('tu reseña') });
  const edit = useAction('reputation.edit', { invalidates: ['reputation.profile', 'reputation.eligibility'], success: tr('Guardaste los cambios de tu reseña.'), what: tr('tu reseña') });
  const action = existing ? edit : write;
  const [done, setDone] = useState(false);

  const submit = async (rating: number, text: string) => {
    const r = rating as 1 | 2 | 3 | 4 | 5;
    const ok = existing ? await edit.run({ reviewId: existing.reviewId, rating: r, text: text.trim() }) : await write.run({ targetUserId: targetId, rating: r, text: text.trim() });
    if (ok) setDone(true);
  };

  return (
    <section className={styles.narrow}>
      <PageHeading>{existing ? tr('Editar reseña') : tr('Escribir reseña')}</PageHeading>
      <p>{tr('Sobre')}{' '}<Link to={`/perfil/${targetId}`}>{name}</Link></p>
      <QueryView query={eligibility} what={tr('si puedes reseñar')} notAvailable={{ message: tr('No encontramos este vendedor.') }}>
        {(el) => done ? (
          <Banner tone="done" action={<Link className="button-link" to={`/perfil/${targetId}`}>{tr('Ver el perfil')}</Link>}><p>{tr('Tu reseña quedó publicada.')}</p></Banner>
        ) : !el.eligible && !existing ? (
          // The server's own reason ("cuando confirmes que recibiste tu pedido"), with a way out (QA REV-10).
          <ExplainabilityBanner decision={el.decision} title={tr('Aún no puedes reseñar a {0}', name)}
            action={<Link className="button-link" to={`/perfil/${targetId}`}>{tr('Volver al perfil')}</Link>} />
        ) : (
          <ReviewForm key={existing?.reviewId ?? 'new'} initialRating={existing?.rating ?? 0} initialText={existing?.text ?? ''} hidden={existing?.hidden ?? false}
            editing={Boolean(existing)} action={action} onSubmit={submit} />
        )}
      </QueryView>
    </section>
  );
}

type ReviewAction = ReturnType<typeof useAction<'reputation.write'>> | ReturnType<typeof useAction<'reputation.edit'>>;

/** The form, mounted with the existing review's values (keyed on it), so nothing is copied into state by an effect. */
function ReviewForm({ initialRating, initialText, hidden, editing, action, onSubmit }: { initialRating: number; initialText: string; hidden: boolean; editing: boolean; action: ReviewAction; onSubmit: (rating: number, text: string) => Promise<void> }) {
  const [rating, setRating] = useState(initialRating);
  const [text, setText] = useState(initialText);
  const [ratingError, setRatingError] = useState<string | undefined>(undefined);
  const send = (e: FormEvent) => {
    e.preventDefault();
    if (rating < 1) { setRatingError(tr('Elige una calificación de 1 a 5 estrellas.')); document.getElementById('review-rating')?.focus(); return; }
    void onSubmit(rating, text);
  };
  return (
    <form className={styles.card} onSubmit={send} noValidate aria-label={tr('Tu reseña')}>
      {hidden && <Banner tone="inert"><p>{tr('TEZG ocultó tu reseña por moderación; los demás no la ven.')}</p></Banner>}
      <FxRating id="review-rating" label={tr('Calificación')} value={rating} error={ratingError} onChange={(v) => { setRating(v); setRatingError(undefined); }} />
      <Textarea label={tr('Tu reseña (opcional)')} hint={tr('Cuenta cómo te fue: la entrega, el estado de la carta, la comunicación.')} maxLength={1000} rows={5} value={text} onChange={(e) => setText(e.target.value)} />
      {action.refusal && <ExplainabilityBanner focusOnMount decision={action.refusal} />}
      {action.failure && <Banner focusOnMount tone="refusal"><p>{action.failure}</p></Banner>}
      <Button type="submit" variant="primary" pending={action.pending}>{editing ? tr('Guardar cambios') : tr('Publicar reseña')}</Button>
    </form>
  );
}
