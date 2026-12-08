import { tr } from './tr';
// The app's own es-CO text (FRONTEND_PLAN.md §5 → Text). One locale, one typed dictionary, no i18n library.
//
// Refusals are NOT here: the server writes their text (`decision.humanMessage`) and the app renders it as
// is. This file holds only what the app says on its own: labels, headings, transport failures, and the
// sign-in copy Better Auth does not write. Sources: backend/_bmad-output/planning-artifacts/ux/
// microcopy-es-CO.md and EXPERIENCE.md → Voice and Tone (tú on buyer and seller surfaces).
export const t = {
  brand: 'TEZG',
  skipToContent: tr('Saltar al contenido'),

  nav: {
    label: tr('Principal'),
    catalog: tr('Catálogo'),
    nearby: tr('Cerca de ti'),
    collection: tr('Mi colección'),
    sell: tr('Vender'),
    activity: tr('Actividad'),
    account: tr('Cuenta'),
    signIn: tr('Ingresar'),
    signUp: tr('Crear cuenta'),
    privacy: tr('Aviso de privacidad'),
    help: tr('Ayuda'),
    signOut: tr('Salir'),
    shopDesk: tr('Mi tienda'),
    admin: tr('Administración'),
    dev: tr('Consolas de desarrollo'),
    scan: tr('Escanear cartas para vender'),
  },

  look: {
    label: tr('Apariencia'),
    theme: tr('Estilo'),
    classic: tr('Día y noche'),
    crt: 'CRT / VHS',
    mode: tr('Modo'),
    light: tr('Día'),
    dark: tr('Noche'),
    system: tr('Como el dispositivo'),
    effects: tr('Efectos'),
    effectsFull: tr('Completos'),
    effectsReduced: tr('Reducidos'),
    effectsOff: tr('Sin efectos'),
    language: tr('Idioma'),
    setNames: tr('Nombres de sets'),
  },

  state: {
    loading: tr('Cargando…'),
    stillWorking: tr('Sigue en proceso…'),
    retry: tr('Reintentar'),
    offline: tr('Estás sin conexión. Lo que hagas no se enviará hasta que vuelva la conexión.'),
  },

  transport: {
    /** "{what}" names the thing that failed to load: "tus pedidos", "esta página". */
    offline: (what: string) => tr('No pudimos cargar {0} porque se perdió la conexión. Revisa tu conexión y vuelve a intentarlo.', what),
    timeout: (what: string) => tr('No pudimos cargar {0} porque el servidor tardó demasiado en responder. Vuelve a intentarlo.', what),
    server: (what: string) => tr('No pudimos cargar {0} por un problema de nuestro lado. Ya quedó registrado; vuelve a intentarlo en unos segundos.', what),
  },

  form: {
    summary: (n: number) => (n === 1 ? tr('Revisa 1 campo antes de continuar:') : tr('Revisa {0} campos antes de continuar:', n)),
    /** The same summary on usted surfaces: the business application and the admin panel (microcopy-es-CO.md §1). */
    summaryUsted: (n: number) => (n === 1 ? tr('Revise 1 campo antes de continuar:') : tr('Revise {0} campos antes de continuar:', n)),
    required: (field: string) => tr('Escribe {0}.', field),
  },

  signIn: {
    title: tr('Ingresar'),
    lead: tr('Ingresa con el correo y la contraseña de tu cuenta de TEZG.'),
    email: tr('Correo electrónico'),
    emailField: tr('tu correo electrónico'),
    password: tr('Contraseña'),
    passwordField: tr('tu contraseña'),
    submit: tr('Ingresar'),
    pending: tr('Ingresando…'),
    wrongCredentials: tr('El correo o la contraseña no coinciden. Revísalos e inténtalo de nuevo.'),
    throttled: (hora: string | null) => hora
      ? tr('Hubo demasiados intentos de ingreso seguidos. Por seguridad, podrás intentarlo de nuevo a las {0}.', hora)
      : tr('Hubo demasiados intentos de ingreso seguidos. Por seguridad, espera unos minutos antes de intentarlo de nuevo.'),
    lostConnection: tr('No sabemos si pudiste ingresar porque se perdió la conexión. Revisa tu conexión y vuelve a intentarlo.'),
    serverError: tr('No pudimos iniciar tu sesión en este momento. Ya quedó registrado; vuelve a intentarlo en unos segundos.'),
    returnNotice: tr('Inicia sesión para continuar. Te traeremos de vuelta a esta página.'),
    noAccount: tr('¿Aún no tienes cuenta?'),
    createOne: tr('Crea una'),
  },

  account: {
    title: tr('Cuenta'),
    greeting: (name: string) => tr('Hola, {0}.', name),
    email: tr('Correo'),
    emailVerified: tr('Confirmado'),
    emailUnverified: tr('Sin confirmar'),
    emailUnverifiedHint: tr('Para comprar, ofertar o escribir a vendedores, primero confirma tu correo.'),
    soon: tr('Aquí vas a encontrar tu perfil, tus ventas y tus reseñas.'),
  },

  landing: {
    title: tr('Tu colección Pokémon TCG, en pesos y en un solo lugar'),
    lead: tr('Organiza tus cartas, mira cuánto valen en pesos colombianos y compra, vende o intercambia con coleccionistas y tiendas verificadas.'),
    explore: tr('Explorar el catálogo'),
    start: tr('Crear mi colección'),
  },

  status: {
    title: tr('Estado del servicio'),
    lead: tr('Si algo no carga, aquí puedes ver si el servicio está funcionando.'),
    live: tr('Servidor'),
    ready: tr('Listo para atender'),
    database: tr('Base de datos'),
    migrations: tr('Esquema de datos'),
    ok: tr('Funcionando'),
    down: tr('Sin respuesta'),
    notReady: tr('Todavía no está listo'),
    unknown: tr('Sin información'),
    checkedAt: (hora: string) => tr('Revisado a las {0}.', hora),
    check: tr('Volver a revisar'),
  },

  notAvailable: {
    title: tr('No disponible'),
    page: tr('No encontramos esta página en tu cuenta.'),
    /** With no session there is no account to speak of (QA 2026-12, BL-08). */
    pageSignedOut: tr('No encontramos esta página.'),
    home: tr('Ir al inicio'),
  },

  shell: {
    shopTitle: tr('Mi tienda'),
    adminTitle: tr('Administración'),
    devTitle: tr('Consolas de desarrollo'),
    devBanner: tr('Consola de desarrollo · datos de prueba'),
    sectionSoon: tr('Esta sección todavía no tiene contenido.'),
  },
} as const;
