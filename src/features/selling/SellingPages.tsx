// Selling (FRONTEND_PLAN.md §8): /vender/perfil — 1.2 Seller profile step; /vender/nueva — 4.1 Create listing (a
// single or a bundle); /vender/publicaciones — 4.2 My listings (price, description, trades, stock, pause). An
// individual seller needs the profile step first; a business lists while its application is reviewed (unverified)
// and sells once approved and funded. Every refusal is the server's own explanation, above the button.
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { cardAlt, CONDITION_LABEL, setAndNumber, useCardEntry, type CatalogEntry } from '../../api/catalog';
import { cop } from '../../lib/format';
import type { Decision } from '../../api/errors';
import { useProcedure } from '../../api/query';
import { useViewer } from '../../api/session';
import { FxCheck } from '../../ui/fx/adapters';
import { Banner } from '../../ui/patterns/Banner';
import { EmptyState, Price, StateIndicator, type StateClass } from '../../ui/patterns/basics';
import { CardArt } from '../../ui/patterns/CardArt';
import { ErrorSummary } from '../../ui/patterns/ErrorSummary';
import { ExplainabilityBanner } from '../../ui/patterns/ExplainabilityBanner';
import { QueryView } from '../../ui/patterns/QueryView';
import { SearchField } from '../../ui/patterns/SearchField';
import { useAction, type FieldMap } from '../../ui/patterns/useAction';
import { Button } from '../../ui/primitives/Button';
import { Checkbox, Select, Textarea } from '../../ui/primitives/controls';
import { Pager, TabNav } from '../../ui/primitives/nav';
import { PageHeading } from '../../ui/primitives/PageHeading';
import { TextField } from '../../ui/primitives/TextField';
import styles from '../../ui/patterns/page.module.css';
import prim from '../../ui/primitives/primitives.module.css';
import { HiddenReasonBanner, type HideReason } from '../../ui/patterns/HiddenReason';

import { tr } from '../../i18n/tr';
const CITIES = [
  { value: 'Bogotá', lat: 4.6533, lng: -74.0836 }, { value: 'Medellín', lat: 6.2442, lng: -75.5812 }, { value: 'Cali', lat: 3.4516, lng: -76.532 },
  { value: 'Barranquilla', lat: 10.9685, lng: -74.7813 }, { value: 'Bucaramanga', lat: 7.1193, lng: -73.1227 }, { value: 'Cartagena', lat: 10.391, lng: -75.4794 },
];

export const SELL_TABS = [
  { to: '/vender/publicaciones', label: tr('Mis publicaciones') },
  { to: '/vender/nueva', label: tr('Nueva publicación') },
  { to: '/vender/escanear', label: tr('Escanear cartas') },
];

export function SellerProfileStepPage() {
  const viewer = useViewer();
  const kind = viewer.data?.sellerKind ?? null;
  if (kind === 'business') return (
    <section className={styles.narrow}>
      <PageHeading>{tr('Tu perfil de vendedor')}</PageHeading>
      <p>{tr('Tu cuenta vende como tienda. Una cuenta solo puede ser una de las dos, así que no necesita perfil de vendedor individual.')}</p>
      <div className={styles.actions}><Link className="button-link primary" to="/tienda/estado">{tr('Estado de la solicitud')}</Link></div>
    </section>
  );
  return kind === 'individual' ? <EditSellerProfile /> : <CompleteSellerProfile />;
}

/** 1.2: the first profile, which claims the individual track; then on to the first listing. */
function CompleteSellerProfile() {
  const navigate = useNavigate();
  const viewer = useViewer();
  const complete = useAction('access.completeIndividualProfile', { invalidates: ['auth', 'access.individualProfile'], success: tr('Completaste tu perfil de vendedor.'), what: tr('tu perfil'), fields: PROFILE_FIELDS });
  return (
    <section className={styles.narrow}>
      <PageHeading>{tr('Tu perfil de vendedor')}</PageHeading>
      <p>{tr('Antes de publicar como persona, cuéntales a los compradores cómo te llamas, cómo contactarte y dónde se pueden encontrar. Toma un minuto.')}</p>
      <SellerProfileForm action={complete} initial={{ name: viewer.data?.displayName ?? '', phone: '', city: 'Bogotá', point: null, consent: false }}
        onSave={async (input) => { if (await complete.run(input)) navigate('/vender/nueva'); }} />
    </section>
  );
}

