import { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Globe,
  ImageOff,
  List,
  Mail,
  Map as MapIcon,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  X,
} from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapContainer, Marker, TileLayer, Tooltip, useMap } from 'react-leaflet';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../ui/dialog';
import { ImageWithFallback } from '../figma/ImageWithFallback';
import { MediaType, PromotionDiscountType, type PromotionPayload } from '../../types';
import { usePublicMediaKit } from '../../hooks/usePublicMediaKit';
import {
  computeCatalogCardPriceSummary,
  getPublicMediaKitPointMediaGallery,
  getPublicMediaKitPointPrimaryImage,
  getPublicMediaKitUnitEffectivePrice,
  normalizeAvailability,
  normalizeUnitAvailability,
  type Availability,
  type PriceKind,
  type PublicMediaKitPoint,
} from '../../lib/publicMediaKit';
import { resolveUploadsUrl } from '../../lib/format';
import { coordsOf } from '../../lib/mapCoords';
import './public-media-kit.css';

const ONE_MEDIA_LOGO_SRC = '/figma-assets/4e6db870c03dccede5d3c65f6e7438ecda23a8e5.png';

const TYPE_LABELS: Record<string, string> = { OOH: 'Mídia fixa', DOOH: 'Tela digital' };
const ENVIRONMENT_LABELS: Record<string, string> = { OUTDOOR: 'Ambiente externo', INDOOR: 'Ambiente interno' };
const PRICE_LABELS: Array<[PriceKind, string]> = [
  ['month', 'por mês'],
  ['week', 'por bissemana'],
];
const AVAILABILITY_TONE: Record<Availability, string> = { Disponível: 'ok', Parcial: 'part', Ocupado: 'busy' };
const AVAILABILITY_LABELS: Record<Availability, string> = {
  Disponível: 'Disponível',
  Parcial: 'Algumas faces livres',
  Ocupado: 'Ocupado',
};

const formatInteger = (value: number) => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 }).format(value);
const formatMoney = (value: number) =>
  new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);

function applyPromotion(price: number, promo?: PromotionPayload | null): number {
  const value = Number(promo?.discountValue ?? 0);
  if (!promo || !Number.isFinite(value) || value <= 0) return price;
  const next = promo.discountType === PromotionDiscountType.PERCENT ? price * (1 - value / 100) : price - value;
  return Math.max(0, Math.round(next * 100) / 100);
}

function promotionLabel(promo: PromotionPayload): string {
  const value = Number(promo.discountValue ?? 0);
  return promo.discountType === PromotionDiscountType.PERCENT ? `${value}% de desconto` : `${formatMoney(value)} de desconto`;
}

function addressOf(point: PublicMediaKitPoint): string {
  const street = [point.addressStreet, point.addressNumber].filter(Boolean).join(', ');
  const city = [point.addressCity, point.addressState].filter(Boolean).join('/');
  return [street, point.addressDistrict, city].filter(Boolean).join(' · ');
}

/** Sem faces cadastradas não dá para afirmar se o ponto está livre. */
function availabilityOf(point: PublicMediaKitPoint): Availability | null {
  const units = point.unitsCount ?? point.units?.length ?? 0;
  return units > 0 ? normalizeAvailability(point) : null;
}

function siteHref(site: string): string {
  return /^https?:\/\//i.test(site) ? site : `https://${site}`;
}

function whatsappHref(phone: string, companyName: string): string | null {
  const digits = phone.replace(/\D/g, '').replace(/^0+/, '');
  const national = digits.startsWith('55') && digits.length > 11 ? digits.slice(2) : digits;
  // Celular brasileiro: DDD + 9 dígitos começando com 9. Telefone fixo fica só com "ligar".
  if (!/^\d{2}9\d{8}$/.test(national)) return null;
  return `https://wa.me/55${national}?text=${encodeURIComponent(`Olá! Vi o Mídia Kit da ${companyName} e quero saber mais sobre os pontos.`)}`;
}

