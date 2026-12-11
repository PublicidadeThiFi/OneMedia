export type PricingCatalogBillingPeriod = 'MONTHLY' | 'ANNUAL';

export interface PublicPricingPaymentMetadata {
  mode: string | null;
  installments: number | null;
  monthsAccess: number | null;
  monthsCharged: number | null;
}

export interface PublicPricingCatalogOffer {
  code: string;
  billingPeriod: PricingCatalogBillingPeriod;
  billingCycleMonths: number;
  amount: string;
  currency: string;
  trialDays: number;
  payment: PublicPricingPaymentMetadata | null;
  /** Preço mensal de cada adicional (pacote; telas DOOH = preço de 1 tela). */
  addonPrices?: Partial<
    Record<
      'MEDIA_P' | 'MEDIA_M' | 'MEDIA_G' | 'MEDIA_GG' | 'OWNER_EXTRA' | 'USERS_5' | 'MARKETPLACE_25' | 'DOOH_SCREEN',
      number
    >
  >;
}

export interface PublicPricingCatalogEntitlements {
  pointsLimit: number | null;
  usersLimit: number | null;
  storageLimitGb: number | null;
  trafficLimitGb: number | null;
  maxOwnersPerMediaPoint: number | null;
  fileLimits: unknown | null;
  /** Pacotes DOOH: telas incluídas. */
  screensLimit?: number | null;
  /** Pontos ativos no Marketplace incluídos (null = sem limite; 0 = não incluso). */
  marketplacePoints?: number | null;
}

export interface PublicPricingCatalogPlan {
  code: string;
  publicName: string;
  description: string | null;
  /** OOH ou DOOH: assinaturas separadas, contratadas sozinhas ou juntas. */
  product?: 'OOH' | 'DOOH' | 'BUNDLE';
  modules?: string[];
  entitlements: PublicPricingCatalogEntitlements;
  offers: PublicPricingCatalogOffer[];
}

export interface PublicPricingCatalogResponse {
  catalogVersion: number;
  plans: PublicPricingCatalogPlan[];
  /** Pacotes DOOH por número de telas. */
  doohPlans?: PublicPricingCatalogPlan[];
  /** Planos Completo (OOH + DOOH). */
  bundlePlans?: PublicPricingCatalogPlan[];
  addons?: PublicPricingAddonRules;
}

export interface PublicPricingAddonRules {
  usersPerPack: number;
  marketplacePointsPerPack: number;
  doohScreenPackages: Array<{ screens: number; monthly: number }>;
}
