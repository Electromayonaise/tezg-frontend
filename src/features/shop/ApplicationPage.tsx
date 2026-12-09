// /tienda/solicitud — 5.1 Application (FRONTEND_PLAN.md §8), in usted (EXPERIENCE.md → Voice and Tone): the shop's
// name, its NIT or the owner's CC, one to three documents, a public link, the city, the bank details buyers will pay
// to, and the privacy consent, never pre-checked. Documents go through `verification.createDocumentUpload` (BE-2).
// QA 2026-12, BL-76: each document has its own labeled slot, a NIT whose check digit does not match is caught here,
// and a new application starts from the last one's name, link and city (`verification.myStatus` → `previous`).
import { useState, type FormEvent } from 'react';
import type { SummaryItem } from '../../ui/patterns/ErrorSummary';
import { Link, useNavigate } from 'react-router';
import { call } from '../../api/client';
import { useProcedure } from '../../api/query';
import { t } from '../../i18n/es-CO';
import { Banner } from '../../ui/patterns/Banner';
import { ErrorSummary } from '../../ui/patterns/ErrorSummary';
import { ExplainabilityBanner } from '../../ui/patterns/ExplainabilityBanner';
import { UploadDropzone } from '../../ui/patterns/UploadDropzone';
import { useAction, type FieldMap } from '../../ui/patterns/useAction';
import { Button } from '../../ui/primitives/Button';
import { Checkbox, Select } from '../../ui/primitives/controls';
import { PageHeading } from '../../ui/primitives/PageHeading';
import { TextField } from '../../ui/primitives/TextField';
import { VisuallyHidden } from '../../ui/primitives/VisuallyHidden';
import prim from '../../ui/primitives/primitives.module.css';
import shop from './shop.module.css';

import { tr } from '../../i18n/tr';
/** The DIAN check digit of a NIT body (ADD-§2.5), so the form can say what the full number should end in. */
export function nitCheckDigit(body: string): number {
  const weights = [3, 7, 13, 17, 19, 23, 29, 37, 41, 43, 47, 53, 59, 67, 71];
  let sum = 0;
  for (let i = 0; i < body.length; i++) sum += Number(body[body.length - 1 - i]) * weights[i]!;
  const r = sum % 11;
  return r > 1 ? 11 - r : r;
}

/** A full NIT (body plus check digit) whose last digit is the DIAN check digit of the rest. */
export function nitMatches(digits: string): boolean {
  return digits.length >= 7 && nitCheckDigit(digits.slice(0, -1)) === Number(digits.slice(-1));
}

/** The three document slots, each with its own label; only the first is required (VER-2 asks for one to three). */
const DOC_SLOTS = [
  { label: tr('Cámara de Comercio o RUT'), hint: tr('Obligatorio') },
  { label: tr('Cédula del representante legal'), hint: tr('Recomendado: agiliza la revisión') },
  { label: tr('Otro documento'), hint: tr('Opcional') },
] as const;

// Every server path to its own input: the nested payment fields used to collapse onto «Banco» (QA SHOP-08), and the
// documents group is focusable, so its summary link lands there (TND-02).
const FIELDS: FieldMap = {
  businessName: { id: 'app-businessName', label: tr('Nombre de la tienda') },
  legalIdentity: { id: 'app-legalIdentity', label: tr('Documento de identidad') },
  documentUploadKeys: { id: 'app-documentUploadKeys', label: tr('Documentos') },
  externalPresenceUrl: { id: 'app-externalPresenceUrl', label: tr('Enlace público de la tienda') },
  city: { id: 'app-city', label: tr('Ciudad') },
  paymentInstructions: { id: 'app-bankName', label: tr('Datos de pago') },
  'paymentInstructions.bankName': { id: 'app-bankName', label: tr('Banco') },
  'paymentInstructions.accountType': { id: 'app-accountType', label: tr('Tipo de cuenta') },
  'paymentInstructions.accountNumber': { id: 'app-accountNumber', label: tr('Número de cuenta') },
  'paymentInstructions.holderName': { id: 'app-holderName', label: tr('Titular de la cuenta') },
  consentAccepted: { id: 'app-consent', label: tr('Aviso de privacidad') },
};

