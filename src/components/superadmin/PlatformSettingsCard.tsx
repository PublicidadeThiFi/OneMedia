import { useEffect, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { toast } from 'sonner';
import apiClient from '../../lib/apiClient';
import { getApiError } from '../../lib/getApiError';
import { Card, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';

type Setting = {
  key: string;
  label: string;
  description: string;
  value: number;
  default: number;
  min: number;
  max: number;
  updatedAt: string | null;
};

/** Super Admin: ajustes da plataforma sem deploy (ex.: prazo da pré-reserva da revenda). */
export function PlatformSettingsCard() {
  const [items, setItems] = useState<Setting[] | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);

  const load = async () => {
    try {
      const res = await apiClient.get<Setting[]>('/superadmin/settings');
      setItems(res.data || []);
      setDraft(Object.fromEntries((res.data || []).map((s) => [s.key, String(s.value)])));
    } catch {
      setItems([]);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const save = async (s: Setting) => {
    setSaving(s.key);
    try {
      await apiClient.put(`/superadmin/settings/${encodeURIComponent(s.key)}`, { value: Number(draft[s.key]) });
      toast.success('Configuração salva.');
      await load();
    } catch (err) {
      toast.error(getApiError(err, 'Não foi possível salvar.').message);
    } finally {
      setSaving(null);
    }
  };

  return (
    <Card className="border-gray-200" data-testid="platform-settings-card">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-gray-500" />
          <span className="text-sm font-medium">Configurações da plataforma</span>
        </div>
        {items === null ? (
          <p className="text-sm text-gray-500">Carregando…</p>
        ) : items.length === 0 ? (
          <p className="text-sm text-gray-500">Nenhuma configuração disponível.</p>
        ) : (
          items.map((s) => {
            const n = Number(draft[s.key]);
            const valid = Number.isInteger(n) && n >= s.min && n <= s.max;
            return (
              <div key={s.key} className="border rounded-md p-3 space-y-2">
                <div>
                  <p className="text-sm text-gray-900">{s.label}</p>
                  <p className="text-xs text-gray-500">
                    {s.description} Padrão: {s.default}. Entre {s.min} e {s.max}.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    min={s.min}
                    max={s.max}
                    value={draft[s.key] ?? ''}
                    onChange={(e) => setDraft((d) => ({ ...d, [s.key]: e.target.value }))}
                    style={{ width: 110 }}
                  />
                  <Button size="sm" disabled={!valid || saving === s.key || n === s.value} onClick={() => void save(s)}>
                    {saving === s.key ? 'Salvando…' : 'Salvar'}
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
