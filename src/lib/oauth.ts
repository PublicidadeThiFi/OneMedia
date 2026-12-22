import { publicApiClient } from './apiClient';

export type SocialProvider = 'google' | 'outlook';

export type BackendOAuthProvider = 'google' | 'microsoft';

export function toBackendProvider(provider: SocialProvider): BackendOAuthProvider {
  return provider === 'outlook' ? 'microsoft' : 'google';
}

function safeInternalNext(next: string | null | undefined): string {
  const n = String(next || '').trim();
  if (!n) return '/app/';

  // Prevent open-redirects: allow only internal paths.
  if (!n.startsWith('/')) return '/app/';

  // Avoid protocol-relative (//evil.com)
  if (n.startsWith('//')) return '/app/';

  // Barra seguida de barra invertida também vira endereço externo no navegador.
  if (n.includes('\\')) return '/app/';

  return n;
}

const OAUTH_VERIFIER_KEY = 'onemedia:oauth-verifier';

function toBase64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Começa o login social. O segredo fica só nesta aba; a API recebe apenas o hash dele e, na
 * volta, só entrega a sessão a quem tiver o segredo.
 */
export async function startOAuthLogin(provider: SocialProvider, opts?: { next?: string | null }) {
  const verifier = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  sessionStorage.setItem(OAUTH_VERIFIER_KEY, verifier);
  window.location.assign(buildOAuthStartUrl(provider, { ...opts, challenge: toBase64Url(new Uint8Array(digest)) }));
}

function takeOAuthVerifier(): string | null {
  try {
    const verifier = sessionStorage.getItem(OAUTH_VERIFIER_KEY);
    sessionStorage.removeItem(OAUTH_VERIFIER_KEY);
    return verifier;
  } catch {
    return null;
  }
}

export type OAuthExchangeResult = {
  mfaChallenge?: string;
  tokens?: { accessToken: string; refreshToken: string };
};

/** Troca o código de uso único da URL pela sessão. */
export async function exchangeOAuthLoginCode(code: string): Promise<OAuthExchangeResult> {
  const verifier = takeOAuthVerifier();
  if (!verifier) throw new Error('Este login não começou nesta aba. Entre com o Google de novo.');
  const { data } = await publicApiClient.post<OAuthExchangeResult>('/auth/oauth/exchange', { code, verifier });
  return data;
}

function buildOAuthStartUrl(provider: SocialProvider, opts: { next?: string | null; challenge: string }) {
  const base = (publicApiClient.defaults.baseURL as string | undefined) || '/api';
  const normalized = base === '__MISSING_API_BASE_URL__' ? '/api' : base;

  const backendProvider = toBackendProvider(provider);
  const next = safeInternalNext(opts.next ?? '/app/');

  // Controller supports both '/api/auth/oauth/*' and '/auth/oauth/*'.
  // Here we keep it relative to the configured API base.
  const query = new URLSearchParams({ next, challenge: opts.challenge });
  return `${normalized.replace(/\/$/, '')}/auth/oauth/${backendProvider}/start?${query.toString()}`;
}

/**
 * Lê a volta do login social. Chaves de sessão que venham na URL são ignoradas de propósito:
 * aceitar isso deixaria um link pronto colocar a pessoa na conta de outra.
 */
export function parseOAuthCallbackParams(loc: Location = window.location) {
  const qs = new URLSearchParams(loc.search);
  return {
    loginCode: qs.get('login_code') || null,
    error: qs.get('error') || null,
    errorDescription: qs.get('error_description') || null,
    next: safeInternalNext(qs.get('next')),
  };
}
