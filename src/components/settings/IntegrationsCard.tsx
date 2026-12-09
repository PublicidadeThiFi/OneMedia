import { useCallback, useEffect, useState } from 'react';
import { Copy, KeyRound, Loader2, Plug, RefreshCcw, Send, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import apiClient from '../../lib/apiClient';
import { useAuth } from '../../contexts/AuthContext';
import { UserRoleType } from '../../types';
import { Card, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import {
  ApiKeyRow,
  SIGNATURE_EXAMPLE,
  WEBHOOK_EVENT_LABELS,
  WebhookDelivery,
  WebhookEndpoint,
  curlExample,
  deliveryStatusLabel,
  eventLabel,
  publicApiBase,
  webhookUrlHint,
} from '../../lib/integrations';

const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
const errMsg = (e: any, fallback: string) => {
  const m = e?.response?.data?.message;
  return typeof m === 'string' ? m : fallback;
};

function copy(text: string) {
  navigator.clipboard?.writeText(text).then(
    () => toast.success('Copiado.'),
    () => toast.error('Não foi possível copiar. Selecione e copie à mão.'),
  );
}

/** Mostra um valor secreto uma única vez, com botão de copiar. */
function SecretOnce({ label, value, onClose }: { label: string; value: string; onClose: () => void }) {
  return (
    <div className="rounded-md border border-amber-300 bg-amber-50 p-3 space-y-2">
      <p className="text-sm text-amber-900">{label} Guarde agora: ele não aparece de novo.</p>
      <div className="flex gap-2">
        <code className="flex-1 break-all rounded bg-white px-2 py-1 text-xs text-gray-900 border">{value}</code>
        <Button size="sm" variant="outline" onClick={() => copy(value)}>
          <Copy className="h-4 w-4 mr-1" /> Copiar
        </Button>
      </div>
      <Button size="sm" variant="ghost" onClick={onClose}>Já guardei</Button>
    </div>
  );
}

/**
 * Onda 6: Configurações > Empresa > Integrações.
 * Chave de API (só leitura) e webhooks. Só Administrativo e TI veem.
 */
export function IntegrationsCard() {
  const { user } = useAuth();
  const roles = user?.roles ?? [];
  const allowed = Boolean(user?.isSuperAdmin || roles.includes(UserRoleType.ADMINISTRATIVO) || roles.includes(UserRoleType.TI));

  const [ready, setReady] = useState(false);
  const [keys, setKeys] = useState<ApiKeyRow[]>([]);
  const [events, setEvents] = useState<string[]>([]);
  const [endpoints, setEndpoints] = useState<WebhookEndpoint[]>([]);
  const [deliveries, setDeliveries] = useState<WebhookDelivery[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [newKeyName, setNewKeyName] = useState('');
  const [shownSecret, setShownSecret] = useState<{ label: string; value: string } | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [hookUrl, setHookUrl] = useState('');
  const [hookEvents, setHookEvents] = useState<string[]>([]);
  const [showDocs, setShowDocs] = useState(false);

  const base = publicApiBase(apiClient.defaults.baseURL);

  const load = useCallback(async () => {
    try {
      const [k, w, d] = await Promise.all([
        apiClient.get<ApiKeyRow[]>('/integrations/api-keys'),
        apiClient.get<{ events: string[]; endpoints: WebhookEndpoint[] }>('/integrations/webhooks'),
        apiClient.get<{ deliveries: WebhookDelivery[] }>('/integrations/webhooks/deliveries'),
      ]);
      setKeys(k.data ?? []);
      setEvents(w.data?.events ?? []);
      setEndpoints(w.data?.endpoints ?? []);
      setDeliveries(d.data?.deliveries ?? []);
      setReady(true);
    } catch {
      setReady(false);
    }
  }, []);

  useEffect(() => {
    if (allowed) load();
  }, [allowed, load]);

  if (!allowed || !ready) return null;

  const run = async (key: string, work: () => Promise<void>, fallback: string) => {
    setBusy(key);
    try {
      await work();
    } catch (e) {
      toast.error(errMsg(e, fallback));
    } finally {
      setBusy(null);
      setConfirming(null);
    }
  };

  const createKey = () =>
    run('key:new', async () => {
      const res = await apiClient.post('/integrations/api-keys', { name: newKeyName.trim() });
      setShownSecret({ label: `Chave "${res.data.name}" criada.`, value: res.data.key });
      setNewKeyName('');
      await load();
    }, 'Não foi possível criar a chave.');

  const revokeKey = (id: string) =>
    run(`key:${id}`, async () => {
      await apiClient.delete(`/integrations/api-keys/${id}`);
      toast.success('Chave revogada. Quem usava essa chave perde o acesso agora.');
      await load();
    }, 'Não foi possível revogar.');

  const urlHint = hookUrl ? webhookUrlHint(hookUrl) : null;
  const createHook = () =>
    run('hook:new', async () => {
      const res = await apiClient.post('/integrations/webhooks', { url: hookUrl.trim(), events: hookEvents });
      setShownSecret({ label: 'Webhook criado. Este é o segredo para conferir a assinatura.', value: res.data.secret });
      setHookUrl('');
      setHookEvents([]);
      await load();
    }, 'Não foi possível criar o webhook.');

  const toggleHook = (h: WebhookEndpoint) =>
    run(`hook:${h.id}`, async () => {
      await apiClient.patch(`/integrations/webhooks/${h.id}`, { active: !h.active });
      await load();
    }, 'Não foi possível alterar.');

  const testHook = (h: WebhookEndpoint) =>
    run(`hook:${h.id}`, async () => {
      await apiClient.post(`/integrations/webhooks/${h.id}/test`);
      toast.success('Teste enviado. O resultado aparece em "Últimas entregas" em alguns segundos.');
      setTimeout(load, 4000);
    }, 'Não foi possível testar.');

  const rotateHook = (h: WebhookEndpoint) =>
    run(`hook:${h.id}`, async () => {
      const res = await apiClient.post(`/integrations/webhooks/${h.id}/rotate-secret`);
      setShownSecret({ label: 'Segredo novo gerado. O antigo deixa de valer agora.', value: res.data.secret });
    }, 'Não foi possível trocar o segredo.');

  const removeHook = (h: WebhookEndpoint) =>
    run(`hook:${h.id}`, async () => {
      await apiClient.delete(`/integrations/webhooks/${h.id}`);
      toast.success('Webhook apagado.');
      await load();
    }, 'Não foi possível apagar.');

  const redeliver = (d: WebhookDelivery) =>
    run(`del:${d.id}`, async () => {
      await apiClient.post(`/integrations/webhooks/deliveries/${d.id}/redeliver`);
      toast.success('Reenvio na fila.');
      setTimeout(load, 4000);
    }, 'Não foi possível reenviar.');

  const activeKeys = keys.filter((k) => k.active);
  const hookUrlById = new Map(endpoints.map((e) => [e.id, e.url]));

  return (
    <Card>
      <CardContent className="pt-6 space-y-5">
        <div className="flex items-center gap-2">
          <Plug className="h-5 w-5 text-gray-600" />
          <h3 className="text-base font-medium text-gray-900">Integrações (API e webhooks)</h3>
        </div>
        <p className="text-sm text-gray-600">
          Ligue o OneMedia a outros sistemas (site, ERP, planilhas, automações). A chave de API dá acesso <b>só de leitura</b> aos
          pontos, clientes, propostas, campanhas e cobranças da sua empresa. Os webhooks avisam outro sistema quando algo acontece.
        </p>

        {shownSecret && <SecretOnce label={shownSecret.label} value={shownSecret.value} onClose={() => setShownSecret(null)} />}

        {/* Chaves */}
        <section className="space-y-2">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-gray-500" />
            <h4 className="text-sm font-medium text-gray-900">Chaves de API ({activeKeys.length === 1 ? '1 ativa' : `${activeKeys.length} ativas`})</h4>
          </div>
          {keys.length === 0 && <p className="text-sm text-gray-500">Nenhuma chave criada.</p>}
          {keys.map((k) => (
            <div key={k.id} className="flex flex-wrap items-center gap-2 rounded border px-3 py-2 text-sm">
              <span className="font-medium text-gray-900">{k.name}</span>
              <code className="text-xs text-gray-500">{k.prefix}</code>
              <span className="text-xs text-gray-500">
                {k.active ? `Último uso: ${fmt(k.lastUsedAt)}` : `Revogada em ${fmt(k.revokedAt)}`}
              </span>
              {k.active && (
                <span className="ml-auto">
                  {confirming === `key:${k.id}` ? (
                    <Button size="sm" variant="destructive" disabled={busy !== null} onClick={() => revokeKey(k.id)}>
                      Confirmar revogação
                    </Button>
                  ) : (
                    <Button size="sm" variant="ghost" onClick={() => setConfirming(`key:${k.id}`)}>Revogar</Button>
                  )}
                </span>
              )}
            </div>
          ))}
          <div className="flex gap-2">
            <Input
              placeholder='Nome da chave (ex.: "Site da agência")'
              value={newKeyName}
              maxLength={80}
              onChange={(e) => setNewKeyName(e.target.value)}
            />
            <Button disabled={!newKeyName.trim() || busy !== null} onClick={createKey}>
              {busy === 'key:new' && <Loader2 className="h-4 w-4 mr-1 animate-spin" />} Criar chave
            </Button>
          </div>
        </section>

        {/* Webhooks */}
        <section className="space-y-2">
          <div className="flex items-center gap-2">
            <Send className="h-4 w-4 text-gray-500" />
            <h4 className="text-sm font-medium text-gray-900">Webhooks</h4>
          </div>
          {endpoints.length === 0 && <p className="text-sm text-gray-500">Nenhum webhook cadastrado.</p>}
          {endpoints.map((h) => (
            <div key={h.id} className="rounded border px-3 py-2 text-sm space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <code className="break-all text-xs text-gray-900">{h.url}</code>
                <span className={`text-xs ${h.active ? 'text-green-700' : 'text-gray-500'}`}>{h.active ? 'Ligado' : 'Desligado'}</span>
              </div>
              <div className="text-xs text-gray-500">
                {h.events.map(eventLabel).join(' · ')}
                {h.lastDeliveryAt && ` — última entrega ${fmt(h.lastDeliveryAt)}: ${h.lastStatus === 'OK' ? 'ok' : h.lastStatus}`}
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => testHook(h)}>Enviar teste</Button>
                <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => toggleHook(h)}>
                  {h.active ? 'Desligar' : 'Ligar'}
                </Button>
                <Button size="sm" variant="ghost" disabled={busy !== null} onClick={() => rotateHook(h)}>
                  <RefreshCcw className="h-3 w-3 mr-1" /> Trocar segredo
                </Button>
                {confirming === `hook:${h.id}` ? (
                  <Button size="sm" variant="destructive" disabled={busy !== null} onClick={() => removeHook(h)}>Confirmar</Button>
                ) : (
                  <Button size="sm" variant="ghost" onClick={() => setConfirming(`hook:${h.id}`)}>
                    <Trash2 className="h-3 w-3 mr-1" /> Apagar
                  </Button>
                )}
              </div>
            </div>
          ))}
          {endpoints.length < 5 && (
            <div className="rounded border border-dashed px-3 py-3 space-y-2">
              <Input placeholder="https://seu-sistema.com.br/webhooks/onemedia" value={hookUrl} onChange={(e) => setHookUrl(e.target.value)} />
              {urlHint && <p className="text-xs text-red-600">{urlHint}</p>}
              <div className="grid gap-1 sm:grid-cols-2">
                {events.map((ev) => (
                  <label key={ev} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={hookEvents.includes(ev)}
                      onChange={(e) => setHookEvents((cur) => (e.target.checked ? [...cur, ev] : cur.filter((x) => x !== ev)))}
                    />
                    {WEBHOOK_EVENT_LABELS[ev] ?? ev}
                  </label>
                ))}
              </div>
              <Button size="sm" disabled={!hookUrl || Boolean(urlHint) || hookEvents.length === 0 || busy !== null} onClick={createHook}>
                {busy === 'hook:new' && <Loader2 className="h-4 w-4 mr-1 animate-spin" />} Adicionar webhook
              </Button>
            </div>
          )}
        </section>

        {deliveries.length > 0 && (
          <section className="space-y-1">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-medium text-gray-900">Últimas entregas</h4>
              <Button size="sm" variant="ghost" onClick={load}><RefreshCcw className="h-3 w-3 mr-1" /> Atualizar</Button>
            </div>
            <div className="max-h-80 overflow-y-auto divide-y rounded border">
              {deliveries.map((d) => (
                <div key={d.id} className="flex flex-wrap items-center gap-2 px-3 py-2 text-xs">
                  <span className="text-gray-500">{fmt(d.createdAt)}</span>
                  <span className="font-medium text-gray-900">{eventLabel(d.event)}</span>
                  <span className={d.status === 'DELIVERED' ? 'text-green-700' : d.status === 'FAILED' ? 'text-red-600' : 'text-gray-600'}>
                    {deliveryStatusLabel(d)}
                  </span>
                  <span className="text-gray-400 break-all">{hookUrlById.get(d.endpointId) ?? ''}</span>
                  {(d.status === 'FAILED' || d.status === 'DELIVERED') && hookUrlById.has(d.endpointId) && (
                    <Button size="sm" variant="ghost" className="ml-auto" disabled={busy !== null} onClick={() => redeliver(d)}>Reenviar</Button>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="space-y-2">
          <Button size="sm" variant="ghost" onClick={() => setShowDocs((v) => !v)}>
            {showDocs ? 'Esconder como usar' : 'Como usar (para o seu desenvolvedor)'}
          </Button>
          {showDocs && (
            <div className="space-y-2 text-sm text-gray-700">
              <p>Endereço da API: <code className="text-xs">{base}</code></p>
              <p>
                Rotas (GET): <code className="text-xs">/me</code>, <code className="text-xs">/media-points</code>,{' '}
                <code className="text-xs">/media-points/:id</code>, <code className="text-xs">/clients</code>,{' '}
                <code className="text-xs">/proposals</code>, <code className="text-xs">/proposals/:id</code>,{' '}
                <code className="text-xs">/campaigns</code>, <code className="text-xs">/invoices</code>. Filtros: <code className="text-xs">page</code>,{' '}
                <code className="text-xs">limit</code> (até 100), <code className="text-xs">updatedSince</code> (data ISO) e <code className="text-xs">status</code>.
                Limite: 120 chamadas por minuto por chave.
              </p>
              <div className="flex gap-2">
                <code className="flex-1 break-all rounded bg-gray-50 px-2 py-1 text-xs border">{curlExample(base)}</code>
                <Button size="sm" variant="outline" onClick={() => copy(curlExample(base))}><Copy className="h-4 w-4" /></Button>
              </div>
              <p>
                Cada webhook chega como POST JSON <code className="text-xs">{'{ id, event, createdAt, data }'}</code> com o cabeçalho{' '}
                <code className="text-xs">X-OneMedia-Signature: t=…,v1=…</code> (HMAC-SHA256 de <code className="text-xs">t.corpo</code> com o segredo).
                Responda 2xx em até 10 s; se falhar, tentamos de novo algumas vezes ao longo de algumas horas.
              </p>
              <pre className="overflow-x-auto rounded bg-gray-50 p-2 text-xs border">{SIGNATURE_EXAMPLE}</pre>
            </div>
          )}
        </section>
      </CardContent>
    </Card>
  );
}
