import { useEffect, useState } from 'react';
import { Landmark, CheckCircle2, Download, FileText, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import apiClient from '../../lib/apiClient';
import { checklist, docStatusLabel, docStatusTone, sortPoints, type Dossier } from '../../lib/governmentDossier';
import { Button } from '../ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../ui/dialog';

/** Onda 5: o que o cadastro em órgão público pede, o que falta e os arquivos prontos. */
export function GovernmentDossierDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [data, setData] = useState<Dossier | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'unavailable' | 'error'>('loading');
  const [downloading, setDownloading] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setState('loading');
    apiClient
      .get<Dossier>('/government-dossier')
      .then((res) => {
        setData(res.data);
        setState('ok');
      })
      .catch((err) => setState(err?.response?.status === 404 ? 'unavailable' : 'error'));
  }, [open]);

  const download = async (path: string, fileName: string) => {
    setDownloading(path);
    try {
      const res = await apiClient.get<Blob>(`/government-dossier/${path}`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      toast.error('Não foi possível baixar o arquivo. Tente de novo.');
    } finally {
      setDownloading(null);
    }
  };

  const today = new Date().toISOString().slice(0, 10);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-4xl max-h-[90vh] overflow-y-auto" data-testid="government-dossier-dialog">
        <DialogHeader icon={Landmark} iconTone="gray">
          <DialogTitle>Dossiê para governo</DialogTitle>
          <DialogDescription>
            O cadastro de veículo em órgão público (SECOM e afins) pede tabela de preços, mídia kit, lista de endereços com
            coordenadas, contrato de cada ponto e licença dos que ficam em via pública. Veja o que falta e baixe os arquivos.
          </DialogDescription>
        </DialogHeader>

        {state === 'loading' && <div className="text-sm text-gray-500">Conferindo os pontos…</div>}
        {state === 'unavailable' && <div className="text-sm text-gray-600">Este recurso ainda não está disponível no servidor.</div>}
        {state === 'error' && <div className="text-sm text-gray-600">Não foi possível carregar agora. Tente de novo.</div>}
        {state === 'ok' && data && (
          <div className="space-y-5">
            <div className="flex flex-wrap gap-2">
              <Button size="sm" disabled={!!downloading} onClick={() => void download('dossie.pdf', `dossie-veiculo-${today}.pdf`)}>
                <FileText className="w-4 h-4 mr-2" /> {downloading === 'dossie.pdf' ? 'Gerando…' : 'Baixar dossiê (PDF)'}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={!!downloading}
                onClick={() => void download('inventario.csv', `inventario-enderecos-precos-${today}.csv`)}
              >
                <Download className="w-4 h-4 mr-2" /> Planilha de endereços e preços
              </Button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {checklist(data).map((item) => {
                const ok = item.total > 0 && item.done === item.total;
                return (
                  <div key={item.label} className="border border-gray-200 rounded-lg p-3">
                    <div className="flex items-center gap-1 text-xs text-gray-500">
                      {ok ? <CheckCircle2 className="w-3 h-3 text-green-600" /> : <AlertTriangle className="w-3 h-3 text-amber-500" />}
                      {item.label}
                    </div>
                    <div className="text-sm font-medium text-gray-900">
                      {item.done} de {item.total}
                    </div>
                  </div>
                );
              })}
            </div>

            {data.company.problems.length > 0 && (
              <div className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
                Cadastro da empresa: {data.company.problems.join('; ')}. Ajuste em Configurações &gt; Empresa.
              </div>
            )}
            {data.summary.expiring > 0 && (
              <div className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
                {data.summary.expiring} ponto(s) com documento que vence nos próximos 60 dias.
              </div>
            )}

            <div>
              <div className="text-sm font-medium text-gray-900 mb-2">
                Pontos ({data.summary.ready} de {data.summary.points} prontos)
              </div>
              <div className="border border-gray-200 rounded-lg divide-y divide-gray-200">
                {sortPoints(data.points).map((p) => (
                  <div key={p.id} className="p-3 space-y-1">
                    <div className="flex items-center justify-between gap-3">
                      <div className="text-sm font-medium text-gray-900">{p.name}</div>
                      <div className="text-xs text-gray-500 whitespace-nowrap">
                        {[p.city, p.state].filter(Boolean).join('/')}
                      </div>
                    </div>
                    <div className="text-xs text-gray-600">
                      Contrato: <span className={docStatusTone(p.contract.status)}>{docStatusLabel(p.contract.status)}</span>
                      {' · '}Licença/alvará: <span className={docStatusTone(p.license.status)}>{docStatusLabel(p.license.status)}</span>
                    </div>
                    {p.problems.length > 0 ? (
                      <div className="text-xs text-red-600">{p.problems.join(' · ')}</div>
                    ) : (
                      <div className="text-xs text-green-700">Pronto para o cadastro</div>
                    )}
                  </div>
                ))}
                {!data.points.length && <div className="p-3 text-sm text-gray-500">Nenhum ponto cadastrado.</div>}
              </div>
              <p className="text-xs text-gray-500 mt-2">
                Contratos e alvarás são anexados em cada ponto, no botão de contratos do inventário. O mídia kit é o link
                do Mídia Kit da OneMedia.
              </p>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
