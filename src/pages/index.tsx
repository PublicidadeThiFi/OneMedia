import { ArrowRight } from 'lucide-react';
import { useNavigation } from '../contexts/NavigationContext';
import { Pricing } from '../components/landing/Pricing';
import { GuaxiShowcase } from '../components/landing/GuaxiShowcase';
import { usePublicTrialDays } from '../hooks/usePublicTrialDays';
import {
  HomeAudience,
  HomeFAQ,
  HomeFeatures,
  HomeFinalCTA,
  HomeFlow,
  HomeFooter,
  HomeHero,
  HomeOni,
  HomeSecurity,
} from '../components/landing/home/HomeSections';
import imgOnemediaLogo from 'figma:asset/4e6db870c03dccede5d3c65f6e7438ecda23a8e5.png';

/**
 * Home institucional (/home).
 * Ordem: abertura do Guaxi (GuaxiShowcase, não mexer), hero, para quem é,
 * fluxo do pedido ao recebimento, recursos, Oni no WhatsApp, planos,
 * segurança, perguntas frequentes, chamada final e rodapé.
 * As seções novas ficam em components/landing/home (CSS próprio "hv-").
 */
export default function Home() {
  const navigate = useNavigation();
  const trialDays = usePublicTrialDays();
  const trialCtaLabel = trialDays ? `Teste grátis por ${trialDays} dias` : 'Teste grátis';

  return (
    <div className="min-h-screen bg-white hv">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 bg-white/95 backdrop-blur-sm z-50 border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between institutional-header-inner">
          <button
            type="button"
            onClick={() => navigate('/home')}
            className="flex items-center gap-3"
            aria-label="Ir para a página inicial institucional da OneMedia"
          >
            <img src={imgOnemediaLogo} alt="OneMedia" className="h-12 institutional-header-logo" />
          </button>

          <nav className="institutional-header-nav">
            <a href="#recursos" className="text-gray-700 hover:text-blue-600 transition-colors">Produtos</a>
            <a href="#para-quem" className="text-gray-700 hover:text-blue-600 transition-colors">Para quem é</a>
            <a href="#oni" className="text-gray-700 hover:text-blue-600 transition-colors">Oni no WhatsApp</a>
            <a href="#planos" className="text-gray-700 hover:text-blue-600 transition-colors">Preços</a>
          </nav>

          <div className="flex items-center gap-4 institutional-header-actions">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="text-blue-700 hover:text-blue-800 transition-colors font-medium institutional-marketplace-link"
            >
              <span className="institutional-marketplace-full">Encontrar pontos</span>
              <span className="institutional-marketplace-short">Pontos</span>
            </button>
            <button
              onClick={() => navigate('/login')}
              className="text-gray-700 hover:text-blue-600 transition-colors institutional-login-link"
            >
              Iniciar sessão
            </button>
            <button
              onClick={() => navigate('/contato')}
              className="hidden md:flex items-center gap-2 px-6 py-2.5 border border-blue-600 text-blue-600 rounded-full hover:bg-blue-50 transition-colors"
            >
              Ver demonstração
            </button>
            <button
              onClick={() => navigate('/cadastro')}
              className="flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-blue-500 to-blue-700 text-white rounded-full hover:shadow-lg transition-all institutional-trial-button"
            >
              <span className="institutional-trial-short">Teste grátis</span>
              <span className="institutional-trial-full">{trialCtaLabel}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Abertura: logo OneMedia + Guaxi + painel de LED (seção própria) */}
      <GuaxiShowcase />

      <HomeHero />
      <HomeAudience />
      <HomeFlow />
      <HomeFeatures />
      <HomeOni />
      <Pricing variant="home" />
      <HomeSecurity />
      <HomeFAQ />
      <HomeFinalCTA />
      <HomeFooter />
    </div>
  );
}
