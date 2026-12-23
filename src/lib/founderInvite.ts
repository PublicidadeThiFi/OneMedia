import { publicApiClient } from './apiClient';

const KEY = 'om-convite-fundador';
const TOKEN = /^[A-Za-z0-9_-]{32}$/;

/** Convite do link (?convite=...). Fica guardado na aba, porque o "Entrar com Google" sai e volta sem ele. */
export function readFounderInvite(): string | null {
  const fromUrl = new URLSearchParams(window.location.search).get('convite');
  try {
    if (fromUrl && TOKEN.test(fromUrl)) window.sessionStorage.setItem(KEY, fromUrl);
    const saved = window.sessionStorage.getItem(KEY);
    if (saved && TOKEN.test(saved)) return saved;
  } catch {
    // Sem armazenamento, vale só o endereço.
  }
  return fromUrl;
}

export function forgetFounderInvite() {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    // Nada guardado.
  }
}

export async function checkFounderInvite(token: string): Promise<boolean> {
  if (!TOKEN.test(token)) return false;
  const { data } = await publicApiClient.get<{ valid: boolean }>(`/public/founder-invites/${token}`);
  return data?.valid === true;
}
