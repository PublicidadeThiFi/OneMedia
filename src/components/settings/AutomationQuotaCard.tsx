import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import apiClient from '../../lib/apiClient';
import { Card, CardContent } from '../ui/card';
import { Progress } from '../ui/progress';

/**
 * Onda 1 (F0): uso do mês das automações incluídas no plano (IA, leitura de
 * PI e WhatsApp). Some se o servidor ainda não tiver a rota.
 */
type QuotaItem = { kind: string; label: string; used: number; limit: number | null };
type QuotaSummary = { period: string; planCode: string; items: QuotaItem[] };

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

function periodLabel(period: string) {
  const [y, m] = period.split('-').map(Number);
  return MONTHS[(m || 1) - 1] ? `${MONTHS[m - 1]} de ${y}` : period;
}

export function AutomationQuotaCard() {
  const [data, setData] = useState<QuotaSummary | null>(null);

  useEffect(() => {
    let alive = true;
    apiClient
      .get<QuotaSummary>('/automation-quotas')
      .then((res) => {
        if (alive && Array.isArray(res.data?.items)) setData(res.data);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  if (!data) return null;

  return (
    <Card className="border-gray-200" data-testid="automation-quota-card">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-gray-500" />
            <span className="text-sm font-medium">Automações incluídas no plano</span>
          </div>
          <span className="text-xs text-gray-500">Uso de {periodLabel(data.period)} · zera no dia 1</span>
        </div>
        <div className="space-y-3">
          {data.items.map((item) => {
            const pct = item.limit ? Math.min(100, Math.round((item.used / item.limit) * 100)) : 0;
            return (
              <div key={item.kind} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-700">{item.label}</span>
                  <span className={item.limit !== null && item.used >= item.limit ? 'text-red-600' : 'text-gray-600'}>
                    {item.used.toLocaleString('pt-BR')} / {item.limit === null ? 'sem limite' : item.limit.toLocaleString('pt-BR')}
                  </span>
                </div>
                {item.limit !== null && <Progress value={pct} />}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
