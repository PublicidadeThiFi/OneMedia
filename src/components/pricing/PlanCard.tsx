import { useState, type KeyboardEvent, type ReactNode } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, Star } from 'lucide-react';
import type { PricingCatalogBillingPeriod, PublicPricingCatalogPlan } from '../../types/pricingCatalog';
import { formatCatalogMoney, getCatalogAnnualPaymentTerms, getCatalogOffer } from '../../lib/publicPricingCatalog';
import { sharedFeatures } from '../landing/pricingFeatures';
import './plan-cards.css';

export type PlanKind = 'OOH' | 'DOOH' | 'BUNDLE';

/** WhatsApp comercial da OneMedia (mesmo número do rodapé). */
const SALES_WHATSAPP = '5561982541672';

export const DOOH_FEATURES = [
  'Telas digitais com player próprio',
  'Biblioteca de mídias e playlists',
  'Programação por horário',
  'Relatórios de exibição',
];

export function planKindOf(plan: PublicPricingCatalogPlan): PlanKind {
  if (plan.product === 'BUNDLE' || /^COMPLETO_/i.test(plan.code)) return 'BUNDLE';
  if (plan.product === 'DOOH' || /^DOOH_/i.test(plan.code)) return 'DOOH';
  return 'OOH';
}

export function isSalesOnlyPlan(plan: PublicPricingCatalogPlan): boolean {
  return plan.offers.length === 0;
}

export function salesWhatsappUrl(plan: PublicPricingCatalogPlan): string {
  const text = `Olá! Quero saber mais sobre o plano ${plan.publicName} da OneMedia.`;
  return `https://wa.me/${SALES_WHATSAPP}?text=${encodeURIComponent(text)}`;
}

function num(value: number | null | undefined, unit: string, fallback = 'Sob medida'): string {
  if (value === null || value === undefined) return fallback;
  return `${new Intl.NumberFormat('pt-BR').format(value)}${unit ? ` ${unit}` : ''}`;
}

function marketplaceText(points: number | null | undefined): string {
  if (points === 0) return 'À parte';
  if (points === null) return 'Sem limite';
  if (points === undefined) return '—';
  return `${points} pontos`;
}

/** Números principais, sempre visíveis no cartão. */
export function planKeyNumbers(plan: PublicPricingCatalogPlan, kind: PlanKind): Array<[string, string]> {
  const e = plan.entitlements;
  const rows: Array<[string, string]> = [];
  if (kind !== 'DOOH') rows.push(['Pontos de mídia', num(e.pointsLimit, '')]);
  if (kind !== 'OOH') rows.push(['Telas digitais', e.screensLimit == null ? 'Sob medida' : `Até ${e.screensLimit}`]);
  rows.push(['Usuários', num(e.usersLimit, '')]);
  rows.push(['Marketplace', marketplaceText(e.marketplacePoints)]);
  return rows;
}

/** Lista completa de "O que inclui", montada a partir dos limites do catálogo. */
export function planIncludes(plan: PublicPricingCatalogPlan, kind: PlanKind): string[] {
  const e = plan.entitlements;
  const items: string[] = [];
  if (kind !== 'DOOH') {
    items.push(e.pointsLimit == null ? 'Pontos de mídia sob medida' : `Até ${num(e.pointsLimit, 'pontos de mídia')}`);
    items.push(
      e.maxOwnersPerMediaPoint == null
        ? 'Proprietários por ponto sob medida'
        : `${e.maxOwnersPerMediaPoint} proprietário${e.maxOwnersPerMediaPoint === 1 ? '' : 's'} por ponto`,
    );
  }
  if (kind !== 'OOH') {
    items.push(e.screensLimit == null ? 'Telas digitais sob medida' : `Até ${e.screensLimit} telas digitais ativas`);
  }
  items.push(e.usersLimit == null ? 'Usuários sob medida' : `${e.usersLimit} usuários`);
  if (e.storageLimitGb !== undefined) {
    items.push(e.storageLimitGb == null ? 'Armazenamento sob medida' : `${e.storageLimitGb} GB de armazenamento`);
  }
  if (e.marketplacePoints === null) items.push('Marketplace sem limite de pontos');
  else if (typeof e.marketplacePoints === 'number' && e.marketplacePoints > 0)
    items.push(`Marketplace: ${e.marketplacePoints} pontos anunciados`);
  else if (e.marketplacePoints === 0) items.push('Marketplace à parte: +25 pontos por R$ 49');
  if (kind !== 'DOOH') items.push(...sharedFeatures);
  if (kind !== 'OOH') items.push(...DOOH_FEATURES);
  items.push('Assistente no painel');
  const tier = plan.code.toUpperCase().replace(/^(COMPLETO|DOOH)_/, '');
  if (tier === 'PRO') items.push('Assistente no WhatsApp: 300 mensagens por mês por nossa conta (em breve)');
  else if (tier === 'SCALE') items.push('Assistente no WhatsApp: 1.000 mensagens por mês por nossa conta (em breve)');
  else if (tier === 'ENTERPRISE') items.push('Assistente no WhatsApp sem limite, com áudio (em breve)');
  else if (tier === 'START') items.push('Assistente no WhatsApp: a partir do Pro');
  if (isSalesOnlyPlan(plan)) items.push('Condições e atendimento prioritário combinados com o time comercial');
  return items;
}

