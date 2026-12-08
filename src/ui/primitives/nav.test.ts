import { describe, expect, it } from 'vitest';
import { currentLink } from './nav';

describe('currentLink (QA 2026-12, BL-20)', () => {
  const admin = ['/admin/solicitudes', '/admin/catalogo', '/admin/catalogo/entregas'];
  const dev = ['/dev', '/dev/api', '/lab'];

  it('keeps the area marked on a detail page under it', () => {
    expect(currentLink('/admin/solicitudes/abc123', admin)).toBe('/admin/solicitudes');
  });

  it('prefers the most specific link', () => {
    expect(currentLink('/admin/catalogo/entregas', admin)).toBe('/admin/catalogo/entregas');
    expect(currentLink('/admin/catalogo', admin)).toBe('/admin/catalogo');
    expect(currentLink('/dev/api', dev)).toBe('/dev/api');
    expect(currentLink('/dev', dev)).toBe('/dev');
  });

  it('does not match a sibling that only shares the first letters', () => {
    expect(currentLink('/admin/catalogos', admin)).toBeUndefined();
  });

  it('ignores a trailing slash and a query string', () => {
    expect(currentLink('/dev/', ['/dev?x=1', '/lab'])).toBe('/dev?x=1');
  });
});
