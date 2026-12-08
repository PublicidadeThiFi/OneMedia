import { useEffect, useState } from 'react';
import { Copy, ExternalLink, Link2, Loader2, RefreshCw, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import apiClient from '../../lib/apiClient';
import { Button } from '../ui/button';

type ShareView = {
  active: { url: string | null; createdAt: string; accessCount: number; lastAccessAt: string | null } | null;
};

const dateTime = (v: string | null) =>
  v ? new Date(v).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '-';

/** Onda 2: link de acompanhamento da campanha para a agência ou o anunciante. */
export function CampaignShareCard({ campaignId }: { campaignId: string }) {
  const [view, setView] = useState<ShareView | null>(null);
  const [available, setAvailable] = useState(true);
  const [busy, setBusy] = useState<'create' | 'regen' | 'revoke' | null>(null);

  useEffect(() => {
    let alive = true;
    apiClient
      .get<ShareView>(`/campaigns/${campaignId}/share`)
      .then((res) => alive && setView(res.data))
      .catch(() => alive && setAvailable(false));
    return () => {
      alive = false;
    };
  }, [campaignId]);

  if (!available) return null;

  const run = async (kind: 'create' | 'regen' | 'revoke') => {
    setBusy(kind);
    try {
      const res =
        kind === 'revoke'
          ? await apiClient.delete<ShareView>(`/campaigns/${campaignId}/share`)
          : await apiClient.post<ShareView>(`/campaigns/${campaignId}/share${kind === 'regen' ? '/regenerate' : ''}`);
      setView(res.data);
      if (kind === 'create') toast.success('Link pronto. Copie e envie para a agência ou o anunciante.');
      if (kind === 'regen') toast.success('Link novo criado. O anterior parou de abrir.');
      if (kind === 'revoke') toast.success('Link cancelado. Quem tinha o link não consegue mais abrir.');
    } catch {
      toast.error('Não foi possível atualizar o link agora.');
    } finally {
      setBusy(null);
    }
  };

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Link copiado.');
    } catch {
      toast.info(url);
    }
  };

  const active = view?.active ?? null;

  return (
    <div className="rounded-lg border border-gray-200 p-4 space-y-3">
      <div className="flex items-center gap-2 font-medium text-gray-900">
        <Link2 className="w-4 h-4" />
        Link de acompanhamento
      </div>
      <p className="text-sm text-gray-600">
        Uma página sem login para a agência ou o anunciante ver os pontos, o mapa e as fotos de instalação desta campanha. Não mostra valores.
      </p>
      {!active ? (
        <Button size="sm" onClick={() => void run('create')} disabled={busy !== null || view === null}>
          {busy === 'create' ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Link2 className="w-4 h-4 mr-2" />}
          Criar link
        </Button>
      ) : (
        <div className="space-y-2">
          {active.url && <div className="rounded bg-gray-50 px-3 py-2 text-xs text-gray-700 break-all">{active.url}</div>}
          <div className="flex flex-wrap gap-2">
            {active.url && (
              <>
                <Button size="sm" onClick={() => void copy(active.url as string)}>
                  <Copy className="w-4 h-4 mr-2" />
                  Copiar link
                </Button>
                <Button size="sm" variant="outline" onClick={() => window.open(active.url as string, '_blank', 'noopener,noreferrer')}>
                  <ExternalLink className="w-4 h-4 mr-2" />
                  Abrir
                </Button>
              </>
            )}
            <Button size="sm" variant="outline" onClick={() => void run('regen')} disabled={busy !== null}>
              <RefreshCw className="w-4 h-4 mr-2" />
              Gerar outro
            </Button>
            <Button size="sm" variant="ghost" onClick={() => void run('revoke')} disabled={busy !== null}>
              <XCircle className="w-4 h-4 mr-2" />
              Cancelar link
            </Button>
          </div>
          <div className="text-xs text-gray-500">
            Aberto {active.accessCount} {active.accessCount === 1 ? 'vez' : 'vezes'}
            {active.lastAccessAt ? ` · último acesso ${dateTime(active.lastAccessAt)}` : ''}
          </div>
        </div>
      )}
    </div>
  );
}
