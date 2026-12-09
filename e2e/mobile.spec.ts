// The phone and iPad checks of the QA pass of 2026-12 (BACKLOG.md, Lote 1), run by the mobile, ipad-portrait and
// ipad-landscape projects only. Against the real backend with the demo marketplace, like screens.spec.ts; nothing
// here writes: every form is stopped before it reaches the server, or is refused by the client.
import { expect, test, type Page } from '@playwright/test';
import { horizontalOverflow } from './layout';

const CAMILA = ['camila.demo@tezg.test', 'clave-demo-camila'] as const;
const VALENTINA = ['valentina.demo@tezg.test', 'clave-demo-valentina'] as const;
const JULIAN = ['julian.demo@tezg.test', 'clave-demo-julian'] as const;

async function signIn(page: Page, [email, password]: readonly [string, string]) {
  await page.goto('/ingresar');
  await page.getByLabel('Correo electrónico').fill(email);
  await page.getByLabel('Contraseña').fill(password);
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await expect(page).toHaveURL(/\/cuenta$/);
}

/** Below 1024 px the header is one row with «Menú»; on the iPad on its side it is the desktop header. */
const isCompact = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024;

async function expectTargets(page: Page, selector: string) {
  const small = await page.locator(selector).evaluateAll((els) => els
    .filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; })
    .map((e) => { const r = e.getBoundingClientRect(); return { text: (e.textContent ?? '').trim() || e.getAttribute('aria-label'), w: Math.round(r.width), h: Math.round(r.height) }; })
    .filter((t) => t.h < 44 || t.w < 24));
  expect(small, `${selector} targets under 44 px`).toEqual([]);
}

test.describe('header and footer', () => {
  for (const who of ['visitor', 'camila'] as const) {
    test(`one header row and full touch targets (${who})`, async ({ page }) => {
      if (who === 'camila') await signIn(page, CAMILA);
      for (const path of ['/', '/catalogo']) {
        await page.goto(path);
        await expect(page.locator('main h1').first()).toBeVisible({ timeout: 15_000 });
        const height = await page.locator('header').first().evaluate((h) => h.getBoundingClientRect().height);
        expect(height, `${path} header height (px)`).toBeLessThanOrEqual(64);
        await expectTargets(page, 'header a, header button, header summary');
        await expectTargets(page, 'footer a');
        expect(await horizontalOverflow(page), `${path} horizontal overflow (px)`).toBeLessThanOrEqual(1);
      }
    });
  }

  test('the menu opens as a dialog with the navigation and closes with Escape', async ({ page }) => {
    test.skip(!isCompact(page), 'the iPad on its side shows the desktop header');
    await signIn(page, CAMILA);
    const menu = page.getByRole('button', { name: 'Menú' });
    await menu.click();
    const drawer = page.getByRole('dialog', { name: 'Menú' });
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole('link', { name: 'Mi colección' })).toBeVisible();
    await expect(drawer.getByRole('button', { name: 'Salir' })).toBeVisible();
    await expect(drawer.getByText('Apariencia')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
    // A link followed in the drawer closes it.
    await menu.click();
    await drawer.getByRole('link', { name: 'Mi colección' }).click();
    await expect(page).toHaveURL(/\/coleccion$/);
    await expect(drawer).toBeHidden();
  });

  test('the look panel fits the screen and closes with Escape', async ({ page }) => {
    await page.goto('/catalogo');
    if (isCompact(page)) await page.getByRole('button', { name: 'Menú' }).click();
    await page.getByText('Apariencia').click();
    const panel = page.getByRole('group', { name: 'Estilo' });
    await expect(panel).toBeVisible();
    const box = (await panel.boundingBox())!;
    expect(box.x, 'look panel left edge').toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, 'look panel right edge').toBeLessThanOrEqual(page.viewportSize()!.width);
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
  });

  test('a short page keeps its footer at the bottom of the screen (BL-06)', async ({ page }) => {
    await page.goto('/ruta-que-no-existe');
    await expect(page.getByRole('heading', { level: 1, name: 'No disponible' })).toBeVisible();
    await expect(page.getByText('No encontramos esta página.')).toBeVisible();
    const bottom = await page.locator('footer').evaluate((f) => f.getBoundingClientRect().bottom);
    expect(Math.abs(bottom - page.viewportSize()!.height), 'gap under the footer (px)').toBeLessThanOrEqual(1);
  });

  test('the skip link opens above the header instead of covering it (BL-07)', async ({ page }) => {
    await page.goto('/catalogo');
    await expect(page.locator('main h1').first()).toBeVisible({ timeout: 15_000 });
    const skip = page.getByRole('link', { name: 'Saltar al contenido' });
    await skip.focus();
    const [link, header] = await Promise.all([skip.boundingBox(), page.locator('header').first().boundingBox()]);
    expect(link!.height, 'skip link height').toBeGreaterThan(20);
    expect(header!.y, 'header top').toBeGreaterThanOrEqual(link!.y + link!.height - 1);
  });

  test('the landing scenes stay inside their screens, below the channel mark (BL-06)', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('CH 04')).toBeAttached({ timeout: 15_000 });
    const scenes = await page.locator('[class*="pillarScreen"]').evaluateAll((screens) => screens.map((s) => {
      const box = s.getBoundingClientRect();
      const channel = s.querySelector('[class*="channel"]')!.getBoundingClientRect();
      const scene = s.querySelector('[class*="pillarScene"]')!.firstElementChild!.getBoundingClientRect();
      return { channel: (s.querySelector('[class*="channel"]')!.textContent ?? '').trim(), top: Math.round(scene.top - channel.bottom), bottom: Math.round(box.bottom - scene.bottom) };
    }));
    expect(scenes.length).toBe(4);
    for (const s of scenes) {
      expect(s.top, `${s.channel}: scene top below the channel mark`).toBeGreaterThanOrEqual(0);
      expect(s.bottom, `${s.channel}: scene bottom inside the screen`).toBeGreaterThanOrEqual(0);
    }
  });
});

