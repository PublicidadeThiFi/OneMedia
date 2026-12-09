import { MapPin } from 'lucide-react';
import { CitiesByState, cityPath } from '../../lib/marketplaceCities';
import { useNavigation } from '../../contexts/NavigationContext';

/** Links para as páginas de cidade (ajuda o Google a achar cada uma). */
export function MarketplaceCityLinks({ list, current }: { list?: CitiesByState | null; current?: string }) {
  const navigate = useNavigation();
  const entries = (list ?? []).flatMap((e) => e.cities.map((city) => ({ state: e.state, city, href: cityPath(e.state, city) })));
  if (!entries.length) return null;
  return (
    <nav className="marketplace-city-links" aria-label="Mídia exterior por cidade">
      <h2>Mídia exterior por cidade</h2>
      <ul>
        {entries.map((e) => (
          <li key={e.href}>
            <a
              href={e.href}
              aria-current={current === e.href ? 'page' : undefined}
              onClick={(ev) => {
                if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button !== 0) return;
                ev.preventDefault();
                navigate(e.href);
              }}
            >
              <MapPin aria-hidden="true" /> {e.city} - {e.state}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
