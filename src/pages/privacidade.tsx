import { ArrowLeft, Shield } from 'lucide-react';
import { LegalSections } from '../components/legal/LegalSections';
import { PRIVACY_SECTIONS, LEGAL_UPDATED_AT } from '../lib/legalTexts';
import { useNavigation } from '../contexts/NavigationContext';
import { appendInternalReturnUrl, readInternalReturnUrl } from '../lib/internalReturnUrl';
import imgOnemediaLogo from '../assets/4e6db870c03dccede5d3c65f6e7438ecda23a8e5.png';

export default function Privacidade() {
  const navigate = useNavigation();
  const returnUrl = readInternalReturnUrl('/home');

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-blue-50">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-md border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-20 flex items-center justify-between">
          <button type="button" onClick={() => navigate('/home')} className="flex items-center gap-3 group" aria-label="Ir para a página inicial institucional da OneMedia">
            <img src={imgOnemediaLogo} alt="OneMedia" className="h-7 sm:h-10 transition-transform group-hover:scale-105" />
          </button>
          <button
            onClick={() => navigate(returnUrl)}
            className="flex items-center gap-2 text-sm text-gray-600 hover:text-[#4F46E5] transition-colors px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg hover:bg-gray-50"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar ao site
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-16">
        {/* Hero Section */}
        <div className="text-center mb-8 sm:mb-12">
          <div className="inline-flex items-center justify-center w-14 h-14 sm:w-20 sm:h-20 bg-gradient-to-br from-blue-500 to-blue-600 rounded-3xl shadow-xl mb-5">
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
            className="rounded-full border border-gray-200 bg-white px-5 py-2.5 font-medium text-gray-700 transition-colors hover:border-indigo-300 hover:text-indigo-700"
          >
            Termos de Uso
          </button>
          <button
            type="button"
            onClick={() => navigate(returnUrl)}
            className="rounded-full border border-gray-200 bg-white px-5 py-2.5 font-medium text-gray-700 transition-colors hover:border-indigo-300 hover:text-indigo-700"
          >
            Voltar para a página anterior
          </button>
        </nav>

        {/* CTA Button */}
        <div className="mt-12 text-center">
          <button
            onClick={() => {
              navigate('/cadastro');
            }}
            className="inline-flex items-center gap-2 bg-gradient-to-r from-blue-500 to-blue-600 text-white px-8 py-4 rounded-full hover:shadow-xl hover:scale-105 transition-all text-lg font-medium"
          >
            Começar teste grátis
            <ArrowLeft className="w-5 h-5 rotate-180" />
          </button>
        </div>
      </main>
    </div>
  );
}