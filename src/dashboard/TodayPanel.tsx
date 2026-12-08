import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, ClipboardList, RefreshCw } from 'lucide-react';
import { Card, CardContent } from '../components/ui/card';
import { Button } from '../components/ui/button';
import apiClient from '../lib/apiClient';
import { useNavigation } from '../contexts/NavigationContext';

export type TodayItem = { id: string; title: string; detail: string; at: string | null; path: string };
export type TodaySection = {
  key: string;
  title: string;
  actionLabel: string;
  count: number;
  items: TodayItem[];
};
type TodayResponse = { generatedAt: string; total: number; sections: TodaySection[] };

const URGENT = new Set(['invoices_overdue', 'checkins_late', 'screens_offline']);

/**
 * "O que fazer hoje": pendências do dia vindas de GET /today, cada uma com um
 * botão que leva à tela que resolve. Some sozinho se o servidor ainda não
 * tiver a rota (deploy do painel antes do servidor).
 */
export function TodayPanel() {
  const navigate = useNavigation();
  const [data, setData] = useState<TodayResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [expanded, setExpanded] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const res = await apiClient.get<TodayResponse>('/today');
      setData(res.data);
    } catch (err: any) {
      if (err?.response?.status === 404) setHidden(true);
      else setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (hidden) return null;

  const pending = (data?.sections ?? []).filter((s) => s.count > 0);
  const total = data?.total ?? 0;

  return (
    <Card data-testid="today-panel">
      <CardContent className="pt-5">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center">
              <ClipboardList className="w-4 h-4 text-indigo-700" />
            </div>
            <div>
              <p className="text-gray-900 font-medium">O que fazer hoje</p>
              <p className="text-sm text-gray-600">
                {loading && !data
                  ? 'Carregando pendências…'
                  : failed
                    ? 'Não foi possível carregar as pendências agora.'
                    : total === 0
                      ? 'Tudo em dia. Nenhuma pendência para hoje.'
                      : `${total} ${total === 1 ? 'pendência pede' : 'pendências pedem'} sua atenção.`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              aria-label="Atualizar pendências"
              title="Atualizar"
              disabled={loading}
              onClick={() => void load()}
            >
              <RefreshCw className="w-4 h-4" />
            </Button>
            {pending.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                aria-label={expanded ? 'Recolher pendências' : 'Mostrar pendências'}
                onClick={() => setExpanded((v) => !v)}
              >
                {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </Button>
            )}
          </div>
        </div>

        {!loading && !failed && total === 0 && (
          <div className="mt-3 flex items-center gap-2 text-sm text-green-700">
            <CheckCircle2 className="w-4 h-4" />
            Propostas, check-ins, faturas e telas sem pendências.
          </div>
        )}

        {expanded && pending.length > 0 && (
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {pending.map((section) => (
              <div
                key={section.key}
                data-testid={`today-${section.key}`}
                className="rounded-lg border p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-gray-900 min-w-0">{section.title}</p>
                  <span
                    className={
                      URGENT.has(section.key)
                        ? 'shrink-0 rounded-full px-2 py-0.5 text-xs bg-red-50 text-red-700'
                        : 'shrink-0 rounded-full px-2 py-0.5 text-xs bg-amber-50 text-amber-800'
                    }
                  >
                    {section.count}
                  </span>
                </div>
                <ul className="divide-y">
                  {section.items.map((item) => (
                    <li key={item.id} className="py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm text-gray-900 truncate" title={item.title}>{item.title}</p>
                        <p className="text-xs text-gray-600 line-clamp-2" title={item.detail}>{item.detail}</p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        className="shrink-0"
                        onClick={() => navigate(item.path)}
                      >
                        {section.actionLabel}
                      </Button>
                    </li>
                  ))}
                </ul>
                {section.count > section.items.length && (
                  <p className="text-xs text-gray-600">
                    E mais {section.count - section.items.length}.
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
