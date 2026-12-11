// Onda 6: tipos e contas da troca de plano (sem dependências, testável no node).
export type AddonCode = 'MEDIA_P' | 'MEDIA_M' | 'MEDIA_G' | 'MEDIA_GG';
export const ADDON_CODES: AddonCode[] = ['MEDIA_P', 'MEDIA_M', 'MEDIA_G', 'MEDIA_GG'];
export const ADDON_LABELS: Record<AddonCode, string> = {
  MEDIA_P: 'Mídia extra P (+10 GB)',
  MEDIA_M: 'Mídia extra M (+25 GB)',
  MEDIA_G: 'Mídia extra G (+50 GB)',
  MEDIA_GG: 'Mídia extra GG (+100 GB)',
};
/** Proprietário extra por ponto: soma ao que o plano inclui. Preço do pacote (tabela antiga). */
export const MAX_EXTRA_OWNERS = 3;
export const OWNER_EXTRA_MONTHLY_TOTAL = [0, 99, 113.85, 128.7];
export type Addons = Record<AddonCode, number> & { OWNER_EXTRA: number };

export type PlanChangeMode = 'NO_CHANGE' | 'CHARGE_NOW' | 'APPLY_NOW' | 'APPLY_NOW_CARRY' | 'SCHEDULED';
export type PlanChangeStatus = 'PENDING_PAYMENT' | 'SCHEDULED' | 'APPLIED' | 'CANCELED' | 'EXPIRED';

export interface PlanChangeOffer {
  code: string;
  planCode: string;
  planName: string;
  billingPeriod: 'MONTHLY' | 'ANNUAL' | string;
  billingCycleMonths: number;
  amount: number;
  monthsCharged: number;
  test: boolean;
  limits: { points: number | null; users: number | null; storageMb: number | null; ownersPerPoint: number | null };
  addonPrices: Addons;
}

export interface PlanChangeView {
  id: string;
  mode: PlanChangeMode;
  status: PlanChangeStatus;
  fromOfferCode: string;
  toOfferCode: string;
  toAddons: Partial<Addons>;
  currentCycleTotal: number;
  targetCycleTotal: number;
  credit: number;
  dueNow: number;
  carryAmount: number;
  carryStatus: string | null;
  invoiceUrl: string | null;
  effectiveAt: string | null;
  paidAt: string | null;
  appliedAt: string | null;
  createdAt: string;
}

export interface PlanChangeOverview {
  canChange: boolean;
  reason: string | null;
  current: {
    offer: PlanChangeOffer;
    addons: Addons;
    cycle: { plan: number; addons: number; total: number };
    periodStart: string;
    periodEnd: string;
  } | null;
  offers: PlanChangeOffer[];
  open: PlanChangeView[];
  recent: PlanChangeView[];
}

export interface PlanChangePreview {
  proration: {
    mode: PlanChangeMode;
    dueNow: number;
    credit: number;
    carryToNextInvoice: number;
    remainingDays: number;
    totalDays: number;
    restartsPeriod: boolean;
    targetCycle: { total: number };
    currentCycle: { total: number };
  };
  problems: string[];
  explanation: string;
}

export function emptyAddons(): Addons {
  return { MEDIA_P: 0, MEDIA_M: 0, MEDIA_G: 0, MEDIA_GG: 0, OWNER_EXTRA: 0 };
}

export function normalizeAddons(value: unknown): Addons {
  const out = emptyAddons();
  const src = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  for (const code of ADDON_CODES) {
    const n = Math.floor(Number(src[code] ?? 0));
    out[code] = Number.isFinite(n) ? Math.min(20, Math.max(0, n)) : 0;
  }
  const extra = Math.floor(Number(src.OWNER_EXTRA ?? 0));
  out.OWNER_EXTRA = Number.isFinite(extra) ? Math.min(MAX_EXTRA_OWNERS, Math.max(0, extra)) : 0;
  return out;
}

export function sameAddons(a: Addons, b: Addons): boolean {
  return ADDON_CODES.every((code) => (a[code] || 0) === (b[code] || 0)) && (a.OWNER_EXTRA || 0) === (b.OWNER_EXTRA || 0);
}

export function brl(value: number): string {
  return Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function cycleTotal(offer: PlanChangeOffer, addons: Addons): number {
  const months = offer.billingPeriod === 'ANNUAL' ? Math.max(1, offer.monthsCharged || offer.billingCycleMonths) : 1;
  const extra =
    ADDON_CODES.reduce((sum, code) => sum + (offer.addonPrices[code] || 0) * (addons[code] || 0), 0) +
    (OWNER_EXTRA_MONTHLY_TOTAL[Math.min(MAX_EXTRA_OWNERS, Math.max(0, addons.OWNER_EXTRA || 0))] || 0);
  return Math.round((offer.amount + extra * months) * 100) / 100;
}

export function modeLabel(mode: PlanChangeMode, status: PlanChangeStatus): string {
  if (status === 'PENDING_PAYMENT') return 'Aguardando pagamento';
  if (status === 'SCHEDULED') return 'Agendada para o fim do período';
  if (status === 'CANCELED') return 'Cancelada';
  if (status === 'EXPIRED') return 'Pagamento não feito';
  if (mode === 'APPLY_NOW_CARRY') return 'Aplicada (diferença na próxima fatura)';
  return 'Aplicada';
}

