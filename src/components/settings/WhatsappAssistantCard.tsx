import { useCallback, useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { toast } from 'sonner';
import apiClient from '../../lib/apiClient';
import { getApiError } from '../../lib/getApiError';
import { openCheckoutTab } from '../../lib/billingCheckout';
import { Card, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';

type Status = {
  enabled: boolean;
  assistantName: string;
  isOwner: boolean;
  availableInPlan: boolean;
  link: { status: 'PENDING' | 'VERIFIED'; phone: string; verifiedAt: string | null; notices?: Record<string, boolean> } | null;
  noticeOptions?: Array<{ key: string; label: string; description: string }>;
  usage: {
    included: number | null;
    usedThisMonth: number;
    packRemaining: number;
    unlimitedUntil: string | null;
    audioIncluded: boolean;
    audioMinutesRemaining: number;
  } | null;
  addons: Array<{ code: string; label: string; amount: number }>;
  purchases: Array<{ id: string; code: string; status: string; invoiceUrl: string | null }>;
};

const brl = (n: number) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

/** Minha conta › Assistente no WhatsApp (Guaxi). Só o dono do negócio vê. */
export function WhatsappAssistantCard() {
  const [status, setStatus] = useState<Status | null>(null);
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const { data } = await apiClient.get<Status>('/whatsapp-assistant');
      setStatus(data);
    } catch {
      setStatus(null);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Só aparece para o dono em plano Pro ou acima.
  if (!status || !status.isOwner || !status.availableInPlan) return null;
  const name = status.assistantName || 'Guaxi';

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
    } catch (error) {
      toast.error(getApiError(error, 'Não foi possível concluir agora.').message);
    } finally {
      setBusy(null);
    }
  };

  const sendCode = () =>
    run('send', async () => {
      await apiClient.post('/whatsapp-assistant/link', { phone });
      toast.success('Código enviado para o seu WhatsApp.');
      await load();
    });

  const verify = () =>
    run('verify', async () => {
      await apiClient.post('/whatsapp-assistant/link/verify', { code });
      setCode('');
      toast.success(`Celular ligado. Já pode conversar com o ${name} no WhatsApp.`);
      await load();
    });

  const unlink = () =>
    run('unlink', async () => {
      await apiClient.delete('/whatsapp-assistant/link');
      toast.success('Celular desligado.');
      await load();
    });

  const toggleNotice = (key: string, value: boolean) =>
    run(`notice:${key}`, async () => {
      const { data } = await apiClient.put<{ notices: Record<string, boolean> }>('/whatsapp-assistant/notices', { notices: { [key]: value } });
      setStatus((prev) => (prev && prev.link ? { ...prev, link: { ...prev.link, notices: data.notices } } : prev));
    });

  const buy = (addonCode: string) =>
    run(addonCode, async () => {
      const tab = openCheckoutTab();
      try {
        const { data } = await apiClient.post<{ invoiceUrl: string | null }>('/whatsapp-assistant/addons', { code: addonCode });
        if (data.invoiceUrl) {
          if (tab && !tab.closed) tab.location.href = data.invoiceUrl;
          else window.open(data.invoiceUrl, '_blank', 'noopener');
        } else if (tab && !tab.closed) tab.close();
        toast.success('Pagamento aberto em outra aba. O adicional vale assim que o pagamento for confirmado.');
        await load();
      } catch (error) {
        if (tab && !tab.closed) tab.close();
        throw error;
      }
    });

  const usage = status.usage;
  const unlimitedActive = usage?.unlimitedUntil && new Date(usage.unlimitedUntil) > new Date();
  const messageAddons = status.addons.filter((a) => !a.code.startsWith('AUDIO'));
  const audioAddons = status.addons.filter((a) => a.code.startsWith('AUDIO'));
  const pending = status.purchases.filter((p) => p.status === 'PENDING' && p.invoiceUrl);

  return (
    <Card className="border-gray-200">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-green-50 p-2 text-green-700">
            <MessageCircle className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-semibold text-gray-900">Assistente no WhatsApp ({name})</div>
            <div className="text-xs text-gray-500">
              Pergunte pelo WhatsApp o que você já pergunta ao assistente do painel: pendências, faturas, campanhas e disponibilidade.
              Só o dono do negócio usa.
            </div>
          </div>
        </div>

        {!status.enabled ? (
          <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-700">
            Em breve. Assim que o número oficial da OneMedia estiver ativo, você liga seu celular aqui.
          </div>
        ) : status.link?.status === 'VERIFIED' ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-900">
            <span>Celular ligado: {status.link.phone}</span>
            <Button size="sm" variant="outline" disabled={busy === 'unlink'} onClick={unlink}>
              Desligar
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <Input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Seu celular com DDD"
                inputMode="tel"
                style={{ maxWidth: 240 }}
              />
              <Button disabled={busy === 'send' || phone.replace(/\D/g, '').length < 10} onClick={sendCode}>
                {status.link?.status === 'PENDING' ? 'Enviar outro código' : 'Enviar código'}
              </Button>
            </div>
            {status.link?.status === 'PENDING' && (
              <div className="flex flex-wrap gap-2">
                <Input
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Código de 6 números"
                  inputMode="numeric"
                  style={{ maxWidth: 240 }}
                />
                <Button disabled={busy === 'verify' || code.length !== 6} onClick={verify}>
                  Confirmar
                </Button>
              </div>
            )}
          </div>
        )}

        {status.enabled && status.link?.status === 'VERIFIED' && (status.noticeOptions?.length ?? 0) > 0 && (
          <div className="space-y-2 rounded-lg border border-gray-200 px-3 py-2">
            <div className="text-sm font-medium text-gray-900">Avisos automáticos no WhatsApp</div>
            <div className="text-xs text-gray-500">
              Todos começam desligados. Cada aviso enviado conta como uma mensagem da franquia. Para desligar todos pelo WhatsApp, responda "parar avisos".
            </div>
            {status.noticeOptions!.map((o) => {
              const on = status.link?.notices?.[o.key] === true;
              return (
                <label key={o.key} className="flex items-start gap-2 text-sm text-gray-800" style={{ cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={on}
                    disabled={busy === `notice:${o.key}`}
                    onChange={(e) => toggleNotice(o.key, e.target.checked)}
                    style={{ marginTop: 3, width: 16, height: 16 }}
                  />
                  <span>
                    <span className="font-medium">{o.label}</span>
                    <span className="block text-xs text-gray-500">{o.description}</span>
                  </span>
                </label>
              );
            })}
          </div>
        )}

        {status.availableInPlan && usage && (
          <div className="space-y-2 rounded-lg border border-gray-100 p-3 text-sm">
            <div className="text-gray-900">
              {usage.included === null
                ? 'Mensagens sem limite no seu plano.'
                : `Mensagens no mês: ${usage.usedThisMonth} de ${usage.included} por nossa conta`}
              {usage.packRemaining > 0 ? ` • +${usage.packRemaining} de pacotes` : ''}
              {unlimitedActive ? ` • ilimitado até ${dateTime(usage.unlimitedUntil!)}` : ''}
            </div>
            <div className="text-xs text-gray-500">
              {usage.audioIncluded
                ? 'Áudio incluído no seu plano.'
                : usage.audioMinutesRemaining > 0
                  ? `Áudio: ${usage.audioMinutesRemaining} minutos restantes.`
                  : 'Áudio não ativado: contrate um pacote de áudio para mandar mensagens de voz.'}
            </div>
            {status.enabled && (
              <>
                {usage.included !== null && (
                  <div className="flex flex-wrap gap-2">
                    {messageAddons.map((a) => (
                      <Button key={a.code} size="sm" variant="outline" disabled={busy != null} onClick={() => buy(a.code)}>
                        {a.label} • {brl(a.amount)}
                      </Button>
                    ))}
                  </div>
                )}
                {!usage.audioIncluded && (
                  <div className="flex flex-wrap gap-2">
                    {audioAddons.map((a) => (
                      <Button key={a.code} size="sm" variant="outline" disabled={busy != null} onClick={() => buy(a.code)}>
                        {a.label} • {brl(a.amount)}
                      </Button>
                    ))}
                  </div>
                )}
              </>
            )}
            {pending.length > 0 && (
              <div className="text-xs text-amber-800">
                Pagamento pendente:{' '}
                {pending.map((p) => (
                  <a key={p.id} href={p.invoiceUrl!} target="_blank" rel="noopener noreferrer" className="underline mr-2">
                    abrir cobrança
                  </a>
                ))}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
