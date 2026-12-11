import { useState } from 'react';
import { ChevronDown, ChevronRight, ExternalLink, HelpCircle } from 'lucide-react';

export type SetupStep = {
  text: string;
  link?: { label: string; href: string };
  action?: { label: string; onClick: () => void };
};

/**
 * Passo a passo em linguagem simples, fechado por padrão, para quem não é da
 * área de tecnologia configurar um cartão das configurações.
 */
export function SetupGuide({
  title = 'Como configurar (passo a passo)',
  intro,
  steps,
  footer,
  defaultOpen = false,
}: {
  title?: string;
  intro?: string;
  steps: SetupStep[];
  footer?: string;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-md border border-blue-100 bg-blue-50/60">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-medium text-blue-900"
      >
        <HelpCircle className="h-4 w-4 shrink-0" />
        <span className="flex-1">{title}</span>
        {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
      </button>
      {open && (
        <div className="space-y-3 px-4 pb-4 text-sm text-gray-800">
          {intro && <p>{intro}</p>}
          <ol className="space-y-3">
            {steps.map((s, i) => (
              <li key={i} className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-semibold text-white">
                  {i + 1}
                </span>
                <div className="space-y-2 pt-0.5">
                  <p>{s.text}</p>
                  {s.link && (
                    <a
                      href={s.link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-blue-300 bg-white px-3 py-1.5 text-xs font-medium text-blue-800 hover:bg-blue-50"
                    >
                      {s.link.label}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  {s.action && (
                    <button
                      type="button"
                      onClick={s.action.onClick}
                      className="inline-flex items-center rounded-md border border-blue-300 bg-white px-3 py-1.5 text-xs font-medium text-blue-800 hover:bg-blue-50"
                    >
                      {s.action.label}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ol>
          {footer && <p className="text-xs text-gray-600">{footer}</p>}
        </div>
      )}
    </div>
  );
}

/** Rola a tela até um cartão das configurações e destaca por um instante. */
export function scrollToSettingsCard(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  el.classList.add('ring-2', 'ring-blue-400');
  window.setTimeout(() => el.classList.remove('ring-2', 'ring-blue-400'), 2500);
}

export const ASAAS_SITE = 'https://www.asaas.com/';
export const PAYMENT_SETTINGS_CHANGED = 'onemedia:payment-settings-changed';
