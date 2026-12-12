import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ExternalLink, Loader2, RefreshCw, X } from 'lucide-react';
import { Card, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { PlanCard, PlanGrid } from '../pricing/PlanCard';
import { usePublicPricingCatalog } from '../../hooks/usePublicPricingCatalog';
import type { PricingCatalogBillingPeriod, PublicPricingCatalogPlan } from '../../types/pricingCatalog';
import { openCheckoutTab } from '../../lib/billingCheckout';
import {
  ADDON_CODES,
  ADDON_LABELS,
  DOOH_SCREEN_PACKAGES,
  EXTRA_MAX,
  MARKETPLACE_POINTS_PER_PACK,
  MAX_EXTRA_OWNERS,
  USERS_PER_PACK,
  doohScreensMonthly,
  OWNER_EXTRA_MONTHLY_TOTAL,
  brl,
  cancelPlanChange,
  confirmPlanChange,
  cycleTotal,
  modeLabel,
  normalizeAddons,
  previewPlanChange,
  safeInvoiceUrl,
  sameAddons,
  type Addons,
  type PlanChangeOverview,
  type PlanChangePreview,
} from '../../lib/planChange';

function formatDate(value: string | null | undefined) {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
}

function errorMessage(error: any, fallback: string) {
  const data = error?.response?.data;
  const message = typeof data?.message === 'string' ? data.message : Array.isArray(data?.message) ? data.message[0] : null;
  return message || error?.message || fallback;
}

/**
 * Onda 6: troca de plano e de adicionais para quem já tem assinatura paga.
 * Mostra quanto paga agora (proporcional aos dias que faltam), o que muda e
 * quando, antes de confirmar.
 */
export function PlanChangeCard({
  overview,
  onChanged,
  billingPeriod,
}: {
  overview: PlanChangeOverview;
  onChanged: () => Promise<void> | void;
  /** Período escolhido no topo da aba (Mensal/Anual). */
  billingPeriod?: PricingCatalogBillingPeriod;
}) {
  const current = overview.current!;
  const { plans: catalogOoh, bundlePlans: catalogBundle } = usePublicPricingCatalog();
  const catalogPlanOf = (code: string): PublicPricingCatalogPlan | null =>
    [...catalogOoh, ...catalogBundle].find((plan) => plan.offers.some((o) => o.code === code)) ?? null;
  const [offerCode, setOfferCode] = useState(current.offer.code);
  const [addons, setAddons] = useState<Addons>(normalizeAddons(current.addons));
  const [preview, setPreview] = useState<PlanChangePreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const offer = useMemo(
    () => overview.offers.find((o) => o.code === offerCode) ?? current.offer,
    [overview.offers, offerCode, current.offer],
  );
  const unchanged = offerCode === current.offer.code && sameAddons(addons, normalizeAddons(current.addons));
  const hasTestOffers = overview.offers.some((o) => o.test);

  const groups = useMemo(() => {
    const test = overview.offers.filter((o) => o.test);
    const real = overview.offers.filter((o) => !o.test && !o.hasDooh);
    const bundle = overview.offers.filter((o) => !o.test && o.hasDooh);
    return [
      ...(test.length ? [{ title: 'Planos de teste (só para validação)', offers: test }] : []),
      { title: 'Planos OOH', offers: real },
      ...(bundle.length ? [{ title: 'Completo: OOH + DOOH (mais barato que os dois separados)', offers: bundle }] : []),
    ];
  }, [overview.offers]);

  const runPreview = useCallback(async () => {
    if (unchanged) {
      setPreview(null);
      setPreviewError(null);
      return;
    }
    setPreviewLoading(true);
    setPreviewError(null);
    try {
      setPreview(await previewPlanChange(offerCode, addons));
    } catch (error) {
      setPreview(null);
      setPreviewError(errorMessage(error, 'Não foi possível calcular a troca.'));
    } finally {
      setPreviewLoading(false);
    }
  }, [unchanged, offerCode, addons]);

  useEffect(() => {
    const timer = window.setTimeout(() => void runPreview(), 300);
    return () => window.clearTimeout(timer);
  }, [runPreview]);

  const setAddon = (code: keyof Addons, value: number) =>
    setAddons((prev) => ({
      ...prev,
      [code]: Math.min(
        code === 'OWNER_EXTRA' ? MAX_EXTRA_OWNERS : code in EXTRA_MAX ? EXTRA_MAX[code as keyof typeof EXTRA_MAX] : 20,
        Math.max(0, Math.floor(value) || 0),
      ),
    }));
  // Telas avulsas só existem em plano com DOOH.
  useEffect(() => {
    if (!offer.hasDooh && (addons.DOOH_SCREEN || 0) > 0) setAddons((prev) => ({ ...prev, DOOH_SCREEN: 0 }));
  }, [offer.hasDooh, addons.DOOH_SCREEN]);
  const planOwners = offer.limits.ownersPerPoint ?? 1;
  const planUsers = offer.limits.users;
  const planMarketplace = offer.limits.marketplacePoints;
  const planScreens = offer.limits.screens ?? 0;

  const handleConfirm = async () => {
    if (!preview || preview.problems.length || unchanged) return;
    const charge = preview.proration.mode === 'CHARGE_NOW';
    const tab = charge ? openCheckoutTab() : null;
    setConfirming(true);
    try {
      const change = await confirmPlanChange(offerCode, addons);
      const url = safeInvoiceUrl(change.invoiceUrl);
      if (change.status === 'PENDING_PAYMENT' && url) {
        if (tab && !tab.closed) tab.location.href = url;
        else window.open(url, '_blank', 'noopener');
        toast.success('Pagamento aberto em outra aba. A troca vale assim que o pagamento for confirmado.');
      } else {
        if (tab && !tab.closed) tab.close();
        toast.success(
          change.status === 'SCHEDULED'
            ? `Troca agendada para ${formatDate(change.effectiveAt)}.`
            : 'Troca aplicada.',
        );
      }
      await onChanged();
    } catch (error) {
      if (tab && !tab.closed) tab.close();
      toast.error(errorMessage(error, 'Não foi possível confirmar a troca.'));
    } finally {
      setConfirming(false);
    }
  };

  const handleCancel = async (id: string) => {
    setBusyId(id);
    try {
      await cancelPlanChange(id);
      toast.success('Troca cancelada.');
      await onChanged();
    } catch (error) {
      toast.error(errorMessage(error, 'Não foi possível cancelar.'));
    } finally {
      setBusyId(null);
    }
  };

  const offerName = (code: string) => {
    const o = overview.offers.find((item) => item.code === code);
    if (!o) return code.replace(/_/g, ' ').toLowerCase();
    return `${o.planName} ${o.billingPeriod === 'ANNUAL' ? 'anual' : 'mensal'}${o.test ? ' (teste)' : ''}`;
  };

  const currentAddons = ADDON_CODES.filter((c) => (current.addons?.[c] || 0) > 0);

  return (
    <Card className="border-blue-100 bg-blue-50/40">
      <CardContent className="p-4 space-y-4">
        <div>
          <div className="text-sm font-semibold text-gray-900">Trocar plano ou contratar adicionais</div>
          <div className="text-xs text-gray-500 mt-1">
            Hoje: {current.offer.planName}
            {current.offer.test ? ' (teste)' : ''} • {current.offer.billingPeriod === 'ANNUAL' ? 'anual' : 'mensal'} •{' '}
            {brl(current.cycle.total)} por ciclo • período até {formatDate(current.periodEnd)}
            {currentAddons.length > 0 && ` • adicionais: ${currentAddons.map((c) => `${current.addons[c]}× ${c.replace('MEDIA_', '')}`).join(', ')}`}
            {(current.addons?.OWNER_EXTRA || 0) > 0 && ` • +${current.addons.OWNER_EXTRA} proprietário(s) por ponto`}
            {(current.addons?.USERS_5 || 0) > 0 && ` • +${(current.addons.USERS_5 || 0) * USERS_PER_PACK} usuários`}
            {(current.addons?.MARKETPLACE_25 || 0) > 0 &&
              ` • +${(current.addons.MARKETPLACE_25 || 0) * MARKETPLACE_POINTS_PER_PACK} pontos no Marketplace`}
            {(current.addons?.DOOH_SCREEN || 0) > 0 && ` • +${current.addons.DOOH_SCREEN} telas DOOH`}
          </div>
          <div className="text-xs text-gray-500 mt-1">
            Ao subir, você paga só a diferença dos dias que faltam no período. Ao descer, a troca vale no fim do período já pago.
          </div>
        </div>

        {overview.open.length > 0 && (
          <div className="space-y-2">
            {overview.open.map((change) => {
              const url = safeInvoiceUrl(change.invoiceUrl);
              return (
                <div
                  key={change.id}
                  className="flex items-center justify-between gap-3 flex-wrap rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900"
                >
                  <div>
                    <div className="font-medium">
                      {modeLabel(change.mode, change.status)}: {offerName(change.toOfferCode)}
                    </div>
                    <div className="text-xs">
                      {change.status === 'PENDING_PAYMENT'
                        ? `Valor: ${brl(change.dueNow)}`
                        : `Vale a partir de ${formatDate(change.effectiveAt)} • próxima fatura ${brl(change.targetCycleTotal)}`}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {url && (
                      <Button size="sm" variant="outline" onClick={() => window.open(url, '_blank', 'noopener')}>
                        <ExternalLink className="w-4 h-4 mr-1" /> Pagar
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" disabled={busyId === change.id} onClick={() => handleCancel(change.id)}>
                      {busyId === change.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <X className="w-4 h-4 mr-1" />}
                      Cancelar
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {groups.map((group) => {
          const isTestGroup = group.offers.some((o) => o.test);
          const shown = isTestGroup || !billingPeriod
            ? group.offers
            : group.offers.filter((o) => o.billingPeriod === billingPeriod || o.code === current.offer.code);
          const cards = shown.map((o) => ({ o, plan: isTestGroup ? null : catalogPlanOf(o.code) }));
          if (!isTestGroup && cards.length > 0 && cards.every((c) => c.plan)) {
            const isBundle = group.offers.some((o) => o.hasDooh);
            const salesOnly = (isBundle ? catalogBundle : catalogOoh).filter((plan) => plan.offers.length === 0);
            return (
              <div key={group.title} className="space-y-2">
                <div className="text-xs font-medium text-gray-600">{group.title}</div>
                <PlanGrid>
                  {cards.map(({ o, plan }) => (
                    <PlanCard
                      key={o.code}
                      plan={plan!}
                      kind={isBundle ? 'BUNDLE' : 'OOH'}
                      billingPeriod={o.billingPeriod === 'ANNUAL' ? 'ANNUAL' : 'MONTHLY'}
                      showDescription={false}
                      selected={o.code === offerCode}
                      current={o.code === current.offer.code}
                      onSelect={() => setOfferCode(o.code)}
                      actionLabel="Escolher este"
                      onAction={() => setOfferCode(o.code)}
                    />
                  ))}
                  {salesOnly.map((plan) => (
                    <PlanCard key={plan.code} plan={plan} kind={isBundle ? 'BUNDLE' : 'OOH'} billingPeriod="MONTHLY" showDescription={false} />
                  ))}
                </PlanGrid>
              </div>
            );
          }
          return (
          <div key={group.title} className="space-y-2">
            <div className="text-xs font-medium text-gray-600">{group.title}</div>
            <div className="grid gap-2 md:grid-cols-2">
              {shown.map((o) => {
                const selected = o.code === offerCode;
                const isCurrent = o.code === current.offer.code;
                return (
                  <button
                    key={o.code}
                    type="button"
                    onClick={() => setOfferCode(o.code)}
                    className={`text-left rounded-xl border p-3 transition-colors ${
                      selected ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-300' : 'border-blue-100 bg-white hover:border-blue-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-gray-900">
                          {o.planName} • {o.billingPeriod === 'ANNUAL' ? 'anual' : 'mensal'}
                        </div>
                        <div className="text-xs text-gray-500 mt-1">
                          {o.limits.points == null ? 'pontos sob consulta' : `${o.limits.points.toLocaleString('pt-BR')} pontos`}
                          {' • '}
                          {o.limits.ownersPerPoint ?? 1} proprietário(s)/ponto
                          {o.hasDooh && o.limits.screens != null && ` • ${o.limits.screens} telas DOOH`}
                          {o.limits.marketplacePoints !== undefined &&
                            (o.limits.marketplacePoints === 0
                              ? ' • Marketplace à parte'
                              : o.limits.marketplacePoints === null
                                ? ' • Marketplace sem limite'
                                : ` • Marketplace ${o.limits.marketplacePoints} pontos`)}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold text-gray-900">{brl(o.amount)}</div>
                        {isCurrent && <Badge variant="outline">Atual</Badge>}
                        {!isCurrent && o.test && <Badge variant="outline">Teste</Badge>}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
          );
        })}

        <div className="space-y-2">
          <div className="text-xs font-medium text-gray-600">Proprietários por ponto</div>
          <div className="rounded-lg border border-blue-100 bg-white px-3 py-2 text-sm space-y-2">
            <div className="text-xs text-gray-600">
              O plano {offer.planName} inclui {planOwners} proprietário(s) por ponto. Os extras somam a esse número e continuam
              valendo se você trocar de plano.
            </div>
            <div className="grid gap-2 sm:grid-cols-4">
              {Array.from({ length: MAX_EXTRA_OWNERS + 1 }, (_, n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setAddon('OWNER_EXTRA', n)}
                  className={`rounded-md border px-2 py-2 text-left text-xs ${
                    (addons.OWNER_EXTRA || 0) === n ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-300' : 'border-gray-200 hover:border-blue-300'
                  }`}
                >
                  <span className="block font-medium text-gray-900">{n === 0 ? 'Sem extra' : `+${n} extra`}</span>
                  <span className="block text-gray-600">{planOwners + n} por ponto</span>
                  <span className="block text-gray-500">{n === 0 ? 'R$ 0' : `${brl(OWNER_EXTRA_MONTHLY_TOTAL[n])}/mês`}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid gap-2 md:grid-cols-2">
          <label className="flex items-center justify-between gap-3 rounded-lg border border-blue-100 bg-white px-3 py-2 text-sm">
            <span>
              Usuários extras (pacote de +{USERS_PER_PACK})
              <span className="block text-xs text-gray-500">
                {brl(offer.addonPrices.USERS_5 ?? 49)} por pacote/mês
                {planUsers != null && ` • total: ${planUsers + (addons.USERS_5 || 0) * USERS_PER_PACK} usuários`}
              </span>
            </span>
            <input
              type="number"
              min={0}
              max={EXTRA_MAX.USERS_5}
              value={addons.USERS_5}
              onChange={(event) => setAddon('USERS_5', Number(event.target.value))}
              className="w-16 rounded-md border border-gray-300 px-2 py-1 text-right"
              aria-label="Pacotes de usuários extras"
            />
          </label>
          <label className="flex items-center justify-between gap-3 rounded-lg border border-blue-100 bg-white px-3 py-2 text-sm">
            <span>
              Pontos no Marketplace (pacote de +{MARKETPLACE_POINTS_PER_PACK})
              <span className="block text-xs text-gray-500">
                {brl(offer.addonPrices.MARKETPLACE_25 ?? 49)} por pacote/mês •{' '}
                {planMarketplace === null
                  ? 'o plano já não tem limite'
                  : `total: ${(planMarketplace ?? 0) + (addons.MARKETPLACE_25 || 0) * MARKETPLACE_POINTS_PER_PACK} pontos ativos`}
              </span>
            </span>
            <input
              type="number"
              min={0}
              max={EXTRA_MAX.MARKETPLACE_25}
              value={addons.MARKETPLACE_25}
              onChange={(event) => setAddon('MARKETPLACE_25', Number(event.target.value))}
              className="w-16 rounded-md border border-gray-300 px-2 py-1 text-right"
              aria-label="Pacotes de pontos no Marketplace"
            />
          </label>
        </div>

        {offer.hasDooh ? (
          <div className="space-y-2">
            <div className="text-xs font-medium text-gray-600">Telas DOOH avulsas (somam às {planScreens} do plano)</div>
            <div className="rounded-lg border border-blue-100 bg-white px-3 py-2 text-sm space-y-2">
              <div className="flex flex-wrap gap-2">
                {[0, ...DOOH_SCREEN_PACKAGES.filter((p) => p.screens > 1).map((p) => p.screens)].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setAddon('DOOH_SCREEN', n)}
                    className={`rounded-md border px-3 py-1.5 text-xs ${
                      (addons.DOOH_SCREEN || 0) === n ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-300' : 'border-gray-200 hover:border-blue-300'
                    }`}
                  >
                    <span className="block font-medium text-gray-900">{n === 0 ? 'Nenhuma' : `+${n} telas`}</span>
                    <span className="block text-gray-500">{n === 0 ? 'R$ 0' : `${brl(doohScreensMonthly(n))}/mês`}</span>
                  </button>
                ))}
              </div>
              <label className="flex items-center justify-between gap-3 text-xs text-gray-600">
                <span>
                  Ou digite a quantidade (R$ 15 por tela; pacotes saem mais baratos). Total:{' '}
                  {planScreens + (addons.DOOH_SCREEN || 0)} telas • {brl(doohScreensMonthly(addons.DOOH_SCREEN || 0))}/mês
                </span>
                <input
                  type="number"
                  min={0}
                  max={EXTRA_MAX.DOOH_SCREEN}
                  value={addons.DOOH_SCREEN}
                  onChange={(event) => setAddon('DOOH_SCREEN', Number(event.target.value))}
                  className="w-20 rounded-md border border-gray-300 px-2 py-1 text-right"
                  aria-label="Quantidade de telas DOOH avulsas"
                />
              </label>
            </div>
          </div>
        ) : (
          (addons.DOOH_SCREEN || 0) > 0 && (
            <div className="text-xs text-amber-700">Telas DOOH avulsas só valem em plano com DOOH (Completo).</div>
          )
        )}

        <div className="space-y-2">
          <div className="text-xs font-medium text-gray-600">Armazenamento adicional (por mês)</div>
          <div className="grid gap-2 md:grid-cols-2">
            {ADDON_CODES.map((code) => (
              <label key={code} className="flex items-center justify-between gap-3 rounded-lg border border-blue-100 bg-white px-3 py-2 text-sm">
                <span>
                  {ADDON_LABELS[code]}
                  <span className="block text-xs text-gray-500">{brl(offer.addonPrices[code] || 0)} cada</span>
                </span>
                <input
                  type="number"
                  min={0}
                  max={20}
                  value={addons[code]}
                  onChange={(event) => setAddon(code, Number(event.target.value))}
                  className="w-16 rounded-md border border-gray-300 px-2 py-1 text-right"
                  aria-label={`Quantidade de ${ADDON_LABELS[code]}`}
                />
              </label>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-blue-100 bg-white p-3 space-y-2">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <div className="text-sm text-gray-500">Novo valor por ciclo</div>
              <div className="font-semibold text-gray-900">{brl(cycleTotal(offer, addons))}</div>
            </div>
            {preview && !unchanged && (
              <div className="text-right">
                <div className="text-sm text-gray-500">
                  {preview.proration.mode === 'CHARGE_NOW' ? 'Você paga agora' : 'Cobrança agora'}
                </div>
                <div className="font-semibold text-gray-900">
                  {preview.proration.mode === 'CHARGE_NOW' ? brl(preview.proration.dueNow) : 'Nada'}
                </div>
              </div>
            )}
          </div>

          {unchanged ? (
            <div className="text-sm text-gray-500">Escolha outro plano ou mude os adicionais para ver o valor.</div>
          ) : previewLoading ? (
            <div className="text-sm text-gray-500 flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" /> Calculando…
            </div>
          ) : previewError ? (
            <div className="text-sm text-red-700 flex items-center gap-2 flex-wrap">
              {previewError}
              <Button size="sm" variant="ghost" onClick={() => void runPreview()}>
                <RefreshCw className="w-4 h-4 mr-1" /> Tentar de novo
              </Button>
            </div>
          ) : preview ? (
            <>
              <div className="text-sm text-gray-700">{preview.explanation}</div>
              {preview.problems.length > 0 && (
                <ul className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 space-y-1">
                  {preview.problems.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              )}
            </>
          ) : null}

          <div className="flex justify-end">
            <Button
              onClick={handleConfirm}
              disabled={unchanged || !preview || previewLoading || confirming || preview.problems.length > 0}
            >
              {confirming ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Confirmando…
                </>
              ) : preview?.proration.mode === 'CHARGE_NOW' ? (
                <>
                  <ExternalLink className="w-4 h-4 mr-2" /> Pagar {brl(preview.proration.dueNow)} e trocar
                </>
              ) : preview?.proration.mode === 'SCHEDULED' ? (
                'Agendar troca'
              ) : (
                'Confirmar troca'
              )}
            </Button>
          </div>
        </div>

        {hasTestOffers && (
          <div className="text-xs text-gray-500">
            Planos de teste aparecem só para a sua empresa e serão removidos depois da validação.
          </div>
        )}
      </CardContent>
    </Card>
  );
}
