import { exclusiveMenuPointsCount, marketplacePartnerPath } from '../../../lib/menuMarketplaceBridge';

type MenuMarketplaceStripProps = {
  companyName: string;
  partnerId: string;
  publishedPointsCount: number;
  totalPoints: number;
};

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

/** Onda 6: liga o cardápio à vitrine do exibidor no marketplace. */
export function MenuMarketplaceStrip({ companyName, partnerId, publishedPointsCount, totalPoints }: MenuMarketplaceStripProps) {
  const href = marketplacePartnerPath(partnerId);
  if (!href) return null;
  const exclusive = exclusiveMenuPointsCount(totalPoints, publishedPointsCount);
  return (
    <section className="menu-marketplace-strip" aria-label="Vitrine no marketplace">
      <div>
        <strong>{companyName} também está no Marketplace OneMedia.</strong>
        <p>
          {plural(publishedPointsCount, 'ponto deste cardápio aparece', 'pontos deste cardápio aparecem')} na vitrine, com mapa e pedido de
          vários pontos de uma vez.
          {exclusive > 0 ? ` ${plural(exclusive, 'ponto é exclusivo', 'pontos são exclusivos')} deste link.` : ''}
        </p>
      </div>
      <a className="menu-marketplace-strip-button" href={href}>
        Ver vitrine no marketplace
      </a>
    </section>
  );
}