function PointPrices({ point }: { point: PublicMediaKitPoint }) {
  const prices = PRICE_LABELS.map(([kind, label]) => ({ label, ...computeCatalogCardPriceSummary(point, kind) })).filter(
    (price) => price.startingFrom !== null,
  );
  if (!prices.length) return <p className="mkp-price"><strong>Preço sob consulta</strong></p>;
  return (
    <div className="mkp-prices">
      {prices.map((price) => {
        const base = price.startingFrom as number;
        const final = applyPromotion(base, point.promotion);
        return (
          <p key={price.label} className="mkp-price">
            {price.isStartingFrom ? <span>A partir de </span> : null}
            {final < base ? <s>{formatMoney(base)}</s> : null}
            <strong>{formatMoney(final)}</strong> <span>{price.label}</span>
          </p>
        );
      })}
    </div>
  );
}

function PointPhoto({ point }: { point: PublicMediaKitPoint }) {
  const src = getPublicMediaKitPointPrimaryImage(point);
  return src ? (
    <ImageWithFallback src={src} alt={`Foto de ${point.name}`} className="mkp-photo-img" loading="lazy" />
  ) : (
    <span className="mkp-nophoto"><ImageOff size={24} aria-hidden="true" /> Sem foto</span>
  );
}

const pinIcon = (active: boolean) =>
  L.divIcon({ className: `mkp-pin${active ? ' is-active' : ''}`, html: '<i></i>', iconSize: [28, 36], iconAnchor: [14, 34] });

function FitPoints({ points }: { points: PublicMediaKitPoint[] }) {
  const map = useMap();
  useEffect(() => {
    const fit = () => {
      map.invalidateSize({ pan: false });
      const coords = points.map(coordsOf).filter((c): c is [number, number] => c !== null);
      if (coords.length === 1) map.setView(coords[0], 15, { animate: false });
      else if (coords.length > 1) map.fitBounds(coords, { padding: [36, 36], maxZoom: 15, animate: false });
    };
    // Refaz o enquadramento quando o mapa aparece ou muda de tamanho (aba Mapa no celular).
    const observer = new ResizeObserver(fit);
    observer.observe(map.getContainer());
    fit();
    return () => observer.disconnect();
  }, [map, points]);
  return null;
}

function PointsMap({
  points,
  activeId,
  onSelect,
  scrollWheelZoom = true,
}: {
  points: PublicMediaKitPoint[];
  activeId?: string | null;
  onSelect?: (point: PublicMediaKitPoint) => void;
  scrollWheelZoom?: boolean;
}) {
  return (
    <MapContainer center={[-14.2, -51.9]} zoom={4} scrollWheelZoom={scrollWheelZoom} className="mkp-leaflet">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FitPoints points={points} />
      {points.map((point) => {
        const coords = coordsOf(point);
        if (!coords) return null;
        return (
          <Marker
            key={point.id}
            position={coords}
            icon={pinIcon(point.id === activeId)}
            title={point.name}
            eventHandlers={onSelect ? { click: () => onSelect(point) } : undefined}
          >
            <Tooltip direction="top" offset={[0, -32]}>{point.name}</Tooltip>
          </Marker>
        );
      })}
    </MapContainer>
  );
}

function PointGallery({ point }: { point: PublicMediaKitPoint }) {
  const items = useMemo(() => getPublicMediaKitPointMediaGallery(point), [point]);
  const [index, setIndex] = useState(0);
  const current = items[index];
  if (!current) return <div className="mkp-gallery"><PointPhoto point={point} /></div>;
  const move = (step: number) => setIndex((i) => (i + step + items.length) % items.length);
  return (
    <div className="mkp-gallery">
      {current.kind === 'video' ? (
        <video key={current.url} src={resolveUploadsUrl(current.url) ?? current.url} controls playsInline preload="metadata" />
      ) : (
        <ImageWithFallback key={current.url} src={current.url} alt={`${point.name}, foto ${index + 1}`} className="mkp-photo-img" />
      )}
      {items.length > 1 ? (
        <>
          <button type="button" className="mkp-arrow mkp-arrow--l" aria-label="Foto anterior" onClick={() => move(-1)}><ChevronLeft size={20} /></button>
          <button type="button" className="mkp-arrow mkp-arrow--r" aria-label="Próxima foto" onClick={() => move(1)}><ChevronRight size={20} /></button>
          <span className="mkp-count">{index + 1} de {items.length}</span>
        </>
      ) : null}
    </div>
  );
}

