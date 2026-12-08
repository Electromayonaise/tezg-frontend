// Group 5 of QA batch 2: two confirmations on a page name themselves apart (BL-25), a floating disclosure closes with
// Escape and returns focus (BL-27), and a password can be shown (BL-17).
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ConfirmDialog } from './ConfirmDialog';
import { TextField } from './TextField';
import { useDisclosure } from './useDisclosure';

describe('ConfirmDialog', () => {
  it('gives each dialog its own title id', () => {
    render(<>
      <ConfirmDialog open title="¿Eliminar A?" confirmLabel="Eliminar" onConfirm={() => {}} onCancel={() => {}}><p>A</p></ConfirmDialog>
      <ConfirmDialog open title="¿Eliminar B?" confirmLabel="Eliminar" onConfirm={() => {}} onCancel={() => {}}><p>B</p></ConfirmDialog>
    </>);
    const [a, b] = screen.getAllByRole('dialog');
    expect(a?.getAttribute('aria-labelledby')).not.toBe(b?.getAttribute('aria-labelledby'));
    expect(screen.getByRole('dialog', { name: '¿Eliminar B?' })).toBe(b);
  });
});

function Menu() {
  const ref = useDisclosure();
  return <><details ref={ref} open><summary>Opciones</summary><button type="button">Cambiar nombre</button></details><p>fuera</p></>;
}

describe('useDisclosure', () => {
  it('closes on Escape, back on its summary, and on a press outside', () => {
    const { container } = render(<Menu />);
    const details = container.querySelector('details')!;
    screen.getByRole('button', { name: 'Cambiar nombre' }).focus();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(details.open).toBe(false);
    expect(screen.getByText('Opciones')).toHaveFocus();
    details.open = true;
    fireEvent.pointerDown(screen.getByText('fuera'));
    expect(details.open).toBe(false);
  });
});

describe('TextField reveal', () => {
  it('shows and hides the password with a pressed toggle', async () => {
    const user = userEvent.setup();
    render(<TextField label="Contraseña" type="password" reveal />);
    const input = screen.getByLabelText('Contraseña');
    const toggle = screen.getByRole('button', { name: 'Mostrar contraseña' });
    expect(input).toHaveAttribute('type', 'password');
    await user.click(toggle);
    expect(input).toHaveAttribute('type', 'text');
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
  });
});

function Elsewhere() {
  const ref = useDisclosure();
  return <><details ref={ref} open><summary>Opciones</summary></details><input aria-label="Buscar" /></>;
}

describe('useDisclosure from outside', () => {
  it('closes on an Escape pressed elsewhere but leaves focus where it was', () => {
    const { container } = render(<Elsewhere />);
    const field = screen.getByLabelText('Buscar');
    field.focus();
    fireEvent.keyDown(field, { key: 'Escape' });
    expect(container.querySelector('details')!.open).toBe(false);
    expect(field).toHaveFocus();
  });
});
