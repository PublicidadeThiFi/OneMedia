// Custos de produção OOH. Lona, adesivo e vinil podem ser cobrados por m²:
// nesse caso o valor é multiplicado pela área da face (largura × altura).
// A montagem é sempre um valor fixo por face.

export type ProductionCostsInput = {
  lona?: number | null;
  adesivo?: number | null;
  vinil?: number | null;
  montagem?: number | null;
  perSquareMeter?: boolean | null;
};

export type ProductionCostsResolved = {
  lona: number;
  adesivo: number;
  vinil: number;
  montagem: number;
  /** Área da face usada no cálculo (m²), quando é por m². */
  areaM2: number | null;
  /** Cobrado por m², mas a face não tem largura e altura cadastradas. */
  missingArea: boolean;
};

const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

export function faceAreaM2(widthM: unknown, heightM: unknown): number | null {
  const w = num(widthM);
  const h = num(heightM);
  return w > 0 && h > 0 ? Math.round(w * h * 10000) / 10000 : null;
}

export function resolveProductionCosts(
  costs: ProductionCostsInput | null | undefined,
  widthM?: unknown,
  heightM?: unknown,
): ProductionCostsResolved {
  const perM2 = costs?.perSquareMeter === true;
  const area = faceAreaM2(widthM, heightM);
  const scale = (v: unknown) => {
    const base = num(v);
    if (!perM2) return base;
    return area == null ? 0 : Math.round(base * area * 100) / 100;
  };
  const materials = num(costs?.lona) + num(costs?.adesivo) + num(costs?.vinil);
  return {
    lona: scale(costs?.lona),
    adesivo: scale(costs?.adesivo),
    vinil: scale(costs?.vinil),
    montagem: num(costs?.montagem),
    areaM2: perM2 ? area : null,
    missingArea: perM2 && area == null && materials > 0,
  };
}
