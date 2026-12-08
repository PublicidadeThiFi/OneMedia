import { useEffect, useState } from 'react';
import { Loader2, Mail } from 'lucide-react';
import { toast } from 'sonner';
import apiClient from '../../lib/apiClient';
import { useAuth } from '../../contexts/AuthContext';
import { UserRoleType } from '../../types';
import { Card, CardContent } from '../ui/card';
import { BILLING_STEP_LABELS, ClientEmailSettings, countEnabled, readClientEmailSettings } from '../../lib/clientEmails';

/**
 * Onda 3: e-mails automáticos para os clientes da empresa (anunciante/agência).
 * Tudo começa desligado. Só o administrativo liga ou desliga; os outros perfis veem como está.
 */
export function ClientEmailsCard() {
  const { user } = useAuth();
  const canEdit = Boolean(user?.isSuperAdmin || (user?.roles ?? []).includes(UserRoleType.ADMINISTRATIVO));
  const [settings, setSettings] = useState<ClientEmailSettings | null>(null);
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    apiClient
      .get('/client-emails/settings')
      .then((res) => alive && setSettings(readClientEmailSettings(res.data)))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  if (!settings) return null;

  const save = async (key: string, change: Record<string, unknown>) => {
    setSaving(key);
    try {
      const res = await apiClient.put('/client-emails/settings', change);
      setSettings(readClientEmailSettings(res.data));
      toast.success('Configuração salva.');
    } catch {
      toast.error('Não foi possível salvar agora.');
    } finally {
      setSaving(null);
    }
  };

  const Row = ({ id, label, hint, checked, onChange }: { id: string; label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) => (
    <label className="flex items-start gap-3 py-2">
      <input type="checkbox" className="mt-1" checked={checked} disabled={!canEdit || saving !== null} onChange={(e) => onChange(e.target.checked)} />
      <span className="text-sm">
        <span className="text-gray-900">{label}</span>
        {saving === id && <Loader2 className="inline ml-2 h-3 w-3 animate-spin" />}
        {hint && <span className="block text-xs text-gray-500">{hint}</span>}
      </span>
    </label>
  );

  return (
    <Card>
      <CardContent className="pt-6 space-y-3">
        <div className="flex items-center gap-2">
          <Mail className="h-5 w-5 text-gray-600" />
          <h3 className="text-base font-medium text-gray-900">E-mails automáticos para clientes</h3>
        </div>
        <p className="text-sm text-gray-600">
          O OneMedia envia estes e-mails ao e-mail cadastrado do cliente, com o nome, o logo e a cor da sua empresa.
          Tudo começa desligado. {countEnabled(settings) === 0 ? 'Hoje nenhum e-mail sai para os clientes.' : ''}
        </p>
        {!canEdit && <p className="text-xs text-gray-500">Só o perfil administrativo pode ligar ou desligar.</p>}

        <div className="divide-y">
          <Row
            id="proposalApproved"
            label="Confirmação de proposta aprovada"
            hint="Quando o cliente aprova a proposta pelo link."
            checked={settings.proposalApproved}
            onChange={(v) => void save('proposalApproved', { proposalApproved: v })}
          />
          <Row
            id="campaignLive"
            label="Campanha no ar"
            hint="Quando o check-in é confirmado. Leva o link de acompanhamento da campanha."
            checked={settings.campaignLive}
            onChange={(v) => void save('campaignLive', { campaignLive: v })}
          />
        </div>

        <div>
          <p className="text-sm font-medium text-gray-900 pt-2">Lembretes de cobrança</p>
          <p className="text-xs text-gray-500">Saem a partir das 8h e não são enviados se a fatura já estiver paga ou cancelada.</p>
          <div className="divide-y">
            {BILLING_STEP_LABELS.map(([step, label]) => (
              <Row
                key={step}
                id={step}
                label={label}
                checked={settings.billing[step]}
                onChange={(v) => void save(step, { billing: { [step]: v } })}
              />
            ))}
          </div>
        </div>
        <p className="text-xs text-gray-500">
          O checking é enviado na hora, pela aba Comprovação da campanha (botão "Enviar ao cliente").
        </p>
      </CardContent>
    </Card>
  );
}
