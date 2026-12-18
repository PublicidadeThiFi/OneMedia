import { useEffect, useState } from 'react';
import { FileUp, AlertTriangle, Copy, FileText, Loader2, Mail, Plus, Search, Upload } from 'lucide-react';
import { toast } from 'sonner';
import apiClient from '../../lib/apiClient';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Checkbox } from '../ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { FileDropZone } from '../ui/file-dropzone';
import { applyNet, piNetFactor } from '../../lib/piNet';
import { formatMoney } from '../../lib/format';

/**
 * Onda 2: PI recebido da agência vira proposta aprovada.
 * 1) envia o PI (PDF, imagem ou texto) e a IA lê os campos;
 * 2) a pessoa revisa cliente, faces, datas e valores;
 * 3) confirma: cliente (se novo), proposta aprovada, campanha, reservas e cobrança.
 * O arquivo não fica guardado no servidor.
 */

type Party = { name: string | null; cnpj: string | null };
type PiItem = {
  description: string;
  pointName: string | null;
  faceLabel: string | null;
  city: string | null;
  state: string | null;
  startDate: string | null;
  endDate: string | null;
  quantity: number;
  unitPrice: number | null;
  totalPrice: number | null;
};
type Extraction = {
  piNumber: string | null;
  campaignName: string | null;
  agency: Party;
  advertiser: Party;
  contactName: string | null;
  contactEmail: string | null;
  startDate: string | null;
  endDate: string | null;
  grossTotal: number | null;
  agencyCommissionPercent: number | null;
  netTotal: number | null;
  items: PiItem[];
};
type UnitOption = { mediaUnitId: string; label: string; pointName: string; city: string | null; state: string | null; score?: number };
type Matches = {
  client: { suggestedId: string | null; candidates: Array<{ id: string; name: string; cnpj: string | null; matchedBy: string }> };
  items: Array<{ index: number; suggestedMediaUnitId: string | null; candidates: UnitOption[] }>;
};
type PiView = {
  id: string;
  status: 'READY' | 'FAILED' | 'CONFIRMED' | 'DISCARDED';
  error: { code: string; message: string } | null;
  extracted: Extraction | null;
  matches: Matches | null;
  proposalId: string | null;
  sourceName?: string | null;
  createdAt?: string;
};
type InboxInfo = { available: boolean; address: string | null };
type Row = {
  include: boolean;
  description: string;
  mediaUnitId: string;
  startDate: string;
  endDate: string;
  unitPrice: string;
  quantity: number;
  options: UnitOption[];
  search: string;
  manual?: boolean;
  grossPrice?: number | null;
};

const NEW_CLIENT = '__new__';
const brl = (n: number | null | undefined) =>
  n == null ? '-' : formatMoney(n);
const dateBr = (d: string | null) => (d ? d.split('-').reverse().join('/') : '-');
const MATCHED_BY: Record<string, string> = {
  ADVERTISER_CNPJ: 'CNPJ do anunciante',
  AGENCY_CNPJ: 'CNPJ da agência',
  NAME: 'nome parecido',
};

function apiError(error: unknown, fallback: string): string {
  const data = (error as { response?: { data?: { message?: unknown } } })?.response?.data;
  const msg = Array.isArray(data?.message) ? data?.message[0] : data?.message;
  return typeof msg === 'string' && msg ? msg : fallback;
}

function toMoneyInput(n: number | null): string {
  return n == null ? '' : String(n).replace('.', ',');
}

function parseMoneyInput(v: string): number | null {
  const s = v.replace(/[^\d,.-]/g, '');
  if (!s) return null;
  const n = Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function unitsFromPoints(points: any[]): UnitOption[] {
  return points
    .filter((p) => p && p.isActive !== false)
    .flatMap((p) =>
      (Array.isArray(p.units) ? p.units : [])
        .filter((u: any) => u && u.id && u.isActive !== false)
        .map((u: any) => ({ mediaUnitId: u.id, label: u.label, pointName: p.name, city: p.addressCity ?? null, state: p.addressState ?? null })),
    )
    .sort((a, b) => `${a.pointName} ${a.label}`.localeCompare(`${b.pointName} ${b.label}`, 'pt-BR'));
}

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (proposalId: string) => void;
  /** Abre direto um PI já lido (ex.: recebido por e-mail). */
  piImportId?: string | null;
};

