import { useState } from 'react';
import { ArrowRight, BadgePercent, ChevronDown, HeartHandshake, LineChart, MessageCircle, MessagesSquare, Upload } from 'lucide-react';
import { DemoVideo } from '../components/site/DemoVideo';
import { SiteSimpleHeader } from '../components/site/SiteSimpleHeader';
import { HomeFooter } from '../components/landing/home/SiteFooter';
import { ONEMEDIA_WHATSAPP } from '../components/landing/home/siteContacts';
import { planKeyNumbers, type PlanKind } from '../components/pricing/PlanCard';
import { usePublicPricingCatalog } from '../hooks/usePublicPricingCatalog';
import { FOUNDER_MAX_COMPANIES, FOUNDER_MONTHLY_MONTHS, founderPlanPrices } from '../lib/founderOffer';
import { formatCatalogMoney } from '../lib/publicPricingCatalog';
import type { PricingCatalogBillingPeriod, PublicPricingCatalogPlan } from '../types/pricingCatalog';
import '../components/landing/home/home-v2.css';
import './fundadores.css';

/**
 * Página da oferta de fundador (decisão de 23/12/2026). Só para quem recebe o link:
 * fora do menu, do sitemap e do Google. Não dá o desconto sozinha; o convite sai do console.
 */
const WHATSAPP_FOUNDER = `${ONEMEDIA_WHATSAPP}?text=${encodeURIComponent(
  'Olá! Vi a página de clientes fundadores da OneMedia e quero participar. Minha empresa é: ',
)}`;

const GAINS = [
  { icon: BadgePercent, title: 'Metade da mensalidade', text: `Por ${FOUNDER_MONTHLY_MONTHS} meses no plano mensal. No plano anual, o primeiro ano sai com 40% de desconto.` },
  { icon: Upload, title: 'Ajuda para começar', text: 'Você manda a sua planilha de pontos e nosso time ajuda a colocar tudo no sistema.' },
  { icon: MessagesSquare, title: 'Conversa direta com a gente', text: 'Você fala com quem faz a OneMedia e ajuda a decidir o que melhorar primeiro.' },
];

const ASKS = [
  { icon: LineChart, title: 'Usar de verdade', text: 'Colocar seus pontos e fazer propostas e campanhas reais pela OneMedia.' },
  { icon: MessageCircle, title: 'Dar a sua opinião', text: 'Contar o que funcionou, o que atrapalhou e o que está faltando.' },
  { icon: HeartHandshake, title: 'Contar o resultado, se você concordar', text: 'Só publicamos o nome e os números da sua empresa com a sua autorização.' },
];

const STEPS = [
  ['Conversa', 'Você chama no WhatsApp e conta como é a sua operação.'],
  ['Convite', 'Se fizer sentido para os dois, enviamos um link só da sua empresa.'],
  ['Cadastro', 'Você cria a conta pelo link. São 14 dias grátis, sem cartão.'],
  ['Uso', 'Se decidir assinar, o preço já aparece com o desconto.'],
];

const FAQS: Array<[string, string]> = [
  ['O que acontece quando o desconto acaba?', `O plano passa para o preço normal: depois de ${FOUNDER_MONTHLY_MONTHS} meses no mensal, ou na renovação, no anual. A data aparece na tela de Assinatura desde o começo.`],
  ['Preciso assinar depois do teste?', 'Não. Nada é cobrado automaticamente. Se você não assinar, a conta fica só para consulta.'],
  ['Todos os itens têm desconto?', 'O desconto vale para o plano. Adicionais, como telas e pontos extras, têm o preço normal.'],
  ['Mensal ou anual?', 'Escolha com calma antes de assinar, porque a troca do mensal para o anual durante o desconto precisa ser feita com o nosso suporte.'],
  ['O Guaxi está incluso?', 'O Guaxi, nosso assistente no WhatsApp, vem na assinatura dos planos Pro e Scale. Ele não faz parte dos 14 dias grátis.'],
];

