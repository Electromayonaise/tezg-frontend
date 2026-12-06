// `/` — the landing page (FRONTEND_PLAN.md §9): make a first-time visitor understand TEZG in one scroll and reach the
// catalog or a sign-up. The page runs edge to edge (Shell drops the content column on `/`) and reads like a tape
// being played: the scroll is the playhead, an on-screen counter keeps the time, and each section is a scene that
// plays as it passes. Copy, headline and actions are real HTML in every look. The big visuals use chase cards (CHASES,
// self-hosted under /cards) because those are what make a collector stop; the moving shelf shows the live catalog from
// `catalog.browse`. Every card keeps its true colours (above the VHS layer), and no price or figure is invented.
// Motion: scenes are driven by useScrollScene (CSS reads `--p`); with effects off or reduced motion every scene
// rests at its finished state and nothing moves on its own.
import { useEffect, useRef, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { Link } from 'react-router';
import { useProcedure } from '../api/query';
import { useViewer } from '../api/session';
import { t } from '../i18n/es-CO';
import { dia, hora } from '../lib/format';
import { Background } from '../ui/fx/Background';
import { useEffectsLevel } from '../ui/fx/effects';
import { ExplainabilityBanner } from '../ui/patterns/ExplainabilityBanner';
import { Osd } from '../ui/primitives/Osd';
import { PageHeading } from '../ui/primitives/PageHeading';
import { Wordmark } from '../ui/primitives/Wordmark';
import { useCountOnce, useScrollScene } from './useScrollScene';
import styles from './landing.module.css';

import { localeTag } from '../i18n/language';
import { tr } from '../i18n/tr';
const PILLARS = [
  { title: tr('Colección'), text: tr('Tus cartas en carpetas como las de verdad, con su valor en pesos y cuánto cambió en 30 días. Las ordenas arrastrándolas, bolsillo por bolsillo.'), to: '/coleccion', cta: tr('Abrir mi carpeta') },
  { title: tr('Mercado'), text: tr('Compra a tiendas verificadas con transferencia y comprobante. Sin pasarelas de pago: el dinero va directo a la tienda.'), to: '/catalogo', cta: tr('Ver el catálogo') },
  { title: tr('Intercambios'), text: tr('Ofrece cartas por cartas a coleccionistas cerca de ti, con contraofertas por turnos y entrega en persona.'), to: '/cerca', cta: tr('Ver quién está cerca') },
  { title: tr('Comunidad'), text: tr('Solo quien compró puede reseñar a una tienda, y cada vendedor tiene un perfil público con su historial.'), to: '/catalogo', cta: tr('Explorar') },
];

const STEPS = [
  { title: tr('Arma tu carpeta'), text: tr('Agrega tus cartas desde el catálogo y mira cuánto vale tu colección hoy y hace 30 días.') },
  { title: tr('Compra con comprobante'), text: tr('Reservas la carta, transfieres a la tienda, subes el comprobante y sigues el pedido en tres pasos.') },
  { title: tr('Intercambia en persona'), text: tr('Ofreces tus cartas, negocian por turnos y, cuando aceptan, reciben los datos para encontrarse.') },
];

const FAQ = [
  [tr('¿TEZG cobra por comprar?'), tr('No. Pagas a la tienda por transferencia, como siempre; las tiendas pagan una comisión por cada venta.')],
  [tr('¿Cómo sé que una tienda es confiable?'), tr('Las tiendas verificadas mostraron sus documentos a TEZG. Además, solo quien compró puede reseñar una tienda.')],
  [tr('¿De dónde salen los precios?'), tr('De un precio de referencia del mercado convertido a pesos con la TRM del día, y te decimos de qué fecha es.')],
  [tr('¿Puedo vender si no tengo tienda?'), tr('Sí. Completa tu perfil de vendedor y publica; los compradores te contactan para acordar la entrega.')],
];

const STATEMENT = tr('Cuatro lugares para una sola carta.').split(' ');

type Card = { key: string; name: string; set: string; imageUrl: string };

/** Chase cards from Sword & Shield, Scarlet & Violet and Mega Evolution, self-hosted (500 px webp). */
const CHASES = {
  moonbreon: { name: 'Umbreon VMAX', set: 'Evolving Skies', file: 'moonbreon' },
  sunbreon: { name: 'Espeon VMAX', set: 'Fusion Strike', file: 'sunbreon' },
  mewtwoRocket: { name: "Team Rocket's Mewtwo ex", set: 'Destined Rivals', file: 'mewtwo-rocket' },
  megaGengar: { name: 'Mega Gengar ex', set: 'Ascended Heroes', file: 'mega-gengar' },
  megaCharizardX: { name: 'Mega Charizard X ex', set: 'Phantasmal Flames', file: 'mega-charizard-x' },
  charizard151: { name: 'Charizard ex', set: '151', file: 'charizard-151' },
  umbreonPrismatic: { name: 'Umbreon ex', set: 'Prismatic Evolutions', file: 'umbreon-prismatic' },
  pikachuSurging: { name: 'Pikachu ex', set: 'Surging Sparks', file: 'pikachu-surging' },
  rayquaza: { name: 'Rayquaza VMAX', set: 'Evolving Skies', file: 'rayquaza' },
  giratina: { name: 'Giratina V', set: 'Lost Origin', file: 'giratina' },
  magikarp: { name: 'Magikarp', set: 'Paldea Evolved', file: 'magikarp' },
  megaGardevoir: { name: 'Mega Gardevoir ex', set: 'Mega Evolution', file: 'mega-gardevoir' },
} as const;
type ChaseId = keyof typeof CHASES;
const chase = (id: ChaseId): Card => ({ key: id, name: CHASES[id].name, set: CHASES[id].set, imageUrl: `/cards/${CHASES[id].file}.webp` });

/** The hand in the hero, left to right; the strongest card in the middle. */
const HAND: ChaseId[] = ['sunbreon', 'megaGengar', 'moonbreon', 'mewtwoRocket', 'megaCharizardX'];
const BINDER: ChaseId[] = ['magikarp', 'giratina', 'rayquaza', 'pikachuSurging', 'umbreonPrismatic', 'megaGardevoir', 'charizard151', 'sunbreon', 'megaGengar'];
/** The card the statement scene gathers everything into. */
const STATEMENT_CARD = chase('charizard151');

const TRUST_DECISION = {
  outcome: 'rejected' as const,
  reasonCode: 'InsufficientQuantity',
  humanMessage: tr('Solo quedan 2 unidades y pediste 3. Ajusta la cantidad.'),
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

/** A real card's picture, decorative here (the scene beside it says what it shows), above the VHS layer. */
function Art({ card, className, eager }: { card: Card | undefined; className?: string | undefined; eager?: boolean }) {
  if (!card) return <span className={`${styles.art} ${styles.artEmpty} ${className ?? ''}`} />;
  return <img className={`${styles.art} ${className ?? ''}`} src={card.imageUrl} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" referrerPolicy="no-referrer" draggable={false} />;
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
  return <span ref={ref} className={`osd ${styles.counter}`} aria-hidden="true">{tr('PLAY ▶ 00:00:00:00')}</span>;
}

/** What each pillar looks like inside TEZG, drawn with real cards. Decorative: the text beside it says the same. */
function PillarScene({ i }: { i: number }) {
  if (i === 0) {
    return (
      <div className={styles.binderPage}>
        {BINDER.map((id) => <span key={id} className={styles.pocket}><Art card={chase(id)} /></span>)}
      </div>
    );
  }
  if (i === 1) {
    return (
      <div className={styles.market}>
        <Art card={chase('umbreonPrismatic')} className={styles.marketCard} />
        <div className={styles.marketSide}>
          <span className={styles.seal}><span aria-hidden="true">✓</span> {' '}{tr('Tienda verificada')}</span>
          <ol className={styles.order}>
            <li data-state="done">{tr('Reservada')}</li>
            <li data-state="done">{tr('Comprobante enviado')}</li>
            <li data-state="current">{tr('En camino')}</li>
          </ol>
        </div>
      </div>
    );
  }
  if (i === 2) {
    return (
      <div className={styles.trade}>
        <figure><Art card={chase('pikachuSurging')} /><figcaption>{tr('Tu carta')}</figcaption></figure>
        <span className={styles.swap} aria-hidden="true">⇄</span>
        <figure><Art card={chase('megaGardevoir')} /><figcaption>{tr('La suya')}</figcaption></figure>
        <p className={styles.turn}>{tr('Contraoferta, turno 2')}</p>
      </div>
    );
  }
  return (
    <div className={styles.review}>
      <p className={styles.stars} aria-hidden="true">★★★★★</p>
      <p className={styles.reviewTag}>{tr('Compra verificada')}</p>
      <p className={styles.reviewText}>{tr('«Así se ve una reseña: solo la puede escribir quien compró en esa tienda.»')}</p>
      <div className={styles.reviewCards}>{(['giratina', 'rayquaza', 'magikarp'] as const).map((id) => <Art key={id} card={chase(id)} />)}</div>
    </div>
  );
}

/** The catalog's size, counting up once when it comes on screen. Its own component, so the count's frames re-render
 *  one span and not the page. */
function CountFigure({ value, animate }: { value: number; animate: boolean }) {
  const [ref, shown] = useCountOnce<HTMLSpanElement>(value, animate);
  return <span ref={ref} className={styles.figureNum}>{shown.toLocaleString(localeTag())}</span>;
}

/** The four pillars, one row each: the words on one side and their scene on the other, alternating, so each scene
 *  scrolls with its own text. */
function Pillars() {
  return (
    <section className={styles.pillars} aria-labelledby="pilares">
      <h2 id="pilares" className={styles.sectionTitle}>{tr('Lo que puedes hacer')}</h2>
      <div className={styles.pillarList}>
        {PILLARS.map((p, i) => (
          <article key={p.title} className={styles.pillar}>
            <div className={styles.pillarCopy}>
              <h3>{p.title}</h3>
              <p>{p.text}</p>
              <Link to={p.to} className={styles.rowLink}>{p.cta}</Link>
            </div>
            <div className={`${styles.pillarScreen} ${styles.tapeScreen} vhs-exempt`} aria-hidden="true">
              <div className={styles.pillarScene}><PillarScene i={i} /></div>
              <p className={styles.channel}>{tr('CH {0}', String(i + 1).padStart(2, '0'))}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export default function LandingPage() {
  const { animate, theme } = useEffectsLevel();
  const viewer = useViewer();
  const sample = useProcedure('catalog.browse', { filters: { kind: 'card' }, page: 1, pageSize: 24 }, { staleTime: 60_000 });
  const cards: Card[] = (sample.data?.entries ?? []).flatMap((e) => (e.imageUrl ? [{ key: e.catalogEntryId, name: e.name, set: '', imageUrl: e.imageUrl }] : []));
  const startTo = viewer.data ? '/coleccion' : '/registrarse';
  const now = new Date();

  const hero = useScrollScene<HTMLElement>('leave', animate);
  const statement = useScrollScene<HTMLElement>('pin', animate);
  const shelf = useScrollScene<HTMLElement>('pass', animate);
  const steps = useScrollScene<HTMLElement>('pass', animate);
  const close = useScrollScene<HTMLElement>('pass', animate);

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
        {theme === 'crt' && <><Background name="CRTWarp" /><span className={styles.scrim} aria-hidden="true" /></>}
        <p className={styles.osdTop} aria-hidden="true">
          <Osd>{tr('PLAY ▶')}</Osd><Osd>{`SP  ${dia(now).toUpperCase()}  ${hora(now)}`}</Osd>
        </p>
        <div className={styles.heroCopy}>
          <PageHeading title={tr('Inicio')}>{t.landing.title}</PageHeading>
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
              <Art card={chase(HAND[i]!)} eager />
            </span>
          ))}
        </div>
        <p className={styles.cue} aria-hidden="true"><Osd>{tr('▼ DESLIZA')}</Osd></p>
        <span className={styles.stripe} aria-hidden="true" />
      </section>

      {/* ---------------------------------------------------------------- the problem, played as you scroll */}
      <section ref={statement} className={styles.statement}>
        <div className={styles.statementStage}>
          <div className={styles.statementCopy}>
            <h2 className={styles.statementLine}>
              {STATEMENT.map((w, i) => <span key={i} style={{ '--i': i } as CSSProperties}>{w} </span>)}
            </h2>
            <p className={styles.problem}>{tr('Hoy coleccionar en Colombia es mirar precios en dólares en una página, convertirlos a mano, preguntar en grupos de WhatsApp y llevar la colección en una hoja de cálculo.')}</p>
            <p className={styles.answer}>{tr('TEZG lo junta en una sola pantalla, en pesos.')}</p>
          </div>
          {/* The four places a collector checks today, around one card; as the scene plays they fold into it and TEZG's
              answer takes their place. Above the VHS layer, so it is the sharpest thing on screen. */}
          <div className={`${styles.merge} vhs-exempt`} aria-hidden="true">
            <span className={styles.mergeGlow} />
            <Art card={STATEMENT_CARD} className={styles.mergeCard} />
            <div className={`${styles.bit} ${styles.sticker}`} style={{ '--k': 0 } as CSSProperties}>
              <b>{tr('US$')}</b><span>{tr('¿y en pesos?')}</span>
            </div>
            <div className={`${styles.bit} ${styles.calc}`} style={{ '--k': 1 } as CSSProperties}>
              <span className={styles.lcd}><small>{tr('USD × TRM')}</small>= ?</span>
              <span className={styles.keys}>{['7', '8', '9', '×'].map((k) => <i key={k}>{k}</i>)}</span>
            </div>
            <div className={`${styles.bit} ${styles.chat}`} style={{ '--k': 2 } as CSSProperties}>
              <span data-me>{tr('¿En cuánto la dejas?')}</span>
              <span>{tr('Escríbeme al privado')}</span>
            </div>
            <div className={`${styles.bit} ${styles.sheet}`} style={{ '--k': 3 } as CSSProperties}>
              {['', 'A', 'B', 'C'].map((h) => <i key={h || '0'} data-head>{h}</i>)}
              {[1, 2, 3].map((r) => [<i key={`r${r}`} data-head>{r}</i>, <i key={`a${r}`}><u /></i>, <i key={`b${r}`}><u /></i>, <i key={`c${r}`}>{r === 2 ? '=B2*TRM' : <u />}</i>])}
            </div>
            <div className={styles.answerTag}>
              <Wordmark label={null} className={styles.tagMark} />
              <strong>{STATEMENT_CARD.name}</strong>
              <span className={styles.tagSet}>{STATEMENT_CARD.set}</span>
              <ul>
                <li>{tr('Precio de referencia en pesos')}</li>
                <li>{tr('Con la TRM del día y su fecha')}</li>
                <li>{tr('Guardada en tu carpeta')}</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- the four pillars, one screen each */}
      <Pillars />

      {/* ---------------------------------------------------------------- the live catalog, as a moving shelf */}
      {cards.length > 0 && (
        <section ref={shelf} className={`${styles.tape} ${styles.shelf}`}>
          <div className={styles.shelfHead}>
            <h2 className={styles.sectionTitle}>{tr('El catálogo, en vivo')}</h2>
            <p className={styles.figure}><CountFigure value={sample.data?.total ?? 0} animate={animate} /> {' '}{tr('cartas para buscar, guardar y comprar en pesos.')}</p>
            <Link to="/catalogo" className="button-link primary">{tr('Ver el catálogo')}</Link>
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
        <h2 className={styles.sectionTitle}>{tr('Cómo funciona')}</h2>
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
          <h2 className={styles.sectionTitle}>{tr('Cada decisión te dice por qué')}</h2>
          <p>{tr('Cuando algo no se puede hacer, TEZG te dice qué pasó, por qué y qué puedes hacer ahora.')}</p>
          <ul className={styles.ticks}>
            <li>{tr('Sin pasarela de pagos: el dinero va directo a la tienda.')}</li>
            <li>{tr('Tiendas verificadas con documentos.')}</li>
            <li>{tr('Precios en pesos colombianos, con la fecha del precio.')}</li>
          </ul>
        </div>
        <figure className={styles.specimen}>
          <figcaption>{tr('Así se ve cuando algo no se puede')}</figcaption>
          <ExplainabilityBanner decision={TRUST_DECISION} />
        </figure>
      </section>

      <section className={styles.sellers}>
        <h2 className={styles.sectionTitle}>{tr('Para vendedores')}</h2>
        <article>
          <h3>{tr('Vende lo que te sobra')}</h3>
          <p>{tr('Completa tu perfil con un punto de encuentro, publica tus cartas y ábrelas a intercambios. Los compradores te escriben para acordar la entrega.')}</p>
          <Link to="/vender/nueva" className={styles.rowLink}>{tr('Publicar una carta')}</Link>
        </article>
        <article>
          <h3>{tr('Vende con sello verificado')}</h3>
          <p>{tr('Solicita la verificación con tus documentos, publica mientras la revisamos y vende dentro de TEZG con una comisión pequeña por venta, pagada con saldo prepagado.')}</p>
          <Link to="/tienda/solicitud" className={styles.rowLink}>{tr('Verificar mi tienda')}</Link>
        </article>
      </section>

      <section className={styles.faqBand}>
        <h2 className={styles.sectionTitle}>{tr('Preguntas frecuentes')}</h2>
        <div>
          {FAQ.map(([q, a]) => <details key={q} className={styles.faq}><summary>{q}</summary><p>{a}</p></details>)}
        </div>
      </section>

      {/* ---------------------------------------------------------------- the end of the tape */}
      <section ref={close} className={`${styles.tape} ${styles.close}`}>
        <Wordmark spectrum label={null} className={styles.closeMark} />
        <div className={styles.closeBody}>
          <p className={styles.closeLine}>{tr('Tu carpeta, en pesos, desde hoy.')}</p>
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
