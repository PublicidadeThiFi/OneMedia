import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, ShieldAlert } from 'lucide-react';
import { publicApiClient } from '../lib/apiClient';
import {
  formatSignedAt,
  normalizeVerificationCode,
  type SignatureVerification,
} from '../lib/proposalSignature';

/** Onda 4: página aberta para conferir uma assinatura eletrônica pelo código. */
function codeFromPath(): string {
  const m = window.location.pathname.match(/^\/verificar\/([^/]+)/);
  return m ? normalizeVerificationCode(decodeURIComponent(m[1])) : '';
}

const brl = (v: string | null) =>
  v === null ? '—' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export default function VerificarAssinatura() {
  const [code] = useState(codeFromPath);
  const [data, setData] = useState<SignatureVerification | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'missing' | 'error'>('loading');

  useEffect(() => {
    document.title = 'Verificar assinatura · OneMedia';
    if (!code) {
      setState('missing');
      return;
    }
    publicApiClient
      .get<SignatureVerification>(`/public/signatures/${encodeURIComponent(code)}`)
      .then((res) => {
        setData(res.data);
        setState('ok');
      })
      .catch((err) => setState(err?.response?.status === 404 ? 'missing' : 'error'));
  }, [code]);

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-xl mx-auto px-6 py-16">
        <h1 className="text-2xl font-semibold text-gray-900">Verificar assinatura eletrônica</h1>
        <p className="text-sm text-gray-600 mt-1">Código {code || '—'}</p>

        <div className="mt-6 bg-white rounded-2xl shadow-sm p-6">
          {state === 'loading' && (
            <p className="flex items-center gap-2 text-sm text-gray-600">
              <Loader2 className="w-4 h-4 animate-spin" /> Conferindo…
            </p>
          )}
          {state === 'missing' && (
            <p className="flex items-start gap-2 text-sm text-red-700">
              <ShieldAlert className="w-5 h-5 flex-none" />
              Não encontramos assinatura com este código. Confira se digitou igual ao comprovante.
            </p>
          )}
          {state === 'error' && (
            <p className="text-sm text-red-700">Não foi possível conferir agora. Tente de novo em alguns minutos.</p>
          )}
          {state === 'ok' && data && (
            <div className="space-y-3 text-sm">
              <p className="flex items-center gap-2 text-green-700 font-medium">
                <CheckCircle2 className="w-5 h-5" /> Assinatura válida
              </p>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <dt className="text-xs text-gray-500">Documento</dt>
                  <dd className="text-gray-900">{data.title || 'Proposta'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-gray-500">Emitido por</dt>
                  <dd className="text-gray-900">{data.company || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-gray-500">Assinado por</dt>
                  <dd className="text-gray-900">{data.signerName}</dd>
                </div>
                <div>
                  <dt className="text-xs text-gray-500">Data e hora</dt>
                  <dd className="text-gray-900">{formatSignedAt(data.signedAt)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-gray-500">Valor total</dt>
                  <dd className="text-gray-900">{brl(data.totalAmount)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-gray-500">Itens</dt>
                  <dd className="text-gray-900">{data.items}</dd>
                </div>
              </dl>
              <div>
                <p className="text-xs text-gray-500">Hash SHA-256 do conteúdo aprovado</p>
                <p className="font-mono text-xs text-gray-900 break-all">{data.contentHash}</p>
                <p className="text-xs text-gray-500 mt-2">
                  Compare com o hash impresso no comprovante em PDF. Se forem iguais, o conteúdo não mudou depois da assinatura.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
