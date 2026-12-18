import type { ReactNode } from 'react';

interface PageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  /** Âncora usada pelos tutoriais. */
  dataTour?: string;
  eyebrow?: ReactNode;
}

/** Título padrão das telas do painel: nome, frase curta e ações à direita. */
export function PageHeader({ title, description, actions, dataTour, eyebrow }: PageHeaderProps) {
  return (
    <div className="om-ph" data-tour={dataTour}>
      <div className="om-ph-txt">
        {eyebrow ? <p className="om-ph-eyebrow">{eyebrow}</p> : null}
        <h1>{title}</h1>
        {description ? <p className="om-ph-desc">{description}</p> : null}
      </div>
      {actions ? <div className="om-ph-actions">{actions}</div> : null}
    </div>
  );
}
