/**
 * CompanyContext - Global company and subscription state
 *
 * SINGLE SOURCE OF TRUTH for:
 * - Current company data
 * - Platform subscription details
 * - Platform plan information
 * - Access control (trial/subscription) => read-only mode
 */

import {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
  useCallback,
  useMemo,
} from 'react';
import { useAuth } from './AuthContext';
import apiClient from '../lib/apiClient';
import { setRegionalFormat } from '../lib/format';
import {
  Company,
  PlatformSubscription,
  PlatformPlan,
  PlatformSubscriptionStatus,
  CompanySubscriptionStatus,
  PlatformSubscriptionEntitlementsResponse,
  PlatformBillingProfile,
  PlatformBillingSummary,
} from '../types';
import {
  AccessBlockReason,
  getAccessState,
  setAccessState as persistAccessState,
  clearAccessState,
  defaultBlockMessage,
  subscribeAccessState,
} from '../lib/accessControl';

// Trial exemptions (do not expire free trial)
const TRIAL_EXEMPT_EMAILS = new Set([
  'thifi.contato.oficial2@gmail.com',
  'eduardo@publicitymidia.com.br',
  'zhiendtg@gmail.com',
  'douguerpw2@hotmail.com',
]);

function isTrialExemptEmail(email?: string | null): boolean {
  const e = String(email || '').trim().toLowerCase();
  return !!e && TRIAL_EXEMPT_EMAILS.has(e);
}

/** O backend é autoritativo; fallback só para respostas de versões antigas sem o campo. */
function isCompanyTrialExempt(company: Company | null, userEmail?: string | null): boolean {
  if (typeof company?.trialExempt === 'boolean') return company.trialExempt;
  return isTrialExemptEmail(userEmail) || company?.notificationPrefs?.trialExempt === true;
}

interface CompanyContextValue {
  // Current data
  company: Company | null;
  subscription: PlatformSubscription | null;
  plan: PlatformPlan | null;

  // Media entitlements (storage/traffic/file limits + usage)
  entitlements: PlatformSubscriptionEntitlementsResponse | null;
  billingSummary: PlatformBillingSummary | null;

  // Computed values
  isTrialActive: boolean;
  daysRemainingInTrial: number | null;
  pointsUsed: number;
  pointsLimit: number;
  canAddMorePoints: boolean;

  // Access control (trial/subscription)
  isBlocked: boolean;
  blockReason: AccessBlockReason | null;
  blockMessage: string | null;
  isTrialEndingSoon: boolean;

  // Actions
  updateCompanyData: (updates: Partial<Company>) => Promise<void>;
  updateBillingProfile: (profile: PlatformBillingProfile) => Promise<void>;
  refreshCompanyData: () => Promise<void>;
  refreshPointsUsed: () => Promise<void>;
  refreshEntitlements: () => Promise<void>;
  refreshBillingSummary: () => Promise<void>;

  // Loading state
  isLoading: boolean;
  error?: string | null;
}

const CompanyContext = createContext<CompanyContextValue | undefined>(undefined);

function toDate(value: any): Date | null {
  if (!value) return null;
  if (value instanceof Date) return value;
  const d = new Date(value);
  return Number.isFinite(d.getTime()) ? d : null;
}

function computeBlock(
  company: Company | null,
  subscription: PlatformSubscription | null,
  userEmail?: string | null
): { isBlocked: boolean; reason: AccessBlockReason | null } {
  const now = Date.now();
  const trialEndsAt = toDate(company?.trialEndsAt)?.getTime() ?? null;

  const trialExempt = isCompanyTrialExempt(company, userEmail);

  const hasActiveSubscription =
    subscription?.status === PlatformSubscriptionStatus.ATIVA ||
    company?.subscriptionStatus === CompanySubscriptionStatus.ACTIVE;

  const inTrial =
    subscription?.status === PlatformSubscriptionStatus.TESTE ||
    company?.subscriptionStatus === CompanySubscriptionStatus.TRIAL;

  const isPastDue =
    subscription?.status === PlatformSubscriptionStatus.EM_ATRASO ||
    company?.subscriptionStatus === CompanySubscriptionStatus.PAST_DUE;

  const isCanceled =
    subscription?.status === PlatformSubscriptionStatus.CANCELADA ||
    company?.subscriptionStatus === CompanySubscriptionStatus.CANCELED;

  // Active plan always allows actions
  if (hasActiveSubscription) {
    return { isBlocked: false, reason: null };
  }

  // Trial expired and no active subscription
  // Exempt accounts should never be blocked by trial expiration.
  if (!trialExempt && trialEndsAt !== null && now > trialEndsAt) {
    return { isBlocked: true, reason: 'TRIAL_EXPIRED' };
  }

  // Past due: block only after grace period (3 days)
  if (isPastDue) {
    const dueAt = toDate(subscription?.currentPeriodEnd)?.getTime() ?? null;
    if (dueAt !== null) {
      const graceMs = 3 * 24 * 60 * 60 * 1000;
      if (now > dueAt + graceMs) {
        return { isBlocked: true, reason: 'PAST_DUE' };
      }
    }
  }

  // Canceled subscription and not in trial
  if (isCanceled && !inTrial) {
    return { isBlocked: true, reason: 'CANCELED' };
  }

  return { isBlocked: false, reason: null };
}

