import { useCallback, useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Progress } from '../ui/progress';
import {
  AlertCircle,
  CheckCircle2,
  Crown,
  ExternalLink,
  HardDrive,
  Info,
  Loader2,
  ShieldCheck,
  Wifi,
} from 'lucide-react';
import {
  Company,
  PlatformBillingProfile,
  PlatformSubscription,
  PlatformSubscriptionAddonCode,
  PlatformSubscriptionStatus,
} from '../../types';
import { useCompany } from '../../contexts/CompanyContext';
import { buildMediaUsageSummary, formatBytes } from '../../lib/mediaValidation';
import {
  billingPeriodLabel,
  formatCatalogMoney,
  formatCatalogPercentage,
  getCatalogAnnualPaymentTerms,
  getCatalogOffer,
} from '../../lib/publicPricingCatalog';
import { openCheckoutTab, startBillingCheckout } from '../../lib/billingCheckout';
import { brl, fetchPlanChangeOverview, type PlanChangeOverview } from '../../lib/planChange';
import { ADDON_CODES, ADDON_LABELS, OWNER_EXTRA_MONTHLY_TOTAL, emptyAddons, type AddonCode, type Addons } from '../../lib/planChangeMath';

import { PlanChangeCard } from './PlanChangeCard';
import { DoohPackages } from '../pricing/DoohPackages';
import { useProductAccess } from '../../contexts/ProductAccessContext';
import type {
  PricingCatalogBillingPeriod,
  PublicPricingCatalogPlan,
  PublicPricingCatalogResponse,
} from '../../types/pricingCatalog';
import { toast } from 'sonner';
import { AutomationQuotaCard } from './AutomationQuotaCard';
import { TrialCardCard } from './TrialCardCard';
import './subscription-settings.css';

interface SubscriptionSettingsProps {
  company: Company;
  subscription: PlatformSubscription;
  pointsUsed: number;
  pricingCatalog: PublicPricingCatalogResponse | null;
  pricingCatalogLoading?: boolean;
  pricingCatalogError?: Error | null;
}

