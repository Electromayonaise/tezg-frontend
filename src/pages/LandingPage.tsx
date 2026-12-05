// `/` — the landing page (FRONTEND_PLAN.md §9): make a first-time visitor understand TEZG in one scroll and reach the
// catalog or a sign-up. The page runs edge to edge (Shell drops the content column on `/`) and reads like a tape
// being played: the scroll is the playhead, an on-screen counter keeps the time, and each section is a scene that
// plays as it passes. Copy, headline and actions are real HTML in every look; every card is a real catalog card from
// `catalog.browse` in its true colours (above the VHS layer), and no price or figure is invented.
// Motion: scenes are driven by useScrollScene (CSS reads `--p`); with effects off or reduced motion every scene
// rests at its finished state and nothing moves on its own.
import { useEffect, useRef, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { Link } from 'react-router';
import { useProcedure } from '../api/query';
import { useViewer } from '../api/session';
import { t } from '../i18n/es-CO';
import { dia, hora } from '../lib/format';
import { useEffectsLevel } from '../ui/fx/effects';
import { ExplainabilityBanner } from '../ui/patterns/ExplainabilityBanner';
import { Osd } from '../ui/primitives/Osd';
import { PageHeading } from '../ui/primitives/PageHeading';
import { Wordmark } from '../ui/primitives/Wordmark';
import { useActiveBlock, useCountOnce, useScrollScene } from './useScrollScene';
import styles from './landing.module.css';

const PILLARS = [
  { title: 'Colección', text: 'Tus cartas en carpetas como las de verdad, con su valor en pesos y cuánto cambió en 30 días. Las ordenas arrastrándolas, bolsillo por bolsillo.', to: '/coleccion', cta: 'Abrir mi carpeta' },
  { title: 'Mercado', text: 'Compra a tiendas verificadas con transferencia y comprobante. Sin pasarelas de pago: el dinero va directo a la tienda.', to: '/catalogo', cta: 'Ver el catálogo' },
  { title: 'Intercambios', text: 'Ofrece cartas por cartas a coleccionistas cerca de ti, con contraofertas por turnos y entrega en persona.', to: '/cerca', cta: 'Ver quién está cerca' },
  { title: 'Comunidad', text: 'Solo quien compró puede reseñar a una tienda, y cada vendedor tiene un perfil público con su historial.', to: '/catalogo', cta: 'Explorar' },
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

/** The four tabs a collector keeps open today, before TEZG. */
const TABS = ['Precios en dólares', 'Conversor de moneda', 'Grupo de WhatsApp', 'Hoja de cálculo'];

const STATEMENT = 'Cuatro pestañas para una sola carta.'.split(' ');

const TRUST_DECISION = {
  outcome: 'rejected' as const,
  reasonCode: 'InsufficientQuantity',
  humanMessage: 'Solo quedan 2 unidades y pediste 3. Ajusta la cantidad.',
  citations: [{ rule: 'FR-ORD-1', inputs: { requestedQty: 3, available: 2 } }],
  occurredAt: new Date().toISOString(),
};

/** The hero's fan, left to right: rotation, horizontal offset (card widths) and parallax depth. */
const FAN = [
  { r: -22, x: -1.15, d: 0.6 },
  { r: -11, x: -0.6, d: 1 },
  { r: 0, x: 0, d: 1.6 },
  { r: 11, x: 0.6, d: 1 },
  { r: 22, x: 1.15, d: 0.6 },
];

type Card = { catalogEntryId: string; name: string; imageUrl: string };

/** A real card's picture, decorative here (the scene beside it says what it shows), above the VHS layer. */
function Art({ card, className, style }: { card: Card | undefined; className?: string | undefined; style?: CSSProperties }) {
  if (!card) return <span className={`${styles.art} ${styles.artEmpty} ${className ?? ''}`} style={style} />;
  return <img className={`${styles.art} ${className ?? ''}`} style={style} src={card.imageUrl} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" draggable={false} />;
}

/** The tape counter: a VCR's elapsed time, driven by how far down the page the reader is. CRT/VHS only (Osd). */
function TapeCounter({ animate }: { animate: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, window.scrollY / max) : 0;
      // The page is a 42-minute tape.
      const frames = Math.round(p * 42 * 60 * 30);
      const pad = (n: number) => String(n).padStart(2, '0');
      const time = `${pad(Math.floor(frames / 108000))}:${pad(Math.floor(frames / 1800) % 60)}:${pad(Math.floor(frames / 30) % 60)}:${pad(frames % 30)}`;
      el.textContent = p > 0.995 ? `STOP ■  ${time}` : `PLAY ▶  ${time}`;
      // Off while the first screen is up: that screen has its own OSD and the counter would sit on the copy.
      el.toggleAttribute('data-off', window.scrollY < window.innerHeight * 0.7);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    if (!animate) return;
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => { window.removeEventListener('scroll', schedule); window.removeEventListener('resize', schedule); if (frame) cancelAnimationFrame(frame); };
  }, [animate]);
  return <span ref={ref} className={`osd ${styles.counter}`} aria-hidden="true">PLAY ▶  00:00:00:00</span>;
}