export default function ApplicationPage() {
  const navigate = useNavigate();
  const [businessName, setBusinessName] = useState('');
  const [idType, setIdType] = useState<'NIT' | 'CC'>('NIT');
  const [idNumber, setIdNumber] = useState('');
  const [docs, setDocs] = useState<(string | null)[]>([null, null, null]);
  const docKeys = docs.filter((k): k is string => k !== null);
  const [url, setUrl] = useState('');
  const [city, setCity] = useState('');
  const [bank, setBank] = useState('');
  const [accountType, setAccountType] = useState<'savings' | 'checking'>('savings');
  const [account, setAccount] = useState('');
  const [holder, setHolder] = useState('');
  const [consent, setConsent] = useState(false);
  // The last application's public fields fill the empty ones once (BL-76, SHOP-11); what was already typed stays.
  const status = useProcedure('verification.myStatus', {});
  const previous = status.data?.previous ?? null;
  const [prefilled, setPrefilled] = useState(false);
  if (previous && !prefilled) {
    setPrefilled(true);
    setBusinessName((v) => v || previous.businessName);
    setUrl((v) => v || previous.externalPresenceUrl);
    setCity((v) => v || previous.city);
  }
  const submit = useAction('verification.submit', { invalidates: ['auth', 'verification.myStatus'], success: tr('Envió su solicitud. Ya puede publicar mientras la revisamos.'), what: tr('su solicitud'), fields: FIELDS });
  // Checked here before the server is asked, in the form's usted (QA SHOP-08, TND-01): a submit without consent did
  // nothing, and a missing document read «debe tener al menos 1 elementos».
  const [checked, setChecked] = useState(false);
  const consentError = checked && !consent ? tr('Debe aceptar el aviso de privacidad para enviar la solicitud.') : undefined;
  const docsError = checked && docs[0] === null ? tr('Suba la Cámara de Comercio o el RUT de la tienda.') : submit.fieldError('documentUploadKeys');
  const digits = idNumber.replace(/\D/g, '');
  // TND-03: the check digit is checked here as well as on the server, so a typo is caught before sending.
  const nitWrong = idType === 'NIT' && digits.length >= 7 && !nitMatches(digits);
  const nitError = checked && nitWrong ? tr('El dígito de verificación no coincide: para {0} debe ser {1}. Revise el NIT.', digits.slice(0, -1), nitCheckDigit(digits.slice(0, -1))) : undefined;
  const summary: SummaryItem[] = [
    ...(nitError ? [{ fieldId: 'app-legalIdentity', message: `${tr('Documento de identidad')}: ${nitError}` }] : []),
    ...submit.summary.filter((i) => i.fieldId !== 'app-consent' && i.fieldId !== 'app-documentUploadKeys' && !(nitError && i.fieldId === 'app-legalIdentity')),
    ...(docsError ? [{ fieldId: 'app-documentUploadKeys', message: `${tr('Documentos')}: ${docsError}` }] : []),
    ...(consentError ? [{ fieldId: 'app-consent', message: `${tr('Aviso de privacidad')}: ${consentError}` }] : []),
  ];

  const nitHint = idType === 'NIT' && digits.length >= 7 ? tr('Si su NIT es {0}, el dígito de verificación es {1}.', digits.slice(0, -1), nitCheckDigit(digits.slice(0, -1))) : undefined;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setChecked(true);
    if (!consent || docs[0] === null || nitWrong) {
      submit.reset();
      return;
    }
    const out = await submit.run({
      businessName: businessName.trim(), legalIdentity: { type: idType, number: digits }, documentUploadKeys: docKeys, externalPresenceUrl: url.trim(), city: city.trim(),
      paymentInstructions: { bankName: bank.trim(), accountType, accountNumber: account.replace(/\D/g, ''), holderName: holder.trim(), qrUploadKey: null },
      consentAccepted: true, consentVersion: 'privacy-v1',
    });
    if (out) navigate('/tienda/estado');
  };

  return (
    <section className={shop.page}>
      <header className={shop.intro}>
        <PageHeading>{tr('Solicitar verificación de su tienda')}</PageHeading>
        <p className={shop.lede}>{tr('Con su tienda verificada, sus publicaciones muestran la insignia y los compradores pueden pagarle dentro de TEZG. Puede publicar desde que envíe la solicitud.')}</p>
      </header>
      <div className={shop.layout}>
        <aside className={shop.aside} aria-label={tr('Qué gana con la verificación')}>
          <div className={shop.perks}>
            <h2>{tr('Qué gana su tienda')}</h2>
            <ul>
              <li><span className={shop.tick} aria-hidden="true">✓</span><div><strong>{tr('La insignia de tienda verificada')}</strong><span>{tr('Aparece en cada publicación y en su perfil.')}</span></div></li>
              <li><span className={shop.tick} aria-hidden="true">✓</span><div><strong>{tr('Ventas pagadas dentro de TEZG')}</strong><span>{tr('Los compradores le transfieren a la cuenta que registre aquí.')}</span></div></li>
              <li><span className={shop.tick} aria-hidden="true">✓</span><div><strong>{tr('Publicar desde hoy')}</strong><span>{tr('Mientras revisamos, sus publicaciones ya se ven.')}</span></div></li>
            </ul>
          </div>
          <p className={shop.asideNote}>{tr('Revisamos cada solicitud a mano y le avisamos el resultado.')}{' '}<Link to="/tienda/estado">{tr('Ver el estado de su solicitud')}</Link></p>
        </aside>
        <div>
          <ErrorSummary title={summary.length ? t.form.summaryUsted(summary.length) : undefined} items={summary} />
          <form className={shop.form} onSubmit={onSubmit} aria-label={tr('Solicitud de verificación')} noValidate>
            <fieldset className={shop.section}>
              <legend>{tr('Su tienda')}</legend>
              <p className={shop.sectionHint}>{tr('Como aparece en sus documentos y en sus redes.')}</p>
              <TextField id="app-businessName" label={tr('Nombre de la tienda')} hint={tr('Entre 2 y 80 caracteres')} value={businessName} onChange={(e) => setBusinessName(e.target.value)} error={submit.fieldError('businessName')} />
              <div className={shop.pair}>
                <Select label={tr('Documento')} value={idType} onChange={(e) => setIdType(e.target.value as typeof idType)} options={[{ value: 'NIT', label: tr('NIT de la empresa') }, { value: 'CC', label: tr('Cédula del dueño') }]} />
                <TextField id="app-legalIdentity" label={idType === 'NIT' ? tr('NIT con dígito de verificación') : tr('Número de cédula')} hint={nitHint ?? (idType === 'NIT' ? tr('Solo números, sin puntos ni guion') : tr('Entre 6 y 10 dígitos'))} inputMode="numeric" value={idNumber} onChange={(e) => setIdNumber(e.target.value)} error={nitError ?? submit.fieldError('legalIdentity')} />
              </div>
              <div className={shop.pair}>
                <TextField id="app-externalPresenceUrl" label={tr('Enlace público de la tienda')} hint={tr('Instagram, Facebook o su página; empieza por https://')} type="url" placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} error={submit.fieldError('externalPresenceUrl')} />
                <TextField id="app-city" label={tr('Ciudad')} hint={tr('Donde despacha sus pedidos')} value={city} onChange={(e) => setCity(e.target.value)} error={submit.fieldError('city')} />
              </div>
            </fieldset>

            <fieldset id="app-documentUploadKeys" className={shop.section} tabIndex={-1} data-invalid={docsError ? '' : undefined} aria-describedby={docsError ? 'app-documentUploadKeys-error' : undefined}>
              <legend>{tr('Documentos')}</legend>
              <p className={shop.sectionHint}>{tr('PDF, JPG o PNG, máximo 5 MB cada uno.')}</p>
              {docsError && <p id="app-documentUploadKeys-error" className={prim.fieldError}>{docsError}</p>}
              {DOC_SLOTS.map((slot, i) => {
                const key = docs[i];
                const setSlot = (value: string | null) => setDocs((d) => d.map((k, j) => (j === i ? value : k)));
                return (
                  <div key={i} className={shop.docSlot}>
                    <p className={shop.docSlotLabel}><strong>{slot.label}</strong> <span>{slot.hint}</span></p>
                    {key ? (
                      <div className={shop.doc}><span>{tr('Subido')}</span><button type="button" className="button-link" onClick={() => setSlot(null)}>{tr('Quitar {0}', slot.label)}</button></div>
                    ) : (
                      <UploadDropzone label={tr('Subir {0}', slot.label)} getTicket={() => call('verification.createDocumentUpload', {})} onUploaded={(k) => setSlot(k)} />
                    )}
                  </div>
                );
              })}
            </fieldset>

            <fieldset className={shop.section}>
              <legend>{tr('Datos para que le paguen')}</legend>
              <p className={shop.sectionHint}>{tr('Los compradores verán estos datos para transferirle. Puede cambiarlos después en Datos de pago.')}</p>
              <div className={shop.pair}>
                <TextField id="app-bankName" label={tr('Banco')} value={bank} onChange={(e) => setBank(e.target.value)} error={submit.fieldError('paymentInstructions.bankName') ?? submit.fieldError('paymentInstructions')} />
                <Select id="app-accountType" label={tr('Tipo de cuenta')} error={submit.fieldError('paymentInstructions.accountType')} value={accountType} onChange={(e) => setAccountType(e.target.value as typeof accountType)} options={[{ value: 'savings', label: tr('Ahorros') }, { value: 'checking', label: tr('Corriente') }]} />
              </div>
              <div className={shop.pair}>
                <TextField id="app-accountNumber" label={tr('Número de cuenta')} hint={tr('Entre 6 y 20 dígitos')} inputMode="numeric" value={account} onChange={(e) => setAccount(e.target.value)} error={submit.fieldError('paymentInstructions.accountNumber')} />
                <TextField id="app-holderName" label={tr('Titular de la cuenta')} hint={tr('Como aparece en el banco')} value={holder} onChange={(e) => setHolder(e.target.value)} error={submit.fieldError('paymentInstructions.holderName')} />
              </div>
            </fieldset>

            <div className={shop.submit}>
              <Checkbox id="app-consent" label={<>{tr('Acepto el')}{' '}<Link to="/privacidad" target="_blank" rel="noopener">{tr('aviso de privacidad')}<VisuallyHidden> {' '}{tr('(se abre en una pestaña nueva)')}</VisuallyHidden></Link> {' '}{tr('y autorizo a TEZG a revisar estos documentos para verificar la tienda (Ley 1581 de 2012).')}</>}
                checked={consent} onChange={(e) => setConsent(e.target.checked)} error={consentError ?? submit.fieldError('consentAccepted')} />
              {submit.refusal && <ExplainabilityBanner focusOnMount decision={submit.refusal} />}
              {submit.failure && <Banner focusOnMount tone="refusal"><p>{submit.failure}</p></Banner>}
              <div className={shop.submitRow}>
                <p>{consent ? tr('Puede publicar en cuanto la envíe.') : consentError ? null : tr('Debe aceptar el aviso de privacidad para enviar la solicitud.')}</p>
                <Button type="submit" variant="primary" pending={submit.pending} pendingLabel={tr('Enviando…')}>{tr('Enviar solicitud')}</Button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
