import { ArrowLeft } from 'lucide-react';
import { useNavigation } from '../../contexts/NavigationContext';
import imgOnemediaLogo from 'figma:asset/4e6db870c03dccede5d3c65f6e7438ecda23a8e5.png';

/**
 * Topo simples das páginas avulsas do site (login, cadastro, contato, termos, privacidade):
 * logo à esquerda e um único botão de voltar à direita, sempre no mesmo formato.
 */
export function SiteSimpleHeader({
  onBack,
  backLabel = 'Voltar ao site',
  sticky = false,
}: {
  onBack?: () => void;
  backLabel?: string;
  sticky?: boolean;
}) {
  const navigate = useNavigation();
  return (
    <header
      className="bg-white/95 backdrop-blur-sm border-b border-gray-100"
      style={sticky ? { position: 'sticky', top: 0, zIndex: 50 } : undefined}
    >
      <div className="max-w-7xl mx-auto px-4 py-3 sm:px-6 sm:py-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate('/home')}
          className="flex items-center gap-3"
          aria-label="Ir para a página inicial institucional da OneMedia"
        >
          <img src={imgOnemediaLogo} alt="OneMedia" className="h-9 sm:h-12" />
        </button>
        <button
          type="button"
          onClick={onBack ?? (() => navigate('/home'))}
          className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:border-blue-300 hover:text-blue-600"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          {backLabel}
        </button>
      </div>
    </header>
  );
}
