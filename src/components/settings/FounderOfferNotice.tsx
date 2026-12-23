import { brl, founderPrice, type FounderOffer } from '../../lib/planChange';

type Props = {
  founder: FounderOffer;
  annual: boolean;
  /** Planos da aba aberta, com o preço mensal de tabela. */
  plans: Array<{ code: string; name: string; monthlyAmount: number }>;
};

export function FounderOfferNotice({ founder, annual, plans }: Props) {
  if (founder.status === 'ACTIVE') {
    return (
      <div className="rounded-lg border border-green-100 bg-green-50 px-3 py-2 text-sm text-green-900">
        <b>Desconto de fundador ativo.</b>{' '}
        {founder.endsOn ? `Cobranças com vencimento a partir de ${founder.endsOn.split('-').reverse().join('/')} voltam ao preço normal` : 'Depois do prazo, o preço volta ao normal'}
        {founder.regularCycleTotal ? ` (${brl(founder.regularCycleTotal)} por ${annual ? 'ano' : 'mês'}, no plano atual).` : '.'}
      </div>
    );
  }
  return (
    <div className="rounded-lg border border-green-100 bg-green-50 px-3 py-2 text-sm text-green-900">
      <div>
        <b>Sua empresa tem a oferta de fundador.</b>{' '}
        {annual
          ? 'No anual, o primeiro ano sai pela metade do valor de 12 meses. Depois, renova pelo preço anual normal.'
          : 'No mensal, você paga metade do preço nos primeiros 6 meses. Depois, volta ao preço normal.'}
      </div>
      {plans.length > 0 && (
        <ul className="mt-2 space-y-1">
          {plans.map((plan) => (
            <li key={plan.code}>
              {plan.name}: <b>{brl(founderPrice(plan.monthlyAmount, annual))}</b> {annual ? 'no primeiro ano' : 'por mês, por 6 meses'}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-2 text-xs">
        Os planos abaixo mostram o preço normal. O desconto entra sozinho na página de pagamento e não vale para os adicionais.
      </div>
    </div>
  );
}
