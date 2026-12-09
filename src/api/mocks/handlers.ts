// The mock backend for `npm run dev:mock` and the component tests. It knows the two E2E demo accounts, keeps
// one session in memory, answers the health probes, and refuses every procedure it does not mock with the
// server's own "Unexpected" shape, so a screen built against it meets the same states as the real thing.
// Each phase adds the procedures its screens read, through `procedure()`, typed from the contract.
import { http, HttpResponse } from 'msw/http';
import { procedure, refusal } from './contract';

export interface MockAccount {
  id: string;
  name: string;
  email: string;
  password: string;
  emailVerified: boolean;
  isAdmin: boolean;
  sellerKind: 'none' | 'individual' | 'business';
  verification: 'none' | 'Pending' | 'Approved' | 'Rejected';
}

export const DEMO_ACCOUNTS: readonly MockAccount[] = [
  { id: 'cjulian00000000000000000', name: 'Julián', email: 'julian.e2e@tezg.test', password: 'clave-segura-de-julian', emailVerified: true, isAdmin: false, sellerKind: 'none', verification: 'none' },
  { id: 'ccamila00000000000000000', name: 'Camila', email: 'camila.e2e@tezg.test', password: 'clave-segura-de-camila', emailVerified: true, isAdmin: false, sellerKind: 'none', verification: 'none' },
  { id: 'csebastian00000000000000', name: 'Sebastián', email: 'admin.demo@tezg.test', password: 'clave-demo-admin', emailVerified: true, isAdmin: true, sellerKind: 'none', verification: 'none' },
  { id: 'candres00000000000000000', name: 'Cartas Andrés', email: 'andres.demo@tezg.test', password: 'clave-demo-andres', emailVerified: true, isAdmin: false, sellerKind: 'business', verification: 'Approved' },
];

type Account = MockAccount;

/** The signed-in account of the mock, shared by all handlers. Tests reset it through `resetMockSession`. */
let current: Account | null = null;

/** Each account's languages (decision log Impl-2 #67); an account nobody touched holds the column defaults. */
const preferencesOf = new Map<string, { uiLanguage: 'es' | 'en'; setNameLanguage: 'en' | 'es' }>();
const DEFAULT_PREFERENCES = { uiLanguage: 'es', setNameLanguage: 'en' } as const;

/** Each individual seller's saved profile (BL-53, backend decision log Impl-2 #77); tests seed it through `seedMockProfile`. */
type MockProfile = { displayName: string; contactPhoneE164: string; phoneSharingConsentVersion: string; defaultMeetingPoint: { lat: number; lng: number; city: string }; completedAt: string; updatedAt: string };
const profileOf = new Map<string, MockProfile>();

export function resetMockSession(signedIn: Account | null = null): void {
  current = signedIn;
  preferencesOf.clear();
  profileOf.clear();
}

export function seedMockProfile(accountId: string, profile: Partial<MockProfile> = {}): void {
  const at = '2026-12-01T15:00:00.000Z';
  profileOf.set(accountId, { displayName: 'Valentina', contactPhoneE164: '+573001234567', phoneSharingConsentVersion: 'phone-v1', defaultMeetingPoint: { lat: 4.6533, lng: -74.0836, city: 'Bogotá' }, completedAt: at, updatedAt: at, ...profile });
}

/** The server's normalization of a typed Colombian mobile (BL-59), or null. */
function mockPhone(raw: string): string | null {
  let digits = raw.replace(/[^0-9]/g, '');
  if (digits.length === 12 && digits.startsWith('57')) digits = digits.slice(2);
  else if (raw.trim().startsWith('+')) return null;
  return /^3[0-9]{9}$/.test(digits) ? `+57${digits}` : null;
}

function sessionBody(account: Account) {
  return {
    user: { id: account.id, name: account.name, email: account.email, emailVerified: account.emailVerified },
    session: { id: `s-${account.id}`, expiresAt: new Date(Date.now() + 7 * 86_400_000).toISOString() },
  };
}

/** The one reset link the mock accepts. */
export const MOCK_RESET_TOKEN = 'enlace-vigente';

export const authHandlers = [
  http.get('*/api/auth/get-session', () => HttpResponse.json(current ? sessionBody(current) : null)),
  http.post('*/api/auth/sign-in/email', async ({ request }) => {
    const { email, password } = (await request.json().catch(() => ({}))) as { email?: string; password?: string };
    const account = DEMO_ACCOUNTS.find((a) => a.email === email?.trim().toLowerCase() && a.password === password);
    if (!account) return HttpResponse.json({ code: 'INVALID_EMAIL_OR_PASSWORD', message: 'Invalid email or password' }, { status: 401 });
    current = account;
    return HttpResponse.json({ redirect: false, token: 'mock', user: sessionBody(account).user });
  }),
  http.post('*/api/auth/sign-out', () => {
    current = null;
    return HttpResponse.json({ success: true });
  }),
  // The mail requests answer the same for any email (BL-32, BL-33); the mock sends nothing.
  http.post('*/api/auth/request-password-reset', () => HttpResponse.json({ status: true, message: 'If this email exists in our system, check your email for the reset link' })),
  http.post('*/api/auth/send-verification-email', () => HttpResponse.json({ status: true })),
  // Only MOCK_RESET_TOKEN is a live link; the reset closes every session, as the server does.
  http.post('*/api/auth/reset-password', async ({ request }) => {
    const { token } = (await request.json().catch(() => ({}))) as { token?: string };
    if (token !== MOCK_RESET_TOKEN) return HttpResponse.json({ code: 'INVALID_TOKEN', message: 'Invalid token' }, { status: 400 });
    current = null;
    return HttpResponse.json({ status: true });
  }),
];

