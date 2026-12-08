// Layout measurements the screen and mobile specs share.
import type { Page } from '@playwright/test';

/**
 * How far the page reaches past the device's width. Measured against the viewport Playwright set, not innerWidth:
 * on a mobile viewport an overflowing page widens its own layout viewport, so scrollWidth - clientWidth reads 0 while
 * the reader scrolls sideways (QA 2026-12). Content inside a box that clips or scrolls sideways (a tab row, a
 * carousel) does not count, nor does anything visually hidden.
 */
export async function horizontalOverflow(page: Page): Promise<number> {
  const width = page.viewportSize()?.width ?? 0;
  return page.evaluate((deviceWidth) => {
    const clipped = (el: Element) => {
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
        const o = getComputedStyle(a).overflowX;
        if (o !== 'visible') return true;
      }
      return false;
    };
    let worst = document.documentElement.scrollWidth;
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      if (r.width <= 1 || r.height <= 1 || r.right <= deviceWidth) continue;
      if (getComputedStyle(el).position === 'fixed' || clipped(el)) continue;
      worst = Math.max(worst, r.right);
    }
    return worst - deviceWidth;
  }, width);
}

/**
 * Controls in `main` smaller than a 44 × 44 px touch target (QA 2026-12, BL-09). A link inside running text is exempt
 * (WCAG 2.5.8 "inline"), a checkbox or radio is measured by its label, and a stretched link (a heading link whose
 * `::after` covers its row) is measured by the row it covers. Returns a short description of each offender.
 */
export async function smallTargets(page: Page, min = 44): Promise<string[]> {
  return page.evaluate((min) => {
    const out: string[] = [];
    const sel = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="tab"], [role="radio"], [role="switch"]';
    const describe = (el: Element) => {
      const text = (el.getAttribute('aria-label') || el.textContent || (el as HTMLInputElement).name || '').trim().replace(/\s+/g, ' ').slice(0, 40);
      return `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''} "${text}"`;
    };
    const inlineInText = (el: Element) => {
      if (el.tagName !== 'A' || !getComputedStyle(el).display.startsWith('inline') || getComputedStyle(el).display === 'inline-flex') return false;
      let block = el.parentElement;
      while (block && getComputedStyle(block).display.startsWith('inline')) block = block.parentElement;
      return !!block && (block.textContent ?? '').trim().length > (el.textContent ?? '').trim().length;
    };
    for (const el of document.querySelectorAll(`main :is(${sel})`)) {
      const style = getComputedStyle(el);
      if (style.visibility === 'hidden' || style.display === 'none' || el.closest('[hidden], [aria-hidden="true"], [inert]')) continue;
      let box: Element = el;
      let r = el.getBoundingClientRect();
      if (el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')) {
        // Box and label together are what a finger hits.
        const label = el.closest('label') ?? (el.id ? document.querySelector(`label[for="${CSS.escape(el.id)}"]`) : null);
        if (label) {
          const l = label.getBoundingClientRect();
          const left = Math.min(r.left, l.left), top = Math.min(r.top, l.top);
          r = new DOMRect(left, top, Math.max(r.right, l.right) - left, Math.max(r.bottom, l.bottom) - top);
          box = label;
        }
      }
      const after = getComputedStyle(el, '::after');
      if (el.tagName === 'A' && after.content !== 'none' && after.position === 'absolute' && (el as HTMLElement).offsetParent) {
        box = (el as HTMLElement).offsetParent!;
        r = box.getBoundingClientRect();
      }
      // Visually hidden (a file input behind its button, a skip link off screen) and empty boxes are not targets.
      if (r.width <= 2 || r.height <= 2 || r.bottom < 0 || r.right < 0) continue;
      if (box === el && inlineInText(el)) continue;
      if (r.height + 0.5 < min || r.width + 0.5 < min) out.push(`${describe(el)} ${Math.round(r.width)}×${Math.round(r.height)}`);
    }
    return out;
  }, min);
}
