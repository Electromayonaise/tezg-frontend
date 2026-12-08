// The field map of useAction (QA 2026-12, BL-21): server paths reach their own input with the visible label, and an
// issue with no field of its own still reaches the banner.
import { describe, expect, it } from 'vitest';
import type { Decision } from '../../api/errors';
import { bannerRefusal, fieldFor, plainIssue, summaryItems, type FieldMap } from './useAction';

const FIELDS: FieldMap = {
  documents: { id: 'app-docs', label: 'Documentos' },
  paymentInstructions: { id: 'app-bank', label: 'Datos de pago' },
  'paymentInstructions.holderName': { id: 'app-holder', label: 'Titular' },
};
const DECISION = { outcome: 'rejected', reasonCode: 'RequestValidationFailed', humanMessage: 'Revisa los datos.', citations: [], occurredAt: '' } as unknown as Decision;

describe('fieldFor', () => {
  it('takes the exact path, else its nearest parent', () => {
    expect(fieldFor(FIELDS, 'paymentInstructions.holderName')?.id).toBe('app-holder');
    expect(fieldFor(FIELDS, 'paymentInstructions.accountNumber')?.id).toBe('app-bank');
    expect(fieldFor(FIELDS, 'documents.0')?.key).toBe('documents');
    expect(fieldFor(FIELDS, 'city')).toBeUndefined();
  });
});

describe('summaryItems', () => {
  it('names each problem by its label, links it to its input and drops repeats', () => {
    const issues = [
      { field: 'paymentInstructions.holderName', issue: 'no puede quedar vacío' },
      { field: 'paymentInstructions.holderName', issue: 'no puede quedar vacío' },
      { field: 'city', issue: 'no es válido' },
    ];
    expect(summaryItems(issues, FIELDS)).toEqual([{ fieldId: 'app-holder', message: 'Titular: no puede quedar vacío' }]);
  });
});

describe('bannerRefusal', () => {
  it('keeps every issue for a page without a field map, so nothing is swallowed', () => {
    expect(bannerRefusal(DECISION, [{ field: 'x', issue: 'no es válido' }], undefined)?.humanMessage).toBe('Revisa los datos. no es válido');
  });
  it('shows no banner when every issue has its field, and only the loose ones otherwise', () => {
    expect(bannerRefusal(DECISION, [{ field: 'documents', issue: 'falta' }], FIELDS)).toBeNull();
    expect(bannerRefusal(DECISION, [{ field: 'documents', issue: 'falta' }, { field: 'city', issue: 'no es válido' }], FIELDS)?.humanMessage)
      .toBe('Revisa los datos. no es válido');
  });
  it('passes a refusal without issues through', () => {
    expect(bannerRefusal(DECISION, [], FIELDS)).toBe(DECISION);
  });
});

describe('plainIssue', () => {
  it('reads a bound of one as a person would', () => {
    expect(plainIssue('debe tener al menos 1 caracteres')).toBe('no puede quedar vacío');
    expect(plainIssue('debe tener al menos 1 elementos')).toBe('falta al menos uno');
    expect(plainIssue('debe tener como máximo 1 caracteres')).toBe('debe tener como máximo 1 carácter');
    expect(plainIssue('debe tener al menos 10 caracteres')).toBe('debe tener al menos 10 caracteres');
  });
});
