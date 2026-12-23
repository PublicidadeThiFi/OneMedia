import { useEffect, useMemo, useState } from 'react';
import { SignupPlanStep } from '../../types/signup';
import { usePublicPricingCatalog } from '../../hooks/usePublicPricingCatalog';
import { PlanCard, PlanGrid } from '../pricing/PlanCard';
import { getCatalogOffer, marketplaceIncludedLabel } from '../../lib/publicPricingCatalog';
import type { PricingCatalogBillingPeriod, PublicPricingCatalogPlan } from '../../types/pricingCatalog';

type Step1PlanProps = {
  data: SignupPlanStep;
  onChange: (data: SignupPlanStep) => void;
  onNext: () => void;
  error: string | null;
};

export function Step1Plan({ data, onChange, onNext, error }: Step1PlanProps) {
  const { plans, doohPlans, bundlePlans, loading, error: catalogError, refetch } = usePublicPricingCatalog();
  const products = data.products?.length ? data.products : (['OOH'] as Array<'OOH' | 'DOOH'>);
  const wantsOoh = products.includes('OOH');
  const wantsDooh = products.includes('DOOH');
  // OOH + DOOH = plano Completo do mesmo nível (uma assinatura, com desconto).
  const wantsBundle = wantsOoh && wantsDooh;
  const toggleProduct = (product: 'OOH' | 'DOOH') => {
    const next = products.includes(product) ? products.filter((p) => p !== product) : [...products, product];
    if (next.length === 0) return; // pelo menos um
    onChange({
      ...data,
      products: (['OOH', 'DOOH'] as const).filter((p) => next.includes(p)),
      selectedDoohPlanCode:
        next.includes('DOOH') ? data.selectedDoohPlanCode || doohPlans[0]?.code || null : null,
    });
  };
  const [billingPeriod, setBillingPeriod] = useState<PricingCatalogBillingPeriod>(
    data.selectedBillingPeriod || 'MONTHLY',
  );

  const selectedPlan = useMemo(
    () => plans.find((plan) => plan.code === data.selectedPlanCode) ?? null,
    [data.selectedPlanCode, plans],
  );

  useEffect(() => {
    if (!selectedPlan) return;
    const offer = getCatalogOffer(selectedPlan, billingPeriod);

    onChange({
      ...data,
      selectedBillingPeriod: billingPeriod,
      selectedOfferCode: offer?.code ?? null,
    });
    // Keep selection synchronized when the user switches monthly/annual.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [billingPeriod, selectedPlan?.code]);

  const selectPlan = (plan: PublicPricingCatalogPlan) => {
    const offer = getCatalogOffer(plan, billingPeriod);
    if (!offer) return;

    onChange({
      ...data,
      estimatedPoints: plan.entitlements.pointsLimit,
      selectedPlanCode: plan.code,
      selectedOfferCode: offer.code,
      selectedBillingPeriod: billingPeriod,
    });
  };

  return (
    <div>
      <div className="text-center mb-8">
        <h2 className="text-3xl font-semibold text-gray-900 mb-3">Escolha seu plano em 3 passos</h2>
        <p className="text-gray-600">Escolha o plano que combina com a sua operação. Você pode trocar depois.</p>
      </div>

      {doohPlans.length > 0 && (
        <div className="mb-6">
          <p className="mb-2 text-center text-sm font-semibold text-gray-700">O que você quer usar? (pode escolher os dois)</p>
          <div className="signup-products">
            {([
              ['OOH', 'OOH: mídia fixa', 'Outdoor, painéis, empenas e mobiliário urbano.'],
              ['DOOH', 'DOOH: telas digitais', 'Telas com player, playlists e programação.'],
            ] as const).map(([code, label, hint]) => {
              const active = products.includes(code);
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => toggleProduct(code)}
                  aria-pressed={active}
                  className={`rounded-xl border-2 p-4 text-left transition-colors ${
                    active ? 'border-blue-600 bg-blue-50' : 'border-gray-200 bg-white hover:border-blue-300'
                  }`}
                >
                  <span className="block text-sm font-bold text-gray-900">{active ? '☑' : '☐'} {label}</span>
                  <span className="block text-xs text-gray-500">{hint}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex justify-center mb-6">
        <div className="inline-flex rounded-xl border border-gray-200 bg-white p-1 shadow-sm" aria-label="Período de cobrança">
          {(['MONTHLY', 'ANNUAL'] as PricingCatalogBillingPeriod[]).map((period) => (
            <button
              key={period}
              type="button"
              onClick={() => setBillingPeriod(period)}
              className={`rounded-lg px-5 py-2 text-sm font-semibold transition-colors ${
                billingPeriod === period ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              {period === 'MONTHLY' ? 'Mensal' : 'Anual'}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-3 mb-6">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-[420px] animate-pulse rounded-2xl border border-gray-200 bg-white" />
          ))}
        </div>
      ) : catalogError || plans.length === 0 ? (
        <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-6 py-8 text-center">
          <p className="font-semibold text-amber-950">Não foi possível carregar os planos atualizados.</p>
          <p className="mt-2 text-sm text-amber-800">O cadastro fica bloqueado para evitar selecionar um preço ou limite antigo.</p>
          <button
            type="button"
            onClick={() => void refetch().catch(() => undefined)}
            className="mt-4 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Tentar novamente
          </button>
        </div>
      ) : (
        <div className="mb-6">
          <p className="mb-3 text-sm font-semibold text-gray-700">
            {wantsBundle
              ? 'Completo (OOH + DOOH): uma assinatura só, cerca de 15% mais barata que os dois separados.'
              : wantsOoh
                ? 'Mídia fixa (OOH)'
                : 'Telas digitais (DOOH): pacotes por número de telas'}
          </p>
          <PlanGrid>
            {wantsBundle
              ? bundlePlans.map((bundle) => {
                  const base = plans.find((p) => p.code === bundle.code.replace(/^COMPLETO_/, '')) ?? null;
                  const baseOffer = base ? getCatalogOffer(base, billingPeriod) : null;
                  const isSelected =
                    !!base && data.selectedPlanCode === base.code && data.selectedOfferCode === baseOffer?.code;
                  return (
                    <PlanCard
                      key={bundle.code}
                      plan={bundle}
                      kind="BUNDLE"
                      billingPeriod={billingPeriod}
                      selected={isSelected}
                      onSelect={() => base && selectPlan(base)}
                      actionLabel="Selecionar plano"
                      onAction={() => base && selectPlan(base)}
                    />
                  );
                })
              : wantsOoh
                ? plans.map((plan) => {
                    const offer = getCatalogOffer(plan, billingPeriod);
                    const isSelected = data.selectedPlanCode === plan.code && data.selectedOfferCode === offer?.code;
                    return (
                      <PlanCard
                        key={plan.code}
                        plan={plan}
                        kind="OOH"
                        billingPeriod={billingPeriod}
                        selected={isSelected}
                        onSelect={selectPlan}
                        actionLabel="Selecionar plano"
                        onAction={selectPlan}
                      />
                    );
                  })
                : doohPlans.map((plan) => (
                    <PlanCard
                      key={plan.code}
                      plan={plan}
                      kind="DOOH"
                      billingPeriod={billingPeriod}
                      selected={data.selectedDoohPlanCode === plan.code}
                      onSelect={(p) => onChange({ ...data, selectedDoohPlanCode: p.code })}
                      actionLabel="Selecionar pacote"
                      onAction={(p) => onChange({ ...data, selectedDoohPlanCode: p.code })}
                    />
                  ))}
          </PlanGrid>
          {wantsDooh && !wantsOoh && (
            <p className="mt-3 text-xs text-gray-500">
              O teste grátis libera até 5 telas (DOOH Start); o pacote escolhido só é pago ao fim do teste, se você continuar. Quer OOH também? Marque os dois e veja o plano Completo.
            </p>
          )}
          {wantsBundle && (
            <p className="mt-3 text-xs text-gray-500">
              As telas DOOH já vêm no plano e você pode somar telas avulsas depois. {marketplaceIncludedLabel(50)} no Pro e 200 no Scale.
            </p>
          )}
        </div>
      )}

      <div className="mb-4 rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-900">
        <b>Como funciona o teste grátis:</b> você usa o OneMedia de graça por {plans[0]?.offers.find((o) => o.billingPeriod === 'MONTHLY')?.trialDays || 14} dias
        com os limites do plano Start{wantsDooh ? ' (e até 5 telas no DOOH)' : ''}. Não pedimos cartão no cadastro e nada é cobrado automaticamente.
        Avisamos por e-mail 2 dias antes do fim. Para continuar depois do teste, você coloca os dados do cartão (ou paga por Pix ou boleto); sem isso, a conta fica só para consulta.
        Se quiser mais pontos, usuários ou armazenamento antes disso, é só assinar pelo painel.
      </div>

      {error && <p className="text-sm text-red-600 mb-4">{error}</p>}

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onNext}
          disabled={
            (wantsOoh && (!data.selectedPlanCode || !data.selectedOfferCode)) ||
            (wantsDooh && !wantsOoh && !data.selectedDoohPlanCode) ||
            loading ||
            !!catalogError
          }
          className="px-6 py-3 rounded-xl bg-blue-600 text-white font-semibold disabled:opacity-50 disabled:cursor-not-allowed hover:bg-blue-700 transition-colors"
        >
          Continuar
        </button>
      </div>
    </div>
  );
}
