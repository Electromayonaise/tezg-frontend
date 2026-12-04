// `/` — the landing page (FRONTEND_PLAN.md §9): make a first-time visitor understand TEZG in one scroll and reach the
// catalog or a sign-up. The copy, headline and actions are real HTML in every look; backgrounds are decoration that
// loads lazily and never at effects off. Live figures and cards come from `catalog.browse`, never invented.
// Layout (brand manual, "Diez reglas"): a 12-column grid read off-centre. The hero is tape black in every look, with
// real catalog cards fanned on the right; the sections are numbered rows and hairlines, not rows of identical boxes.
import { Link } from 'react-router';
import { cardAlt } from '../api/catalog';
import { useProcedure } from '../api/query';
import { useViewer } from '../api/session';
import { t } from '../i18n/es-CO';
import { dia, hora } from '../lib/format';
import { Background } from '../ui/fx/Background';
import { FxCountUp, FxFade } from '../ui/fx/adapters';
import { useEffectsLevel } from '../ui/fx/effects';
import { CardArt } from '../ui/patterns/CardArt';
import { ExplainabilityBanner } from '../ui/patterns/ExplainabilityBanner';
import { Osd } from '../ui/primitives/Osd';
import { PageHeading } from '../ui/primitives/PageHeading';
import { Wordmark } from '../ui/primitives/Wordmark';
import styles from './landing.module.css';

const PILLARS = [
  { title: 'Colección', text: 'Tus cartas en carpetas como las de verdad, con su valor en pesos y cuánto cambió en 30 días.', to: '/coleccion', cta: 'Abrir mi carpeta' },
  { title: 'Mercado', text: 'Compra a tiendas verificadas con transferencia y comprobante. Sin pasarelas de pago.', to: '/catalogo', cta: 'Ver el catálogo' },
  { title: 'Intercambios', text: 'Ofrece cartas por cartas a coleccionistas cerca de ti, con contraofertas por turnos y entrega en persona.', to: '/cerca', cta: 'Ver quién está cerca' },
  { title: 'Comunidad', text: 'Solo quien compró puede reseñar a una tienda, y cada vendedor tiene un perfil público.', to: '/catalogo', cta: 'Explorar' },
];

const STEPS = [
  { title: 'Arma tu carpeta', text: 'Agrega tus cartas desde el catálogo y mira cuánto vale tu colección hoy y hace 30 días.' },
  { title: 'Compra con comprobante', text: 'Reservas la carta, transfieres a la tienda, subes el comprobante y sigues el pedido en tres pasos.' },
  { title: 'Intercambia en persona', text: 'Ofreces tus cartas, negocian por turnos y, cuando aceptan, reciben los datos para encontrarse.' },
];

const FAQ = [
  ['¿TEZG cobra por comprar?', 'No. Pagas a la tienda por transferencia, como siempre; las tiendas pagan una comisión por cada venta.'],
  ['¿Cómo sé que una tienda es confiable?', 'Las tiendas verificadas mostraron sus documentos a TEZG. Además, solo quien compró puede reseñar una tienda.'],
  ['¿De dónde salen los precios?', 'De un precio de referencia del mercado convertido a pesos con la TRM del día, y te decimos de qué fecha es.'],
  ['¿Puedo vender si no tengo tienda?', 'Sí. Completa tu perfil de vendedor y publica; los compradores te contactan para acordar la entrega.'],
];

const TRUST_DECISION = {
  outcome: 'rejected' as const,
  reasonCode: 'InsufficientQuantity',
  humanMessage: 'Solo quedan 2 unidades y pediste 3. Ajusta la cantidad.',
  citations: [{ rule: 'FR-ORD-1', inputs: { requestedQty: 3, available: 2 } }],
  occurredAt: new Date().toISOString(),
};

/** "01", "02"…: the index a row is read by. */
const nn = (i: number) => String(i + 1).padStart(2, '0');

