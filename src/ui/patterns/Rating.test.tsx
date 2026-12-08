// Review stars to the nearest half (QA 2026-12, BL-12: REV-03, MAY-15).
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Stars } from './Rating';

describe('Stars', () => {
  it('draws 4,5 as four and a half stars', () => {
    const { container } = render(<Stars value={4.5} />);
    const [on, off] = [container.textContent?.length, container.querySelectorAll('span span').length];
    expect(on).toBe(5);
    expect(off).toBe(2);
    expect(screen.getByRole('img', { name: '4,5 de 5' })).toBeInTheDocument();
  });
});