type Props = {
  plan: PublicPricingCatalogPlan;
  billingPeriod: PricingCatalogBillingPeriod;
  kind?: PlanKind;
  selected?: boolean;
  current?: boolean;
  /** Texto do botão; sem onAction o cartão só informa. */
  actionLabel?: string;
  onAction?: (plan: PublicPricingCatalogPlan) => void;
  /** Cartão inteiro clicável (cadastro): escolhe o plano. */
  onSelect?: (plan: PublicPricingCatalogPlan) => void;
  busy?: boolean;
  disabled?: boolean;
  defaultExpanded?: boolean;
  /** Mostra a descrição curta do catálogo. */
  showDescription?: boolean;
  /** Ação dos planos sob consulta (padrão: WhatsApp comercial). */
  onSales?: (plan: PublicPricingCatalogPlan) => void;
};

/** Cartão de plano único: mesmo layout para OOH, DOOH e Completo. */
export function PlanCard({
  plan,
  billingPeriod,
  kind = planKindOf(plan),
  selected = false,
  current = false,
  actionLabel,
  onAction,
  onSelect,
  busy = false,
  disabled = false,
  defaultExpanded = false,
  showDescription = true,
  onSales,
}: Props) {
  const [open, setOpen] = useState(defaultExpanded);
  const salesOnly = isSalesOnlyPlan(plan);
  const offer = salesOnly ? null : getCatalogOffer(plan, billingPeriod) ?? getCatalogOffer(plan, 'MONTHLY');
  const annual = offer?.billingPeriod === 'ANNUAL' ? getCatalogAnnualPaymentTerms(offer) : null;
  const perMonth =
    offer && offer.billingPeriod === 'ANNUAL'
      ? Number(offer.amount) / (offer.payment?.monthsAccess || offer.billingCycleMonths || 12)
      : null;
  const featured = /(^|_)PRO$/i.test(plan.code);
  const includes = planIncludes(plan, kind);
  const clickable = !!onSelect && !salesOnly && !disabled;

  const handleSales = () => {
    if (onSales) onSales(plan);
    else window.open(salesWhatsappUrl(plan), '_blank', 'noopener,noreferrer');
  };

  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!clickable) return;
    if (event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelect?.(plan);
    }
  };

  return (
    <div
      className={`plan-card${featured ? ' featured' : ''}${selected ? ' selected' : ''}${clickable ? ' clickable' : ''}`}
      role={clickable ? 'button' : undefined}
      tabIndex={clickable ? 0 : undefined}
      aria-pressed={clickable ? selected : undefined}
      onClick={clickable ? () => onSelect?.(plan) : undefined}
      onKeyDown={onKey}
    >
      <div className="plan-card-head">
        <span className="plan-card-name">{plan.publicName}</span>
        <span className="plan-card-badges">
          {current && <span className="plan-badge current">Plano atual</span>}
          {featured && (
            <span className="plan-badge star">
              <Star size={10} strokeWidth={2.5} />
              Destaque
            </span>
          )}
        </span>
      </div>

      <div className="plan-card-price">
        {offer ? (
          <>
            <div className="amount">
              {formatCatalogMoney(offer.amount, offer.currency)}
              <span className="per">{offer.billingPeriod === 'MONTHLY' ? ' /mês' : ' /ano'}</span>
            </div>
            <div className="hint">
              {offer.billingPeriod === 'ANNUAL'
                ? `${annual ? `${annual.monthsAccess} meses pelo valor de ${annual.monthsCharged}` : '12 meses de acesso'}${
                    perMonth ? ` • ${formatCatalogMoney(perMonth)} por mês` : ''
                  }`
                : offer.trialDays > 0
                  ? `${offer.trialDays} dias de teste grátis`
                  : 'Cobrança mensal'}
            </div>
          </>
        ) : (
          <>
            <div className="amount">Sob consulta</div>
            <div className="hint">Condições definidas com o time comercial.</div>
          </>
        )}
      </div>

      {showDescription && plan.description ? <p className="plan-card-desc">{plan.description}</p> : null}

      <div className="plan-card-nums">
        {planKeyNumbers(plan, kind).map(([label, value]) => (
          <div key={label} className="plan-card-num">
            <span>{label}</span>
            <b>{value}</b>
          </div>
        ))}
      </div>

      <button
        type="button"
        className="plan-card-toggle"
        aria-expanded={open}
        onClick={(event) => {
          event.stopPropagation();
          setOpen((v) => !v);
        }}
      >
        <span>O que inclui</span>
        {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
      </button>
      {open && (
        <ul className="plan-card-list">
          {includes.map((item) => (
            <li key={item}>
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      )}

      {salesOnly ? (
        <button
          type="button"
          className="plan-card-action"
          onClick={(event) => {
            event.stopPropagation();
            handleSales();
          }}
        >
          Falar com vendas
        </button>
      ) : onAction && actionLabel ? (
        <button
          type="button"
          className={`plan-card-action${selected ? ' primary' : ''}`}
          disabled={disabled || busy || current}
          onClick={(event) => {
            event.stopPropagation();
            onAction(plan);
          }}
        >
          {busy ? 'Aguarde...' : current ? 'Plano atual' : selected && onSelect ? 'Selecionado ✓' : actionLabel}
        </button>
      ) : (
        <span className="plan-card-spacer" />
      )}
    </div>
  );
}

/** Grade responsiva dos cartões (um embaixo do outro no celular). */
export function PlanGrid({ children }: { children: ReactNode }) {
  return <div className="plan-grid">{children}</div>;
}
