/**
 * Onda 6 (marketplace como porta única): ponte entre o cardápio de um exibidor
 * (/menu?token=...) e a vitrine dele no marketplace (/exibidor/:id).
 *
 * Quem abre um cardápio guarda, só neste navegador, o endereço dele ligado ao
 * exibidor. Na vitrine do marketplace, esse visitante vê o atalho para o catálogo
 * completo (pontos fora do marketplace e condições do link). Links de agência
 * nunca são guardados nem ligados ao marketplace, para não expor o preço sem a margem.
 */

import { normalizeMenuFlow } from './menuFlow.ts';

export const MENU_ACCESS_STORAGE_KEY = 'onemedia:marketplace:menu-access:v1';
export const MENU_ACCESS_LIMIT = 20;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type MenuAccessEntry = {
  partnerId: string;
  partnerName: string;
  menuPath: string;
  totalPoints: number;
  savedAt: string;
};

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStorage(): StorageLike | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

/** Monta o endereço do cardápio só com o que identifica o link (sem filtros de navegação). */
export function buildMenuAccessPath(params: { token?: string | null; flow?: string | null; ownerCompanyId?: string | null }): string | null {
  const token = String(params.token ?? '').trim();
  if (!token) return null;
  const flow = normalizeMenuFlow(params.flow);
  if (flow === 'agency') return null;
  const sp = new URLSearchParams();
  sp.set('token', token);
  if (flow === 'promotions') sp.set('flow', 'promotions');
  const owner = String(params.ownerCompanyId ?? '').trim();
  if (owner && UUID_RE.test(owner)) sp.set('ownerCompanyId', owner);
  return `/menu?${sp.toString()}`;
}

export function sanitizeMenuAccess(raw: unknown): MenuAccessEntry[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: MenuAccessEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const entry = item as Record<string, unknown>;
    const partnerId = String(entry.partnerId ?? '').trim();
    const menuPath = String(entry.menuPath ?? '').trim();
    if (!UUID_RE.test(partnerId) || seen.has(partnerId)) continue;
    if (!menuPath.startsWith('/menu?') || menuPath.length > 4000) continue;
    seen.add(partnerId);
    out.push({
      partnerId,
      partnerName: String(entry.partnerName ?? '').trim().slice(0, 160),
      menuPath,
      totalPoints: Math.max(0, Math.floor(Number(entry.totalPoints) || 0)),
      savedAt: String(entry.savedAt ?? ''),
    });
    if (out.length >= MENU_ACCESS_LIMIT) break;
  }
  return out;
}

export function readMenuAccessList(storage: StorageLike | null = defaultStorage()): MenuAccessEntry[] {
  if (!storage) return [];
  try {
    return sanitizeMenuAccess(JSON.parse(storage.getItem(MENU_ACCESS_STORAGE_KEY) || '[]'));
  } catch {
    return [];
  }
}

export function readMenuAccess(partnerId: string | null | undefined, storage: StorageLike | null = defaultStorage()): MenuAccessEntry | null {
  const id = String(partnerId ?? '').trim();
  if (!id) return null;
  return readMenuAccessList(storage).find((entry) => entry.partnerId === id) ?? null;
}

export function rememberMenuAccess(
  input: { partnerId: string | null | undefined; partnerName?: string | null; menuPath: string | null; totalPoints?: number },
  storage: StorageLike | null = defaultStorage(),
  now: Date = new Date(),
): MenuAccessEntry | null {
  const partnerId = String(input.partnerId ?? '').trim();
  if (!storage || !input.menuPath || !UUID_RE.test(partnerId)) return null;
  const entry: MenuAccessEntry = {
    partnerId,
    partnerName: String(input.partnerName ?? '').trim().slice(0, 160),
    menuPath: input.menuPath,
    totalPoints: Math.max(0, Math.floor(Number(input.totalPoints) || 0)),
    savedAt: now.toISOString(),
  };
  const rest = readMenuAccessList(storage).filter((item) => item.partnerId !== partnerId);
  const next = sanitizeMenuAccess([entry, ...rest]);
  try {
    storage.setItem(MENU_ACCESS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    return null;
  }
  return entry;
}

export function marketplacePointPath(slug: string | null | undefined): string | null {
  const value = String(slug ?? '').trim();
  return value ? `/pontos/${encodeURIComponent(value)}` : null;
}

export function marketplacePartnerPath(partnerId: string | null | undefined): string | null {
  const value = String(partnerId ?? '').trim();
  return UUID_RE.test(value) ? `/exibidor/${value}` : null;
}

/** Quantos pontos do cardápio não estão no marketplace (só aparecem pelo link). */
export function exclusiveMenuPointsCount(totalPoints: number, publishedPointsCount: number): number {
  return Math.max(0, Math.floor(totalPoints) - Math.floor(publishedPointsCount));
}

/* ---------- Pedido único: de qual cardápio vieram os itens do carrinho ---------- */

export const MENU_CART_ORIGIN_KEY = 'onemedia:menu-cart-origin:v1';

export type MenuCartOrigin = {
  token: string;
  flow: 'default' | 'promotions';
  ownerCompanyId: string | null;
  menuPath: string;
};

/** Lê token/flow/dono de uma query do cardápio. Agência devolve null (fica fora do pedido único). */
export function menuCartOriginFromSearch(search: string): MenuCartOrigin | null {
  let sp: URLSearchParams;
  try {
    sp = new URLSearchParams(search || '');
  } catch {
    return null;
  }
  const token = String(sp.get('token') ?? '').trim();
  const rawFlow = normalizeMenuFlow(sp.get('flow'));
  const ownerRaw = String(sp.get('ownerCompanyId') ?? '').trim();
  const menuPath = buildMenuAccessPath({ token, flow: rawFlow, ownerCompanyId: ownerRaw });
  if (!menuPath || token.length > 3000) return null;
  return {
    token,
    flow: rawFlow === 'promotions' ? 'promotions' : 'default',
    ownerCompanyId: ownerRaw && UUID_RE.test(ownerRaw) ? ownerRaw : null,
    menuPath,
  };
}

export function saveMenuCartOrigin(origin: MenuCartOrigin | null, storage: StorageLike | null = defaultStorage()) {
  if (!storage) return;
  try {
    storage.setItem(MENU_CART_ORIGIN_KEY, origin ? JSON.stringify(origin) : '');
  } catch {
    // noop
  }
}

export function readMenuCartOrigin(storage: StorageLike | null = defaultStorage()): MenuCartOrigin | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(MENU_CART_ORIGIN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const sp = new URLSearchParams();
    sp.set('token', String(parsed?.token ?? ''));
    if (parsed?.flow) sp.set('flow', String(parsed.flow));
    if (parsed?.ownerCompanyId) sp.set('ownerCompanyId', String(parsed.ownerCompanyId));
    return menuCartOriginFromSearch(`?${sp.toString()}`);
  } catch {
    return null;
  }
}

/**
 * Chamado sempre que o carrinho do cardápio muda: guarda de qual link vieram os itens
 * (só quando a mudança acontece dentro do cardápio) e esquece quando o carrinho esvazia.
 */
export function trackMenuCartOrigin(itemsCount: number, location: { pathname: string; search: string } | null) {
  if (itemsCount <= 0) {
    saveMenuCartOrigin(null);
    return;
  }
  if (!location || !location.pathname.startsWith('/menu')) return;
  const origin = menuCartOriginFromSearch(location.search);
  // Fluxo de agência ou link sem token: o carrinho não entra no pedido único do marketplace.
  saveMenuCartOrigin(origin);
}
