import { useState } from 'react';
import { ChevronDown, ChevronRight, Wrench } from 'lucide-react';
import { Card, CardContent } from '../ui/card';
import { IntegrationsCard } from './IntegrationsCard';

/**
 * Integrações (API e webhooks) só interessam a quem tem programador ou outro
 * sistema. Ficam numa área "Avançado", fechada por padrão.
 */
export function AdvancedIntegrations() {
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-0">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="flex w-full items-start gap-3 p-6 text-left"
          >
            <Wrench className="mt-0.5 h-5 w-5 text-gray-600" />
            <div className="flex-1">
              <div className="font-semibold text-gray-900">Avançado (para desenvolvedores)</div>
              <div className="mt-1 text-sm text-gray-600">
                Ligar o OneMedia a outro sistema (ERP, site, planilha automática). Só é preciso se você tem um programador ou um
                sistema próprio. Se não sabe o que é, pode deixar fechado: nada muda.
              </div>
            </div>
            {open ? <ChevronDown className="mt-1 h-5 w-5 text-gray-500" /> : <ChevronRight className="mt-1 h-5 w-5 text-gray-500" />}
          </button>
        </CardContent>
      </Card>
      {open && <IntegrationsCard />}
    </div>
  );
}
