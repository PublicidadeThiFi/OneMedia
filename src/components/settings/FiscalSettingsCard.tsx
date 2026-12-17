import { useEffect, useState } from 'react';
import { CheckCircle2, AlertTriangle, Loader2, Receipt, Search } from 'lucide-react';
import { toast } from 'sonner';
import apiClient from '../../lib/apiClient';
import { useAuth } from '../../contexts/AuthContext';
import { UserRoleType } from '../../types';
import { Card, CardContent } from '../ui/card';
import type { FiscalServiceItem, FiscalSettings } from '../../lib/fiscalView';
import { ASAAS_SITE, PAYMENT_SETTINGS_CHANGED, SetupGuide } from './SetupGuide';

type ServiceOption = { id: string; description: string; issTax?: number };

const RATE_FIELDS: Array<{ key: 'issRate' | 'pisRate' | 'cofinsRate' | 'csllRate' | 'inssRate' | 'irRate'; label: string }> = [
  { key: 'issRate', label: 'ISS %' },
  { key: 'pisRate', label: 'PIS %' },
  { key: 'cofinsRate', label: 'COFINS %' },
  { key: 'csllRate', label: 'CSLL %' },
  { key: 'inssRate', label: 'INSS %' },
  { key: 'irRate', label: 'IR %' },
];

const inputCls = 'mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm disabled:bg-gray-50';

/**
 * Onda 4: nota fiscal (NFS-e) e cobrança pelo Asaas da própria empresa.
 * A nota sai no CNPJ da empresa e o pagamento cai na conta Asaas dela.
 * Só o Administrativo conecta a conta e muda os dados fiscais.
 */
