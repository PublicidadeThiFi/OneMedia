export interface ReverseGeocodeAddress {
  addressZipcode?: string;
  addressStreet?: string;
  addressNumber?: string;
  addressDistrict?: string;
  addressCity?: string;
  addressState?: string; // UF (ex: SP)
  addressCountry?: string;
}

const STATE_NAME_TO_UF: Record<string, string> = {
  'acre': 'AC',
  'alagoas': 'AL',
  'amapá': 'AP',
  'amapa': 'AP',
  'amazonas': 'AM',
  'bahia': 'BA',
  'ceará': 'CE',
  'ceara': 'CE',
  'distrito federal': 'DF',
  'espírito santo': 'ES',
  'espirito santo': 'ES',
  'goiás': 'GO',
  'goias': 'GO',
  'maranhão': 'MA',
  'maranhao': 'MA',
  'mato grosso': 'MT',
  'mato grosso do sul': 'MS',
  'minas gerais': 'MG',
  'pará': 'PA',
  'para': 'PA',
  'paraíba': 'PB',
  'paraiba': 'PB',
  'paraná': 'PR',
  'parana': 'PR',
  'pernambuco': 'PE',
  'piauí': 'PI',
  'piaui': 'PI',
  'rio de janeiro': 'RJ',
  'rio grande do norte': 'RN',
  'rio grande do sul': 'RS',
  'rondônia': 'RO',
  'rondonia': 'RO',
  'roraima': 'RR',
  'santa catarina': 'SC',
  'são paulo': 'SP',
  'sao paulo': 'SP',
  'sergipe': 'SE',
  'tocantins': 'TO',
};

function normKey(v?: string | null) {
  return String(v ?? '')
    .trim()
    .toLowerCase();
}

export function normalizeBrazilStateToUF(v?: string | null): string | undefined {
  const raw = String(v ?? '').trim();
  if (!raw) return undefined;

  const up = raw.toUpperCase();
  if (up.length === 2) return up;

  const stateCodeMatch = up.match(/(?:^|[-_/])([A-Z]{2})$/);
  if (stateCodeMatch?.[1]) return stateCodeMatch[1];

  return STATE_NAME_TO_UF[normKey(raw)];
}

