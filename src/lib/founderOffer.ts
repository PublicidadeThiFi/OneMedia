import { founderPrice } from './planChangeMath';
import { getCatalogOffer } from './publicPricingCatalog';
import type { PricingCatalogBillingPeriod, PublicPricingCatalogPlan } from '../types/pricingCatalog';

/** Mesmas regras do backend (src/billing/founder/founder-offer.ts). */
export const FOUNDER_MAX_COMPANIES = 10;
export const FOUNDER_MONTHLY_MONTHS = 6;

/** Preço normal e de fundador no período escolhido. Sem oferta (sob consulta), devolve null. */
export function founderPlanPrices(plan: PublicPricingCatalogPlan, period: PricingCatalogBillingPeriod) {
  const monthly = Number(getCatalogOffer(plan, 'MONTHLY')?.amount);
  const normal = Number(getCatalogOffer(plan, period)?.amount);
  if (!(monthly > 0) || !(normal > 0)) return null;
  return { normal, founder: founderPrice(monthly, period === 'ANNUAL') };
}
