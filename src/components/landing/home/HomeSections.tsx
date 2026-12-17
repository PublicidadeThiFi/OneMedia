import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  Building2,
  Camera,
  Check,
  ChevronDown,
  CloudUpload,
  CreditCard,
  KeyRound,
  LayoutDashboard,
  Lock,
  Mail,
  Map as MapIcon,
  Megaphone,
  MessageCircle,
  Mic,
  ShieldCheck,
  Users,
  X,
  ZoomIn,
} from 'lucide-react';
import { useNavigation } from '../../../contexts/NavigationContext';
import { usePublicTrialDays } from '../../../hooks/usePublicTrialDays';
import imgOnemediaLogo from 'figma:asset/4e6db870c03dccede5d3c65f6e7438ecda23a8e5.png';
// Prints do painel com dados fictícios (gerados em 17/12/2026).
const imgInventario = '/home/shots/inventory.webp';
const imgPropostas = '/home/shots/proposals.webp';
const imgCampanhas = '/home/shots/campaigns.webp';
const imgFinanceiro = '/home/shots/financial.webp';
const imgMidiaKit = '/home/shots/mediakit.webp';
const imgDashboard = '/home/shots/dashboard.webp';
import './home-v2.css';

export const ONEMEDIA_WHATSAPP = 'https://wa.me/5561982541672';
export const ONEMEDIA_WHATSAPP_HELLO = `${ONEMEDIA_WHATSAPP}?text=${encodeURIComponent(
  'Olá! Gostaria de conhecer a plataforma OneMedia para gestão de mídia OOH/DOOH.',
)}`;
export const ONEMEDIA_EMAIL = 'thifi.contato.oficial@gmail.com';
export const ONEMEDIA_INSTAGRAM = 'https://www.instagram.com/onemediaapp/';

const GUAXI_IMG = '/home/guaxi-acenando.webp';
const GUAXI_AVATAR = '/home/guaxi-avatar.webp';

function useTrialLabel() {
  const trialDays = usePublicTrialDays();
  return {
    trialDays,
    trialCtaLabel: trialDays ? `Teste grátis por ${trialDays} dias` : 'Teste grátis',
  };
}


