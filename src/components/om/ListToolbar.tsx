import type { ReactNode } from 'react';
import { Search } from 'lucide-react';

export interface ChipOption {
  value: string;
  label: ReactNode;
  count?: number | null;
}

/** Filtros rápidos em "pílulas" (Todas, Enviadas, Aprovadas…). */
export function FilterChips({
  options,
  value,
  onChange,
  ariaLabel = 'Filtrar',
}: {
  options: ChipOption[];
  value: string;
  onChange: (value: string) => void;
  ariaLabel?: string;
}) {
  return (
    <div className="om-chips" role="tablist" aria-label={ariaLabel}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={on}
            className={`om-chip${on ? ' is-on' : ''}`}
            onClick={() => onChange(o.value)}
          >
            {o.label}
            {typeof o.count === 'number' ? <em>{o.count}</em> : null}
          </button>
        );
      })}
    </div>
  );
}

/** Campo de busca com lupa. */
export function SearchField({
  value,
  onChange,
  placeholder = 'Buscar…',
  className = '',
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <label className={`om-search ${className}`}>
      <Search className="h-4 w-4" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </label>
  );
}

/** Barra acima das listas: pílulas à esquerda, busca e botões à direita. */
export function ListToolbar({ left, right, dataTour }: { left?: ReactNode; right?: ReactNode; dataTour?: string }) {
  return (
    <div className="om-toolbar" data-tour={dataTour}>
      <div className="om-toolbar-l">{left}</div>
      <div className="om-toolbar-r">{right}</div>
    </div>
  );
}
