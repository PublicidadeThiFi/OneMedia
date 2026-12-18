import { Mail, MessageCircle } from 'lucide-react';
import { useNavigation } from '../contexts/NavigationContext';
import { readInternalReturnUrl } from '../lib/internalReturnUrl';
import { HomeFooter } from '../components/landing/home/SiteFooter';
import { SiteSimpleHeader } from '../components/site/SiteSimpleHeader';

export default function Contato() {
  const navigate = useNavigation();
  const returnUrl = readInternalReturnUrl('/home');

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <SiteSimpleHeader onBack={() => navigate(returnUrl)} />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-16 lg:py-24">
        <div className="text-center mb-8 sm:mb-12">
          <h1 className="text-2xl sm:text-4xl lg:text-5xl font-semibold text-gray-900 mb-3 sm:mb-5">Fale com nosso time comercial</h1>
          <p className="text-base sm:text-xl text-gray-600 max-w-2xl mx-auto">
            Interessado no plano Enterprise ou tem dúvidas? Entre em contato conosco.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6 mb-12">
          {/* Email */}
          <a
            href="mailto:thifi.contato.oficial@gmail.com"
            className="bg-white rounded-2xl p-5 sm:p-8 border-2 border-gray-200 hover:border-blue-600 transition-all hover:shadow-xl group"
          >
            <div className="w-12 h-12 sm:w-16 sm:h-16 bg-blue-50 rounded-2xl flex items-center justify-center mb-4 sm:mb-5 group-hover:bg-gradient-to-br group-hover:from-blue-600 group-hover:to-blue-700 transition-all shadow-lg shadow-transparent group-hover:shadow-blue-500/30">
              <Mail className="w-6 h-6 sm:w-8 sm:h-8 text-blue-600 group-hover:text-white transition-colors" />
            </div>
            <h3 className="text-base sm:text-xl font-semibold text-gray-900 mb-2">E-mail</h3>
            <p className="text-sm sm:text-base text-gray-600 mb-3 sm:mb-4">Envie um e-mail para nossa equipe comercial</p>
            <p className="text-blue-600 font-medium text-sm sm:text-base group-hover:text-blue-700">thifi.contato.oficial@gmail.com</p>
          </a>

          {/* WhatsApp */}
          <a
            href="https://wa.me/5561982541672"
            target="_blank"
            rel="noopener noreferrer"
            className="bg-white rounded-2xl p-5 sm:p-8 border-2 border-gray-200 hover:border-blue-600 transition-all hover:shadow-xl group"
          >
            <div className="w-12 h-12 sm:w-16 sm:h-16 bg-blue-50 rounded-2xl flex items-center justify-center mb-4 sm:mb-5 group-hover:bg-gradient-to-br group-hover:from-blue-600 group-hover:to-blue-700 transition-all shadow-lg shadow-transparent group-hover:shadow-blue-500/30">
              <MessageCircle className="w-6 h-6 sm:w-8 sm:h-8 text-blue-600 group-hover:text-white transition-colors" />
            </div>
            <h3 className="text-base sm:text-xl font-semibold text-gray-900 mb-2">WhatsApp</h3>
            <p className="text-sm sm:text-base text-gray-600 mb-3 sm:mb-4">Fale diretamente com nosso time</p>
            <p className="text-blue-600 font-medium text-sm sm:text-base group-hover:text-blue-700">(61) 98254-1672</p>
          </a>
        </div>

      </main>
      <HomeFooter />
    </div>
  );
}