export function PiImportDialog({ open, onOpenChange, onCreated, piImportId }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState<'upload' | 'confirm' | 'discard' | null>(null);
  const [pi, setPi] = useState<PiView | null>(null);
  const [clientChoice, setClientChoice] = useState<string>(NEW_CLIENT);
  const [newClient, setNewClient] = useState({ companyName: '', cnpj: '', email: '' });
  const [rows, setRows] = useState<Row[]>([]);
  const [allFaces, setAllFaces] = useState<UnitOption[]>([]);
  const [facesLoading, setFacesLoading] = useState(false);
  const [useNet, setUseNet] = useState(true);

  const [inbox, setInbox] = useState<InboxInfo | null>(null);
  const [pending, setPending] = useState<PiView[]>([]);

  // Onda 5: endereço para encaminhar PIs e PIs já lidos aguardando revisão.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void apiClient
      .get<InboxInfo>('/pi-imports/inbox')
      .then((res) => !cancelled && setInbox(res.data))
      .catch(() => undefined);
    void apiClient
      .get<PiView[]>('/pi-imports')
      .then((res) => !cancelled && setPending((res.data ?? []).filter((p) => p.status === 'READY')))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open || !piImportId) return;
    let cancelled = false;
    void apiClient
      .get<PiView>(`/pi-imports/${piImportId}`)
      .then((res) => {
        if (cancelled) return;
        if (res.data?.status === 'READY') loadReview(res.data);
        else if (res.data?.status === 'CONFIRMED') toast.info('Este PI já foi confirmado.');
        else if (res.data?.status === 'DISCARDED') toast.info('Este PI foi descartado.');
        else if (res.data) setPi(res.data);
      })
      .catch(() => toast.error('Não foi possível abrir o PI.'));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, piImportId]);

  const copyInbox = async () => {
    if (!inbox?.address) return;
    try {
      await navigator.clipboard.writeText(inbox.address);
      toast.success('Endereço copiado.');
    } catch {
      toast.info(inbox.address);
    }
  };

  const reset = () => {
    setFile(null);
    setPi(null);
    setRows([]);
    setAllFaces([]);
    setBusy(null);
  };

  const close = (value: boolean) => {
    if (!value) reset();
    onOpenChange(value);
  };

  const loadAllFaces = async () => {
    setFacesLoading(true);
    try {
      const res = await apiClient.get<any>('/media-points', { params: { pageSize: 200, summary: true } });
      const points: any[] = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
      setAllFaces(unitsFromPoints(points));
    } catch {
      toast.error('Não foi possível carregar as faces do seu inventário. Use a busca pelo nome.');
    } finally {
      setFacesLoading(false);
    }
  };

  const loadReview = (view: PiView) => {
    setPi(view);
    const ex = view.extracted;
    const m = view.matches;
    if (!ex || !m) return;
    void loadAllFaces();
    setClientChoice(m.client.suggestedId ?? NEW_CLIENT);
    setUseNet(true);
    const factor = piNetFactor(ex);
    const party = ex.advertiser.name ? ex.advertiser : ex.agency;
    setNewClient({ companyName: party.name ?? '', cnpj: party.cnpj ?? '', email: ex.contactEmail ?? '' });
    setRows(
      ex.items.map((it, i) => {
        const match = m.items.find((x) => x.index === i);
        return {
          include: true,
          description: it.description,
          mediaUnitId: match?.suggestedMediaUnitId ?? '',
          startDate: it.startDate ?? ex.startDate ?? '',
          endDate: it.endDate ?? ex.endDate ?? '',
          unitPrice: toMoneyInput(applyNet(it.unitPrice, factor)),
          grossPrice: it.unitPrice,
          quantity: it.quantity || 1,
          options: match?.candidates ?? [],
          search: it.pointName ?? '',
        };
      }),
    );
  };

  const upload = async () => {
    if (!file) return;
    setBusy('upload');
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await apiClient.post<PiView>('/pi-imports', form, {
        timeout: 120_000,
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      loadReview(res.data);
    } catch (error) {
      toast.error(apiError(error, 'Não foi possível ler o PI. Tente de novo.'));
    } finally {
      setBusy(null);
    }
  };

  const updateRow = (i: number, patch: Partial<Row>) =>
    setRows((current) => current.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));

  const searchFaces = async (i: number) => {
    const term = rows[i]?.search.trim();
    if (!term) return;
    try {
      const res = await apiClient.get<any>('/media-points', { params: { search: term, pageSize: 20, summary: true } });
      const points: any[] = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
      const found = unitsFromPoints(points);
      if (!found.length) {
        toast.info('Nenhuma face encontrada com esse nome.');
        return;
      }
      const merged = [...rows[i].options];
      for (const f of found) if (!merged.some((o) => o.mediaUnitId === f.mediaUnitId)) merged.push(f);
      updateRow(i, { options: merged, mediaUnitId: rows[i].mediaUnitId || found[0].mediaUnitId });
    } catch {
      toast.error('Não foi possível buscar as faces.');
    }
  };

  const addItem = () => {
    const ex = pi?.extracted;
    setRows((current) => [
      ...current,
      {
        include: true,
        description: `Item ${current.length + 1}`,
        mediaUnitId: '',
        startDate: ex?.startDate ?? '',
        endDate: ex?.endDate ?? '',
        unitPrice: '',
        quantity: 1,
        options: [],
        search: '',
        manual: true,
      },
    ]);
  };

  const faceOptions = (r: Row): Array<UnitOption & { suggested: boolean }> => {
    const seen = new Set<string>();
    const out: Array<UnitOption & { suggested: boolean }> = [];
    for (const o of r.options) if (!seen.has(o.mediaUnitId)) { seen.add(o.mediaUnitId); out.push({ ...o, suggested: true }); }
    for (const o of allFaces) if (!seen.has(o.mediaUnitId)) { seen.add(o.mediaUnitId); out.push({ ...o, suggested: false }); }
    return out;
  };

  const netFactor = piNetFactor(pi?.extracted ?? null);

  const toggleNet = (value: boolean) => {
    setUseNet(value);
    setRows((current) =>
      current.map((r) => (r.manual || r.grossPrice == null ? r : { ...r, unitPrice: toMoneyInput(applyNet(r.grossPrice, value ? netFactor : null)) })),
    );
  };

  const included = rows.filter((r) => r.include);

  // Face ocupada no período do item (consulta o servidor; resultado guardado por face+datas).
  type Availability = { available: boolean; nextAvailableAt: string | null } | 'loading' | 'error';
  const [availability, setAvailability] = useState<Record<string, Availability>>({});
  const availabilityKey = (r: Row) =>
    r.mediaUnitId && r.startDate && r.endDate && r.endDate >= r.startDate ? `${r.mediaUnitId}|${r.startDate}|${r.endDate}` : '';
  useEffect(() => {
    const keys = rows.filter((r) => r.include).map(availabilityKey).filter((k) => k && !(k in availability));
    if (!keys.length) return;
    setAvailability((prev) => ({ ...prev, ...Object.fromEntries(keys.map((k) => [k, 'loading' as const])) }));
    for (const key of Array.from(new Set(keys))) {
      const [mediaUnitId, startDate, endDate] = key.split('|');
      apiClient
        .get<{ available: boolean; nextAvailableAt?: string | null }>('/reservations/availability', {
          params: { mediaUnitId, startDate, endDate },
        })
        .then((res) =>
          setAvailability((prev) => ({
            ...prev,
            [key]: { available: res.data?.available !== false, nextAvailableAt: res.data?.nextAvailableAt ?? null },
          })),
        )
        .catch(() => setAvailability((prev) => ({ ...prev, [key]: 'error' })));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows]);

  // A mesma face em dois itens com datas que se cruzam.
  const duplicateOf = (index: number): number => {
    const r = rows[index];
    if (!r.include || !r.mediaUnitId) return -1;
    return rows.findIndex(
      (o, j) =>
        j !== index &&
        o.include &&
        o.mediaUnitId === r.mediaUnitId &&
        !!o.startDate && !!o.endDate && !!r.startDate && !!r.endDate &&
        o.startDate <= r.endDate && r.startDate <= o.endDate,
    );
  };
  const rowProblem = (index: number): string | null => {
    const r = rows[index];
    if (!r.include || !r.mediaUnitId) return null;
    const dup = duplicateOf(index);
    if (dup >= 0) return `Esta face já está no item ${dup + 1} com datas que se cruzam. Escolha outra face.`;
    const a = availability[availabilityKey(r)];
    if (a && typeof a === 'object' && !a.available) {
      return `Face ocupada neste período${a.nextAvailableAt ? ` (livre a partir de ${new Date(a.nextAvailableAt).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })})` : ''}. Escolha outra face ou mude as datas.`;
    }
    return null;
  };
  const problems = rows.map((_, i) => rowProblem(i));
  const hasProblem = problems.some(Boolean);
  const reviewTotal = included.reduce((sum, r) => sum + (parseMoneyInput(r.unitPrice) ?? 0) * (r.quantity || 1), 0);

  const confirm = async () => {
    if (!pi) return;
    if (!included.length) {
      toast.error('Inclua pelo menos um item.');
      return;
    }
    const missing = included.findIndex((r) => !r.mediaUnitId);
    if (missing >= 0) {
      toast.error(`Escolha a face do item "${included[missing].description}".`);
      return;
    }
    const bad = problems.findIndex(Boolean);
    if (bad >= 0) {
      toast.error(`Item ${bad + 1}: ${problems[bad]}`);
      return;
    }
    setBusy('confirm');
    try {
      const res = await apiClient.post<PiView>(`/pi-imports/${pi.id}/confirm`, {
        client: clientChoice === NEW_CLIENT ? { create: newClient } : { id: clientChoice },
        items: included.map((r) => ({
          mediaUnitId: r.mediaUnitId,
          description: r.description.trim() || 'Item do PI',
          startDate: r.startDate,
          endDate: r.endDate,
          unitPrice: parseMoneyInput(r.unitPrice),
          quantity: r.quantity,
        })),
      });
      toast.success('Proposta aprovada criada a partir do PI, com campanha, reservas e cobrança.');
      const proposalId = res.data.proposalId;
      close(false);
      if (proposalId) onCreated(proposalId);
    } catch (error) {
      toast.error(apiError(error, 'Não foi possível criar a proposta.'));
    } finally {
      setBusy(null);
    }
  };

  const discard = async () => {
    if (!pi) return;
    setBusy('discard');
    try {
      await apiClient.post(`/pi-imports/${pi.id}/discard`);
      toast.success('PI descartado. Os dados lidos foram apagados.');
      close(false);
    } catch (error) {
      toast.error(apiError(error, 'Não foi possível descartar.'));
      setBusy(null);
    }
  };

  const ex = pi?.extracted ?? null;

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader icon={FileUp} iconTone="blue">
          <DialogTitle>Importar PI</DialogTitle>
          <DialogDescription>
            Envie o PI que a agência mandou. A IA lê os dados, você confere e o sistema cria a proposta aprovada, a campanha, as
            reservas e a cobrança. O arquivo não fica guardado.
          </DialogDescription>
        </DialogHeader>

        {!pi || pi.status === 'FAILED' ? (
          <div className="space-y-4">
            {pi?.status === 'FAILED' && (
              <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">{pi.error?.message}</div>
            )}
            <FileDropZone label="Solte o PI aqui">
              <div className="space-y-2">
                <Label htmlFor="pi-file">Arquivo do PI (PDF, imagem ou texto, até 10 MB). Clique para escolher ou arraste o arquivo para cá.</Label>
                <Input
                  id="pi-file"
                  type="file"
                  accept="application/pdf,image/png,image/jpeg,image/webp,text/plain"
                  onChange={(e) => {
                    setFile(e.target.files?.[0] ?? null);
                    setPi(null);
                  }}
                />
              </div>
            </FileDropZone>
            <div className="flex gap-2">
              <Button onClick={() => void upload()} disabled={!file || busy !== null}>
                {busy === 'upload' ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Upload className="w-4 h-4 mr-2" />}
                {busy === 'upload' ? 'Lendo o PI...' : 'Ler PI'}
              </Button>
            </div>
            <div className="text-xs text-gray-500">Cada leitura conta 1 na cota mensal de leituras de PI do seu plano.</div>
            {inbox?.available && inbox.address && (
              <div className="rounded border border-indigo-200 bg-indigo-50 p-3 text-sm text-indigo-900 space-y-2">
                <div className="flex items-center gap-2 font-medium">
                  <Mail className="w-4 h-4" />
                  Receber PI por e-mail
                </div>
                <div>
                  Encaminhe o e-mail da agência (com o PI em PDF ou imagem) para o endereço abaixo, ou peça para a agência mandar
                  direto. A IA lê sozinha e você recebe um aviso para conferir e confirmar.
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <code className="rounded bg-white px-2 py-1 text-xs break-all border border-indigo-100">{inbox.address}</code>
                  <Button type="button" size="sm" variant="outline" onClick={() => void copyInbox()}>
                    <Copy className="w-3 h-3 mr-1" />
                    Copiar
                  </Button>
                </div>
              </div>
            )}
            {pending.length > 0 && (
              <div className="space-y-2">
                <Label>PIs lidos aguardando revisão</Label>
                <div className="divide-y rounded border border-gray-200">
                  {pending.slice(0, 10).map((p) => {
                    const e = p.extracted;
                    const who = e?.advertiser.name || e?.agency.name || 'PI';
                    return (
                      <button
                        key={p.id}
                        type="button"
                        className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-gray-50"
                        onClick={() => loadReview(p)}
                      >
                        <span className="min-w-0">
                          <span className="font-medium text-gray-900">
                            {e?.piNumber ? `PI nº ${e.piNumber} · ` : ''}
                            {who}
                          </span>
                          <span className="block truncate text-xs text-gray-500">
                            {p.sourceName || 'Arquivo enviado'}
                            {p.createdAt ? ` · ${new Date(p.createdAt).toLocaleString('pt-BR')}` : ''}
                          </span>
                        </span>
                        <span className="shrink-0 text-xs text-indigo-700">Revisar</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            <div className="rounded border border-gray-200 bg-gray-50 p-3 text-sm text-gray-700 space-y-1">
              <div className="flex items-center gap-2 font-medium text-gray-900">
                <FileText className="w-4 h-4" />
                {ex?.piNumber ? `PI nº ${ex.piNumber}` : 'PI sem número'}
                {ex?.campaignName ? ` · ${ex.campaignName}` : ''}
              </div>
              <div>Agência: {ex?.agency.name ?? '-'}{ex?.agency.cnpj ? ` (CNPJ ${ex.agency.cnpj})` : ''}</div>
              <div>Anunciante: {ex?.advertiser.name ?? '-'}{ex?.advertiser.cnpj ? ` (CNPJ ${ex.advertiser.cnpj})` : ''}</div>
              <div>Período: {dateBr(ex?.startDate ?? null)} a {dateBr(ex?.endDate ?? null)}</div>
              <div>
                Bruto {brl(ex?.grossTotal)}
                {ex?.agencyCommissionPercent != null ? ` · comissão ${ex.agencyCommissionPercent}%` : ''} · líquido {brl(ex?.netTotal)}
              </div>
            </div>

            <div className="space-y-2">
              <Label>Cliente da proposta</Label>
              <Select value={clientChoice} onValueChange={setClientChoice}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(pi.matches?.client.candidates ?? []).map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name} ({MATCHED_BY[c.matchedBy] ?? 'encontrado'})
                    </SelectItem>
                  ))}
                  <SelectItem value={NEW_CLIENT}>Cadastrar cliente novo</SelectItem>
                </SelectContent>
              </Select>
              {clientChoice === NEW_CLIENT && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                  <Input placeholder="Nome ou razão social" value={newClient.companyName} onChange={(e) => setNewClient({ ...newClient, companyName: e.target.value })} />
                  <Input placeholder="CNPJ" value={newClient.cnpj} onChange={(e) => setNewClient({ ...newClient, cnpj: e.target.value })} />
                  <Input placeholder="E-mail" value={newClient.email} onChange={(e) => setNewClient({ ...newClient, email: e.target.value })} />
                </div>
              )}
            </div>

            <div className="space-y-3">
              <Label>Itens do PI</Label>
              {rows.length === 0 && <div className="text-sm text-gray-500">A IA não achou itens. Adicione os itens abaixo ou descarte e tente com outro arquivo.</div>}
              {rows.map((r, i) => (
                <div key={i} className="rounded border border-gray-200 p-3 space-y-2">
                  <label className="flex items-center gap-2 text-sm text-gray-800">
                    <Checkbox checked={r.include} onCheckedChange={(v) => updateRow(i, { include: v === true })} />
                    {r.manual ? 'Item adicionado por você' : r.description}
                  </label>
                  {r.include && r.manual && (
                    <Input placeholder="Descrição do item" value={r.description} onChange={(e) => updateRow(i, { description: e.target.value })} />
                  )}
                  {r.include && (
                    <>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        <Select value={r.mediaUnitId || undefined} onValueChange={(v) => updateRow(i, { mediaUnitId: v })}>
                          <SelectTrigger>
                            <SelectValue placeholder={facesLoading ? 'Carregando faces...' : 'Escolha a face do seu inventário'} />
                          </SelectTrigger>
                          <SelectContent>
                            {faceOptions(r).map((o) => (
                              <SelectItem key={o.mediaUnitId} value={o.mediaUnitId}>
                                {o.suggested ? '★ ' : ''}
                                {o.pointName} · face {o.label}
                                {o.city ? ` · ${o.city}/${o.state ?? ''}` : ''}
                              </SelectItem>
                            ))}
                            {!facesLoading && faceOptions(r).length === 0 && (
                              <div className="px-2 py-1.5 text-sm text-gray-500">Nenhuma face ativa no seu inventário.</div>
                            )}
                          </SelectContent>
                        </Select>
                        <div className="flex gap-2">
                          <Input placeholder="Buscar ponto pelo nome" value={r.search} onChange={(e) => updateRow(i, { search: e.target.value })} />
                          <Button type="button" variant="outline" onClick={() => void searchFaces(i)}>
                            <Search className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                        <div>
                          <Label className="text-xs">Início</Label>
                          <Input type="date" value={r.startDate} onChange={(e) => updateRow(i, { startDate: e.target.value })} />
                        </div>
                        <div>
                          <Label className="text-xs">Fim</Label>
                          <Input type="date" value={r.endDate} onChange={(e) => updateRow(i, { endDate: e.target.value })} />
                        </div>
                        <div>
                          <Label className="text-xs">{netFactor != null && useNet ? 'Valor líquido (R$)' : 'Valor (R$)'}</Label>
                          <Input inputMode="decimal" value={r.unitPrice} onChange={(e) => updateRow(i, { unitPrice: e.target.value })} />
                        </div>
                      </div>
                      {problems[i] && (
                        <div className="flex items-start gap-2 rounded border border-red-200 bg-red-50 p-2 text-sm text-red-800">
                          <AlertTriangle className="w-4 h-4 mt-0.5 flex-none" />
                          <span>{problems[i]}</span>
                        </div>
                      )}
                    </>
                  )}
                </div>
              ))}
              <Button type="button" variant="outline" size="sm" onClick={addItem} disabled={busy !== null}>
                <Plus className="w-4 h-4 mr-2" />
                Adicionar item
              </Button>
              <div className="text-xs text-gray-500">Faltou algum item do PI? Adicione aqui e escolha a face.</div>
            </div>

            {netFactor != null && (
              <label className="flex items-center gap-2 text-sm text-gray-800">
                <Checkbox checked={useNet} onCheckedChange={(v) => toggleNet(v === true)} />
                Descontar a comissão da agência ({Math.round((1 - netFactor) * 1000) / 10}%) e cobrar o valor líquido
              </label>
            )}

            <div className="text-sm text-gray-700">
              Total da proposta: <span className="font-medium text-gray-900">{brl(reviewTotal)}</span>
              {(() => {
                const ref = netFactor != null && useNet ? ex?.netTotal : ex?.grossTotal;
                const name = netFactor != null && useNet ? 'líquido' : 'bruto';
                return ref != null && Math.abs(reviewTotal - ref) > 0.01 ? (
                  <span className="text-gray-500"> ({name} do PI: {brl(ref)})</span>
                ) : null;
              })()}
            </div>

            <div className="flex flex-wrap justify-between gap-2">
              <Button variant="ghost" onClick={() => void discard()} disabled={busy !== null}>
                Descartar PI
              </Button>
              <Button onClick={() => void confirm()} disabled={busy !== null || !included.length || hasProblem}>
                {busy === 'confirm' && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Criar proposta aprovada
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
