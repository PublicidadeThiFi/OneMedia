import { Building2 } from 'lucide-react';
import { ImageWithFallback } from '../../figma/ImageWithFallback';

function formatInSaoPaulo(value: string | null, options: Intl.DateTimeFormatOptions): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  try {
    return new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      ...options,
    }).format(date);
  } catch {
    return null;
  }
}

function formatGeneratedAt(value: string | null): string {
  const formatted = formatInSaoPaulo(value, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  if (!formatted) return 'Última atualização indisponível';
  return `Última atualização em ${formatted} (horário de Brasília)`;
}

type MenuCatalogHeroProps = {
  companyName: string;
  logoUrl: string | null;
  heroImageUrl: string | null;
  generatedAt: string | null;
  lastInventoryChangeAt: string | null;
};

export function MenuCatalogHero({
  companyName,
  logoUrl,
  generatedAt,
  lastInventoryChangeAt,
}: MenuCatalogHeroProps) {
  const displayUpdatedAt = lastInventoryChangeAt ?? generatedAt;

  return (
    <section className="menu-hero">
      <div className="menu-hero-logo">
        {logoUrl ? (
          <ImageWithFallback src={logoUrl} alt={`Logo de ${companyName}`} />
        ) : (
          <Building2 size={34} aria-hidden="true" />
        )}
      </div>
      <div className="menu-hero-text">
        <p className="menu-hero-eyebrow">Cardápio de mídia</p>
        <h1>{companyName}</h1>
        <p>Escolha os pontos, monte o carrinho e peça uma proposta.</p>
      </div>
      <p className="menu-hero-updated">{formatGeneratedAt(displayUpdatedAt)}</p>
    </section>
  );
}
