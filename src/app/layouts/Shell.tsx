// The frame of every page: skip link, header (brand, navigation, look switch, session), main, footer.
// Below 1024 px the header is one row (brand, the camera or the sign-in links, «Menú») and the navigation, the look
// switch and the session move into a drawer, a modal <dialog> (QA 2026-12, BL-01/BL-03): two to four rows of tabs
// cost a phone or an iPad a fifth of its screen and hid tabs behind the fade. Wider than that, the header still takes
// the drawer whenever its one row does not fit: the CRT look's wider letters, a shop's «Mi tienda» or an admin's tab
// wrapped it to two rows on an iPad held sideways (QA 2026-12, Lote 3).
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { useSignOut, useViewer, type Viewer } from '../../api/session';
import { t } from '../../i18n/es-CO';
import { setNameLanguage, subscribeSetNameLanguage } from '../../i18n/language';
import { useMediaQuery } from '../../lib/media';
import { signInPath } from '../../lib/return-path';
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
  /** Marks it as current for every page under this path, not only its own. */
  section?: string;
}

// The five roots of EXPERIENCE.md → Information Architecture, then the shop desk and the admin panel by role.
const NAV: NavItem[] = [
  { to: '/catalogo', label: t.nav.catalog },
  { to: '/cerca', label: t.nav.nearby },
  { to: '/coleccion', label: t.nav.collection, show: (v) => v !== null },
  // Selling had no way in but the camera icon and a link low on the landing (QA 2026-12, BL-56: VEN-10, CAS-12). It shows
  // signed out too: following it asks to sign in first.
  { to: '/vender/publicaciones', label: t.nav.sell, section: '/vender/' },
  { to: '/actividad/pedidos', label: t.nav.activity, show: (v) => v !== null },
  { to: '/cuenta', label: t.nav.account, show: (v) => v !== null },
  { to: '/tienda/pedidos', label: t.nav.shopDesk, show: (v) => v?.sellerKind === 'business' },
  { to: '/admin/solicitudes', label: t.nav.admin, show: (v) => v?.isAdmin === true },
];

/** The auth screens: their own form is the action, so the header does not repeat Ingresar / Crear cuenta (AUTH-11). */
const AUTH_PATHS = ['/ingresar', '/registrarse', '/verificar-correo'];

