import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Download, Power } from 'lucide-react';
import { toast } from 'sonner';
import apiClient from '../../lib/apiClient';
import { clearAccessState } from '../../lib/accessControl';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';

type Blocker = { kind: 'CAMPAIGN' | 'INVOICE'; id: string; label: string; detail: string };
type ClosureInfo = {
  status: 'ACTIVE' | 'CLOSING' | 'PURGED';
  requestedAt: string | null;
  purgeAt: string | null;
  graceDays: number;
  fiscalRetentionYears: number;
  blockers: Blocker[];
};

function br(value: string | null) {
  return value ? new Date(value).toLocaleDateString('pt-BR') : '';
}

/** Encerrar empresa: 90 dias só leitura com download e reativação; dados fiscais ficam 5 anos. */
export function CompanyClosureCard() {
  const [info, setInfo] = useState<ClosureInfo | null>(null);
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [blockers, setBlockers] = useState<Blocker[]>([]);

  const load = useCallback(async () => {
    try {
      const res = await apiClient.get<ClosureInfo>('/company/closure');
      setInfo(res.data);
      setBlockers(res.data.blockers || []);
    } catch {
      setInfo(null); // só administradores veem
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (!info) return null;

  const download = async () => {
    setBusy(true);
    try {
      const res = await apiClient.get('/company/closure/export', { responseType: 'blob' });
      const url = URL.createObjectURL(res.data as Blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `onemedia-dados-${new Date().toISOString().slice(0, 10)}.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Não foi possível gerar o arquivo. Tente de novo.');
    } finally {
      setBusy(false);
    }
  };

  const close = async () => {
    setBusy(true);
    try {
      const res = await apiClient.post<ClosureInfo>('/company/closure', { confirmation: word, reason: reason || undefined });
      setInfo(res.data);
      setOpen(false);
      toast.success('Empresa em encerramento. A conta fica só para consulta.');
      window.setTimeout(() => window.location.reload(), 1200);
    } catch (error: any) {
      const data = error?.response?.data;
      if (data?.blockers) setBlockers(data.blockers);
      toast.error(data?.message || 'Não foi possível encerrar agora.');
    } finally {
      setBusy(false);
    }
  };

  const reactivate = async () => {
    setBusy(true);
    try {
      const res = await apiClient.post<ClosureInfo>('/company/closure/reactivate', {});
      setInfo(res.data);
      clearAccessState();
      toast.success('Empresa reativada. Para voltar a usar tudo, assine um plano em Assinatura.');
      window.setTimeout(() => window.location.reload(), 1200);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Não foi possível reativar.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Power className="w-5 h-5" />
          Encerrar empresa
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm text-gray-700">
        {info.status === 'CLOSING' ? (
          <>
            <p>
              Encerramento pedido em <b>{br(info.requestedAt)}</b>. A conta está só para consulta. Em{' '}
              <b>{br(info.purgeAt)}</b> apagamos clientes, mensagens e o anúncio no Marketplace.
            </p>
            <p>
              Contratos, propostas aprovadas, faturas, notas fiscais e o financeiro ficam guardados por{' '}
              {info.fiscalRetentionYears} anos, como pede a lei.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" disabled={busy} onClick={download}>
                <Download className="w-4 h-4 mr-2" /> Baixar todos os dados
              </Button>
              <Button disabled={busy} onClick={reactivate}>
                Reativar empresa
              </Button>
            </div>
          </>
        ) : info.status === 'PURGED' ? (
          <p>Empresa encerrada. Ficaram só os registros fiscais (contratos, faturas, notas e financeiro).</p>
        ) : (
          <>
            <p>
              Vale para a <b>empresa inteira</b> e todos os usuários dela (diferente de "Excluir minha conta", que remove só o
              seu usuário). Ao encerrar, a conta fica <b>só para consulta por {info.graceDays} dias</b>: dá para baixar tudo e reativar
              nesse período, e as cobranças da assinatura param. Depois disso apagamos clientes, mensagens e o anúncio no
              Marketplace. Contratos, propostas aprovadas, faturas, notas fiscais e o financeiro ficam guardados por{' '}
              {info.fiscalRetentionYears} anos, como pede a lei.
            </p>
            {blockers.length ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 space-y-1">
                <p className="font-medium text-amber-900 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" /> Antes de encerrar, resolva:
                </p>
                <ul className="list-disc pl-5 text-amber-900">
                  {blockers.map((b) => (
                    <li key={`${b.kind}-${b.id}`}>
                      <b>{b.label}</b>: {b.detail}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" disabled={busy} onClick={download}>
                <Download className="w-4 h-4 mr-2" /> Baixar todos os dados
              </Button>
              {!open ? (
                <Button variant="destructive" disabled={busy || blockers.length > 0} onClick={() => setOpen(true)}>
                  Encerrar empresa
                </Button>
              ) : null}
            </div>
            {open ? (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 space-y-2">
                <p className="text-red-800">
                  Para confirmar, digite <b>ENCERRAR</b>. Todos os usuários da empresa passam a só consultar.
                </p>
                <Input value={word} onChange={(e) => setWord(e.target.value)} placeholder="ENCERRAR" />
                <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Motivo (opcional)" />
                <div className="flex gap-2">
                  <Button
                    variant="destructive"
                    disabled={busy || word.trim().toUpperCase() !== 'ENCERRAR'}
                    onClick={close}
                  >
                    {busy ? 'Encerrando…' : 'Confirmar encerramento'}
                  </Button>
                  <Button variant="outline" disabled={busy} onClick={() => setOpen(false)}>
                    Voltar
                  </Button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  );
}
