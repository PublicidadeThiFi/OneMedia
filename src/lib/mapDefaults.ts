/** Local padrão dos mapas do painel (Configurações › Empresa › Mapa). */
export type LatLngZoom = { lat: number; lng: number; zoom: number };

export const BRASILIA: LatLngZoom = { lat: -15.793889, lng: -47.882778, zoom: 12 };

type CompanyLike = {
  mapDefaultLat?: number | null;
  mapDefaultLng?: number | null;
  mapDefaultZoom?: number | null;
  addressCity?: string | null;
  addressState?: string | null;
} | null | undefined;

/** Local salvo pela empresa, ou null se ela não escolheu. */
export function savedMapDefault(company: CompanyLike): LatLngZoom | null {
  const lat = Number(company?.mapDefaultLat);
  const lng = Number(company?.mapDefaultLng);
  if (company?.mapDefaultLat == null || company?.mapDefaultLng == null) return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const zoom = Number(company?.mapDefaultZoom);
  return { lat, lng, zoom: Number.isFinite(zoom) && zoom >= 3 && zoom <= 18 ? zoom : 12 };
}

/** Procura uma cidade/endereço no OpenStreetMap (gratuito). */
export async function geocodePlace(query: string): Promise<{ lat: number; lng: number; label: string } | null> {
  const q = query.trim();
  if (!q) return null;
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=br&q=${encodeURIComponent(q)}`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const list = await res.json();
    const first = Array.isArray(list) ? list[0] : null;
    const lat = Number(first?.lat);
    const lng = Number(first?.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return { lat, lng, label: String(first?.display_name || q).slice(0, 160) };
  } catch {
    return null;
  }
}

/** Nome do lugar de uma coordenada (bairro, cidade/UF), pelo OpenStreetMap. */
export async function reverseGeocode(lat: number, lng: number): Promise<string | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=16&lat=${lat}&lon=${lng}`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const data = await res.json();
    const a = data?.address || {};
    const city = a.city || a.town || a.village || a.municipality || a.city_district || '';
    const state = String(a['ISO3166-2-lvl4'] || '').replace(/^BR-/, '') || a.state || '';
    const area = a.suburb || a.neighbourhood || a.quarter || '';
    const parts = [area, [city, state].filter(Boolean).join('/')].filter(Boolean);
    return parts.length ? parts.join(', ') : data?.display_name ? String(data.display_name).slice(0, 160) : null;
  } catch {
    return null;
  }
}

/** Mapa pequeno (OpenStreetMap) centrado num ponto, para conferir o local. */
export function osmEmbedUrl(lat: number, lng: number, zoom = 12): string {
  const span = 360 / Math.pow(2, zoom) / 2;
  const bbox = [lng - span, lat - span / 2, lng + span, lat + span / 2].map((v) => v.toFixed(5)).join(',');
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

/** Ordem: local salvo da empresa → cidade do endereço → Brasília. */
export async function resolveCompanyMapCenter(company: CompanyLike): Promise<LatLngZoom> {
  const saved = savedMapDefault(company);
  if (saved) return saved;
  const city = [company?.addressCity, company?.addressState].map((v) => String(v || '').trim()).filter(Boolean);
  if (city.length) {
    const hit = await geocodePlace([...city, 'Brasil'].join(', '));
    if (hit) return { lat: hit.lat, lng: hit.lng, zoom: 12 };
  }
  return BRASILIA;
}

/** Localização atual do aparelho (pede permissão ao navegador). */
export function getCurrentPosition(): Promise<{ lat: number; lng: number }> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Este navegador não informa a localização.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) =>
        reject(
          new Error(
            err?.code === 1
              ? 'Permita o acesso à localização no navegador para usar este botão.'
              : 'Não foi possível obter sua localização agora.',
          ),
        ),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  });
}
