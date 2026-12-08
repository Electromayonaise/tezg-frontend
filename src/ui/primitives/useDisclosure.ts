// A native <details> that floats over the page closes as any menu does: Escape closes it and returns focus to its
// summary, and a press outside closes it (QA 2026-12, BL-27: Apariencia, the binder «•••»).
import { useEffect, useRef } from 'react';

export function useDisclosure<T extends HTMLDetailsElement>(enabled = true) {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      const el = ref.current;
      if (e.key !== 'Escape' || e.defaultPrevented || !el?.open) return;
      const inside = el.contains(document.activeElement);
      el.open = false;
      // Focus goes back to the summary only from inside: an Escape meant for a field or a dialog elsewhere stays there.
      if (inside) el.querySelector('summary')?.focus();
    };
    const onPointer = (e: PointerEvent) => {
      const el = ref.current;
      if (el?.open && !el.contains(e.target as Node)) el.open = false;
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onPointer); };
  }, [enabled]);
  return ref;
}
