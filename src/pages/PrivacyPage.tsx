// /privacidad — the privacy notice (aviso de privacidad) the sign-up consent and the shop application refer to
// (Ley 1581 de 2012, AD-13, NFR-SYS-12). Static content: who is responsible, what data, what for, with whom, for how
// long (OQ-12's launch defaults), the holder's rights and how to exercise them. The version shown is the one the
// consent records (CONSENT_VERSION); a change to what this page says is a new version.
//
// Before launch: fill RESPONSIBLE with the company's real identifiers and have the text reviewed by a lawyer
// (OQ-12, launch gate LG-2). Until then the bracketed values show as they are.
import { Link } from 'react-router';
import { CONSENT_VERSION } from '../api/auth';
import { PageHeading } from '../ui/primitives/PageHeading';
import styles from './privacy.module.css';

const RESPONSIBLE = {
  name: '[Razón social de TEZG]',
  nit: '[NIT]',
  address: '[Dirección], [Ciudad], Colombia',
  email: '[correo para datos personales]',
  effective: '[fecha de entrada en vigencia]',
};

const SECTIONS = [
  { id: 'responsable', title: 'Quién es responsable de tus datos' },
  { id: 'datos', title: 'Qué datos recogemos' },
  { id: 'finalidades', title: 'Para qué los usamos' },
  { id: 'compartir', title: 'Con quién los compartimos' },
  { id: 'conservacion', title: 'Cuánto tiempo los guardamos' },
  { id: 'derechos', title: 'Tus derechos' },
  { id: 'ejercer', title: 'Cómo ejercerlos' },
  { id: 'seguridad', title: 'Cómo los protegemos' },
  { id: 'cambios', title: 'Cambios y vigencia' },
] as const;

