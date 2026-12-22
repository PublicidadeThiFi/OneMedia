import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Loader2, RefreshCw } from 'lucide-react';
import { publicApiClient } from '../lib/apiClient';
import { STATUS_COMPONENTS, statusHeadline, statusLabel, type PublicStatus, type StatusLevel } from '../lib/privacy';

/** Onda 4: página pública que diz se a plataforma está funcionando agora. */
const REFRESH_MS = 60_000;

function LevelIcon({ level, size = 'w-5 h-5' }: { level: StatusLevel | 'unreachable'; size?: string }) {
  if (level === 'operational') return <CheckCircle2 className={`${size} text-green-600`} />;
  if (level === 'degraded') return <AlertTriangle className={`${size} text-amber-500`} />;
  return <XCircle className={`${size} text-red-600`} />;
}

export default function StatusPage() {
  const [data, setData] = useState<PublicStatus | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'unreachable'>('loading');
  const [checking, setChecking] = useState(false);

  const load = useCallback(() => {
    setChecking(true);
    publicApiClient
      .get<PublicStatus>('/public/status')
      .then((res) => {
        setData(res.data);
        setState('ok');
      })
      .catch(() => setState('unreachable'))
      .finally(() => setChecking(false));
  }, []);

  useEffect(() => {
    document.title = 'Status do sistema · OneMedia';
    load();
    const timer = window.setInterval(load, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  const overall: StatusLevel | 'unreachable' = state === 'unreachable' ? 'unreachable' : data?.status ?? 'operational';
  const banner =
    overall === 'operational'
      ? 'bg-green-50 border-green-200'
      : overall === 'degraded'
        ? 'bg-amber-50 border-amber-200'
        : 'bg-red-50 border-red-200';

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-2xl mx-auto px-4 py-10 space-y-6">
        <div className="flex items-center justify-between gap-4">
          <a href="/" className="text-lg font-semibold text-gray-900">OneMedia</a>
          <button
            type="button"
            onClick={load}
            disabled={checking}
            className="inline-flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900 disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
            Conferir agora
          </button>
        </div>

        {state === 'loading' ? (
          <div className="flex items-center gap-2 text-gray-600">
            <Loader2 className="w-5 h-5 animate-spin" /> Conferindo…
          </div>
        ) : (
          <>
            <div className={`border rounded-lg p-5 flex items-center gap-3 ${banner}`} data-testid="status-banner">
              <LevelIcon level={overall} size="w-7 h-7" />
              <div>
                <div className="text-lg font-semibold text-gray-900">{statusHeadline(overall)}</div>
                <div className="text-sm text-gray-600">
                  {data && state === 'ok'
                    ? `Conferido às ${new Date(data.checkedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}. Atualiza sozinho a cada minuto.`
                    : 'Tente de novo em alguns minutos. Se continuar, fale com o suporte.'}
                </div>
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-lg divide-y divide-gray-200">
              {STATUS_COMPONENTS.map((c) => {
                const level: StatusLevel | 'unreachable' = state === 'ok' && data ? data.components[c.key] : 'unreachable';
                return (
                  <div key={c.key} className="flex items-center justify-between gap-4 p-4">
                    <div>
                      <div className="text-sm font-medium text-gray-900">{c.label}</div>
                      <div className="text-xs text-gray-500">{c.hint}</div>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-gray-700 whitespace-nowrap">
                      <LevelIcon level={level} size="w-4 h-4" />
                      {statusLabel(level)}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        <p className="text-xs text-gray-500">
          Telas digitais (DOOH) continuam exibindo a programação salva mesmo sem conexão, enquanto a conta estiver em dia.
        </p>
      </div>
    </div>
  );
}
