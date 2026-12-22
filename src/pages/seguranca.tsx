import { ShieldCheck } from 'lucide-react';
import { LegalSections } from '../components/legal/LegalSections';
import { ONEMEDIA_EMAIL, ONEMEDIA_WHATSAPP } from '../components/landing/home/siteContacts';
import { HomeFooter } from '../components/landing/home/SiteFooter';
import { SiteSimpleHeader } from '../components/site/SiteSimpleHeader';
import { useNavigation } from '../contexts/NavigationContext';
import { readInternalReturnUrl } from '../lib/internalReturnUrl';
import { LEGAL_COMPANY, type LegalSection } from '../lib/legalTexts';

const SECTIONS: LegalSection[] = [
  {
    title: 'O que a OneMedia nunca pede',
    highlight: true,
    bullets: [
      'Sua senha, por e-mail, WhatsApp ou telefone.',
      'O código da verificação em duas etapas ou os códigos de recuperação.',
      'O número completo do cartão ou o código de segurança por mensagem.',
      'Que você instale um programa para "liberar" ou "desbloquear" a conta.',
    ],
  },
  {
    title: 'Como conferir se é a OneMedia',
    bullets: [
      'Site e painel: o endereço é sempre onemediaap.com.br. Confira a barra do navegador antes de digitar a senha.',
      'E-mail: nossas mensagens automáticas saem de um endereço que termina em @onemediaap.com.br. O nome que aparece pode ser copiado, então confira o endereço completo.',
      `Suporte por WhatsApp: ${LEGAL_COMPANY.whatsapp}.`,
      'Pagamento da assinatura: é feito em uma página do Asaas, nosso parceiro de pagamentos, com endereço que termina em asaas.com. Você chega nela pelo nosso site ou pelo painel.',
    ],
    after: [
      'Se um exibidor ou fornecedor cobrar você por fora da plataforma, confirme os dados do pagamento com a empresa por um contato que você já conhece.',
    ],
  },
  {
    title: 'Sinais de golpe',
    bullets: [
      'Pressa ou ameaça, como "sua conta será bloqueada hoje".',
      'Endereço parecido com o nosso, mas com letras trocadas ou outro final.',
      'Aviso de que a conta ou a chave Pix para pagamento mudou.',
      'Anexo ou link que você não esperava.',
    ],
  },
  {
    title: 'Recebeu algo suspeito?',
    bullets: [
      'Não clique, não responda e não pague.',
      'Abra o painel digitando onemediaap.com.br no navegador e veja se o aviso também está lá.',
      'Envie um print para o nosso suporte. Nós dizemos se a mensagem é nossa.',
    ],
  },
  {
    title: 'Se você já clicou ou informou a senha',
    bullets: [
      'Troque a senha agora, em "Esqueci minha senha", na tela de entrada.',
      'Ative a verificação em duas etapas no seu perfil.',
      'Se usa a mesma senha em outros sites, troque neles também.',
      'Se informou dados do cartão ou fez um pagamento, avise o seu banco.',
      'Fale com o nosso suporte para verificarmos a conta.',
    ],
  },
];

export default function Seguranca() {
  const navigate = useNavigation();
  const returnUrl = readInternalReturnUrl('/home');

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-blue-50">
      <SiteSimpleHeader sticky onBack={() => navigate(returnUrl)} />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-16">
        <div className="text-center mb-8 sm:mb-12">
          <div className="inline-flex items-center justify-center w-14 h-14 sm:w-20 sm:h-20 rounded-3xl shadow-xl mb-5" style={{ background: 'linear-gradient(135deg, #3b82f6, #2563eb)' }}>
            <ShieldCheck className="w-7 h-7 sm:w-10 sm:h-10 text-white" />
          </div>
          <h1 className="text-2xl sm:text-4xl lg:text-5xl font-semibold text-gray-900 mb-3 sm:mb-4">
            Como reconhecer uma mensagem da OneMedia
          </h1>
          <p className="text-base sm:text-xl text-gray-600 max-w-2xl mx-auto">
            Golpistas podem usar o nome de empresas conhecidas. Veja como conferir se o contato é mesmo nosso.
          </p>
        </div>

        <LegalSections sections={SECTIONS} />

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3 text-sm">
          <a
            href={ONEMEDIA_WHATSAPP}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full border border-gray-200 bg-white px-5 py-2.5 font-medium text-gray-700 transition-colors hover:border-blue-300 hover:text-blue-600"
          >
            Falar com o suporte
          </a>
          <a
            href={`mailto:${ONEMEDIA_EMAIL}`}
            className="rounded-full border border-gray-200 bg-white px-5 py-2.5 font-medium text-gray-700 transition-colors hover:border-blue-300 hover:text-blue-600"
          >
            Enviar e-mail
          </a>
        </div>
      </main>
      <HomeFooter />
    </div>
  );
}
