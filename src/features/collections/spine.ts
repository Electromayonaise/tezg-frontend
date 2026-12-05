// Each binder keeps one colour for its spine, derived from its id, so it reads the same in the rail and on the shelf.
const SPINES = ['var(--chroma-1)', 'var(--chroma-2)', 'var(--chroma-3)', '#FFC56B', '#8CF5B5', '#7AA8FF'] as const;

export function spineColor(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return SPINES[h % SPINES.length]!;
}
