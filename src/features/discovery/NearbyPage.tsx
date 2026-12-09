// /cerca — 3.1 Nearby (FRONTEND_PLAN.md §8): listings ranked by distance from a city or the person's own location,
// with filters for distance, condition, price and purchasable-only, all in the URL. The header is the Topography
// background standing in for map tiles the product does not have; "searching" shows GridScan.
// QA 2026-12, BL-43: the chosen city is remembered on this device, and until one is chosen the page says it is showing
// Bogotá for now; the location request is announced (role="status"); the empty state offers «Ampliar» only below the
// 300 km maximum, then «Quitar filtros» or, with nothing to remove, «Publica la tuya».
import { useState } from 'react';
import { Link } from 'react-router';
import { isRefusal } from '../../api/errors';
import { useProcedure } from '../../api/query';
import { useUrlState } from '../../lib/url-state';
import { Background } from '../../ui/fx/Background';
import { EmptyState, Meta } from '../../ui/patterns/basics';
import { ExplainabilityBanner } from '../../ui/patterns/ExplainabilityBanner';
import { ListingList } from '../../ui/patterns/ListingRow';
import { QueryView } from '../../ui/patterns/QueryView';
import { Button } from '../../ui/primitives/Button';
import { Checkbox, Select } from '../../ui/primitives/controls';
import { Pager } from '../../ui/primitives/nav';
import { PageHeading } from '../../ui/primitives/PageHeading';
import { TextField } from '../../ui/primitives/TextField';
import styles from '../../ui/patterns/page.module.css';

import { tr } from '../../i18n/tr';
export const CITIES = {
  bogota: { label: 'Bogotá', lat: 4.6533, lng: -74.0836 },
  medellin: { label: 'Medellín', lat: 6.2442, lng: -75.5812 },
  cali: { label: 'Cali', lat: 3.4516, lng: -76.532 },
  barranquilla: { label: 'Barranquilla', lat: 10.9685, lng: -74.7813 },
  bucaramanga: { label: 'Bucaramanga', lat: 7.1193, lng: -73.1227 },
  cartagena: { label: 'Cartagena', lat: 10.391, lng: -75.4794 },
} as const;
type CityKey = keyof typeof CITIES;

const CITY_KEY = 'tezg.cerca.ciudad';
function storedCity(): CityKey | null {
  try { const v = globalThis.localStorage?.getItem(CITY_KEY); return v && v in CITIES ? v as CityKey : null; } catch { return null; }
}
function rememberCity(value: string) {
  try { if (value in CITIES) globalThis.localStorage?.setItem(CITY_KEY, value); } catch { /* private mode: the URL still carries it */ }
}
const MAX_RADIUS = 300;

const RADII = ['5', '10', '25', '50', '100', '300'];
const CONDITIONS = [['NM', 'NM'], ['LP', 'LP'], ['MP', 'MP'], ['HP', 'HP'], ['DMG', 'DMG'], ['Sealed', tr('Sellado')]] as const;

