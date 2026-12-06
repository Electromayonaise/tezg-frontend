// The tabs of the Actividad root (EXPERIENCE.md → Information Architecture): Pedidos · Intercambios · Mensajes ·
// Sugerencias. The unread messages and pending prompts show as counts, the only notification surface (no push).
import { useProcedure } from '../../api/query';
import { TabNav } from '../primitives/nav';

import { tr } from '../../i18n/tr';
export function ActivityNav() {
  const inbox = useProcedure('messaging.inbox', { cursor: null }, { staleTime: 30_000 });
  const prompts = useProcedure('collections.prompts.list', { status: 'Pending' }, { staleTime: 30_000 });
  const unread = inbox.data?.rows.filter((r) => !r.muted).reduce((n, r) => n + r.unread, 0) ?? 0;
  return (
    <TabNav label={tr('Actividad')} tabs={[
      { to: '/actividad/pedidos', label: tr('Pedidos') },
      { to: '/actividad/intercambios', label: tr('Intercambios') },
      { to: '/mensajes', label: tr('Mensajes'), count: unread },
      { to: '/actividad/sugerencias', label: tr('Sugerencias'), count: prompts.data?.prompts.length ?? 0 },
    ]} />
  );
}
