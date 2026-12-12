import { SetupGuide } from './SetupGuide';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Handshake, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import apiClient from '../../lib/apiClient';
import { formatBRL, formatDateBR } from '../../lib/format';
import { useAuth } from '../../contexts/AuthContext';
import { useNavigation } from '../../contexts/NavigationContext';
import { UserRoleType } from '../../types';
import { Card, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';

/**
 * Onda 6: rede de revenda entre exibidores (parceria simples, repasse manual).
 * Dono: convida por código, escolhe os pontos liberados e o % de repasse, aceita pedidos.
 * Revendedor: entra com o código, vê os pontos do parceiro com o valor de repasse e manda pedidos.
 */
type Partnership = {
  id: string;
  role: 'OWNER' | 'RESELLER';
  status: 'PENDING' | 'ACTIVE' | 'ENDED';
  inviteCode: string | null;
  repassePercent: number;
  partner: { name: string; city: string | null } | null;
  sharedPointIds?: string[];
  sharedPointsCount: number;
  acceptedAt?: string | null;
};
type CatalogUnit = {
  id: string;
  label: string;
  unitType: string;
  repasseMonth: number | null;
  repassePeriod: number | null;
  tablePeriod?: number | null;
  priced?: boolean;
  available: boolean | null;
};
type CatalogPoint = { id: string; name: string; type: string; city: string; units: CatalogUnit[] };
type Order = {
  id: string;
  role: 'OWNER' | 'RESELLER';
  partnerName: string;
  clientLabel: string;
  startDate: string;
  endDate: string;
  items: Array<{ mediaUnitId: string; label: string; unitPrice: number }>;
  totalAmount: number;
  /** Só o revendedor recebe: preço de venda ao cliente dele e a margem. */
  saleAmount?: number | null;
  margin?: number | null;
  holdUntil?: string | null;
  progress?: {
    stage: string;
    proposalStatus: string | null;
    campaign: { id: string; status: string; startDate: string; endDate: string; faces: number; checkInPhotos: number } | null;
  } | null;
  status: 'SENT' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED' | 'EXPIRED';
  note: string | null;
  decisionNote: string | null;
  ownerProposalId: string | null;
  createdAt: string;
};
type MyPoint = { id: string; name: string; addressCity?: string | null };

const STATUS_LABEL: Record<Order['status'], string> = {
  SENT: 'Aguardando resposta',
  ACCEPTED: 'Aceito',
  REJECTED: 'Recusado',
  CANCELLED: 'Cancelado',
  EXPIRED: 'Vencido (sem resposta no prazo)',
};

function formatHold(iso?: string | null) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function errorMessage(e: any, fallback: string) {
  const m = e?.response?.data?.message;
  return Array.isArray(m) ? m.join(' ') : typeof m === 'string' ? m : fallback;
}

export function ResellerNetworkTab() {
  const { user } = useAuth();
  const navigate = useNavigation();
  const isAdmin = Boolean(user?.isSuperAdmin || (user?.roles ?? []).includes(UserRoleType.ADMINISTRATIVO));
  const [partnerships, setPartnerships] = useState<Partnership[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [invitePercent, setInvitePercent] = useState('80');
  const [joinCode, setJoinCode] = useState('');

  const load = useCallback(async () => {
    try {
      const [p, o] = await Promise.all([apiClient.get<Partnership[]>('/reseller/partnerships'), apiClient.get<Order[]>('/reseller/orders')]);
      setPartnerships(Array.isArray(p.data) ? p.data : []);
      setOrders(Array.isArray(o.data) ? o.data : []);
    } catch {
      toast.error('Não foi possível carregar a revenda agora.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (key: string, fn: () => Promise<unknown>, ok?: string) => {
    setBusy(key);
    try {
      await fn();
      if (ok) toast.success(ok);
      await load();
    } catch (e) {
      toast.error(errorMessage(e, 'Não foi possível concluir agora.'));
    } finally {
      setBusy(null);
    }
  };

  const owned = partnerships.filter((p) => p.role === 'OWNER');
  const joined = partnerships.filter((p) => p.role === 'RESELLER' && p.status === 'ACTIVE');

  if (loading) {
    return (
      <div className="py-8 text-center text-gray-500">
        <Loader2 className="w-5 h-5 animate-spin inline mr-2" />Carregando revenda...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="pt-6 space-y-4">
          <div className="flex items-start gap-2">
            <Handshake className="w-5 h-5 text-gray-500 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-gray-900">Rede de revenda: vender pontos junto com outro exibidor</p>
              <p className="text-sm text-gray-600">
                Serve para fechar negócio em cidades onde você não tem pontos, ou para outro exibidor vender os seus.
                Exemplo: um cliente quer anunciar em Goiânia e em Brasília, mas você só tem pontos em Brasília. Com uma
                parceria, você vê os pontos livres do parceiro de Goiânia, monta o pedido e ele aprova.
              </p>
            </div>
          </div>
          <SetupGuide
            title="Como funciona (passo a passo)"
            steps={[
              { text: 'Quem é dono dos pontos define o repasse (%) combinado com o parceiro, clica em "Convidar revendedor" e envia o código gerado (por WhatsApp ou e-mail). O percentual não é fixo nem definido por lei: é um acordo entre vocês e pode ser mudado depois.' },
              { text: 'O parceiro precisa ter conta no OneMedia (qualquer plano). Ele digita o código em "Recebeu um código?" e clica em Entrar. A parceria fica ativa e aparece o nome da empresa dele aqui.' },
              { text: 'O dono escolhe quais pontos libera para esse parceiro e o percentual de repasse. Exemplo: com 80%, um ponto de R$ 1.000 por mês custa R$ 800 para o parceiro, que pode vender pelo preço que quiser.' },
              { text: 'O parceiro escolhe o período, vê só os pontos livres com o preço de tabela e o repasse, informa o preço de venda (para ver a margem) e envia o pedido. As faces ficam pré-reservadas esperando o dono responder, pelo prazo que o dono escolheu abaixo (48 horas se ele não mudar).' },
              { text: 'Quando o dono aceita, o pedido vira um rascunho de proposta na conta dele, e na conta do parceiro aparece uma conta a pagar no Financeiro com o valor do repasse. Os dois acompanham a campanha aqui, e o parceiro copia o link com as fotos de checking para o cliente dele.' },
              { text: 'O pagamento entre vocês é combinado e feito fora da plataforma (Pix, boleto etc.). Depois, o parceiro marca a conta como paga.' },
            ]}
            footer="Ninguém vê os seus clientes, preços internos ou pontos que você não liberou. Você pode encerrar a parceria quando quiser."
          />
          {isAdmin && (
            <div className="flex flex-wrap gap-3 items-end">
              <div className="flex gap-2 items-end">
                <div className="space-y-1">
                  <Label htmlFor="invite-percent">Repasse (%)</Label>
                  <Input
                    id="invite-percent"
                    type="number"
                    min={1}
                    max={100}
                    value={invitePercent}
                    onChange={(e) => setInvitePercent(e.target.value)}
                    className="w-24"
                    title="Quanto do seu preço de tabela o parceiro paga a você. Não é fixo: você combina com o parceiro."
                  />
                </div>
                <Button
                  variant="outline"
                  disabled={busy === 'invite' || !(Number(invitePercent) >= 1 && Number(invitePercent) <= 100)}
                  onClick={() => void run('invite', () => apiClient.post('/reseller/invites', { repassePercent: Number(invitePercent) }), 'Convite criado. Envie o código ao parceiro.')}
                >
                  Convidar revendedor
                </Button>
              </div>
              <div className="flex gap-2 items-end">
                <div className="space-y-1">
                  <Label htmlFor="reseller-code">Recebeu um código?</Label>
                  <Input id="reseller-code" placeholder="Ex.: ABCD2345" value={joinCode} onChange={(e) => setJoinCode(e.target.value)} className="w-40" />
                </div>
                <Button
                  disabled={!joinCode.trim() || busy === 'join'}
                  onClick={() =>
                    void run('join', async () => {
                      await apiClient.post('/reseller/join', { code: joinCode });
                      setJoinCode('');
                    }, 'Parceria ativa. Agora você vê os pontos que o parceiro liberar.')
                  }
                >
                  Entrar
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <HoldHoursCard isAdmin={isAdmin} />

      {owned.length > 0 && (
        <Card>
          <CardContent className="pt-6 space-y-3">
            <p className="text-sm font-medium text-gray-900">Quem revende os seus pontos</p>
            {owned.map((p) => (
              <OwnerPartnershipRow key={p.id} p={p} isAdmin={isAdmin} busy={busy} run={run} />
            ))}
          </CardContent>
        </Card>
      )}

      {joined.length > 0 && <ResellerOrderForm partnerships={joined} onSent={load} />}

      {joined.length > 0 && isAdmin && (
        <Card>
          <CardContent className="pt-6 space-y-2">
            <p className="text-sm font-medium text-gray-900">Parceiros de quem você revende</p>
            {joined.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 text-sm border rounded-md p-3">
                <span>
                  {p.partner?.name ?? 'Parceiro'} {p.partner?.city ? <span className="text-gray-500">· {p.partner.city}</span> : null} ·{' '}
                  {p.sharedPointsCount} ponto(s) · repasse {p.repassePercent}%
                </span>
                <Button size="sm" variant="ghost" disabled={busy === `end-${p.id}`} onClick={() => void run(`end-${p.id}`, () => apiClient.post(`/reseller/partnerships/${p.id}/end`), 'Parceria encerrada.')}>
                  Encerrar
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="pt-6 space-y-3">
          <p className="text-sm font-medium text-gray-900">Pedidos de revenda</p>
          {orders.length === 0 ? (
            <p className="text-sm text-gray-500">Nenhum pedido ainda.</p>
          ) : (
            orders.map((o) => (
              <div key={o.id} className="border rounded-md p-3 text-sm space-y-1">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="font-medium">
                    {o.role === 'OWNER' ? `${o.partnerName} quer revender` : `Pedido a ${o.partnerName}`} · {o.clientLabel}
                  </span>
                  <span className={o.status === 'SENT' ? 'text-amber-600' : o.status === 'ACCEPTED' ? 'text-green-700' : 'text-gray-500'}>{STATUS_LABEL[o.status]}</span>
                </div>
                <p className="text-gray-600">
                  {formatDateBR(o.startDate)} a {formatDateBR(o.endDate)} · {o.items.length} face(s) · repasse {formatBRL(o.totalAmount)}
                </p>
                <p className="text-xs text-gray-500">{o.items.map((i) => i.label).join(' · ')}</p>
                {o.role === 'RESELLER' && o.saleAmount != null && (
                  <p className="text-xs text-gray-700">
                    Venda ao cliente {formatBRL(o.saleAmount)} · sua margem{' '}
                    <span style={{ color: (o.margin ?? 0) >= 0 ? '#15803d' : '#b91c1c', fontWeight: 600 }}>{formatBRL(o.margin ?? 0)}</span>
                  </p>
                )}
                {o.status === 'SENT' && o.holdUntil && (
                  <p className="text-xs text-amber-700">
                    Faces pré-reservadas até {formatHold(o.holdUntil)}.{' '}
                    {o.role === 'OWNER' ? 'Sem resposta até lá, o pedido vence e as faces ficam livres.' : 'Se o parceiro não responder até lá, o pedido vence.'}
                  </p>
                )}
                {o.status === 'ACCEPTED' && o.progress && (
                  <div className="rounded-md bg-gray-50 p-2 text-xs text-gray-700 space-y-0.5">
                    <p>
                      <span className="font-medium">Andamento:</span> {o.progress.stage}
                    </p>
                    {o.progress.campaign && (
                      <p>
                        Campanha de {formatDateBR(o.progress.campaign.startDate)} a {formatDateBR(o.progress.campaign.endDate)} · checking{' '}
                        {o.progress.campaign.checkInPhotos} de {o.progress.campaign.faces} foto(s)
                      </p>
                    )}
                  </div>
                )}
                {o.note && <p className="text-xs text-gray-500">Obs.: {o.note}</p>}
                {o.decisionNote && <p className="text-xs text-gray-500">Resposta: {o.decisionNote}</p>}
                <div className="flex flex-wrap gap-2 pt-1">
                  {o.role === 'OWNER' && o.status === 'SENT' && (
                    <>
                      <Button size="sm" disabled={busy === `acc-${o.id}`} onClick={() => void run(`acc-${o.id}`, () => apiClient.post(`/reseller/orders/${o.id}/accept`), 'Pedido aceito. A proposta em rascunho está em Propostas.')}>
                        Aceitar
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy === `rej-${o.id}`}
                        onClick={() => {
                          const note = window.prompt('Motivo da recusa (opcional):') ?? '';
                          void run(`rej-${o.id}`, () => apiClient.post(`/reseller/orders/${o.id}/reject`, { note }), 'Pedido recusado.');
                        }}
                      >
                        Recusar
                      </Button>
                    </>
                  )}
                  {o.role === 'RESELLER' && o.status === 'SENT' && (
                    <Button size="sm" variant="outline" disabled={busy === `can-${o.id}`} onClick={() => void run(`can-${o.id}`, () => apiClient.post(`/reseller/orders/${o.id}/cancel`), 'Pedido cancelado.')}>
                      Cancelar pedido
                    </Button>
                  )}
                  {o.status === 'ACCEPTED' && o.progress?.campaign && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy === `trk-${o.id}`}
                      onClick={() =>
                        void run(`trk-${o.id}`, async () => {
                          const res = await apiClient.get<{ url: string | null }>(`/reseller/orders/${o.id}/tracking-link`);
                          const url = res.data?.url;
                          if (!url) throw new Error('Link indisponível.');
                          try {
                            await navigator.clipboard.writeText(url);
                            toast.success('Link de acompanhamento copiado. Ele mostra o andamento e as fotos, sem valores.');
                          } catch {
                            window.open(url, '_blank', 'noopener');
                          }
                        })
                      }
                    >
                      Copiar link de acompanhamento
                    </Button>
                  )}
                  {o.role === 'OWNER' && o.ownerProposalId && (
                    <Button size="sm" variant="link" onClick={() => navigate(`/app/proposals?proposalId=${o.ownerProposalId}`)}>
                      Abrir proposta
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function OwnerPartnershipRow({
  p,
  isAdmin,
  busy,
  run,
}: {
  p: Partnership;
  isAdmin: boolean;
  busy: string | null;
  run: (key: string, fn: () => Promise<unknown>, ok?: string) => Promise<void>;
}) {
  const [percent, setPercent] = useState(String(p.repassePercent));
  const [picking, setPicking] = useState(false);
  const [points, setPoints] = useState<MyPoint[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set(p.sharedPointIds ?? []));
  const [filter, setFilter] = useState('');

  const openPicker = async () => {
    setPicking(true);
    if (points.length) return;
    try {
      const res = await apiClient.get<any>('/media-points', { params: { summary: true, pageSize: 500 } });
      const list: MyPoint[] = Array.isArray(res.data) ? res.data : Array.isArray(res.data?.data) ? res.data.data : [];
      setPoints(list);
    } catch {
      toast.error('Não foi possível carregar seus pontos.');
    }
  };
  const visible = useMemo(() => {
    const f = filter.trim().toLowerCase();
    return f ? points.filter((pt) => `${pt.name} ${pt.addressCity ?? ''}`.toLowerCase().includes(f)) : points;
  }, [points, filter]);

  if (p.status === 'PENDING') {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm border rounded-md p-3">
        <span>
          Convite aberto: <span className="font-mono font-semibold tracking-wider">{p.inviteCode}</span>{' '}
          <span className="text-gray-500">· aguardando o parceiro digitar o código · repasse {p.repassePercent}%</span>
          <span className="block text-xs text-gray-500">Quando ele aceitar, esta linha mostra o nome da empresa dele e você libera os pontos.</span>
        </span>
        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <Input type="number" min={1} max={100} value={percent} onChange={(e) => setPercent(e.target.value)} className="w-20 h-8" aria-label="Repasse %" />
            <Button size="sm" variant="outline" disabled={busy === `pct-${p.id}` || Number(percent) === p.repassePercent} onClick={() => void run(`pct-${p.id}`, () => apiClient.put(`/reseller/partnerships/${p.id}/repasse`, { repassePercent: Number(percent) }), 'Repasse atualizado.')}>
              Salvar %
            </Button>
          <Button size="sm" variant="ghost" disabled={busy === `end-${p.id}`} onClick={() => void run(`end-${p.id}`, () => apiClient.post(`/reseller/partnerships/${p.id}/end`), 'Convite cancelado.')}>
            Cancelar convite
          </Button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="border rounded-md p-3 text-sm space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span>
          <span className="font-medium">{p.partner?.name ?? 'Parceiro'}</span>
          {p.partner?.city ? <span className="text-gray-500"> · {p.partner.city}</span> : null} · {p.sharedPointsCount} ponto(s) liberado(s)
          {p.acceptedAt ? <span className="text-gray-500"> · aceitou em {new Date(p.acceptedAt).toLocaleDateString('pt-BR')}</span> : null}
        </span>
        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <Label htmlFor={`pct-${p.id}`} className="text-xs">Repasse %</Label>
            <Input id={`pct-${p.id}`} type="number" min={1} max={100} value={percent} onChange={(e) => setPercent(e.target.value)} className="w-20 h-8" />
            <Button size="sm" variant="outline" disabled={busy === `pct-${p.id}` || Number(percent) === p.repassePercent} onClick={() => void run(`pct-${p.id}`, () => apiClient.put(`/reseller/partnerships/${p.id}/repasse`, { repassePercent: Number(percent) }), 'Repasse atualizado.')}>
              Salvar
            </Button>
            <Button size="sm" variant="outline" onClick={() => void openPicker()}>
              Escolher pontos
            </Button>
            <Button size="sm" variant="ghost" disabled={busy === `end-${p.id}`} onClick={() => void run(`end-${p.id}`, () => apiClient.post(`/reseller/partnerships/${p.id}/end`), 'Parceria encerrada.')}>
              Encerrar
            </Button>
          </div>
        )}
      </div>
      <p className="text-xs text-gray-500">O parceiro paga {p.repassePercent}% do seu preço de tabela, proporcional aos dias.</p>
      {picking && (
        <div className="space-y-2">
          <Input placeholder="Filtrar por nome ou cidade" value={filter} onChange={(e) => setFilter(e.target.value)} />
          <div className="max-h-64 overflow-auto border rounded-md divide-y">
            {visible.map((pt) => (
              <label key={pt.id} className="flex items-center gap-2 px-3 py-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selected.has(pt.id)}
                  onChange={(e) => {
                    const next = new Set(selected);
                    if (e.target.checked) next.add(pt.id);
                    else next.delete(pt.id);
                    setSelected(next);
                  }}
                />
                <span>{pt.name}</span>
                {pt.addressCity ? <span className="text-gray-500 text-xs">{pt.addressCity}</span> : null}
              </label>
            ))}
            {visible.length === 0 && <p className="px-3 py-2 text-gray-500">Nenhum ponto.</p>}
          </div>
          <div className="flex gap-2">
            <Button size="sm" disabled={busy === `pts-${p.id}`} onClick={() => void run(`pts-${p.id}`, async () => {
              await apiClient.put(`/reseller/partnerships/${p.id}/points`, { mediaPointIds: [...selected] });
              setPicking(false);
            }, 'Pontos liberados atualizados.')}>
              Salvar {selected.size} ponto(s)
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setPicking(false)}>Fechar</Button>
          </div>
        </div>
      )}
    </div>
  );
}

function ResellerOrderForm({ partnerships, onSent }: { partnerships: Partnership[]; onSent: () => Promise<void> }) {
  const [partnershipId, setPartnershipId] = useState(partnerships[0]?.id ?? '');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [catalog, setCatalog] = useState<CatalogPoint[] | null>(null);
  const [holdHours, setHoldHours] = useState<number>(48);
  const [salePrice, setSalePrice] = useState('');
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [clientLabel, setClientLabel] = useState('');
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);

  const periodOk = !!startDate && !!endDate && endDate >= startDate;

  const loadCatalog = async () => {
    setLoadingCatalog(true);
    setChosen(new Set());
    try {
      const res = await apiClient.get<{ points: CatalogPoint[]; holdHours?: number }>(`/reseller/partnerships/${partnershipId}/catalog`, {
        params: periodOk ? { startDate, endDate } : {},
      });
      setCatalog(res.data?.points ?? []);
      if (res.data?.holdHours) setHoldHours(res.data.holdHours);
    } catch (e) {
      toast.error(errorMessage(e, 'Não foi possível carregar os pontos do parceiro.'));
    } finally {
      setLoadingCatalog(false);
    }
  };

  const { total, table } = useMemo(() => {
    if (!catalog) return { total: 0, table: 0 };
    let sum = 0;
    let tab = 0;
    for (const pt of catalog)
      for (const u of pt.units)
        if (chosen.has(u.id)) {
          sum += u.repassePeriod ?? 0;
          tab += u.tablePeriod ?? 0;
        }
    return { total: Math.round(sum * 100) / 100, table: Math.round(tab * 100) / 100 };
  }, [catalog, chosen]);
  const saleValue = salePrice.trim() ? Number(salePrice.replace(/\./g, '').replace(',', '.')) : null;
  const saleOk = saleValue === null || (Number.isFinite(saleValue) && saleValue >= 0);
  const margin = saleValue !== null && Number.isFinite(saleValue) ? Math.round((saleValue - total) * 100) / 100 : null;

  const send = async () => {
    setSending(true);
    try {
      await apiClient.post('/reseller/orders', {
        partnershipId,
        startDate,
        endDate,
        clientLabel,
        note,
        mediaUnitIds: [...chosen],
        saleAmount: saleValue,
      });
      toast.success(`Pedido enviado. As faces ficam reservadas por ${holdHours} horas esperando o parceiro.`);
      setChosen(new Set());
      setClientLabel('');
      setNote('');
      setSalePrice('');
      await onSent();
      await loadCatalog();
    } catch (e) {
      toast.error(errorMessage(e, 'Não foi possível enviar o pedido.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <Card>
      <CardContent className="pt-6 space-y-4">
        <p className="text-sm font-medium text-gray-900">Vender pontos de parceiro</p>
        <div className="grid gap-3 sm:grid-cols-4 items-end">
          <div className="space-y-1 sm:col-span-2">
            <Label htmlFor="rs-partner">Parceiro</Label>
            <select id="rs-partner" className="w-full h-9 rounded-md border border-gray-300 bg-white px-2 text-sm" value={partnershipId} onChange={(e) => { setPartnershipId(e.target.value); setCatalog(null); }}>
              {partnerships.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.partner?.name ?? 'Parceiro'} · {p.sharedPointsCount} ponto(s) · repasse {p.repassePercent}%
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="rs-start">Início</Label>
            <Input id="rs-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="rs-end">Fim</Label>
            <Input id="rs-end" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>
        </div>
        <Button variant="outline" disabled={!partnershipId || loadingCatalog} onClick={() => void loadCatalog()}>
          {loadingCatalog && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
          {periodOk ? 'Ver pontos livres no período' : 'Ver pontos do parceiro'}
        </Button>

        {catalog && (
          <div className="space-y-3">
            {catalog.length === 0 && <p className="text-sm text-gray-500">O parceiro ainda não liberou pontos.</p>}
            <div className="max-h-80 overflow-auto border rounded-md divide-y">
              {catalog.map((pt) => (
                <div key={pt.id} className="px-3 py-2 text-sm">
                  <p className="font-medium">
                    {pt.name} <span className="text-gray-500 font-normal">· {pt.city}</span>
                  </p>
                  {pt.units.map((u) => (
                    <label key={u.id} className={`flex items-center gap-2 py-1 ${u.available === false ? 'opacity-50' : 'cursor-pointer'}`}>
                      <input
                        type="checkbox"
                        disabled={!periodOk || u.available === false || u.repasseMonth === null}
                        checked={chosen.has(u.id)}
                        onChange={(e) => {
                          const next = new Set(chosen);
                          if (e.target.checked) next.add(u.id);
                          else next.delete(u.id);
                          setChosen(next);
                        }}
                      />
                      <span>{u.label}</span>
                      <span className="text-gray-500 text-xs">
                        {u.repasseMonth === null
                          ? 'sob consulta (peça o valor ao parceiro)'
                          : u.repassePeriod !== null
                            ? `tabela ${formatBRL(u.tablePeriod ?? 0)} · repasse ${formatBRL(u.repassePeriod)} no período`
                            : `repasse ${formatBRL(u.repasseMonth)}/mês`}
                        {u.available === false ? ' · ocupada' : ''}
                      </span>
                    </label>
                  ))}
                </div>
              ))}
            </div>
            {!periodOk && <p className="text-xs text-gray-500">Escolha o período para ver a disponibilidade e montar o pedido.</p>}
            {periodOk && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="rs-client">Anunciante</Label>
                  <Input id="rs-client" placeholder="Nome do seu cliente" value={clientLabel} onChange={(e) => setClientLabel(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="rs-sale">Preço de venda ao seu cliente (opcional)</Label>
                  <Input
                    id="rs-sale"
                    inputMode="decimal"
                    placeholder="Ex.: 5000"
                    value={salePrice}
                    onChange={(e) => setSalePrice(e.target.value)}
                  />
                  <p className="text-xs text-gray-500">Só você vê. Serve para calcular sua margem.</p>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="rs-note">Observação para o parceiro (opcional)</Label>
                  <Input id="rs-note" value={note} onChange={(e) => setNote(e.target.value)} />
                </div>
              </div>
            )}
            {periodOk && (
              <div className="space-y-2">
                <div className="rounded-md border p-3 text-sm grid gap-1" style={{ gridTemplateColumns: '1fr auto' }}>
                  <span className="text-gray-600">Tabela do parceiro no período</span>
                  <span className="font-medium" style={{ textAlign: 'right' }}>{formatBRL(table)}</span>
                  <span className="text-gray-600">Você paga ao parceiro (repasse)</span>
                  <span className="font-medium" style={{ textAlign: 'right' }}>{formatBRL(total)}</span>
                  {margin !== null && (
                    <>
                      <span className="text-gray-600">Sua margem</span>
                      <span className="font-semibold" style={{ textAlign: 'right', color: margin >= 0 ? '#15803d' : '#b91c1c' }}>
                        {formatBRL(margin)}
                        {saleValue ? ` (${Math.round((margin / saleValue) * 100)}%)` : ''}
                      </span>
                    </>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Button disabled={sending || chosen.size === 0 || !clientLabel.trim() || !saleOk} onClick={() => void send()}>
                    {sending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Enviar pedido ({chosen.size} face(s))
                  </Button>
                  <span className="text-xs text-gray-500">
                    Ao enviar, as faces ficam reservadas para você por {holdHours} horas enquanto o parceiro responde.
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

const HOLD_PRESETS = [24, 48, 72];

/** Dono das faces escolhe por quanto tempo um pedido de revenda segura as faces até ele responder. */
function HoldHoursCard({ isAdmin }: { isAdmin: boolean }) {
  const [hours, setHours] = useState<number | null>(null);
  const [custom, setCustom] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiClient
      .get<{ holdHours: number }>('/reseller/settings')
      .then((r) => {
        setHours(r.data.holdHours);
        if (!HOLD_PRESETS.includes(r.data.holdHours)) setCustom(String(r.data.holdHours));
      })
      .catch(() => setHours(48));
  }, []);

  const save = async (value: number) => {
    if (!Number.isInteger(value) || value < 1 || value > 168) {
      toast.error('Escolha de 1 a 168 horas.');
      return;
    }
    setSaving(true);
    try {
      const r = await apiClient.put<{ holdHours: number }>('/reseller/settings', { holdHours: value });
      setHours(r.data.holdHours);
      toast.success(`Pré-reserva: ${r.data.holdHours} horas.`);
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Não foi possível salvar.');
    } finally {
      setSaving(false);
    }
  };

  if (hours === null) return null;
  const isPreset = HOLD_PRESETS.includes(hours);
  return (
    <Card>
      <CardContent className="pt-6 space-y-3">
        <div>
          <p className="text-sm font-medium text-gray-900">Prazo da pré-reserva dos seus pontos</p>
          <p className="text-sm text-gray-600">
            Quando um parceiro manda um pedido, as faces ficam reservadas para ele até você aceitar ou recusar. Depois desse
            prazo, o pedido vence e as faces voltam a ficar livres. Hoje: <strong>{hours} horas</strong>.
          </p>
        </div>
        {isAdmin ? (
          <div className="flex flex-wrap items-end gap-2">
            {HOLD_PRESETS.map((h) => (
              <Button key={h} variant={hours === h ? 'default' : 'outline'} disabled={saving} onClick={() => void save(h)}>
                {h} horas{h === 48 ? ' (padrão)' : ''}
              </Button>
            ))}
            <div className="flex items-end gap-2">
              <div className="space-y-1">
                <Label htmlFor="hold-custom">Outro (1 a 168 h)</Label>
                <Input
                  id="hold-custom"
                  type="number"
                  min={1}
                  max={168}
                  value={custom}
                  onChange={(e) => setCustom(e.target.value)}
                  className="w-28"
                  placeholder={isPreset ? 'Ex.: 12' : undefined}
                />
              </div>
              <Button variant={!isPreset ? 'default' : 'outline'} disabled={saving || !custom} onClick={() => void save(Number(custom))}>
                Usar
              </Button>
            </div>
          </div>
        ) : (
          <p className="text-xs text-gray-500">Só o perfil Administrativo pode mudar esse prazo.</p>
        )}
        <p className="text-xs text-gray-500">
          O dia em que a campanha começa segue o horário de corte em Configurações › Empresa › Cardápio para agências.
        </p>
      </CardContent>
    </Card>
  );
}
