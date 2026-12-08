/** Onda 3: utilidades da busca global e da central de avisos. */

export type SearchHit = { id: string; title: string; subtitle: string | null; link: string };
export type SearchGroup = { key: string; label: string; items: SearchHit[] };

/** Mesma página do painel (só muda a consulta): precisa recarregar para abrir o item. */
export function isSameAppPage(link: string, currentPathname: string): boolean {
  const path = String(link || '').split('?')[0].replace(/\/+$/, '');
  return path === String(currentPathname || '').replace(/\/+$/, '');
}

/** Só aceita links internos do painel (nada de endereço externo vindo do servidor). */
export function safeAppLink(link: unknown): string | null {
  const v = String(link ?? '');
  return /^\/app\/[a-z-]+(\?[A-Za-z0-9=&_%.-]*)?$/.test(v) ? v : null;
}

export function flattenHits(groups: SearchGroup[]): SearchHit[] {
  return groups.flatMap((g) => g.items);
}

export function timeAgo(iso: string | Date, now: Date = new Date()): string {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return '';
  const s = Math.max(0, Math.round((now.getTime() - t) / 1000));
  if (s < 60) return 'agora';
  const m = Math.round(s / 60);
  if (m < 60) return `há ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  if (d < 30) return d === 1 ? 'ontem' : `há ${d} dias`;
  return new Date(t).toLocaleDateString('pt-BR');
}
