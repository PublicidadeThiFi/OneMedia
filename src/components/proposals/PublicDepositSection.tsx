import { useCallback, useEffect, useState } from 'react';
import { publicApiClient } from '../../lib/apiClient';
import {
  depositHeadline,
  type PublicDeposit,
  type PublicDepositStatus,
} from '../../lib/proposalDepositView';

function onlyDigits(v: string) {
  return String(v || '').replace(/\D/g, '');
}

function errorMessage(error: any, fallback: string) {
  const data = error?.response?.data;
  const message = typeof data?.message === 'string' ? data.message : Array.isArray(data?.message) ? data.message[0] : null;
  return message || fallback;
}

/**
 * Onda 6: sinal por Pix na página pública da proposta. Só aparece quando o
 * exibidor ligou o sinal. O Pix vai direto para a conta do exibidor.
 */
export function PublicDepositSection({
  publicHash,
  proposalStatus,
  defaultName,
  defaultDocument,
}: {
  publicHash: string;
  proposalStatus: string;
  defaultName?: string;
  defaultDocument?: string;
}) {
  const [state, setState] = useState<PublicDepositStatus | null>(null);
  const [name, setName] = useState(defaultName || '');
  const [document, setDocument] = useState(defaultDocument || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const url = `/public/proposals/${encodeURIComponent(publicHash)}/deposit`;

  const load = useCallback(async () => {
    try {
      const res = await publicApiClient.get<PublicDepositStatus>(url);
      setState(res.data);
    } catch {
      setState(null);
    }
  }, [url]);

  useEffect(() => {
    void load();
  }, [load, proposalStatus]);

  useEffect(() => {
    if (defaultName && !name) setName(defaultName);
    if (defaultDocument && !document) setDocument(defaultDocument);
  }, [defaultName, defaultDocument]); // eslint-disable-line react-hooks/exhaustive-deps

  // Pix em aberto: confere a cada 10 s se já foi pago.
  const pending = state?.deposit?.status === 'PENDING';
  useEffect(() => {
    if (!pending) return undefined;
    const id = window.setInterval(() => void load(), 10_000);
    return () => window.clearInterval(id);
  }, [pending, load]);

  if (!state?.available) return null;

  const deposit: PublicDeposit | null | undefined = state.deposit;

  const generate = async () => {
    setError(null);
    if (name.trim().length < 3) return setError('Informe o nome de quem vai pagar.');
    const doc = onlyDigits(document);
    if (doc.length !== 11 && doc.length !== 14) return setError('Informe um CPF ou CNPJ válido.');
    setBusy(true);
    try {
      const res = await publicApiClient.post<PublicDeposit>(url, { name: name.trim(), document: doc });
      setState((prev) => ({ ...(prev ?? { available: true }), deposit: res.data }));
    } catch (e) {
      setError(errorMessage(e, 'Não foi possível gerar o Pix. Tente de novo.'));
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    const payload = deposit?.pix?.payload;
    if (!payload) return;
    try {
      await navigator.clipboard.writeText(payload);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const paid = deposit?.status === 'PAID';

  return (
    <div className={`bg-white rounded-2xl shadow-sm p-6 border ${paid ? 'border-green-200' : 'border-blue-100'}`}>
      <h2 className="text-lg font-semibold text-gray-900">Sinal por Pix</h2>
      <p className="text-sm text-gray-700 mt-1">{depositHeadline(state, proposalStatus)}</p>

      {!paid && !pending && state.canPay && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-sm text-gray-700">
            Nome de quem paga
            <input
              className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={120}
            />
          </label>
          <label className="text-sm text-gray-700">
            CPF ou CNPJ
            <input
              className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
              value={document}
              onChange={(e) => setDocument(e.target.value)}
              inputMode="numeric"
              maxLength={18}
            />
          </label>
          <div className="sm:col-span-2 flex flex-col sm:flex-row sm:items-center gap-2">
            <button
              type="button"
              onClick={generate}
              disabled={busy}
              className="inline-flex items-center justify-center rounded-xl bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-60"
            >
              {busy ? 'Gerando Pix…' : 'Gerar Pix do sinal'}
            </button>
            <span className="text-xs text-gray-500">O pagamento é processado pelo Asaas e cai na conta do exibidor.</span>
          </div>
        </div>
      )}

      {pending && deposit && (
        <div className="mt-4 flex flex-col sm:flex-row gap-4 sm:items-start">
          {deposit.pix?.image && (
            <img src={deposit.pix.image} alt="QR Code do Pix" className="h-48 w-48 rounded-xl border border-gray-200" />
          )}
          <div className="flex-1 space-y-2">
            {deposit.pix?.payload && (
              <>
                <div className="text-xs text-gray-500">Pix copia e cola</div>
                <div className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-800 break-all">
                  {deposit.pix.payload}
                </div>
              </>
            )}
            <div className="flex flex-col sm:flex-row gap-2">
              {deposit.pix?.payload && (
                <button
                  type="button"
                  onClick={copy}
                  className="inline-flex items-center justify-center rounded-xl bg-gray-900 px-3 py-2 text-sm font-medium text-white hover:bg-gray-800"
                >
                  {copied ? 'Copiado!' : 'Copiar código Pix'}
                </button>
              )}
              <button
                type="button"
                onClick={() => void load()}
                className="inline-flex items-center justify-center rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-900 hover:bg-gray-50"
              >
                Já paguei
              </button>
              {deposit.invoiceUrl && /^https:\/\/(www\.|sandbox\.)?asaas\.com\//.test(deposit.invoiceUrl) && (
                <a
                  href={deposit.invoiceUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center justify-center rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-900 hover:bg-gray-50"
                >
                  Abrir fatura
                </a>
              )}
            </div>
            <div className="text-xs text-gray-500">A confirmação aparece aqui sozinha em alguns segundos depois do pagamento.</div>
          </div>
        </div>
      )}

      {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
    </div>
  );
}