/**
 * The saved profile, prefilled and editable (QA 2026-12, BL-53; backend decision log Impl-2 #77). Saving the form
 * consents again to showing the phone, so the box starts ticked: the seller already accepted it once.
 */
function EditSellerProfile() {
  const viewer = useViewer();
  const saved = useProcedure('access.individualProfile', {});
  const update = useAction('access.updateIndividualProfile', { invalidates: ['auth', 'access.individualProfile'], success: tr('Guardaste los cambios de tu perfil de vendedor.'), what: tr('tu perfil'), fields: PROFILE_FIELDS });
  return (
    <section className={styles.narrow}>
      <PageHeading>{tr('Tu perfil de vendedor')}</PageHeading>
      <p>{tr('Quien te compre o intercambie contigo ve tu nombre visible, tu celular y tu punto de encuentro. Los cambios aplican a tus publicaciones nuevas.')}</p>
      <QueryView query={saved} what={tr('tu perfil de vendedor')}>
        {({ profile }) => profile === null
          ? <Banner tone="notice" title={tr('No encontramos tu perfil de vendedor')}><p>{tr('Recarga la página; si sigue igual, escríbenos desde Ayuda.')}</p></Banner>
          : <SellerProfileForm key={profile.updatedAt} action={update} edit
              initial={{ name: profile.displayName, phone: localPhone(profile.contactPhoneE164), city: profile.defaultMeetingPoint.city, point: profile.defaultMeetingPoint, consent: true }}
              onSave={async (input) => { await update.run(input); }} />}
      </QueryView>
      <div className={styles.actions}>
        <Link className="button-link" to={`/perfil/${viewer.data?.userId ?? ''}`}>{tr('Ver mi perfil público y mis reseñas')}</Link>
      </div>
    </section>
  );
}

type ProfileInput = Parameters<ReturnType<typeof useAction<'access.updateIndividualProfile'>>['run']>[0];
type ProfileAction = Pick<ReturnType<typeof useAction<'access.updateIndividualProfile'>>, 'pending' | 'refusal' | 'failure' | 'issues' | 'summary' | 'fieldError'>;
interface ProfileDraft { name: string; phone: string; city: string; point: { lat: number; lng: number; city: string } | null; consent: boolean }

/** The profile's four fields, for the first profile and for an edit; the consent is checked here, the rest by the server. */
function SellerProfileForm({ action, initial, edit = false, onSave }: { action: ProfileAction; initial: ProfileDraft; edit?: boolean; onSave: (input: ProfileInput) => Promise<void> }) {
  const [name, setName] = useState(initial.name);
  const [phone, setPhone] = useState(initial.phone);
  const [city, setCity] = useState(initial.city);
  const [consent, setConsent] = useState(initial.consent);
  // Submitting without the consent used to do nothing at all (QA 2026-12, VEN-09): now the summary says why, links to
  // the box, and the box carries the same message.
  const [askedConsent, setAskedConsent] = useState(false);
  // A saved city the list no longer names (D-05 is open) stays choosable, at its saved point.
  const cities = initial.point && !CITIES.some((c) => c.value === initial.point!.city) ? [...CITIES, { value: initial.point.city, lat: initial.point.lat, lng: initial.point.lng }] : CITIES;
  const consentError = !consent && (askedConsent || action.issues.length > 0) ? tr('Debes aceptar para vender como persona.') : undefined;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!consent) {
      setAskedConsent(true);
      return;
    }
    const c = cities.find((x) => x.value === city)!;
    await onSave({ displayName: name.trim(), contactPhone: colombianPhone(phone), phoneSharingConsent: true, phoneSharingConsentVersion: 'phone-v1', defaultMeetingPoint: { lat: c.lat, lng: c.lng, city: c.value } });
  };
  return <>
    <ErrorSummary items={[
      ...action.summary.filter((i) => i.fieldId !== 'profile-consent'),
      ...(consentError ? [{ fieldId: 'profile-consent', message: `${tr('Consentimiento')}: ${consentError}` }] : []),
    ]} />
    <form className={styles.card} onSubmit={submit} aria-label={edit ? tr('Editar perfil de vendedor') : tr('Perfil de vendedor')}>
      <TextField id="profile-displayName" label={tr('Nombre visible')} hint={tr('Entre 2 y 40 caracteres')} value={name} onChange={(e) => setName(e.target.value)} error={action.fieldError('displayName')} />
      <TextField id="profile-contactPhone" label={tr('Celular de contacto')} hint={tr('Tu celular de 10 dígitos, con o sin +57. Ej.: 315 765 4321')} type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} error={action.fieldError('contactPhone')} />
      <Select id="profile-city" label={tr('Punto de encuentro habitual')} value={city} onChange={(e) => setCity(e.target.value)} options={cities.map((c) => ({ value: c.value, label: c.value }))} error={action.fieldError('defaultMeetingPoint')} />
      <Checkbox id="profile-consent" label={tr('Acepto que TEZG muestre mi celular a quien quiera comprarme o intercambiar conmigo.')} checked={consent} onChange={(e) => setConsent(e.target.checked)}
        error={consentError} />
      {action.refusal && <ExplainabilityBanner focusOnMount decision={action.refusal} />}
      {action.failure && <Banner focusOnMount tone="refusal"><p>{action.failure}</p></Banner>}
      <Button type="submit" variant="primary" pending={action.pending}>{edit ? tr('Guardar cambios') : tr('Guardar perfil')}</Button>
    </form>
  </>;
}

