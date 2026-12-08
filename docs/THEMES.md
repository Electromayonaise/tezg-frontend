# TEZG themes

Status: implemented. Agreed 2026-11-14; Classic revised 2026-12-04 with the brand manual.

This file is the source of truth for colour, surface and theme decisions in the frontend. It replaces the colour tokens and the flat-surface rule of `backend/_bmad-output/planning-artifacts/ux/DESIGN.md`. Section 6 lists what still applies from that file.

## 1. The three looks

| Look | `data-theme` | `data-mode` | For |
|---|---|---|---|
| Classic Day | `classic` | `light` | The serious, professional view in daylight |
| Classic Night | `classic` | `dark` | The same view at night |
| CRT/VHS | `crt` | (always dark) | The brand view: a purple terminal played back from a VHS tape |

- **Default**: a first-time visitor sees Classic, following the device for Day or Night (revised 2026-12-04; it was CRT/VHS). The switch is in the header on every page.
- **Classic mode**: follows the device (`prefers-color-scheme`) until the person picks light or dark.
- **Persistence**: the choice is stored locally and applied by an inline script before first paint, so the wrong look never flashes. A `?theme=` parameter overrides it for shared links.
- **Effects**: `data-effects="full|reduced|off"` is a separate setting, defaulting from `prefers-reduced-motion`. It matters most in CRT/VHS.

## 2. Token contract

Components read only these semantic tokens. Every look must define all of them; a gate fails the build if one is missing.

| Group | Tokens |
|---|---|
| Surface | `--surface-base`, `--surface-raised`, `--surface-sunken`, `--surface-overlay` |
| Ink | `--ink-primary`, `--ink-secondary`, `--ink-disabled`, `--ink-on-accent` |
| Action | `--accent`, `--accent-pressed`, `--accent-soft` |
| Contrast | `--contrast`, `--contrast-fill`, `--contrast-soft` |
| Line | `--border-hairline`, `--border-strong`, `--focus-ring` |
| State | `--status-confirmed`, `--status-pending`, `--status-error`, `--status-inert` |
| Trend | `--trend-positive`, `--trend-negative` |
| Shape | `--radius-sm`, `--radius-md`, `--radius-lg`, `--elevation-1`, `--elevation-2`, `--frame-style` |
| Type | `--font-body`, `--font-display`, `--font-code`, plus the six type roles of DESIGN.md |

## 3. Classic: Day and Night

Revised 2026-12-04 with the brand manual ("Retro-futurista refinado"). Classic is the studio print of the tape: a white page, hairlines, a 12-column grid and one violet for action. Contrast teal replaces the old mint. The CRT look keeps the tape itself.

### Day

Ratios are against `--surface-base` / `--surface-sunken`.

| Token | Value | Contrast | Use |
|---|---|---|---|
| `--surface-base` / `--surface-raised` / `--surface-overlay` | `#FFFFFF` | | Page, cards, dialogs: one white, separated by hairlines |
| `--surface-sunken` | `#F3F1F6` | | Inputs, wells |
| `--ink-primary` | `#17111F` | 18.5 / 16.5 | Text, prices |
| `--ink-secondary` | `#625A73` | 6.5 / 5.8 | Metadata, labels |
| `--ink-disabled` | `#A9A2B6` | | Graphics only, never text |
| `--accent` | `#5B2BE0` | 7.3 / 6.5 | Primary buttons, links, selection |
| `--accent-pressed` | `#4A1FC2` | | Pressed and hover |
| `--accent-soft` | `#EEE9FC` | | Selected rows, chips |
| `--ink-on-accent` | `#FFFFFF` | 7.3 on accent | Button text |
| `--contrast` | `#0B6E61` | 6.1 / 5.5 | Teal as text and icons |
| `--contrast-fill` | `#36E2CF` | | Teal as a fill (chroma 3) |
| `--contrast-soft` | `#DDF7F3` | | Teal tint |
| `--border-hairline` | `#E6E2EC` | | Dividers, card edges |
| `--border-strong` | `#7A7290` | 4.5 / 4.0 | Control outlines, band rules |
| `--status-confirmed` / `-pending` / `-error` | `#37701B` / `#8A5F10` / `#B3384A` | 6.0 / 5.6 / 5.9 | States, always with a label |

