import { useState } from 'react';
import { Download, ShieldCheck, UserX } from 'lucide-react';
import { toast } from 'sonner';
import apiClient from '../../lib/apiClient';
import {
  ANONYMIZE_CLIENT_WORD,
  confirmationMatches,
  downloadJson,
  exportFileName,
  privacyErrorMessage,
} from '../../lib/privacy';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../ui/dialog';

/** Onda 4 (LGPD): o administrador atende o pedido de acesso ou de exclusão de um cliente. */
export function ClientPrivacySection({
  clientId,
  clientName,
  onAnonymized,
}: {
  clientId: string;
  clientName: string;
  onAnonymized?: () => void;
}) {
  const [exporting, setExporting] = useState(false);
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState('');
  const [saving, setSaving] = useState(false);

  const exportData = async () => {
    setExporting(true);
    try {
      const res = await apiClient.get(`/privacy/clients/${clientId}/export`);
      downloadJson(exportFileName(clientName), res.data);
      toast.success('Arquivo com os dados do cliente baixado.');
    } catch {
      toast.error('Não foi possível gerar o arquivo. Tente de novo.');
    } finally {
      setExporting(false);
    }
  };

  const anonymize = async () => {
    setSaving(true);
    try {
      const res = await apiClient.post<{ documentsKept?: number }>(`/privacy/clients/${clientId}/anonymize`, {
        confirmation: word,
      });
      const kept = Number(res.data?.documentsKept || 0);
      toast.success(
        kept > 0
          ? `Cliente anonimizado. ${kept} documento(s) anexado(s) continuam na aba Documentos; apague se não precisar guardar.`
          : 'Cliente anonimizado.',
      );
      setOpen(false);
      onAnonymized?.();
    } catch (err) {
      toast.error(privacyErrorMessage(err, 'Não foi possível anonimizar. Tente de novo.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="border border-gray-200 rounded-lg p-4 space-y-3" data-testid="client-privacy-section">
      <div className="flex items-center gap-2 text-sm font-medium text-gray-900">
        <ShieldCheck className="w-4 h-4 text-gray-500" />
        Pedidos do titular (LGPD)
      </div>
      <p className="text-sm text-gray-600">
        Se o cliente pedir uma cópia dos dados dele, baixe o arquivo. Se pedir para apagar, anonimize: nome, contato e
        endereço somem; propostas, campanhas, cobranças e assinaturas ficam guardadas por obrigação legal.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => void exportData()} disabled={exporting}>
          <Download className="w-4 h-4 mr-2" />
          {exporting ? 'Gerando…' : 'Baixar dados do cliente'}
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="text-red-600 border-red-200 hover:bg-red-50"
          onClick={() => {
            setWord('');
            setOpen(true);
          }}
        >
          <UserX className="w-4 h-4 mr-2" />
          Anonimizar cliente
        </Button>
      </div>

      <Dialog open={open} onOpenChange={(v) => !saving && setOpen(v)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Anonimizar {clientName}</DialogTitle>
            <DialogDescription>
              Não dá para desfazer. Clientes com campanha em instalação ou em veiculação só podem ser anonimizados depois
              que ela terminar.
            </DialogDescription>
          </DialogHeader>
          <label className="block text-sm text-gray-700">
            Digite {ANONYMIZE_CLIENT_WORD} para confirmar
            <Input value={word} onChange={(e) => setWord(e.target.value)} />
          </label>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={saving}>
              Cancelar
            </Button>
            <Button
              className="bg-red-600 hover:bg-red-700 text-white"
              disabled={saving || !confirmationMatches(word, ANONYMIZE_CLIENT_WORD)}
              onClick={() => void anonymize()}
            >
              {saving ? 'Anonimizando…' : 'Anonimizar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