export default function NearbyPage() {
  const { get, set, page, setPage } = useUrlState();
  const remembered = storedCity();
  const asked = get('ciudad');
  const city: CityKey = asked in CITIES ? asked as CityKey : remembered ?? 'bogota';
  const chosen = Boolean(asked || get('lat') || remembered);
  const lat = Number(get('lat')) || CITIES[city].lat;
  const lng = Number(get('lng')) || CITIES[city].lng;
  const radiusKm = Number(get('radio', '25'));
  const conditions = get('estado').split(',').filter(Boolean);
  const maxPrice = Number(get('max')) || undefined;
  const purchasableOnly = get('comprables') === '1';
  const tradeOnly = get('intercambio') === '1';
  const [locating, setLocating] = useState<'idle' | 'busy' | 'denied' | 'located'>('idle');
  const [maxDraft, setMaxDraft] = useState(get('max'));

  const search = useProcedure('discovery.search', {
    view: 'listings',
    area: { lat, lng, radiusKm },
    ...(conditions.length ? { condition: conditions as ('NM' | 'LP' | 'MP' | 'HP' | 'DMG' | 'Sealed')[] } : {}),
    ...(maxPrice ? { maxPriceCop: maxPrice } : {}),
    ...(purchasableOnly ? { purchasableOnly: true } : {}),
    ...(tradeOnly ? { openToTradeOnly: true } : {}),
    page,
    pageSize: 24,
  }, { placeholderData: (previous) => previous });

  const useMyLocation = () => {
    if (!('geolocation' in navigator)) return setLocating('denied');
    setLocating('busy');
    navigator.geolocation.getCurrentPosition(
      (pos) => { setLocating('located'); set({ lat: pos.coords.latitude.toFixed(4), lng: pos.coords.longitude.toFixed(4) }); },
      () => setLocating('denied'),
      { maximumAge: 600_000, timeout: 10_000 },
    );
  };

  const filtered = conditions.length > 0 || Boolean(maxPrice) || purchasableOnly || tradeOnly;

  const toggleCondition = (value: string, on: boolean) => {
    const next = on ? [...conditions, value] : conditions.filter((c) => c !== value);
    set({ estado: next.join(',') || null });
  };

  return (
    <section>
      <div className={`${styles.hero} ${styles.heroBand}`}>
        <Background name={search.isFetching ? 'GridScan' : 'Topography'} />
        <PageHeading>{tr('Cerca de ti')}</PageHeading>
        <p>{tr('Publicaciones ordenadas por distancia')}{' '}{get('lat') ? tr('desde tu ubicación') : tr('desde {0}', CITIES[city].label)}.</p>
      </div>

      <div className={`${styles.filterRow} ${styles.filterGrid}`}>
        <Select label={tr('Ciudad')} value={get('lat') || !chosen ? '' : city} onChange={(e) => { rememberCity(e.target.value); setLocating('idle'); set({ ciudad: e.target.value || null, lat: null, lng: null }); }}
          options={[...(get('lat') ? [{ value: '', label: tr('Mi ubicación') }] : !chosen ? [{ value: '', label: tr('Elige tu ciudad') }] : []), ...Object.entries(CITIES).map(([value, c]) => ({ value, label: c.label }))]} />
        <Button onClick={useMyLocation} pending={locating === 'busy'} pendingLabel={tr('Ubicando…')}>{tr('Usar mi ubicación')}</Button>
        <Select label={tr('Distancia máxima')} value={String(radiusKm)} onChange={(e) => set({ radio: e.target.value === '25' ? null : e.target.value })}
          options={RADII.map((r) => ({ value: r, label: `${r} km` }))} />
      </div>
      <p className={styles.meta} role="status">
        {locating === 'busy' ? tr('Buscando tu ubicación…')
          : locating === 'denied' ? tr('No pudimos usar tu ubicación. Elige tu ciudad en la lista.')
          : locating === 'located' ? tr('Listo: ordenamos por distancia desde tu ubicación.')
          : !chosen ? tr('Mostramos Bogotá mientras eliges. Elige tu ciudad o usa tu ubicación; la recordamos en este dispositivo.') : ''}
      </p>

      <details className={styles.card}>
        <summary>{tr('Más filtros')}</summary>
        <fieldset style={{ border: 0, padding: 0, marginTop: 'var(--space-3)' }}>
          <legend>{tr('Estado de la carta')}</legend>
          <div className={styles.actions}>
            {CONDITIONS.map(([value, label]) => (
              <Checkbox key={value} label={label} checked={conditions.includes(value)} onChange={(e) => toggleCondition(value, e.target.checked)} />
            ))}
          </div>
        </fieldset>
        <form className={styles.filters} onSubmit={(e) => { e.preventDefault(); set({ max: maxDraft.replace(/\D/g, '') || null }); }}>
          <TextField label={tr('Precio máximo (COP)')} hint={tr('Sin puntos ni decimales')} inputMode="numeric" value={maxDraft} onChange={(e) => setMaxDraft(e.target.value)} />
          <Button type="submit">{tr('Aplicar precio')}</Button>
        </form>
        <Checkbox label={tr('Solo las que se pueden comprar en TEZG')} checked={purchasableOnly} onChange={(e) => set({ comprables: e.target.checked ? '1' : null })} />
        <Checkbox label={tr('Solo las que aceptan intercambio')} checked={tradeOnly} onChange={(e) => set({ intercambio: e.target.checked ? '1' : null })} />
      </details>

      <QueryView query={search} what={tr('las publicaciones cercanas')}>
        {(data) => (
          <>
            {data.results.length === 0 ? (
              radiusKm < MAX_RADIUS ? (
                <EmptyState action={<Button onClick={() => set({ radio: String(Math.min(MAX_RADIUS, radiusKm * 2)) })}>{tr('Ampliar a {0} km', Math.min(MAX_RADIUS, radiusKm * 2))}</Button>}>
                  {tr('Ninguna publicación coincide con estos filtros dentro de {0} km.', radiusKm)}</EmptyState>
              ) : filtered ? (
                <EmptyState action={<Button onClick={() => { setMaxDraft(''); set({ estado: null, max: null, comprables: null, intercambio: null }); }}>{tr('Quitar filtros')}</Button>}>
                  {tr('Ninguna publicación coincide con estos filtros dentro de {0} km.', radiusKm)}</EmptyState>
              ) : (
                <EmptyState action={<Link to="/vender/nueva">{tr('Publica la tuya')}</Link>}>
                  {tr('Todavía nadie publica cartas a menos de {0} km de aquí.', radiusKm)}</EmptyState>
              )
            ) : (
              <ListingList rows={data.results} label={tr('Publicaciones cercanas')} />
            )}
            {data.excluded.unusableLocation > 0 && <Meta>{tr('{0} publicaciones no aparecen porque no tienen una ubicación válida.', data.excluded.unusableLocation)}</Meta>}
            <Pager hasPrevious={page > 1} hasNext={data.results.length === 24} onPrevious={() => setPage(page - 1)} onNext={() => setPage(page + 1)} status={tr('Página {0}', page)} />
          </>
        )}
      </QueryView>
      {search.isError && isRefusal(search.error) && search.error.code === 'SearchFilterTooBroad' && <ExplainabilityBanner decision={search.error.decision} />}
    </section>
  );
}
