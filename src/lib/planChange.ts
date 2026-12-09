import apiClient from './apiClient';
import { validateCheckoutUrl } from './billingCheckout';

export * from './planChangeMath';
import type { Addons, PlanChangeOverview, PlanChangePreview, PlanChangeView } from './planChangeMath';

export async function fetchPlanChangeOverview(): Promise<PlanChangeOverview | null> {
  try {
    const { data } = await apiClient.get<PlanChangeOverview>('/billing/plan-change');
    return data;
  } catch (error: any) {
    if (error?.response?.status === 404) return null;
    throw error;
  }
}

export async function previewPlanChange(offerCode: string, addons: Addons): Promise<PlanChangePreview> {
  const { data } = await apiClient.post<PlanChangePreview>('/billing/plan-change/preview', { offerCode, addons });
  return data;
}

export async function confirmPlanChange(offerCode: string, addons: Addons): Promise<PlanChangeView> {
  const { data } = await apiClient.post<PlanChangeView>('/billing/plan-change/confirm', { offerCode, addons });
  return data;
}

export async function cancelPlanChange(id: string): Promise<PlanChangeView> {
  const { data } = await apiClient.post<PlanChangeView>(`/billing/plan-change/${encodeURIComponent(id)}/cancel`);
  return data;
}

/** Fatura do Asaas da troca: só https em host do Asaas. */
export function safeInvoiceUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    return validateCheckoutUrl(url, 'ASAAS');
  } catch {
    return null;
  }
}
