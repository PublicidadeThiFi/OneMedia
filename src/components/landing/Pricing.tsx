import { HelpCircle } from 'lucide-react';
import { useState } from 'react';
import { useNavigation } from '../../contexts/NavigationContext';
import { usePublicPricingCatalog } from '../../hooks/usePublicPricingCatalog';
import { PlanCard, PlanGrid, type PlanKind } from '../pricing/PlanCard';
import { getCatalogMonthlyTrialDays } from '../../lib/publicPricingCatalog';
import type { PricingCatalogBillingPeriod, PublicPricingCatalogPlan } from '../../types/pricingCatalog';

export function Pricing({ variant = 'full' }: { variant?: 'full' | 'home' } = {}) {
  const navigate = useNavigation();
  const { plans, doohPlans, bundlePlans, loading, error, refetch } = usePublicPricingCatalog();
  const [billingPeriod, setBillingPeriod] = useState<PricingCatalogBillingPeriod>('MONTHLY');
  const monthlyTrialDays = getCatalogMonthlyTrialDays(plans);
  const [showAddonTooltip, setShowAddonTooltip] = useState(false);
  const [homeKind, setHomeKind] = useState<PlanKind>('BUNDLE');
  const sections: Array<{ kind: PlanKind; title: string; subtitle: string; plans: PublicPricingCatalogPlan[] }> = [
    { kind: 'OOH', title: 'Mídia fixa (OOH)', subtitle: 'Outdoors, painéis, empenas e pontos fixos.', plans },
    { kind: 'DOOH', title: 'Telas digitais (DOOH)', subtitle: 'Pacotes por número de telas, com player, playlists e programação.', plans: doohPlans },
    { kind: 'BUNDLE', title: 'Completo (OOH + DOOH)', subtitle: 'Os dois numa assinatura só, cerca de 15% mais barata que contratar separados.', plans: bundlePlans },
  ];

  const signupUrl = (plan: PublicPricingCatalogPlan, kind: PlanKind) =>
    kind === 'DOOH'
      ? `/cadastro?products=DOOH&doohPlanCode=${encodeURIComponent(plan.code)}&billingPeriod=${billingPeriod}`
      : kind === 'BUNDLE'
        ? `/cadastro?products=OOH,DOOH&planCode=${encodeURIComponent(plan.code.replace(/^COMPLETO_/, ''))}&billingPeriod=${billingPeriod}`
        : `/cadastro?planCode=${encodeURIComponent(plan.code)}&billingPeriod=${billingPeriod}`;

  if (variant === 'home') {
    const homeSection = sections.find((section) => section.kind === homeKind && section.plans.length > 0)
      ?? sections.find((section) => section.plans.length > 0);
    const kindLabels: Record<PlanKind, string> = {
      OOH: 'Mídia fixa (OOH)',
      DOOH: 'Telas (DOOH)',
      BUNDLE: 'Completo · 15% off',
    };
    return (
      <section id="planos" className="hv-sec hv-plans landing-anchor">
        <div className="hv-w">
          <div className="hv-center">
            <p className="hv-eyebrow">Preços</p>
            <h2 className="hv-h2">Planos que crescem com você</h2>
            <p className="hv-lead">
              {monthlyTrialDays
                ? `${monthlyTrialDays} dias grátis no plano mensal. Escolha o que você opera:`
                : 'Escolha o que você opera:'}
            </p>
          </div>
          <div className="hv-plans-controls">
            {homeSection ? (
            <div className="hv-seg" role="tablist" aria-label="Tipo de plano">
              {sections.filter((section) => section.plans.length > 0).map((section) => (
                <button
                  key={section.kind}
                  type="button"
                  role="tab"
                  aria-selected={homeSection?.kind === section.kind}
                  className={homeSection?.kind === section.kind ? 'hv-seg--on' : ''}
                  onClick={() => setHomeKind(section.kind)}
                >
                  {kindLabels[section.kind]}
                </button>
              ))}
            </div>
            ) : null}
            <div className="hv-seg hv-seg--small" aria-label="Período de cobrança">
              {(['MONTHLY', 'ANNUAL'] as PricingCatalogBillingPeriod[]).map((period) => (
                <button
                  key={period}
                  type="button"
                  className={billingPeriod === period ? 'hv-seg--on' : ''}
                  onClick={() => setBillingPeriod(period)}
                >
                  {period === 'MONTHLY' ? 'Mensal' : 'Anual (2 meses grátis)'}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="grid gap-5 md:grid-cols-3">
              {[0, 1, 2].map((item) => (
                <div key={item} className="h-[420px] animate-pulse rounded-2xl border border-gray-200 bg-white" />
              ))}
            </div>
          ) : error || !homeSection ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 px-6 py-8 text-center">
              <p className="font-semibold text-amber-950">Não foi possível carregar os planos agora.</p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => void refetch().catch(() => undefined)}
                  className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  Tentar novamente
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/planos')}
                  className="rounded-xl border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Ver página de preços
                </button>
              </div>
            </div>
          ) : (
            <div style={{ textAlign: 'left' }}>
              <p className="mb-4 text-sm text-gray-500" style={{ textAlign: 'center' }}>{homeSection.subtitle}</p>
              <PlanGrid>
                {homeSection.plans.map((plan) => (
                  <PlanCard
                    key={plan.code}
                    plan={plan}
                    kind={homeSection.kind}
                    billingPeriod={billingPeriod}
                    actionLabel="Começar grátis"
                    onAction={(p) => navigate(signupUrl(p, homeSection.kind))}
                  />
                ))}
              </PlanGrid>
            </div>
          )}

          <p className="hv-plans-foot">
            Precisa de mais telas, pontos ou usuários? Há adicionais avulsos.{' '}
            <button type="button" className="hv-link" style={{ marginTop: 0, display: 'inline-flex' }} onClick={() => navigate('/planos')}>
              Comparar todos os planos →
            </button>
          </p>
        </div>
      </section>
    );
  }

  return (
    <section id="planos" className="py-20 bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-8">
          <p className="text-sm font-semibold uppercase tracking-widest text-blue-600 mb-2">Teste grátis</p>
          <h2 className="text-4xl font-semibold text-gray-900 mb-3">
            {monthlyTrialDays ? `Planos com ${monthlyTrialDays} dias de teste na oferta mensal` : 'Planos para cada fase da operação'}
          </h2>
          <p className="text-base text-gray-500 max-w-xl mx-auto">
            Contrate só a mídia fixa (OOH), só as telas digitais (DOOH) ou o Completo, com os dois juntos e cerca de 15% de desconto.
            O teste grátis usa os limites do plano de entrada e não inclui o Guaxi no WhatsApp.
          </p>
        </div>

        <div className="flex justify-center mb-8">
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
          <div className="grid gap-5 md:grid-cols-3">
            {[0, 1, 2].map((item) => (
              <div key={item} className="h-[460px] animate-pulse rounded-2xl border border-gray-200 bg-white" />
            ))}
          </div>
        ) : error || plans.length === 0 ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 px-6 py-8 text-center">
            <p className="font-semibold text-amber-950">Não foi possível carregar os preços atualizados.</p>
            <p className="mt-2 text-sm text-amber-800">
              Não foi possível carregar os planos agora. Tente de novo em instantes.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => void refetch().catch(() => undefined)}
                className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Tentar novamente
              </button>
              <button
                type="button"
                onClick={() => navigate('/contato')}
                className="rounded-xl border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
              >
                Falar com vendas
              </button>
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 40 }}>
            {sections.map((section) =>
              section.plans.length === 0 ? null : (
                <div key={section.kind}>
                  <h3 className="text-lg font-bold text-gray-900">{section.title}</h3>
                  <p className="mb-4 text-sm text-gray-500">{section.subtitle}</p>
                  <PlanGrid>
                    {section.plans.map((plan) => (
                      <PlanCard
                        key={plan.code}
                        plan={plan}
                        kind={section.kind}
                        billingPeriod={billingPeriod}
                        actionLabel="Começar grátis"
                        onAction={(p) => navigate(signupUrl(p, section.kind))}
                      />
                    ))}
                  </PlanGrid>
                </div>
              ),
            )}
          </div>
        )}

        <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm mt-2">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1">
              <h3 className="text-base font-bold text-gray-900 mb-1">Mais de um dono por ponto</h3>
              <p className="text-xs text-gray-500 mb-4">Divida um ponto entre sócios ou parceiros: até 2 proprietários por ponto no Pro e até 4 no Scale. Precisa de mais? Adicione proprietários extras em Plano e pagamento.</p>
            </div>
            <div className="relative">
              <button
                onMouseEnter={() => setShowAddonTooltip(true)}
                onMouseLeave={() => setShowAddonTooltip(false)}
                onClick={() => setShowAddonTooltip(!showAddonTooltip)}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <HelpCircle className="w-5 h-5 text-gray-400" />
              </button>
              {showAddonTooltip && (
                <div className="absolute right-0 top-10 w-72 bg-white rounded-xl shadow-xl p-4 border border-gray-200 z-10 text-xs text-gray-600">
                  <p className="font-semibold text-gray-900 mb-1">Como funciona</p>
                  Cada proprietário fica registrado no ponto e aparece nas propostas e contratos daquele ponto.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
