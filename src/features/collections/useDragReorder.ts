// Drag to reorder for the binder's pockets, on pointer events (mouse, pen and touch). A pocket follows the pointer
// as a floating copy; the order changes live as it passes over other pockets, so the grid shows where it will land.
// Dropping it on a binder in the rail moves it there; holding it over a page edge turns the page. A plain click (no
// movement) opens the card instead. Touch starts after a short hold, so a swipe still scrolls the page; a held touch
// that never moves is still a tap and opens the card (QA 2026-12, IPD-04: a slow tap lifted the card and dropped it
// in place, so «tocar no hace nada»). Escape puts everything back. The keyboard path lives in BinderPage (Space lifts, arrows move, Space drops).
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';

export interface DragState {
  id: string;
  x: number;
  y: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
  /** The binder in the rail under the pointer, if any. */
  overBinder: string | null;
}

export interface DropResult {
  id: string;
  binder: string | null;
  moved: boolean;
  order: string[];
}

interface Options {
  order: string[];
  setOrder: (next: string[]) => void;
  onDrop: (result: DropResult) => void;
  onCancel: (startOrder: string[]) => void;
  onClick: (id: string) => void;
  onFlip?: (direction: -1 | 1) => void;
  /** Called once when a drag starts (BinderPage switches to "Mi orden"). */
  onStart?: () => void;
}

const THRESHOLD = 6;
const TOUCH_HOLD_MS = 220;
const FLIP_HOLD_MS = 600;
const SETTLE_MS = 140;

export function moveTo(order: readonly string[], id: string, index: number): string[] {
  const next = order.filter((x) => x !== id);
  next.splice(Math.max(0, Math.min(index, next.length)), 0, id);
  return next;
}

export function useDragReorder(options: Options) {
  const [drag, setDrag] = useState<DragState | null>(null);
  const opts = useRef(options);
  useEffect(() => { opts.current = options; });

  const session = useRef<{
    id: string; pointerId: number; x0: number; y0: number; rect: DOMRect; touch: boolean; armed: boolean;
    active: boolean; started: boolean; travelled: number; startOrder: string[]; lastSwap: number; flipAt: number | null; flipDir: -1 | 1 | null;
    holdTimer: number | null; cleanup: () => void;
  } | null>(null);

  const end = useCallback(() => {
    const s = session.current;
    if (!s) return;
    if (s.holdTimer !== null) window.clearTimeout(s.holdTimer);
    s.cleanup();
    session.current = null;
    setDrag(null);
  }, []);

  useEffect(() => end, [end]);

  const hitTest = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y);
    return {
      pocket: el?.closest<HTMLElement>('[data-pocket-id]')?.dataset.pocketId ?? null,
      binder: el?.closest<HTMLElement>('[data-binder-drop]')?.dataset.binderDrop ?? null,
      flip: (Number(el?.closest<HTMLElement>('[data-flip]')?.dataset.flip ?? 0) || null) as -1 | 1 | null,
    };
  };

  const begin = (x: number, y: number) => {
    const s = session.current!;
    s.active = true;
    // A touch lifted by holding tells BinderPage only once the finger moves: a still hold may yet be a tap.
    if (!s.touch || s.travelled >= THRESHOLD) { s.started = true; opts.current.onStart?.(); }
    setDrag({ id: s.id, x, y, offsetX: s.x0 - s.rect.left, offsetY: s.y0 - s.rect.top, width: s.rect.width, height: s.rect.height, overBinder: null });
  };

  const move = (x: number, y: number) => {
    const s = session.current;
    if (!s) return;
    s.travelled = Math.max(s.travelled, Math.hypot(x - s.x0, y - s.y0));
    if (!s.active) {
      if (Math.hypot(x - s.x0, y - s.y0) < THRESHOLD) return;
      // A touch that moves before the hold is a scroll, not a drag.
      if (s.touch && !s.armed) { end(); return; }
      begin(x, y);
    }
    if (!s.started && s.travelled >= THRESHOLD) { s.started = true; opts.current.onStart?.(); }
    const hit = hitTest(x, y);
    setDrag((d) => (d ? { ...d, x, y, overBinder: hit.binder } : d));
    const now = performance.now();
    if (hit.pocket && hit.pocket !== s.id && now - s.lastSwap > SETTLE_MS) {
      const order = opts.current.order;
      const to = order.indexOf(hit.pocket);
      if (to >= 0) {
        s.lastSwap = now;
        opts.current.setOrder(moveTo(order, s.id, to));
      }
    }
    if (hit.flip) {
      if (s.flipDir !== hit.flip) { s.flipDir = hit.flip; s.flipAt = now; }
      else if (s.flipAt !== null && now - s.flipAt > FLIP_HOLD_MS) { s.flipAt = now; opts.current.onFlip?.(hit.flip); }
    } else { s.flipDir = null; s.flipAt = null; }
    // Scroll the window when the pointer nears its top or bottom edge.
    const edge = 72;
    if (y < edge) window.scrollBy(0, -14);
    else if (y > window.innerHeight - edge) window.scrollBy(0, 14);
  };

  const bind = (id: string) => ({
    'data-pocket-id': id,
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
      if (e.button !== 0 || session.current) return;
      if ((e.target as HTMLElement).closest('a, button, input, select, textarea')) return;
      const touch = e.pointerType === 'touch';
      const onMove = (ev: PointerEvent) => { if (ev.pointerId === s.pointerId) move(ev.clientX, ev.clientY); };
      const onUp = (ev: PointerEvent) => {
        if (ev.pointerId !== s.pointerId) return;
        const cur = session.current;
        if (!cur) return;
        if (!cur.active) { end(); opts.current.onClick(id); return; }
        if (cur.touch && cur.travelled < THRESHOLD) { end(); opts.current.onClick(id); return; }
        const hit = hitTest(ev.clientX, ev.clientY);
        const order = opts.current.order;
        const moved = order.some((x, i) => x !== cur.startOrder[i]);
        end();
        opts.current.onDrop({ id, binder: hit.binder, moved, order });
      };
      const onCancel = (ev: PointerEvent) => {
        if (ev.pointerId !== s.pointerId) return;
        const cur = session.current;
        if (cur?.active) opts.current.onCancel(cur.startOrder);
        end();
      };
      const onKey = (ev: KeyboardEvent) => {
        if (ev.key !== 'Escape') return;
        const cur = session.current;
        if (cur?.active) { ev.preventDefault(); opts.current.onCancel(cur.startOrder); }
        end();
      };
      // While a touch drag is on, the page must not scroll under the finger.
      const onTouchMove = (ev: TouchEvent) => { if (session.current?.active || session.current?.armed) ev.preventDefault(); };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onCancel);
      window.addEventListener('keydown', onKey);
      window.addEventListener('touchmove', onTouchMove, { passive: false });
      const s = {
        id, pointerId: e.pointerId, x0: e.clientX, y0: e.clientY, rect: e.currentTarget.getBoundingClientRect(), touch,
        armed: !touch, active: false, started: false, travelled: 0, startOrder: [...opts.current.order], lastSwap: 0, flipAt: null, flipDir: null,
        holdTimer: null as number | null,
        cleanup: () => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onCancel);
          window.removeEventListener('keydown', onKey);
          window.removeEventListener('touchmove', onTouchMove);
        },
      };
      session.current = s;
      if (touch) {
        s.holdTimer = window.setTimeout(() => {
          const cur = session.current;
          if (!cur || cur.active) return;
          cur.armed = true;
          navigator.vibrate?.(10);
          begin(cur.x0, cur.y0);
        }, TOUCH_HOLD_MS);
      }
    },
  });

  return { drag, bind };
}
