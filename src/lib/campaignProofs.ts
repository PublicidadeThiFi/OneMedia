/** Onda 3: textos das fotos de comprovação (painel e link de acompanhamento). */

export type ProofSourceInfo = {
  takenAtSource?: string | null;
  locationSource?: string | null;
};

export function describeProofSource(p: ProofSourceInfo): string {
  const when =
    p.takenAtSource === 'EXIF' ? 'Data da câmera' : p.takenAtSource === 'DEVICE' ? 'Data do arquivo' : 'Data do envio';
  const where =
    p.locationSource === 'EXIF' ? 'GPS da foto' : p.locationSource === 'DEVICE' ? 'local do aparelho' : 'sem localização';
  return `${when} • ${where}`;
}

/** Até 300 m conta como "no local" (precisão de GPS de celular + foto tirada da rua). */
export const NEAR_POINT_METERS = 300;

export function describeDistance(distanceM: number | null | undefined): { text: string; far: boolean } | null {
  if (distanceM === null || distanceM === undefined || !Number.isFinite(Number(distanceM))) return null;
  const d = Math.max(0, Math.round(Number(distanceM)));
  const far = d > NEAR_POINT_METERS;
  const size = d >= 1000 ? `${(d / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} km` : `${d} m`;
  return { text: far ? `${size} do ponto` : `No local (${size} do ponto)`, far };
}

export function proofErrorMessage(err: any): string {
  const status = err?.response?.status;
  const msg = err?.response?.data?.message;
  const text = Array.isArray(msg) ? msg.join(' ') : typeof msg === 'string' ? msg : '';
  if (status === 413) return 'Foto grande demais (máximo 20 MB).';
  if (text) return text;
  return 'Não foi possível enviar agora. Tente de novo.';
}
