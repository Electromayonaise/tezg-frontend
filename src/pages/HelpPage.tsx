// /ayuda — support (FRONTEND_PLAN.md §8): the support contact the admin set (`orders.supportContact.get`), with the
// WhatsApp hand-off as an external link that says where it goes, and the text to copy beside it.
import { useProcedure } from '../api/query';
import { QueryView } from '../ui/patterns/QueryView';
import { PageHeading } from '../ui/primitives/PageHeading';
import styles from '../ui/patterns/page.module.css';

import { tr } from '../i18n/tr';
export default function HelpPage() {
  const contact = useProcedure('orders.supportContact.get', undefined);
  return (
    <section className={styles.narrow}>
      <PageHeading>{tr('Ayuda')}</PageHeading>
      <p>{tr('Si tienes un problema con un pedido, un intercambio o tu cuenta, escríbenos. Ten a mano el número de tu pedido si lo tienes.')}</p>
      <QueryView query={contact} what={tr('los datos de soporte')}>
        {(c) => (
          <div className={styles.card}>
            <p>{tr('Correo:')}{' '}<a href={`mailto:${c.email}`}>{c.email}</a></p>
            {c.whatsappE164 && (
              <p>{tr('WhatsApp:')}{' '}<a href={`https://wa.me/${c.whatsappE164.replace('+', '')}`} target="_blank" rel="noopener noreferrer">{tr('Abrir WhatsApp ({0})', c.whatsappE164)}</a></p>
            )}
          </div>
        )}
      </QueryView>
    </section>
  );
}
