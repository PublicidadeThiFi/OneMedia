import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import MarketplaceSearchPage from './marketplace-search';
import { MarketplaceShell } from '../components/marketplace/MarketplaceShell';
import { MarketplaceCityLinks } from '../components/marketplace/MarketplaceCityLinks';
import { fetchMarketplaceHome } from '../lib/marketplaceApi';
import {
  CitiesByState,
  cityDescription,
  cityPath,
  citySearch,
  cityTitle,
  parseCityPath,
  resolveCity,
} from '../lib/marketplaceCities';
import { useNavigation } from '../contexts/NavigationContext';

/** Onda 6: página pública por cidade (/cidades/:uf/:cidade), indexada no Google. */
export default function MarketplaceCityPage() {
  const navigate = useNavigation();
  const parsed = parseCityPath(window.location.pathname);
  const [list, setList] = useState<CitiesByState | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetchMarketplaceHome({}, controller.signal)
      .then((home) => setList(home?.filters?.citiesByState ?? []))
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, []);

  const found = parsed && list ? resolveCity(list, parsed.uf, parsed.slug) : null;

  useEffect(() => {
    if (!found) return;
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute('content', cityDescription(found.state, found.city));
  }, [found?.state, found?.city]);

  if (found) {
    return (
      <MarketplaceSearchPage
        key={`${found.state}-${found.city}`}
        presetSearch={citySearch(found.state, found.city)}
        heading={cityTitle(found.state, found.city)}
        after={
          <section className="marketplace-city-links__wrap">
            <MarketplaceCityLinks list={list} current={cityPath(found.state, found.city)} />
          </section>
        }
      />
    );
  }

  const loading = !list && !failed;
  return (
    <MarketplaceShell pageTitle="Mídia exterior por cidade">
      <section className="marketplace-home-catalog">
        <div className="marketplace-home-catalog__inner">
          <div className="marketplace-home-state">
            <h1>{loading ? 'Carregando…' : 'Ainda não há pontos publicados nesta cidade'}</h1>
            {!loading && (
              <>
                <p>Veja as cidades com pontos disponíveis ou faça uma busca completa.</p>
                <button type="button" className="marketplace-button marketplace-button--primary" onClick={() => navigate('/buscar')}>
                  Buscar pontos <ArrowRight aria-hidden="true" />
                </button>
              </>
            )}
          </div>
          <MarketplaceCityLinks list={list} />
        </div>
      </section>
    </MarketplaceShell>
  );
}
