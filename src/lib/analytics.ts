/**
 * Medição de visitas com o Google Analytics (decisão de 23/12/2026).
 * - Só carrega depois do "Aceitar" no aviso de cookies.
 * - Só mede páginas públicas. O painel e os links com identificador privado
 *   (proposta, mapa, acompanhamento, senha) nunca são enviados ao Google.
 * - O endereço vai sem parâmetros, exceto os de campanha (utm_*).
 * Sem VITE_GA_MEASUREMENT_ID, nada é carregado e o aviso não aparece.
 */
type GtagWindow = Window & { dataLayer?: unknown[] } & Record<string, unknown>;

export type AnalyticsConsent = 'granted' | 'denied';

const GA_ID = String(import.meta.env.VITE_GA_MEASUREMENT_ID || '').trim();
const CONSENT_KEY = 'om-cookies-medicao';
export const OPEN_CONSENT_EVENT = 'onemedia:abrir-cookies';

const PUBLIC_PATHS = new Set([
  '/', '/marketplace', '/buscar', '/planos', '/cadastro', '/contato', '/termos', '/privacidade', '/seguranca', '/fundadores', '/demonstracao',
]);
const PUBLIC_PREFIXES = ['/pontos/', '/cidades/', '/exibidor/', '/noticias/'];

let loaded = false;
let lastSent = '';

export function isAnalyticsConfigured() {
  return /^G-[A-Z0-9]+$/.test(GA_ID);
}

function normalizePath(path: string) {
  return path.split(/[?#]/)[0].replace(/\/+$/, '') || '/';
}

export function isMeasuredPath(path: string) {
  const clean = normalizePath(path);
  return PUBLIC_PATHS.has(clean) || PUBLIC_PREFIXES.some((prefix) => clean.startsWith(prefix));
}

/** Endereço enviado ao Google: caminho e, no máximo, os parâmetros utm_*. */
export function measuredLocation(origin: string, pathWithSearch: string) {
  const search = pathWithSearch.split('#')[0].split('?')[1] || '';
  const kept = new URLSearchParams();
  new URLSearchParams(search).forEach((value, key) => {
    if (/^utm_[a-z_]+$/.test(key)) kept.set(key, value.slice(0, 100));
  });
  const query = kept.toString();
  return `${origin}${normalizePath(pathWithSearch)}${query ? `?${query}` : ''}`;
}

export function readAnalyticsConsent(): AnalyticsConsent | null {
  try {
    const value = window.localStorage.getItem(CONSENT_KEY);
    return value === 'granted' || value === 'denied' ? value : null;
  } catch {
    return null;
  }
}

function win() {
  return window as unknown as GtagWindow;
}

function gtag(..._args: unknown[]) {
  const w = win();
  w.dataLayer = w.dataLayer || [];
  // O gtag.js só entende o objeto "arguments", não um array.
  // eslint-disable-next-line prefer-rest-params
  w.dataLayer.push(arguments);
}

/** Liga ou desliga o envio. Chamar antes de trocar de endereço. */
export function guardAnalytics(nextPath: string) {
  if (!isAnalyticsConfigured()) return;
  win()[`ga-disable-${GA_ID}`] = readAnalyticsConsent() !== 'granted' || !isMeasuredPath(nextPath);
}

function load() {
  if (loaded) return;
  loaded = true;
  gtag('consent', 'default', {
    analytics_storage: 'granted',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  });
  gtag('js', new Date());
  gtag('config', GA_ID, {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    page_location: measuredLocation(window.location.origin, window.location.pathname + window.location.search),
  });
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(script);
}

export function trackPageView(path: string) {
  if (!isAnalyticsConfigured()) return;
  guardAnalytics(path);
  if (readAnalyticsConsent() !== 'granted' || !isMeasuredPath(path)) {
    lastSent = '';
    return;
  }
  load();
  const location = measuredLocation(window.location.origin, path);
  if (location === lastSent) return;
  const referrer = lastSent || document.referrer.split('?')[0];
  lastSent = location;
  gtag('set', { page_location: location, page_referrer: referrer, page_title: document.title });
  gtag('event', 'page_view');
}

/** Ações que interessam ao comercial: cadastro concluído e clique no WhatsApp. */
export function trackEvent(name: 'sign_up' | 'whatsapp_click') {
  if (!isAnalyticsConfigured() || readAnalyticsConsent() !== 'granted' || !isMeasuredPath(window.location.pathname)) return;
  load();
  gtag('event', name);
}

export function saveAnalyticsConsent(value: AnalyticsConsent) {
  try {
    window.localStorage.setItem(CONSENT_KEY, value);
  } catch {
    // Sem armazenamento, o aviso volta na próxima visita.
  }
  const path = window.location.pathname + window.location.search;
  guardAnalytics(path);
  if (value === 'granted') {
    lastSent = '';
    trackPageView(path);
    return;
  }
  // Recusou depois de aceitar: apaga os cookies do Google Analytics.
  const host = window.location.hostname.replace(/^www\./, '');
  for (const cookie of document.cookie.split(';')) {
    const name = cookie.split('=')[0].trim();
    if (!/^_ga(_|$)/.test(name)) continue;
    for (const domain of ['', `; domain=.${host}`]) {
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain}`;
    }
  }
}
