import { useCallback, useEffect, useRef, useState } from 'react';
import { FileDown, FileText, Loader2, Repeat, Upload, Wallet } from 'lucide-react';
import { publicApiClient } from '../../lib/apiClient';
import { FileDropZone } from '../ui/file-dropzone';
import { resolveUploadsUrl } from '../../lib/format';
import {
  ARTWORK_ACCEPT,
  artworkProblem,
  invoiceStatusLabel,
  requestStatusLabel,
  requestStatusTone,
  type PortalExtras,
} from '../../lib/campaignPortal';

const brl = (v: number) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const day = (v: string | null) => (v ? new Date(v).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : '-');
const when = (v: string) =>
  new Date(v).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

const TONE: Record<string, string> = {
  green: 'bg-green-100 text-green-800',
  amber: 'bg-amber-100 text-amber-800',
  gray: 'bg-gray-100 text-gray-700',
};

const errorText = (err: any, fallback: string) => {
  const status = err?.response?.status;
  if (status === 429) return 'Muitos envios seguidos. Tente de novo mais tarde.';
  if (status === 413) return 'O arquivo é grande demais (máximo 50 MB).';
  const msg = err?.response?.data?.message;
  return typeof msg === 'string' && msg ? msg : fallback;
};

async function download(path: string, fileName: string) {
  const res = await publicApiClient.get<Blob>(path, { responseType: 'blob' });
  const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

/** Onda 4: documentos, cobranças, envio de arte e pedido de renovação no link da campanha. */
export function PublicPortalSections({ token, onFinancial }: { token: string; onFinancial?: (shown: boolean) => void }) {
  const base = `/public/campaign-progress/${encodeURIComponent(token)}`;
  const [extras, setExtras] = useState<PortalExtras | null>(null);
  const [docBusy, setDocBusy] = useState<string | null>(null);
  const [docError, setDocError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [message, setMessage] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [sending, setSending] = useState<'art' | 'renew' | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [formOk, setFormOk] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await publicApiClient.get<PortalExtras>(`${base}/portal`);
      setExtras(res.data);
      onFinancial?.(Boolean(res.data.financial));
    } catch {
      setExtras(null);
    }
  }, [base, onFinancial]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!extras) return null;

  const getDoc = async (kind: 'proposal' | 'signature') => {
    setDocBusy(kind);
    setDocError(null);
    try {
      await download(`${base}/${kind}.pdf`, kind === 'proposal' ? 'proposta.pdf' : 'assinatura.pdf');
    } catch (err) {
      setDocError(errorText(err, 'Não foi possível baixar agora.'));
    } finally {
      setDocBusy(null);
    }
  };

  const sendArtwork = async () => {
    setFormError(null);
    setFormOk(null);
    const problem = artworkProblem(file, name);
    if (problem) {
      setFormError(problem);
      return;
    }
    setSending('art');
    try {
      const form = new FormData();
      form.append('file', file as File);
      form.append('name', name.trim());
      if (contact.trim()) form.append('contact', contact.trim());
      if (message.trim()) form.append('message', message.trim());
      await publicApiClient.post(`${base}/artwork`, form, { headers: { 'Content-Type': 'multipart/form-data' } });
      setFile(null);
      if (fileRef.current) fileRef.current.value = '';
      setMessage('');
      setFormOk('Arte enviada. A exibidora vai responder por aqui.');
      await load();
    } catch (err) {
      setFormError(errorText(err, 'Não foi possível enviar a arte.'));
    } finally {
      setSending(null);
    }
  };

  const askRenewal = async () => {
    setFormError(null);
    setFormOk(null);
    if (!name.trim()) return setFormError('Informe seu nome.');
    if (!contact.trim()) return setFormError('Informe um telefone ou e-mail para a exibidora responder.');
    setSending('renew');
    try {
      await publicApiClient.post(`${base}/renewal`, { name: name.trim(), contact: contact.trim(), message: message.trim() });
      setMessage('');
      setFormOk('Pedido de renovação enviado. A exibidora vai entrar em contato.');
      await load();
    } catch (err) {
      setFormError(errorText(err, 'Não foi possível enviar o pedido.'));
    } finally {
      setSending(null);
    }
  };

  // Venda de revendedor: documentos e pedidos ficam com quem vendeu a campanha.
  if ((extras as { resale?: boolean }).resale) {
    return (
      <section className="rounded-lg bg-white border border-gray-200 p-5 text-sm text-gray-700">
        Para enviar a arte, pedir renovação ou receber documentos, fale com quem vendeu esta campanha para você.
      </section>
    );
  }
  const { documents, financial, requests } = extras;

  return (
    <>
      <section className="rounded-lg bg-white border border-gray-200 p-5 space-y-3">
        <h2 className="font-semibold text-gray-900 flex items-center gap-2">
          <FileText className="w-4 h-4" /> Documentos
        </h2>
        {documents.signature ? (
          <p className="text-sm text-gray-700">
            Proposta assinada eletronicamente por {documents.signature.signerName} em {when(documents.signature.signedAt)}
            {' '}(código {documents.signature.verificationCode}).
          </p>
        ) : (
          <p className="text-sm text-gray-600">Proposta aprovada.</p>
        )}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void getDoc('proposal')}
            disabled={docBusy !== null}
            className="inline-flex items-center gap-2 rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-800 hover:bg-gray-50"
          >
            {docBusy === 'proposal' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
            Proposta (PDF)
          </button>
          {documents.signature && (
            <button
              type="button"
              onClick={() => void getDoc('signature')}
              disabled={docBusy !== null}
              className="inline-flex items-center gap-2 rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-800 hover:bg-gray-50"
            >
              {docBusy === 'signature' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
              Comprovante da assinatura (PDF)
            </button>
          )}
        </div>
        {docError && <div className="text-xs text-red-600">{docError}</div>}
      </section>

      {financial && (
        <section className="rounded-lg bg-white border border-gray-200 p-5 space-y-3">
          <h2 className="font-semibold text-gray-900 flex items-center gap-2">
            <Wallet className="w-4 h-4" /> Cobranças
          </h2>
          <div className="flex flex-wrap gap-4 text-sm text-gray-700">
            <span>Total {brl(financial.total)}</span>
            <span>Pago {brl(financial.paid)}</span>
            <span>Em aberto {brl(financial.open)}</span>
          </div>
          {financial.invoices.length === 0 ? (
            <p className="text-sm text-gray-500">Nenhuma cobrança ainda.</p>
          ) : (
            <ul className="divide-y divide-gray-100 text-sm">
              {financial.invoices.map((inv, i) => (
                <li key={`${inv.dueDate}-${i}`} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span>Vencimento {day(inv.dueDate)}</span>
                  <span className="text-gray-900">{brl(inv.amount)}</span>
                  <span className="text-gray-600">
                    {invoiceStatusLabel(inv.status, inv.dueDate)}
                    {inv.paidAt ? ` em ${day(inv.paidAt)}` : ''}
                  </span>
                  {(inv.piNumber || inv.paymentUrl || inv.nfse) && (
                    <span className="basis-full flex flex-wrap items-center gap-3 text-xs">
                      {inv.piNumber && <span className="text-gray-500">PI nº {inv.piNumber}</span>}
                      {inv.paymentUrl && (
                        <a href={inv.paymentUrl} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline">
                          Pagar (Pix ou boleto)
                        </a>
                      )}
                      {inv.nfse?.pdfUrl && (
                        <a href={inv.nfse.pdfUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-indigo-600 hover:underline">
                          <FileDown className="w-3 h-3" /> Nota fiscal{inv.nfse.number ? ` nº ${inv.nfse.number}` : ''} (PDF)
                        </a>
                      )}
                      {inv.nfse?.xmlUrl && (
                        <a href={inv.nfse.xmlUrl} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline">
                          XML
                        </a>
                      )}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="rounded-lg bg-white border border-gray-200 p-5 space-y-3">
        <h2 className="font-semibold text-gray-900 flex items-center gap-2">
          <Upload className="w-4 h-4" /> Enviar arte ou pedir renovação
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="text-sm text-gray-700 space-y-1">
            <span>Seu nome</span>
            <input className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="text-sm text-gray-700 space-y-1">
            <span>Telefone ou e-mail</span>
            <input className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm" value={contact} onChange={(e) => setContact(e.target.value)} />
          </label>
        </div>
        <label className="text-sm text-gray-700 space-y-1 block">
          <span>Mensagem (opcional)</span>
          <textarea
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
            rows={2}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </label>
        <FileDropZone label="Solte a arte aqui">
        <label className="text-sm text-gray-700 space-y-1 block">
          <span>Arquivo da arte (imagem, PDF ou vídeo MP4, até 50 MB)</span>
          <input
            ref={fileRef}
            type="file"
            accept={ARTWORK_ACCEPT}
            className="block w-full text-sm"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </label>
        </FileDropZone>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void sendArtwork()}
            disabled={sending !== null}
            className="inline-flex items-center gap-2 rounded-md bg-gray-900 px-3 py-2 text-sm text-white disabled:opacity-50"
          >
            {sending === 'art' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            Enviar arte
          </button>
          <button
            type="button"
            onClick={() => void askRenewal()}
            disabled={sending !== null}
            className="inline-flex items-center gap-2 rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-800 hover:bg-gray-50 disabled:opacity-50"
          >
            {sending === 'renew' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Repeat className="w-4 h-4" />}
            Quero renovar a campanha
          </button>
        </div>
        {formError && <div className="text-sm text-red-600">{formError}</div>}
        {formOk && <div className="text-sm text-green-700">{formOk}</div>}

        {requests.length > 0 && (
          <ul className="divide-y divide-gray-100 text-sm pt-2">
            {requests.map((r) => {
              const url = resolveUploadsUrl(r.fileUrl);
              return (
                <li key={r.id} className="py-2 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-gray-900">{r.kind === 'ARTWORK' ? r.fileName ?? 'Arte' : 'Pedido de renovação'}</span>
                    <span className={`rounded-full px-2 py-0.5 text-xs ${TONE[requestStatusTone(r)]}`}>{requestStatusLabel(r)}</span>
                    <span className="text-xs text-gray-500">{when(r.createdAt)}</span>
                    {url && (
                      <a href={url} target="_blank" rel="noreferrer" className="text-xs text-indigo-600 underline">
                        abrir
                      </a>
                    )}
                  </div>
                  {r.responseNote && <div className="text-gray-700">Resposta da exibidora: {r.responseNote}</div>}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
