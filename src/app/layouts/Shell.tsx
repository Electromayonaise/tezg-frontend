// The frame of every page: skip link, header (brand, navigation, look switch, session), main, footer.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { useSignOut, useViewer, type Viewer } from '../../api/session';
import { t } from '../../i18n/es-CO';
import { setNameLanguage, subscribeSetNameLanguage } from '../../i18n/language';
import { Banner } from '../../ui/patterns/Banner';
import { Button } from '../../ui/primitives/Button';
import { Wordmark } from '../../ui/primitives/Wordmark';
import { VhsOverlay } from '../../ui/ascii/VhsOverlay';
import { LookSwitch } from './LookSwitch';
import styles from './layouts.module.css';

import { tr } from '../../i18n/tr';
interface NavItem {
  to: string;
  label: string;
  /** Who sees it: everyone, a signed-in viewer, a business, an admin. */
  show?: (viewer: Viewer | null) => boolean;
}

// The five roots of EXPERIENCE.md → Information Architecture, then the shop desk and the admin panel by role.
const NAV: NavItem[] = [
  { to: '/catalogo', label: t.nav.catalog },
  { to: '/cerca', label: t.nav.nearby },
  { to: '/coleccion', label: t.nav.collection, show: (v) => v !== null },
  { to: '/actividad/pedidos', label: t.nav.activity, show: (v) => v !== null },
  { to: '/cuenta', label: t.nav.account, show: (v) => v !== null },
  { to: '/tienda/pedidos', label: t.nav.shopDesk, show: (v) => v?.sellerKind === 'business' },
  { to: '/admin/solicitudes', label: t.nav.admin, show: (v) => v?.isAdmin === true },
];

export function Shell() {
  const viewer = useViewer();
  const signOut = useSignOut();
  const navigate = useNavigate();
  const online = useOnline();
  // The landing runs edge to edge; every other page sits in the content column.
  const bleed = useLocation().pathname === '/';
  const signedIn = Boolean(viewer.data);
  // Another set-name language repaints the page: remounting it is one line, and its reads come back from the cache.
  const setNames = useSyncExternalStore(subscribeSetNameLanguage, setNameLanguage);

  return (
    <div className={styles.shell}>
      <a className={styles.skipLink} href="#contenido">{t.skipToContent}</a>
      <header className={styles.header}>
        <Link to="/" className={styles.brand} aria-label={tr('TEZG, inicio')}>
          <Wordmark label={null} className={styles.wordmark} />
        </Link>
        <nav aria-label={t.nav.label} className={styles.nav}>
          <ul>
            {NAV.filter((item) => !item.show || item.show(viewer.data ?? null)).map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} className={({ isActive }) => (isActive ? styles.active : undefined)}>{item.label}</NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className={styles.headerEnd}>
          {signedIn && (
            // Scan to list: photograph a page of cards and publish them all at once.
            <NavLink to="/vender/escanear" className={({ isActive }) => [styles.iconLink, isActive ? styles.active : ''].join(' ')} aria-label={t.nav.scan} title={t.nav.scan}>
              <CameraIcon />
            </NavLink>
          )}
          <LookSwitch />
          {viewer.isPending ? null : signedIn ? (
            <Button
              variant="quiet"
              pending={signOut.isPending}
              onClick={() => signOut.mutate(undefined, { onSuccess: () => navigate('/') })}
            >
              {t.nav.signOut}
            </Button>
          ) : (
            <>
              <Link className={styles.headerLink} to="/ingresar">{t.nav.signIn}</Link>
              <Link className={`${styles.headerLink} ${styles.headerCta}`} to="/registrarse">{t.nav.signUp}</Link>
            </>
          )}
        </div>
      </header>
      {!online && (
        <div className={styles.offline}>
          <Banner tone="notice">{t.state.offline}</Banner>
        </div>
      )}
      <main id="contenido" className={styles.main} data-bleed={bleed || undefined}>
        <Outlet key={setNames} />
      </main>
      <VhsOverlay />
      <footer className={styles.footer}>
        <Link to="/ayuda">{t.nav.help}</Link> · <Link to="/estado">{t.status.title}</Link> · <Link to="/privacidad">{t.nav.privacy}</Link>
      </footer>
    </div>
  );
}

/** The header's camera, drawn inline: the icon pack holds thousands of icons, too heavy for the frame of every page. */
function CameraIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h1.6l1.3-2h7.2l1.3 2h1.6A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z" />
      <circle cx="12" cy="13" r="3.6" />
    </svg>
  );
}

function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  return online;
}
