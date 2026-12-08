// A card's picture, always the real image in its true colours, in every look (THEMES.md §4: the VHS layer is
// decoration for the interface, never for the cards). In CRT/VHS the art sits above the scanlines (`vhs-exempt`).
// External images load lazily and with no referrer (FRONTEND_PLAN.md §10 → Security). A card with no image, or
// one that fails, shows a framed placeholder with its name, so nothing shifts.
import { useState } from 'react';
import styles from './patterns.module.css';

export interface CardArtProps {
  src: string | null;
  /** The accessible name: "Charizard ex, 151 #006". */
  alt: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

export function CardArt({ src, alt, size = 'md' }: CardArtProps) {
  const [broken, setBroken] = useState(false);

  if (!src || broken) {
    return <div className={styles.cardArt} data-size={size} role="img" aria-label={alt}><span className={styles.cardPlaceholder}>{alt}</span></div>;
  }
  return (
    <figure className={`${styles.cardArt} vhs-exempt`} data-size={size}>
      <img src={src} alt={alt} loading="lazy" decoding="async" referrerPolicy="no-referrer" draggable={false} onError={() => setBroken(true)} />
    </figure>
  );
}