const KIND_LABELS: Record<PlanKind, string> = { OOH: 'Mídia fixa (OOH)', DOOH: 'Telas (DOOH)', BUNDLE: 'Completo' };

function FounderButton({ className }: { className: string }) {
  return (
    <a className={`hv-btn ${className}`} href={WHATSAPP_FOUNDER} target="_blank" rel="noopener noreferrer">
      Quero ser fundador <ArrowRight size={18} aria-hidden="true" />
    </a>
  );
}

function FounderPlan({ plan, kind, period }: { plan: PublicPricingCatalogPlan; kind: PlanKind; period: PricingCatalogBillingPeriod }) {
  const price = founderPlanPrices(plan, period);
  if (!price) return null;
  const annual = period === 'ANNUAL';
  return (
    <article className="fd-plan">
      <h3>{plan.publicName}</h3>
      <p className="fd-normal">
        Preço normal: <s>{formatCatalogMoney(price.normal)}</s> {annual ? 'por ano' : 'por mês'}
      </p>
      <p className="fd-price">
        <strong>{formatCatalogMoney(price.founder)}</strong> {annual ? 'no 1º ano' : 'por mês'}
      </p>
      <p className="fd-after">
        {annual
          ? `A partir do 2º ano, ${formatCatalogMoney(price.normal)} por ano.`
          : `Por ${FOUNDER_MONTHLY_MONTHS} meses. Depois, ${formatCatalogMoney(price.normal)} por mês.`}
      </p>
      <dl>
        {planKeyNumbers(plan, kind).map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
        ))}
      </dl>
    </article>
  );
}

function FounderPrices() {
  const { plans, doohPlans, bundlePlans, loading, error } = usePublicPricingCatalog();
  const [kind, setKind] = useState<PlanKind>('BUNDLE');
  const [period, setPeriod] = useState<PricingCatalogBillingPeriod>('MONTHLY');
  const byKind: Record<PlanKind, PublicPricingCatalogPlan[]> = { OOH: plans, DOOH: doohPlans, BUNDLE: bundlePlans };
  const shown = byKind[kind].filter((plan) => founderPlanPrices(plan, period));

  return (
    <section className="hv-sec hv-plans" id="precos">
      <div className="hv-w">
        <div className="hv-center">
          <p className="hv-eyebrow">Preços</p>
          <h2 className="hv-h2">Quanto você paga como fundador</h2>
          <p className="hv-lead">O desconto começa quando você assina, depois dos 14 dias grátis.</p>
        </div>
        <div className="hv-plans-controls">
          <div className="hv-seg" role="group" aria-label="Tipo de plano">
            {(['OOH', 'DOOH', 'BUNDLE'] as PlanKind[]).map((k) => (
              <button key={k} type="button" aria-pressed={kind === k} className={kind === k ? 'hv-seg--on' : ''} onClick={() => setKind(k)}>
                {KIND_LABELS[k]}
              </button>
            ))}
          </div>
          <div className="hv-seg hv-seg--small" role="group" aria-label="Período de cobrança">
            {(['MONTHLY', 'ANNUAL'] as PricingCatalogBillingPeriod[]).map((p) => (
              <button key={p} type="button" aria-pressed={period === p} className={period === p ? 'hv-seg--on' : ''} onClick={() => setPeriod(p)}>
                {p === 'MONTHLY' ? 'Mensal' : 'Anual'}
              </button>
            ))}
          </div>
        </div>
        {loading ? (
          <p className="hv-plans-foot" role="status">Carregando os preços…</p>
        ) : error || shown.length === 0 ? (
          <p className="hv-plans-foot" role="status">Não foi possível carregar os preços agora. Chame a gente no WhatsApp que passamos os valores.</p>
        ) : (
          <div className="fd-plans">
            {shown.map((plan) => <FounderPlan key={plan.code} plan={plan} kind={kind} period={period} />)}
          </div>
        )}
      </div>
    </section>
  );
}

