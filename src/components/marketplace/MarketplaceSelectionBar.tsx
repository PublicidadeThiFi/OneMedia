import { useEffect, useState } from 'react';
import { ListChecks } from 'lucide-react';
import { readSelection, SELECTION_EVENT } from '../../lib/marketplaceSelection';
import { useNavigation } from '../../contexts/NavigationContext';
import { MENU_CART_UPDATED_EVENT, getCartCount } from '../../lib/menuCart';
import { readMenuCartOrigin } from '../../lib/menuMarketplaceBridge';

/** Pontos da seleção do marketplace + itens do carrinho do cardápio (quando entram no pedido único). */
function countOrderItems(): number {
  let menu = 0;
  try {
    menu = readMenuCartOrigin() ? getCartCount() : 0;
  } catch {
    menu = 0;
  }
  return readSelection().length + menu;
}

/** Botão flutuante "Sua seleção (N)" em todas as páginas do marketplace. */
export function MarketplaceSelectionBar() {
  const navigate = useNavigation();
  const [count, setCount] = useState(() => countOrderItems());

  useEffect(() => {
    const update = () => setCount(countOrderItems());
    window.addEventListener(SELECTION_EVENT, update);
    window.addEventListener('storage', update);
    window.addEventListener(MENU_CART_UPDATED_EVENT, update);
    return () => {
      window.removeEventListener(MENU_CART_UPDATED_EVENT, update);
      window.removeEventListener(SELECTION_EVENT, update);
      window.removeEventListener('storage', update);
    };
  }, []);

  if (!count || window.location.pathname.startsWith('/marketplace/selecao')) return null;
  return (
    <button type="button" className="marketplace-selection-bar" onClick={() => navigate('/marketplace/selecao')}>
      <ListChecks aria-hidden="true" /> Seu pedido ({count}) · Enviar
    </button>
  );
}
