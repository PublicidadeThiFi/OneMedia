import { useEffect, useState } from 'react';
import { Loader2, QrCode } from 'lucide-react';
import { toast } from 'sonner';
import apiClient from '../../lib/apiClient';
import { useAuth } from '../../contexts/AuthContext';
import { UserRoleType } from '../../types';
import { Card, CardContent } from '../ui/card';
import { isWalletId, type PaymentSettings } from '../../lib/proposalDepositView';
import { PAYMENT_SETTINGS_CHANGED, SetupGuide, scrollToSettingsCard } from './SetupGuide';

/**
 * Onda 6: sinal por Pix. Ligado, a página da proposta aprovada oferece o Pix do
 * sinal e o valor cai direto na conta Asaas da empresa (carteira informada aqui).
 * Só o Administrativo altera, porque define quem recebe o dinheiro.
 */
export function DepositSettingsCard() {
  const { user } = useAuth();
  const canEdit = Boolean(user?.isSuperAdmin || (user?.roles ?? []).includes(UserRoleType.ADMINISTRATIVO));
  const [settings, setSettings] = useState<PaymentSettings | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [percent, setPercent] = useState(30);
  const [wallet, setWallet] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = () =>
      apiClient
        .get<PaymentSettings>('/payment-settings')
        .then((res) => {
          if (!alive) return;
          setSettings(res.data);
          setEnabled(res.data.enabled);
          setPercent(res.data.percent);
          setWallet(res.data.walletId ?? '');
        })
        .catch(() => undefined);
    load();
    window.addEventListener(PAYMENT_SETTINGS_CHANGED, load);
    return () => {
      alive = false;
      window.removeEventListener(PAYMENT_SETTINGS_CHANGED, load);
    };
  }, []);

  if (!settings) return null;

  const save = async () => {
    if (enabled && !isWalletId(wallet)) {
      toast.error('Cole o Wallet ID da sua conta Asaas (formato 00000000-0000-0000-0000-000000000000).');
      return;
    }
    setSaving(true);
    try {
      const res = await apiClient.put<PaymentSettings>('/payment-settings', {
        enabled,
        percent,
        walletId: wallet.trim() || null,
      });
      setSettings(res.data);
      toast.success('Sinal por Pix salvo.');
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Não foi possível salvar agora.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardContent className="p-6 space-y-4">
        <div className="flex items-start gap-3">
          <QrCode className="w-5 h-5 text-gray-600 mt-0.5" />
          <div>
            <div className="font-semibold text-gray-900">Sinal por Pix</div>
            <div className="text-sm text-gray-600 mt-1">
              Quando o cliente aprova a proposta pelo link, ele pode pagar um sinal por Pix. O valor cai direto na sua conta Asaas;
              a tarifa do Asaas é descontada do valor pago.
            </div>
            {!settings.providerReady && (
              <div className="text-xs text-amber-700 mt-1">O pagamento pelo Asaas ainda não está ligado na plataforma.</div>
            )}
          </div>
        </div>

        <SetupGuide
          steps={[
            {
              text: 'Conecte a conta Asaas da sua empresa no cartão "Nota fiscal (NFS-e) e cobrança pelo Asaas", logo acima. Ao conectar, o código da sua conta (Wallet ID) aparece aqui sozinho.',
              action: { label: 'Ir para a conexão do Asaas', onClick: () => scrollToSettingsCard('settings-asaas') },
            },
            { text: 'Marque "Oferecer sinal por Pix", escolha o percentual do sinal (por exemplo, 30%) e clique em Salvar.' },
            {
              text: 'Pronto. Na próxima proposta que o cliente aprovar pelo link, ele vê o Pix do sinal. Quando ele paga, a proposta mostra o sinal como pago.',
            },
          ]}
          footer="O que muda: você recebe uma parte do valor antes de colocar a campanha no ar. Desligado, a proposta é aprovada normalmente, sem pagamento. O Asaas não aceita cobranças abaixo de R$ 5."
        />

        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" checked={enabled} disabled={!canEdit} onChange={(e) => setEnabled(e.target.checked)} />
          Oferecer sinal por Pix nas propostas aprovadas
        </label>

        <div className="grid gap-3 md:grid-cols-2">
          <label className="text-sm text-gray-700">
            Percentual do sinal
            <input
              type="number"
              min={10}
              max={100}
              value={percent}
              disabled={!canEdit}
              onChange={(e) => setPercent(Math.min(100, Math.max(10, Math.floor(Number(e.target.value) || 10))))}
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2"
            />
          </label>
          <label className="text-sm text-gray-700">
            Wallet ID da sua conta Asaas
            <input
              value={canEdit ? wallet : settings.walletMasked ?? ''}
              disabled={!canEdit}
              onChange={(e) => setWallet(e.target.value)}
              placeholder="00000000-0000-0000-0000-000000000000"
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2"
            />
            <span className="block text-xs text-gray-500 mt-1">
              {wallet
                ? 'Código da conta Asaas que recebe o sinal.'
                : 'Preenchido sozinho ao conectar o Asaas no cartão acima. Se preferir, copie no Asaas, no menu Integrações.'}
            </span>
          </label>
        </div>

        {canEdit ? (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={save}
              disabled={saving}
              className="inline-flex items-center rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-60"
            >
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Salvar
            </button>
          </div>
        ) : (
          <div className="text-xs text-gray-500">Só o perfil Administrativo altera esta configuração.</div>
        )}
      </CardContent>
    </Card>
  );
}
