import { useEffect, useState } from 'react';
import { FileText, Copy, ExternalLink, Loader2, RefreshCcw } from 'lucide-react';
import { toast } from 'sonner';
import apiClient from '../../lib/apiClient';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import type { BillingInvoice, BillingInvoiceFiscal } from '../../types';
import { chargeLabel, chargeOpen, nfseBlocksNew, nfseColor, nfseLabel, type NfsePreview } from '../../lib/fiscalView';

interface Props {
  invoice: BillingInvoice | null;
  onOpenChange: (open: boolean) => void;
  onChanged: () => void;
}

const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const errMsg = (e: any, fallback: string) => {
  const m = e?.response?.data?.message;
  return Array.isArray(m) ? m.join(' ') : m || fallback;
};

/**
 * Onda 4: cobrança pelo Asaas e NFS-e de uma fatura. Emitir a nota tem efeito
 * fiscal, então pede o número do PI conferido e a palavra EMITIR digitada.
 */
export function InvoiceFiscalDialog({ invoice, onOpenChange, onChanged }: Props) {
  const [fiscal, setFiscal] = useState<BillingInvoiceFiscal | null>(null);
  const [preview, setPreview] = useState<NfsePreview | null>(null);
  const [piNumber, setPiNumber] = useState('');
  const [description, setDescription] = useState('');
  const [retainIss, setRetainIss] = useState(false);
  const [serviceCode, setServiceCode] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmCancelNf, setConfirmCancelNf] = useState(false);

  const id = invoice?.id;

  const loadPreview = async (overrides: Record<string, unknown> = {}) => {
    if (!id) return;
    const res = await apiClient.post<NfsePreview>(`/billing-invoices/${id}/fiscal/nfse/preview`, overrides);
    setPreview(res.data);
    setFiscal(res.data.fiscal);
    setPiNumber(res.data.piNumber ?? '');
    setDescription(res.data.serviceDescription);
    setRetainIss(res.data.taxes.retainIss);
    setServiceCode(res.data.service?.code ?? '');
  };

  useEffect(() => {
    setPreview(null);
    setFiscal(invoice?.fiscal ?? null);
    setConfirmation('');
    setServiceCode('');
    setConfirmCancelNf(false);
    if (id) loadPreview().catch((e) => toast.error(errMsg(e, 'Não foi possível carregar a nota.')));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (!invoice) return null;

  const run = async (key: string, fn: () => Promise<BillingInvoiceFiscal | null>, ok: string) => {
    setBusy(key);
    try {
      const f = await fn();
      setFiscal(f);
      toast.success(ok);
      onChanged();
      // Recarrega a prévia: depois de cancelar (ou de um erro na prefeitura) a
      // fatura volta a aceitar nota nova, e o aviso antigo não pode ficar na tela.
      if (!nfseBlocksNew(f?.nfseStatus)) {
        loadPreview(serviceCode ? { serviceCode } : {}).catch(() => undefined);
      }
    } catch (e: any) {
      toast.error(errMsg(e, 'Não foi possível concluir agora.'));
    } finally {
      setBusy(null);
    }
  };

  const createCharge = () =>
    run('charge', async () => (await apiClient.post(`/billing-invoices/${id}/fiscal/charge`)).data, 'Cobrança gerada no Asaas.');
  const cancelCharge = () =>
    run('cancelCharge', async () => (await apiClient.delete(`/billing-invoices/${id}/fiscal/charge`)).data, 'Cobrança cancelada no Asaas.');
  const refresh = () =>
    run('refresh', async () => (await apiClient.get(`/billing-invoices/${id}/fiscal`, { params: { refresh: 1 } })).data, 'Situação atualizada.');
  const emit = () =>
    run(
      'emit',
      async () =>
        (
          await apiClient.post(`/billing-invoices/${id}/fiscal/nfse`, {
            piNumber,
            ...(serviceCode ? { serviceCode } : {}),
            serviceDescription: description,
            retainIss,
            confirmation,
          })
        ).data,
      'Nota enviada para emissão. Você recebe um aviso quando a prefeitura autorizar.',
    );
  const cancelNf = () =>
    run('cancelNf', async () => (await apiClient.post(`/billing-invoices/${id}/fiscal/nfse/cancel`)).data, 'Pedido de cancelamento enviado.');

  const hasNf = !!fiscal?.nfseStatus && fiscal.nfseStatus !== 'ERROR' && fiscal.nfseStatus !== 'CANCELED';
  const canEmit = !!preview && !preview.problems.length && !nfseBlocksNew(fiscal?.nfseStatus);
  const paid = invoice.status === 'PAGA';
  const canceled = invoice.status === 'CANCELADA';

  return (
    <Dialog open={!!invoice} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader icon={FileText} iconTone="green">
          <DialogTitle>Cobrança e nota fiscal</DialogTitle>
        </DialogHeader>
        <div className="text-sm text-gray-600">
          {invoice.clientName || 'Cliente'} · {brl(Number(invoice.amount ?? 0))} · vence{' '}
          {new Date(invoice.dueDate).toLocaleDateString('pt-BR')}
          {invoice.campaignName ? ` · ${invoice.campaignName}` : ''}
        </div>

        {/* Cobrança */}
        <section className="rounded-md border border-gray-200 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <div className="font-medium text-gray-900">Cobrança por Pix ou boleto</div>
            {fiscal?.paymentId && <Badge variant="outline">{chargeLabel(fiscal.paymentStatus)}</Badge>}
          </div>
          {chargeOpen(fiscal) ? (
            <>
              {fiscal?.paymentUrl && (
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => window.open(fiscal.paymentUrl!, '_blank', 'noopener')}>
                    <ExternalLink className="w-4 h-4 mr-1" /> Abrir página de pagamento
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigator.clipboard.writeText(fiscal.paymentUrl!).then(() => toast.success('Link copiado.'))}
                  >
                    <Copy className="w-4 h-4 mr-1" /> Copiar link para o cliente
                  </Button>
                  {!paid && !['RECEIVED', 'CONFIRMED', 'RECEIVED_IN_CASH'].includes(fiscal.paymentStatus ?? '') && (
                    <Button variant="ghost" size="sm" disabled={!!busy} onClick={cancelCharge} className="text-red-600">
                      Cancelar cobrança
                    </Button>
                  )}
                </div>
              )}
              <div className="text-xs text-gray-500">Quando o cliente pagar, a fatura muda para paga sozinha.</div>
            </>
          ) : paid || canceled ? (
            <div className="text-sm text-gray-500">Fatura {paid ? 'paga' : 'cancelada'}.</div>
          ) : (
            <>
              <div className="text-sm text-gray-600">
                Gera no seu Asaas uma cobrança com Pix, boleto e cartão e um link para mandar ao cliente. O Asaas também avisa o cliente por
                e-mail.
              </div>
              <Button size="sm" disabled={!!busy} onClick={createCharge}>
                {busy === 'charge' && <Loader2 className="w-4 h-4 mr-1 animate-spin" />} Gerar cobrança
              </Button>
            </>
          )}
        </section>

        {/* NFS-e */}
        <section className="rounded-md border border-gray-200 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="font-medium text-gray-900">Nota fiscal de serviço (NFS-e)</div>
            <div className="flex items-center gap-2">
              {fiscal?.nfseStatus && <Badge className={nfseColor(fiscal.nfseStatus)}>{nfseLabel(fiscal.nfseStatus)}</Badge>}
              {(fiscal?.nfseStatus || fiscal?.paymentId) && (
                <Button variant="ghost" size="sm" disabled={!!busy} onClick={refresh} title="Consultar o Asaas">
                  <RefreshCcw className={`w-4 h-4 ${busy === 'refresh' ? 'animate-spin' : ''}`} />
                </Button>
              )}
            </div>
          </div>

          {hasNf ? (
            <div className="text-sm text-gray-700 space-y-2">
              {fiscal?.nfseNumber && <div>Número: {fiscal.nfseNumber}</div>}
              {fiscal?.piNumber && <div>PI nº {fiscal.piNumber}</div>}
              {fiscal?.nfseStatusDescription && <div className="text-xs text-gray-500">{fiscal.nfseStatusDescription}</div>}
              <div className="flex flex-wrap gap-2">
                {fiscal?.nfsePdfUrl && (
                  <Button variant="outline" size="sm" onClick={() => window.open(fiscal.nfsePdfUrl!, '_blank', 'noopener')}>
                    PDF da nota
                  </Button>
                )}
                {fiscal?.nfseXmlUrl && (
                  <Button variant="outline" size="sm" onClick={() => window.open(fiscal.nfseXmlUrl!, '_blank', 'noopener')}>
                    XML
                  </Button>
                )}
                {fiscal?.nfseStatus === 'AUTHORIZED' &&
                  (confirmCancelNf ? (
                    <>
                      <span className="text-xs text-red-700 self-center">Cancelar a nota na prefeitura?</span>
                      <Button variant="destructive" size="sm" disabled={!!busy} onClick={cancelNf}>
                        Sim, cancelar nota
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setConfirmCancelNf(false)}>
                        Não
                      </Button>
                    </>
                  ) : (
                    <Button variant="ghost" size="sm" className="text-red-600" onClick={() => setConfirmCancelNf(true)}>
                      Cancelar nota
                    </Button>
                  ))}
              </div>
              {!fiscal?.nfseNumber && <div className="text-xs text-gray-500">A prefeitura ainda está processando. Você recebe um aviso.</div>}
            </div>
          ) : !preview ? (
            <div className="text-sm text-gray-500 flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" /> Montando a prévia…
            </div>
          ) : (
            <div className="space-y-3">
              {fiscal?.nfseStatus === 'ERROR' && (
                <div className="text-sm text-red-700">
                  A última tentativa deu erro{fiscal.nfseStatusDescription ? `: ${fiscal.nfseStatusDescription}` : '.'} Corrija e tente de novo.
                </div>
              )}
              {preview.problems.length > 0 && (
                <ul className="text-sm text-amber-800 bg-amber-50 rounded p-3 list-disc pl-5">
                  {preview.problems.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              )}
              {(preview.services?.length ?? 0) > 1 && (
                <label className="block text-sm text-gray-700">
                  Serviço desta nota
                  <select
                    value={serviceCode}
                    onChange={(e) => {
                      const code = e.target.value;
                      setServiceCode(code);
                      loadPreview({ piNumber, serviceCode: code }).catch(() => undefined);
                    }}
                    className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm bg-white"
                  >
                    {preview.services!.map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.name} (ISS {s.issRate}%)
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="block text-sm text-gray-700">
                Número do PI
                <input
                  value={piNumber}
                  onChange={(e) => setPiNumber(e.target.value)}
                  onBlur={() => loadPreview({ piNumber, ...(serviceCode ? { serviceCode } : {}) }).catch(() => undefined)}
                  placeholder="ex.: 2026/0457"
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-sm text-gray-700">
                Texto da nota
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                />
              </label>
              <div className="grid grid-cols-2 gap-2 text-sm text-gray-700">
                <div>Tomador: {preview.client.name || '—'} {preview.client.document ? `(${preview.client.document})` : ''}</div>
                <div>Valor: {brl(preview.value)}</div>
                <div>Serviço: {preview.municipalServiceName || '—'}</div>
                <div>
                  ISS {preview.taxes.iss}%{preview.taxes.pis ? ` · PIS ${preview.taxes.pis}%` : ''}
                  {preview.taxes.cofins ? ` · COFINS ${preview.taxes.cofins}%` : ''}
                  {preview.taxes.ir ? ` · IR ${preview.taxes.ir}%` : ''}
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={retainIss} onChange={(e) => setRetainIss(e.target.checked)} />
                ISS retido pelo tomador
              </label>
              <div className="rounded bg-gray-50 p-3 space-y-2">
                <div className="text-xs text-gray-600">
                  A nota é emitida de verdade na prefeitura, no CNPJ da sua empresa. Para confirmar, digite <b>EMITIR</b>.
                </div>
                <div className="flex gap-2">
                  <input
                    value={confirmation}
                    onChange={(e) => setConfirmation(e.target.value)}
                    placeholder="EMITIR"
                    className="flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm"
                  />
                  <Button disabled={!canEmit || confirmation.trim().toUpperCase() !== 'EMITIR' || !!busy} onClick={emit}>
                    {busy === 'emit' && <Loader2 className="w-4 h-4 mr-1 animate-spin" />} Emitir NFS-e
                  </Button>
                </div>
              </div>
            </div>
          )}
        </section>
      </DialogContent>
    </Dialog>
  );
}
