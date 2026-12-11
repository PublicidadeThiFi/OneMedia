import apiClient from './apiClient';

export type BillingCheckoutProvider = 'CAKTO' | 'ASAAS';

// Destinos de checkout aceitos por provider. O Asaas devolve a fatura da 1ª
// cobrança (www.asaas.com/i/... em produção, sandbox.asaas.com/i/... no teste).
const CHECKOUT_HOSTS: Record<BillingCheckoutProvider, readonly string[]> = {
  CAKTO: ['pay.cakto.com.br'],
  ASAAS: ['www.asaas.com', 'asaas.com', 'sandbox.asaas.com'],
};
const pendingAttemptKeys = new Map<string, string>();
const PENDING_OFFER_STORAGE_KEY = 'onemedia:billing:pending-offer';

export interface BillingCheckoutResponse {
  provider: BillingCheckoutProvider;
  checkoutSessionId: string;
  offerCode: string;
  checkoutUrl: string;
  expiresAt: string | null;
}

function normalizeOfferCode(value: string): string {
  return String(value || '').trim().toUpperCase();
}

function randomId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 14)}`;
}

function getAttemptKey(offerCode: string): string {
  const normalized = normalizeOfferCode(offerCode);
  const existing = pendingAttemptKeys.get(normalized);
  if (existing) return existing;

  const created = `web:${normalized.toLowerCase()}:${randomId()}`;
  pendingAttemptKeys.set(normalized, created);
  return created;
}

function isCheckoutProvider(value: unknown): value is BillingCheckoutProvider {
  return value === 'CAKTO' || value === 'ASAAS';
}

export function validateCheckoutUrl(rawUrl: string, provider: BillingCheckoutProvider = 'CAKTO'): string {
  let url: URL;
  try {
    url = new URL(String(rawUrl || '').trim());
  } catch {
    throw new Error('Checkout retornou uma URL inválida.');
  }

  if (url.protocol !== 'https:' || !CHECKOUT_HOSTS[provider].includes(url.hostname.toLowerCase())) {
    throw new Error('Checkout retornou um destino não autorizado.');
  }

  return url.toString();
}

export type FirstCheckoutAddons = Partial<Record<'MEDIA_P' | 'MEDIA_M' | 'MEDIA_G' | 'MEDIA_GG' | 'OWNER_EXTRA', number>>;

/** Só os adicionais com quantidade > 0, ou null. */
function pickAddons(addons?: FirstCheckoutAddons | null): FirstCheckoutAddons | null {
  if (!addons) return null;
  const out: FirstCheckoutAddons = {};
  for (const [k, v] of Object.entries(addons)) if (Number(v) > 0) out[k as keyof FirstCheckoutAddons] = Math.floor(Number(v));
  return Object.keys(out).length ? out : null;
}

export async function createBillingCheckout(offerCode: string, addons?: FirstCheckoutAddons | null): Promise<BillingCheckoutResponse> {
  const normalized = normalizeOfferCode(offerCode);
  if (!normalized) throw new Error('Oferta inválida para checkout.');

  const chosen = pickAddons(addons);
  // A chave muda quando os adicionais mudam, para não reaproveitar outro pagamento.
  const attemptId = chosen
    ? `${normalized}+${Object.entries(chosen).sort().map(([k, v]) => `${k}${v}`).join('')}`
    : normalized;
  const idempotencyKey = getAttemptKey(attemptId);

  const response = await apiClient.post<BillingCheckoutResponse>(
    '/billing/checkout',
    chosen ? { offerCode: normalized, addons: chosen } : { offerCode: normalized },
    {
      headers: {
        'Idempotency-Key': idempotencyKey,
      },
    },
  );

  const data = response.data;
  if (!data || !isCheckoutProvider(data.provider) || normalizeOfferCode(data.offerCode) !== normalized) {
    throw new Error('Backend retornou um checkout incompatível com a oferta selecionada.');
  }

  return {
    ...data,
    checkoutUrl: validateCheckoutUrl(data.checkoutUrl, data.provider),
  };
}

/**
 * Abre o pagamento. Com `targetWindow` (aba aberta no clique, antes da
 * chamada ao servidor, para o navegador não bloquear), o pagamento abre nela
 * e o painel continua na aba atual. Sem ela, redireciona a aba atual.
 * Devolve 'new_tab' ou 'redirect'.
 */
export async function startBillingCheckout(
  offerCode: string,
  targetWindow?: Window | null,
  addons?: FirstCheckoutAddons | null,
): Promise<'new_tab' | 'redirect'> {
  const normalized = normalizeOfferCode(offerCode);
  let checkout: BillingCheckoutResponse;
  try {
    checkout = await createBillingCheckout(normalized, addons);
  } catch (error) {
    if (targetWindow && !targetWindow.closed) targetWindow.close();
    throw error;
  }

  for (const key of Array.from(pendingAttemptKeys.keys())) {
    if (key === normalized || key.startsWith(`${normalized}+`)) pendingAttemptKeys.delete(key);
  }
  clearPendingBillingOffer(normalized);

  if (typeof window === 'undefined') {
    throw new Error('Redirecionamento para checkout indisponível fora do navegador.');
  }

  if (targetWindow && !targetWindow.closed) {
    targetWindow.location.href = checkout.checkoutUrl;
    return 'new_tab';
  }

  window.location.assign(checkout.checkoutUrl);
  return 'redirect';
}

/** Abre uma aba vazia no clique; null se o navegador bloquear. */
export function openCheckoutTab(): Window | null {
  if (typeof window === 'undefined') return null;
  try {
    const tab = window.open('', '_blank');
    if (tab) {
      tab.opener = null;
      tab.document.title = 'Abrindo pagamento…';
      tab.document.body.innerHTML =
        '<p style="font-family:system-ui,sans-serif;padding:24px;color:#374151">Abrindo a página de pagamento…</p>';
    }
    return tab;
  } catch {
    return null;
  }
}

export function rememberPendingBillingOffer(offerCode: string): void {
  const normalized = normalizeOfferCode(offerCode);
  if (!normalized || typeof window === 'undefined') return;

  try {
    window.sessionStorage.setItem(PENDING_OFFER_STORAGE_KEY, normalized);
  } catch {
    // sessionStorage may be unavailable in hardened browsers; Settings remains a fallback.
  }
}

export function getPendingBillingOffer(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const value = normalizeOfferCode(window.sessionStorage.getItem(PENDING_OFFER_STORAGE_KEY) || '');
    return value || null;
  } catch {
    return null;
  }
}

export function clearPendingBillingOffer(expectedOfferCode?: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (expectedOfferCode) {
      const current = getPendingBillingOffer();
      if (current && current !== normalizeOfferCode(expectedOfferCode)) return;
    }
    window.sessionStorage.removeItem(PENDING_OFFER_STORAGE_KEY);
  } catch {
    // no-op
  }
}

export async function resumePendingBillingCheckout(): Promise<boolean> {
  const pendingOffer = getPendingBillingOffer();
  if (!pendingOffer) return false;

  await startBillingCheckout(pendingOffer);
  return true;
}