export default function LandingPage() {
  const { theme } = useEffectsLevel();
  const viewer = useViewer();
  const sample = useProcedure('catalog.browse', { filters: { kind: 'card' }, page: 1, pageSize: 12 }, { staleTime: 60_000 });
  const crt = theme === 'crt';
  const now = new Date();
  const cards = sample.data?.entries.filter((e) => e.imageUrl) ?? [];
  const startTo = viewer.data ? '/coleccion' : '/registrarse';
  return (
    <div className={styles.landing}>
      <section className={styles.hero}>
        {crt && <Background name="CRTWarp" />}
        <div className={styles.heroCopy}>
          <p className={styles.kicker}><span>Pokémon TCG</span><span>Colombia</span><span>Precios en COP</span></p>
          <PageHeading title="Inicio">{t.landing.title}</PageHeading>
          <p className={styles.lead}>{t.landing.lead}</p>
          <div className={styles.actions}>
            <Link className="button-link primary" to="/catalogo">{t.landing.explore}</Link>
            <Link className="button-link" to={startTo}>{t.landing.start}</Link>
          </div>
        </div>
        <div className={styles.fan} aria-hidden="true">
          {cards.slice(0, 3).map((e, i) => (
            <img key={e.catalogEntryId} src={e.imageUrl!} alt="" data-slot={i} decoding="async" referrerPolicy="no-referrer" />
          ))}
        </div>
        <p className={styles.osdRow} aria-hidden="true">
          <Osd>PLAY ▶</Osd><Osd>{`SP  ${dia(now).toUpperCase()}  ${hora(now)}`}</Osd>
        </p>
        <span className={styles.tracking} aria-hidden="true" />
      </section>

      <FxFade>
        <section className={`${styles.band} ${styles.problem}`}>
          <h2 className={styles.statement}>Cuatro pestañas para una sola carta.</h2>
          <div className={styles.problemBody}>
            <p>Hoy coleccionar en Colombia es mirar precios en dólares en una página, convertirlos a mano, preguntar en grupos de WhatsApp y llevar la colección en una hoja de cálculo.</p>
            <p className={styles.answer}>TEZG lo junta en una sola pantalla, en pesos.</p>
          </div>
        </section>
      </FxFade>

      <section className={styles.band}>
        <header className={styles.bandHead}><h2>Lo que puedes hacer</h2></header>
        <ol className={styles.index}>
          {PILLARS.map((p, i) => (
            <li key={p.title}>
              <span className={styles.num}>{nn(i)}</span>
              <h3>{p.title}</h3>
              <p>{p.text}</p>
              <Link to={p.to} className={styles.rowLink}>{p.cta}<span aria-hidden="true"> →</span></Link>
            </li>
          ))}
        </ol>
      </section>

      {sample.data && cards.length > 0 && (
        <section className={styles.band}>
          <header className={styles.bandHead}>
            <h2>El catálogo, en vivo</h2>
            <p className={styles.figure}>
              <FxCountUp value={sample.data.total} format={(n) => n.toLocaleString('es-CO')} /> cartas en el catálogo
            </p>
            <Link to="/catalogo" className={styles.rowLink}>Ver todo<span aria-hidden="true"> →</span></Link>
          </header>
          <ul className={styles.shelf} aria-label="Algunas cartas del catálogo">
            {cards.slice(0, 6).map((e) => (
              <li key={e.catalogEntryId}>
                <Link to={`/c/${e.catalogEntryId}`} className={styles.shelfCard}>
                  <CardArt src={e.imageUrl} alt={cardAlt(e)} size="sm" />
                  <span className={styles.code}>{e.setCode ?? e.setName} · {e.number}</span>
                  <span className={styles.shelfName}>{e.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={styles.band}>
        <header className={styles.bandHead}><h2>Cómo funciona</h2></header>
        <ol className={styles.steps}>
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <span className={styles.stepNum}>{nn(i)}</span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className={`${styles.band} ${styles.trust}`}>
        <div>
          <h2>Cada decisión te dice por qué</h2>
          <p>Cuando algo no se puede hacer, TEZG te dice qué pasó, por qué y qué puedes hacer ahora.</p>
          <ul className={styles.ticks}>
            <li>Sin pasarela de pagos: el dinero va directo a la tienda.</li>
            <li>Tiendas verificadas con documentos.</li>
            <li>Precios en pesos colombianos, con la fecha del precio.</li>
          </ul>
        </div>
        <div className={styles.specimen}>
          <p className={styles.code}>Así se ve</p>
          <ExplainabilityBanner decision={TRUST_DECISION} />
        </div>
      </section>

      <section className={`${styles.band} ${styles.tracks}`}>
        <header className={styles.bandHead}><h2>Para vendedores</h2></header>
        <div>
          <p className={styles.code}>Persona</p>
          <h3>Vende lo que te sobra</h3>
          <p>Completa tu perfil con un punto de encuentro, publica tus cartas y ábrelas a intercambios. Los compradores te escriben para acordar la entrega.</p>
        </div>
        <div>
          <p className={styles.code}>Tienda</p>
          <h3>Vende con sello verificado</h3>
          <p>Solicita la verificación con tus documentos, publica mientras la revisamos y vende dentro de TEZG con una comisión pequeña por venta, pagada con saldo prepagado.</p>
        </div>
      </section>

      <section className={`${styles.band} ${styles.faqBand}`}>
        <h2>Preguntas frecuentes</h2>
        <div>
          {FAQ.map(([q, a]) => <details key={q} className={styles.faq}><summary>{q}</summary><p>{a}</p></details>)}
        </div>
      </section>

      <section className={styles.close}>
        <Wordmark spectrum label={null} className={styles.closeMark} />
        <div className={styles.closeBody}>
          <p className={styles.closeLine}>Tu carpeta, en pesos, desde hoy.</p>
          <div className={styles.actions}>
            <Link className="button-link primary" to="/catalogo">{t.landing.explore}</Link>
            <Link className="button-link" to={startTo}>{t.landing.start}</Link>
          </div>
        </div>
        <span className={styles.tracking} aria-hidden="true" />
      </section>
    </div>
  );
}