test.describe('long data', () => {
  test('a banner wraps an unbroken 80-character email', async ({ page }) => {
    await page.goto('/ingresar');
    await page.getByLabel('Correo electrónico').fill('nadie-registrado@tezg.test');
    await page.getByLabel('Contraseña').fill('una-clave-cualquiera');
    await page.getByRole('button', { name: 'Ingresar' }).click();
    // The refusal is a Banner; its text becomes an email no line can break, as a sign-up confirmation shows it.
    const body = page.locator('main [class*="bannerBody"]').first();
    await expect(body).toBeVisible();
    await body.evaluate((b) => { b.textContent = `Te enviamos un enlace a ${'a'.repeat(62)}@ejemplo-largo.co`; });
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1);
  });

  test('the upload zone wraps a 120-character file name, in its own words', async ({ page }) => {
    await signIn(page, CAMILA);
    await page.goto('/tienda/solicitud');
    await expect(page.getByText('Elegir archivo').first()).toBeVisible();
    await page.locator('input[type="file"]').first().setInputFiles({ name: `${'comprobante-'.repeat(10)}.pdf`, mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') });
    await expect(page.getByRole('button', { name: 'Subir archivo' })).toBeVisible();
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1);
  });
});

test.describe('forms that used to fail in silence', () => {
  test('publishing without a card says which field is missing', async ({ page }) => {
    await signIn(page, VALENTINA);
    await page.goto('/vender/nueva');
    await page.getByRole('button', { name: /^\[?\s*Publicar\s*\]?$/i }).click();
    await expect(page.getByText('Busca y elige la carta que vas a publicar.').first()).toBeVisible();
  });

  test('Enter in the card search searches, it does not submit the listing', async ({ page }) => {
    await signIn(page, VALENTINA);
    await page.goto('/vender/nueva');
    const search = page.getByRole('search').first().getByRole('textbox');
    await search.fill('Pikachu');
    await search.press('Enter');
    await expect(page).toHaveURL(/\/vender\/nueva$/);
    await expect(page.getByText('Busca y elige la carta que vas a publicar.')).toHaveCount(0);
  });

  test('an empty offer is refused before it is sent', async ({ page }) => {
    await signIn(page, CAMILA);
    // An individual seller's listing open to trade, not Camila's own.
    const get = async <T,>(procedure: string, input: unknown) => ((await (await page.request.get(`/api/trpc/${procedure}?input=${encodeURIComponent(JSON.stringify(input))}`)).json()) as { result: { data: T } }).result.data;
    const { results } = await get<{ results: { listingId: string; sellerKind: string }[] }>('discovery.search', { view: 'listings', area: { lat: 6.2442, lng: -75.5812, radiusKm: 300 }, page: 1, pageSize: 24 });
    let listingId: string | undefined;
    for (const r of results.filter((x) => x.sellerKind === 'individual')) {
      if ((await get<{ openToTrade: boolean }>('inventory.get', { listingId: r.listingId })).openToTrade) { listingId = r.listingId; break; }
    }
    test.skip(!listingId, 'the demo marketplace has no listing open to trade');
    await page.goto(`/ofertar/${listingId}`);
    const send = page.getByRole('button', { name: /Enviar oferta/i });
    await send.click();
    await expect(page.getByText('Agrega al menos una carta o una cantidad de dinero a tu oferta.').first()).toBeVisible();
  });

  test('a seller with a complete profile can edit it, prefilled, not a form that can only fail', async ({ page }) => {
    await signIn(page, VALENTINA);
    await page.goto('/vender/perfil');
    const form = page.getByRole('form', { name: 'Editar perfil de vendedor' });
    await expect(form).toBeVisible();
    await expect(form.getByLabel(/Nombre visible/i)).not.toHaveValue('');
    await expect(form.getByRole('button', { name: 'Guardar cambios' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Guardar perfil' })).toHaveCount(0);
  });
});

// Lote 3 (BACKLOG.md §4): the charts and the card page on a phone and an iPad.
async function firstCard(page: Page): Promise<string> {
  const input = encodeURIComponent(JSON.stringify({ filters: {}, page: 1, pageSize: 1 }));
  const body = (await (await page.request.get(`/api/trpc/catalog.browse?input=${input}`)).json()) as { result: { data: { entries: { catalogEntryId: string }[] } } };
  return body.result.data.entries[0]!.catalogEntryId;
}

test.describe('charts', () => {
  test('the price figures stay inside the chart wherever the finger or pointer is (BL-37)', async ({ page }) => {
    await page.goto(`/c/${await firstCard(page)}?periodo=365`);
    const plot = page.getByRole('slider', { name: /usa las flechas/ });
    await expect(plot).toBeVisible();
    const chart = await plot.boundingBox();
    const hit = await plot.locator('svg rect[fill="transparent"]').boundingBox();
    for (const at of [0.02, 0.3, 0.45, 0.6, 0.98]) {
      await page.mouse.move(hit!.x + hit!.width * at, hit!.y + hit!.height / 2);
      const tip = plot.locator('[class*="chartTip"]');
      await expect(tip).toBeVisible();
      const box = await tip.boundingBox();
      expect(box!.x, `figures at ${at}`).toBeGreaterThanOrEqual(chart!.x - 1);
      expect(box!.x + box!.width, `figures at ${at}`).toBeLessThanOrEqual(chart!.x + chart!.width + 1);
    }
  });

  test('in English, the one-year axis names the month (BL-37, CAT-02)', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('tezg.uiLanguage', 'en'));
    await page.goto(`/c/${await firstCard(page)}?periodo=365`);
    const plot = page.getByRole('slider');
    await expect(plot).toBeVisible();
    const ticks = await plot.locator('svg[class*="chartCanvas"] text').allTextContents();
    const months = ticks.filter((t) => /^[A-Z][a-z]{2} \d{4}$/.test(t));
    expect(months.length, ticks.join(' | ')).toBeGreaterThanOrEqual(2);
    expect(new Set(months).size).toBe(months.length);
    await plot.focus();
    await page.keyboard.press('End');
    await expect(plot).toHaveAttribute('aria-valuetext', /^[A-Z][a-z]{2} \d{4}, /);
  });

  test('the collection value history is the axed chart, not block characters or a bare line (BL-46)', async ({ page }) => {
    await signIn(page, CAMILA);
    const body = (await (await page.request.get(`/api/trpc/collections.list?input=${encodeURIComponent('{}')}`)).json()) as { result: { data: { collections: { collectionId: string }[] } } };
    await page.goto(`/coleccion/${body.result.data.collections[0]!.collectionId}/valor/historial?periodo=90`);
    const plot = page.getByRole('slider', { name: /Valor de la colección/ });
    await expect(plot).toBeVisible();
    const svg = await plot.locator('svg[class*="chartCanvas"]').boundingBox();
    expect(svg!.height).toBeGreaterThanOrEqual(200);
    expect(await plot.locator('svg[class*="chartCanvas"] text').allTextContents()).toContainEqual(expect.stringMatching(/^\$/));
    await expect(page.locator('.ascii-art')).toHaveCount(0);
  });

  test('on an upright iPad the card page has two columns (BL-39)', async ({ page }) => {
    test.skip((page.viewportSize()?.width ?? 0) < 768, 'one column on a phone');
    await page.goto(`/c/${await firstCard(page)}`);
    const columns = page.locator('main article > *');
    await expect(columns.nth(1)).toBeVisible();
    const [art, data] = [await columns.nth(0).boundingBox(), await columns.nth(1).boundingBox()];
    expect(data!.x).toBeGreaterThan(art!.x + art!.width - 1);
    expect(Math.abs(data!.y - art!.y)).toBeLessThan(40);
  });
});

async function firstCollection(page: Page): Promise<string> {
  const body = (await (await page.request.get(`/api/trpc/collections.list?input=${encodeURIComponent('{}')}`)).json()) as { result: { data: { collections: { collectionId: string }[] } } };
  return body.result.data.collections[0]!.collectionId;
}

test.describe('catalog and collections (Lote 3)', () => {
  test('on a phone the catalog filters fold under «Filtros» (BL-40)', async ({ page }) => {
    test.skip((page.viewportSize()?.width ?? 0) >= 640, 'the filters stay open from 640 px');
    await page.goto('/catalogo');
    const summary = page.locator('summary', { hasText: /^Filtros/ });
    await expect(summary).toBeVisible();
    await expect(page.getByRole('group', { name: 'Idioma' })).toBeHidden();
    await summary.click();
    await expect(page.getByRole('group', { name: 'Idioma' })).toBeVisible();
  });

  test('«Cerca de ti» says it shows Bogotá until a city is chosen (BL-43)', async ({ page }) => {
    await page.goto('/cerca');
    await expect(page.getByRole('status').filter({ hasText: 'Mostramos Bogotá mientras eliges' })).toBeVisible();
  });

  test('on the iPad on its side the binder cards are at least 120 px wide (BL-45)', async ({ page }) => {
    test.skip((page.viewportSize()?.width ?? 0) < 1024, 'the iPad on its side');
    await signIn(page, CAMILA);
    await page.goto(`/coleccion/${await firstCollection(page)}`);
    const pockets = page.locator('li[aria-label^="Posición "]');
    await expect(pockets.first()).toBeVisible();
    const widths = await pockets.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width).filter((w) => w > 0));
    expect(Math.min(...widths)).toBeGreaterThanOrEqual(120);
  });

  test('choosing a card in «Agregar carta» shows its form without hunting for it (BL-49)', async ({ page }) => {
    await signIn(page, CAMILA);
    await page.goto(`/coleccion/${await firstCollection(page)}/agregar`);
    await page.getByLabel('Buscar carta').fill('Charizard');
    await page.getByRole('button', { name: 'Buscar', exact: true }).click();
    await page.getByRole('button', { name: 'Elegir' }).first().click();
    const heading = page.locator('form[aria-label^="Agregar "]:not([aria-label="Agregar por enlace"]) h3');
    await expect(heading).toBeFocused();
    await expect(heading).toBeInViewport();
    await expect(page.locator('summary', { hasText: '¿No la encuentras? Agrégala por enlace' })).toBeVisible();
  });

  test('a year of collection value as a table scrolls in its own box (BL-50)', async ({ page }) => {
    await signIn(page, CAMILA);
    await page.goto(`/coleccion/${await firstCollection(page)}/valor/historial?periodo=365`);
    await page.getByRole('button', { name: 'Ver como tabla' }).click();
    const region = page.getByRole('region', { name: 'Valor de la colección, en tabla' });
    await expect(region).toBeVisible();
    const box = await region.boundingBox();
    expect(box!.height).toBeLessThanOrEqual(page.viewportSize()!.height * 0.7);
  });
});