/** BE-1: the caller's own capabilities, derived as the server does (FR-IDN-1). */
export const accessHandlers = [
  procedure('access.me', () => {
    if (!current) return refusal('NotAuthenticated', 401, 'Inicia sesión para continuar. Te traeremos de vuelta a esta página.');
    const live = current.verification === 'Pending' || current.verification === 'Approved';
    return {
      userId: current.id, displayName: current.name, emailVerified: current.emailVerified, isAdmin: current.isAdmin,
      sellerKind: current.sellerKind, verification: current.verification,
      capabilities: {
        canBuy: current.emailVerified, canListAsIndividual: current.sellerKind === 'individual', canListAsBusiness: live,
        isVerifiedBusiness: current.verification === 'Approved', canReceiveInAppMessages: live, canModerate: current.isAdmin,
      },
      preferences: preferencesOf.get(current.id) ?? DEFAULT_PREFERENCES,
    };
  }),
  procedure('access.setPreferences', (input) => {
    if (!current) return refusal('NotAuthenticated', 401, 'Inicia sesión para continuar. Te traeremos de vuelta a esta página.');
    const preferences = { uiLanguage: input.uiLanguage, setNameLanguage: input.setNameLanguage };
    preferencesOf.set(current.id, preferences);
    return { preferences };
  }),
  procedure('access.individualProfile', () => {
    if (!current) return refusal('NotAuthenticated', 401, 'Inicia sesión para continuar. Te traeremos de vuelta a esta página.');
    return { profile: profileOf.get(current.id) ?? null };
  }),
  procedure('access.updateIndividualProfile', (input) => {
    if (!current) return refusal('NotAuthenticated', 401, 'Inicia sesión para continuar. Te traeremos de vuelta a esta página.');
    const before = profileOf.get(current.id);
    if (!before) return refusal('IndividualSellerProfileIncomplete', 409, 'Completa tu perfil de vendedor para publicar.');
    const phone = mockPhone(input.contactPhone);
    if (phone === null) {
      return refusal('RequestValidationFailed', 400, 'Revisa los datos del formulario.', { issues: [{ field: 'contactPhone', issue: 'debe ser un celular colombiano de 10 dígitos que empiece por 3, como 300 123 4567' }] });
    }
    const profile = { ...before, displayName: input.displayName, contactPhoneE164: phone, phoneSharingConsentVersion: input.phoneSharingConsentVersion, defaultMeetingPoint: input.defaultMeetingPoint, updatedAt: new Date().toISOString() };
    profileOf.set(current.id, profile);
    return { profile };
  }),
];

/**
 * Scan to list (backend decision log Impl-2 #49): an upload ticket into a mock bucket, recognition as the server answers
 * it while no card model is deployed (every pocket empty, explained), and a batch that publishes every item.
 */
const SIGNED_OUT = () => refusal('NotAuthenticated', 401, 'Inicia sesión para continuar. Te traeremos de vuelta a esta página.');
const explained = (outcome: 'allowed' | 'allowedWithNotice', reasonCode: string, humanMessage: string, inputs: Record<string, unknown>) =>
  ({ outcome, reasonCode, humanMessage, citations: [{ rule: 'Impl-2 #49', inputs }], occurredAt: new Date().toISOString() }) as never;
let scans = 0;
export const scanHandlers = [
  procedure('inventory.scan.createUpload', () => {
    if (!current) return SIGNED_OUT();
    const uploadKey = `card-scan/${current.id}/scan${++scans}`;
    return { uploadKey, signedUrl: `/mock-storage/${encodeURIComponent(uploadKey)}`, token: 'mock' };
  }),
  http.put('*/mock-storage/:key', () => new HttpResponse(null, { status: 200 })),
  procedure('inventory.scan.recognize', ({ rows, cols }) => {
    if (!current) return SIGNED_OUT();
    const slots = Array.from({ length: rows * cols }, (_, i) => ({ row: Math.floor(i / cols), col: i % cols, candidates: [] }));
    return {
      scanId: `scan${scans}`, rows, cols, recognition: 'unavailable' as const, model: null, slots,
      decision: explained('allowedWithNotice', 'ScanRecognitionUnavailable', 'El reconocimiento automático de cartas aún no está disponible. Guardamos tu foto; elige cada carta para publicarla.', { slots: slots.length }),
    };
  }),
  procedure('inventory.createBatch', ({ items }) => {
    if (!current) return SIGNED_OUT();
    const results = items.map((_, index) => ({ index, ok: true, listingId: `listing${index}`, state: 'Active' as const, availability: 1, code: null, decision: null }));
    return { results, created: results.length, decision: explained('allowed', 'ListingBatchCreated', `Publicaste ${results.length} de ${items.length} cartas.`, { created: results.length, requested: items.length }) };
  }),
];

export const healthHandlers = [
  http.get('*/api/health/live', () => HttpResponse.json({ status: 'ok' })),
  http.get('*/api/health/ready', () => HttpResponse.json({ ready: true, checks: { database: 'ok', migrations: 'current' }, pending: [] })),
];

/** Every procedure no handler above answers: the server's 500, as an unwired backend port would give. */
export const fallbackHandlers = [
  http.all('*/api/trpc/:procedure', () => refusal('Unexpected', 500, 'No pudimos completar la solicitud.')),
];

export const handlers = [...authHandlers, ...accessHandlers, ...scanHandlers, ...healthHandlers, ...fallbackHandlers];
