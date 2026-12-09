// Onda 5: audiência por ponto v1 (mesma fórmula do servidor) e população do IBGE.

export type RoadType = 'LOCAL' | 'COLETORA' | 'ARTERIAL' | 'EXPRESSA';
export type Visibility = 'ALTA' | 'MEDIA' | 'BAIXA';
export type VehicleSource = 'CONTAGEM_PROPRIA' | 'ORGAO_TRANSITO' | 'TIPICO_VIA';

export const ROAD_TYPES: Array<{ value: RoadType; label: string; vehiclesPerDay: number }> = [
  { value: 'LOCAL', label: 'Rua local', vehiclesPerDay: 2000 },
  { value: 'COLETORA', label: 'Via coletora', vehiclesPerDay: 8000 },
  { value: 'ARTERIAL', label: 'Avenida arterial', vehiclesPerDay: 25000 },
  { value: 'EXPRESSA', label: 'Via expressa ou rodovia urbana', vehiclesPerDay: 60000 },
];
export const VISIBILITY: Array<{ value: Visibility; label: string; factor: number }> = [
  { value: 'ALTA', label: 'Alta (de frente, sem obstáculos)', factor: 0.75 },
  { value: 'MEDIA', label: 'Média', factor: 0.5 },
  { value: 'BAIXA', label: 'Baixa (lateral ou com obstáculos)', factor: 0.3 },
];
export const VEHICLE_SOURCES: Array<{ value: VehicleSource; label: string }> = [
  { value: 'TIPICO_VIA', label: 'Não tenho contagem (usar valor típico da via)' },
  { value: 'ORGAO_TRANSITO', label: 'Órgão de trânsito (VDM)' },
  { value: 'CONTAGEM_PROPRIA', label: 'Contagem própria' },
];
export const DEFAULT_OCCUPANCY = 1.5;

export type AudienceForm = {
  roadType: RoadType;
  vehicleSource: VehicleSource;
  vehiclesPerDay: string;
  occupancy: string;
  pedestriansPerDay: string;
  visibility: Visibility;
};

export function vehiclesFor(form: AudienceForm): number | null {
  if (form.vehicleSource === 'TIPICO_VIA') return ROAD_TYPES.find((r) => r.value === form.roadType)?.vehiclesPerDay ?? null;
  const n = Math.round(Number(String(form.vehiclesPerDay).replace(/\./g, '').replace(',', '.')));
  return Number.isFinite(n) && n >= 1 ? n : null;
}

/** Impactos por dia = (veículos x pessoas por veículo + pedestres) x visibilidade. */
export function estimateDaily(form: AudienceForm): number | null {
  const vehicles = vehiclesFor(form);
  if (vehicles === null) return null;
  const occ = form.occupancy.trim() === '' ? DEFAULT_OCCUPANCY : Number(form.occupancy.replace(',', '.'));
  if (!Number.isFinite(occ) || occ < 1 || occ > 60) return null;
  const ped = form.pedestriansPerDay.trim() === '' ? 0 : Math.round(Number(form.pedestriansPerDay.replace(/\./g, '')));
  if (!Number.isFinite(ped) || ped < 0) return null;
  const factor = VISIBILITY.find((v) => v.value === form.visibility)?.factor ?? 0.5;
  return Math.round((vehicles * (Math.round(occ * 10) / 10) + ped) * factor);
}

export const formatInt = (n: number | null | undefined) =>
  n === null || n === undefined ? '—' : Math.round(n).toLocaleString('pt-BR');

function normalizeName(v: string): string {
  return v
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

/** População residente do município (IBGE, Censo 2022), direto da API pública do IBGE. */
export async function fetchCityPopulation(city: string, uf: string, fetcher: typeof fetch = fetch): Promise<number | null> {
  const state = uf.trim().toUpperCase();
  if (!city.trim() || !/^[A-Z]{2}$/.test(state)) return null;
  const listRes = await fetcher(`https://servicodados.ibge.gov.br/api/v1/localidades/estados/${state}/municipios`);
  if (!listRes.ok) return null;
  const list = (await listRes.json()) as Array<{ id: number; nome: string }>;
  const target = normalizeName(city);
  const found = list.find((m) => normalizeName(m.nome) === target);
  if (!found) return null;
  const popRes = await fetcher(
    `https://servicodados.ibge.gov.br/api/v3/agregados/4709/periodos/2022/variaveis/93?localidades=N6%5B${found.id}%5D`,
  );
  if (!popRes.ok) return null;
  const data = (await popRes.json()) as Array<{ resultados?: Array<{ series?: Array<{ serie?: Record<string, string> }> }> }>;
  const value = data?.[0]?.resultados?.[0]?.series?.[0]?.serie?.['2022'];
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}
