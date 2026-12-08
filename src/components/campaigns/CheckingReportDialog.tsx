import { useEffect, useState } from 'react';
import { FileDown, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import apiClient from '../../lib/apiClient';
import { Button } from '../ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../ui/dialog';
import {
  CHECKING_STORAGE_KEY,
  CheckingPhotoMode,
  CheckingReportOptions,
  checkingPeriodError,
  checkingQuery,
  persistableCheckingOptions,
  restoreCheckingOptions,
} from '../../lib/checkingReport';

const readSaved = () => {
  try {
    return restoreCheckingOptions(window.localStorage.getItem(CHECKING_STORAGE_KEY));
  } catch {
    return restoreCheckingOptions(null);
  }
};

const filenameFrom = (header: string | undefined) => {
  const m = /filename="?([^";]+)"?/i.exec(header || '');
  return m ? m[1] : 'checking.pdf';
};

async function blobErrorMessage(err: any): Promise<string> {
  const data = err?.response?.data;
  if (data instanceof Blob) {
    try {
      const parsed = JSON.parse(await data.text());
      const msg = parsed?.message;
      if (typeof msg === 'string') return msg;
      if (Array.isArray(msg)) return msg.join(' ');
    } catch {
      // segue para a mensagem padrão
    }
  }
  return 'Não foi possível gerar o relatório agora.';
}

/** Onda 3: escolhe o que entra no relatório de checking e baixa o PDF. */
export function CheckingReportDialog({ campaignId, open, onOpenChange }: { campaignId: string; open: boolean; onOpenChange: (v: boolean) => void }) {
  const [opts, setOpts] = useState<CheckingReportOptions>(readSaved);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) setOpts((cur) => ({ ...readSaved(), notes: cur.notes, from: cur.from, to: cur.to }));
  }, [open]);

  const set = <K extends keyof CheckingReportOptions>(k: K, v: CheckingReportOptions[K]) => setOpts((o) => ({ ...o, [k]: v }));
  const periodError = checkingPeriodError(opts);

  const download = async () => {
    if (periodError) return;
    setBusy(true);
    try {
      try {
        window.localStorage.setItem(CHECKING_STORAGE_KEY, persistableCheckingOptions(opts));
      } catch {
        // navegador sem armazenamento: segue sem lembrar
      }
      const res = await apiClient.get<Blob>(`/campaigns/${campaignId}/proofs/report.pdf`, {
        params: checkingQuery(opts),
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = filenameFrom(res.headers['content-disposition']);
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Relatório de checking baixado.');
      onOpenChange(false);
    } catch (err) {
      toast.error(await blobErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const photoChoices: Array<[CheckingPhotoMode, string]> = [
    ['last', 'Só a mais recente de cada face'],
    ['three', 'As 3 mais recentes de cada face'],
    ['all', 'Todas (até 120 no relatório)'],
  ];
  const checks: Array<[keyof CheckingReportOptions, string]> = [
    ['installation', 'Incluir a foto do check-in de instalação'],
    ['gps', 'Mostrar coordenadas e distância até o ponto'],
    ['dooh', 'Mostrar exibições das telas digitais (DOOH)'],
    ['signature', 'Incluir campos de assinatura (exibidor e agência/órgão)'],
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Relatório de checking</DialogTitle>
          <DialogDescription>
            Escolha o que entra no PDF. O painel lembra estas escolhas na próxima vez.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 text-sm">
          <label className="block space-y-1">
            <span className="text-gray-700">Título</span>
            <input
              className="w-full rounded-md border px-3 py-2"
              maxLength={80}
              value={opts.title}
              onChange={(e) => set('title', e.target.value)}
            />
          </label>
          <fieldset className="space-y-1">
            <legend className="text-gray-700">Fotos por face</legend>
            {photoChoices.map(([value, label]) => (
              <label key={value} className="flex items-center gap-2">
                <input type="radio" name="checking-photos" checked={opts.photos === value} onChange={() => set('photos', value)} />
                {label}
              </label>
            ))}
          </fieldset>
          <div className="space-y-1">
            {checks.map(([k, label]) => (
              <label key={k} className="flex items-center gap-2">
                <input type="checkbox" checked={Boolean(opts[k])} onChange={(e) => set(k, e.target.checked as any)} />
                {label}
              </label>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-gray-700">Fotos a partir de</span>
              <input type="date" className="w-full rounded-md border px-3 py-2" value={opts.from} onChange={(e) => set('from', e.target.value)} />
            </label>
            <label className="block space-y-1">
              <span className="text-gray-700">até</span>
              <input type="date" className="w-full rounded-md border px-3 py-2" value={opts.to} onChange={(e) => set('to', e.target.value)} />
            </label>
          </div>
          <p className="text-xs text-gray-500">Deixe as datas em branco para usar a campanha inteira.</p>
          {periodError && <p className="text-xs text-red-600">{periodError}</p>}
          <label className="block space-y-1">
            <span className="text-gray-700">Observações (opcional)</span>
            <textarea
              className="w-full rounded-md border px-3 py-2"
              rows={3}
              maxLength={600}
              value={opts.notes}
              onChange={(e) => set('notes', e.target.value)}
            />
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Cancelar
          </Button>
          <Button onClick={() => void download()} disabled={busy || !!periodError}>
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileDown className="mr-2 h-4 w-4" />}
            {busy ? 'Gerando...' : 'Baixar PDF'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
