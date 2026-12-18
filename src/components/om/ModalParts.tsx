import type { ComponentType, ReactNode } from 'react';
import { Check } from 'lucide-react';
import type { StatTone } from './StatCard';

/** Ícone colorido do cabeçalho dos modais. */
export function ModalIcon({ icon: Icon, tone = 'blue' }: { icon: ComponentType<{ className?: string }>; tone?: StatTone }) {
  return (
    <span className={`om-ic om-ic--${tone} om-modal-ic`} aria-hidden="true">
      <Icon className="om-ic-svg" />
    </span>
  );
}

/** Etapas com nome (no lugar da barra de progresso). */
export function WizardSteps({ steps, current }: { steps: ReactNode[]; current: number }) {
  return (
    <ol className="om-steps" aria-label="Etapas">
      {steps.map((label, i) => {
        const state = i < current ? 'done' : i === current ? 'cur' : 'next';
        return (
          <li key={i} className={`om-step is-${state}`} aria-current={state === 'cur' ? 'step' : undefined}>
            <span className="om-step-n">{state === 'done' ? <Check className="h-3.5 w-3.5" /> : i + 1}</span>
            <span className="om-step-l">{label}</span>
            {i < steps.length - 1 ? <i className="om-step-line" /> : null}
          </li>
        );
      })}
    </ol>
  );
}

/** Título de grupo dentro de um formulário longo. */
export function FormSection({ title, description, children }: { title: ReactNode; description?: ReactNode; children: ReactNode }) {
  return (
    <section className="om-fsec">
      <header>
        <h3>{title}</h3>
        {description ? <p>{description}</p> : null}
      </header>
      <div className="om-fsec-body">{children}</div>
    </section>
  );
}