### Night

Ratios are against `--surface-base` / `--surface-raised` / `--surface-overlay`. Night is also "tape black": the landing hero and closing band redefine these tokens in Day too.

| Token | Value | Contrast | Use |
|---|---|---|---|
| `--surface-base` | `#0E0A14` | | Page |
| `--surface-raised` | `#181222` | | Cards, tables |
| `--surface-sunken` | `#0A0710` | | Inputs, wells |
| `--surface-overlay` | `#1F1830` | | Dialogs, menus |
| `--ink-primary` | `#F5F2FA` | 17.7 / 16.5 / 15.4 | Text, prices |
| `--ink-secondary` | `#9A91AE` | 6.6 / 6.1 / 5.7 | Metadata, labels |
| `--accent` | `#B69CFF` | 8.6 / 8.0 / 7.5 | Primary buttons, links (chroma 1) |
| `--ink-on-accent` | `#0E0A14` | 8.6 on accent | Button text is dark on the light violet |
| `--contrast` | `#36E2CF` | 12.1 / 11.3 / 10.5 | Teal as text, icons and fill |
| `--border-hairline` | `#2A2236` | | Dividers |
| `--border-strong` | `#6E6585` | 3.6 / 3.4 / 3.1 | Control outlines |
| `--status-confirmed` / `-pending` / `-error` | `#9BD86A` / `#E0B15A` / `#FF8A9B` | 11.6 / 9.9 / 8.7 | States, always with a label |

### Chroma

`--chroma-1` `#B69CFF`, `--chroma-2` `#FF5CA8`, `--chroma-3` `#36E2CF` are the three tape stripes of the wordmark's E. They appear together only on tape black: the spectrum wordmark and the 9 px tracking stripe under the landing hero and close. They never mark a state and never fill a control.

### Surfaces and shape

- Flat, not soft: radii are 2 px / 4 px / 4 px; `--elevation-1` is a hairline ring, `--elevation-2` adds one long shadow for dialogs only.
- Card art keeps the printed card's corner, `--radius-card` (4.8 % / 3.4 %).
- No page wash, no glow, no gradient on a control. Hierarchy comes from the grid, hairlines and type size.

### Type

- **Archivo Variable** (width axis) for body and headings. Headings run at 800 weight and expanded width; the third level at 700 and 112.5 % width.
- **Martian Mono Variable** for codes, data labels (`SV3.5 · 006`) and the `code` role.
- Both are self-hosted (`@fontsource-variable`) under the OFL.

### Spacing

`--space-1` to `--space-12` as before, plus `--space-16` (4 rem) for landing bands.

### Cascade layers

The order is `tokens, base, components`, declared at the top of `tokens.css`, and `src/main.tsx` imports the theme stylesheets before anything else. A layer's rank is fixed where it is first named: if a CSS Module (`@layer components`) loads first, every component rule loses to `base`.

## 4. CRT/VHS: purple phosphor tape

### The idea

A collector filmed their binder on a camcorder in 1996, and you are watching the tape on an old monitor. The interface is the on-screen display of that VCR drawn over a purple phosphor terminal. Everything is text, frames are drawn with characters, and the picture carries the small defects of magnetic tape.

It is the brand's voice, so it gets the landing page. It must still be a usable marketplace: every price, state and button is as legible as in Classic.

### Palette

Ratios are against the screen `#0D0714` / window `#150B22`.