/** +573001234567 as a person reads it: 300 123 4567. */
export function localPhone(e164: string): string {
  const m = /^\+57(3\d{2})(\d{3})(\d{4})$/.exec(e164);
  return m ? `${m[1]} ${m[2]} ${m[3]}` : e164;
}

const PROFILE_FIELDS: FieldMap = {
  displayName: { id: 'profile-displayName', label: tr('Nombre visible') },
  contactPhone: { id: 'profile-contactPhone', label: tr('Celular de contacto') },
  defaultMeetingPoint: { id: 'profile-city', label: tr('Punto de encuentro habitual') },
  phoneSharingConsent: { id: 'profile-consent', label: tr('Consentimiento') },
};
const SINGLE_FIELDS: FieldMap = {
  itemRef: { id: 'sell-itemRef', label: tr('Carta o producto') },
  condition: { id: 'sell-condition', label: tr('Estado') },
  priceCop: { id: 'sell-priceCop', label: tr('Precio') },
  quantity: { id: 'sell-quantity', label: tr('Unidades') },
  description: { id: 'sell-description', label: tr('Descripción') },
};
const BUNDLE_FIELDS: FieldMap = {
  title: { id: 'bundle-title', label: tr('Nombre del lote') },
  components: { id: 'bundle-components', label: tr('Cartas del lote') },
  priceCop: { id: 'bundle-priceCop', label: tr('Precio del lote') },
  description: { id: 'bundle-description', label: tr('Descripción') },
};

/** A Colombian cell number as the backend's +573XXXXXXXXX: people type it with spaces, or without the +57 (QA VEN-05). */
export function colombianPhone(typed: string): string {
  const digits = typed.replace(/[^\d+]/g, '');
  if (/^3\d{9}$/.test(digits)) return `+57${digits}`;
  if (/^573\d{9}$/.test(digits)) return `+${digits}`;
  return digits;
}

