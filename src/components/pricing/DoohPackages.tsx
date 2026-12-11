import { CheckCircle2, MonitorPlay, Star } from 'lucide-react';
import type { PricingCatalogBillingPeriod, PublicPricingCatalogPlan } from '../../types/pricingCatalog';
import { formatCatalogLimit, formatCatalogMoney, getCatalogOffer } from '../../lib/publicPricingCatalog';

type Props = {
  plans: PublicPricingCatalogPlan[];
  billingPeriod: PricingCatalogBillingPeriod;
  /** Texto do botão de cada pacote; sem ação, o cartão só informa. */
  actionLabel?: string;
  onAction?: (plan: PublicPricingCatalogPlan) => void;
  /** Pacote marcado (cadastro ou assinatura). */
  selectedCode?: string | null;
  busyCode?: string | null;
  disabled?: boolean;
  compact?: boolean;
  title?: string;
  subtitle?: string;
  /** Lista de recursos no cartão (padrão: recursos do DOOH). */
  features?: string[];
  /** Plano Completo: mostra os limites do OOH junto com as telas. */
  bundle?: boolean;
};

const DOOH_FEATURES = [
  'Telas digitais com player próprio',
  'Biblioteca de mídias e playlists',
  'Programação por horário',
  'Relatórios de exibição',
];

/** Pacotes DOOH por número de telas: assinatura separada do OOH. */
export function DoohPackages({
  plans,
  billingPeriod,
  actionLabel,
  onAction,
  selectedCode,
  busyCode,
  disabled,
  compact,
  title = 'DOOH: telas digitais',
  subtitle = 'Assinatura separada do OOH. Você pode contratar só o OOH, só o DOOH ou os dois. Cada pacote libera um número de telas.',
  features = DOOH_FEATURES,
  bundle = false,
}: Props) {
  if (plans.length === 0) return null;
  return (
    <div className="dooh-packages">
      <div className="mb-4 flex items-start gap-3">
        <div className="rounded-xl bg-purple-50 p-2 text-purple-600">
          <MonitorPlay className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-lg font-bold text-gray-900">{title}</h3>
          <p className="text-sm text-gray-500">{subtitle}</p>
        </div>
      </div>
      <div className="dooh-packages-grid">
        {plans.map((plan) => {
          const offer = getCatalogOffer(plan, billingPeriod) ?? getCatalogOffer(plan, 'MONTHLY');
          const monthly =
            offer && offer.billingCycleMonths > 0
              ? Number(offer.amount) / (offer.payment?.monthsAccess || offer.billingCycleMonths)
              : null;
          const selected = selectedCode === plan.code;
          // Mesmo destaque do Pro nos planos OOH e Completo.
          const featured = /(^|_)PRO$/.test(String(plan.code || '').toUpperCase());
          return (
            <div
              key={plan.code}
              className="flex flex-col gap-3 rounded-2xl border bg-white p-5 shadow-sm"
              style={
                selected
                  ? { borderColor: '#9333ea', boxShadow: '0 0 0 3px #e9d5ff' }
                  : featured
                    ? { borderColor: '#c4b5fd', borderWidth: 2 }
                    : { borderColor: '#e5e7eb' }
              }
            >
              {featured && (
                <div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-blue-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                    <Star className="h-2.5 w-2.5" />Destaque
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-base font-bold text-gray-900">{plan.publicName}</h4>
                <span className="rounded-full bg-purple-50 px-2 py-0.5 text-xs font-semibold text-purple-700">
                  {formatCatalogLimit(plan.entitlements.screensLimit ?? null)} telas
                </span>
              </div>
              {offer ? (
                <div>
                  <p className="text-2xl font-bold text-gray-900">
                    {formatCatalogMoney(offer.amount, offer.currency)}
                    <span className="text-sm font-medium text-gray-500">
                      {offer.billingPeriod === 'MONTHLY' ? ' /mês' : ' /ano'}
                    </span>
                  </p>
                  {offer.billingPeriod === 'ANNUAL' && monthly ? (
                    <p className="text-xs text-gray-500">Equivale a {formatCatalogMoney(monthly)} por mês</p>
                  ) : null}
                </div>
              ) : (
                <p className="text-sm text-gray-500">Sob consulta</p>
              )}
              {!compact && (
                <ul className="space-y-1.5 text-xs text-gray-600">
                  <li className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0 text-green-500" />
                    Até {formatCatalogLimit(plan.entitlements.screensLimit ?? null)} telas ativas
                  </li>
                  {bundle && (
                    <>
                      <li className="flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0 text-green-500" />
                        {formatCatalogLimit(plan.entitlements.pointsLimit)} pontos OOH •{' '}
                        {formatCatalogLimit(plan.entitlements.usersLimit)} usuários
                      </li>
                      {plan.entitlements.marketplacePoints !== undefined && (
                        <li className="flex items-center gap-1.5">
                          <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0 text-green-500" />
                          {plan.entitlements.marketplacePoints === 0
                            ? 'Marketplace: contrate à parte'
                            : plan.entitlements.marketplacePoints === null
                              ? 'Marketplace sem limite'
                              : `Marketplace: ${plan.entitlements.marketplacePoints} pontos ativos`}
                        </li>
                      )}
                    </>
                  )}
                  {!bundle && typeof plan.entitlements.marketplacePoints === 'number' && plan.entitlements.marketplacePoints > 0 && (
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0 text-green-500" />
                      Marketplace: {plan.entitlements.marketplacePoints} pontos ativos
                    </li>
                  )}
                  {features.map((item) => (
                    <li key={item} className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0 text-green-500" />
                      {item}
                    </li>
                  ))}
                </ul>
              )}
              {onAction && actionLabel ? (
                <button
                  type="button"
                  disabled={disabled || busyCode === plan.code}
                  onClick={() => onAction(plan)}
                  className="mt-auto w-full rounded-xl border py-2.5 text-sm font-semibold transition-colors disabled:opacity-60"
                  style={
                    selected
                      ? { background: '#9333ea', borderColor: '#9333ea', color: '#fff' }
                      : { borderColor: '#9333ea', color: '#7e22ce' }
                  }
                >
                  {busyCode === plan.code ? 'Aguarde...' : selected ? 'Selecionado' : actionLabel}
                </button>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