| Token | Value | Contrast | Use |
|---|---|---|---|
| `--surface-base` | `#0D0714` | | The screen |
| `--surface-raised` | `#150B22` | | Windows: cards, tables, dialogs |
| `--ink-primary` | `#C9A7FF` | 9.9 / 9.5 | Phosphor text |
| `--ink-secondary` | `#9F84E3` | 6.5 / 6.2 (5.6 on accent-soft; BL-11) | Dim text, labels |
| `--ink-bright` (maps to `--accent`) | `#F3E8FF` | 16.8 / 16.1 | Headings, key figures, button labels |
| `--ink-on-accent` | `#0D0714` | 9.9 on phosphor | Inverse-video buttons |
| `--contrast` | `#7CF0D8` | 14.5 | Mint highlight, same role as in Classic |
| `--border-strong` | `#6B4FB0` | 3.2 | Box-drawing frames |
| `--status-confirmed` | `#8CF5B5` | 15.0 | `[OK]` |
| `--status-pending` | `#FFC56B` | 12.7 | `[..]` |
| `--status-error` | `#FF7A90` | 8.0 | `[!!]` |
| `--status-inert` | `#9F84E3` | 6.5 | `[--]` |
| Fringe magenta, cyan | `#FF4FD8`, `#4FE3FF` | | Effects only, never a UI colour |
| Blue screen | `#2A1FC7` with `#FFFFFF` | 9.9 | "SIN SEÑAL" pages |

A second phosphor, amber on the same purple-black, can be added later as a token set without touching components.

### Type

- **Body**: Martian Mono. A terminal face that stays readable in long text and tables.
- **Display and on-screen text**: VT323, the bitmap terminal face, for headings, the on-screen display and the wordmark. It is too coarse for body text below 18 px.
- Labels are uppercase. Numbers are tabular by nature.

### Frames and controls

| Element | Rendering |
|---|---|
| Card, table, dialog, banner | A window with a box-drawing frame (`┌─┐│└┘`), drawn in CSS so the DOM is unchanged |
| Primary button | Inverse video: `[ COMPRAR ]` in dark on phosphor |
| Secondary button | `[ CONTACTAR ]` in phosphor on the screen |
| Destructive button | `[ ELIMINAR ]` in the error colour, framed |
| Checkbox, radio | `[x]` `[ ]` and `(•)` `( )` |
| Input | A `>` prompt and a block cursor |
| Focus | The normal ring plus an inverse-video block, so it is unmistakable |
| State | `[OK]`, `[..]`, `[!!]`, `[--]`, always followed by the same text label as Classic |
| Explainability banner | A framed window titled with the outcome; the "¿Por qué?" disclosure lists inputs as `clave: valor` lines |
| Breadcrumb | A status line: `tezg@co:~/catalogo$` |

### The VHS layer

These sit above the terminal as decoration. All are `aria-hidden`, ignore the pointer, and scale with the effects setting.

| Artefact | What it looks like | Where |
|---|---|---|
| Scanlines | Fine horizontal lines, darkening at most 8 % | Whole screen |
| Colour fringe | Magenta on the left edge and cyan on the right of glyphs, 1 px | Headings and on-screen display only, never body text |
| Tracking band | A band of horizontally displaced lines drifting up the screen about every 9 s | Whole screen; a short burst on route change |
| Head-switching noise | A thin jittering strip along the bottom edge | Bottom 6 px of the viewport |
| Tape grain | Soft moving luma noise, at most 6 % opacity | Whole screen |
| Colour bleed | Saturated blocks smear 1–2 px to the right | Images and filled buttons |
| Dropouts | Rare white specks on one line | Landing page only |
| Curvature and vignette | A slight barrel curve and darker corners | Landing hero only, through CRTWarp |
| Pause jitter | The frozen-frame wobble line | On anything paused |

### On-screen display vocabulary

The VCR's words become part of the interface. They are decoration beside the Spanish label, never the only label, because the product is in es-CO and screen readers must hear the real name.

| Display | Means | Appears |
|---|---|---|
| `PLAY ▶` | The page is live | Top-left corner of the landing and collection pages |
| `REC ●` | Something is being written | Uploading a comprobante or proof, publishing a listing, sending an offer |
| `PAUSE ❙❙` | Waiting, not broken | A paused listing, a muted conversation |
| `STOP ■` | Ended | Cancelled or expired orders and trades |
| `◀◀ REW` `FF ▶▶` | Previous and next | Pagination and binder pages |
| `EJECT ⏏` | Leave | Sign out |
| `TRACKING ▮▮▮▮▯▯▯` | Adjusting the picture | Loading, in place of a spinner |
| `CH 01` … `CH 05` | Which channel you are on | The five roots: Catálogo, Cerca de ti, Mi colección, Actividad, Cuenta |
| `SP` `LP` `EP` | Tape speed, meaning picture quality | The effects setting: SP is clean (`off`), LP is `reduced`, EP is `full` |
| Date stamp | A camcorder date in the corner: `NOV 14 2026  6:19 PM` | Landing and collection pages, in Bogotá time |
| `SIN SEÑAL` | Nothing to show | Not available, 404 and lost connection, on the blue screen |