// Lote 3, group 4 (BACKLOG.md §4): trading and selling. Every dialog is cancelled; nothing is sent.
test.describe('trading and selling (Lote 3)', () => {
  test('«Vender» is in the navigation for everyone (BL-56)', async ({ page }) => {
    await page.goto('/catalogo');
    const nav = isCompact(page)
      ? (await page.getByRole('button', { name: 'Menú' }).click(), page.getByRole('dialog', { name: 'Menú' }))
      : page.locator('header');
    await expect(nav.getByRole('link', { name: 'Vender', exact: true })).toBeVisible();
  });

  test('the card page leads to a sell form with the card chosen and a price guide (BL-60)', async ({ page }) => {
    await signIn(page, CAMILA);
    await page.goto(`/c/${await firstCard(page)}`);
    await page.getByRole('link', { name: 'Véndela o cámbiala' }).click();
    await expect(page).toHaveURL(/\/vender\/nueva\?carta=/);
    await expect(page.getByText(/Referencia: |La publicación más barata: /).first()).toBeVisible({ timeout: 15_000 });
  });

  test('the owner of a listing manages it from the listing itself (BL-60)', async ({ page }) => {
    await signIn(page, VALENTINA);
    await page.goto('/vender/publicaciones');
    const first = page.locator('a[href^="/publicacion/"]').first();
    await expect(first).toBeVisible({ timeout: 15_000 });
    await page.goto((await first.getAttribute('href'))!);
    await expect(page.getByText('Esta es tu publicación.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Editar precio o unidades' })).toBeVisible();
  });

  test('each trade row has its own name and says whose turn it is (BL-62)', async ({ page }) => {
    await signIn(page, VALENTINA);
    await page.goto('/actividad/intercambios');
    const rows = page.locator('main a[href^="/intercambios/"]');
    await expect(rows.first()).toBeVisible({ timeout: 15_000 });
    const names = (await rows.allTextContents()).map((t) => t.trim());
    expect(new Set(names).size, 'trade link names are unique').toBe(names.length);
    await expect(page.getByText(/^(Te toca|Esperando a .+|Esperando respuesta)$/).first()).toBeVisible();
  });

  test('rejecting or withdrawing an offer asks first (BL-63)', async ({ page }) => {
    for (const who of [VALENTINA, JULIAN, CAMILA]) {
      await page.context().clearCookies();
      await signIn(page, who);
      await page.goto('/actividad/intercambios');
      await page.locator('main h1').first().waitFor();
      await page.waitForLoadState('networkidle');
      const hrefs = await page.locator('main a[href^="/intercambios/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')!));
      for (const href of hrefs) {
        await page.goto(href);
        await expect(page.locator('main h1').first()).toBeVisible({ timeout: 15_000 });
        await page.waitForLoadState('networkidle');
        const action = page.getByRole('button', { name: /^(Rechazar|Retirar mi oferta)$/ });
        if (!(await action.first().isVisible())) continue;
        await action.first().click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toBeVisible();
        await expect(dialog.getByRole('heading')).toHaveText(/^¿(Rechazar la oferta|Retirar tu oferta)\?$/);
        await dialog.getByRole('button', { name: 'Volver' }).click();
        await expect(dialog).toHaveCount(0);
        await expect(action.first()).toBeFocused();
        return;
      }
    }
    test.skip(true, 'no open trade in the demo marketplace');
  });
});