export default function PrivacyPage() {
  return (
    <article className={styles.page}>
      <header className={styles.head}>
        <PageHeading>Aviso de privacidad</PageHeading>
        <p className={styles.lede}>Cómo TEZG trata tus datos personales, según la Ley 1581 de 2012 y sus decretos reglamentarios.</p>
        <p className={styles.version}>Versión {CONSENT_VERSION} · Vigente desde {RESPONSIBLE.effective}</p>
      </header>

      <div className={styles.layout}>
        <nav className={styles.toc} aria-labelledby="toc-title">
          <h2 id="toc-title">En esta página</h2>
          <ol>
            {SECTIONS.map((s) => <li key={s.id}><a href={`#${s.id}`}>{s.title}</a></li>)}
          </ol>
        </nav>

        <div className={styles.body}>
          <aside className={styles.short} aria-labelledby="corto">
            <h2 id="corto">En corto</h2>
            <ul>
              <li>Usamos tus datos para que tengas una cuenta, una colección y puedas comprar, vender e intercambiar cartas.</li>
              <li>No vendemos tus datos ni los usamos para publicidad de terceros.</li>
              <li>Tu teléfono solo se comparte con quien pide contactarte, y solo si lo autorizas aparte.</li>
              <li>Puedes pedirnos en cualquier momento ver, corregir o borrar tus datos, o retirar tu autorización.</li>
            </ul>
          </aside>

          <section id="responsable" className={styles.section}>
            <h2>{SECTIONS[0].title}</h2>
            <p>El responsable del tratamiento es <strong>{RESPONSIBLE.name}</strong>, NIT {RESPONSIBLE.nit}, con domicilio en {RESPONSIBLE.address}.</p>
            <p>Para cualquier asunto sobre tus datos personales escríbenos a <strong>{RESPONSIBLE.email}</strong>. También puedes usar los canales de <Link to="/ayuda">Ayuda</Link>.</p>
          </section>

          <section id="datos" className={styles.section}>
            <h2>{SECTIONS[1].title}</h2>
            <p>Solo recogemos lo que la plataforma necesita para funcionar:</p>
            <dl className={styles.data}>
              <div><dt>Tu cuenta</dt><dd>Nombre, correo electrónico y contraseña (la guardamos cifrada, nunca en texto plano), y la fecha y versión en que aceptaste este aviso.</dd></div>
              <div><dt>Tu colección</dt><dd>Las cartas que registras, tus carpetas, tu lista de deseos y su valor de referencia.</dd></div>
              <div><dt>Si vendes como persona</dt><dd>El nombre que verán los compradores, un teléfono de contacto y tu punto de encuentro habitual. Para compartir el teléfono pedimos una autorización aparte.</dd></div>
              <div><dt>Si registras una tienda</dt><dd>Los datos de identidad legal (cédula, RUT o registro mercantil) y los documentos que los respaldan.</dd></div>
              <div><dt>Compras, intercambios y mensajes</dt><dd>Tus pedidos, los comprobantes de transferencia que subes, tus ofertas de intercambio, tus mensajes y tus reseñas.</dd></div>
              <div><dt>Tu ubicación</dt><dd>Solo si usas «Usar mi ubicación» en Cerca de ti: tu navegador nos da una ubicación aproximada para ordenar los resultados por distancia. No la guardamos en tu cuenta.</dd></div>
              <div><dt>Datos técnicos</dt><dd>La dirección IP y la hora de los intentos de registro e ingreso, para frenar abusos.</dd></div>
            </dl>
            <p>No pedimos datos sensibles (como salud, origen étnico o datos biométricos). La verificación de tiendas la hace una persona; no comparamos rostros ni huellas.</p>
          </section>

          <section id="finalidades" className={styles.section}>
            <h2>{SECTIONS[2].title}</h2>
            <ul>
              <li>Crear y proteger tu cuenta, confirmar tu correo y avisarte de lo que pasa con tus pedidos e intercambios.</li>
              <li>Mostrar tu colección y calcular su valor de referencia en pesos.</li>
              <li>Poner en contacto a compradores y vendedores, y llevar el registro de cada pedido e intercambio.</li>
              <li>Verificar que una tienda es quien dice ser antes de que pueda vender como tienda verificada.</li>
              <li>Atender tus solicitudes de ayuda, resolver disputas y moderar contenido que incumpla las reglas.</li>
              <li>Cumplir obligaciones legales y contables, y responder a autoridades cuando la ley lo exija.</li>
            </ul>
          </section>

          <section id="compartir" className={styles.section}>
            <h2>{SECTIONS[3].title}</h2>
            <ul>
              <li><strong>Con la otra parte de una compra o un intercambio</strong>, solo lo necesario para completarlo: tu nombre visible, tus mensajes y, en una compra, el comprobante que subes.</li>
              <li><strong>Con el equipo de administración de TEZG</strong>, que es el único que ve los documentos de identidad de las tiendas.</li>
              <li><strong>Con proveedores que nos prestan servicios</strong> (alojamiento de la plataforma, almacenamiento de archivos y envío de correos). Tratan los datos por encargo nuestro, bajo contrato, y algunos tienen sus servidores fuera de Colombia.</li>
              <li><strong>Con autoridades</strong>, cuando una ley o una orden lo exija.</li>
            </ul>
            <p>No vendemos ni alquilamos tus datos. TEZG no recibe el dinero de tus compras ni guarda datos de tarjetas: pagas por transferencia directa a la tienda.</p>
          </section>

          <section id="conservacion" className={styles.section}>
            <h2>{SECTIONS[4].title}</h2>
            <table className={styles.table}>
              <thead><tr><th scope="col">Dato</th><th scope="col">Plazo</th></tr></thead>
              <tbody>
                <tr><td>Cuenta y colección</td><td>Mientras tengas la cuenta abierta</td></tr>
                <tr><td>Teléfono de contacto y mensajes</td><td>Hasta 1 año después de cerrar la cuenta</td></tr>
                <tr><td>Documentos de identidad de tiendas</td><td>5 años después de la última decisión sobre la solicitud</td></tr>
                <tr><td>Comprobantes de pago de compras</td><td>5 años</td></tr>
                <tr><td>Comprobantes de recarga de saldo de tiendas</td><td>10 años, por obligaciones contables</td></tr>
              </tbody>
            </table>
            <p>Cumplido el plazo, borramos los datos o los dejamos de forma que ya no te identifiquen.</p>
          </section>

          <section id="derechos" className={styles.section}>
            <h2>{SECTIONS[5].title}</h2>
            <p>Como titular de tus datos tienes derecho a:</p>
            <ul>
              <li>Conocer, actualizar y rectificar tus datos.</li>
              <li>Pedir prueba de la autorización que nos diste.</li>
              <li>Saber, si lo pides, cómo hemos usado tus datos.</li>
              <li>Revocar tu autorización o pedir que borremos tus datos, cuando no haya un deber legal o contractual de conservarlos.</li>
              <li>Acceder gratis a tus datos.</li>
              <li>Presentar quejas ante la Superintendencia de Industria y Comercio, después de haber hecho tu consulta o reclamo ante TEZG.</li>
            </ul>
          </section>

          <section id="ejercer" className={styles.section}>
            <h2>{SECTIONS[6].title}</h2>
            <p>Escribe a <strong>{RESPONSIBLE.email}</strong> desde el correo de tu cuenta, diciendo qué necesitas. Una persona del equipo atiende cada solicitud.</p>
            <ol className={styles.steps}>
              <li><strong>Consultas</strong> (ver qué datos tenemos o cómo los usamos): respondemos en máximo 10 días hábiles. Si necesitamos más tiempo te lo diremos, y no pasaremos de 5 días hábiles más.</li>
              <li><strong>Reclamos</strong> (corregir, actualizar, borrar o revocar): respondemos en máximo 15 días hábiles. Si necesitamos más tiempo te lo diremos, y no pasaremos de 8 días hábiles más.</li>
            </ol>
            <p>Si al reclamo le falta información, te la pediremos en los 5 días hábiles siguientes. Si no la recibimos en 2 meses, entenderemos que desististe.</p>
          </section>

          <section id="seguridad" className={styles.section}>
            <h2>{SECTIONS[7].title}</h2>
            <p>Guardamos las contraseñas cifradas, limitamos los intentos de ingreso, ciframos las conexiones y restringimos quién puede ver cada tipo de dato. Los documentos de identidad de las tiendas solo los abre el equipo que revisa las solicitudes, y cada acceso queda registrado.</p>
          </section>

          <section id="cambios" className={styles.section}>
            <h2>{SECTIONS[8].title}</h2>
            <p>Si cambiamos lo que dice este aviso, publicaremos una versión nueva aquí y te avisaremos. Si el cambio afecta para qué usamos tus datos, te pediremos una autorización nueva. Esta es la versión {CONSENT_VERSION}, vigente desde {RESPONSIBLE.effective}.</p>
          </section>
        </div>
      </div>
    </article>
  );
}