/** What each pillar looks like inside TEZG, drawn with real cards. Decorative: the text beside it says the same. */
function PillarScene({ i, cards }: { i: number; cards: (n: number) => Card | undefined }) {
  if (i === 0) {
    return (
      <div className={styles.binderPage}>
        {Array.from({ length: 9 }, (_, n) => <span key={n} className={styles.pocket}><Art card={cards(n)} /></span>)}
      </div>
    );
  }
  if (i === 1) {
    return (
      <div className={styles.market}>
        <Art card={cards(4)} className={styles.marketCard} />
        <div className={styles.marketSide}>
          <span className={styles.seal}><span aria-hidden="true">✓</span> Tienda verificada</span>
          <ol className={styles.order}>
            <li data-state="done">Reservada</li>
            <li data-state="done">Comprobante enviado</li>
            <li data-state="current">En camino</li>
          </ol>
        </div>
      </div>
    );
  }
  if (i === 2) {
    return (
      <div className={styles.trade}>
        <figure><Art card={cards(6)} /><figcaption>Tu carta</figcaption></figure>
        <span className={styles.swap} aria-hidden="true">⇄</span>
        <figure><Art card={cards(7)} /><figcaption>La suya</figcaption></figure>
        <p className={styles.turn}>Contraoferta, turno 2</p>
      </div>
    );
  }
  return (
    <div className={styles.review}>
      <p className={styles.stars} aria-hidden="true">★★★★★</p>
      <p className={styles.reviewTag}>Compra verificada</p>
      <p className={styles.reviewText}>«Así se ve una reseña: solo la puede escribir quien compró en esa tienda.»</p>
      <div className={styles.reviewCards}>{[8, 9, 10].map((n) => <Art key={n} card={cards(n)} />)}</div>
    </div>
  );
}

