import { useEffect, useState } from 'react';
import { ListChecks } from 'lucide-react';
import { readSelection, SELECTION_EVENT } from '../../lib/marketplaceSelection';
import { useNavigation } from '../../contexts/NavigationContext';

/** Botão flutuante "Sua seleção (N)" em todas as páginas do marketplace. */
export function MarketplaceSelectionBar() {
  const navigate = useNavigation();
  const [count, setCount] = useState(() => readSelection().length);

  useEffect(() => {
    const update = () => setCount(readSelection().length);
    window.addEventListener(SELECTION_EVENT, update);
    window.addEventListener('storage', update);
    return () => {
      window.removeEventListener(SELECTION_EVENT, update);
      window.removeEventListener('storage', update);
    };
  }, []);

  if (!count || window.location.pathname.startsWith('/marketplace/selecao')) return null;
  return (
    <button type="button" className="marketplace-selection-bar" onClick={() => navigate('/marketplace/selecao')}>
      <ListChecks aria-hidden="true" /> Sua seleção ({count}) · Enviar pedido
    </button>
  );
}
