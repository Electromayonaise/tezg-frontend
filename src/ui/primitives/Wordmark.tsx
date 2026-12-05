// The TEZG wordmark (brand manual, "Logotipo"): drawn inline so it takes the ink of the look it sits in. The E is
// three tape stripes; `spectrum` paints them phosphor violet, chroma magenta and chroma cyan, which the manual allows
// on tape black only (the landing hero, the footer of a dark page). The static files live in public/brand/.
import type { CSSProperties } from 'react';

export interface WordmarkProps {
  /** The accessible name; null when the wordmark sits inside a link or heading that already names it. */
  label?: string | null;
  spectrum?: boolean;
  className?: string | undefined;
}

const SPECTRUM = { '--wm-e1': '#B69CFF', '--wm-e2': '#FF5CA8', '--wm-e3': '#36E2CF' } as CSSProperties;

export function Wordmark({ label = 'TEZG', spectrum = false, className }: WordmarkProps) {
  const named = label !== null;
  return (
    <svg
      className={className}
      viewBox="0 14 380 72"
      fill="none"
      style={spectrum ? SPECTRUM : undefined}
      {...(named ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true, focusable: false })}
    >
      <path d="M0 23H84M42 23V86" stroke="currentColor" strokeWidth="18" />
      <path d="M100 23H180" stroke="var(--wm-e1, currentColor)" strokeWidth="18" />
      <path d="M100 50H168" stroke="var(--wm-e2, currentColor)" strokeWidth="18" />
      <path d="M100 77H180" stroke="var(--wm-e3, currentColor)" strokeWidth="18" />
      <polygon points="196,14 280,14 280,32 228,68 280,68 280,86 196,86 196,68 248,32 196,32" fill="currentColor" />
      <path d="M371 23H321A16 16 0 0 0 305 39V61A16 16 0 0 0 321 77H355A16 16 0 0 0 371 61V50H340" stroke="currentColor" strokeWidth="18" />
    </svg>
  );
}
