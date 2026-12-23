import { useRef } from 'react';
import { ArrowRight, MessageCircle, Play } from 'lucide-react';
import { SiteSimpleHeader } from '../components/site/SiteSimpleHeader';
import { HomeFooter } from '../components/landing/home/SiteFooter';
import { ONEMEDIA_WHATSAPP } from '../components/landing/home/siteContacts';
import { useNavigation } from '../contexts/NavigationContext';
import '../components/landing/home/home-v2.css';
import './demonstracao.css';

/** Página do vídeo de demonstração (aprovado em 23/12/2026). */
const WHATSAPP_DEMO = `${ONEMEDIA_WHATSAPP}?text=${encodeURIComponent(
  'Olá! Vi o vídeo de demonstração da OneMedia e quero saber mais. Minha empresa é: ',
)}`;

// [segundo em que a parte começa no vídeo, título, resumo]
const CHAPTERS: Array<[number, string, string]> = [
  [5, 'Inventário', 'Todos os pontos com foto, faces e preço.'],
  [13, 'Importar planilha', 'Excel ou CSV, sem cadastrar um por um.'],
  [25, 'Mapa', 'O que está livre e o que está ocupado.'],
  [30, 'Proposta', 'Cliente, período e pontos em poucos passos.'],
  [47, 'Aprovação no celular', 'O cliente confere e assina pelo link.'],
  [58, 'PI da agência', 'A IA lê o arquivo e você confere.'],
  [71, 'Conversa com o cliente', 'Ligada a cada proposta e campanha.'],
  [79, 'Campanha', 'Fotos com data e local para comprovar.'],
  [89, 'Cobrança', 'Pix, boleto ou cartão pela sua conta Asaas.'],
  [98, 'Telas digitais', 'Programação e aviso de tela sem conexão.'],
  [111, 'Guaxi no WhatsApp', 'Na assinatura Pro, Scale e Enterprise.'],
  [120, 'Painel', 'Faturamento, ocupação e contas a receber.'],
];

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export default function Demonstracao() {
  const navigate = useNavigation();
  const video = useRef<HTMLVideoElement>(null);

  const playFrom = (seconds: number) => {
    const el = video.current;
    if (!el) return;
    el.currentTime = seconds;
    el.scrollIntoView({ block: 'center' });
    // O navegador pode recusar tocar sozinho; os controles continuam na tela.
    void el.play().catch(() => undefined);
  };

  return (
    <div className="min-h-screen bg-white hv">
      <SiteSimpleHeader sticky backLabel="Ver o site" />
      <main>
        <section className="hv-sec dm-hero">
          <div className="hv-w hv-center">
            <p className="hv-eyebrow">Demonstração</p>
            <h1>Veja a OneMedia <span className="hv-grad">funcionando</span></h1>
            <p className="hv-lead">Do cadastro dos pontos à cobrança, em pouco mais de 2 minutos.</p>
            <video ref={video} className="dm-video" controls playsInline preload="metadata" poster="/video/capa.webp" width={1600} height={900}>
              <source src="/video/onemedia-demonstracao.mp4" type="video/mp4" />
              <track kind="captions" src="/video/onemedia-demonstracao.vtt" srcLang="pt-BR" label="Português" />
            </video>
            <p className="dm-note">As empresas, pessoas e valores do vídeo são fictícios.</p>
            <div className="hv-actions dm-center">
              <button type="button" className="hv-btn hv-btn-primary" onClick={() => navigate('/cadastro')}>
                Testar grátis por 14 dias <ArrowRight size={18} aria-hidden="true" />
              </button>
              <a className="hv-btn hv-btn-outline" href={WHATSAPP_DEMO} target="_blank" rel="noopener noreferrer">
                <MessageCircle size={18} aria-hidden="true" /> Falar no WhatsApp
              </a>
            </div>
            <p className="dm-note">Sem cartão. Você só paga se decidir assinar.</p>
          </div>
        </section>

        <section className="hv-sec dm-soft">
          <div className="hv-w">
            <h2 className="hv-h2">Vá direto ao que interessa</h2>
            <ul className="dm-list">
              {CHAPTERS.map(([start, title, text]) => (
                <li key={title}>
                  <button type="button" onClick={() => playFrom(start)}>
                    <span className="dm-play"><Play size={18} aria-hidden="true" /></span>
                    <span className="dm-text"><strong>{title}</strong><span>{text}</span></span>
                    <span className="dm-time">{clock(start)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>
      <HomeFooter />
    </div>
  );
}