export function CardPicker({ id, label, error, onPick, chosen }: { id?: string; label: string; error?: string | undefined; onPick: (c: CatalogEntry) => void; chosen: CatalogEntry | null }) {
  const [submitted, setSubmitted] = useState('');
  const results = useProcedure('catalog.browse', { filters: { nameQuery: submitted }, page: 1, pageSize: 8 }, { enabled: submitted.length > 0 });
  return (
    <div>
      {/* Not a <form>: the picker sits inside the listing forms (BL-52). */}
      <SearchField {...(id ? { id } : {})} label={label} error={error} onSearch={setSubmitted} />
      {results.data?.entries.length === 0 && <p className={styles.meta} role="status">{tr('No encontramos cartas con «{0}». Prueba con otra parte del nombre.', submitted)}</p>}
      {chosen && <p>{tr('Elegida:')}{' '}<strong>{chosen.name}</strong> · {setAndNumber(chosen)}</p>}
      {results.data && (
        <ul className={styles.rowList} aria-label={tr('Resultados')}>
          {results.data.entries.map((c) => (
            <li key={c.catalogEntryId} className={styles.rowItem}>
              <CardArt src={c.imageUrl} alt={cardAlt(c)} size="sm" />
              <span>{c.name} · {setAndNumber(c)}</span>
              <Button aria-pressed={chosen?.catalogEntryId === c.catalogEntryId} onClick={() => onPick(c)}>{chosen?.catalogEntryId === c.catalogEntryId ? tr('Elegida') : tr('Elegir')}</Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SingleForm() {
  const navigate = useNavigate();
  const viewer = useViewer();
  const individual = viewer.data?.sellerKind === 'individual';
  const [picked, setCard] = useState<CatalogEntry | null>(null);
  // «Véndela» on a card's page arrives with that card chosen, until another is picked (CAS-12).
  const [params] = useSearchParams();
  const preset = useCardEntry(params.get('carta'));
  const card = picked ?? preset.data?.entry ?? null;
  // The chosen card's reference price and cheapest listing, beside the price (QA 2026-12, BL-60: VEN-13).
  const detail = useCardEntry(card?.catalogEntryId);
  const reference = detail.data?.provenance.lastTransactionReference?.cop ?? null;
  const cheapest = detail.data?.listingPriceCop ?? null;
  const guide = [reference !== null ? tr('Referencia: {0}', cop(reference)) : null, cheapest !== null ? tr('La publicación más barata: {0}', cop(cheapest)) : null].filter(Boolean).join(' · ');
  const [triedWithoutCard, setTriedWithoutCard] = useState(false);
  const [condition, setCondition] = useState('NM');
  const [price, setPrice] = useState('');
  const [qty, setQty] = useState('1');
  const [description, setDescription] = useState('');
  const [trade, setTrade] = useState(false);
  const missingCard = triedWithoutCard && !card;
  const create = useAction('inventory.create', { invalidates: ['inventory.mine'], success: tr('Publicaste tu carta.'), what: tr('tu publicación'), fields: SINGLE_FIELDS });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    // Without a card the server is never asked: say so instead of doing nothing (BL-26).
    if (!card) { setTriedWithoutCard(true); return; }
    const out = await create.run({ itemRef: card.catalogEntryId, condition: (card.kind === 'sealedProduct' ? 'Sealed' : condition) as 'NM', priceCop: Number(price.replace(/\D/g, '')) || 0, quantity: Number(qty) || 1, location: null, description: description.trim(), openToTrade: individual && trade });
    if (out) navigate('/vender/publicaciones');
  };
  return (
    <form className={styles.card} onSubmit={submit} aria-label={tr('Publicar una carta')}>
      <CardPicker id="sell-itemRef" label={tr('Carta o producto')} chosen={card} onPick={setCard} error={missingCard ? tr('Busca y elige la carta que vas a publicar.') : create.fieldError('itemRef')} />
      <ErrorSummary items={[
        ...(missingCard ? [{ fieldId: 'sell-itemRef', message: tr('Busca y elige la carta que vas a publicar.') }] : []),
        ...create.summary,
      ]} />
      {card?.kind !== 'sealedProduct' && (
        <Select id="sell-condition" label={tr('Estado')} value={condition} onChange={(e) => setCondition(e.target.value)} options={['NM', 'LP', 'MP', 'HP', 'DMG'].map((c) => ({ value: c, label: CONDITION_LABEL[c]! }))} error={create.fieldError('condition')} />
      )}
      <TextField id="sell-priceCop" label={tr('Precio')} hint={guide ? `${guide}. ${tr('Entre $1.000 y $100.000.000, sin decimales')}` : tr('Entre $1.000 y $100.000.000, sin decimales')} inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} error={create.fieldError('priceCop')} />
      <TextField id="sell-quantity" label={tr('Unidades')} type="number" min={1} max={999} value={qty} onChange={(e) => setQty(e.target.value)} error={create.fieldError('quantity')} />
      <Textarea id="sell-description" label={tr('Descripción (opcional)')} maxLength={1000} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} error={create.fieldError('description')} />
      {individual && <Checkbox label={tr('Abierta a intercambios')} checked={trade} onChange={(e) => setTrade(e.target.checked)} />}
      <p className={styles.meta}>{tr('Se publica en tu punto de encuentro')}{individual ? tr(' del perfil') : tr(' de la tienda')}.</p>
      {create.refusal && <ExplainabilityBanner focusOnMount decision={create.refusal}
        action={create.refusal.reasonCode === 'IndividualSellerProfileIncomplete' ? <Link className="button-link" to="/vender/perfil">{tr('Completar perfil')}</Link> : undefined} />}
      {create.failure && <Banner focusOnMount tone="refusal"><p>{create.failure}</p></Banner>}
      <Button type="submit" variant="primary" pending={create.pending} pendingLabel={tr('Publicando…')}>{tr('Publicar')}</Button>
    </form>
  );
}

function BundleForm() {
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('');
  const [description, setDescription] = useState('');
  const [components, setComponents] = useState<{ card: CatalogEntry; condition: 'NM' | 'LP' | 'MP' | 'HP' | 'DMG'; perBundleQty: number; quantity: number; on: boolean }[]>([]);
  const create = useAction('inventory.createBundle', { invalidates: ['inventory.mine'], success: tr('Publicaste tu lote.'), what: tr('tu lote'), fields: BUNDLE_FIELDS });
  const chosen = components.filter((c) => c.on);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const out = await create.run({
      title: title.trim(), priceCop: Number(price.replace(/\D/g, '')) || 0, location: null, description: description.trim(),
      components: chosen.map((c) => ({ itemRef: c.card.catalogEntryId, condition: c.condition, perBundleQty: c.perBundleQty, quantity: c.quantity })),
    });
    if (out) navigate('/vender/publicaciones');
  };
  return (
    <form className={styles.card} onSubmit={submit} aria-label={tr('Publicar un lote')}>
      <ErrorSummary items={create.summary} />
      <TextField id="bundle-title" label={tr('Nombre del lote')} hint={tr('Hasta 120 caracteres')} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} error={create.fieldError('title')} />
      <CardPicker label={tr('Agregar carta al lote')} chosen={null} onPick={(card) => card.kind === 'card' && setComponents((cs) => cs.some((c) => c.card.catalogEntryId === card.catalogEntryId) ? cs : [...cs, { card, condition: 'NM', perBundleQty: 1, quantity: 1, on: true }])} />
      <fieldset id="bundle-components" tabIndex={-1} style={{ border: 0, padding: 0 }} aria-describedby={create.fieldError('components') ? 'bundle-components-error' : undefined}>
        <legend>{tr('Cartas del lote (al menos dos)')}</legend>
        {create.fieldError('components') && <p id="bundle-components-error" className={prim.fieldError}>{create.fieldError('components')}</p>}
        {components.length === 0 && <p className={styles.meta}>{tr('Busca y agrega cartas; los productos sellados no pueden ir en un lote.')}</p>}
        <ul className={styles.rowList}>
          {components.map((c, i) => (
            <li key={c.card.catalogEntryId} className={styles.rowItem}>
              <FxCheck checked={c.on} label={`${c.card.name} · ${setAndNumber(c.card)}`} onChange={(on) => setComponents((cs) => cs.map((x, j) => (j === i ? { ...x, on } : x)))} />
              <Select label={tr('Estado')} value={c.condition} onChange={(e) => setComponents((cs) => cs.map((x, j) => (j === i ? { ...x, condition: e.target.value as typeof c.condition } : x)))}
                options={['NM', 'LP', 'MP', 'HP', 'DMG'].map((v) => ({ value: v, label: v }))} />
              <Select label={tr('Por lote')} value={String(c.perBundleQty)} onChange={(e) => setComponents((cs) => cs.map((x, j) => (j === i ? { ...x, perBundleQty: Number(e.target.value) } : x)))}
                options={[1, 2, 3, 4].map((n) => ({ value: String(n), label: String(n) }))} />
              <TextField label={tr('Unidades en inventario')} type="number" min={1} max={999} value={String(c.quantity)} onChange={(e) => setComponents((cs) => cs.map((x, j) => (j === i ? { ...x, quantity: Number(e.target.value) || 1 } : x)))} />
            </li>
          ))}
        </ul>
      </fieldset>
      <TextField id="bundle-priceCop" label={tr('Precio del lote')} hint={tr('Entre $1.000 y $100.000.000')} inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} error={create.fieldError('priceCop')} />
      <Textarea id="bundle-description" label={tr('Descripción (opcional)')} maxLength={1000} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} error={create.fieldError('description')} />
      {create.refusal && <ExplainabilityBanner focusOnMount decision={create.refusal} />}
      <Button type="submit" variant="primary" pending={create.pending}>{tr('Publicar lote')}</Button>
    </form>
  );
}

