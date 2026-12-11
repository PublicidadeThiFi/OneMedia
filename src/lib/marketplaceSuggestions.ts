/** Textos sugeridos para a página pública do ponto no Marketplace (sem IA, sem custo). */
import type { MarketplacePointHighlight } from '../types/marketplace';

export type SuggestionPoint = {
  name: string;
  type: string;
  city: string | null;
  state: string | null;
};

export const CAMPAIGN_OPTIONS = [
  'Lançamento de produto',
  'Varejo e promoções',
  'Eventos e shows',
  'Imobiliário',
  'Educação e matrículas',
  'Saúde e bem-estar',
  'Automotivo',
  'Alimentação e delivery',
  'Campanhas institucionais',
  'Política e utilidade pública',
];

function place(p: SuggestionPoint) {
  return [p.city, p.state].filter(Boolean).join(' - ') || 'uma região estratégica';
}

function isDigital(p: SuggestionPoint) {
  return String(p.type || '').toUpperCase() === 'DOOH';
}

export function suggestShortDescription(p: SuggestionPoint): string {
  return isDigital(p)
    ? `Tela digital em ${place(p)}, com alta visibilidade e troca rápida de anúncios. Ideal para campanhas com várias peças ou horários diferentes.`
    : `Ponto de mídia exterior em ${place(p)}, com grande visibilidade para quem passa pela região. Ideal para fixar sua marca com presença contínua.`;
}

export function suggestLongDescription(p: SuggestionPoint): string {
  const where = place(p);
  return isDigital(p)
    ? [
        `${p.name} é uma tela digital localizada em ${where}.`,
        'A exibição é dinâmica: sua campanha pode alternar peças, mudar por horário e entrar no ar sem custo de impressão ou instalação.',
        'É uma boa escolha para promoções com prazo, lançamentos e marcas que querem testar mensagens diferentes.',
        'Consulte a disponibilidade de períodos e o tempo de exibição direto nesta página.',
      ].join('\n\n')
    : [
        `${p.name} é um ponto de mídia exterior localizado em ${where}.`,
        'Com exposição 24 horas, ele mantém sua marca visível para quem circula pela região todos os dias, a pé ou de carro.',
        'É uma boa escolha para reforçar marca, divulgar lançamentos e levar público para lojas e eventos próximos.',
        'Consulte os períodos disponíveis e os formatos de veiculação direto nesta página.',
      ].join('\n\n');
}

export function suggestCampaigns(p: SuggestionPoint): string[] {
  return isDigital(p)
    ? ['Varejo e promoções', 'Lançamento de produto', 'Eventos e shows', 'Alimentação e delivery']
    : ['Lançamento de produto', 'Campanhas institucionais', 'Imobiliário', 'Varejo e promoções'];
}

export function suggestHighlights(p: SuggestionPoint): MarketplacePointHighlight[] {
  return isDigital(p)
    ? [
        { title: 'Troca rápida de peças', description: 'Sua campanha entra no ar sem impressão nem instalação.', icon: null },
        { title: 'Programação por horário', description: 'Mostre mensagens diferentes ao longo do dia.', icon: null },
        { title: 'Comprovação de exibição', description: 'Relatórios do que foi exibido.', icon: null },
      ]
    : [
        { title: 'Exposição 24 horas', description: 'Sua marca visível dia e noite.', icon: null },
        { title: 'Localização estratégica', description: `Ponto em ${place(p)}.`, icon: null },
        { title: 'Comprovação com fotos', description: 'Fotos da instalação e do checking da campanha.', icon: null },
      ];
}
