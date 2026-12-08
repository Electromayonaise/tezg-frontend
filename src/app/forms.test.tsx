// A 400 with field issues on a real page (QA 2026-12, BL-21, SHOP-12): the summary takes focus, names each field by
// its label, and its links move focus to that field, which shows its own error.
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { procedure, refusal } from '../api/mocks/contract';
import { DEMO_ACCOUNTS, resetMockSession } from '../api/mocks/handlers';
import { renderAt } from '../test/render';
import { server } from '../test/server';

const ANDRES = DEMO_ACCOUNTS.find((a) => a.email === 'andres.demo@tezg.test')!;

describe('/tienda/pagos after a refusal with field issues', { timeout: 20_000 }, () => {
  beforeEach(() => resetMockSession(ANDRES));
  afterEach(() => resetMockSession(null));

  it('focuses the summary, names the fields and links each to its input', async () => {
    server.use(procedure('verification.updatePaymentInstructions', () => refusal('RequestValidationFailed', 400, 'Revise los datos.', {
      issues: [
        { field: 'instructions.accountNumber', issue: 'debe tener al menos 6 caracteres' },
        { field: 'instructions.holderName', issue: 'debe tener al menos 1 caracteres' },
      ],
    })));
    const user = userEvent.setup();
    renderAt('/tienda/pagos');
    await user.click(await screen.findByRole('button', { name: 'Guardar' }, { timeout: 10_000 }));

    const summary = await screen.findByRole('group', { name: 'Revise 2 campos antes de continuar:' });
    expect(summary).toHaveFocus();
    await user.click(screen.getByRole('link', { name: 'Titular: no puede quedar vacío' }));
    const holder = screen.getByLabelText('Titular');
    expect(holder).toHaveFocus();
    expect(holder).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Número de cuenta')).toHaveAttribute('aria-invalid', 'true');
    expect(document.activeElement).not.toBe(document.body);
  });
});
