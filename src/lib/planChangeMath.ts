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
/** Pacotes que somam limites: +5 usuários, +25 pontos no Marketplace, +1 tela DOOH. */
export type ExtraCode = 'USERS_5' | 'MARKETPLACE_25' | 'DOOH_SCREEN';
export const EXTRA_MAX: Record<ExtraCode, number> = { USERS_5: 20, MARKETPLACE_25: 40, DOOH_SCREEN: 500 };
export const USERS_PER_PACK = 5;
export const MARKETPLACE_POINTS_PER_PACK = 25;
/** Telas DOOH avulsas: R$ 15 por tela; pacotes saem mais baratos (igual ao backend). */
export const DOOH_SCREEN_PACKAGES = [
  { screens: 1, monthly: 15 },
  { screens: 5, monthly: 69 },
  { screens: 10, monthly: 129 },
  { screens: 25, monthly: 299 },
  { screens: 50, monthly: 549 },
  { screens: 100, monthly: 990 },
];
export function doohScreensMonthly(quantity: number): number {
  const q = Math.max(0, Math.floor(Number(quantity) || 0));
  if (q === 0) return 0;
  const best: number[] = new Array(q + 1).fill(Number.POSITIVE_INFINITY);
  best[0] = 0;
  for (let n = 1; n <= q; n++) {
    for (const p of DOOH_SCREEN_PACKAGES) {
      if (p.screens <= n) {
        const c = best[n - p.screens] + Math.round(p.monthly * 100);
        if (c < best[n]) best[n] = c;
      }
    }
  }
  return best[q] / 100;
}
export type Addons = Record<AddonCode, number> & { OWNER_EXTRA: number } & Record<ExtraCode, number>;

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
  limits: {
    points: number | null;
    users: number | null;
    storageMb: number | null;
    ownersPerPoint: number | null;
    /** Telas DOOH incluídas (0 = sem DOOH; null = sem limite). */
    screens?: number | null;
    /** Pontos ativos no Marketplace (0 = não incluso; null = sem limite). */
    marketplacePoints?: number | null;
  };
  hasDooh?: boolean;
  product?: 'OOH' | 'BUNDLE';
  addonPrices: Partial<Addons>;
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

/** Oferta de fundador: 50% por 6 meses no mensal, ou 50% de 12 mensalidades no 1º ano do anual. */
export interface FounderOffer {
  status: 'AVAILABLE' | 'ACTIVE';
  /** Primeiro dia com o preço normal (AAAA-MM-DD). */
  endsOn: string | null;
  regularCycleTotal: number | null;
}

/** Preço com o desconto de fundador, a partir do preço mensal do plano. */
export function founderPrice(monthlyAmount: number, annual: boolean): number {
  return Math.round((annual ? monthlyAmount * 12 : monthlyAmount) * 50) / 100;
}

export interface PlanChangeOverview {
  canChange: boolean;
  reason: string | null;
  founder?: FounderOffer | null;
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
  return { MEDIA_P: 0, MEDIA_M: 0, MEDIA_G: 0, MEDIA_GG: 0, OWNER_EXTRA: 0, USERS_5: 0, MARKETPLACE_25: 0, DOOH_SCREEN: 0 };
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
  for (const code of Object.keys(EXTRA_MAX) as ExtraCode[]) {
    const n = Math.floor(Number(src[code] ?? 0));
    out[code] = Number.isFinite(n) ? Math.min(EXTRA_MAX[code], Math.max(0, n)) : 0;
  }
  return out;
}

export function sameAddons(a: Addons, b: Addons): boolean {
  return (
    ADDON_CODES.every((code) => (a[code] || 0) === (b[code] || 0)) &&
    (a.OWNER_EXTRA || 0) === (b.OWNER_EXTRA || 0) &&
    (Object.keys(EXTRA_MAX) as ExtraCode[]).every((code) => (a[code] || 0) === (b[code] || 0))
  );
}

export function brl(value: number): string {
  return Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function cycleTotal(offer: PlanChangeOffer, addons: Addons): number {
  const months = offer.billingPeriod === 'ANNUAL' ? Math.max(1, offer.monthsCharged || offer.billingCycleMonths) : 1;
  const extra =
    ADDON_CODES.reduce((sum, code) => sum + (offer.addonPrices[code] || 0) * (addons[code] || 0), 0) +
    (OWNER_EXTRA_MONTHLY_TOTAL[Math.min(MAX_EXTRA_OWNERS, Math.max(0, addons.OWNER_EXTRA || 0))] || 0) +
    (offer.addonPrices.USERS_5 ?? 49) * (addons.USERS_5 || 0) +
    (offer.addonPrices.MARKETPLACE_25 ?? 49) * (addons.MARKETPLACE_25 || 0) +
    (offer.hasDooh ? doohScreensMonthly(addons.DOOH_SCREEN || 0) : 0);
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