export function CreateListingPage() {
  const [kind, setKind] = useState<'single' | 'bundle'>('single');
  return (
    <section>
      <PageHeading>{tr('Nueva publicación')}</PageHeading>
      <TabNav label={tr('Vender')} tabs={SELL_TABS} />
      <Select label={tr('¿Qué vas a publicar?')} value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}
        options={[{ value: 'single', label: tr('Una carta o producto') }, { value: 'bundle', label: tr('Un lote de varias cartas') }]} />
      {kind === 'single' ? <SingleForm /> : <BundleForm />}
    </section>
  );
}

const LISTING_STATE: Record<string, { cls: StateClass; label: string }> = {
  Active: { cls: 'confirmed', label: tr('Activa') },
  Unverified: { cls: 'pending', label: tr('Sin insignia de verificación · aún no se puede comprar') },
  Paused: { cls: 'inert', label: tr('Pausada hasta que recargues tu saldo') },
  Hidden: { cls: 'inert', label: tr('Oculta por moderación') },
  Withdrawn: { cls: 'inert', label: tr('Retirada por la solicitud rechazada') },
  Deactivated: { cls: 'inert', label: tr('Desactivada') },
};

type Mine = { listingId: string; catalogEntryId?: string | null; title: string; priceCop: number; availability: number; openToTrade: boolean; state: string; version?: number; kind: 'single' | 'bundle'; decision: Decision; hiddenReason?: HideReason | null };

