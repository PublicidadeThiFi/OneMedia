// Onda 6: uma página por cidade no marketplace (/cidades/:uf/:cidade), para o Google.

export type CitiesByState = Array<{ state: string; cities: string[] }>;

export function citySlug(city: string): string {
  return String(city || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function cityPath(state: string, city: string): string {
  return `/cidades/${String(state || '').toLowerCase()}/${citySlug(city)}`;
}

export function parseCityPath(pathname: string): { uf: string; slug: string } | null {
  const match = /^\/cidades\/([a-z]{2})\/([a-z0-9-]{1,80})\/?$/i.exec(String(pathname || ''));
  if (!match) return null;
  return { uf: match[1].toUpperCase(), slug: match[2].toLowerCase() };
}

/** Acha o nome oficial da cidade (com acento) a partir do endereço. */
export function resolveCity(list: CitiesByState, uf: string, slug: string): { state: string; city: string } | null {
  const entry = (list || []).find((e) => String(e.state).toUpperCase() === String(uf).toUpperCase());
  const city = entry?.cities.find((c) => citySlug(c) === slug);
  return entry && city ? { state: entry.state, city } : null;
}

export function citySearch(state: string, city: string): string {
  const q = new URLSearchParams();
  q.set('state', state);
  q.set('city', city);
  return `?${q.toString()}`;
}

export function cityTitle(state: string, city: string): string {
  return `Outdoor e mídia exterior em ${city} - ${state}`;
}

export function cityDescription(state: string, city: string): string {
  return `Veja outdoors, painéis de LED e outros pontos de mídia exterior em ${city} - ${state}, com fotos, mapa, preço e disponibilidade. Peça sua proposta direto ao exibidor.`;
}