// Lote 3, group 5 (BACKLOG.md §4): orders and messages.
test.describe('orders and messages (Lote 3)', () => {
  test('with the keyboard up the thread keeps room, and a failed send is in sight (BL-70, BL-71)', async ({ page }) => {
    await signIn(page, CAMILA);
    const inbox = (await (await page.request.get(`/api/trpc/messaging.inbox?input=${encodeURIComponent(JSON.stringify({ cursor: null }))}`)).json()) as { result: { data: { rows: { conversationId: string }[] } } };
    const first = inbox.result.data.rows[0];
    test.skip(!first, 'Camila has no conversation in the demo marketplace');
    await page.setViewportSize({ width: 390, height: 500 });
    await page.goto(`/mensajes/${first!.conversationId}`);
    const composer = page.locator('form[aria-label="Escribir mensaje"]');
    await expect(composer).toBeVisible({ timeout: 15_000 });
    const room = () => page.evaluate(() => {
      const header = document.querySelector('header')!;
      const pinned = ['sticky', 'fixed'].includes(getComputedStyle(header).position);
      const top = pinned ? header.getBoundingClientRect().bottom : 0;
      return document.querySelector('form[aria-label="Escribir mensaje"]')!.getBoundingClientRect().top - top;
    });
    expect(await room(), 'thread height above the composer (px)').toBeGreaterThanOrEqual(240);

    await page.route('**/api/trpc/messaging.send**', (route) => route.abort());
    await page.getByRole('textbox', { name: 'Mensaje' }).fill('Hola, ¿todavía la tienes?');
    await page.getByRole('button', { name: 'Enviar' }).click();
    const notice = composer.locator(':scope > :first-child');
    await expect(notice).toBeVisible();
    const onTop = await notice.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return Boolean(hit && el.contains(hit));
    });
    expect(onTop, 'the failure notice is not covered').toBe(true);
    await expect(page.getByRole('textbox', { name: 'Mensaje' })).toHaveValue('Hola, ¿todavía la tienes?');
  });

  test('a message with a web address shows it as a link (BL-74)', async ({ page }) => {
    // Nothing is sent: the thread is rendered from a stubbed answer.
    await signIn(page, CAMILA);
    const inbox = (await (await page.request.get(`/api/trpc/messaging.inbox?input=${encodeURIComponent(JSON.stringify({ cursor: null }))}`)).json()) as { result: { data: { rows: { conversationId: string }[] } } };
    const first = inbox.result.data.rows[0];
    test.skip(!first, 'Camila has no conversation in the demo marketplace');
    await page.route('**/api/trpc/messaging.thread**', async (route) => {
      const response = await route.fetch();
      const body = (await response.json()) as { result: { data: { messages: { body: string }[] } } };
      const last = body.result.data.messages.at(-1);
      if (last) last.body = 'Fotos aquí: https://example.com/fotos/carta.';
      await route.fulfill({ response, json: body });
    });
    await page.goto(`/mensajes/${first!.conversationId}`);
    const link = page.getByRole('link', { name: 'https://example.com/fotos/carta' });
    await expect(link).toBeVisible({ timeout: 15_000 });
    await expect(link).toHaveAttribute('rel', /noopener/);
  });
});