export function Shell() {
  const viewer = useViewer();
  const signOut = useSignOut();
  const navigate = useNavigate();
  const online = useOnline();
  const { pathname, search, hash } = useLocation();
  // The landing runs edge to edge; every other page sits in the content column.
  const bleed = pathname === '/';
  const signedIn = Boolean(viewer.data);
  const narrow = useMediaQuery('(max-width: 1023.98px)');
  const header = useRef<HTMLElement>(null);
  const items = NAV.filter((item) => !item.show || item.show(viewer.data ?? null));
  const crowded = useCrowdedRow(header, narrow, items.map((item) => item.to).join(' '));
  const compact = narrow || crowded;
  // Only where room is short: on a phone the auth screen's own form is the action (AUTH-11).
  const onAuthPage = compact && AUTH_PATHS.some((p) => pathname.startsWith(p));
  // Another set-name language repaints the page: remounting it is one line, and its reads come back from the cache.
  const setNames = useSyncExternalStore(subscribeSetNameLanguage, setNameLanguage);
  const drawer = useRef<HTMLDialogElement>(null);

  // The header's real height, for scroll-padding-top: focus and anchors land below it, whatever it wraps to (BL-04).
  useLayoutEffect(() => {
    const el = header.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const root = document.documentElement;
    const observer = new ResizeObserver(() => root.style.setProperty('--header-h', `${Math.ceil(el.getBoundingClientRect().height)}px`));
    observer.observe(el);
    return () => { observer.disconnect(); root.style.removeProperty('--header-h'); };
  }, []);
  // A link followed in the drawer closes it; so does a wider window, where the drawer's contents are in the header.
  useEffect(() => { drawer.current?.close(); }, [pathname, compact]);

  const nav = (
    <nav aria-label={t.nav.label} className={styles.nav}>
      <ul>
        {items.map((item) => (
          <li key={item.to}>
            <NavLink to={item.to} className={({ isActive }) => (isActive || (item.section && pathname.startsWith(item.section)) ? styles.active : undefined)}>{item.label}</NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
  const camera = signedIn && (
    // Scan to list: photograph a page of cards and publish them all at once.
    <NavLink to="/vender/escanear" className={({ isActive }) => [styles.iconLink, isActive ? styles.active : ''].join(' ')} aria-label={t.nav.scan} title={t.nav.scan}>
      <CameraIcon />
    </NavLink>
  );
  const signOutButton = (
    <Button
      variant="quiet"
      pending={signOut.isPending}
      onClick={() => signOut.mutate(undefined, { onSuccess: () => { drawer.current?.close(); navigate('/'); } })}
    >
      {t.nav.signOut}
    </Button>
  );
  const authLinks = (
    <>
      {/* Signing in comes back to the page it was asked from, not to Cuenta (QA 2026-12, BL-34); an auth page is never a destination. */}
      <Link className={styles.headerLink} to={AUTH_PATHS.some((p) => pathname.startsWith(p)) ? '/ingresar' : signInPath(`${pathname}${search}${hash}`)}>{t.nav.signIn}</Link>
      <Link className={`${styles.headerLink} ${styles.headerCta}`} to="/registrarse">{t.nav.signUp}</Link>
    </>
  );

  return (
    <div className={styles.shell}>
      <a className={styles.skipLink} href="#contenido">{t.skipToContent}</a>
      <header ref={header} className={styles.header} data-compact={compact || undefined}>
        <Link to="/" className={styles.brand} aria-label={tr('TEZG, inicio')}>
          <Wordmark label={null} className={styles.wordmark} />
        </Link>
        {!compact && nav}
        <div className={styles.headerEnd}>
          {camera}
          {!compact && <LookSwitch />}
          {viewer.isPending ? null : signedIn ? (!compact && signOutButton) : (!onAuthPage && authLinks)}
          {compact && (
            <button type="button" className={styles.menuButton} aria-haspopup="dialog" onClick={() => drawer.current?.showModal()}>
              <MenuIcon />
              <span>{tr('Menú')}</span>
            </button>
          )}
        </div>
      </header>
      {compact && (
        // A click on the backdrop (the dialog itself, outside its panel) closes it, a pointer convenience: the keyboard
        // path is Escape, which a modal dialog handles natively, and the «Cerrar menú» button.
        // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
        <dialog ref={drawer} className={styles.drawer} aria-label={tr('Menú')} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
          <div className={styles.drawerPanel}>
            <div className={styles.drawerTop}>
              <button type="button" className={styles.menuButton} onClick={() => drawer.current?.close()}>{tr('Cerrar menú')}</button>
            </div>
            {nav}
            <LookSwitch inDrawer />
            <div className={styles.drawerSession}>{viewer.isPending ? null : signedIn ? signOutButton : authLinks}</div>
          </div>
        </dialog>
      )}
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
        <ul>
          <li><Link to="/ayuda">{t.nav.help}</Link></li>
          <li><Link to="/estado">{t.status.title}</Link></li>
          <li><Link to="/privacidad">{t.nav.privacy}</Link></li>
        </ul>
      </footer>
    </div>
  );
}

/**
 * Whether the header's full row (brand, tabs, look switch, session) wraps at the current width. It is measured, not
 * guessed from a breakpoint: the tabs depend on who is signed in and the letters on the look. When the row is seen to
 * wrap, the width is remembered and anything up to it gets the drawer; a wider header tries the full row again, and so
 * does another look or another set of tabs.
 */
function useCrowdedRow(header: RefObject<HTMLElement | null>, narrow: boolean, tabs: string): boolean {
  const look = useSyncExternalStore(subscribeLook, currentLook);
  const key = `${tabs}|${look}`;
  const [seen, setSeen] = useState({ key: '', upTo: 0 });
  const [width, setWidth] = useState(0);
  const upTo = seen.key === key ? seen.upTo : 0;
  useLayoutEffect(() => {
    const el = header.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    // A wrap changes the header's height, so the observer hears it: a viewer that loaded, a font that arrived.
    const observer = new ResizeObserver(() => {
      const w = el.clientWidth;
      setWidth(w);
      if (el.dataset.compact === undefined && rowWraps(el)) setSeen({ key, upTo: w });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [header, key]);
  return !narrow && upTo > 0 && width <= upTo;
}

/** Whether anything after the brand sits below it, or the tabs wrapped inside their own list. */
function rowWraps(el: HTMLElement): boolean {
  const [brand, ...rest] = Array.from(el.children) as HTMLElement[];
  if (!brand) return false;
  const first = brand.getBoundingClientRect();
  return rest.some((child) => {
    const box = child.getBoundingClientRect();
    return box.height > 0 && (Math.abs(box.top - first.top) > 8 || box.height > first.height + 8);
  });
}

function subscribeLook(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'lang'] });
  return () => observer.disconnect();
}

function currentLook(): string {
  return `${document.documentElement.dataset.theme ?? ''} ${document.documentElement.lang}`;
}

function MenuIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" focusable="false">
      <path d="M3 5h14M3 10h14M3 15h14" />
    </svg>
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
