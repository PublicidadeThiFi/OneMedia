import { ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Button } from '../ui/button';

export type AreaId =
  | 'inventory'
  | 'proposals'
  | 'campaigns'
  | 'clients'
  | 'finance'
  | 'dooh'
  | 'marketplace'
  | 'settings'
  | 'reports';
export type AreaPermissions = Partial<Record<AreaId, 'view' | 'none'>>;

export const AREA_OPTIONS: Array<{ id: AreaId; label: string }> = [
  { id: 'inventory', label: 'Inventário' },
  { id: 'proposals', label: 'Propostas e reservas' },
  { id: 'campaigns', label: 'Campanhas' },
  { id: 'clients', label: 'Clientes e mensagens' },
  { id: 'finance', label: 'Financeiro' },
  { id: 'dooh', label: 'DOOH' },
  { id: 'marketplace', label: 'Marketplace e revenda' },
  { id: 'settings', label: 'Configurações e assinatura' },
  { id: 'reports', label: 'Dashboard e relatórios' },
];

const LEVELS: Array<{ value: 'edit' | 'view' | 'none'; label: string }> = [
  { value: 'edit', label: 'Como o perfil' },
  { value: 'view', label: 'Só ver' },
  { value: 'none', label: 'Sem acesso' },
];

type Props = {
  open: boolean;
  userName: string;
  initial: AreaPermissions | null | undefined;
  onClose: () => void;
  onSave: (permissions: AreaPermissions) => Promise<void>;
};

/** Restringe áreas por pessoa. Nunca dá mais do que o perfil já dá. */
export function UserPermissionsDialog({ open, userName, initial, onClose, onSave }: Props) {
  const [value, setValue] = useState<AreaPermissions>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) setValue({ ...(initial || {}) });
  }, [open, initial]);

  const set = (id: AreaId, level: 'edit' | 'view' | 'none') =>
    setValue((prev) => {
      const next = { ...prev };
      if (level === 'edit') delete next[id];
      else next[id] = level;
      return next;
    });

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader icon={ShieldCheck} iconTone="violet">
          <DialogTitle>Permissões de {userName}</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-gray-600">
          O perfil define o acesso de base. Aqui você pode deixar uma área <strong>só para ver</strong> ou{' '}
          <strong>sem acesso</strong>. Para dar mais acesso, mude o perfil. A regra vale no servidor, não só na tela.
        </p>
        <div className="mt-3 divide-y rounded-lg border">
          {AREA_OPTIONS.map((area) => {
            const current = value[area.id] ?? 'edit';
            return (
              <div key={area.id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-sm font-medium text-gray-800">{area.label}</span>
                <div className="flex gap-1" role="radiogroup" aria-label={area.label}>
                  {LEVELS.map((level) => (
                    <button
                      key={level.value}
                      type="button"
                      role="radio"
                      aria-checked={current === level.value}
                      onClick={() => set(area.id, level.value)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                        current === level.value
                          ? level.value === 'none'
                            ? 'border-red-300 bg-red-50 text-red-700'
                            : level.value === 'view'
                              ? 'border-amber-300 bg-amber-50 text-amber-800'
                              : 'border-blue-300 bg-blue-50 text-blue-700'
                          : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                      }`}
                    >
                      {level.label}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <Button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onSave(value);
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? 'Salvando…' : 'Salvar permissões'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