function formatCurrency(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function statusLabel(status: PlatformSubscriptionStatus) {
  switch (status) {
    case PlatformSubscriptionStatus.TESTE:
      return 'Teste';
    case PlatformSubscriptionStatus.ATIVA:
      return 'Ativa';
    case PlatformSubscriptionStatus.EM_ATRASO:
      return 'Em atraso';
    case PlatformSubscriptionStatus.CANCELADA:
      return 'Cancelada';
    default:
      return String(status);
  }
}

function billingMethodStatusVariant(status?: PlatformBillingProfile['paymentMethodStatus']): 'default' | 'secondary' | 'outline' {
  switch (status) {
    case 'PRONTO_PARA_COBRANCA':
      return 'default';
    case 'AGUARDANDO_VINCULACAO':
      return 'secondary';
    case 'PENDENTE':
    default:
      return 'outline';
  }
}

const DEFAULT_MEDIA_ADDON_MONTHLY: Record<AddonCode, number> = { MEDIA_P: 99, MEDIA_M: 199, MEDIA_G: 349, MEDIA_GG: 599 };

const MEDIA_ADDONS: Array<{
  code: PlatformSubscriptionAddonCode;
  title: string;
  subtitle: string;
}> = [
  { code: 'MEDIA_P', title: 'Mídia extra P', subtitle: '+10 GB storage • +50 GB tráfego/mês' },
  { code: 'MEDIA_M', title: 'Mídia extra M', subtitle: '+25 GB storage • +125 GB tráfego/mês' },
  { code: 'MEDIA_G', title: 'Mídia extra G', subtitle: '+50 GB storage • +250 GB tráfego/mês' },
  { code: 'MEDIA_GG', title: 'Mídia extra GG', subtitle: '+100 GB storage • +500 GB tráfego/mês' },
];

function addonCount(
  addons: { code: PlatformSubscriptionAddonCode; quantity: number }[] | undefined,
  code: PlatformSubscriptionAddonCode,
): number {
  const line = (addons || []).find((addon) => addon.code === code);
  return Math.max(0, Math.floor(line?.quantity ?? 0));
}

function resolveCurrentCatalogPlan(
  pricingCatalog: PublicPricingCatalogResponse | null,
  company: Company,
  subscription: PlatformSubscription,
): PublicPricingCatalogPlan | null {
  if (!pricingCatalog) return null;

  const exact = pricingCatalog.plans.find((plan) => {
    const samePoints = (plan.entitlements.pointsLimit ?? null) === (company.pointsLimit ?? null);
    const expectedOwners = plan.entitlements.maxOwnersPerMediaPoint;
    const sameOwners = expectedOwners == null || expectedOwners === subscription.maxOwnersPerMediaPoint;
    return samePoints && sameOwners;
  });

  return exact ?? null;
}

function onlyDigitsValue(value?: string | null) {
  return String(value || '').replace(/\D/g, '');
}

export function SubscriptionSettings({
  company,
  subscription,
  pointsUsed,
  pricingCatalog,
  pricingCatalogLoading,
  pricingCatalogError,
}: SubscriptionSettingsProps) {
  const {
    entitlements,
    billingSummary,
    updateBillingProfile,
    refreshEntitlements,
    refreshBillingSummary,
    refreshCompanyData,
    blockReason,
  } = useCompany();

  const currentCatalogPlan = useMemo(
    () => resolveCurrentCatalogPlan(pricingCatalog, company, subscription),
    [pricingCatalog, company, subscription],
  );

  const gatewayBilling = useMemo(() => {
    const integrations = company.integrations && typeof company.integrations === 'object' ? company.integrations : {};
    const billing = (integrations as any)?.billing;
    return billing && typeof billing === 'object' ? billing : {};
  }, [company.integrations]);

  const chosenSignupPlanCode = String((company.integrations as any)?.signup?.chosenPlanCode || '').toUpperCase();
  const chosenDoohPlanCode = String((company.integrations as any)?.signup?.chosenDoohPlanCode || '').toUpperCase();
  const productAccess = useProductAccess();
  const doohAccess = productAccess?.snapshot?.modules?.DOOH ?? null;
  const oohAccess = productAccess?.snapshot?.modules?.OOH ?? null;
  const doohScreensLimit = Number((doohAccess?.limits as any)?.playersLimit) || null;

  const initialBillingPeriod: PricingCatalogBillingPeriod =
    gatewayBilling.billingPeriod === 'ANNUAL' ? 'ANNUAL' : 'MONTHLY';

  const [selectedPlanCode, setSelectedPlanCode] = useState<string>('');
  const [selectedBillingPeriod, setSelectedBillingPeriod] = useState<PricingCatalogBillingPeriod>(initialBillingPeriod);
  const [checkoutLoading, setCheckoutLoading] = useState<string | null>(null);
  const [planTab, setPlanTab] = useState<'OOH' | 'DOOH' | 'COMPLETO'>(() => {
    const hash = typeof window !== 'undefined' ? window.location.hash : '';
    if (hash === '#assinatura-completo') return 'COMPLETO';
    if (hash === '#assinatura-dooh') return 'DOOH';
    return 'OOH';
  });
  const [planTabTouched, setPlanTabTouched] = useState(false);
  // Vindo do botão DOOH (conta sem DOOH): abre direto em Telas digitais.
  const currentSearch = typeof window === 'undefined' ? '' : window.location.search;
  const needDooh = new URLSearchParams(currentSearch).get('need') === 'dooh';
  useEffect(() => {
    if (needDooh) {
      setPlanTab('DOOH');
      setPlanTabTouched(true);
    }
  }, [needDooh, currentSearch]);
  const [awaitingPayment, setAwaitingPayment] = useState(false);

  const [planChange, setPlanChange] = useState<PlanChangeOverview | null>(null);
  useEffect(() => {
    if (planTabTouched) return;
    if (oohAccess && !oohAccess.granted && doohAccess?.granted) setPlanTab('DOOH');
  }, [oohAccess, doohAccess, planTabTouched]);
  const testOffers = (planChange?.offers ?? []).filter((offer) => offer.test);
  const loadPlanChange = useCallback(async () => {
    try {
      setPlanChange(await fetchPlanChangeOverview());
    } catch {
      setPlanChange(null);
    }
  }, []);
  useEffect(() => {
    void loadPlanChange();
  }, [loadPlanChange]);
  const handlePlanChanged = useCallback(async () => {
    setAwaitingPayment(true);
    await Promise.all([loadPlanChange(), refreshCompanyData(), refreshEntitlements(), refreshBillingSummary()]).catch(
      () => undefined,
    );
  }, [loadPlanChange, refreshCompanyData, refreshEntitlements, refreshBillingSummary]);

  // Pagamento aberto em outra aba: ao voltar para o painel, recarrega o plano.
  useEffect(() => {
    if (!awaitingPayment || typeof window === 'undefined') return undefined;
    const onFocus = () => {
      void Promise.all([
        refreshCompanyData(),
        refreshEntitlements(),
        refreshBillingSummary(),
        loadPlanChange(),
      ]).catch(() => undefined);
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [awaitingPayment, refreshCompanyData, refreshEntitlements, refreshBillingSummary, loadPlanChange]);
  const [isSavingBilling, setIsSavingBilling] = useState(false);
  const [isRefreshingBillingStatus, setIsRefreshingBillingStatus] = useState(false);
  const [billingForm, setBillingForm] = useState<PlatformBillingProfile>({
    contactName: '',
    legalName: '',
    email: '',
    phone: '',
    document: '',
    preferredMethod: 'CARTAO',
    addressZipcode: '',
    addressStreet: '',
    addressNumber: '',
    addressComplement: '',
    addressDistrict: '',
    addressCity: '',
    addressState: '',
    addressCountry: 'Brasil',
    paymentMethodStatus: 'PENDENTE',
    paymentMethodStatusLabel: 'Checkout pendente',
    autoChargeReady: false,
  });

  useEffect(() => {
    if (!billingSummary?.billingProfile) return;
    setBillingForm(billingSummary.billingProfile);
  }, [billingSummary]);

  useEffect(() => {
    if (!pricingCatalog?.plans?.length) return;
    if (selectedPlanCode && pricingCatalog.plans.some((plan) => plan.code === selectedPlanCode)) return;

    const firstCheckoutPlan = pricingCatalog.plans.find((plan) => plan.offers.length > 0);
    // No teste grátis, já deixa marcado o plano escolhido no cadastro.
    const chosen = pricingCatalog.plans.find((plan) => plan.code === chosenSignupPlanCode && plan.offers.length > 0);
    setSelectedPlanCode(
      (String(subscription.status) === 'TESTE' ? chosen?.code : null) ||
        currentCatalogPlan?.code ||
        firstCheckoutPlan?.code ||
        pricingCatalog.plans[0].code,
    );
  }, [pricingCatalog, currentCatalogPlan, selectedPlanCode, chosenSignupPlanCode, subscription.status]);

  const selectedCatalogPlan = useMemo(
    () => pricingCatalog?.plans.find((plan) => plan.code === selectedPlanCode) ?? null,
    [pricingCatalog, selectedPlanCode],
  );

  const selectedOffer = useMemo(
    () => (selectedCatalogPlan ? getCatalogOffer(selectedCatalogPlan, selectedBillingPeriod) : null),
    [selectedCatalogPlan, selectedBillingPeriod],
  );
  const selectedAnnualTerms = useMemo(
    () => getCatalogAnnualPaymentTerms(selectedOffer),
    [selectedOffer],
  );
  // Adicionais já no primeiro pagamento (armazenamento e proprietário extra por ponto).
  const [firstAddons, setFirstAddons] = useState<Addons>(emptyAddons());
  const firstAddonMonths =
    selectedOffer?.billingPeriod === 'ANNUAL'
      ? Math.max(1, selectedAnnualTerms?.monthsCharged ?? selectedOffer?.billingCycleMonths ?? 12)
      : 1;
  const firstAddonPrice = (code: AddonCode) =>
    Number(selectedOffer?.addonPrices?.[code] ?? DEFAULT_MEDIA_ADDON_MONTHLY[code]);
  const firstAddonsTotal = Math.round(
    (ADDON_CODES.reduce((sum, code) => sum + firstAddonPrice(code) * (firstAddons[code] || 0), 0) +
      (OWNER_EXTRA_MONTHLY_TOTAL[firstAddons.OWNER_EXTRA] || 0) +
      Number(selectedOffer?.addonPrices?.USERS_5 ?? 49) * (firstAddons.USERS_5 || 0) +
      Number(selectedOffer?.addonPrices?.MARKETPLACE_25 ?? 49) * (firstAddons.MARKETPLACE_25 || 0)) *
      firstAddonMonths *
      100,
  ) / 100;
  const firstCheckoutTotal = selectedOffer ? Math.round((Number(selectedOffer.amount) + firstAddonsTotal) * 100) / 100 : 0;

  const currentPointsLimit = company.pointsLimit ?? null;
  const pointsLimitLabel = currentPointsLimit == null ? 'Ilimitado' : currentPointsLimit.toLocaleString('pt-BR');
  const usagePercentage = currentPointsLimit == null || currentPointsLimit <= 0
    ? 0
    : Math.min(100, Math.round((pointsUsed / currentPointsLimit) * 100));

  const status = subscription.status;
  const isActive = status === PlatformSubscriptionStatus.ATIVA || status === PlatformSubscriptionStatus.TESTE;
  const mediaSummary = useMemo(() => buildMediaUsageSummary(entitlements), [entitlements]);

  const storagePct = useMemo(() => {
    if (!mediaSummary || mediaSummary.storageLimitBytes <= 0) return 0;
    return Math.min(100, Math.round((mediaSummary.storageUsedBytes / mediaSummary.storageLimitBytes) * 100));
  }, [mediaSummary]);

  const trafficPct = useMemo(() => {
    if (!mediaSummary || mediaSummary.trafficLimitBytes <= 0) return 0;
    return Math.min(100, Math.round((mediaSummary.trafficUsedBytes / mediaSummary.trafficLimitBytes) * 100));
  }, [mediaSummary]);

  const monthLabel = useMemo(() => {
    const year = entitlements?.usage?.year;
    const month = entitlements?.usage?.month;
    if (!year || !month) return null;
    return `${String(month).padStart(2, '0')}/${year}`;
  }, [entitlements?.usage?.year, entitlements?.usage?.month]);

  const normalizedPlanMonthlyPrice = billingSummary?.totals?.planMonthly ?? 0;
  const normalizedMultiOwnerPrice = billingSummary?.totals?.multiOwnerMonthly ?? 0;
  const addonMonthlyTotal = billingSummary?.totals?.addonsMonthly ?? 0;
  const totalMonthlyEstimate = billingSummary?.totals?.totalMonthly ?? 0;

  const handleRefreshBillingStatus = async () => {
    try {
      setIsRefreshingBillingStatus(true);
      await Promise.all([refreshBillingSummary(), refreshCompanyData()]);
      toast.success('Status de cobrança atualizado.');
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message || 'Não foi possível atualizar o status de cobrança.');
    } finally {
      setIsRefreshingBillingStatus(false);
    }
  };

  const handleBillingField = (field: keyof PlatformBillingProfile, value: string) => {
    setBillingForm((previous) => ({ ...previous, [field]: value }));
  };

  const validateBillingForm = (profile: PlatformBillingProfile) => {
    if (!profile.contactName?.trim()) return 'Informe o responsável financeiro.';
    if (!profile.legalName?.trim()) return 'Informe o nome ou razão social para cobrança.';
    if (!profile.email?.trim()) return 'Informe o e-mail financeiro.';
    if (!profile.document?.trim()) return 'Informe o CPF ou CNPJ financeiro.';
    if (!profile.addressZipcode?.trim()) return 'Informe o CEP de cobrança.';
    if (!profile.addressStreet?.trim()) return 'Informe o logradouro de cobrança.';
    if (!profile.addressNumber?.trim()) return 'Informe o número do endereço de cobrança.';
    if (!profile.addressDistrict?.trim()) return 'Informe o bairro de cobrança.';
    if (!profile.addressCity?.trim()) return 'Informe a cidade de cobrança.';
    if (!profile.addressState?.trim()) return 'Informe o estado/UF de cobrança.';
    if (!profile.addressCountry?.trim()) return 'Informe o país de cobrança.';
    return null;
  };

  const handleSaveBilling = async () => {
    const billingError = validateBillingForm(billingForm);
    if (billingError) {
      toast.error(billingError);
      return;
    }

    try {
      setIsSavingBilling(true);
      await updateBillingProfile(billingForm);
      await refreshBillingSummary();
      toast.success('Dados financeiros atualizados.');
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Erro ao salvar dados financeiros.');
    } finally {
      setIsSavingBilling(false);
    }
  };

  const handleCheckout = async () => {
    if (!selectedCatalogPlan || !selectedOffer) {
      toast.error('A oferta selecionada ainda não possui checkout disponível.');
      return;
    }

    if (selectedCatalogPlan.entitlements.pointsLimit != null && pointsUsed > selectedCatalogPlan.entitlements.pointsLimit) {
      toast.error(
        `Você possui ${pointsUsed} pontos cadastrados. Reduza o uso antes de contratar um plano com limite de ${selectedCatalogPlan.entitlements.pointsLimit.toLocaleString('pt-BR')} pontos.`,
      );
      return;
    }

    await openCheckoutForOffer(selectedOffer.code, firstAddons);
  };

  /** Abre o pagamento seguro de uma oferta (pública ou de teste liberada para a empresa). */
  const openCheckoutForOffer = async (offerCode: string, addons?: Addons) => {
    try {
      const tab = openCheckoutTab();
      setCheckoutLoading(offerCode);
      const opened = await startBillingCheckout(offerCode, tab, addons);
      if (opened === 'new_tab') {
        setCheckoutLoading(null);
        setAwaitingPayment(true);
        toast.success('Página de pagamento aberta em uma nova aba. Ao voltar para cá, o plano é atualizado.');
      }
    } catch (error: any) {
      toast.error(
        error?.response?.data?.message ||
          error?.message ||
          'Não foi possível abrir o pagamento seguro.',
      );
      setCheckoutLoading(null);
    }
  };

  const gatewayProvider = String(
    gatewayBilling.gatewayProvider || billingSummary?.billingProfile?.gatewayProvider || '',
  ).trim().toUpperCase();

  const gatewayStatusLabel = billingSummary?.billingProfile?.autoChargeReady
    ? 'Cobrança recorrente ativa'
    : gatewayProvider === 'CAKTO' || gatewayProvider === 'ASAAS'
      ? 'Pagamento ainda não confirmado'
      : 'Aguardando o primeiro pagamento';

  const showBundle = (pricingCatalog?.bundlePlans?.length ?? 0) > 0;
  const showDooh = (pricingCatalog?.doohPlans?.length ?? 0) > 0;
  const oohPlanLabel = currentCatalogPlan?.publicName || 'Plano contratado';
  const doohLabel = doohAccess?.granted
    ? doohAccess.accessMode === 'FULL'
      ? `Ativo${doohScreensLimit ? ` · até ${doohScreensLimit} telas` : ''}`
      : 'Só consulta'
    : 'Não contratado';

  return (
    <div className="space-y-6 ss-root">
      <TrialCardCard />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Crown className="w-5 h-5" />
            Sua assinatura
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <div className="text-sm text-gray-600">Status</div>
              <div className="flex items-center gap-2 mt-1">
                {isActive ? (
                  <Badge className="bg-green-100 text-green-800 hover:bg-green-100">
                    <CheckCircle2 className="w-3 h-3 mr-1" />
                    {statusLabel(status)}
                  </Badge>
                ) : (
                  <Badge variant="destructive">
                    <AlertCircle className="w-3 h-3 mr-1" />
                    {statusLabel(status)}
                  </Badge>
                )}
              </div>
            </div>
          </div>
          <div className="ss-tiles">
            <div className="ss-tile">
              <div className="ss-tile-label">Mídia fixa (OOH)</div>
              <div className="ss-tile-value">{oohAccess && !oohAccess.granted ? 'Não contratado' : oohPlanLabel}</div>
              <div className="ss-tile-sub">{pointsUsed} de {pointsLimitLabel} pontos usados</div>
            </div>
            <div className="ss-tile">
              <div className="ss-tile-label">Telas digitais (DOOH)</div>
              <div className="ss-tile-value">{doohLabel}</div>
              <div className="ss-tile-sub">{doohAccess?.granted ? 'Pacote por número de telas' : 'Contrate em "Escolher plano" abaixo'}</div>
            </div>
            <div className="ss-tile">
              <div className="ss-tile-label">Total mensal</div>
              <div className="ss-tile-value">{formatCurrency(totalMonthlyEstimate)}</div>
              <div className="ss-tile-sub">Detalhes em "Pagamento e faturas"</div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card id="escolher-plano">
        <CardHeader>
          <CardTitle>Escolher ou trocar plano</CardTitle>
          <div className="text-sm text-gray-500">Escolha o que você quer usar. Você pode ter só a mídia fixa, só as telas digitais ou os dois juntos com desconto.</div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="ss-seg" role="tablist" aria-label="Tipo de plano">
            <button type="button" role="tab" aria-selected={planTab === 'OOH'} className={planTab === 'OOH' ? 'on' : ''} onClick={() => { setPlanTabTouched(true); setPlanTab('OOH'); }}>
              <b>Mídia fixa (OOH)</b><span>Outdoors, painéis e pontos fixos</span>
            </button>
            {showDooh && (
              <button type="button" role="tab" aria-selected={planTab === 'DOOH'} className={planTab === 'DOOH' ? 'on' : ''} onClick={() => { setPlanTabTouched(true); setPlanTab('DOOH'); }}>
                <b>Telas digitais (DOOH)</b><span>Pacotes por número de telas</span>
              </button>
            )}
            {showBundle && (
              <button type="button" role="tab" aria-selected={planTab === 'COMPLETO'} className={planTab === 'COMPLETO' ? 'on' : ''} onClick={() => { setPlanTabTouched(true); setPlanTab('COMPLETO'); }}>
                <b>Completo (OOH + DOOH)</b><span>Os dois juntos, cerca de 15% mais barato</span>
              </button>
            )}
          </div>

          <div className="ss-period">
            <span>Cobrança:</span>
            <button type="button" className={selectedBillingPeriod === 'MONTHLY' ? 'on' : ''} onClick={() => setSelectedBillingPeriod('MONTHLY')}>Mensal</button>
            <button type="button" className={selectedBillingPeriod === 'ANNUAL' ? 'on' : ''} onClick={() => setSelectedBillingPeriod('ANNUAL')}>Anual (12 meses pelo valor de 10)</button>
          </div>

          {planTab === 'OOH' && (
            <div id="assinatura-ooh">
          {planChange?.canChange && planChange.current ? (
            <PlanChangeCard overview={planChange} onChanged={handlePlanChanged} />
          ) : (
          <Card className="border-blue-100 bg-blue-50/40">
            <CardContent className="p-4 space-y-4">
              <div>
                <div className="text-sm font-semibold text-gray-900">Alterar ou contratar plano</div>
                <div className="text-xs text-gray-500 mt-1">
                  Você paga por Pix, boleto ou cartão na página segura do nosso parceiro de pagamento. Nenhum dado de cartão passa pelo OneMedia.
                </div>
                {String(subscription.status) === 'TESTE' && (
                  <div className="mt-2 rounded-lg border border-blue-200 bg-white px-3 py-2 text-xs text-blue-900">
                    Você está no teste grátis, com os limites do plano Start. Para ter mais pontos, usuários ou armazenamento, assine um plano.
                    {chosenSignupPlanCode ? ' O plano que você escolheu no cadastro já está marcado abaixo.' : ''}
                  </div>
                )}
              </div>

              {pricingCatalogLoading ? (
                <div className="text-sm text-gray-500">Carregando planos...</div>
              ) : pricingCatalogError || !pricingCatalog ? (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  Catálogo oficial indisponível. O checkout fica bloqueado para evitar contratação com informação comercial desatualizada.
                </div>
              ) : (
                <>
                  <div className="grid gap-3 md:grid-cols-2">
                    {pricingCatalog.plans.map((catalogPlan) => {
                      const monthly = getCatalogOffer(catalogPlan, 'MONTHLY');
                      const annual = getCatalogOffer(catalogPlan, 'ANNUAL');
                      const annualTerms = getCatalogAnnualPaymentTerms(annual);
                      const selected = catalogPlan.code === selectedPlanCode;

                      return (
                        <button
                          key={catalogPlan.code}
                          type="button"
                          onClick={() => setSelectedPlanCode(catalogPlan.code)}
                          className={`text-left rounded-xl border p-3 transition-colors ${
                            selected ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-300' : 'border-blue-100 bg-white hover:border-blue-300'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="font-semibold text-gray-900">{catalogPlan.publicName}</div>
                              <div className="text-xs text-gray-500 mt-1">
                                {catalogPlan.entitlements.pointsLimit == null
                                  ? 'Pontos sob consulta'
                                  : `${catalogPlan.entitlements.pointsLimit.toLocaleString('pt-BR')} pontos`}
                                {' • '}
                                {catalogPlan.entitlements.usersLimit == null
                                  ? 'usuários sob consulta'
                                  : `${catalogPlan.entitlements.usersLimit} usuários`}
                                {' • '}
                                {catalogPlan.entitlements.maxOwnersPerMediaPoint == null
                                  ? 'proprietários sob consulta'
                                  : `${catalogPlan.entitlements.maxOwnersPerMediaPoint} proprietário(s)/ponto`}
                              </div>
                            </div>
                            <Badge variant="outline">{catalogPlan.code}</Badge>
                          </div>
                          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                            <div className="rounded-lg bg-gray-50 p-2">
                              <div className="text-gray-500">Mensal</div>
                              <div className="font-semibold text-gray-900 mt-1">
                                {monthly ? formatCatalogMoney(monthly.amount, monthly.currency) : 'Sob consulta'}
                              </div>
                            </div>
                            <div className="rounded-lg bg-gray-50 p-2">
                              <div className="text-gray-500">Anual</div>
                              <div className="font-semibold text-gray-900 mt-1">
                                {annual ? formatCatalogMoney(annual.amount, annual.currency) : 'Sob consulta'}
                              </div>
                              {annualTerms && (
                                <div className="mt-1 text-[11px] leading-tight text-gray-500">
                                  {annualTerms.monthsAccess} meses pelo valor de {annualTerms.monthsCharged}
                                </div>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="rounded-xl border border-blue-100 bg-white p-3 space-y-3">
                    <div>
                      <div className="text-sm font-medium text-gray-900">Adicionais (opcional)</div>
                      <div className="text-xs text-gray-500">
                        Já entram no primeiro pagamento e nas próximas cobranças. Depois dá para mudar em "Trocar plano".
                      </div>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {ADDON_CODES.map((code) => (
                        <div key={code} className="flex items-center justify-between gap-2 rounded-lg border border-gray-100 p-2">
                          <span className="text-sm">
                            <span className="block text-gray-900">{ADDON_LABELS[code]}</span>
                            <span className="block text-xs text-gray-500">{brl(firstAddonPrice(code))}/mês cada</span>
                          </span>
                          <span className="flex items-center gap-1">
                            <Button type="button" variant="outline" size="sm" disabled={!firstAddons[code]}
                              onClick={() => setFirstAddons((a) => ({ ...a, [code]: Math.max(0, (a[code] || 0) - 1) }))}>−</Button>
                            <span className="w-6 text-center text-sm">{firstAddons[code] || 0}</span>
                            <Button type="button" variant="outline" size="sm" disabled={(firstAddons[code] || 0) >= 20}
                              onClick={() => setFirstAddons((a) => ({ ...a, [code]: Math.min(20, (a[code] || 0) + 1) }))}>+</Button>
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {([
                        ['USERS_5', 'Usuários extras (+5 por pacote)'],
                        ['MARKETPLACE_25', 'Pontos no Marketplace (+25 por pacote)'],
                      ] as const).map(([code, label]) => (
                        <div key={code} className="flex items-center justify-between gap-2 rounded-lg border border-gray-100 p-2">
                          <span className="text-sm">
                            <span className="block text-gray-900">{label}</span>
                            <span className="block text-xs text-gray-500">
                              {brl(Number(selectedOffer?.addonPrices?.[code] ?? 49))}/mês cada
                            </span>
                          </span>
                          <span className="flex items-center gap-1">
                            <Button type="button" variant="outline" size="sm" disabled={!firstAddons[code]}
                              onClick={() => setFirstAddons((a) => ({ ...a, [code]: Math.max(0, (a[code] || 0) - 1) }))}>−</Button>
                            <span className="w-6 text-center text-sm">{firstAddons[code] || 0}</span>
                            <Button type="button" variant="outline" size="sm" disabled={(firstAddons[code] || 0) >= 20}
                              onClick={() => setFirstAddons((a) => ({ ...a, [code]: Math.min(20, (a[code] || 0) + 1) }))}>+</Button>
                          </span>
                        </div>
                      ))}
                    </div>
                    <div>
                      <div className="text-sm text-gray-900">Proprietários extras por ponto</div>
                      <div className="text-xs text-gray-500 mb-2">Somam ao que o plano inclui e continuam se você trocar de plano.</div>
                      <div className="flex flex-wrap gap-2">
                        {[0, 1, 2, 3].map((n) => (
                          <Button key={n} type="button" size="sm" variant={firstAddons.OWNER_EXTRA === n ? 'default' : 'outline'}
                            onClick={() => setFirstAddons((a) => ({ ...a, OWNER_EXTRA: n }))}>
                            {n === 0 ? 'Nenhum' : `+${n} (${brl(OWNER_EXTRA_MONTHLY_TOTAL[n])}/mês)`}
                          </Button>
                        ))}
                      </div>
                    </div>
                    {firstAddonsTotal > 0 && (
                      <div className="text-xs text-gray-600">
                        Adicionais: {brl(firstAddonsTotal)}{selectedOffer?.billingPeriod === 'ANNUAL' ? ' no ano' : ' por mês'}
                      </div>
                    )}
                  </div>

                  <div className="grid gap-3 items-end">
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-blue-100 bg-white p-3 flex-wrap">
                      <div>
                        <div className="text-sm text-gray-500">
                          {selectedCatalogPlan?.publicName || 'Plano'} • {billingPeriodLabel(selectedBillingPeriod)}
                        </div>
                        <div className="font-semibold text-gray-900 mt-1">
                          {selectedOffer
                            ? firstAddonsTotal > 0
                              ? `${brl(firstCheckoutTotal)} (plano + adicionais)`
                              : formatCatalogMoney(selectedOffer.amount, selectedOffer.currency)
                            : 'Oferta sob consulta'}
                        </div>
                        {selectedBillingPeriod === 'ANNUAL' && selectedOffer && (
                          <div className="mt-1 text-xs text-gray-500">
                            {selectedAnnualTerms
                              ? `${selectedAnnualTerms.monthsAccess} meses pelo valor de ${selectedAnnualTerms.monthsCharged} mensalidades • economia efetiva de ${formatCatalogPercentage(selectedAnnualTerms.effectiveDiscountPercent)} • cobrança integral à vista`
                              : `${selectedOffer.billingCycleMonths} meses de acesso • condições anuais na página de pagamento`}
                          </div>
                        )}
                      </div>
                      <Button
                        onClick={handleCheckout}
                        disabled={!selectedOffer || checkoutLoading != null}
                      >
                        {checkoutLoading ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Abrindo checkout...
                          </>
                        ) : (
                          <>
                            <ExternalLink className="w-4 h-4 mr-2" />
                            Ir para o pagamento
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </>
              )}

              {testOffers.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 space-y-2">
                  <div className="text-sm font-semibold text-amber-900">Planos de teste (só para validação)</div>
                  <div className="text-xs text-amber-800">
                    Valores reduzidos, liberados só para esta empresa, para validar o pagamento real e a troca de plano.
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {testOffers.map((offer) => (
                      <Button
                        key={offer.code}
                        variant="outline"
                        size="sm"
                        disabled={checkoutLoading != null}
                        onClick={() => void openCheckoutForOffer(offer.code)}
                      >
                        {checkoutLoading === offer.code ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                        {offer.planName} {offer.billingPeriod === 'ANNUAL' ? 'anual' : 'mensal'} • {brl(offer.amount)}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
          )}
            </div>
          )}

          {planTab === 'DOOH' && showDooh && (
            <div id="assinatura-dooh" className="space-y-4">
            <div className="rounded-lg border border-purple-100 bg-purple-50/60 px-3 py-2 text-sm text-purple-950">
              {doohAccess?.granted && doohAccess.accessMode === 'FULL'
                ? `DOOH liberado${doohAccess.reason === 'TRIAL_ACTIVE' ? ' no teste grátis' : ''}${doohScreensLimit ? `: até ${doohScreensLimit} telas` : ''}.`
                : doohAccess?.granted
                  ? 'Seu DOOH está só para consulta (teste encerrado ou pagamento pendente). Assine um pacote para voltar a usar.'
                  : needDooh
                    ? 'Para usar as telas digitais, escolha um pacote DOOH ou o Completo (OOH + DOOH com desconto).'
                    : 'Você ainda não tem o DOOH. Ele é uma assinatura separada do OOH: contrate só o pacote de telas que precisar.'}
              {oohAccess && !oohAccess.granted
                ? ' Sua conta está só com o DOOH; para usar pontos de mídia fixa (OOH), contrate um plano na opção Mídia fixa (OOH).'
                : ''}
            </div>
            <DoohPackages
              plans={pricingCatalog?.doohPlans ?? []}
              billingPeriod={selectedBillingPeriod}
              compact
              title="Pacotes por número de telas"
              subtitle={
                chosenDoohPlanCode
                  ? 'O pacote que você escolheu no cadastro está marcado. O pagamento é na página segura do parceiro.'
                  : 'O pagamento é na página segura do parceiro. Para trocar um pacote já pago, fale com o suporte.'
              }
              selectedCode={chosenDoohPlanCode || null}
              actionLabel="Assinar este pacote"
              busyCode={checkoutLoading}
              disabled={checkoutLoading != null || (doohAccess?.reason === 'ACTIVE_SUBSCRIPTION')}
              onAction={(plan) => {
                const offer = getCatalogOffer(plan, selectedBillingPeriod) ?? getCatalogOffer(plan, 'MONTHLY');
                if (!offer) {
                  toast.error('Este pacote ainda não tem pagamento disponível.');
                  return;
                }
                void openCheckoutForOffer(offer.code);
              }}
            />
            </div>
          )}

          {planTab === 'COMPLETO' && showBundle && (
            <div id="assinatura-completo" className="space-y-3">
            <div className="rounded-lg border border-blue-100 bg-blue-50/60 px-3 py-2 text-sm text-blue-950">
              Mídia fixa e telas digitais numa assinatura só, cerca de 15% mais barata que os dois separados.
              {' Se você já paga um plano OOH, use "Trocar plano" na opção Mídia fixa (OOH) para pagar só a diferença.'}
            </div>
            <DoohPackages
              plans={pricingCatalog?.bundlePlans ?? []}
              billingPeriod={selectedBillingPeriod}
              compact
              bundle
              title="Planos Completo (OOH + DOOH)"
              subtitle="O pagamento é na página segura do parceiro."
              selectedCode={chosenSignupPlanCode.startsWith('COMPLETO_') ? chosenSignupPlanCode : null}
              actionLabel="Assinar este plano"
              busyCode={checkoutLoading}
              disabled={checkoutLoading != null}
              onAction={(plan) => {
                      const offer = getCatalogOffer(plan, selectedBillingPeriod) ?? getCatalogOffer(plan, 'MONTHLY');
                      if (!offer) {
                        toast.error('Este plano ainda não tem pagamento disponível.');
                        return;
                      }
                      void openCheckoutForOffer(offer.code);
                    }}
            />
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Uso do plano</CardTitle>
          <div className="text-sm text-gray-500">Quanto da sua conta já está em uso neste mês.</div>
        </CardHeader>
        <CardContent className="space-y-4">
          <Card className="border-gray-200">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Info className="w-4 h-4 text-gray-500" />
                  <span className="text-sm font-medium">Uso de pontos (limite atual da conta)</span>
                </div>
                <span className="text-sm text-gray-600">{pointsUsed} / {pointsLimitLabel}</span>
              </div>
              {currentPointsLimit != null && <Progress value={usagePercentage} />}
            </CardContent>
          </Card>

          <AutomationQuotaCard />

          <Card className={(blockReason === 'STORAGE_EXCEEDED' || blockReason === 'TRAFFIC_EXCEEDED') ? 'border-red-200 bg-red-50' : 'border-gray-200'}>
            <CardContent className="p-4 space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <HardDrive className="w-4 h-4 text-gray-600" />
                  <span className="text-sm font-medium">Mídia (Storage + Tráfego)</span>
                </div>
                <Button variant="outline" size="sm" onClick={refreshEntitlements}>Atualizar</Button>
              </div>

              {!entitlements ? (
                <div className="text-sm text-gray-600">Não foi possível carregar os limites de mídia. Clique em <b>Atualizar</b>.</div>
              ) : (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <HardDrive className="w-4 h-4 text-gray-500" />
                        <span className="text-sm font-medium">Armazenamento</span>
                      </div>
                      <span className="text-sm text-gray-600">
                        {formatBytes(mediaSummary?.storageUsedBytes ?? 0)} / {entitlements.limits.totalStorageGb} GB
                      </span>
                    </div>
                    <Progress value={storagePct} />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Wifi className="w-4 h-4 text-gray-500" />
                        <span className="text-sm font-medium">Tráfego mensal</span>
                      </div>
                      <span className="text-sm text-gray-600">
                        {formatBytes(mediaSummary?.trafficUsedBytes ?? 0)} / {entitlements.limits.totalTrafficGbPerMonth} GB
                        {monthLabel ? ` • ${monthLabel}` : ''}
                      </span>
                    </div>
                    <Progress value={trafficPct} />
                  </div>

                  <div className="rounded-lg border border-gray-200 bg-white p-3 space-y-2">
                    <div className="text-sm font-medium">Limites por arquivo (seu plano)</div>
                    <div className="text-xs text-gray-600 grid grid-cols-1 md:grid-cols-3 gap-2">
                      <div><b>Vídeo:</b> até {entitlements.limits.file.maxVideoMb}MB e {entitlements.limits.file.maxVideoSeconds}s</div>
                      <div><b>Imagem:</b> até {entitlements.limits.file.maxImageMb}MB</div>
                      <div><b>PDF:</b> até {entitlements.limits.file.maxPdfMb}MB</div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-sm font-medium">Adicionais ativos</div>
                    <div className="flex flex-wrap gap-2">
                      {MEDIA_ADDONS.map((addon) => {
                        const quantity = addonCount(entitlements.addons, addon.code);
                        if (!quantity) return null;
                        return (
                          <div key={addon.code} className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-medium text-indigo-800">
                            {addon.title} ×{quantity}
                          </div>
                        );
                      })}
                      {(!entitlements.addons || entitlements.addons.length === 0) && (
                        <span className="text-xs text-gray-500">Nenhum adicional ativo.</span>
                      )}
                    </div>
                    <div className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-xs text-blue-900">
                      {planChange?.canChange
                        ? 'Para comprar ou tirar armazenamento extra, use "Trocar plano, armazenamento ou proprietários por ponto" acima.'
                        : 'Para comprar armazenamento extra, escolha os adicionais junto com o plano em "Alterar ou contratar plano" acima.'}
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </CardContent>
      </Card>

      <Card id="pagamento-faturas">
        <CardHeader>
          <CardTitle>Pagamento e faturas</CardTitle>
          <div className="text-sm text-gray-500">Resumo da cobrança, faturas e os dados usados para emitir a cobrança.</div>
        </CardHeader>
        <CardContent className="space-y-4">
          <Card className="border-gray-200">
            <CardHeader><CardTitle className="text-base">Resumo mensal da cobrança</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-2 text-sm">
                <div className="flex items-center justify-between"><span>Plano</span><span>{formatCurrency(normalizedPlanMonthlyPrice)}</span></div>
                <div className="flex items-center justify-between"><span>Multi-proprietários</span><span>{formatCurrency(normalizedMultiOwnerPrice)}</span></div>
                <div className="flex items-center justify-between"><span>Mídia extra</span><span>{formatCurrency(addonMonthlyTotal)}</span></div>
                <div className="border-t pt-2 flex items-center justify-between font-semibold text-base"><span>Total mensal</span><span>{formatCurrency(totalMonthlyEstimate)}</span></div>
              </div>

              {!!billingSummary?.invoices?.length && (
                <div className="pt-3 border-t border-gray-100 space-y-2">
                  <div className="text-sm font-medium">Faturas registradas</div>
                  <div className="space-y-2">
                    {billingSummary.invoices.slice(0, 4).map((invoice) => (
                      <div key={invoice.id} className="flex items-center justify-between rounded-lg border border-gray-200 px-3 py-2 text-sm">
                        <span>{String(invoice.competenceMonth).padStart(2, '0')}/{invoice.competenceYear}</span>
                        <span>{formatCurrency(invoice.amount)}</span>
                        <Badge variant="outline">{invoice.status}</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-gray-200">
            <CardHeader>
              <CardTitle className="text-base">Dados financeiros</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-gray-300 bg-gray-50 p-4">
                <div>
                  <div className="text-sm font-medium text-gray-900">Gateway de cobrança</div>
                  <div className="text-sm text-gray-600 mt-1">{gatewayStatusLabel}</div>
                  <div className="text-xs text-gray-500 mt-2">
                    {gatewayProvider === 'ASAAS' ? 'Cobrança pelo Asaas.' : gatewayProvider === 'CAKTO' ? 'Cobrança pela Cakto.' : 'Definido após o primeiro pagamento.'}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={billingMethodStatusVariant(billingSummary?.billingProfile?.paymentMethodStatus)}>
                    {billingSummary?.billingProfile?.autoChargeReady ? 'Recorrência ativa' : 'Checkout pendente'}
                  </Badge>
                  <Button type="button" variant="outline" size="sm" onClick={handleRefreshBillingStatus} disabled={isRefreshingBillingStatus}>
                    {isRefreshingBillingStatus ? (
                      <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Atualizando...</>
                    ) : (
                      'Atualizar status'
                    )}
                  </Button>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <div className="text-sm font-medium mb-2">Responsável financeiro</div>
                  <input type="text" value={billingForm.contactName || ''} onChange={(event) => handleBillingField('contactName', event.target.value)} className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-600" />
                </div>
                <div>
                  <div className="text-sm font-medium mb-2">Nome / razão social para cobrança</div>
                  <input type="text" value={billingForm.legalName || ''} onChange={(event) => handleBillingField('legalName', event.target.value)} className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-600" />
                </div>
                <div>
                  <div className="text-sm font-medium mb-2">E-mail financeiro</div>
                  <input type="email" value={billingForm.email || ''} onChange={(event) => handleBillingField('email', event.target.value)} className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-600" />
                </div>
                <div>
                  <div className="text-sm font-medium mb-2">Telefone</div>
                  <input type="text" value={billingForm.phone || ''} onChange={(event) => handleBillingField('phone', event.target.value)} className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-600" />
                </div>
                <div>
                  <div className="text-sm font-medium mb-2">CPF/CNPJ</div>
                  <input type="text" value={billingForm.document || ''} onChange={(event) => handleBillingField('document', onlyDigitsValue(event.target.value))} className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-600" />
                </div>
                <div>
                  <div className="text-sm font-medium mb-2">Preferência de pagamento</div>
                  <Select value={String(billingForm.preferredMethod || 'CARTAO')} onValueChange={(value: string) => handleBillingField('preferredMethod', value)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="CARTAO">Cartão</SelectItem>
                      <SelectItem value="PIX">Pix</SelectItem>
                      <SelectItem value="BOLETO">Boleto</SelectItem>
                    </SelectContent>
                  </Select>
                  <div className="text-xs text-gray-500 mt-1">É apenas uma preferência cadastral. O meio usado é escolhido na página de pagamento.</div>
                </div>
                <div>
                  <div className="text-sm font-medium mb-2">CEP</div>
                  <input type="text" value={billingForm.addressZipcode || ''} onChange={(event) => handleBillingField('addressZipcode', onlyDigitsValue(event.target.value))} className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-600" />
                </div>
                <div>
                  <div className="text-sm font-medium mb-2">Logradouro</div>
                  <input type="text" value={billingForm.addressStreet || ''} onChange={(event) => handleBillingField('addressStreet', event.target.value)} className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-600" />
                </div>
                <div>
                  <div className="text-sm font-medium mb-2">Número</div>
                  <input type="text" value={billingForm.addressNumber || ''} onChange={(event) => handleBillingField('addressNumber', event.target.value)} className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-600" />
                </div>
                <div>
                  <div className="text-sm font-medium mb-2">Complemento</div>
                  <input type="text" value={billingForm.addressComplement || ''} onChange={(event) => handleBillingField('addressComplement', event.target.value)} className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-600" />
                </div>
                <div>
                  <div className="text-sm font-medium mb-2">Bairro</div>
                  <input type="text" value={billingForm.addressDistrict || ''} onChange={(event) => handleBillingField('addressDistrict', event.target.value)} className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-600" />
                </div>
                <div>
                  <div className="text-sm font-medium mb-2">Cidade</div>
                  <input type="text" value={billingForm.addressCity || ''} onChange={(event) => handleBillingField('addressCity', event.target.value)} className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-600" />
                </div>
                <div>
                  <div className="text-sm font-medium mb-2">Estado/UF</div>
                  <input type="text" value={billingForm.addressState || ''} onChange={(event) => handleBillingField('addressState', event.target.value.toUpperCase())} className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-600" />
                </div>
                <div>
                  <div className="text-sm font-medium mb-2">País</div>
                  <input type="text" value={billingForm.addressCountry || ''} onChange={(event) => handleBillingField('addressCountry', event.target.value)} className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-600" />
                </div>
              </div>

              <div className="flex justify-end">
                <Button onClick={handleSaveBilling} disabled={isSavingBilling}>
                  {isSavingBilling ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Salvando...</> : 'Salvar dados financeiros'}
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="border-emerald-200 bg-emerald-50/50">
            <CardContent className="p-4 text-sm text-emerald-900 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 mt-0.5 shrink-0" />
              <div>
                <b>Pagamento em página segura do parceiro.</b> O OneMedia não recebe número, validade ou CVV do cartão.
                <div className="text-xs mt-1 text-emerald-800">O plano é ativado assim que o pagamento é confirmado. No Pix isso leva poucos minutos; no boleto, até 3 dias úteis.</div>
              </div>
            </CardContent>
          </Card>
        </CardContent>
      </Card>
    </div>
  );
}
