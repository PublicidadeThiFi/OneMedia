import { useEffect } from 'react';
import { Mail } from 'lucide-react';
import { useNavigation } from '../../../contexts/NavigationContext';
import imgOnemediaLogo from 'figma:asset/4e6db870c03dccede5d3c65f6e7438ecda23a8e5.png';
import { ONEMEDIA_EMAIL, ONEMEDIA_INSTAGRAM, ONEMEDIA_WHATSAPP_HELLO } from './siteContacts';
import { LEGAL_COMPANY } from '../../../lib/legalTexts';
import { isAnalyticsConfigured, OPEN_CONSENT_EVENT } from '../../../lib/analytics';
import './home-v2.css';

/** Rodapé único do site público (Home, Marketplace e páginas institucionais). */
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
  const onHome = typeof window !== 'undefined' && window.location.pathname === '/';
  // Fora da Home, os atalhos de seção abrem a Home e rolam até a seção.
  const go = (id: string) => {
    const el = onHome ? document.getElementById(id) : null;
    if (el) el.scrollIntoView({ behavior: 'smooth' });
    else {
      try { window.sessionStorage.setItem('om-home-section', id); } catch { /* ignora */ }
      navigate('/');
    }
  };
  useEffect(() => {
    if (!onHome) return;
    let id: string | null = null;
    try { id = window.sessionStorage.getItem('om-home-section'); window.sessionStorage.removeItem('om-home-section'); } catch { /* ignora */ }
    if (!id) return;
    const t = window.setTimeout(() => document.getElementById(id as string)?.scrollIntoView({ behavior: 'smooth' }), 400);
    return () => window.clearTimeout(t);
  }, [onHome]);
  const returnUrl = typeof window !== 'undefined' ? encodeURIComponent(window.location.pathname + window.location.search) : '%2F';
  return (
    <footer className="hv hv-footer">
      <div className="hv-w">
        <div className="hv-fg">
          <div>
            <button type="button" className="hv-flink" onClick={() => navigate('/')} aria-label="Ir para a página inicial">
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
              <li><button type="button" className="hv-flink" onClick={() => navigate('/marketplace')}>Encontrar pontos</button></li>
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
          <span>
            © {new Date().getFullYear()} OneMedia · THIFI Soluções Digitais LTDA · CNPJ {LEGAL_COMPANY.cnpj}
            <br />
            {LEGAL_COMPANY.address}
          </span>
          <span className="hv-fb-links">
            {isAnalyticsConfigured() ? (
              <button type="button" className="hv-flink" onClick={() => window.dispatchEvent(new Event(OPEN_CONSENT_EVENT))}>
                Cookies
              </button>
            ) : null}
            <a
              href="/privacidade"
              onClick={(e) => {
                e.preventDefault();
                navigate(`/privacidade?returnUrl=${returnUrl}`);
              }}
            >
              Privacidade
            </a>
            <a
              href="/termos"
              onClick={(e) => {
                e.preventDefault();
                navigate(`/termos?returnUrl=${returnUrl}`);
              }}
            >
              Termos
            </a>
            <a
              href="/seguranca"
              onClick={(e) => {
                e.preventDefault();
                navigate(`/seguranca?returnUrl=${returnUrl}`);
              }}
            >
              Evite golpes
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}
