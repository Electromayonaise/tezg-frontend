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
