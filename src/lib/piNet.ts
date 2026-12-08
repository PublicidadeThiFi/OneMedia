// Valor líquido do PI: o exibidor recebe o bruto menos a comissão da agência.

export type PiTotals = {
  grossTotal: number | null;
  agencyCommissionPercent: number | null;
  netTotal: number | null;
};

/** Fator para ir do bruto ao líquido (ex.: comissão 20% → 0,8). null quando o PI não diz. */
export function piNetFactor(t: PiTotals | null | undefined): number | null {
  if (!t) return null;
  const p = t.agencyCommissionPercent;
  if (typeof p === 'number' && Number.isFinite(p) && p > 0 && p < 100) return 1 - p / 100;
  const g = t.grossTotal;
  const n = t.netTotal;
  if (typeof g === 'number' && typeof n === 'number' && g > 0 && n > 0 && n < g) return n / g;
  return null;
}

export function applyNet(gross: number | null, factor: number | null): number | null {
  if (gross == null) return null;
  if (factor == null) return gross;
  return Math.round(gross * factor * 100) / 100;
}
