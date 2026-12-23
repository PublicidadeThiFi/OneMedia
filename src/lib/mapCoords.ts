/** Coordenada válida: null/'' viram 0 com Number() e jogavam o ponto no oceano (0,0). */
export function coordsOf(point: {
  latitude?: number | string | null;
  longitude?: number | string | null;
}): [number, number] | null {
  const raw = [point.latitude, point.longitude];
  if (raw.some((v) => v === null || v === undefined || String(v).trim() === '')) return null;
  const [lat, lng] = raw.map(Number);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0)) return null;
  return [lat, lng];
}