// Lote 3, group 6 (BACKLOG.md §4): the shop desk, the admin panel and reviews. Nothing is written: every form here is
// refused by the client, and the rejected status is a stubbed answer.
const ADMIN = ['admin.demo@tezg.test', 'clave-demo-admin'] as const;
const LUCIA = ['lucia.demo@tezg.test', 'clave-demo-lucia'] as const;
const FELIPE = ['buho.demo@tezg.test', 'clave-demo-buho'] as const;

test.describe('shop, admin and reviews (Lote 3)', () => {
  test('a commission rate without a date says so at the field (BL-85)', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await signIn(page, ADMIN);
    await page.goto('/admin/comisiones');
    const form = page.getByRole('form', { name: 'Programar tarifa' });
    await expect(form).toBeVisible({ timeout: 15_000 });
    await form.getByLabel('Nueva tarifa (%)').fill('9');
    await form.getByRole('button', { name: 'Programar' }).click();
    await expect(form.getByText('Elija la fecha y la hora desde la que rige la tarifa.')).toBeVisible();
    await expect(page.locator('#rate-from')).toBeFocused();
    expect(errors).toEqual([]);
  });

  test('rejecting an application asks for a reason, none chosen for the reviewer (BL-82)', async ({ page }) => {
    // Opening an application is an audited command (AD-VER-2), so the application is a stubbed answer.
    await page.route('**/api/trpc/verification.getApplicationForReview**', (route) => route.fulfill({ json: { result: { data: {
      applicationId: 'stub', businessId: 'stub', businessName: 'Tienda de prueba', city: 'Bogotá',
      externalPresenceUrl: 'https://example.com/tienda', submittedAt: '2026-12-01T15:00:00.000Z', status: 'Pending',
      legalIdentity: { type: 'NIT', number: '900123456-7' }, documents: [],
    } } } }));
    await signIn(page, ADMIN);
    await page.goto('/admin/solicitudes/stub');
    await page.getByRole('button', { name: 'Rechazar', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('radio', { checked: true })).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Rechazar solicitud' }).click();
    await expect(dialog.getByText('Elija un motivo.')).toBeVisible();
  });

  test('a shop with no commission balance is told its listings are paused (BL-79)', async ({ page }) => {
    await signIn(page, LUCIA);
    await page.goto('/tienda/pedidos');
    await expect(page.getByText('Tus publicaciones están pausadas')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('link', { name: 'Recargar saldo' }).first()).toBeVisible();
  });

  test('a rejected application gives the reason in words and the way back (BL-78)', async ({ page }) => {
    await page.route('**/api/trpc/verification.myStatus**', (route) => route.fulfill({ json: { result: { data: {
      status: 'Rejected', applicationId: 'stub', barred: false, reapplyNotBefore: '2020-01-01T00:00:00.000Z',
      decision: { outcome: 'allowed', humanMessage: 'IncompleteDocuments 2020-01-01T00:00:00.000Z', citations: [{ inputs: { reasonCode: 'IncompleteDocuments' } }] },
    } } } }));
    await signIn(page, FELIPE);
    await page.goto('/tienda/estado');
    await expect(page.getByText('Su solicitud no fue aprobada')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Faltan documentos o no se pueden leer.')).toBeVisible();
    await expect(page.getByText('Puede volver a solicitar ahora.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Volver a solicitar' })).toBeVisible();
    await expect(page.getByText('IncompleteDocuments')).toHaveCount(0);
  });

  test('a new review starts with no stars and asks for them (BL-87)', async ({ page }) => {
    await signIn(page, CAMILA);
    await page.goto('/resenas/demovalentinax0000000000');
    await expect(page.getByText('Sin elegir')).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: 'Publicar reseña' }).click();
    await expect(page.getByText('Elige una calificación de 1 a 5 estrellas.')).toBeVisible();
    await expect(page.locator('#review-rating')).toBeFocused();
  });
});

