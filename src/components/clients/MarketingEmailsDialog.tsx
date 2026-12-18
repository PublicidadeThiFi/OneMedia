import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Mail, Plus, Send, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import apiClient from '../../lib/apiClient';
import {
  AUDIENCE_OPTIONS,
  EMPTY_DRAFT,
  campaignStatusLabel,
  draftFrom,
  draftPayload,
  draftProblems,
  marketingErrorMessage,
  paragraphs,
  personalize,
  rate,
  type AudiencePreview,
  type AudienceSegmentInfo,
  type AudienceStatus,
  type Draft,
  type MarketingCampaign,
} from '../../lib/marketingEmails';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Textarea } from '../ui/textarea';
import { Badge } from '../ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../ui/dialog';

/** Onda 5: e-mail marketing para a base de clientes (lista, editor, prévia e resultados). */
export function MarketingEmailsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [items, setItems] = useState<MarketingCampaign[] | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [editing, setEditing] = useState<MarketingCampaign | 'new' | null>(null);

  const load = useCallback(() => {
    apiClient
      .get<{ items: MarketingCampaign[] }>('/marketing-emails')
      .then((res) => setItems(res.data.items ?? []))
      .catch((err) => {
        if (err?.response?.status === 404) setUnavailable(true);
        setItems([]);
      });
  }, []);

  useEffect(() => {
    if (open) {
      setEditing(null);
      load();
    }
  }, [open, load]);

  useEffect(() => {
    if (!open || !items?.some((c) => c.status === 'SENDING')) return;
    const t = window.setTimeout(load, 5000);
    return () => window.clearTimeout(t);
  }, [open, items, load]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-4xl max-h-[90vh] overflow-y-auto" data-testid="marketing-emails-dialog">
        <DialogHeader icon={Mail} iconTone="blue">
          <DialogTitle>E-mail marketing</DialogTitle>
          <DialogDescription>
            Envie novidades para a sua base de clientes. Cada e-mail sai com a sua marca e um link para a pessoa deixar
            de receber.
          </DialogDescription>
        </DialogHeader>

        {unavailable ? (
          <div className="text-sm text-gray-600">Este recurso ainda não está disponível no servidor.</div>
        ) : editing ? (
          <CampaignEditor
            campaign={editing === 'new' ? null : editing}
            onBack={() => {
              setEditing(null);
              load();
            }}
          />
        ) : (
          <CampaignList items={items} onNew={() => setEditing('new')} onOpen={(c) => setEditing(c)} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function CampaignList({
  items,
  onNew,
  onOpen,
}: {
  items: MarketingCampaign[] | null;
  onNew: () => void;
  onOpen: (c: MarketingCampaign) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button size="sm" onClick={onNew}>
          <Plus className="w-4 h-4 mr-2" /> Nova campanha
        </Button>
      </div>
      {items === null ? (
        <div className="text-sm text-gray-500">Carregando…</div>
      ) : items.length === 0 ? (
        <div className="text-sm text-gray-500 border border-dashed border-gray-300 rounded-lg p-6 text-center">
          Nenhuma campanha ainda. Crie a primeira para avisar seus clientes sobre pontos novos ou promoções.
        </div>
      ) : (
        <div className="border border-gray-200 rounded-lg divide-y divide-gray-200">
          {items.map((c) => {
            const delivered = c.stats.sent;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onOpen(c)}
                className="w-full text-left p-4 hover:bg-gray-50 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-gray-900 truncate">{c.subject}</div>
                  <div className="text-xs text-gray-500">
                    {new Date(c.queuedAt ?? c.createdAt).toLocaleDateString('pt-BR')}
                    {c.status !== 'DRAFT' &&
                      ` · ${delivered} enviados · ${c.stats.opened} abertos (${rate(c.stats.opened, delivered)}) · ${c.stats.unsubscribed} descadastros`}
                  </div>
                </div>
                <Badge variant={c.status === 'DRAFT' ? 'secondary' : 'default'}>{campaignStatusLabel(c)}</Badge>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function CampaignEditor({ campaign, onBack }: { campaign: MarketingCampaign | null; onBack: () => void }) {
  const [current, setCurrent] = useState<MarketingCampaign | null>(campaign);
  const [draft, setDraft] = useState<Draft>(campaign ? draftFrom(campaign) : EMPTY_DRAFT);
  const [preview, setPreview] = useState<AudiencePreview | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmSend, setConfirmSend] = useState(false);
  const readOnly = !!current && current.status !== 'DRAFT';
  const problems = useMemo(() => draftProblems(draft), [draft]);
  const statusesKey = draft.statuses.join(',');
  const [segments, setSegments] = useState<AudienceSegmentInfo[] | null>(null);
  const [contacts, setContacts] = useState<Array<{ id: string; name: string; email: string | null; status: string }>>([]);
  const [contactSearch, setContactSearch] = useState('');

  useEffect(() => {
    if (readOnly || draft.mode === 'PICK') return;
    let alive = true;
    const qs =
      draft.mode === 'SEGMENT'
        ? `mode=SEGMENT&segment=${encodeURIComponent(draft.segment)}`
        : `statuses=${encodeURIComponent(statusesKey)}`;
    if (draft.mode === 'SEGMENT' && !draft.segment) {
      setPreview(null);
      return;
    }
    apiClient
      .get<AudiencePreview>(`/marketing-emails/audience?${qs}`)
      .then((res) => alive && setPreview(res.data))
      .catch(() => alive && setPreview(null));
    return () => {
      alive = false;
    };
  }, [statusesKey, readOnly, draft.mode, draft.segment]);

  useEffect(() => {
    if (draft.mode !== 'SEGMENT' || segments) return;
    apiClient
      .get<AudienceSegmentInfo[]>('/marketing-emails/segments')
      .then((res) => setSegments(res.data))
      .catch(() => setSegments([]));
  }, [draft.mode, segments]);

  useEffect(() => {
    if (draft.mode !== 'PICK') return;
    const t = window.setTimeout(() => {
      apiClient
        .get<any>('/clients', { params: { search: contactSearch || undefined, page: 1, pageSize: 100 } })
        .then((res) => {
          const rows = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
          setContacts(
            rows.map((c: any) => ({
              id: c.id,
              name: c.companyName || c.contactName || c.email || 'Sem nome',
              email: c.email ?? null,
              status: c.status,
            })),
          );
        })
        .catch(() => setContacts([]));
    }, 300);
    return () => window.clearTimeout(t);
  }, [draft.mode, contactSearch]);

  const toggleContact = (id: string) =>
    set({ clientIds: draft.clientIds.includes(id) ? draft.clientIds.filter((x) => x !== id) : [...draft.clientIds, id] });
  const allStatuses = AUDIENCE_OPTIONS.every((o) => draft.statuses.includes(o.value));

  const set = (patch: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setConfirmSend(false);
  };

  const toggleStatus = (s: AudienceStatus) =>
    set({ statuses: draft.statuses.includes(s) ? draft.statuses.filter((x) => x !== s) : [...draft.statuses, s] });

  const save = async (): Promise<MarketingCampaign | null> => {
    if (problems.length) {
      toast.error(problems[0]);
      return null;
    }
    const payload = draftPayload(draft);
    const res = current
      ? await apiClient.put<MarketingCampaign>(`/marketing-emails/${current.id}`, payload)
      : await apiClient.post<MarketingCampaign>('/marketing-emails', payload);
    setCurrent(res.data);
    return res.data;
  };

  const run = async (label: string, fn: () => Promise<void>) => {
    setBusy(label);
    try {
      await fn();
    } catch (err) {
      toast.error(marketingErrorMessage(err, 'Não foi possível concluir. Tente de novo.'));
    } finally {
      setBusy(null);
    }
  };

  const quotaLeft =
    preview?.quota && preview.quota.limit !== null ? Math.max(0, preview.quota.limit - preview.quota.used) : null;

  return (
    <div className="space-y-4">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900">
        <ArrowLeft className="w-4 h-4" /> Voltar para a lista
      </button>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          <label className="block text-sm text-gray-700">
            Assunto
            <Input value={draft.subject} maxLength={120} disabled={readOnly} onChange={(e) => set({ subject: e.target.value })} />
          </label>
          <label className="block text-sm text-gray-700">
            Título
            <Input value={draft.title} maxLength={120} disabled={readOnly} onChange={(e) => set({ title: e.target.value })} />
          </label>
          <label className="block text-sm text-gray-700">
            Texto
            <Textarea
              rows={8}
              value={draft.body}
              maxLength={5000}
              disabled={readOnly}
              placeholder="Deixe uma linha em branco entre os parágrafos. Use {{nome}} para o primeiro nome do contato."
              onChange={(e) => set({ body: e.target.value })}
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm text-gray-700">
              Texto do botão (opcional)
              <Input value={draft.ctaLabel} maxLength={40} disabled={readOnly} onChange={(e) => set({ ctaLabel: e.target.value })} />
            </label>
            <label className="block text-sm text-gray-700">
              Link do botão
              <Input value={draft.ctaUrl} placeholder="https://" disabled={readOnly} onChange={(e) => set({ ctaUrl: e.target.value })} />
            </label>
          </div>

          <div className="space-y-2">
            <div className="text-sm text-gray-700">Quem recebe</div>
            <div className="flex flex-wrap gap-2">
              {([
                ['STATUS', 'Por tipo de contato'],
                ['PICK', 'Escolher contatos'],
                ['SEGMENT', 'Repescagem'],
              ] as const).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  disabled={readOnly}
                  onClick={() => set({ mode })}
                  className="rounded-full border px-3 py-1 text-xs font-medium"
                  style={draft.mode === mode ? { background: '#4f46e5', borderColor: '#4f46e5', color: '#fff' } : undefined}
                >
                  {label}
                </button>
              ))}
            </div>

            {draft.mode === 'STATUS' ? (
              <div className="flex flex-wrap gap-3">
                <label className="inline-flex items-center gap-2 text-sm font-medium text-gray-800">
                  <input
                    type="checkbox"
                    checked={allStatuses}
                    disabled={readOnly}
                    onChange={() => set({ statuses: allStatuses ? ['CLIENTE'] : AUDIENCE_OPTIONS.map((o) => o.value) })}
                  />
                  Todos
                </label>
                {AUDIENCE_OPTIONS.map((o) => (
                  <label key={o.value} className="inline-flex items-center gap-2 text-sm text-gray-700">
                    <input
                      type="checkbox"
                      checked={draft.statuses.includes(o.value)}
                      disabled={readOnly}
                      onChange={() => toggleStatus(o.value)}
                    />
                    {o.label}
                  </label>
                ))}
              </div>
            ) : null}

            {draft.mode === 'PICK' ? (
              <div className="space-y-2">
                <Input
                  value={contactSearch}
                  placeholder="Buscar contato por nome ou e-mail"
                  disabled={readOnly}
                  onChange={(e) => setContactSearch(e.target.value)}
                />
                <div className="max-h-48 overflow-y-auto rounded-lg border divide-y">
                  {contacts.length === 0 ? (
                    <div className="p-3 text-xs text-gray-500">Nenhum contato encontrado.</div>
                  ) : (
                    contacts.map((c) => (
                      <label key={c.id} className="flex items-center gap-2 px-3 py-2 text-sm">
                        <input
                          type="checkbox"
                          disabled={readOnly || !c.email}
                          checked={draft.clientIds.includes(c.id)}
                          onChange={() => toggleContact(c.id)}
                        />
                        <span className="flex-1 truncate">{c.name}</span>
                        <span className="text-xs text-gray-500">{c.email || 'sem e-mail'}</span>
                      </label>
                    ))
                  )}
                </div>
                <div className="text-xs text-gray-500">{draft.clientIds.length} contato(s) escolhido(s).</div>
              </div>
            ) : null}

            {draft.mode === 'SEGMENT' ? (
              <div className="space-y-2">
                <p className="text-xs text-gray-500">
                  Grupos montados automaticamente a partir das propostas, campanhas e do cadastro. A lista é atualizada na hora do envio.
                </p>
                {segments === null ? (
                  <div className="text-xs text-gray-500">Analisando a sua base…</div>
                ) : (
                  segments.map((seg) => (
                    <label
                      key={seg.code}
                      className="flex cursor-pointer items-start gap-2 rounded-lg border p-2 text-sm"
                      style={draft.segment === seg.code ? { borderColor: '#4f46e5', background: '#eef2ff' } : undefined}
                    >
                      <input
                        type="radio"
                        name="marketing-segment"
                        disabled={readOnly}
                        checked={draft.segment === seg.code}
                        onChange={() => set({ segment: seg.code })}
                      />
                      <span className="flex-1">
                        <span className="font-medium text-gray-900">{seg.label}</span>{' '}
                        <span className="text-xs text-gray-500">({seg.count})</span>
                        <span className="block text-xs text-gray-600">{seg.description}</span>
                      </span>
                    </label>
                  ))
                )}
              </div>
            ) : null}

            {!readOnly && preview && draft.mode !== 'PICK' && (
              <div className="text-xs text-gray-500" data-testid="audience-preview">
                {preview.total} contato(s) vão receber.
                {preview.withoutEmail > 0 && ` ${preview.withoutEmail} sem e-mail.`}
                {preview.unsubscribed > 0 && ` ${preview.unsubscribed} pediram para não receber.`}
                {quotaLeft !== null && ` Cota do mês: ${quotaLeft} e-mail(s) disponíveis.`}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-sm text-gray-700">Prévia (como Ana Souza vê)</div>
          <div className="border border-gray-200 rounded-lg overflow-hidden bg-gray-50">
            <div className="px-4 py-2 text-xs text-gray-500 border-b border-gray-200 bg-white">
              Assunto: <span className="text-gray-900">{personalize(draft.subject, 'Ana Souza') || '—'}</span>
            </div>
            <div className="p-4 space-y-3 bg-white m-3 rounded-lg">
              <div className="text-lg font-semibold text-gray-900">{personalize(draft.title, 'Ana Souza')}</div>
              {paragraphs(personalize(draft.body, 'Ana Souza')).map((p, i) => (
                <p key={i} className="text-sm text-gray-700">
                  {p}
                </p>
              ))}
              {draft.ctaLabel.trim() && (
                <span className="inline-block bg-gray-900 text-white text-sm rounded-md px-4 py-2">{draft.ctaLabel}</span>
              )}
              <p className="text-xs text-gray-400 pt-2">Não quero mais receber</p>
            </div>
          </div>
        </div>
      </div>

      {readOnly && current ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3" data-testid="campaign-results">
          <Stat label="Enviados" value={`${current.stats.sent} de ${current.recipientsTotal}`} />
          <Stat label="Abertos" value={`${current.stats.opened} (${rate(current.stats.opened, current.stats.sent)})`} />
          <Stat label="Descadastros" value={String(current.stats.unsubscribed)} />
          <Stat label="Falhas" value={String(current.stats.failed)} />
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-gray-200 pt-4">
          {current && (
            <Button
              variant="outline"
              size="sm"
              className="text-red-600 border-red-200 hover:bg-red-50"
              disabled={!!busy}
              onClick={() =>
                void run('remove', async () => {
                  await apiClient.delete(`/marketing-emails/${current.id}`);
                  toast.success('Rascunho apagado.');
                  onBack();
                })
              }
            >
              <Trash2 className="w-4 h-4 mr-2" /> Apagar
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            disabled={!!busy}
            onClick={() =>
              void run('save', async () => {
                if (await save()) toast.success('Rascunho salvo.');
              })
            }
          >
            Salvar rascunho
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={!!busy}
            onClick={() =>
              void run('test', async () => {
                const saved = await save();
                if (!saved) return;
                const res = await apiClient.post<{ to: string }>(`/marketing-emails/${saved.id}/test`, {});
                toast.success(`Teste enviado para ${res.data.to}.`);
              })
            }
          >
            <Mail className="w-4 h-4 mr-2" /> Enviar teste para mim
          </Button>
          {confirmSend ? (
            <Button
              size="sm"
              className="bg-red-600 hover:bg-red-700 text-white"
              disabled={!!busy}
              onClick={() =>
                void run('send', async () => {
                  const saved = await save();
                  if (!saved) return;
                  const res = await apiClient.post<MarketingCampaign>(`/marketing-emails/${saved.id}/send`);
                  setCurrent(res.data);
                  toast.success(`Envio iniciado para ${res.data.recipientsTotal} contato(s).`);
                })
              }
            >
              <Send className="w-4 h-4 mr-2" /> Confirmar envio para {preview?.total ?? 0}
            </Button>
          ) : (
            <Button size="sm" disabled={!!busy || !preview?.total || problems.length > 0} onClick={() => setConfirmSend(true)}>
              <Send className="w-4 h-4 mr-2" /> Enviar
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-gray-200 rounded-lg p-3">
      <div className="text-xs text-gray-500">{label}</div>
      <div className="text-sm font-medium text-gray-900">{value}</div>
    </div>
  );
}
