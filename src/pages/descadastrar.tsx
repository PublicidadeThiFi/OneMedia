import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, MailX } from 'lucide-react';
import { publicApiClient } from '../lib/apiClient';

/** Onda 5: página do link "Não quero mais receber" dos e-mails de marketing. */
type Info = { companyName: string; email: string; unsubscribed: boolean };

function tokenFromPath(): string {
  const m = window.location.pathname.match(/^\/descadastrar\/([^/]+)/);
  return m ? decodeURIComponent(m[1]) : '';
}

export default function Descadastrar() {
  const [token] = useState(tokenFromPath);
  const [info, setInfo] = useState<Info | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'missing' | 'error'>('loading');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    document.title = 'Parar de receber e-mails · OneMedia';
    if (!token) {
      setState('missing');
      return;
    }
    publicApiClient
      .get<Info>(`/public/marketing/unsubscribe/${encodeURIComponent(token)}`)
      .then((res) => {
        setInfo(res.data);
        setState('ok');
      })
      .catch((err) => setState(err?.response?.status === 404 ? 'missing' : 'error'));
  }, [token]);

  const confirm = async () => {
    setSaving(true);
    try {
      const res = await publicApiClient.post<Info>(`/public/marketing/unsubscribe/${encodeURIComponent(token)}`);
      setInfo(res.data);
    } catch {
      setState('error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="bg-white border border-gray-200 rounded-lg p-6 max-w-md w-full space-y-4 text-center">
        {state === 'loading' && (
          <div className="flex items-center justify-center gap-2 text-gray-600">
            <Loader2 className="w-5 h-5 animate-spin" /> Carregando…
          </div>
        )}
        {state === 'missing' && <p className="text-sm text-gray-700">Este link não é válido ou expirou.</p>}
        {state === 'error' && <p className="text-sm text-gray-700">Não foi possível concluir agora. Tente de novo em alguns minutos.</p>}
        {state === 'ok' && info && (
          info.unsubscribed ? (
            <>
              <CheckCircle2 className="w-10 h-10 text-green-600 mx-auto" />
              <div className="text-lg font-semibold text-gray-900">Pronto</div>
              <p className="text-sm text-gray-600">
                {info.email} não vai mais receber e-mails de divulgação de {info.companyName}. Avisos sobre propostas e
                cobranças continuam chegando normalmente.
              </p>
            </>
          ) : (
            <>
              <MailX className="w-10 h-10 text-gray-500 mx-auto" />
              <div className="text-lg font-semibold text-gray-900">Parar de receber e-mails de {info.companyName}?</div>
              <p className="text-sm text-gray-600">O endereço {info.email} sai da lista de divulgação desta empresa.</p>
              <button
                type="button"
                onClick={() => void confirm()}
                disabled={saving}
                className="w-full bg-gray-900 text-white rounded-md py-2 text-sm disabled:opacity-50"
              >
                {saving ? 'Salvando…' : 'Não quero mais receber'}
              </button>
            </>
          )
        )}
      </div>
    </div>
  );
}
