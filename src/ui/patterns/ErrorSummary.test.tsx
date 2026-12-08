// The summary takes focus after a submit, never while the person is filling the form (QA batch 2 review).
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { ErrorSummary } from './ErrorSummary';

function Form() {
  const [tried, setTried] = useState(false);
  const [ok, setOk] = useState(false);
  const items = tried && !ok ? [{ fieldId: 'c', message: 'Acepte el aviso' }] : [];
  return (
    <>
      <ErrorSummary items={items} />
      <form aria-label="F" onSubmit={(e) => { e.preventDefault(); setTried(true); }}>
        <input id="c" type="checkbox" aria-label="Acepto" checked={ok} onChange={(e) => setOk(e.target.checked)} />
        <button type="submit">Enviar</button>
      </form>
    </>
  );
}

describe('ErrorSummary focus', () => {
  it('focuses on submit, and not when an item comes back while editing', () => {
    render(<Form />);
    fireEvent.submit(screen.getByRole('form', { name: 'F' }));
    expect(screen.getByRole('group')).toHaveFocus();
    const box = screen.getByLabelText('Acepto');
    fireEvent.click(box);
    expect(screen.queryByRole('group')).toBeNull();
    box.focus();
    fireEvent.click(box);
    expect(screen.getByRole('group')).toBeInTheDocument();
    expect(box).toHaveFocus();
  });
});
