// /perfil/:userId — 11.2 Seller profile (FRONTEND_PLAN.md §8): the public rating and reviews of a seller, without
// hidden reviews, 10 to a page, and "Escribir una reseña" for a signed-in visitor. A business shows the verified
// seal (CircularText, in mint).
import { Link, useParams } from 'react-router';
import { useProcedure } from '../../api/query';
import { useViewer } from '../../api/session';
import { mes } from '../../lib/format';
import { useUrlState } from '../../lib/url-state';
import { FxSeal } from '../../ui/fx/adapters';
import { EmptyState } from '../../ui/patterns/basics';
import { QueryView } from '../../ui/patterns/QueryView';
import { RatingSummary, ReviewCard } from '../../ui/patterns/Rating';
import { SellerKindTag } from '../../ui/patterns/SellerBadge';
import { Pager } from '../../ui/primitives/nav';
import { PageHeading } from '../../ui/primitives/PageHeading';
import styles from '../../ui/patterns/page.module.css';

import { tr } from '../../i18n/tr';
/** The call to review fits the visitor (QA REV-09, DSC-10, ADP-11): sign in first, edit the one you wrote, write one
 *  when eligible, or a grey line with the server's reason instead of a button that leads to a refusal. Admins and
 *  the seller themself see none. */
function ReviewCall({ userId }: { userId: string }) {
  const viewer = useViewer();
  const v = viewer.data;
  const asks = Boolean(v && !v.isAdmin && v.userId !== userId);
  const eligibility = useProcedure('reputation.eligibility', { targetUserId: userId }, { enabled: asks });
  if (viewer.isPending) return null;
  if (!v) return <p><Link className="button-link" to={`/ingresar?siguiente=${encodeURIComponent(`/resenas/${userId}`)}`}>{tr('Ingresa para reseñar')}</Link></p>;
  if (!asks || !eligibility.data) return null;
  const el = eligibility.data;
  if (el.existingReview) return <p><Link className="button-link" to={`/resenas/${userId}`}>{tr('Editar tu reseña')}</Link></p>;
  if (el.eligible) return <p><Link className="button-link" to={`/resenas/${userId}`}>{tr('Escribir una reseña')}</Link></p>;
  return <p className={styles.meta}>{el.decision.humanMessage}</p>;
}

export default function SellerProfilePage() {
  const { userId = '' } = useParams();
  const { page, setPage } = useUrlState();
  const profile = useProcedure('reputation.profile', { userId, page }, { placeholderData: (previous) => previous });
  return (
    <QueryView query={profile} what={tr('este perfil')} notAvailable={{ message: tr('No encontramos este vendedor.') }}>
      {(p) => (
        <section className={styles.narrow}>
          <div className={styles.actions}>
            {/* The seal is the verified shop's own mark (QA 2026-12, BL-86: REV-04); a shop not yet verified says so in its tag. */}
            {p.seller.kind === 'business' && p.seller.verified && <FxSeal text={tr('TIENDA*EN*TEZG*')} label={tr('Tienda verificada')} />}
            <div>
              <PageHeading>{p.seller.displayName ?? tr('Vendedor')}</PageHeading>
              <p className={styles.meta}>
                <SellerKindTag kind={p.seller.kind === 'business' ? 'business' : 'individual'} verified={p.seller.verified ?? false} />
                {p.seller.memberSince && <> {tr('En TEZG desde {0}', mes(p.seller.memberSince))}</>}
              </p>
            </div>
          </div>
          <RatingSummary averageTenths={p.aggregate.averageTenths} count={p.aggregate.count} />
          <ReviewCall userId={userId} />
          <h2>{tr('Reseñas')}</h2>
          {p.reviews.length === 0 ? <EmptyState>{tr('Todavía no hay reseñas visibles.')}</EmptyState> : p.reviews.map((r) => <ReviewCard key={r.reviewId} {...r} />)}
          <Pager hasPrevious={page > 1} hasNext={p.hasMore} onPrevious={() => setPage(page - 1)} onNext={() => setPage(page + 1)} status={tr('Página {0}', page)} />
        </section>
      )}
    </QueryView>
  );
}
