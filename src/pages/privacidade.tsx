import { ArrowRight, Shield } from 'lucide-react';
import { LegalSections } from '../components/legal/LegalSections';
import { PRIVACY_SECTIONS, LEGAL_UPDATED_AT } from '../lib/legalTexts';
import { useNavigation } from '../contexts/NavigationContext';
import { appendInternalReturnUrl, readInternalReturnUrl } from '../lib/internalReturnUrl';
import { SiteSimpleHeader } from '../components/site/SiteSimpleHeader';
import { HomeFooter } from '../components/landing/home/SiteFooter';

export default function Privacidade() {
  const navigate = useNavigation();
  const returnUrl = readInternalReturnUrl('/home');

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-blue-50">
      <SiteSimpleHeader sticky onBack={() => navigate(returnUrl)} />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-16">
        {/* Hero Section */}
        <div className="text-center mb-8 sm:mb-12">
          <div className="inline-flex items-center justify-center w-14 h-14 sm:w-20 sm:h-20 rounded-3xl shadow-xl mb-5" style={{ background: 'linear-gradient(135deg, #3b82f6, #2563eb)' }}>
            <Shield className="w-7 h-7 sm:w-10 sm:h-10 text-white" />
          </div>
          <h1 className="text-2xl sm:text-4xl lg:text-5xl font-semibold text-gray-900 mb-3 sm:mb-4">
            Política de Privacidade
          </h1>
          <p className="text-base sm:text-xl text-gray-600 max-w-2xl mx-auto">
            Sua privacidade é fundamental para nós. Conheça como protegemos e gerenciamos seus dados.
          </p>
        </div>
        
        <LegalSections sections={PRIVACY_SECTIONS} />

        {/* Footer Info */}
        <div className="mt-12 text-center">
          <div className="inline-flex items-center gap-2 px-6 py-3 bg-white rounded-full shadow-lg border border-gray-200">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
            <p className="text-sm text-gray-600">
              Última atualização: <span className="font-medium text-gray-900">{LEGAL_UPDATED_AT}</span>
            </p>
          </div>
        </div>

        <nav className="mt-8 flex flex-wrap items-center justify-center gap-3 text-sm" aria-label="Documentos legais">
          <button
            type="button"
            onClick={() => navigate(appendInternalReturnUrl('/termos', returnUrl))}
            className="rounded-full border border-gray-200 bg-white px-5 py-2.5 font-medium text-gray-700 transition-colors hover:border-blue-300 hover:text-blue-600"
          >
            Termos de Uso
          </button>
        </nav>

        {/* CTA Button */}
        <div className="mt-12 text-center">
          <button
            onClick={() => {
              navigate('/cadastro');
            }}
            className="inline-flex items-center gap-2 text-white px-8 py-4 rounded-full hover:shadow-xl transition-all text-lg font-medium"
            style={{ background: 'linear-gradient(90deg, #2563eb, #1d4ed8)' }}
          >
            Começar teste grátis
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </main>
      <HomeFooter />
    </div>
  );
}