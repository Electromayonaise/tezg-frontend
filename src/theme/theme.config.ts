// The whole theme configuration (FRONTEND_PLAN.md §6, THEMES.md). Adding a look is one token file and one
// entry here. Phase 1 uses `label`, `modes` and `fonts`; the backgrounds and variants are wired in Phase 2.
export const themes = {
  classic: {
    label: 'Día y noche',
    modes: ['light', 'dark'],
    fonts: { body: 'Archivo', display: 'Archivo Expanded', code: 'Martian Mono' },
    background: { landing: 'ShapeGrid', app: null },
    variants: {},
  },
  crt: {
    label: 'CRT / VHS',
    modes: ['dark'],
    fonts: { body: 'Martian Mono', display: 'VT323', code: 'Martian Mono' },
    background: { landing: 'CRTWarp', app: 'GradientASCII' },
    variants: {
      CardArt: 'AsciiArt',
      ValuationChart: 'AsciiChart',
      Loader: 'TrackingBar',
      Frame: 'BoxFrame',
      CollectionTile: 'TapeSpine',
      NotAvailable: 'BlueScreen',
    },
  },
} as const;

export type ThemeName = keyof typeof themes;
export type Mode = 'light' | 'dark';
export type Effects = 'full' | 'reduced' | 'off';

// The brand manual: the marketplace is label white by day and tape black by night; CRT/VHS is the optional look.
export const defaultTheme: ThemeName = 'classic';
export const THEME_NAMES = Object.keys(themes) as ThemeName[];
export const EFFECTS: readonly Effects[] = ['full', 'reduced', 'off'];