export async function reverseGeocodeOSM(
  lat: number,
  lng: number,
  signal?: AbortSignal
): Promise<ReverseGeocodeAddress | null> {
  // Nominatim (OpenStreetMap) — sem chave, best-effort.
  // Se falhar (CORS/rate-limit), retornamos null e a UI segue sem auto-preenchimento.
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&namedetails=1&zoom=19&lat=${encodeURIComponent(
    String(lat)
  )}&lon=${encodeURIComponent(String(lng))}&accept-language=pt-BR`;

  const res = await fetch(url, {
    method: 'GET',
    signal,
    cache: 'no-store',
    headers: {
      // Alguns browsers/CDNs ignoram, mas ajuda quando disponível.
      'Accept': 'application/json',
    },
  });

  if (!res.ok) return null;
  const json: any = await res.json();
  const a = json?.address ?? {};

  const stateUf = normalizeBrazilStateToUF(a.state ?? a.state_code);

  const city =
    a.city ||
    a.town ||
    a.village ||
    a.municipality ||
    a.county ||
    a.city_district;

  const district = a.suburb || a.neighbourhood || a.neighborhood || a.city_district;
  const street = a.road || a.pedestrian || a.footway || a.residential;
  const number = a.house_number;
  const zipcode = String(a.postcode ?? '').trim().replace(/[^\d-]/g, '');
  const country = a.country || 'Brasil';

  const out: ReverseGeocodeAddress = {
    addressZipcode: zipcode || undefined,
    addressStreet: street ? String(street) : undefined,
    addressNumber: number ? String(number) : undefined,
    addressDistrict: district ? String(district) : undefined,
    addressCity: city ? String(city) : undefined,
    addressState: stateUf,
    addressCountry: country ? String(country) : undefined,
  };

  // Se não veio nada útil, devolve null
  const hasAny = Object.values(out).some((v) => String(v ?? '').trim().length);
  return hasAny ? out : null;
}

export interface CepAddress {
  addressZipcode: string;
  addressStreet?: string;
  addressDistrict?: string;
  addressCity?: string;
  addressState?: string;
}

/**
 * Busca o endereço de um CEP. Tenta ViaCEP e, se falhar, BrasilAPI.
 * Devolve null quando o CEP não existe ou os dois serviços falham.
 */
export async function lookupCep(cep: string, signal?: AbortSignal): Promise<CepAddress | null> {
  const digits = String(cep ?? '').replace(/\D/g, '');
  if (digits.length !== 8) return null;
  const formatted = `${digits.slice(0, 5)}-${digits.slice(5)}`;
  const clean = (v: unknown) => {
    const s = String(v ?? '').trim();
    return s ? s : undefined;
  };

  try {
    const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`, { signal, headers: { Accept: 'application/json' } });
    if (res.ok) {
      const j: any = await res.json();
      if (j && !j.erro) {
        return {
          addressZipcode: formatted,
          addressStreet: clean(j.logradouro),
          addressDistrict: clean(j.bairro),
          addressCity: clean(j.localidade),
          addressState: normalizeBrazilStateToUF(j.uf),
        };
      }
      if (j?.erro) return null;
    }
  } catch (e: any) {
    if (signal?.aborted) throw e;
  }

  try {
    const res = await fetch(`https://brasilapi.com.br/api/cep/v1/${digits}`, { signal, headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const j: any = await res.json();
    return {
      addressZipcode: formatted,
      addressStreet: clean(j.street),
      addressDistrict: clean(j.neighborhood),
      addressCity: clean(j.city),
      addressState: normalizeBrazilStateToUF(j.state),
    };
  } catch (e: any) {
    if (signal?.aborted) throw e;
    return null;
  }
}

/**
 * Endereço -> coordenadas pelo Nominatim (OpenStreetMap), melhor esforço.
 * Tenta do mais preciso ao menos preciso: rua e número, rua, bairro, cidade.
 * Só aceita resultado na mesma UF informada. `precision` diz até onde chegou.
 */
// O Nominatim pede no máximo 1 pedido por segundo. Vale para a busca de um
// ponto e para a localização em lote do importador de planilha.
let lastNominatimAt = 0;
async function waitNominatimTurn(signal?: AbortSignal) {
  const wait = lastNominatimAt + 1100 - Date.now();
  if (wait > 0) {
    await new Promise<void>((resolve, reject) => {
      const t = setTimeout(resolve, wait);
      signal?.addEventListener('abort', () => {
        clearTimeout(t);
        reject(new DOMException('Aborted', 'AbortError'));
      });
    });
  }
  lastNominatimAt = Date.now();
}

export type GeocodePrecision = 'number' | 'street' | 'district' | 'city';

export async function forwardGeocodeOSM(
  address: {
    addressStreet?: string | null;
    addressNumber?: string | null;
    addressDistrict?: string | null;
    addressCity?: string | null;
    addressState?: string | null;
  },
  signal?: AbortSignal,
): Promise<{ lat: number; lng: number; precision: GeocodePrecision } | null> {
  const t = (v?: string | null) => String(v ?? '').trim();
  const street = t(address.addressStreet);
  const number = t(address.addressNumber);
  const district = t(address.addressDistrict);
  const city = t(address.addressCity);
  const uf = normalizeBrazilStateToUF(address.addressState);
  if (!city) return null;

  const tail = [city, uf, 'Brasil'].filter(Boolean).join(', ');
  const attempts: Array<{ q: string; precision: GeocodePrecision }> = [];
  if (street && number) attempts.push({ q: `${street}, ${number}, ${tail}`, precision: 'number' });
  if (street) attempts.push({ q: `${street}, ${tail}`, precision: 'street' });
  if (district) attempts.push({ q: `${district}, ${tail}`, precision: 'district' });
  attempts.push({ q: tail, precision: 'city' });

  for (const attempt of attempts) {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=3&addressdetails=1&countrycodes=br&accept-language=pt-BR&q=${encodeURIComponent(attempt.q)}`;
    await waitNominatimTurn(signal);
    const res = await fetch(url, { signal, headers: { Accept: 'application/json' } });
    if (!res.ok) continue;
    const list: any = await res.json();
    const hit = (Array.isArray(list) ? list : []).find((r: any) => {
      if (!uf) return true;
      const a = r?.address ?? {};
      return normalizeBrazilStateToUF(a.state ?? a['ISO3166-2-lvl4']) === uf;
    });
    const lat = Number(hit?.lat);
    const lng = Number(hit?.lon);
    if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng, precision: attempt.precision };
  }
  return null;
}
