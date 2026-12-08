// Running a command from a page (EXPERIENCE.md → Forms, State Patterns): the button is pending only while its own
// request runs; a refusal becomes an explainability banner above the control, announced assertively (render it with
// `focusOnMount`, so focus moves to it); a lost connection or a 5xx becomes a transport message with no automatic retry. Field issues
// (RequestValidationFailed, MissingRequiredField) come back per field for the form to show.
//
// A form passes `fields`, the map from the server's field path to its input id and visible label: then `summary` is
// the ErrorSummary's items ("Celular de contacto: no tiene el formato esperado", each linked to its input) and
// `fieldError(path)` the message under that input. An issue the map has no field for, and every issue of a page
// without `fields`, is never lost: the refusal stays set with those issues in its text, for the page's
// ExplainabilityBanner (QA 2026-12, BL-21: 50 of 63 uses showed nothing on a 400).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { call, type InputOf, type MutationName, type OutputOf } from '../../api/client';
import { isRefusal, type Decision, type ErrorIssue } from '../../api/errors';
import { t } from '../../i18n/es-CO';
import { useAnnouncer } from '../primitives/LiveRegion';
import type { SummaryItem } from './ErrorSummary';
import { transportMessage } from './TransportErrorPanel';

import { tr } from '../../i18n/tr';
export interface ActionState {
  pending: boolean;
  /** The refusal's Decision, for an ExplainabilityBanner above the control. */
  refusal: Decision | null;
  /** A transport failure, in words. */
  failure: string | null;
  /** Server field issues, keyed by field. */
  issues: ErrorIssue[];
}

/** The server's bounds read for a person: "al menos 1 caracteres" is an empty field, "al menos 1 elementos" a missing one
 *  (QA COL-16, TND-01); any other count of one is singular. */
export function plainIssue(issue: string): string {
  if (/^debe tener al menos 1 caracteres$/.test(issue)) return tr('no puede quedar vacío');
  if (/^debe tener al menos 1 elementos$/.test(issue)) return tr('falta al menos uno');
  return issue.replace(/\b1 caracteres\b/, tr('1 carácter')).replace(/\b1 elementos\b/, tr('1 elemento'));
}

/** A form's fields as the server names them ("paymentInstructions.holderName"), each to its input id and visible label. */
export type FieldMap = Readonly<Record<string, { id: string; label: string }>>;

/** The map entry for a server path: the path itself, else the nearest parent ("documents.0" → "documents"). */
export function fieldFor(fields: FieldMap, path: string): { key: string; id: string; label: string } | undefined {
  for (let parts = path.split('.'); parts.length > 0; parts = parts.slice(0, -1)) {
    const key = parts.join('.');
    const hit = fields[key];
    if (hit) return { key, ...hit };
  }
  return undefined;
}

/** The ErrorSummary's items for the issues the form has a field for: named by its label and linked to its input. */
export function summaryItems(issues: readonly ErrorIssue[], fields: FieldMap): SummaryItem[] {
  const items: SummaryItem[] = [];
  for (const issue of issues) {
    const field = fieldFor(fields, issue.field);
    if (!field) continue;
    const message = `${field.label}: ${issue.issue}`;
    if (!items.some((i) => i.message === message)) items.push({ fieldId: field.id, message });
  }
  return items;
}

/** The refusal to show in a banner: none when every issue has its field, else the decision with the rest in its text. */
export function bannerRefusal(decision: Decision, issues: readonly ErrorIssue[], fields: FieldMap | undefined): Decision | null {
  if (issues.length === 0) return decision;
  const loose = fields ? issues.filter((i) => !fieldFor(fields, i.field)) : issues;
  if (loose.length === 0) return null;
  return { ...decision, humanMessage: [decision.humanMessage, ...new Set(loose.map((i) => i.issue))].join(' ') };
}

export interface ActionOptions<P extends MutationName> {
  /** Query keys (their first element, the procedure name) to refetch after success. */
  invalidates?: readonly string[];
  /** The polite confirmation after success ("Enviaste tu oferta a Valentina"). */
  success?: string | ((output: OutputOf<P>) => string);
  /** What the command is, for a transport failure: "tu oferta". */
  what?: string;
  /** The form's fields; see the note at the top. */
  fields?: FieldMap;
}

export function useAction<P extends MutationName>(name: P, options: ActionOptions<P> = {}) {
  const client = useQueryClient();
  const { announce } = useAnnouncer();
  const [state, setState] = useState<ActionState>({ pending: false, refusal: null, failure: null, issues: [] });
  const optionsRef = useRef(options);
  useEffect(() => { optionsRef.current = options; });

  const run = useCallback(async (input: InputOf<P>): Promise<OutputOf<P> | null> => {
    const opts = optionsRef.current;
    setState({ pending: true, refusal: null, failure: null, issues: [] });
    try {
      const output = await (call as unknown as (n: P, i: InputOf<P>) => Promise<OutputOf<P>>)(name, input);
      setState({ pending: false, refusal: null, failure: null, issues: [] });
      await Promise.all((opts.invalidates ?? []).map((key) => client.invalidateQueries({ queryKey: [key] })));
      const message = typeof opts.success === 'function' ? opts.success(output) : opts.success;
      if (message) announce(message, 'polite');
      return output;
    } catch (error) {
      if (isRefusal(error)) {
        const issues = error.issues.map((i) => ({ ...i, issue: plainIssue(i.issue) }));
        setState({ pending: false, refusal: bannerRefusal(error.decision, issues, opts.fields), failure: null, issues });
        announce(issues.length > 0 ? t.form.summary(issues.length) : error.decision.humanMessage, 'assertive');
      } else {
        const failure = transportMessage(error, opts.what ?? tr('esta acción')).replace(tr('No pudimos cargar'), tr('No pudimos completar'));
        setState({ pending: false, refusal: null, failure, issues: [] });
        announce(failure, 'assertive');
      }
      return null;
    }
  }, [client, announce, name]);

  const reset = useCallback(() => setState({ pending: false, refusal: null, failure: null, issues: [] }), []);
  const fields = options.fields;
  const summary = useMemo(() => (fields ? summaryItems(state.issues, fields) : []), [state.issues, fields]);
  const fieldError = useCallback((key: string): string | undefined => {
    if (!fields) return undefined;
    const mine = state.issues.filter((i) => fieldFor(fields, i.field)?.key === key).map((i) => i.issue);
    return mine.length > 0 ? [...new Set(mine)].join(' ') : undefined;
  }, [state.issues, fields]);
  return { ...state, summary, fieldError, run, reset };
}