/* Print do painel que amplia ao clicar. */
function ZoomShot({ src, alt, lazy = true }: { src: string; alt: string; lazy?: boolean }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [open]);
  return (
    <>
      <button type="button" className="hv-zoom" onClick={() => setOpen(true)} aria-label={`Ampliar: ${alt}`}>
        <img src={src} alt={alt} loading={lazy ? 'lazy' : undefined} />
        <span className="hv-zoom-tag" aria-hidden="true"><ZoomIn size={14} /> Ampliar</span>
      </button>
      {open && typeof document !== 'undefined'
        ? createPortal(
            <div className="hv-lightbox" role="dialog" aria-modal="true" aria-label={alt} onClick={() => setOpen(false)}>
              <button type="button" className="hv-lightbox-close" aria-label="Fechar" onClick={() => setOpen(false)}>
                <X size={22} />
              </button>
              <img src={src} alt={alt} onClick={(e) => e.stopPropagation()} />
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

/* ───────────────────────── 1 · Hero ───────────────────────── */

const HERO_MODULES = [
  { key: 'inventario', label: 'Inventário', img: imgInventario },
  { key: 'propostas', label: 'Propostas', img: imgPropostas },
  { key: 'campanhas', label: 'Campanhas', img: imgCampanhas },
  { key: 'financeiro', label: 'Financeiro', img: imgFinanceiro },
  { key: 'midiakit', label: 'Mídia Kit', img: imgMidiaKit },
  { key: 'dashboard', label: 'Dashboard', img: imgDashboard },
] as const;

export function HomeHero() {
  const navigate = useNavigation();
  const { trialDays, trialCtaLabel } = useTrialLabel();
  const [active, setActive] = useState<(typeof HERO_MODULES)[number]['key']>('inventario');
  const current = HERO_MODULES.find((m) => m.key === active) ?? HERO_MODULES[0];

  return (
    <section id="produtos" className="hv-hero">
      <div className="hv-w hv-hero-grid">
        <div>
          <p className="hv-eyebrow">Gestão de mídia OOH e DOOH</p>
          <h1>
            Venda, opere e receba pela sua mídia <span className="hv-grad">num lugar só.</span>
          </h1>
          <p className="hv-lead" style={{ marginTop: 20 }}>
            Inventário, propostas, campanhas, telas digitais, cobrança e NFS-e conectados. E o Guaxi, seu
            assistente no WhatsApp, para resolver tudo sem abrir o computador.
          </p>
          <div className="hv-chips">
            <span className="hv-chip"><i className="hv-dot" style={{ background: '#2563eb' }} />Mídia fixa (OOH)</span>
            <span className="hv-chip"><i className="hv-dot" style={{ background: '#dc2626' }} />Telas digitais (DOOH)</span>
            <span className="hv-chip"><i className="hv-dot" style={{ background: '#eab308' }} />Marketplace</span>
            <span className="hv-chip"><i className="hv-dot" style={{ background: '#16a34a' }} />Guaxi no WhatsApp</span>
          </div>
          <div className="hv-actions">
            <button type="button" className="hv-btn hv-btn-primary" onClick={() => navigate('/cadastro')}>
              {trialCtaLabel}
              <ArrowRight size={18} />
            </button>
            <button type="button" className="hv-btn hv-btn-outline" onClick={() => navigate('/contato')}>
              Ver demonstração
            </button>
          </div>
          <div className="hv-trust">
            {trialDays ? <span>✓ <b>{trialDays} dias</b> grátis</span> : null}
            <span>✓ Cancele quando quiser</span>
            <span>✓ Suporte no WhatsApp</span>
          </div>
        </div>

        <div className="hv-stack">
          <div className="hv-frame">
            <div className="hv-frame-bar"><i /><i /><i /></div>
            <div className="hv-frame-shot">
              <ZoomShot key={current.key} src={current.img} alt={`Tela de ${current.label} da OneMedia`} lazy={false} />
            </div>
          </div>
          <div className="hv-float hv-float--a" aria-hidden="true">
            <span className="hv-float-ic" style={{ background: '#dcfce7', color: '#16a34a' }}><Check size={18} /></span>
            <div><b>Proposta aprovada</b><br /><span className="hv-sub">Campanha criada automaticamente</span></div>
          </div>
          <div className="hv-float hv-float--b" aria-hidden="true">
            <span className="hv-float-ic" style={{ background: '#dbeafe', color: '#2563eb' }}><MessageCircle size={18} /></span>
            <div><b>Guaxi</b><br /><span className="hv-sub">“Fatura do João marcada como paga”</span></div>
          </div>
        </div>
      </div>

      <div className="hv-w hv-mods" role="tablist" aria-label="Módulos da plataforma">
        {HERO_MODULES.map((m) => (
          <button
            key={m.key}
            type="button"
            role="tab"
            aria-selected={active === m.key}
            className={`hv-mod ${active === m.key ? 'hv-mod--on' : ''}`}
            onClick={() => setActive(m.key)}
          >
            {m.label}
          </button>
        ))}
      </div>
    </section>
  );
}

/* ───────────────────────── 2 · Para quem é ───────────────────────── */

export function HomeAudience() {
  const navigate = useNavigation();
  const cards: Array<{ icon: ReactNode; bg: string; color: string; title: string; text: string; cta: string; go: () => void }> = [
    {
      icon: <Building2 size={22} />, bg: '#dbeafe', color: '#1d4ed8',
      title: 'Veículos e exibidores',
      text: 'Controle de pontos, faces e telas, disponibilidade real e propostas em minutos.',
      cta: 'Ver como funciona', go: () => document.getElementById('fluxo')?.scrollIntoView({ behavior: 'smooth' }),
    },
    {
      icon: <Megaphone size={22} />, bg: '#fee2e2', color: '#b91c1c',
      title: 'Agências',
      text: 'Monte planos com pontos de vários donos, aplique sua margem e acompanhe a veiculação.',
      cta: 'Ver como funciona', go: () => document.getElementById('recursos')?.scrollIntoView({ behavior: 'smooth' }),
    },
    {
      icon: <KeyRound size={22} />, bg: '#fef9c3', color: '#a16207',
      title: 'Proprietários de pontos',
      text: 'Divida pontos entre sócios, acompanhe o que cada local rende e os documentos de cada ponto.',
      cta: 'Ver como funciona', go: () => document.getElementById('recursos')?.scrollIntoView({ behavior: 'smooth' }),
    },
    {
      icon: <MapIcon size={22} />, bg: '#dcfce7', color: '#15803d',
      title: 'Anunciantes',
      text: 'Encontre pontos e telas no mapa do Marketplace e peça orçamento direto ao dono.',
      cta: 'Encontrar pontos', go: () => navigate('/'),
    },
  ];

  return (
    <section id="para-quem" className="hv-sec landing-anchor">
      <div className="hv-w">
        <div className="hv-center">
          <p className="hv-eyebrow">Para quem é</p>
          <h2 className="hv-h2">Feita para quem vive de mídia exterior</h2>
        </div>
        <div className="hv-cards4">
          {cards.map((c) => (
            <div key={c.title} className="hv-card">
              <div className="hv-card-ic" style={{ background: c.bg, color: c.color }}>{c.icon}</div>
              <h3>{c.title}</h3>
              <p>{c.text}</p>
              <button type="button" className="hv-link" onClick={c.go}>
                {c.cta} <ArrowRight size={15} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── 3 · Fluxo ───────────────────────── */

export function HomeFlow() {
  const steps = [
    { color: '#3b82f6', title: 'Proposta', text: 'Pontos livres, fotos e valores entram sozinhos. Link para o cliente aprovar.' },
    { color: '#ef4444', title: 'Aprovação', text: 'Aprovou, a face fica bloqueada e a campanha nasce pronta.' },
    { color: '#eab308', title: 'Veiculação', text: 'Instalação, check-in por foto e playlists nas telas DOOH.' },
    { color: '#22c55e', title: 'Cobrança', text: 'Boleto e Pix pelo Asaas, baixa automática e lembretes.' },
    { color: '#a855f7', title: 'NFS-e e relatório', text: 'Nota emitida e relatório de veiculação para o cliente.' },
  ];
  return (
    <section id="fluxo" className="hv-sec hv-dark landing-anchor">
      <div className="hv-w">
        <div style={{ maxWidth: 780 }}>
          <p className="hv-eyebrow">Tudo conectado</p>
          <h2 className="hv-h2">Do pedido ao dinheiro na conta, sem planilha no meio</h2>
          <p className="hv-lead">Cada etapa alimenta a próxima. Você só confere.</p>
        </div>
        <div className="hv-steps">
          {steps.map((s, i) => (
            <div key={s.title} className="hv-step">
              <div className="hv-step-bar" style={{ background: s.color }} />
              <div className="hv-step-n">{String(i + 1).padStart(2, '0')}</div>
              <h4>{s.title}</h4>
              <p>{s.text}</p>
            </div>
          ))}
        </div>
        <div className="hv-flow-shots">
          <div className="hv-frame">
            <div className="hv-frame-bar"><i /><i /><i /></div>
            <ZoomShot src={imgPropostas} alt="Tela de propostas da OneMedia" />
          </div>
          <div className="hv-frame">
            <div className="hv-frame-bar"><i /><i /><i /></div>
            <ZoomShot src={imgFinanceiro} alt="Tela do financeiro da OneMedia" />
          </div>
        </div>
      </div>
    </section>
  );
}


/** Mapa ilustrativo (não é de nenhuma cidade real) para o card do Marketplace. */
function FakeMap() {
  const pins: Array<{ x: number; y: number; color: string }> = [
    { x: 92, y: 70, color: '#2563eb' },
    { x: 150, y: 44, color: '#eab308' },
    { x: 214, y: 82, color: '#16a34a' },
    { x: 168, y: 118, color: '#dc2626' },
    { x: 58, y: 128, color: '#2563eb' },
  ];
  return (
    <div className="hv-map" aria-hidden="true">
      <svg viewBox="0 0 300 160" preserveAspectRatio="xMidYMid slice" width="100%" height="100%">
        <rect width="300" height="160" fill="#eef1ea" />
        {/* quarteirões */}
        <g fill="#e3e7de">
          <rect x="8" y="8" width="58" height="36" rx="4" />
          <rect x="76" y="8" width="52" height="36" rx="4" />
          <rect x="196" y="8" width="44" height="30" rx="4" />
          <rect x="248" y="8" width="46" height="30" rx="4" />
          <rect x="8" y="88" width="40" height="28" rx="4" />
          <rect x="196" y="98" width="44" height="26" rx="4" />
          <rect x="248" y="98" width="46" height="54" rx="4" />
          <rect x="112" y="132" width="40" height="24" rx="4" />
        </g>
        {/* parque e lago */}
        <rect x="134" y="62" width="56" height="34" rx="8" fill="#cfe8c6" />
        <circle cx="152" cy="80" r="5" fill="#b9dcae" />
        <circle cx="172" cy="74" r="4" fill="#b9dcae" />
        <path d="M0 150 C 40 138, 70 150, 104 140 S 150 120, 186 140 S 250 158, 300 146 L300 160 L0 160Z" fill="#bfdbfe" />
        {/* ruas */}
        <g stroke="#ffffff" strokeLinecap="round" fill="none">
          <path d="M0 52 H300" strokeWidth="9" />
          <path d="M70 0 V160" strokeWidth="7" />
          <path d="M192 0 C 192 50, 230 70, 300 92" strokeWidth="9" />
          <path d="M0 84 C 60 84, 100 100, 130 126 S 170 160, 180 160" strokeWidth="6" />
          <path d="M132 0 V60" strokeWidth="5" />
          <path d="M244 0 V100" strokeWidth="5" />
          <path d="M0 122 H60" strokeWidth="4" />
        </g>
        <g stroke="#f5c451" strokeLinecap="round" fill="none" opacity="0.7">
          <path d="M0 52 H300" strokeWidth="2" strokeDasharray="1 0" />
        </g>
        {pins.map((p, i) => (
          <g key={i} transform={`translate(${p.x} ${p.y})`}>
            <ellipse cx="0" cy="1" rx="5" ry="2" fill="rgba(15,23,42,.18)" />
            <path d="M0 0 C -7 -9, -9 -14, -9 -18 A 9 9 0 1 1 9 -18 C 9 -14, 7 -9, 0 0Z" fill={p.color} stroke="#fff" strokeWidth="2" />
            <circle cx="0" cy="-18" r="3.2" fill="#fff" />
          </g>
        ))}
        {/* etiqueta de um ponto */}
        <g transform="translate(222 50)">
          <rect x="0" y="0" width="70" height="24" rx="7" fill="#fff" stroke="#e2e8f0" />
          <circle cx="10" cy="12" r="3.5" fill="#16a34a" />
          <text x="18" y="15.5" fontSize="9" fontWeight="600" fill="#0f172a" fontFamily="inherit">Disponível</text>
        </g>
      </svg>
    </div>
  );
}

/* ───────────────────────── 4 · Recursos ───────────────────────── */

export function HomeFeatures() {
  return (
    <section id="recursos" className="hv-sec hv-bento-bg landing-anchor">
      <div className="hv-w">
        <div className="hv-center">
          <p className="hv-eyebrow">Recursos</p>
          <h2 className="hv-h2">Uma plataforma, duas mídias</h2>
          <p className="hv-lead">Contrate só OOH, só DOOH ou os dois juntos.</p>
        </div>
        <div className="hv-bento">
          <div className="hv-b hv-s3">
            <span className="hv-pill" style={{ background: '#dbeafe', color: '#1d4ed8' }}>Mídia fixa · OOH</span>
            <h3>Inventário com mapa e fotos</h3>
            <p>Outdoors, empenas, painéis e faces com geolocalização, disponibilidade e Mídia Kit que se atualiza sozinho.</p>
            <div className="hv-frame" style={{ marginTop: 20 }}>
              <ZoomShot src={imgInventario} alt="Tela de inventário da OneMedia" />
            </div>
          </div>

          <div className="hv-b hv-s3">
            <span className="hv-pill" style={{ background: '#fee2e2', color: '#b91c1c' }}>Telas digitais · DOOH</span>
            <h3>Player, playlists e programação</h3>
            <p>Ligue suas telas ao player OneMedia, programe conteúdos por horário e saiba na hora quando uma tela sai do ar.</p>
            <div className="hv-screens" aria-hidden="true">
              <div className="hv-scr"><i /></div>
              <div className="hv-scr"><i /></div>
              <div className="hv-scr"><i /></div>
            </div>
            <p className="hv-online">● Telas online agora</p>
            <div className="hv-sched" aria-hidden="true">
              <div className="hv-sched-row"><b>06h–12h</b><span style={{ background: '#dbeafe', color: '#1d4ed8' }}>Playlist Manhã · 8 vídeos</span></div>
              <div className="hv-sched-row"><b>12h–18h</b><span style={{ background: '#fee2e2', color: '#b91c1c' }}>Campanha Shopping · 15s</span></div>
              <div className="hv-sched-row"><b>18h–23h</b><span style={{ background: '#dcfce7', color: '#15803d' }}>Playlist Noite · 12 vídeos</span></div>
            </div>
          </div>

          <div className="hv-b hv-s2">
            <span className="hv-pill" style={{ background: '#fef9c3', color: '#a16207' }}>Marketplace</span>
            <h3>Seus pontos à venda</h3>
            <p>Anunciantes encontram seus pontos e telas no mapa e pedem orçamento.</p>
            <FakeMap />
          </div>

          <div className="hv-b hv-s2">
            <span className="hv-pill" style={{ background: '#f5f3ff', color: '#6d28d9' }}>Inteligência artificial</span>
            <h3>Cadastre por foto ou voz</h3>
            <p>Tire a foto do ponto ou mande um áudio com o pedido. A IA preenche o resto.</p>
            <div className="hv-ai">
              <span><Camera size={15} /> Ponto por foto</span>
              <span><Mic size={15} /> Proposta falada</span>
              <span><LayoutDashboard size={15} /> Dashboard</span>
            </div>
          </div>

          <div className="hv-b hv-s2">
            <span className="hv-pill" style={{ background: '#dcfce7', color: '#15803d' }}>Financeiro</span>
            <h3>Cobrança e NFS-e</h3>
            <p>Faturas, Pix e boleto pelo Asaas, baixa automática e NFS-e emitida a partir da fatura.</p>
            <div className="hv-money" aria-hidden="true">
              <div style={{ background: '#f0fdf4' }}><span>Recebido no mês</span><b>R$ 48.300</b></div>
              <div style={{ background: '#fefce8' }}><span>A vencer</span><b>R$ 12.900</b></div>
            </div>
            <p className="hv-note">Valores ilustrativos</p>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── 5 · Guaxi ───────────────────────── */

export function HomeOni() {
  const navigate = useNavigation();
  const items: Array<[string, string]> = [
    ['Consulta na hora:', 'pontos livres, propostas, campanhas e faturas.'],
    ['Cadastra por foto e áudio:', 'clientes, pontos, faces e propostas.'],
    ['Dá baixa com segurança:', 'marcar fatura como paga só com o seu código.'],
    ['Avisa você:', 'pagamento recebido, proposta aprovada, tela offline.'],
  ];
  return (
    <section id="guaxi" className="hv-sec hv-oni landing-anchor">
      <div className="hv-w hv-oni-grid">
        <div>
          <p className="hv-eyebrow">Novo · Guaxi no WhatsApp</p>
          <h2 className="hv-h2">Sua mídia na palma da mão</h2>
          <p className="hv-lead">
            O Guaxi é o assistente da OneMedia no WhatsApp. Pergunte, mande foto ou áudio, e ele resolve no seu painel.
          </p>
          <ul className="hv-checks">
            {items.map(([b, t]) => (
              <li key={b}>
                <span className="hv-ck"><Check size={14} strokeWidth={3} /></span>
                <span><b>{b}</b> {t}</span>
              </li>
            ))}
          </ul>
          <div className="hv-oni-cta">
            <button type="button" className="hv-btn hv-btn-whats" onClick={() => navigate('/cadastro')}>
              <MessageCircle size={18} /> Quero o Guaxi
            </button>
            <small>Incluso nos planos Pro e Scale</small>
          </div>
        </div>

        <div className="hv-phone" aria-label="Exemplo de conversa com o Guaxi no WhatsApp">
          <div className="hv-ph">
            <div className="hv-ph-top">
              <img src={GUAXI_AVATAR} alt="" />
              <div><b>Guaxi · OneMedia</b><br /><small>online</small></div>
            </div>
            <div className="hv-msgs">
              <div className="hv-m hv-m--me">Quais outdoors estão livres em março na Taguatinga?</div>
              <div className="hv-m hv-m--bot">
                Encontrei 3 livres de 01/03 a 30/03:<br />• Outdoor EPTG Sentido Taguatinga<br />• Outdoor Av. Hélio Prates<br />• Outdoor Centro Taguatinga
              </div>
              <div className="hv-m hv-m--me">Monta uma proposta pro João Ramos com os dois primeiros</div>
              <div className="hv-m hv-m--bot">
                Vou fazer isto:<br />📄 Proposta para <b>João Ramos</b><br />2 pontos · 01/03 a 30/03 · <b>R$ 9.800</b>
                <div className="hv-m-btns"><span>Confirmar</span><span>Cancelar</span></div>
              </div>
              <div className="hv-m hv-m--me">Confirmar</div>
              <div className="hv-m hv-m--bot">Pronto ✅ Proposta criada. Quer que eu mande o link para o cliente?</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── 7 · Segurança ───────────────────────── */

export function HomeSecurity() {
  const items: Array<{ icon: ReactNode; title: string; text: string }> = [
    { icon: <Lock size={20} />, title: 'Login protegido', text: 'Verificação em duas etapas, limite de tentativas e entrada com Google.' },
    { icon: <Users size={20} />, title: 'Permissões por usuário', text: 'Cada pessoa da equipe vê e faz só o que você liberar.' },
    { icon: <CreditCard size={20} />, title: 'Pagamentos pelo Asaas', text: 'Pix, boleto e cartão processados pelo Asaas, instituição de pagamento regulada.' },
    { icon: <ShieldCheck size={20} />, title: 'LGPD', text: 'Dados tratados conforme a LGPD, com exclusão da conta quando você pedir.' },
    { icon: <CloudUpload size={20} />, title: 'Backup e criptografia', text: 'Conexão criptografada (HTTPS) e cópias de segurança automáticas.' },
    { icon: <MessageCircle size={20} />, title: 'Suporte de gente', text: 'Atendimento no WhatsApp e por e-mail, com ajuda para migrar seus dados.' },
  ];
  return (
    <section id="seguranca" className="hv-sec hv-dark landing-anchor">
      <div className="hv-w">
        <div style={{ maxWidth: 780 }}>
          <p className="hv-eyebrow">Segurança e suporte</p>
          <h2 className="hv-h2">Seus dados e seu dinheiro protegidos</h2>
        </div>
        <div className="hv-sg">
          {items.map((it) => (
            <div key={it.title} className="hv-si">
              <div className="hv-si-ic">{it.icon}</div>
              <h4>{it.title}</h4>
              <p>{it.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── 8 · FAQ ───────────────────────── */

export function HomeFAQ() {
  const { trialDays } = useTrialLabel();
  const [open, setOpen] = useState<number | null>(0);
  const faqs: Array<[string, string]> = [
    [
      trialDays ? `Como funciona o teste grátis de ${trialDays} dias?` : 'Como funciona o teste grátis?',
      'Você usa a plataforma com os limites do plano Start. No fim do teste é cobrado o plano que você escolheu, e dá para cancelar sem custo até o último dia.',
    ],
    [
      'Funciona para OOH e DOOH ao mesmo tempo?',
      'Sim. Você pode contratar só a mídia fixa (OOH), só as telas digitais (DOOH) ou o plano Completo, com os dois juntos e cerca de 15% de desconto.',
    ],
    [
      'Consigo importar meu inventário atual?',
      'Sim. Dá para importar pontos por planilha, cadastrar pelo painel ou mandar a foto do ponto para a IA preencher. Nosso time ajuda na migração durante o teste.',
    ],
    [
      'O que é o Guaxi e em qual plano ele vem?',
      'O Guaxi é o assistente da OneMedia no WhatsApp: consulta pontos, propostas e faturas, cadastra por foto ou áudio e manda avisos que você escolher. Ele vem nos planos Pro, Scale e Enterprise.',
    ],
    [
      'Como meus pontos aparecem no Marketplace?',
      'Nos planos Pro e Scale você escolhe quais pontos e telas anunciar. Eles aparecem no mapa público e os anunciantes pedem orçamento direto para você.',
    ],
    [
      'Posso cobrar meus clientes e emitir NFS-e pela plataforma?',
      'Sim. Conectando a sua conta Asaas, as faturas viram cobranças por Pix ou boleto, com baixa automática quando o cliente paga e emissão de NFS-e.',
    ],
    [
      'Posso usar com a minha equipe?',
      'Sim. Todos os planos têm vários usuários, e você define as permissões de cada pessoa.',
    ],
  ];
  return (
    <section id="faq" className="hv-sec landing-anchor">
      <div className="hv-w hv-faq-grid">
        <div>
          <p className="hv-eyebrow">Dúvidas</p>
          <h2 className="hv-h2">Perguntas frequentes</h2>
          <p className="hv-lead">
            Não achou? <a href={ONEMEDIA_WHATSAPP_HELLO} target="_blank" rel="noopener noreferrer" style={{ color: '#2563eb', fontWeight: 600 }}>Chame a gente no WhatsApp</a>.
          </p>
        </div>
        <div>
          {faqs.map(([q, a], i) => (
            <div key={q} className={`hv-qa ${open === i ? 'hv-qa--open' : ''}`}>
              <button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
                {q}
                <ChevronDown size={20} />
              </button>
              {open === i ? <p>{a}</p> : null}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── 9 · Chamada final ───────────────────────── */

export function HomeFinalCTA() {
  const navigate = useNavigation();
  const { trialDays, trialCtaLabel } = useTrialLabel();
  return (
    <section className="hv-cta-sec">
      <div className="hv-w">
        <div className="hv-cta">
          <div className="hv-cta-text">
            <h2 className="hv-h2" style={{ color: '#fff' }}>Pronto para largar as planilhas?</h2>
            <p>
              {trialDays
                ? `Comece hoje. Em ${trialDays} dias você já sabe se a OneMedia é para você.`
                : 'Comece hoje e veja na prática se a OneMedia é para você.'}
            </p>
            <div className="hv-actions">
              <button type="button" className="hv-btn hv-btn-white" onClick={() => navigate('/cadastro')}>
                {trialCtaLabel} <ArrowRight size={18} />
              </button>
              <a className="hv-btn hv-btn-ghost" href={ONEMEDIA_WHATSAPP_HELLO} target="_blank" rel="noopener noreferrer">
                Falar no WhatsApp
              </a>
            </div>
          </div>
          <div className="hv-cta-img">
            <img src={GUAXI_IMG} alt="Guaxi, mascote da OneMedia, acenando" loading="lazy" />
          </div>
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── 10 · Rodapé ───────────────────────── */

function InstagramIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function WhatsappIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.39-1.47-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.07c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.23 1.36.19 1.87.12.57-.09 1.76-.72 2-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35M12.05 21.79h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.89-9.88 2.64 0 5.12 1.03 6.99 2.9a9.83 9.83 0 0 1 2.89 6.99c0 5.45-4.44 9.88-9.88 9.88m8.41-18.3A11.82 11.82 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.89 0-3.18-1.24-6.16-3.48-8.41Z" />
    </svg>
  );
}

export function HomeFooter() {
  const navigate = useNavigation();
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  return (
    <footer className="hv-footer">
      <div className="hv-w">
        <div className="hv-fg">
          <div>
            <button type="button" className="hv-flink" onClick={() => navigate('/home')} aria-label="Ir para a página inicial">
              <img src={imgOnemediaLogo} alt="OneMedia" className="hv-flogo" />
            </button>
            <p className="hv-fabout">Gestão de mídia OOH e DOOH: inventário, propostas, campanhas, telas e financeiro num lugar só.</p>
            <div className="hv-social">
              <a href={ONEMEDIA_INSTAGRAM} target="_blank" rel="noopener noreferrer" aria-label="Instagram da OneMedia"><InstagramIcon /></a>
              <a href={ONEMEDIA_WHATSAPP_HELLO} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp da OneMedia"><WhatsappIcon /></a>
              <a href={`mailto:${ONEMEDIA_EMAIL}`} aria-label="E-mail da OneMedia"><Mail size={18} /></a>
            </div>
          </div>
          <div>
            <h5>Produto</h5>
            <ul>
              <li><button type="button" className="hv-flink" onClick={() => go('produtos')}>Inventário e propostas</button></li>
              <li><button type="button" className="hv-flink" onClick={() => go('fluxo')}>Campanhas e veiculação</button></li>
              <li><button type="button" className="hv-flink" onClick={() => go('recursos')}>Telas DOOH</button></li>
              <li><button type="button" className="hv-flink" onClick={() => go('recursos')}>Financeiro e NFS-e</button></li>
              <li><button type="button" className="hv-flink" onClick={() => go('guaxi')}>Guaxi no WhatsApp</button></li>
            </ul>
          </div>
          <div>
            <h5>Para quem é</h5>
            <ul>
              <li><button type="button" className="hv-flink" onClick={() => go('para-quem')}>Veículos</button></li>
              <li><button type="button" className="hv-flink" onClick={() => go('para-quem')}>Agências</button></li>
              <li><button type="button" className="hv-flink" onClick={() => go('para-quem')}>Proprietários</button></li>
              <li><button type="button" className="hv-flink" onClick={() => go('para-quem')}>Anunciantes</button></li>
            </ul>
          </div>
          <div>
            <h5>Marketplace</h5>
            <ul>
              <li><button type="button" className="hv-flink" onClick={() => navigate('/')}>Encontrar pontos</button></li>
              <li><button type="button" className="hv-flink" onClick={() => navigate('/cadastro')}>Anunciar meus pontos</button></li>
              <li><button type="button" className="hv-flink" onClick={() => navigate('/marketplace/entrar')}>Entrar como anunciante</button></li>
            </ul>
          </div>
          <div>
            <h5>Empresa</h5>
            <ul>
              <li><button type="button" className="hv-flink" onClick={() => navigate('/planos')}>Preços</button></li>
              <li><button type="button" className="hv-flink" onClick={() => navigate('/contato')}>Contato</button></li>
              <li><a href={ONEMEDIA_WHATSAPP_HELLO} target="_blank" rel="noopener noreferrer">Suporte (WhatsApp)</a></li>
              <li><a href={`mailto:${ONEMEDIA_EMAIL}`}>{ONEMEDIA_EMAIL}</a></li>
              <li><button type="button" className="hv-flink" onClick={() => navigate('/status')}>Status do sistema</button></li>
            </ul>
          </div>
        </div>
        <div className="hv-fb">
          <span>© {new Date().getFullYear()} OneMedia · THIFI Soluções Digitais LTDA · CNPJ 66.703.366/0001-35 · Brasília-DF</span>
          <span className="hv-fb-links">
            <a
              href="/privacidade"
              onClick={(e) => {
                e.preventDefault();
                navigate('/privacidade?returnUrl=%2Fhome');
              }}
            >
              Privacidade
            </a>
            <a
              href="/termos"
              onClick={(e) => {
                e.preventDefault();
                navigate('/termos?returnUrl=%2Fhome');
              }}
            >
              Termos
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}

