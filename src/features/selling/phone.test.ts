// The seller's WhatsApp number (QA 2026-12, VEN-05): a Colombian cell as people type it.
import { describe, expect, it } from 'vitest';
import { colombianPhone } from './SellingPages';

describe('colombianPhone', () => {
  it('accepts a cell number with spaces or without +57', () => {
    expect(colombianPhone('315 765 4321')).toBe('+573157654321');
    expect(colombianPhone('573157654321')).toBe('+573157654321');
    expect(colombianPhone('+57 315 765 4321')).toBe('+573157654321');
    expect(colombianPhone('12345')).toBe('12345');
  });
});
