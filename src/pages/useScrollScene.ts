// Scroll-linked scenes for the landing, without a library: one passive scroll listener per scene, throttled to the
// frame, writes the scene's progress to `--p` on its element (0 → 1) and CSS does the rest. Three kinds:
//   pin   — a tall section with a sticky stage: 0 when its top reaches the viewport top, 1 when its bottom leaves.
//   pass  — any element: 0 when its top enters at the bottom of the viewport, 1 when its bottom leaves at the top.
//   leave — the first screen: 0 while its top is at or below the viewport top, 1 once it has scrolled fully away.
// When motion is off (effects off/reduced, or prefers-reduced-motion) the scene is pinned at its end state, --p: 1,
// so every scene must read as finished at 1.
import { useEffect, useRef, useState, type RefObject } from 'react';

export type SceneKind = 'pin' | 'pass' | 'leave';

const clamp = (n: number) => Math.min(1, Math.max(0, n));

export function sceneProgress(kind: SceneKind, rect: { top: number; height: number }, viewport: number): number {
  if (kind === 'pin') return clamp(-rect.top / Math.max(1, rect.height - viewport));
  if (kind === 'leave') return clamp(-rect.top / Math.max(1, rect.height));
  return clamp((viewport - rect.top) / Math.max(1, viewport + rect.height));
}

export function useScrollScene<T extends HTMLElement>(kind: SceneKind, animate: boolean, onProgress?: (p: number) => void): RefObject<T | null> {
  const ref = useRef<T>(null);
  const cb = useRef(onProgress);
  useEffect(() => { cb.current = onProgress; });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!animate) {
      el.style.setProperty('--p', '1');
      cb.current?.(1);
      return;
    }
    let frame = 0;
    const update = () => {
      frame = 0;
      const p = sceneProgress(kind, el.getBoundingClientRect(), window.innerHeight);
      el.style.setProperty('--p', p.toFixed(4));
      cb.current?.(p);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [kind, animate]);

  return ref;
}

/** Counts from 0 to `value` once the element is first on screen; shows `value` at once when motion is off. */
export function useCountOnce<T extends HTMLElement>(value: number, animate: boolean): [RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [shown, setShown] = useState(animate ? 0 : value);
  useEffect(() => {
    const el = ref.current;
    if (!animate || !el || typeof IntersectionObserver === 'undefined') { setShown(value); return; }
    let frame = 0;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      io.disconnect();
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / 1400);
        setShown(Math.round(value * (1 - (1 - t) ** 3)));
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }, { threshold: 0.6 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(frame); };
  }, [value, animate]);
  return [ref, shown];
}
