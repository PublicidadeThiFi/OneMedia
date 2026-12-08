import { useEffect, useState } from 'react';
import { Mail } from 'lucide-react';
import { toast } from 'sonner';
import apiClient from '../../lib/apiClient';
import { Card, CardContent } from '../ui/card';
import { Switch } from '../ui/switch';

/**
 * F0: cada usuário liga/desliga os avisos automáticos por e-mail do próprio
 * perfil. Some se o servidor ainda não tiver a rota.
 */
type KindPref = { kind: string; label: string; description: string; enabled: boolean };
type PrefsView = { kinds: KindPref[] };

export function EmailNotificationsCard() {
  const [data, setData] = useState<PrefsView | null>(null);
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    apiClient
      .get<PrefsView>('/notification-preferences')
      .then((res) => {
        if (alive && Array.isArray(res.data?.kinds)) setData(res.data);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  if (!data) return null;

  const toggle = async (kind: string, enabled: boolean) => {
    const previous = data;
    setData({ kinds: data.kinds.map((k) => (k.kind === kind ? { ...k, enabled } : k)) });
    setSaving(kind);
    try {
      const res = await apiClient.put<PrefsView>('/notification-preferences', { email: { [kind]: enabled } });
      if (Array.isArray(res.data?.kinds)) setData(res.data);
    } catch {
      setData(previous);
      toast.error('Não foi possível salvar. Tente de novo.');
    } finally {
      setSaving(null);
    }
  };

  return (
    <Card className="border-gray-200" data-testid="email-notifications-card">
      <CardContent className="p-4 space-y-4">
        <div className="flex items-center gap-2">
          <Mail className="w-4 h-4 text-gray-500" />
          <span className="text-sm font-medium">Avisos por e-mail</span>
        </div>
        {data.kinds.length === 0 ? (
          <div className="text-sm text-gray-500">Seu perfil não recebe avisos automáticos por e-mail.</div>
        ) : (
          <div className="space-y-3">
            {data.kinds.map((k) => (
              <label key={k.kind} className="flex items-start justify-between gap-4 cursor-pointer">
                <span>
                  <span className="block text-sm text-gray-800">{k.label}</span>
                  <span className="block text-xs text-gray-500">{k.description}</span>
                </span>
                <Switch
                  checked={k.enabled}
                  disabled={saving === k.kind}
                  onCheckedChange={(value) => void toggle(k.kind, value)}
                  aria-label={k.label}
                />
              </label>
            ))}
          </div>
        )}
        <div className="text-xs text-gray-500">Os e-mails saem com o logo e a cor da sua empresa, a partir das 8h, uma vez por assunto.</div>
      </CardContent>
    </Card>
  );
}
