// The frame of /registrarse and /ingresar: the form on one side and, beside it, a tape screen with a binder page.
// Signing up shows a page with one card going into its first pocket and the rest empty (a collection starts here);
// signing in shows the page full (the collection waiting where it was left). The screen is decorative and hidden from
// screen readers; the page's words are all in the form side. On narrow screens only the form shows.
import type { ReactNode } from 'react';
import { Osd } from '../ui/primitives/Osd';
import { PageHeading } from '../ui/primitives/PageHeading';
import styles from './auth.module.css';

import { tr } from '../i18n/tr';
const CARDS = ['pikachu-surging', 'umbreon-prismatic', 'rayquaza', 'mega-gardevoir', 'charizard-151', 'giratina', 'sunbreon', 'mega-gengar', 'magikarp'];

export function AuthFrame({ title, intro, children, binder }: {
  title: string;
  intro?: ReactNode;
  children: ReactNode;
  /** `start` — one card going into an empty page; `full` — a full page. */
  binder: 'start' | 'full';
}) {
  return (
    <section className={styles.frame}>
      <div className={styles.formSide}>
        <PageHeading>{title}</PageHeading>
        {intro}
        {children}
      </div>
      <div className={`${styles.screen} vhs-exempt`} aria-hidden="true">
        <p className={styles.osd}><Osd>{binder === 'start' ? 'REC ●' : 'PLAY ▶'}</Osd></p>
        <div className={styles.page} data-binder={binder}>
          {CARDS.map((file, i) => (
            <span key={file} className={styles.pocket}>
              {(binder === 'full' || i === 0) && (
                <img className={styles.card} src={`/cards/${file}.webp`} alt="" decoding="async" draggable={false} />
              )}
            </span>
          ))}
        </div>
        <p className={styles.caption}>{binder === 'start' ? tr('Tu carpeta empieza con una carta.') : tr('Tu carpeta sigue donde la dejaste.')}</p>
      </div>
    </section>
  );
}
