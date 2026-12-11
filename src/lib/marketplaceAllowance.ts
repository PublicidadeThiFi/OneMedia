import apiClient from './apiClient';

/** Limite do Marketplace pelo plano (Pro 50, Scale 200, pacotes de +25). */
export type MarketplaceAllowance = {
  enabled: boolean;
  planCode: string | null;
  tier: string | null;
  included: number | null;
  extraPacks: number;
  extraPoints: number;
  /** null = sem limite. */
  limit: number | null;
  published: number;
  legacyUntil: string | null;
  legacy: boolean;
  canEnable: boolean;
  overBy: number;
};

export async function fetchMarketplaceAllowance(): Promise<MarketplaceAllowance> {
  const { data } = await apiClient.get<MarketplaceAllowance>('/marketplace/settings');
  return data;
}

export async function setMarketplaceEnabled(enabled: boolean): Promise<MarketplaceAllowance> {
  const { data } = await apiClient.put<MarketplaceAllowance>('/marketplace/settings', { enabled });
  return data;
}
