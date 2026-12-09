// Onda 6 (marketplace como porta única): seleção de vários pontos para pedir de uma vez,
// como o carrinho do cardápio. Fica só no navegador até o envio.

export type MarketplaceSelectionItem = {
  slug: string;
  name: string;
  where: string;
  partnerName: string;
  startDate: string; // AAAA-MM-DD
  endDate: string;
  campaignType: 'MONTHLY' | 'BIWEEKLY' | 'CUSTOM';
  priceLabel?: string;
};

export const SELECTION_LIMIT = 10;
const KEY = 'onemedia:marketplace:selection:v1';
export const SELECTION_EVENT = 'onemedia:marketplace-selection';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

function storage(): Store | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function sanitizeSelection(raw: unknown): MarketplaceSelectionItem[] {
  if (!Array.isArray(raw)) return [];
  const out: MarketplaceSelectionItem[] = [];
  for (const it of raw) {
    if (!it || typeof it !== 'object') continue;
    const r = it as Record<string, unknown>;
    const slug = String(r.slug ?? '');
    if (!/^[a-z0-9-]{1,180}$/i.test(slug)) continue;
    if (!DATE_RE.test(String(r.startDate)) || !DATE_RE.test(String(r.endDate))) continue;
    const type = String(r.campaignType);
    if (!['MONTHLY', 'BIWEEKLY', 'CUSTOM'].includes(type)) continue;
    if (out.some((o) => o.slug === slug)) continue;
    out.push({
      slug,
      name: String(r.name ?? slug).slice(0, 160),
      where: String(r.where ?? '').slice(0, 160),
      partnerName: String(r.partnerName ?? '').slice(0, 160),
      startDate: String(r.startDate),
      endDate: String(r.endDate),
      campaignType: type as MarketplaceSelectionItem['campaignType'],
      priceLabel: r.priceLabel ? String(r.priceLabel).slice(0, 60) : undefined,
    });
    if (out.length >= SELECTION_LIMIT) break;
  }
  return out;
}

export function readSelection(store: Store | null = storage()): MarketplaceSelectionItem[] {
  try {
    return sanitizeSelection(JSON.parse(store?.getItem(KEY) || '[]'));
  } catch {
    return [];
  }
}

function write(items: MarketplaceSelectionItem[], store: Store | null) {
  try {
    store?.setItem(KEY, JSON.stringify(items));
  } catch {
    // sem storage: a seleção some ao fechar a aba, o pedido individual continua funcionando
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(SELECTION_EVENT));
}

/** Adiciona ou atualiza (mesmo ponto troca o período). Retorna false se a seleção está cheia. */
export function addToSelection(item: MarketplaceSelectionItem, store: Store | null = storage()): boolean {
  const items = readSelection(store);
  const idx = items.findIndex((i) => i.slug === item.slug);
  if (idx >= 0) items[idx] = item;
  else if (items.length >= SELECTION_LIMIT) return false;
  else items.push(item);
  write(sanitizeSelection(items), store);
  return true;
}

export function removeFromSelection(slug: string, store: Store | null = storage()) {
  write(readSelection(store).filter((i) => i.slug !== slug), store);
}

export function clearSelection(store: Store | null = storage()) {
  write([], store);
}

/** Agrupa por exibidor para mostrar como "um pedido por exibidor". */
export function groupByPartner(items: MarketplaceSelectionItem[]): Array<{ partnerName: string; items: MarketplaceSelectionItem[] }> {
  const map = new Map<string, MarketplaceSelectionItem[]>();
  for (const it of items) {
    const k = it.partnerName || 'Exibidor';
    map.set(k, [...(map.get(k) ?? []), it]);
  }
  return [...map.entries()].map(([partnerName, list]) => ({ partnerName, items: list }));
}
