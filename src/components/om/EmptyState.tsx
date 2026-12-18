import type { ComponentType, ReactNode } from 'react';

/** Lista vazia que explica o próximo passo. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: ComponentType<{ className?: string }>;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="om-empty">
      <span className="om-ic om-ic--blue om-ic--xl">
        <Icon className="om-ic-svg" />
      </span>
      <b>{title}</b>
      {description ? <p>{description}</p> : null}
      {action ? <div className="om-empty-a">{action}</div> : null}
    </div>
  );
}

/** Esqueleto de carregamento de lista. */
export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="om-sk-list" aria-busy="true" aria-label="Carregando">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="om-sk-row">
          <i className="om-sk om-sk--c" />
          <div>
            <i className="om-sk" style={{ width: '58%' }} />
            <i className="om-sk" style={{ width: '32%' }} />
          </div>
          <i className="om-sk" style={{ width: 72 }} />
        </div>
      ))}
    </div>
  );
}