// Lote 3, transversal copy (BACKLOG.md §4): the strings the QA pass found must not come back on the pages it walked.
test.describe('copy (Lote 3)', () => {
  const BAD = /Tú ofreció|a\. m\.\.|p\. m\.\.|\b1 elementos\b|\b1 caracteres\b/;
  for (const who of [CAMILA, JULIAN]) {
    test(`${who[0].split('.')[0]} never reads «Tú ofreció», «a. m..» or «1 elementos» (BL-28, BL-21)`, async ({ page }) => {
      test.setTimeout(90_000);
      await signIn(page, who);
      const visited: string[] = [];
      const read = async (path: string) => {
        await page.goto(path);
        await expect(page.locator('main h1').first()).toBeVisible({ timeout: 15_000 });
        await page.waitForTimeout(1_000); // the pages poll, so the network never goes idle
        visited.push(path);
        expect(await page.locator('body').innerText(), path).not.toMatch(BAD);
      };
      for (const path of ['/cuenta', '/actividad/intercambios', '/actividad/pedidos', '/mensajes', '/coleccion']) await read(path);
      for (const [list, prefix] of [['/actividad/intercambios', '/intercambios/'], ['/actividad/pedidos', '/pedidos/'], ['/mensajes', '/mensajes/']] as const) {
        await page.goto(list);
        await expect(page.locator('main h1').first()).toBeVisible({ timeout: 15_000 });
        await page.waitForTimeout(1_000);
        const links = page.locator(`main a[href^="${prefix}"]`);
        if (await links.count() > 0) await read((await links.first().getAttribute('href'))!);
      }
      expect(visited.length, visited.join(', ')).toBeGreaterThanOrEqual(6);
    });
  }
});
