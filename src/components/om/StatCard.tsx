import type { ComponentType, ReactNode } from 'react';

export type StatTone = 'blue' | 'green' | 'violet' | 'orange' | 'red' | 'amber' | 'gray' | 'cyan';

interface StatCardProps {
  icon: ComponentType<{ className?: string }>;
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  tone?: StatTone;
  /** Cor do texto de apoio (ex.: taxa positiva em verde). */
  hintTone?: 'good' | 'bad' | 'warn';
  onClick?: () => void;
  active?: boolean;
  dataTour?: string;
}

/** Número de destaque das telas (aprovadas, faturamento, ocupação…). */
export function StatCard({ icon: Icon, label, value, hint, tone = 'blue', hintTone, onClick, active, dataTour }: StatCardProps) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      data-tour={dataTour}
      className={`om-stat${onClick ? ' is-click' : ''}${active ? ' is-active' : ''}`}
    >
      <span className="om-stat-h">
        <span className={`om-ic om-ic--${tone}`}>
          <Icon className="om-ic-svg" />
        </span>
        <span className="om-stat-label">{label}</span>
      </span>
      <span className="om-stat-value">{value}</span>
      {hint ? <span className={`om-stat-hint${hintTone ? ` is-${hintTone}` : ''}`}>{hint}</span> : null}
    </Tag>
  );
}

export function StatGrid({ children, cols = 4 }: { children: ReactNode; cols?: 2 | 3 | 4 | 5 }) {
  return <div className={`om-stats om-stats--${cols}`}>{children}</div>;
}