export function CompanyProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();

  const [company, setCompany] = useState<Company | null>(null);
  const [subscription, setSubscription] = useState<PlatformSubscription | null>(null);
  const [plan, setPlan] = useState<PlatformPlan | null>(null);
  const [entitlements, setEntitlements] = useState<PlatformSubscriptionEntitlementsResponse | null>(null);
  const [billingSummary, setBillingSummary] = useState<PlatformBillingSummary | null>(null);
  const [pointsUsed, setPointsUsed] = useState(0);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [accessState, setAccessStateLocal] = useState(() => getAccessState());

  useEffect(() => {
    const unsub = subscribeAccessState((st) => setAccessStateLocal(st));
    return () => unsub();
  }, []);

  const fetchPointsUsed = useCallback(async () => {
    try {
      // Pega apenas o total sem carregar toda a lista
      const mpRes = await apiClient.get<{ data: any[]; total: number }>(`/media-points?page=1&pageSize=1`);
      setPointsUsed(mpRes.data?.total ?? 0);
    } catch {
      setPointsUsed(0);
    }
  }, []);

  const loadCompanyData = useCallback(async () => {
    if (!user) {
      setCompany(null);
      setSubscription(null);
      setPlan(null);
      setEntitlements(null);
      setBillingSummary(null);
      setPointsUsed(0);
      clearAccessState();
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      setError(null);

      const companyId = user.companyId;
      if (!companyId) {
        setCompany(null);
        setSubscription(null);
        setPlan(null);
        setEntitlements(null);
        setBillingSummary(null);
        setIsLoading(false);
        return;
      }

      // Company (tenant) data
      const companyResp = await apiClient.get<Company>('/company');
      const companyData = companyResp.data;
      setRegionalFormat(companyData as any);
      setCompany(companyData);

      // Subscription
      const subResp = await apiClient.get<PlatformSubscription>('/platform-subscription');
      const subscriptionData = subResp.data;
      setSubscription(subscriptionData);

      // Media entitlements (limits + usage)
      try {
        const entResp = await apiClient.get<PlatformSubscriptionEntitlementsResponse>('/platform-subscription/entitlements');
        setEntitlements(entResp.data);
      } catch {
        setEntitlements(null);
      }

      try {
        const billingResp = await apiClient.get<PlatformBillingSummary>('/platform-subscription/billing-summary');
        setBillingSummary(billingResp.data);
      } catch {
        setBillingSummary(null);
      }

      // Plan (optional)
      if (subscriptionData?.planId) {
        try {
          const planResp = await apiClient.get<PlatformPlan>(`/platform-plans/${subscriptionData.planId}`);
          setPlan(planResp.data);
        } catch {
          setPlan(null);
        }
      } else {
        setPlan(null);
      }

      // Points used
      await fetchPointsUsed();

      // Access control sync (read-only mode)
      const block = computeBlock(companyData, subscriptionData, user?.email ?? null);
      if (block.isBlocked) {
        const msg = defaultBlockMessage(block.reason ?? undefined);
        persistAccessState({ isBlocked: true, reason: block.reason ?? undefined, message: msg });
      } else {
        clearAccessState();
      }
    } catch (err) {
      // Keep whatever access state we already had (e.g. from a 402 response)
      // but expose the load failure.
      // eslint-disable-next-line no-console
      console.error('Failed to load company data:', err);
      setError('Falha ao carregar dados da empresa');
    } finally {
      setIsLoading(false);
    }
  }, [user, fetchPointsUsed]);

  useEffect(() => {
    loadCompanyData();
  }, [loadCompanyData]);

  const isTrialExempt = useMemo(() => {
    return isCompanyTrialExempt(company, user?.email ?? null);
  }, [user?.email, company]);

  const isTrialActive = useMemo(() => {
    if (isTrialExempt) return false;
    const trialEnd = toDate(company?.trialEndsAt);
    if (!trialEnd) return false;
    const inTrial =
      subscription?.status === PlatformSubscriptionStatus.TESTE ||
      company?.subscriptionStatus === CompanySubscriptionStatus.TRIAL;
    return inTrial && trialEnd.getTime() > Date.now();
  }, [company?.trialEndsAt, company?.subscriptionStatus, subscription?.status, isTrialExempt]);

  const daysRemainingInTrial = useMemo(() => {
    if (!isTrialActive) return null;
    const trialEnd = toDate(company?.trialEndsAt);
    if (!trialEnd) return null;
    const diffMs = trialEnd.getTime() - Date.now();
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    return Math.max(0, diffDays);
  }, [isTrialActive, company?.trialEndsAt]);

  const isTrialEndingSoon = useMemo(() => {
    if (!isTrialActive) return false;
    if (daysRemainingInTrial == null) return false;
    return daysRemainingInTrial > 0 && daysRemainingInTrial <= 3;
  }, [isTrialActive, daysRemainingInTrial]);

  const pointsLimit = company?.pointsLimit == null ? Number.POSITIVE_INFINITY : company.pointsLimit;
  const canAddMorePoints = pointsLimit === Number.POSITIVE_INFINITY ? true : pointsUsed < pointsLimit;

  // Actions
  const updateCompanyData = async (updates: Partial<Company>) => {
    if (!company) return;
    const resp = await apiClient.put<Company>('/company', updates);
    setRegionalFormat(resp.data as any);
    setCompany(resp.data);

    // Re-evaluate access state in case plan/trial/status changed
    const block = computeBlock(resp.data, subscription, user?.email ?? null);
    if (block.isBlocked) {
      persistAccessState({ isBlocked: true, reason: block.reason ?? undefined, message: defaultBlockMessage(block.reason ?? undefined) });
    } else {
      clearAccessState();
    }
  };

  const refreshEntitlements = async () => {
    try {
      const entResp = await apiClient.get<PlatformSubscriptionEntitlementsResponse>('/platform-subscription/entitlements');
      setEntitlements(entResp.data);
    } catch {
      setEntitlements(null);
    }
  };

  const refreshBillingSummary = async () => {
    try {
      const billingResp = await apiClient.get<PlatformBillingSummary>('/platform-subscription/billing-summary');
      setBillingSummary(billingResp.data);
    } catch {
      setBillingSummary(null);
    }
  };

  const updateBillingProfile = async (profile: PlatformBillingProfile) => {
    // Only editable billing identity/address fields are sent back to the backend.
    // Gateway identifiers and payment-method metadata are read-only and must never
    // be echoed from browser state into a billing mutation.
    const safeProfile = {
      contactName: profile.contactName,
      legalName: profile.legalName ?? null,
      email: profile.email,
      phone: profile.phone ?? null,
      document: profile.document ?? null,
      documentType: profile.documentType ?? null,
      preferredMethod: profile.preferredMethod,
      addressZipcode: profile.addressZipcode ?? null,
      addressStreet: profile.addressStreet ?? null,
      addressNumber: profile.addressNumber ?? null,
      addressComplement: profile.addressComplement ?? null,
      addressDistrict: profile.addressDistrict ?? null,
      addressCity: profile.addressCity ?? null,
      addressState: profile.addressState ?? null,
      addressCountry: profile.addressCountry ?? null,
    };

    const resp = await apiClient.put<PlatformBillingSummary>('/platform-subscription/billing-profile', safeProfile);
    setBillingSummary(resp.data);
    await loadCompanyData();
  };

  const refreshCompanyData = async () => {
    await loadCompanyData();
  };

  const refreshPointsUsed = async () => {
    await fetchPointsUsed();
  };

  const isBlocked = Boolean(accessState.isBlocked);
  const blockReason = (accessState.reason ?? null) as AccessBlockReason | null;
  const blockMessage = isBlocked ? String(accessState.message ?? defaultBlockMessage(accessState.reason as any)) : null;

  const value: CompanyContextValue = {
    company,
    subscription,
    plan,
    entitlements,
    billingSummary,

    isTrialActive,
    daysRemainingInTrial,
    pointsUsed,
    pointsLimit,
    canAddMorePoints,

    isBlocked,
    blockReason,
    blockMessage,
    isTrialEndingSoon,

    updateCompanyData,
    updateBillingProfile,
    refreshCompanyData,
    refreshPointsUsed,
    refreshEntitlements,
    refreshBillingSummary,

    isLoading,
    error,
  };

  return <CompanyContext.Provider value={value}>{children}</CompanyContext.Provider>;
}

/** Igual a useCompany, mas devolve undefined fora do painel (páginas públicas). */
export function useOptionalCompany() {
  return useContext(CompanyContext);
}

export function useCompany() {
  const context = useContext(CompanyContext);
  if (context === undefined) {
    throw new Error('useCompany must be used within a CompanyProvider');
  }
  return context;
}