There is no tape counter and no countdown. Deadlines stay absolute times, as in Classic.

### Signature moments

- **Power-on**: once per session on the landing page, the tube warms up and the picture snaps in, in at most 1.2 s. It can be skipped and never plays under reduced motion.
- **Blue screen**: "No disponible" and lost-connection pages are the VCR's blue screen with white text and one action.
- **Tapes on a shelf**: collections are drawn as VHS spines with a handwritten label showing the name and card count. Opening one "plays" it into the binder.
- **Card art**: images render as ASCII in phosphor purple from the real picture. Every card has a "ver imagen original" control, which shows the real image with a light tape filter at `full` and untouched at `off`.
- **Charts**: the valuation line is drawn in block and braille characters, with the same "Ver como tabla" toggle.

### Effects levels

| Level | Shown as | Includes |
|---|---|---|
| `full` | `EP` | Everything above, animated |
| `reduced` | `LP` | Static scanlines and grain, fringe on headings, no tracking band, no jitter, no power-on. The default when the device asks for reduced motion |
| `off` | `SP` | A sharp, still terminal: palette, type and frames only |

### Safety limits

- Nothing flashes more than three times a second, and no large area changes brightness abruptly.
- Fringe and glow never touch body text, and no overlay lowers text contrast below 4.5:1, measured with the overlay applied.
- One WebGL context at a time, paused off-screen and when the tab is hidden.
- No sound.

## 5. States in every look

The four-class mapping of DESIGN.md is unchanged; only the colours and glyphs differ.

| Class | Classic | CRT/VHS | Examples |
|---|---|---|---|
| confirmed | Filled leaf-green dot | `[OK]` | Approved, paid, closed, accepted |
| pending | Filled ochre dot | `[..]` | Awaiting payment, open offer, stale price, unread |
| error | Filled rose dot | `[!!]` | Rejected, refused, negative balance |
| inert | Hollow grey ring | `[--]` | Paused, withdrawn, hidden, expired, cancelled |

The dot or glyph is always followed by a text label. Trends keep `▲` and `▼` with a signed percentage. Ledger amounts keep `+` and `−`, never colour.

## 6. What still applies from DESIGN.md

**Replaced by this file**: the eleven colour tokens and their rationale, the "one accent colour" rule (Classic has violet for action and mint for contrast), the flat no-shadow rule, the radii, and the assumption of a single theme.

**Still in force, in every look**:

- The component inventory and what each component must contain.
- The four-class state mapping and "colour never carries meaning alone".
- The type roles, and `code` only on admin and developer surfaces.
- The explainability banner's parts and its place directly above the control it explains.
- Signs on ledger amounts, USD on its own line with its TRM date, dashed stale chart segments, a table beside every chart.
- No codes or internal names on buyer and seller surfaces.
- Everything in EXPERIENCE.md: states, forms, navigation, voice, formats and the accessibility floor.

## 7. Backgrounds per look

One animated background at a time, and none behind dense data such as tables, forms and the binder.

| Surface | Classic | CRT/VHS |
|---|---|---|
| Landing hero | ShapeGrid in lavender and mint | CRTWarp with the power-on |
| Inner pages | None; the page wash | GradientASCII, dimmed |
| Sign-in and sign-up | ShapeGrid, subtle | GradientASCII |
| "Cerca de ti" header | Topography in lavender | Topography as phosphor contour lines |
| Empty states | Waves, very faint | None; a framed message |
| Not available, 404 | None | Blue screen |

## 8. Gates

- **Completeness**: every token in section 2 is defined for all three looks.
- **Contrast**: every text token reaches 4.5:1 on every surface it may sit on, and every control outline 3:1. The ratios in this file were computed, not estimated, and the gate recomputes them.
- **Parity**: the DOM and accessibility tree are identical across looks, checked by running the same tests and axe scans on all three.
- **Motion**: with effects `off`, no element animates.
