// /tienda/solicitud — 5.1 Application (FRONTEND_PLAN.md §8), in usted (EXPERIENCE.md → Voice and Tone): the shop's
// name, its NIT or the owner's CC, one to three documents, a public link, the city, the bank details buyers will pay
// to, and the privacy consent, never pre-checked. Documents go through `verification.createDocumentUpload` (BE-2).
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { call } from '../../api/client';
import { t } from '../../i18n/es-CO';
import { Banner } from '../../ui/patterns/Banner';
import { ErrorSummary } from '../../ui/patterns/ErrorSummary';
import { ExplainabilityBanner } from '../../ui/patterns/ExplainabilityBanner';
import { UploadDropzone } from '../../ui/patterns/UploadDropzone';
import { useAction } from '../../ui/patterns/useAction';
import { Button } from '../../ui/primitives/Button';
import { Checkbox, Select } from '../../ui/primitives/controls';
import { PageHeading } from '../../ui/primitives/PageHeading';
import { TextField } from '../../ui/primitives/TextField';
import { VisuallyHidden } from '../../ui/primitives/VisuallyHidden';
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

export default function ApplicationPage() {
  const navigate = useNavigate();
  const [businessName, setBusinessName] = useState('');
  const [idType, setIdType] = useState<'NIT' | 'CC'>('NIT');
  const [idNumber, setIdNumber] = useState('');
  const [docs, setDocs] = useState<string[]>([]);
  const [url, setUrl] = useState('https://');
  const [city, setCity] = useState('');
  const [bank, setBank] = useState('');
  const [accountType, setAccountType] = useState<'savings' | 'checking'>('savings');
  const [account, setAccount] = useState('');
  const [holder, setHolder] = useState('');
  const [consent, setConsent] = useState(false);
  const submit = useAction('verification.submit', { invalidates: ['auth', 'verification.myStatus'], success: tr('Envió su solicitud. Ya puede publicar mientras la revisamos.'), what: tr('su solicitud') });

  const digits = idNumber.replace(/\D/g, '');
  const nitHint = idType === 'NIT' && digits.length >= 7 ? tr('Si su NIT es {0}, el dígito de verificación es {1}.', digits.slice(0, -1), nitCheckDigit(digits.slice(0, -1))) : undefined;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!consent) return;
    const out = await submit.run({
      businessName: businessName.trim(), legalIdentity: { type: idType, number: digits }, documentUploadKeys: docs, externalPresenceUrl: url.trim(), city: city.trim(),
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
          <ErrorSummary title={submit.issues.length ? t.form.summaryUsted(submit.issues.length) : undefined} items={submit.issues.map((i) => ({ fieldId: `app-${i.field.split('.')[0]}`, message: i.issue }))} />
          <form className={shop.form} onSubmit={onSubmit} aria-label={tr('Solicitud de verificación')}>
            <fieldset className={shop.section}>
              <legend>{tr('Su tienda')}</legend>
              <p className={shop.sectionHint}>{tr('Como aparece en sus documentos y en sus redes.')}</p>
              <TextField id="app-businessName" label={tr('Nombre de la tienda')} hint={tr('Entre 2 y 80 caracteres')} value={businessName} onChange={(e) => setBusinessName(e.target.value)} />
              <div className={shop.pair}>
                <Select label={tr('Documento')} value={idType} onChange={(e) => setIdType(e.target.value as typeof idType)} options={[{ value: 'NIT', label: tr('NIT de la empresa') }, { value: 'CC', label: tr('Cédula del dueño') }]} />
                <TextField id="app-legalIdentity" label={idType === 'NIT' ? tr('NIT con dígito de verificación') : tr('Número de cédula')} hint={nitHint ?? (idType === 'NIT' ? tr('Solo números, sin puntos ni guion') : tr('Entre 6 y 10 dígitos'))} inputMode="numeric" value={idNumber} onChange={(e) => setIdNumber(e.target.value)} />
              </div>
              <div className={shop.pair}>
                <TextField id="app-externalPresenceUrl" label={tr('Enlace público de la tienda')} hint={tr('Instagram, Facebook o su página; empieza por https://')} type="url" value={url} onChange={(e) => setUrl(e.target.value)} />
                <TextField id="app-city" label={tr('Ciudad')} hint={tr('Donde despacha sus pedidos')} value={city} onChange={(e) => setCity(e.target.value)} />
              </div>
            </fieldset>

            <fieldset id="app-documentUploadKeys" className={shop.section}>
              <legend>{tr('Documentos (entre 1 y 3)')}</legend>
              <p className={shop.sectionHint}>{tr('Cámara de Comercio o RUT, y cédula del representante. PDF, JPG o PNG, máximo 5 MB cada uno.')}</p>
              {docs.length > 0 && (
                <ul className={shop.docs}>
                  {docs.map((key, i) => <li key={key} className={shop.doc}><span>{tr('Documento {0} subido', i + 1)}</span><button type="button" className="button-link" onClick={() => setDocs((d) => d.filter((k) => k !== key))}>{tr('Quitar')}</button></li>)}
                </ul>
              )}
              {docs.length < 3 && (
                <UploadDropzone key={docs.length} label={tr('Subir documento {0}', docs.length + 1)} getTicket={() => call('verification.createDocumentUpload', {})} onUploaded={(key) => setDocs((d) => [...d, key])} />
              )}
            </fieldset>

            <fieldset className={shop.section}>
              <legend>{tr('Datos para que le paguen')}</legend>
              <p className={shop.sectionHint}>{tr('Los compradores verán estos datos para transferirle. Puede cambiarlos después en Datos de pago.')}</p>
              <div className={shop.pair}>
                <TextField id="app-paymentInstructions" label={tr('Banco')} value={bank} onChange={(e) => setBank(e.target.value)} />
                <Select label={tr('Tipo de cuenta')} value={accountType} onChange={(e) => setAccountType(e.target.value as typeof accountType)} options={[{ value: 'savings', label: tr('Ahorros') }, { value: 'checking', label: tr('Corriente') }]} />
              </div>
              <div className={shop.pair}>
                <TextField label={tr('Número de cuenta')} hint={tr('Entre 6 y 20 dígitos')} inputMode="numeric" value={account} onChange={(e) => setAccount(e.target.value)} />
                <TextField label={tr('Titular de la cuenta')} hint={tr('Como aparece en el banco')} value={holder} onChange={(e) => setHolder(e.target.value)} />
              </div>
            </fieldset>

            <div className={shop.submit}>
              <Checkbox id="app-consent" label={<>{tr('Acepto el')}{' '}<Link to="/privacidad" target="_blank" rel="noopener">{tr('aviso de privacidad')}<VisuallyHidden> {' '}{tr('(se abre en una pestaña nueva)')}</VisuallyHidden></Link> {' '}{tr('y autorizo a TEZG a revisar estos documentos para verificar la tienda (Ley 1581 de 2012).')}</>}
                checked={consent} onChange={(e) => setConsent(e.target.checked)} />
              {submit.refusal && <ExplainabilityBanner focusOnMount decision={submit.refusal} />}
              {submit.failure && <Banner focusOnMount tone="refusal"><p>{submit.failure}</p></Banner>}
              <div className={shop.submitRow}>
                <p>{consent ? tr('Puede publicar en cuanto la envíe.') : tr('Debe aceptar el aviso de privacidad para enviar la solicitud.')}</p>
                <Button type="submit" variant="primary" pending={submit.pending} pendingLabel={tr('Enviando…')}>{tr('Enviar solicitud')}</Button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