export function FiscalSettingsCard() {
  const { user } = useAuth();
  const canEdit = Boolean(user?.isSuperAdmin || (user?.roles ?? []).includes(UserRoleType.ADMINISTRATIVO));
  const [settings, setSettings] = useState<FiscalSettings | null>(null);
  const [form, setForm] = useState<Partial<FiscalSettings>>({});
  const [apiKey, setApiKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [services, setServices] = useState<ServiceOption[] | null>(null);
  const [servicesMsg, setServicesMsg] = useState<string | null>(null);
  const [serviceQuery, setServiceQuery] = useState('');
  const [loadingServices, setLoadingServices] = useState(false);
  const [svcList, setSvcList] = useState<FiscalServiceItem[]>([]);

  const apply = (s: FiscalSettings) => {
    setSettings(s);
    setForm({ ...s });
    setSvcList((s.services ?? []).map((x) => ({ ...x })));
  };

  useEffect(() => {
    let alive = true;
    apiClient
      .get<FiscalSettings>('/fiscal-settings', { params: { check: 1 } })
      .then((res) => alive && apply(res.data))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  if (!settings) return null;

  const set = <K extends keyof FiscalSettings>(k: K, v: FiscalSettings[K]) => setForm((f) => ({ ...f, [k]: v }));

  const updateSvc = (i: number, patch: Partial<FiscalServiceItem>) =>
    setSvcList((list) => list.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const addSvc = () => setSvcList((list) => [...list, { name: '', code: '', nbsCode: null, issRate: 0 }]);
  const removeSvc = (i: number) => setSvcList((list) => list.filter((_, j) => j !== i));
  const makeDefault = (i: number) => setSvcList((list) => [list[i], ...list.filter((_, j) => j !== i)]);

  const save = async () => {
    setSaving(true);
    try {
      const body: Record<string, unknown> = {
        municipalServiceId: form.municipalServiceId ?? null,
        municipalServiceCode: form.municipalServiceCode ?? null,
        municipalServiceName: form.municipalServiceName ?? null,
        nbsCode: form.nbsCode ?? null,
        federalServiceTaxCode: form.federalServiceTaxCode ?? null,
        services: svcList
          .filter((x) => x.name.trim() || x.code)
          .map((x) => ({ name: x.name.trim(), code: x.code, nbsCode: x.nbsCode || null, issRate: Number(x.issRate || 0) })),
        serviceDescription: form.serviceDescription ?? null,
        observations: form.observations ?? null,
        retainIss: !!form.retainIss,
        autoEmitOnPayment: !!form.autoEmitOnPayment,
      };
      for (const f of RATE_FIELDS) body[f.key] = Number(form[f.key] ?? 0);
      if (apiKey.trim()) body.apiKey = apiKey.trim();
      const res = await apiClient.put<FiscalSettings & { depositWalletFilled?: boolean }>('/fiscal-settings', body);
      apply(res.data);
      setApiKey('');
      toast.success(apiKey.trim() ? 'Conta Asaas conectada e dados salvos.' : 'Dados da nota fiscal salvos.');
      if (res.data.depositWalletFilled) {
        toast.success('O código da sua conta Asaas também foi preenchido no Sinal por Pix.');
        window.dispatchEvent(new Event(PAYMENT_SETTINGS_CHANGED));
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Não foi possível salvar agora.');
    } finally {
      setSaving(false);
    }
  };

  const disconnect = async () => {
    setSaving(true);
    try {
      const res = await apiClient.delete<FiscalSettings>('/fiscal-settings/asaas');
      apply(res.data);
      toast.success('Conta Asaas desconectada.');
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Não foi possível desconectar agora.');
    } finally {
      setSaving(false);
    }
  };

  const loadServices = async () => {
    setLoadingServices(true);
    setServicesMsg(null);
    try {
      const res = await apiClient.get<{ available: boolean; items: ServiceOption[]; message?: string }>('/fiscal-settings/services', {
        params: serviceQuery.trim() ? { q: serviceQuery.trim() } : undefined,
      });
      if (!res.data.available) {
        setServices([]);
        setServicesMsg(
          'Sua prefeitura (ou o Portal Nacional) não manda a lista pelo Asaas. Digite o código do serviço que o seu contador usa.',
        );
      } else {
        setServices(res.data.items);
        if (!res.data.items.length) setServicesMsg('Nenhum serviço encontrado com esse termo.');
      }
    } catch (error: any) {
      setServicesMsg(error?.response?.data?.message || 'Não foi possível buscar a lista agora.');
    } finally {
      setLoadingServices(false);
    }
  };

  const acc = settings.account;

  return (
    <Card id="settings-asaas" className="scroll-mt-24 transition-shadow">
      <CardContent className="p-6 space-y-5">
        <div className="flex items-start gap-3">
          <Receipt className="w-5 h-5 text-gray-600 mt-0.5" />
          <div>
            <div className="font-semibold text-gray-900">Nota fiscal (NFS-e) e cobrança pelo Asaas</div>
            <div className="text-sm text-gray-600 mt-1">
              Conecte a conta Asaas da sua empresa para emitir a NFS-e das faturas (com o número do PI na nota) e cobrar por Pix ou
              boleto. Quando o cliente paga, a fatura é baixada sozinha. A nota sai no seu CNPJ e o dinheiro cai na sua conta Asaas.
            </div>
          </div>
        </div>

        <SetupGuide
          defaultOpen={!settings.connected}
          intro="Você faz isso uma vez só. Leva uns 10 minutos, fora o tempo de aprovação da conta no Asaas."
          steps={[
            {
              text: 'Ainda não tem conta no Asaas? Abra uma conta de empresa (é gratuita) com o CNPJ da sua empresa. O Asaas aprova em até 2 dias úteis.',
              link: { label: 'Abrir o site do Asaas', href: ASAAS_SITE },
            },
            {
              text: 'No Asaas, abra o menu "Notas fiscais" e depois "Configurações". Preencha os dados da prefeitura (inscrição municipal e, se a prefeitura pedir, o certificado digital). Se tiver dúvida, peça ao seu contador.',
            },
            {
              text: 'Ainda no Asaas, abra o menu "Integrações", depois "Chaves de API", e clique em "Gerar chave". Copie a chave inteira (ela começa com $aact_prod_).',
            },
            {
              text: 'Volte aqui, cole a chave no campo "Chave de API" logo abaixo e clique em Salvar. O OneMedia cadastra sozinho o aviso de pagamento e já preenche o Sinal por Pix.',
            },
            {
              text: 'Cadastre os serviços com o código de tributação nacional de 6 dígitos e o ISS de cada um, e preencha os demais impostos com o seu contador (partes 2 e 3).',
            },
            {
              text: 'Se quiser, ligue a emissão automática (parte 4). Assim a nota sai sozinha quando o cliente paga.',
            },
          ]}
          footer="O que muda: as faturas passam a ter link de pagamento por Pix ou boleto, a fatura é marcada como paga sozinha quando o cliente paga, e a nota fiscal sai no CNPJ da sua empresa com o número do PI."
        />

        {/* Conta */}
        <div className="rounded-md border border-gray-200 p-4 space-y-3">
          <div className="text-sm font-medium text-gray-900">1. Conta Asaas</div>
          {settings.connected ? (
            <div className="text-sm text-gray-700 space-y-1">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-green-600" />
                Conectada (chave terminando em {settings.apiKeyLast4}
                {settings.environment === 'sandbox' ? ', ambiente de testes' : ''}).
                {settings.webhookRegistered ? ' Aviso de pagamento cadastrado.' : ''}
              </div>
              {acc && !acc.ok && (
                <div className="flex items-center gap-2 text-red-700">
                  <AlertTriangle className="w-4 h-4" /> {acc.error}
                </div>
              )}
              {acc?.ok && acc.fiscalInfo === false && (
                <div className="flex items-center gap-2 text-amber-700">
                  <AlertTriangle className="w-4 h-4" />
                  Os dados fiscais ainda não estão cadastrados no Asaas (Notas fiscais &gt; Configurações).
                </div>
              )}
              {acc?.ok && acc.fiscalInfo && (
                <div className="text-xs text-gray-500">
                  Dados fiscais no Asaas: ok{acc.municipalInscription ? ` · inscrição municipal ${acc.municipalInscription}` : ''}
                  {acc.simplesNacional != null ? ` · ${acc.simplesNacional ? 'Simples Nacional' : 'fora do Simples'}` : ''}.
                </div>
              )}
            </div>
          ) : (
            <div className="text-sm text-gray-600">Ainda não conectada.</div>
          )}
          {canEdit && (
            <label className="block text-sm text-gray-700">
              {settings.connected ? 'Trocar chave de API' : 'Chave de API da sua conta Asaas'}
              <input
                type="password"
                autoComplete="off"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="$aact_prod_..."
                className={inputCls}
              />
              <span className="block text-xs text-gray-500 mt-1">
                No Asaas: menu Integrações &gt; Chaves de API &gt; Gerar chave. A chave fica guardada cifrada e não aparece de novo.
              </span>
            </label>
          )}
        </div>

        {/* Serviço */}
        <div className="rounded-md border border-gray-200 p-4 space-y-3">
          <div className="text-sm font-medium text-gray-900">2. Serviços da nota</div>
          <div className="text-xs text-gray-600">
            Cadastre aqui os mesmos serviços que o contador cadastrou no Asaas (Notas fiscais &gt; Configurações &gt; Serviços), com o
            código de tributação nacional de 6 dígitos de cada um. O primeiro da lista é o padrão; na hora de emitir dá para escolher outro.
          </div>
          {svcList.map((s, i) => (
            <div key={i} className="grid gap-2 md:grid-cols-12 items-end rounded border border-gray-100 p-2">
              <label className="text-xs text-gray-700 md:col-span-5">
                {i === 0 ? 'Serviço (padrão)' : 'Serviço'}
                <input
                  value={s.name}
                  disabled={!canEdit}
                  onChange={(e) => updateSvc(i, { name: e.target.value })}
                  placeholder="ex.: Veiculação de publicidade em mídia exterior"
                  className={inputCls}
                />
              </label>
              <label className="text-xs text-gray-700 md:col-span-2">
                Código nacional
                <input
                  value={s.code}
                  disabled={!canEdit}
                  inputMode="numeric"
                  onChange={(e) => updateSvc(i, { code: e.target.value.replace(/\D/g, '').slice(0, 6) })}
                  placeholder="6 dígitos"
                  className={inputCls}
                />
              </label>
              <label className="text-xs text-gray-700 md:col-span-2">
                NBS (opcional)
                <input
                  value={s.nbsCode ?? ''}
                  disabled={!canEdit}
                  onChange={(e) => updateSvc(i, { nbsCode: e.target.value || null })}
                  className={inputCls}
                />
              </label>
              <label className="text-xs text-gray-700 md:col-span-2">
                ISS %
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.01"
                  value={s.issRate}
                  disabled={!canEdit}
                  onChange={(e) => updateSvc(i, { issRate: Number(e.target.value) })}
                  className={inputCls}
                />
              </label>
              {canEdit && (
                <div className="md:col-span-1 flex gap-1 pb-1">
                  {i > 0 && (
                    <button type="button" title="Tornar padrão" className="text-xs text-indigo-600" onClick={() => makeDefault(i)}>
                      Padrão
                    </button>
                  )}
                  <button type="button" title="Remover" className="text-xs text-red-600" onClick={() => removeSvc(i)}>
                    Remover
                  </button>
                </div>
              )}
            </div>
          ))}
          {canEdit && (
            <button type="button" onClick={addSvc} className="text-sm text-indigo-600 hover:underline">
              + Adicionar serviço
            </button>
          )}
          <details className="rounded border border-gray-100 p-2" open={!svcList.length && !!(form.municipalServiceId || form.municipalServiceCode)}>
            <summary className="cursor-pointer text-xs text-gray-600">Emite pela prefeitura, fora do Portal Nacional? (outras cidades)</summary>
            <div className="space-y-3 mt-3">
          {canEdit && settings.connected && (
            <div className="flex gap-2">
              <input
                value={serviceQuery}
                onChange={(e) => setServiceQuery(e.target.value)}
                placeholder="Buscar na lista da prefeitura (ex.: publicidade)"
                className="flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={loadServices}
                disabled={loadingServices}
                className="inline-flex items-center rounded-md border border-gray-300 px-3 py-2 text-sm hover:bg-gray-50"
              >
                {loadingServices ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              </button>
            </div>
          )}
          {servicesMsg && <div className="text-xs text-amber-700">{servicesMsg}</div>}
          {services && services.length > 0 && (
            <div className="max-h-48 overflow-y-auto rounded border border-gray-200 divide-y">
              {services.map((s) => (
                <button
                  type="button"
                  key={s.id}
                  onClick={() => {
                    setForm((f) => ({ ...f, municipalServiceId: s.id, municipalServiceName: s.description.slice(0, 300), municipalServiceCode: null }));
                    if (typeof s.issTax === 'number') set('issRate', s.issTax);
                    setServices(null);
                  }}
                  className="block w-full text-left px-3 py-2 text-sm hover:bg-gray-50"
                >
                  {s.description}
                  {typeof s.issTax === 'number' ? <span className="text-gray-500"> · ISS {s.issTax}%</span> : null}
                </button>
              ))}
            </div>
          )}
          <div className="grid gap-3 md:grid-cols-2">
            <label className="text-sm text-gray-700">
              Código do serviço municipal <span className="text-gray-500">(não usado no DF)</span>
              <input
                value={form.municipalServiceId ? `(da lista) ${form.municipalServiceId}` : form.municipalServiceCode ?? ''}
                disabled={!canEdit || !!form.municipalServiceId}
                onChange={(e) => set('municipalServiceCode', e.target.value)}
                placeholder="deixe em branco se usar o código nacional"
                className={inputCls}
              />
              {canEdit && form.municipalServiceId && (
                <button type="button" className="text-xs text-indigo-600 mt-1" onClick={() => set('municipalServiceId', null)}>
                  Digitar o código em vez da lista
                </button>
              )}
            </label>
            <label className="text-sm text-gray-700">
              Nome do serviço
              <input
                value={form.municipalServiceName ?? ''}
                disabled={!canEdit}
                onChange={(e) => set('municipalServiceName', e.target.value)}
                placeholder="ex.: Agenciamento de publicidade e propaganda"
                className={inputCls}
              />
            </label>
            <label className="text-sm text-gray-700">
              Código NBS (padrão nacional)
              <input
                value={form.nbsCode ?? ''}
                disabled={!canEdit}
                onChange={(e) => set('nbsCode', e.target.value)}
                placeholder="opcional; o contador informa"
                className={inputCls}
              />
            </label>
            <label className="text-sm text-gray-700">
              Código de tributação nacional <span className="text-gray-500">(6 dígitos, obrigatório no DF)</span>
              <input
                value={form.federalServiceTaxCode ?? ''}
                disabled={!canEdit}
                inputMode="numeric"
                maxLength={8}
                onChange={(e) => set('federalServiceTaxCode', e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="ex.: 170601 (o contador informa)"
                className={inputCls}
              />
            </label>
          </div>
            </div>
          </details>
          <label className="block text-sm text-gray-700">
            Texto da nota (discriminação)
            <textarea
              value={form.serviceDescription ?? ''}
              disabled={!canEdit}
              onChange={(e) => set('serviceDescription', e.target.value)}
              rows={3}
              className={inputCls}
            />
            <span className="block text-xs text-gray-500 mt-1">
              Use {'{servico}'} para o nome do serviço escolhido na nota. Também dá para usar {'{pi}'}, {'{campanha}'}, {'{cliente}'}, {'{proposta}'} e {'{periodo}'}. O número do PI sempre entra na nota.
            </span>
          </label>
          <label className="block text-sm text-gray-700">
            Observações fixas (opcional)
            <input
              value={form.observations ?? ''}
              disabled={!canEdit}
              onChange={(e) => set('observations', e.target.value)}
              className={inputCls}
            />
          </label>
        </div>

        {/* Impostos */}
        <div className="rounded-md border border-gray-200 p-4 space-y-3">
          <div className="text-sm font-medium text-gray-900">3. Impostos (confirme com o seu contador)</div>
          <div className="grid gap-3 grid-cols-3 md:grid-cols-6">
            {RATE_FIELDS.map((f) => (
              <label key={f.key} className="text-sm text-gray-700">
                {f.label}
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.01"
                  value={form[f.key] ?? 0}
                  disabled={!canEdit}
                  onChange={(e) => set(f.key, Number(e.target.value))}
                  className={inputCls}
                />
              </label>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={!!form.retainIss} disabled={!canEdit} onChange={(e) => set('retainIss', e.target.checked)} />
            ISS retido pelo tomador (padrão; dá para mudar em cada nota). O ISS de cada serviço fica na lista da parte 2; o campo ISS acima
            vale só para quem emite pela prefeitura.
          </label>
        </div>

        {/* Emissão automática */}
        <div className="rounded-md border border-gray-200 p-4 space-y-2">
          <div className="text-sm font-medium text-gray-900">4. Emissão automática (opcional)</div>
          <label className="flex items-start gap-2 text-sm text-gray-700">
            <input
              type="checkbox"
              className="mt-1"
              checked={!!form.autoEmitOnPayment}
              disabled={!canEdit}
              onChange={(e) => set('autoEmitOnPayment', e.target.checked)}
            />
            <span>
              Emitir a nota sozinha quando o cliente pagar a cobrança gerada pelo Asaas.
              <span className="block text-xs text-gray-500 mt-1">
                A nota sai de verdade na prefeitura, com o texto padrão acima e o PI da fatura. Se faltar algum dado, você recebe um
                aviso e emite pela tela de cobranças. Desligado, a nota só sai quando alguém clica em Emitir.
              </span>
            </span>
          </label>
        </div>

        {canEdit ? (
          <div className="flex justify-between">
            {settings.connected ? (
              <button type="button" onClick={disconnect} disabled={saving} className="text-sm text-red-600 hover:underline">
                Desconectar conta Asaas
              </button>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={save}
              disabled={saving}
              className="inline-flex items-center rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-60"
            >
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {apiKey.trim() ? 'Conectar e salvar' : 'Salvar'}
            </button>
          </div>
        ) : (
          <div className="text-xs text-gray-500">Só o perfil Administrativo altera esta configuração.</div>
        )}
      </CardContent>
    </Card>
  );
}
