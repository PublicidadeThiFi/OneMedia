import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, FileText, Loader2, RefreshCw, Repeat, Trash2, Wrench } from 'lucide-react';
import { toast } from 'sonner';
import apiClient from '../../lib/apiClient';
import { resolveUploadsUrl } from '../../lib/format';
import {
  fileSize,
  requestStatusLabel,
  requestStatusTone,
  type PortalRequest,
} from '../../lib/campaignPortal';
import { Button } from '../ui/button';

const when = (v: string | null) =>
  v ? new Date(v).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';

const TONE: Record<string, string> = {
  green: 'bg-green-100 text-green-800',
  amber: 'bg-amber-100 text-amber-800',
  gray: 'bg-gray-100 text-gray-700',
};

/** Onda 4: artes e pedidos de renovação que chegam pelo link da campanha. */
export function CampaignPortalRequestsPanel({ campaignId }: { campaignId: string }) {
  const [items, setItems] = useState<PortalRequest[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await apiClient.get<{ items: PortalRequest[] }>(`/campaigns/${campaignId}/portal`);
      setItems(res.data.items ?? []);
    } catch (err: any) {
      setError(err?.response?.status === 404 ? 'Esta função ainda está sendo publicada.' : 'Não foi possível carregar os pedidos.');
      setItems([]);
    }
  }, [campaignId]);

  useEffect(() => {
    void load();
  }, [load]);

  const respond = async (r: PortalRequest, status: string) => {
    const note = (notes[r.id] ?? '').trim();
    if (status === 'CHANGES' && !note) {
      toast.error('Escreva o que precisa ajustar na arte.');
      return;
    }
    setBusy(r.id);
    try {
      const res = await apiClient.patch<PortalRequest>(`/campaigns/${campaignId}/portal/requests/${r.id}`, { status, note });
      setItems((prev) => (prev ?? []).map((x) => (x.id === r.id ? res.data : x)));
      toast.success('Resposta salva. Quem enviou vê no link da campanha.');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Não foi possível salvar.');
    } finally {
      setBusy(null);
    }
  };

  const remove = async (r: PortalRequest) => {
    setBusy(r.id);
    try {
      await apiClient.delete(`/campaigns/${campaignId}/portal/requests/${r.id}`);
      setItems((prev) => (prev ?? []).filter((x) => x.id !== r.id));
      toast.success('Removido.');
    } catch {
      toast.error('Não foi possível remover.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-gray-900">Artes e pedidos pelo link</h3>
          <p className="text-sm text-gray-600">
            A agência ou o anunciante envia a arte e pede renovação pelo link de acompanhamento (aba Resumo).
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => void load()}>
          <RefreshCw className="w-4 h-4 mr-2" />
          Atualizar
        </Button>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {items === null && (
        <p className="flex items-center gap-2 text-sm text-gray-500">
          <Loader2 className="w-4 h-4 animate-spin" /> Carregando…
        </p>
      )}
      {items && items.length === 0 && !error && (
        <p className="text-sm text-gray-500">Nada recebido ainda.</p>
      )}

      {(items ?? []).map((r) => {
        const url = resolveUploadsUrl(r.fileUrl);
        const isImage = String(r.fileMime ?? '').startsWith('image/');
        return (
          <div key={r.id} className="rounded-lg border border-gray-200 p-4 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              {r.kind === 'ARTWORK' ? <FileText className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
              <span className="font-medium text-gray-900">{r.kind === 'ARTWORK' ? 'Arte enviada' : 'Pedido de renovação'}</span>
              <span className={`rounded-full px-2 py-0.5 text-xs ${TONE[requestStatusTone(r)]}`}>{requestStatusLabel(r)}</span>
              <span className="text-xs text-gray-500">{when(r.createdAt)}</span>
            </div>
            <div className="text-sm text-gray-700">
              {r.senderName}
              {r.senderContact ? ` · ${r.senderContact}` : ''}
            </div>
            {r.message && <p className="text-sm text-gray-700 whitespace-pre-line">{r.message}</p>}
            {url && (
              <div className="flex flex-wrap items-center gap-3">
                {isImage && <img src={url} alt="" className="h-24 rounded border border-gray-200 object-cover" />}
                <a href={url} target="_blank" rel="noreferrer" className="text-sm text-indigo-600 underline">
                  {r.fileName ?? 'Abrir arquivo'}
                </a>
                {r.fileBytes ? <span className="text-xs text-gray-500">{fileSize(r.fileBytes)}</span> : null}
              </div>
            )}
            {r.responseNote && <p className="text-sm text-gray-600">Resposta: {r.responseNote}</p>}

            <textarea
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              rows={2}
              placeholder={r.kind === 'ARTWORK' ? 'Comentário para quem enviou (obrigatório para pedir ajuste)' : 'Resposta (opcional)'}
              value={notes[r.id] ?? ''}
              onChange={(e) => setNotes((prev) => ({ ...prev, [r.id]: e.target.value }))}
            />
            <div className="flex flex-wrap gap-2">
              {r.kind === 'ARTWORK' ? (
                <>
                  <Button size="sm" onClick={() => void respond(r, 'APPROVED')} disabled={busy === r.id}>
                    <CheckCircle2 className="w-4 h-4 mr-2" />
                    Aprovar arte
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => void respond(r, 'CHANGES')} disabled={busy === r.id}>
                    <Wrench className="w-4 h-4 mr-2" />
                    Pedir ajuste
                  </Button>
                </>
              ) : (
                <Button size="sm" onClick={() => void respond(r, 'DONE')} disabled={busy === r.id}>
                  <CheckCircle2 className="w-4 h-4 mr-2" />
                  Marcar como respondido
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => void remove(r)} disabled={busy === r.id}>
                <Trash2 className="w-4 h-4 mr-2" />
                Remover
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