/** The card's picture beside its row, so each listing is known at a glance (QA 2026-12, BL-60: LST-20). */
function ListingThumb({ catalogEntryId }: { catalogEntryId: string | null }) {
  const card = useCardEntry(catalogEntryId);
  if (!card.data) return null;
  return <CardArt src={card.data.entry.imageUrl} alt={cardAlt(card.data.entry)} size="xs" />;
}

function MyListing({ l, individual }: { l: Mine; individual: boolean }) {
  const [editing, setEditing] = useState(false);
  const [price, setPrice] = useState(String(l.priceCop));
  const [delta, setDelta] = useState('1');
  const inv = ['inventory.mine', 'inventory.get'];
  const update = useAction('inventory.update', { invalidates: inv, success: tr('Guardaste los cambios.'), what: tr('los cambios') });
  const restock = useAction('inventory.restock', { invalidates: inv, success: tr('Actualizaste las unidades.'), what: tr('las unidades') });
  const deactivate = useAction('inventory.deactivate', { invalidates: inv, success: tr('Desactivaste la publicación.'), what: tr('el cambio') });
  const reactivate = useAction('inventory.reactivate', { invalidates: inv, success: tr('Reactivaste la publicación.'), what: tr('el cambio') });
  const s = LISTING_STATE[l.state] ?? { cls: 'inert' as const, label: l.state };
  const actions = [update, restock, deactivate, reactivate];
  return (
    <li className={styles.rowItem}>
      <div className={styles.thumbRow}>
        <ListingThumb catalogEntryId={l.catalogEntryId ?? null} />
        <div>
        <h3><Link to={`/publicacion/${l.listingId}`}>{l.title}</Link></h3>
        <p><Price value={l.priceCop} size="sm" /> {' '}{l.availability === 1 ? tr('· 1 disponible') : tr('· {0} disponibles', l.availability)}{l.openToTrade ? tr(' · acepta intercambio') : ''}</p>
        <StateIndicator state={l.availability === 0 && l.state === 'Active' ? 'inert' : s.cls}>{l.availability === 0 && l.state === 'Active' ? tr('Agotada') : s.label}</StateIndicator>
        </div>
      </div>
      <div className={styles.actions}>
        {/* Each button names its listing: a reader otherwise hears «Editar, Desactivar» once per row (QA 2026-12, TEC-06). */}
        <Button aria-expanded={editing} aria-label={editing ? tr('Cerrar «{0}»', l.title) : tr('Editar «{0}»', l.title)} onClick={() => setEditing((v) => !v)}>{editing ? tr('Cerrar') : tr('Editar')}</Button>
        {l.state === 'Deactivated'
          ? <Button pending={reactivate.pending} aria-label={tr('Reactivar «{0}»', l.title)} onClick={() => void reactivate.run({ listingId: l.listingId })}>{tr('Reactivar')}</Button>
          : <Button pending={deactivate.pending} aria-label={tr('Desactivar «{0}»', l.title)} onClick={() => void deactivate.run({ listingId: l.listingId })}>{tr('Desactivar')}</Button>}
      </div>
      {editing && (
        <div className={styles.card} style={{ width: '100%' }}>
          <form className={styles.filters} onSubmit={(e) => { e.preventDefault(); if (l.version !== undefined) void update.run({ listingId: l.listingId, expectedVersion: l.version, changes: { priceCop: Number(price.replace(/\D/g, '')) || 0 } }); }}>
            <TextField label={tr('Precio')} inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} />
            <Button type="submit" pending={update.pending}>{tr('Guardar precio')}</Button>
          </form>
          {individual && l.kind === 'single' && l.version !== undefined && (
            <Button onClick={() => void update.run({ listingId: l.listingId, expectedVersion: l.version!, changes: { openToTrade: !l.openToTrade } })}>
              {l.openToTrade ? tr('Cerrar a intercambios') : tr('Abrir a intercambios')}
            </Button>
          )}
          <form className={styles.filters} onSubmit={(e) => { e.preventDefault(); void restock.run({ listingId: l.listingId, delta: Number(delta) || 0 }); }}>
            <TextField label={tr('Sumar o restar unidades')} hint={tr('Ej.: 2 para sumar, -1 para restar')} inputMode="numeric" value={delta} onChange={(e) => setDelta(e.target.value)} />
            <Button type="submit" pending={restock.pending}>{tr('Actualizar unidades')}</Button>
          </form>
        </div>
      )}
      {actions.map((a, i) => a.refusal ? <ExplainabilityBanner key={i} focusOnMount decision={a.refusal} /> : null)}
      {/* A hidden listing names the moderator's reason and where to ask (QA 2026-12, BL-54: LST-02). */}
      {l.state === 'Hidden' ? <HiddenReasonBanner reason={l.hiddenReason} /> : l.state !== 'Active' && <ExplainabilityBanner decision={l.decision} />}
    </li>
  );
}

export function MyListingsPage() {
  const viewer = useViewer();
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const mine = useProcedure('inventory.mine', { cursor: cursors[cursors.length - 1] ?? null }, { placeholderData: (p) => p });
  return (
    <section>
      <PageHeading>{tr('Mis publicaciones')}</PageHeading>
      <TabNav label={tr('Vender')} tabs={SELL_TABS} />
      <QueryView query={mine} what={tr('tus publicaciones')}>
        {(data) => data.items.length === 0 ? (
          <EmptyState action={<Link className="button-link primary" to="/vender/nueva">{tr('Publicar una carta')}</Link>}>{tr('Aún no tienes publicaciones.')}</EmptyState>
        ) : (
          <>
            <ul className={styles.rowList} aria-label={tr('Tus publicaciones')}>
              {data.items.map((l) => <MyListing key={l.listingId} l={l} individual={viewer.data?.sellerKind === 'individual'} />)}
            </ul>
            <Pager hasPrevious={cursors.length > 1} hasNext={data.nextCursor !== null} onPrevious={() => setCursors((c) => c.slice(0, -1))} onNext={() => setCursors((c) => [...c, data.nextCursor])} />
          </>
        )}
      </QueryView>
    </section>
  );
}