export default function LandingPage() {
  const { animate } = useEffectsLevel();
  const viewer = useViewer();
  const sample = useProcedure('catalog.browse', { filters: { kind: 'card' }, page: 1, pageSize: 24 }, { staleTime: 60_000 });
  const cards: Card[] = (sample.data?.entries ?? []).flatMap((e) => (e.imageUrl ? [{ catalogEntryId: e.catalogEntryId, name: e.name, imageUrl: e.imageUrl }] : []));
  const card = (n: number) => (cards.length ? cards[n % cards.length] : undefined);
  const startTo = viewer.data ? '/coleccion' : '/registrarse';
  const now = new Date();

  const hero = useScrollScene<HTMLElement>('leave', animate);
  const statement = useScrollScene<HTMLElement>('pin', animate);
  const shelf = useScrollScene<HTMLElement>('pass', animate);
  const steps = useScrollScene<HTMLElement>('pass', animate);
  const close = useScrollScene<HTMLElement>('pass', animate);
  const [blockRef, active] = useActiveBlock(PILLARS.length);
  const [countRef, count] = useCountOnce<HTMLSpanElement>(sample.data?.total ?? 0, animate);

  const tilt = (e: ReactPointerEvent<HTMLElement>) => {
    if (!animate || e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
    e.currentTarget.style.setProperty('--my', (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3));
  };

  // The marquee rows: every card twice, so the loop has no seam.
  const rowA = cards.length ? [...cards, ...cards] : [];
  const rowB = cards.length ? [...[...cards].reverse(), ...[...cards].reverse()] : [];

  return (
    <div className={styles.landing} data-animate={animate || undefined}>
      <TapeCounter animate={animate} />

      {/* ---------------------------------------------------------------- the first screen */}
      <section ref={hero} className={`${styles.tape} ${styles.hero}`} onPointerMove={tilt}>
        <p className={styles.osdTop} aria-hidden="true">
          <Osd>PLAY ▶</Osd><Osd>{`SP  ${dia(now).toUpperCase()}  ${hora(now)}`}</Osd>
        </p>
        <div className={styles.heroCopy}>
          <PageHeading title="Inicio">{t.landing.title}</PageHeading>
          <p className={styles.lead}>{t.landing.lead}</p>
          <div className={styles.actions}>
            <Link className="button-link primary" to="/catalogo">{t.landing.explore}</Link>
            <Link className="button-link" to={startTo}>{t.landing.start}</Link>
          </div>
        </div>
        <div className={styles.fan} aria-hidden="true">
          <span className={styles.glow} />
          {FAN.map((f, i) => (
            <span key={i} className={`${styles.fanCard} vhs-exempt`} style={{ '--r': `${f.r}deg`, '--x': f.x, '--d': f.d, '--i': i } as CSSProperties}>
              <Art card={card(i)} />
            </span>
          ))}
        </div>
        <p className={styles.cue} aria-hidden="true"><Osd>▼ DESLIZA</Osd></p>
        <span className={styles.stripe} aria-hidden="true" />
      </section>

      {/* ---------------------------------------------------------------- the problem, played as you scroll */}
      <section ref={statement} className={styles.statement}>
        <div className={styles.statementStage}>
          <div className={styles.statementCopy}>
            <h2 className={styles.statementLine}>
              {STATEMENT.map((w, i) => <span key={i} style={{ '--i': i } as CSSProperties}>{w} </span>)}
            </h2>
            <p className={styles.problem}>Hoy coleccionar en Colombia es mirar precios en dólares en una página, convertirlos a mano, preguntar en grupos de WhatsApp y llevar la colección en una hoja de cálculo.</p>
            <p className={styles.answer}>TEZG lo junta en una sola pantalla, en pesos.</p>
          </div>
          <div className={`${styles.browser} vhs-exempt`} aria-hidden="true">
            <div className={styles.tabStrip}>
              {TABS.map((tab, i) => <span key={tab} className={styles.tab} style={{ '--k': i } as CSSProperties}><i />{tab}</span>)}
              <span className={styles.tezgTab}><Wordmark label={null} className={styles.tabMark} /> Todo en pesos</span>
            </div>
            <div className={styles.browserBody}>
              <div className={styles.chaos}>
                {TABS.map((tab, i) => <span key={tab} className={styles.note} style={{ '--k': i } as CSSProperties}>{tab}</span>)}
              </div>
              <div className={styles.calm}>
                <Art card={card(2)} className={styles.calmCard} />
                <div className={styles.calmLines}>
                  <strong>{card(2)?.name ?? 'Tu carta'}</strong>
                  <span>Precio de referencia en pesos</span>
                  <span>Con la TRM del día y su fecha</span>
                  <span>En tu carpeta, a un clic</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- the four pillars, one screen each */}
      <section className={styles.pillars} aria-labelledby="pilares">
        <h2 id="pilares" className={styles.sectionTitle}>Lo que puedes hacer</h2>
        <div className={styles.pillarGrid}>
          <div className={styles.pillarText}>
            {PILLARS.map((p, i) => (
              <article key={p.title} ref={blockRef(i)} data-block={i} className={styles.pillar} data-on={active === i || undefined}>
                <div className={`${styles.pillarInline} ${styles.tapeScreen}`} aria-hidden="true"><PillarScene i={i} cards={card} /></div>
                <h3>{p.title}</h3>
                <p>{p.text}</p>
                <Link to={p.to} className={styles.rowLink}>{p.cta}</Link>
              </article>
            ))}
          </div>
          <div className={styles.pillarStageWrap}>
            <div className={`${styles.pillarStage} ${styles.tapeScreen} vhs-exempt`} aria-hidden="true">
              {PILLARS.map((p, i) => (
                <div key={p.title} className={styles.scene} data-on={active === i || undefined}><PillarScene i={i} cards={card} /></div>
              ))}
              <p className={styles.channel}>CH {String(active + 1).padStart(2, '0')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- the live catalog, as a moving shelf */}
      {cards.length > 0 && (
        <section ref={shelf} className={`${styles.tape} ${styles.shelf}`}>
          <div className={styles.shelfHead}>
            <h2 className={styles.sectionTitle}>El catálogo, en vivo</h2>
            <p className={styles.figure}><span ref={countRef} className={styles.figureNum}>{count.toLocaleString('es-CO')}</span> cartas para buscar, guardar y comprar en pesos.</p>
            <Link to="/catalogo" className="button-link primary">Ver el catálogo</Link>
          </div>
          <div className={styles.rows} aria-hidden="true">
            <div className={`${styles.row} vhs-exempt`} data-dir="left">
              <div className={styles.track}>{rowA.map((c, i) => <Art key={i} card={c} className={styles.rowCard} />)}</div>
            </div>
            <div className={`${styles.row} vhs-exempt`} data-dir="right">
              <div className={styles.track}>{rowB.map((c, i) => <Art key={i} card={c} className={styles.rowCard} />)}</div>
            </div>
          </div>
          <span className={styles.stripe} aria-hidden="true" />
        </section>
      )}

      {/* ---------------------------------------------------------------- how it works: a real sequence */}
      <section ref={steps} className={styles.steps}>
        <h2 className={styles.sectionTitle}>Cómo funciona</h2>
        <ol className={styles.stepList}>
          {STEPS.map((s, i) => (
            <li key={s.title} style={{ '--i': i } as CSSProperties}>
              <span className={styles.stepNum} aria-hidden="true">{i + 1}</span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ---------------------------------------------------------------- trust, sellers, questions */}
      <section className={styles.trust}>
        <div className={styles.trustCopy}>
          <h2 className={styles.sectionTitle}>Cada decisión te dice por qué</h2>
          <p>Cuando algo no se puede hacer, TEZG te dice qué pasó, por qué y qué puedes hacer ahora.</p>
          <ul className={styles.ticks}>
            <li>Sin pasarela de pagos: el dinero va directo a la tienda.</li>
            <li>Tiendas verificadas con documentos.</li>
            <li>Precios en pesos colombianos, con la fecha del precio.</li>
          </ul>
        </div>
        <figure className={styles.specimen}>
          <figcaption>Así se ve cuando algo no se puede</figcaption>
          <ExplainabilityBanner decision={TRUST_DECISION} />
        </figure>
      </section>

      <section className={styles.sellers}>
        <h2 className={styles.sectionTitle}>Para vendedores</h2>
        <article>
          <h3>Vende lo que te sobra</h3>
          <p>Completa tu perfil con un punto de encuentro, publica tus cartas y ábrelas a intercambios. Los compradores te escriben para acordar la entrega.</p>
          <Link to="/vender/nueva" className={styles.rowLink}>Publicar una carta</Link>
        </article>
        <article>
          <h3>Vende con sello verificado</h3>
          <p>Solicita la verificación con tus documentos, publica mientras la revisamos y vende dentro de TEZG con una comisión pequeña por venta, pagada con saldo prepagado.</p>
          <Link to="/tienda/solicitud" className={styles.rowLink}>Verificar mi tienda</Link>
        </article>
      </section>

      <section className={styles.faqBand}>
        <h2 className={styles.sectionTitle}>Preguntas frecuentes</h2>
        <div>
          {FAQ.map(([q, a]) => <details key={q} className={styles.faq}><summary>{q}</summary><p>{a}</p></details>)}
        </div>
      </section>

      {/* ---------------------------------------------------------------- the end of the tape */}
      <section ref={close} className={`${styles.tape} ${styles.close}`}>
        <Wordmark spectrum label={null} className={styles.closeMark} />
        <div className={styles.closeBody}>
          <p className={styles.closeLine}>Tu carpeta, en pesos, desde hoy.</p>
          <div className={styles.actions}>
            <Link className="button-link primary" to="/catalogo">{t.landing.explore}</Link>
            <Link className="button-link" to={startTo}>{t.landing.start}</Link>
          </div>
        </div>
        <span className={styles.stripe} aria-hidden="true" />
      </section>
    </div>
  );
}
