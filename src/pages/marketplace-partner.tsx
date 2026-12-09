import MarketplaceSearchPage from './marketplace-search';
import { parsePartnerPath } from '../lib/marketplaceCities';

/**
 * Onda 6 (marketplace como porta única): vitrine do exibidor.
 * Mostra só os pontos publicados desse exibidor, com a busca, o mapa e o pedido do marketplace.
 */
export default function MarketplacePartnerPage() {
  const id = parsePartnerPath(window.location.pathname);
  return <MarketplaceSearchPage key={id ?? 'none'} presetSearch={id ? `?partner=${id}` : ''} />;
}