function PointDetails({ point }: { point: PublicMediaKitPoint }) {
  const availability = availabilityOf(point);
  const coords = coordsOf(point);
  const units = (point.units ?? []).filter((unit) => unit.isActive !== false);
  const mapPoints = useMemo(() => [point], [point]);
  const facts = [
    ['Tipo', [TYPE_LABELS[point.type] ?? point.type, point.subcategory].filter(Boolean).join(' · ')],
    ['Ambiente', point.environment ? ENVIRONMENT_LABELS[point.environment] ?? point.environment : ''],
    ['Pessoas por dia (estimativa)', point.dailyImpressions ? formatInteger(Number(point.dailyImpressions)) : ''],
  ].filter(([, value]) => value);

  return (
    <div className="mkp-details">
      <div className="mkp-details-media">
        <PointGallery key={point.id} point={point} />
        {coords ? <div className="mkp-minimap"><PointsMap points={mapPoints} scrollWheelZoom={false} /></div> : null}
      </div>
      <div className="mkp-details-info">
        <div className="mkp-tags">
          {availability ? <span className={`mkp-tag mkp-tag--${AVAILABILITY_TONE[availability]}`}>{AVAILABILITY_LABELS[availability]}</span> : null}
          {point.promotion ? <span className="mkp-tag mkp-tag--promo">{promotionLabel(point.promotion)}</span> : null}
        </div>
        <PointPrices point={point} />
        {point.description ? <p className="mkp-desc">{point.description}</p> : null}
        <dl className="mkp-facts">
          {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
        {units.length ? (
          <div className="mkp-units">
            <h3>{point.type === MediaType.DOOH ? 'Telas' : 'Faces'}</h3>
            <ul>
              {units.map((unit) => {
                const status = normalizeUnitAvailability(unit);
                const month = getPublicMediaKitUnitEffectivePrice(point, unit, 'month');
                const promo = unit.effectivePromotion ?? point.promotion;
                return (
                  <li key={unit.id}>
                    <span>
                      <strong>{unit.label}</strong>
                      {unit.widthM && unit.heightM ? <small>{formatDecimal(unit.widthM)} × {formatDecimal(unit.heightM)} m</small> : null}
                    </span>
                    <span className="mkp-unit-r">
                      {month !== null ? <b>{formatMoney(applyPromotion(month, promo))}/mês</b> : null}
                      {status ? <small className={status === 'Disponível' ? 'is-ok' : 'is-busy'}>{status}</small> : null}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}
        {coords ? (
          <a className="mkp-btn mkp-btn--line" href={`https://www.google.com/maps/search/?api=1&query=${coords.join(',')}`} target="_blank" rel="noopener noreferrer">
            <ExternalLink size={17} aria-hidden="true" /> Abrir no Google Maps
          </a>
        ) : null}
      </div>
    </div>
  );
}

const formatDecimal = (value: number) => Number(value).toLocaleString('pt-BR', { maximumFractionDigits: 2 });

function readInitialFilters() {
  const params = new URLSearchParams(window.location.search);
  const read = (key: string) => (params.get(key) || '').trim();
  const type = read('type');
  const status = read('status');
  return {
    ownerCompanyId: read('ownerCompanyId'),
    q: read('q'),
    type: type === MediaType.OOH || type === MediaType.DOOH ? type : '',
    city: read('city'),
    state: read('state'),
    status: status === 'Disponível' || status === 'Parcial' || status === 'Ocupado' ? status : '',
  };
}

/** Mídia Kit que o cliente abre pelo link (/mk?token=...), sem login. */
export function PublicMediaKit({ token }: { token?: string }) {
  const [initial] = useState(readInitialFilters);
  const [ownerCompanyId, setOwnerCompanyId] = useState(initial.ownerCompanyId);
  const [query, setQuery] = useState(initial.q);
  const [type, setType] = useState(initial.type);
  const [city, setCity] = useState(initial.city);
  const [state, setState] = useState(initial.state);
  const [status, setStatus] = useState(initial.status);
  const [mobileView, setMobileView] = useState<'list' | 'map'>('list');
  const [selected, setSelected] = useState<PublicMediaKitPoint | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const { data, loading, error, reload } = usePublicMediaKit({ token: token ?? '', ownerCompanyId: ownerCompanyId || null });

  const owners = data?.ownerCompanies ?? [];
  const ownerValue = ownerCompanyId || data?.selectedOwnerCompanyId || owners[0]?.id || '';
  const company = owners.find((owner) => owner.id === ownerValue) ?? data?.company ?? null;

  // A empresa escolhida fica no endereço, para atualizar ou reenviar sem perder a seleção.
  const chooseOwner = (id: string) => {
    setOwnerCompanyId(id);
    const url = new URL(window.location.href);
    url.searchParams.set('ownerCompanyId', id);
    window.history.replaceState(null, '', url);
  };

  useEffect(() => {
    document.title = company?.name ? `Mídia Kit | ${company.name}` : 'Mídia Kit';
  }, [company?.name]);

  const points = useMemo(() => data?.points ?? [], [data]);
  const cities = useMemo(() => [...new Set(points.map((p) => p.addressCity).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, 'pt-BR')), [points]);
  const states = useMemo(() => [...new Set(points.map((p) => p.addressState).filter(Boolean) as string[])].sort(), [points]);
  // Filtro do link que não existe mais (cidade sem pontos) não pode esvaziar a lista.
  const cityValue = cities.includes(city) ? city : '';
  const stateValue = states.includes(state) ? state : '';

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('pt-BR');
    return points.filter((point) => {
      if (type && point.type !== type) return false;
      if (cityValue && point.addressCity !== cityValue) return false;
      if (stateValue && point.addressState !== stateValue) return false;
      if (status) {
        const availability = availabilityOf(point);
        const matches = status === 'Disponível' ? availability === 'Disponível' || availability === 'Parcial' : availability === status;
        if (!matches) return false;
      }
      return !q || [point.name, point.addressStreet, point.addressDistrict, point.addressCity, point.addressState, point.subcategory]
        .some((value) => String(value ?? '').toLocaleLowerCase('pt-BR').includes(q));
    });
  }, [points, query, type, cityValue, stateValue, status]);

  const onMap = useMemo(() => filtered.filter((point) => coordsOf(point) !== null), [filtered]);
  const hasFilters = Boolean(query.trim() || type || cityValue || stateValue || status);
  const clearFilters = () => {
    setQuery('');
    setType('');
    setCity('');
    setState('');
    setStatus('');
  };
  const openDetails = (point: PublicMediaKitPoint) => {
    setSelected(point);
    setDetailsOpen(true);
  };

  if (!data) {
    return (
      <main className="mkp mkp-state">
        {error && !loading ? (
          <div className="mkp-panel">
            <h1>Não foi possível abrir o Mídia Kit</h1>
            <p>O link pode ter vencido ou estar incompleto. Tente de novo ou peça um link novo para a empresa.</p>
            <button type="button" className="mkp-btn mkp-btn--main" onClick={reload}>Tentar de novo</button>
          </div>
        ) : (
          <p role="status">Carregando o Mídia Kit…</p>
        )}
      </main>
    );
  }

  const phone = company?.phone?.trim() || '';
  const whatsapp = phone ? whatsappHref(phone, company?.name ?? 'empresa') : null;
  const place = [company?.addressCity, company?.addressState].filter(Boolean).join('/');
  const facesCount = points.reduce((sum, point) => sum + (point.unitsCount ?? point.units?.length ?? 0), 0);
  const impressions = points.reduce((sum, point) => sum + (Number(point.dailyImpressions) || 0), 0);
  const numbers = [
    [points.length, points.length === 1 ? 'ponto' : 'pontos'],
    [facesCount, facesCount === 1 ? 'face ou tela' : 'faces e telas'],
    [cities.length, cities.length === 1 ? 'cidade' : 'cidades'],
    [impressions, 'pessoas por dia (estimativa)'],
  ].filter(([value]) => Number(value) > 0) as Array<[number, string]>;

  const contactButton = whatsapp ? (
    <a className="mkp-btn mkp-btn--main" href={whatsapp} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} aria-hidden="true" /> Falar no WhatsApp</a>
  ) : phone ? (
    <a className="mkp-btn mkp-btn--main" href={`tel:${phone.replace(/[^\d+]/g, '')}`}><Phone size={18} aria-hidden="true" /> Ligar para a empresa</a>
  ) : company?.email ? (
    <a className="mkp-btn mkp-btn--main" href={`mailto:${company.email}`}><Mail size={18} aria-hidden="true" /> Enviar e-mail</a>
  ) : null;

  return (
    <div className="mkp">
      <header className="mkp-hero">
        <div className="mkp-w mkp-hero-in">
          <div className="mkp-logo">
            {company?.logoUrl ? <ImageWithFallback src={company.logoUrl} alt={`Logo de ${company.name}`} /> : <Building2 size={34} aria-hidden="true" />}
          </div>
          <div className="mkp-hero-txt">
            <p className="mkp-eyebrow">Mídia Kit</p>
            <h1>{company?.name}</h1>
            {place ? <p className="mkp-place"><MapPin size={16} aria-hidden="true" /> {place}</p> : null}
          </div>
          {contactButton ? <div className="mkp-hero-cta">{contactButton}</div> : null}
          {numbers.length ? (
            <ul className="mkp-numbers">
              {numbers.map(([value, label]) => <li key={label}><strong>{formatInteger(value)}</strong> {label}</li>)}
            </ul>
          ) : null}
        </div>
      </header>

      <main className="mkp-w mkp-main">
        <section className="mkp-filters" aria-label="Filtros">
          <label className="mkp-search">
            <Search size={18} aria-hidden="true" />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por nome, rua ou bairro" aria-label="Buscar ponto" />
          </label>
          {owners.length > 1 ? (
            <select aria-label="Empresa responsável" value={ownerValue} onChange={(e) => chooseOwner(e.target.value)}>
              {owners.map((owner) => <option key={owner.id} value={owner.id}>{owner.name}</option>)}
            </select>
          ) : null}
          <select aria-label="Tipo" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">Todos os tipos</option>
            <option value={MediaType.OOH}>Mídia fixa</option>
            <option value={MediaType.DOOH}>Tela digital</option>
          </select>
          {states.length > 1 ? (
            <select aria-label="Estado" value={stateValue} onChange={(e) => setState(e.target.value)}>
              <option value="">Todos os estados</option>
              {states.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
            </select>
          ) : null}
          {cities.length > 1 ? (
            <select aria-label="Cidade" value={cityValue} onChange={(e) => setCity(e.target.value)}>
              <option value="">Todas as cidades</option>
              {cities.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          ) : null}
          <select aria-label="Disponibilidade" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Livres e ocupados</option>
            <option value="Disponível">Com faces livres</option>
            <option value="Parcial">Algumas faces livres</option>
            <option value="Ocupado">Ocupados</option>
          </select>
        </section>

        <div className="mkp-bar">
          <p role="status">{loading ? 'Atualizando…' : `${filtered.length} ${filtered.length === 1 ? 'ponto encontrado' : 'pontos encontrados'}`}</p>
          {hasFilters ? <button type="button" className="mkp-clear" onClick={clearFilters}><X size={16} aria-hidden="true" /> Limpar filtros</button> : null}
          <div className="mkp-tabs" role="group" aria-label="Modo de ver">
            <button type="button" aria-pressed={mobileView === 'list'} onClick={() => setMobileView('list')}><List size={17} aria-hidden="true" /> Lista</button>
            <button type="button" aria-pressed={mobileView === 'map'} onClick={() => setMobileView('map')}><MapIcon size={17} aria-hidden="true" /> Mapa</button>
          </div>
        </div>

        <div className="mkp-grid" data-view={mobileView}>
          <div className="mkp-list">
            {filtered.length === 0 ? (
              <div className="mkp-panel">
                <h2>Nenhum ponto encontrado</h2>
                <p>{hasFilters ? 'Tente mudar ou limpar os filtros.' : 'Esta empresa ainda não publicou pontos no Mídia Kit.'}</p>
              </div>
            ) : (
              <ul className="mkp-cards">
                {filtered.map((point) => {
                  const availability = availabilityOf(point);
                  const units = point.unitsCount ?? point.units?.length ?? 0;
                  const address = addressOf(point);
                  return (
                    <li key={point.id} className="mkp-card">
                      <div className="mkp-photo">
                        <PointPhoto point={point} />
                        {availability ? <span className={`mkp-tag mkp-tag--${AVAILABILITY_TONE[availability]}`}>{AVAILABILITY_LABELS[availability]}</span> : null}
                      </div>
                      <div className="mkp-card-b">
                        <p className="mkp-kind">{[TYPE_LABELS[point.type] ?? point.type, point.subcategory].filter(Boolean).join(' · ')}</p>
                        <h2>{point.name}</h2>
                        {address ? <p className="mkp-addr"><MapPin size={15} aria-hidden="true" /> {address}</p> : null}
                        <p className="mkp-meta">
                          {[
                            units ? `${units} ${units === 1 ? 'face' : 'faces'}, ${point.availableUnitsCount ?? 0} ${point.availableUnitsCount === 1 ? 'livre' : 'livres'}` : '',
                            point.dailyImpressions ? `${formatInteger(Number(point.dailyImpressions))} pessoas por dia` : '',
                          ].filter(Boolean).join(' · ')}
                        </p>
                        <div className="mkp-card-f">
                          {point.promotion ? <span className="mkp-tag mkp-tag--promo">{promotionLabel(point.promotion)}</span> : null}
                          <PointPrices point={point} />
                          <button type="button" className="mkp-btn mkp-btn--line" onClick={() => openDetails(point)}>Ver detalhes</button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <aside className="mkp-map" aria-label="Mapa dos pontos">
            {onMap.length ? (
              <PointsMap points={onMap} activeId={selected?.id} onSelect={openDetails} />
            ) : (
              <div className="mkp-map-empty"><MapPin size={26} aria-hidden="true" /> Nenhum ponto com localização para mostrar no mapa.</div>
            )}
          </aside>
        </div>
      </main>

      <footer className="mkp-foot">
        <div className="mkp-w mkp-foot-in">
          <div>
            <h2>{company?.name}</h2>
            <ul>
              {phone ? <li><Phone size={16} aria-hidden="true" /> <a href={`tel:${phone.replace(/[^\d+]/g, '')}`}>{phone}</a></li> : null}
              {company?.email ? <li><Mail size={16} aria-hidden="true" /> <a href={`mailto:${company.email}`}>{company.email}</a></li> : null}
              {company?.site ? <li><Globe size={16} aria-hidden="true" /> <a href={siteHref(company.site)} target="_blank" rel="noopener noreferrer">{company.site}</a></li> : null}
              {place ? <li><MapPin size={16} aria-hidden="true" /> {place}</li> : null}
            </ul>
          </div>
          <div className="mkp-by">
            <span>Feito com</span>
            <a href="/" target="_blank" rel="noopener"><img src={ONE_MEDIA_LOGO_SRC} alt="OneMedia" /></a>
            <p><a href="/privacidade">Privacidade</a> · <a href="/termos">Termos de uso</a></p>
          </div>
        </div>
      </footer>

      <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
        <DialogContent className="mkp-dialog">
          <DialogHeader>
            <DialogTitle>{selected?.name}</DialogTitle>
            <DialogDescription>{(selected && addressOf(selected)) || 'Endereço não informado'}</DialogDescription>
          </DialogHeader>
          {selected ? <PointDetails point={selected} /> : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