export default function Fundadores() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <div className="min-h-screen bg-white hv">
      <SiteSimpleHeader sticky backLabel="Ver o site" />
      <main>
        <section className="hv-sec fd-hero">
          <div className="hv-w hv-center">
            <p className="hv-eyebrow">Clientes fundadores</p>
            <h1>Comece antes do lançamento e pague <span className="hv-grad">metade da mensalidade</span></h1>
            <p className="hv-lead">
              A OneMedia junta pontos, propostas, campanhas, telas digitais e cobrança num lugar só. Estamos
              escolhendo até {FOUNDER_MAX_COMPANIES} exibidoras para usar a plataforma antes do lançamento,
              previsto para 7 de abril de 2027.
            </p>
            <div className="hv-actions fd-center">
              <FounderButton className="hv-btn-primary" />
              <a className="hv-btn hv-btn-outline" href="#precos">Ver os preços</a>
            </div>
            <p className="fd-note">14 dias grátis, sem cartão. Você só paga se decidir assinar.</p>
          </div>
        </section>

        <section className="hv-sec fd-video" id="video">
          <div className="hv-w hv-center">
            <h2 className="hv-h2">Veja a OneMedia funcionando</h2>
            <p className="hv-lead">Do cadastro dos pontos à cobrança, em pouco mais de 2 minutos.</p>
            <DemoVideo />
          </div>
        </section>

        <section className="hv-sec fd-soft">
          <div className="hv-w fd-two">
            <div>
              <h2 className="hv-h2">O que você ganha</h2>
              {GAINS.map(({ icon: Icon, title, text }) => (
                <div className="fd-item" key={title}>
                  <span className="fd-ic fd-ic--blue"><Icon size={22} aria-hidden="true" /></span>
                  <div><h3>{title}</h3><p>{text}</p></div>
                </div>
              ))}
            </div>
            <div>
              <h2 className="hv-h2">O que pedimos em troca</h2>
              {ASKS.map(({ icon: Icon, title, text }) => (
                <div className="fd-item" key={title}>
                  <span className="fd-ic fd-ic--green"><Icon size={22} aria-hidden="true" /></span>
                  <div><h3>{title}</h3><p>{text}</p></div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <FounderPrices />

        <section className="hv-sec hv-dark">
          <div className="hv-w">
            <h2 className="hv-h2">Como funciona</h2>
            <ol className="hv-steps fd-steps">
              {STEPS.map(([title, text], i) => (
                <li className="hv-step" key={title}>
                  <span className="hv-step-n">PASSO {i + 1}</span>
                  <h4>{title}</h4>
                  <p>{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="hv-sec">
          <div className="hv-w hv-faq-grid">
            <h2 className="hv-h2" style={{ marginTop: 0 }}>Dúvidas comuns</h2>
            <div>
              {FAQS.map(([q, a], i) => (
                <div key={q} className={`hv-qa ${open === i ? 'hv-qa--open' : ''}`}>
                  <button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
                    {q}
                    <ChevronDown size={20} aria-hidden="true" />
                  </button>
                  {open === i ? <p>{a}</p> : null}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="hv-cta-sec">
          <div className="hv-w">
            <div className="hv-cta">
              <div className="hv-cta-text">
                <h2 className="hv-h2" style={{ color: '#fff' }}>Vamos conversar?</h2>
                <p>Conte como é a sua operação. A gente responde no WhatsApp e, se fizer sentido, envia o seu convite.</p>
                <div className="hv-actions"><FounderButton className="hv-btn-white" /></div>
              </div>
              <div className="hv-cta-img">
                <img src="/home/guaxi-acenando.webp" alt="Guaxi, mascote da OneMedia, acenando" loading="lazy" />
              </div>
            </div>
          </div>
        </section>
      </main>
      <HomeFooter />
    </div>
  );
}
